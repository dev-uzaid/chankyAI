import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        // Authenticate user
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        // Parse JSON body to get fileContent (base64) and date
        const requestBody = await req.json();
        const { fileContent, date: dataDate } = requestBody;
        
        if (!fileContent) {
            return Response.json({ error: 'No file content provided' }, { status: 400 });
        }

        if (!dataDate) {
            return Response.json({ error: 'Date is required' }, { status: 400 });
        }

        // Decode base64 file content
        const decodedFileContent = atob(fileContent);
        console.log('Decoded file content (first 500 chars):', decodedFileContent.substring(0, 500));
        const lines = decodedFileContent.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);

        if (lines.length === 0) {
            return Response.json({ error: 'File is empty' }, { status: 400 });
        }

        console.log(`Processing ${lines.length} lines from CSV`);
        console.log('First 5 lines:', lines.slice(0, 5));

        // Find the header row (contains SYMBOL, OPEN, HIGH, etc.)
        let headerIndex = -1;
        let headers = [];
        
        for (let i = 0; i < Math.min(30, lines.length); i++) {
            const line = lines[i];
            console.log(`Checking line ${i}: '${line}'`);
            // Clean line for header detection and actual parsing
            const cleanedLineForDetection = line.replace(/"/g, '').replace(/[\r\n\ufeff]/g, '').replace(/\s+/g, ' ').toUpperCase().trim();
            console.log(`Cleaned line ${i} for detection: '${cleanedLineForDetection}'`);
            if (cleanedLineForDetection.includes('SYMBOL') && (cleanedLineForDetection.includes('OPEN') || cleanedLineForDetection.includes('LTP') || cleanedLineForDetection.includes('CLOSE') || cleanedLineForDetection.includes('PREV'))) {
                // Split and clean headers: remove quotes, newlines, BOM, normalize spaces
                headers = line.split(',').map(h => h.replace(/"/g, '').replace(/[\r\n\ufeff]/g, '').replace(/\s+/g, ' ').trim());
                headerIndex = i;
                console.log(`Found header at line ${i}:`, headers);
                break;
            }
        }

        if (headerIndex === -1) {
            return Response.json({ 
                error: 'Could not find header row in CSV. Expected columns like SYMBOL, OPEN, HIGH, etc.',
                debug: `Checked first ${Math.min(30, lines.length)} lines. First line: ${lines[0]}`
            }, { status: 400 });
        }

        // Map column names to indices with extensive variations
        const columnMap = {};
        headers.forEach((header, index) => {
            columnMap[header] = index;
            const normalized = header.toUpperCase();
            columnMap[normalized] = index;
            columnMap[normalized.replace(/\./g, '')] = index;
            columnMap[normalized.replace(/\./g, ' ')] = index;
            
            // Handle specific problematic headers
            if (normalized.includes('VOLUME') && normalized.includes('SHARES')) {
                columnMap['VOLUME'] = index;
                columnMap['VOLUME (SHARES)'] = index;
                columnMap['VOLUME(SHARES)'] = index;
            }
            if (normalized.includes('%CHNG') || normalized.includes('CHNG')) {
                columnMap['%CHNG'] = index;
                columnMap['PCTCHNG'] = index;
                columnMap['CHNG'] = index;
            }
            if (normalized.includes('52W H')) {
                columnMap['52WH'] = index;
                columnMap['52W H'] = index;
            }
            if (normalized.includes('52W L')) {
                columnMap['52WL'] = index;
                columnMap['52W L'] = index;
            }
            if (normalized.includes('30 D') && normalized.includes('CHNG')) {
                columnMap['30D %CHNG'] = index;
                columnMap['30D'] = index;
            }
            if (normalized.includes('365 D') && normalized.includes('CHNG')) {
                columnMap['365D %CHNG'] = index;
                columnMap['365D'] = index;
                columnMap['365 D % CHNG'] = index;
            }
            if (normalized.includes('P/E')) {
                columnMap['PE'] = index;
                columnMap['P E'] = index;
            }
            if (normalized.includes('PREV')) {
                columnMap['PREV. CLOSE'] = index;
                columnMap['PREV CLOSE'] = index;
            }
        });

        // Get all stocks from master
        const allStocks = await base44.asServiceRole.entities.Stock.list();
        const stockMap = {};
        allStocks.forEach(stock => {
            stockMap[stock.ticker] = stock;
        });

        let successCount = 0;
        let failedCount = 0;
        const errors = [];

        // Process data rows (skip header and any rows before it)
        for (let i = headerIndex + 1; i < lines.length; i++) {
            const line = lines[i];
            if (!line || line.startsWith(',,,')) continue; // Skip empty or separator lines
            
            const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
            
            try {
                // Ensure symbol is also cleaned, as CSV values can sometimes have similar issues
                const rawSymbol = values[columnMap['SYMBOL']] || values[columnMap['Symbol']];
                const symbol = rawSymbol ? rawSymbol.replace(/"/g, '').trim() : '';
                if (!symbol) continue;

                // Find the stock in master data
                const stock = stockMap[symbol];
                if (!stock) {
                    failedCount++;
                    errors.push(`Stock ${symbol} not found in master data`);
                    continue;
                }

                // Extract data - handle different column name variations
                const getColumnValue = (keys) => {
                    for (const key of keys) {
                        const index = columnMap[key];
                        if (index !== undefined && values[index]) {
                            return values[index];
                        }
                    }
                    return null;
                };

                const openPrice = parseFloat(getColumnValue(['OPEN', 'Open']) || 0);
                const highPrice = parseFloat(getColumnValue(['HIGH', 'High']) || 0);
                const lowPrice = parseFloat(getColumnValue(['LOW', 'Low']) || 0);
                const closePrice = parseFloat(getColumnValue(['LTP', 'CLOSE', 'Close', 'PREV. CLOSE', 'PREV CLOSE']) || 0);
                const volume = parseFloat(getColumnValue(['VOLUME', 'VOLUME (shares)', 'VOLUME (SHARES)', 'Volume', 'VOLUME(SHARES)']) || 0);
                const percentChange = parseFloat(getColumnValue(['%CHNG', '%CHANGE', 'PCTCHNG', 'CHNG']) || 0);
                const week52High = parseFloat(getColumnValue(['52W H', '52WH', '52 WEEK HIGH']) || 0);
                const week52Low = parseFloat(getColumnValue(['52W L', '52WL', '52 WEEK LOW']) || 0);
                const change30Day = parseFloat(getColumnValue(['30 D %CHNG', '30D %CHNG', '30D', '30 DAY']) || 0);
                const change365Day = parseFloat(getColumnValue(['365 D %CHNG', '365D %CHNG', '365D', '365 D % CHNG', '365 DAY']) || 0);
                const peRatio = parseFloat(getColumnValue(['P/E', 'PE', 'P E']) || 0);

                if (!closePrice || closePrice === 0) {
                    failedCount++;
                    errors.push(`Invalid close price for ${symbol}`);
                    continue;
                }

                // Check if data for this date already exists
                const existingData = await base44.asServiceRole.entities.NseDailyStockData.filter({
                    stock_id: stock.id,
                    date: dataDate
                });

                const dataRecord = {
                    stock_id: stock.id,
                    date: dataDate,
                    ticker: symbol,
                    open_price: openPrice || null,
                    high_price: highPrice || null,
                    low_price: lowPrice || null,
                    close_price: closePrice,
                    volume: volume || null,
                    percentage_change_daily: percentChange || null,
                    week_52_high: week52High || null,
                    week_52_low: week52Low || null,
                    change_30_day_percent: change30Day || null,
                    change_365_day_percent: change365Day || null,
                    pe_ratio: peRatio || null
                };

                if (existingData.length > 0) {
                    // Update existing record
                    await base44.asServiceRole.entities.NseDailyStockData.update(
                        existingData[0].id,
                        dataRecord
                    );
                } else {
                    // Create new record
                    await base44.asServiceRole.entities.NseDailyStockData.create(dataRecord);
                }

                successCount++;
            } catch (error) {
                failedCount++;
                errors.push(`Error processing row ${i}: ${error.message}`);
            }
        }

        return Response.json({
            status: 'success',
            message: `NSE data processed successfully`,
            date: dataDate,
            total_processed: successCount + failedCount,
            success: successCount,
            failed: failedCount,
            errors: errors.slice(0, 10) // Return first 10 errors
        });

    } catch (error) {
        console.error('NSE CSV processing error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});