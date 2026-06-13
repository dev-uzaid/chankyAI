import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const fetchWithRetry = async (url, options, maxRetries = 4) => {
    let lastError;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        if (attempt > 0) {
            const delay = Math.min(1000 * Math.pow(2, attempt - 1), 16000); // 1s, 2s, 4s, 8s...
            console.log(`Retry attempt ${attempt}/${maxRetries - 1}, waiting ${delay}ms...`);
            await sleep(delay);
        }
        const response = await fetch(url, options);
        const responseText = await response.text();
        console.log(`Zerodha API response status: ${response.status}`);
        console.log(`Zerodha API response body: ${responseText.slice(0, 500)}`);

        if (response.ok) {
            return { ok: true, text: responseText };
        }

        // Check if it's a rate limit error - retry
        let parsedError;
        try { parsedError = JSON.parse(responseText); } catch (_) {}
        const isRateLimit = response.status === 429 ||
            (parsedError?.error_type === 'HTTPException' && parsedError?.message?.toLowerCase().includes('rate limit'));

        if (isRateLimit) {
            console.warn(`Rate limit hit on attempt ${attempt + 1}. Will retry...`);
            lastError = responseText;
            continue;
        }

        // Non-rate-limit error - don't retry
        console.error(`Quote fetch failed - HTTP ${response.status}: ${responseText}`);
        return { ok: false, text: responseText };
    }
    console.error(`All ${maxRetries} attempts failed due to rate limiting. Last error: ${lastError}`);
    return { ok: false, text: lastError };
};

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        let requestBody = {};
        try {
            requestBody = await req.json();
        } catch (_) {}
        
        const { stockIds } = requestBody;
        console.log('Function received stockIds:', stockIds);

        // 1. Get valid Zerodha token
        const tokens = await base44.asServiceRole.entities.ZerodhaToken.list('-created_date', 5);
        if (tokens.length === 0) {
            return Response.json({ error: 'No Zerodha token found. Please authorize first.' }, { status: 401 });
        }

        const activeToken = tokens.find(t => t.token_expiry && new Date(t.token_expiry) > new Date());
        if (!activeToken) {
            return Response.json({ error: 'All Zerodha tokens have expired. Please re-authorize.' }, { status: 401 });
        }

        const accessToken = activeToken.access_token;
        const apiKey = Deno.env.get("API_key_zerodha");
        console.log(`Using token: ${accessToken ? accessToken.slice(0, 10) + '...' : 'MISSING'}, apiKey: ${apiKey ? apiKey.slice(0, 6) + '...' : 'MISSING'}`);

        // 2. Load selected stocks
        let stocks = [];
        if (stockIds && stockIds.length > 0) {
            stocks = await base44.asServiceRole.entities.Stock.filter({ id: { "$in": stockIds } }, undefined, stockIds.length + 10);
        } else {
            stocks = await base44.asServiceRole.entities.Stock.filter({ is_active: true }, undefined, 5000);
        }
        console.log(`Processing ${stocks.length} stocks.`);
        if (stocks.length === 0) {
            return Response.json({ message: 'No stocks found.', updated_stocks: 0, status: 'success' });
        }

        // 3. Separate stocks by exchange type for correct lookup strategy
        // BSE stocks: ticker is numeric scrip code -> match against exchange_token
        // NSE stocks: ticker is alphabetic symbol  -> match against tradingsymbol
        const bseStocks = stocks.filter(s => s.exchange === 'BSE');
        const nseStocks = stocks.filter(s => s.exchange === 'NSE' || s.exchange === 'Both');
        const bseTokens = [...new Set(bseStocks.map(s => s.ticker.toString()))];
        const nseTickers = [...new Set(nseStocks.map(s => s.ticker.toUpperCase()))];

        console.log(`BSE stocks (by exchange_token): ${bseTokens.length}, NSE stocks (by tradingsymbol): ${nseTickers.length}`);

        // NOTE: The ZerodhaInstrument table has many duplicate records (same exchange_token, multiple rows from daily syncs).
        // Fetching each token individually (limit 1, sorted by -last_updated) guarantees we always get
        // the latest record per token regardless of duplicates.
        let bseInstruments = [];
        if (bseTokens.length > 0) {
            for (const token of bseTokens) {
                const results = await base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "BSE", exchange_token: token, instrument_type: "EQ" },
                    '-last_updated', 1
                );
                if (results.length > 0) {
                    bseInstruments.push(results[0]);
                } else {
                    console.warn(`BSE: no EQ instrument found for exchange_token=${token}`);
                }
            }
            console.log(`Loaded ${bseInstruments.length}/${bseTokens.length} BSE EQ instruments`);
        }

        // Fetch NSE instruments - one by one to avoid duplicate-limit issues
        let nseInstruments = [];
        if (nseTickers.length > 0) {
            for (const sym of nseTickers) {
                const results = await base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "NSE", tradingsymbol: sym, instrument_type: "EQ" },
                    '-last_updated', 1
                );
                if (results.length > 0) {
                    nseInstruments.push(results[0]);
                } else {
                    console.warn(`NSE: no EQ instrument found for tradingsymbol=${sym}`);
                }
            }
            console.log(`Loaded ${nseInstruments.length}/${nseTickers.length} NSE EQ instruments`);
        }

        // 4. Build instrument lookup maps
        const byBseExchangeToken = new Map();
        for (const inst of bseInstruments) {
            if (inst.exchange_token) byBseExchangeToken.set(inst.exchange_token.toString(), inst);
        }

        // NSE: key = tradingsymbol (uppercase)
        const byNseTradingsymbol = new Map();
        for (const inst of nseInstruments) {
            byNseTradingsymbol.set(inst.tradingsymbol.toUpperCase(), inst);
        }

        // 5. Map each stock to a Zerodha instrument key
        const instrumentKeys = [];
        const stockToKeyMap = new Map();
        let noMappingCount = 0;

        for (const stock of stocks) {
            let foundInstrument = null;

            if (stock.exchange === 'BSE') {
                // Match numeric ticker against BSE exchange_token
                foundInstrument = byBseExchangeToken.get(stock.ticker.toString()) || null;
                if (foundInstrument) console.log(`BSE match: ${stock.ticker} -> BSE:${foundInstrument.tradingsymbol}`);
            } else if (stock.exchange === 'NSE') {
                // Match alphabetic ticker against NSE tradingsymbol
                foundInstrument = byNseTradingsymbol.get(stock.ticker.toUpperCase()) || null;
                if (foundInstrument) console.log(`NSE match: ${stock.ticker} -> NSE:${foundInstrument.tradingsymbol}`);
            } else if (stock.exchange === 'Both') {
                // Try NSE first (alphabetic), then BSE (numeric)
                foundInstrument = byNseTradingsymbol.get(stock.ticker.toUpperCase()) || null;
                if (foundInstrument) {
                    console.log(`Both->NSE match: ${stock.ticker} -> NSE:${foundInstrument.tradingsymbol}`);
                } else {
                    foundInstrument = byBseExchangeToken.get(stock.ticker.toString()) || null;
                    if (foundInstrument) console.log(`Both->BSE match: ${stock.ticker} -> BSE:${foundInstrument.tradingsymbol}`);
                }
            }

            if (foundInstrument) {
                const zerodhaKey = `${foundInstrument.exchange}:${foundInstrument.tradingsymbol}`;
                if (!instrumentKeys.includes(zerodhaKey)) instrumentKeys.push(zerodhaKey);
                stockToKeyMap.set(stock.id, zerodhaKey);
            } else {
                console.warn(`No instrument mapping for: ${stock.ticker} (${stock.exchange}) - ${stock.company_name}`);
                noMappingCount++;
            }
        }
        console.log(`Mapped ${stockToKeyMap.size}/${stocks.length} stocks. No mapping: ${noMappingCount}`);

        if (instrumentKeys.length === 0) {
            return Response.json({ 
                status: 'success', 
                message: 'No instrument mappings found. Ensure instruments are synced.',
                updated_stocks: 0, 
                failed_mapping: noMappingCount,
                total: stocks.length 
            });
        }

        // 6. Fetch quotes from Zerodha API in batches of 10 (Zerodha's max per request)
        const QUOTE_BATCH_SIZE = 10;
        const allQuotesData = {};

        for (let i = 0; i < instrumentKeys.length; i += QUOTE_BATCH_SIZE) {
            const batchKeys = instrumentKeys.slice(i, i + QUOTE_BATCH_SIZE);
            const queryString = batchKeys.map(k => `i=${encodeURIComponent(k)}`).join('&');
            const url = `https://api.kite.trade/quote?${queryString}`;
            console.log(`Fetching quotes batch ${Math.floor(i / QUOTE_BATCH_SIZE) + 1}: ${batchKeys.join(', ')}`);

            const result = await fetchWithRetry(url, {
                headers: {
                    'Authorization': `token ${apiKey}:${accessToken}`,
                    'X-Kite-Version': '3'
                }
            });

            if (!result.ok) {
                console.error(`Skipping batch after all retries failed.`);
                continue;
            }

            let parsed;
            try { parsed = JSON.parse(result.text); } catch (e) {
                console.error(`Failed to parse response JSON`);
                continue;
            }

            if (parsed && parsed.data) {
                for (const [key, val] of Object.entries(parsed.data)) {
                    allQuotesData[key.toUpperCase()] = val;
                }
                console.log(`Received ${Object.keys(parsed.data).length} quotes`);
            } else {
                console.warn(`Unexpected response structure`);
            }

            if (i + QUOTE_BATCH_SIZE < instrumentKeys.length) await sleep(1000);
        }

        console.log(`Total quotes received: ${Object.keys(allQuotesData).length}`);

        // 7. Pre-fetch existing NseDailyStockData records for these stocks
        const stockIdList = stocks.map(s => s.id);
        const today = new Date().toISOString().slice(0, 10);

        // Only fetch stocks that have NO existing StockAnalysis (to create a minimal record if needed)
        const [existingAnalysisList, existingDailyList] = await Promise.all([
            base44.asServiceRole.entities.StockAnalysis.filter(
                { stock_id: { "$in": stockIdList } },
                '-analysis_date',
                stockIdList.length
            ),
            base44.asServiceRole.entities.NseDailyStockData.filter(
                { date: today },
                undefined,
                stockIdList.length + 50
            )
        ]);

        // Map stock_id -> latest single analysis record (only to detect if one exists)
        const stocksWithAnalysis = new Set(existingAnalysisList.map(a => a.stock_id));

        // Map stock_id -> today's NseDailyStockData record
        const existingDailyMap = new Map();
        for (const d of existingDailyList) {
            existingDailyMap.set(d.stock_id, d);
        }

        console.log(`Stocks with existing analysis: ${stocksWithAnalysis.size}, daily records for today: ${existingDailyList.length}`);

        // 8. Update prices
        const analysisToCreate = [];
        const dailyToCreate = [];
        const dailyToUpdate = [];
        let failedCount = 0;

        for (const stock of stocks) {
            const quoteKey = stockToKeyMap.get(stock.id);
            if (!quoteKey) { failedCount++; continue; }

            const quote = allQuotesData[quoteKey.toUpperCase()];
            if (!quote) {
                console.warn(`No quote returned for ${stock.ticker} (key: ${quoteKey}). Available keys: ${Object.keys(allQuotesData).join(', ')}`);
                failedCount++;
                continue;
            }

            // Only create a minimal StockAnalysis if none exists yet for this stock
            if (!stocksWithAnalysis.has(stock.id)) {
                analysisToCreate.push({
                    stock_id: stock.id,
                    ticker: stock.ticker,
                    company_name: stock.company_name,
                    analysis_date: new Date().toISOString(),
                    current_price: quote.last_price,
                    week_52_high: quote.ohlc?.high || null,
                    week_52_low: quote.ohlc?.low || null,
                    pe_ratio: quote.pe || null,
                    fundamental_data_available: true,
                    analysis_status: 'completed'
                });
            }

            // Upsert NseDailyStockData for today
            const dailyData = {
                stock_id: stock.id,
                ticker: stock.ticker,
                date: today,
                close_price: quote.last_price,
                open_price: quote.ohlc?.open || null,
                high_price: quote.ohlc?.high || null,
                low_price: quote.ohlc?.low || null,
                volume: quote.volume || null,
                percentage_change_daily: quote.net_change && quote.last_price
                    ? ((quote.net_change / (quote.last_price - quote.net_change)) * 100)
                    : null,
                week_52_high: quote.upper_circuit_limit || null,
                week_52_low: quote.lower_circuit_limit || null,
                pe_ratio: quote.pe || null,
            };

            const existingDaily = existingDailyMap.get(stock.id);
            if (existingDaily) dailyToUpdate.push({ id: existingDaily.id, data: dailyData });
            else dailyToCreate.push(dailyData);
        }

        console.log(`Prepared: ${analysisToCreate.length} new analysis records, ${dailyToCreate.length} daily to create, ${dailyToUpdate.length} daily to update, ${failedCount} failed`);

        let updatedCount = 0;

        // Create minimal StockAnalysis records for stocks that have none
        if (analysisToCreate.length > 0) {
            await base44.asServiceRole.entities.StockAnalysis.bulkCreate(analysisToCreate);
            updatedCount += analysisToCreate.length;
        }

        // Upsert NseDailyStockData
        if (dailyToCreate.length > 0) {
            await base44.asServiceRole.entities.NseDailyStockData.bulkCreate(dailyToCreate);
        }
        if (dailyToUpdate.length > 0) {
            await Promise.all(dailyToUpdate.map(({ id, data }) =>
                base44.asServiceRole.entities.NseDailyStockData.update(id, data)
            ));
        }

        console.log(`Done. New analysis records: ${updatedCount}, daily records: ${dailyToCreate.length + dailyToUpdate.length}`);

        return Response.json({
            status: 'success',
            message: 'Stock data updated successfully',
            updated_stocks: updatedCount,
            failed_mapping: noMappingCount,
            failed_quote: failedCount,
            total: stocks.length,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Zerodha data function error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});