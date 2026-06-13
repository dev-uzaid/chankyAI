/**
 * processHistoricalDataJob
 *
 * Picks up ONE pending HistoricalDataJob and processes it:
 *   1. Fetch candles from Zerodha API
 *   2. Delete old records for that stock+interval (sequentially, throttled)
 *   3. Bulk-insert new candles
 *
 * Called by a scheduled automation every 1 minute.
 * Processing one stock per invocation keeps well within all timeout limits.
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const withRetry = async (fn, maxRetries = 3) => {
    for (let i = 0; i <= maxRetries; i++) {
        try {
            return await fn();
        } catch (err) {
            if (i === maxRetries) throw err;
            const isRateLimit = err.status === 429 || (err.message && err.message.includes('Rate limit'));
            const wait = isRateLimit
                ? Math.pow(2, i) * 3000 + Math.random() * 1000
                : Math.pow(2, i) * 500;
            console.log(`Retry ${i + 1}/${maxRetries} after ${Math.round(wait)}ms: ${err.message}`);
            await sleep(wait);
        }
    }
};

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // Accept both scheduled (no user) and manual (admin user) invocations
        let isAuthorized = false;
        try {
            const user = await base44.auth.me();
            if (user && user.role === 'admin') isAuthorized = true;
        } catch (_) {
            // Called by automation — use service role
            isAuthorized = true;
        }
        if (!isAuthorized) {
            return Response.json({ error: 'Unauthorized' }, { status: 403 });
        }

        // ── 1. Pick up ONE pending job ────────────────────────────────────────────
        const jobs = await base44.asServiceRole.entities.HistoricalDataJob.filter(
            { status: 'pending' }, 'created_date', 1
        );

        if (jobs.length === 0) {
            console.log('No pending jobs.');
            return Response.json({ status: 'idle', message: 'No pending jobs.' });
        }

        const job = jobs[0];
        console.log(`Processing job for ${job.ticker} (interval=${job.interval}, days=${job.days})`);

        // Mark as processing
        await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, { status: 'processing' });

        // ── 2. Get Zerodha token ──────────────────────────────────────────────────
        const tokens = await withRetry(() =>
            base44.asServiceRole.entities.ZerodhaToken.list('-created_date')
        );
        const activeToken = tokens.find(t => t.token_expiry && new Date(t.token_expiry) > new Date());
        if (!activeToken) {
            await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                status: 'failed', error: 'Zerodha token expired. Please re-authorize.'
            });
            return Response.json({ error: 'Zerodha token expired.' }, { status: 401 });
        }
        const apiKey = Deno.env.get("API_key_zerodha");
        const accessToken = activeToken.access_token;

        // ── 3. Find instrument for this stock ─────────────────────────────────────
        const stocks = await withRetry(() =>
            base44.asServiceRole.entities.Stock.filter({ id: job.stock_id }, undefined, 1)
        );
        if (stocks.length === 0) {
            await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                status: 'failed', error: 'Stock not found'
            });
            return Response.json({ error: 'Stock not found' }, { status: 404 });
        }
        const stock = stocks[0];

        // Find instrument
        let instrument = null;
        if (stock.exchange === 'BSE') {
            const insts = await withRetry(() =>
                base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "BSE", exchange_token: stock.ticker.toString(), instrument_type: "EQ" },
                    undefined, 5
                )
            );
            instrument = insts[0] || null;
        } else if (stock.exchange === 'NSE') {
            const insts = await withRetry(() =>
                base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "NSE", tradingsymbol: stock.ticker.toUpperCase(), instrument_type: "EQ" },
                    undefined, 5
                )
            );
            instrument = insts[0] || null;
        } else if (stock.exchange === 'Both') {
            const [nse, bse] = await Promise.all([
                withRetry(() => base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "NSE", tradingsymbol: stock.ticker.toUpperCase(), instrument_type: "EQ" },
                    undefined, 5
                )),
                withRetry(() => base44.asServiceRole.entities.ZerodhaInstrument.filter(
                    { exchange: "BSE", exchange_token: stock.ticker.toString(), instrument_type: "EQ" },
                    undefined, 5
                )),
            ]);
            instrument = nse[0] || bse[0] || null;
        }

        if (!instrument) {
            await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                status: 'failed', error: 'No Zerodha instrument mapping found'
            });
            return Response.json({ status: 'failed', reason: 'No instrument found' });
        }

        // ── 3.5. Skip if today's data already exists ──────────────────────────────
        const pad = n => String(n).padStart(2, '0');
        const now = new Date();
        const todayPrefix = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

        const existingData = await withRetry(() =>
            base44.asServiceRole.entities.HistoricalStockData.filter(
                { stock_id: job.stock_id, interval: job.interval },
                '-timestamp', 1
            )
        );

        if (existingData.length > 0) {
            const latestTimestamp = existingData[0].timestamp || '';
            const latestDateStr = latestTimestamp.slice(0, 10); // "YYYY-MM-DD"
            if (latestDateStr === todayPrefix) {
                console.log(`Skipping ${job.ticker}: latest data is already from today (${todayPrefix}).`);
                await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                    status: 'done',
                    candles_saved: 0,
                    error: `Skipped: today's data (${todayPrefix}) already present`
                });
                return Response.json({
                    status: 'skipped',
                    ticker: stock.ticker,
                    message: `Today's data already exists, skipping.`
                });
            }
        }

        // ── 4. Fetch candles from Zerodha ─────────────────────────────────────────
        const toDate   = new Date();
        const fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - (job.days || 365));
        const fromStr = `${fromDate.getFullYear()}-${pad(fromDate.getMonth()+1)}-${pad(fromDate.getDate())} 09:15:00`;
        const toStr   = `${toDate.getFullYear()}-${pad(toDate.getMonth()+1)}-${pad(toDate.getDate())} 15:30:00`;

        const token = instrument.instrument_token;
        const url = `https://api.kite.trade/instruments/historical/${token}/${job.interval}?from=${encodeURIComponent(fromStr)}&to=${encodeURIComponent(toStr)}`;

        let candles = [];
        try {
            candles = await withRetry(async () => {
                const res = await fetch(url, {
                    headers: {
                        'Authorization': `token ${apiKey}:${accessToken}`,
                        'X-Kite-Version': '3'
                    }
                });
                if (res.status === 429) {
                    const e = new Error('Rate limit hit'); e.status = 429; throw e;
                }
                if (!res.ok) {
                    const txt = await res.text();
                    throw new Error(`Zerodha API ${res.status}: ${txt.slice(0, 200)}`);
                }
                const data = await res.json();
                return data?.data?.candles || [];
            });
        } catch (err) {
            await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                status: 'failed', error: err.message
            });
            return Response.json({ status: 'failed', reason: err.message });
        }

        console.log(`Got ${candles.length} candles for ${stock.ticker}`);

        if (candles.length === 0) {
            await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
                status: 'failed', error: 'No candles returned from Zerodha'
            });
            return Response.json({ status: 'failed', reason: 'No candles returned' });
        }

        // ── 5. Delete existing records page-by-page ───────────────────────────────
        let deletedTotal = 0;
        const PAGE_SIZE = 500;
        while (true) {
            const existing = await withRetry(() =>
                base44.asServiceRole.entities.HistoricalStockData.filter(
                    { stock_id: job.stock_id, interval: job.interval },
                    undefined, PAGE_SIZE
                )
            );
            if (existing.length === 0) break;

            for (const r of existing) {
                await withRetry(() =>
                    base44.asServiceRole.entities.HistoricalStockData.delete(r.id)
                );
                await sleep(60); // throttle to ~16 deletes/sec
            }
            deletedTotal += existing.length;
            console.log(`Deleted ${deletedTotal} records so far for ${stock.ticker}...`);
            if (existing.length < PAGE_SIZE) break;
        }
        console.log(`Total deleted: ${deletedTotal} for ${stock.ticker}`);

        // ── 6. Bulk insert new candles in batches of 100 ──────────────────────────
        const records = candles.map(c => ({
            stock_id: job.stock_id,
            ticker: stock.ticker,
            instrument_token: String(token),
            timestamp: c[0],
            interval: job.interval,
            open: c[1], high: c[2], low: c[3], close: c[4], volume: c[5]
        }));

        const INSERT_BATCH = 100;
        for (let i = 0; i < records.length; i += INSERT_BATCH) {
            await withRetry(() =>
                base44.asServiceRole.entities.HistoricalStockData.bulkCreate(
                    records.slice(i, i + INSERT_BATCH)
                )
            );
            if (i + INSERT_BATCH < records.length) await sleep(300);
        }

        // ── 7. Mark job done ──────────────────────────────────────────────────────
        await base44.asServiceRole.entities.HistoricalDataJob.update(job.id, {
            status: 'done',
            candles_saved: records.length
        });

        console.log(`✓ Done: saved ${records.length} candles for ${stock.ticker}`);
        return Response.json({
            status: 'success',
            ticker: stock.ticker,
            candles_saved: records.length
        });

    } catch (error) {
        console.error('processHistoricalDataJob fatal error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});