import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        // Get Zerodha token
        const tokens = await base44.asServiceRole.entities.ZerodhaToken.list('-created_date');
        if (tokens.length === 0) {
            return Response.json({ error: 'No Zerodha token found' }, { status: 401 });
        }

        let activeToken = null;
        for (const t of tokens) {
            if (t.token_expiry && new Date(t.token_expiry) > new Date()) {
                activeToken = t;
                break;
            }
        }

        if (!activeToken) {
            return Response.json({ error: 'Zerodha token expired' }, { status: 401 });
        }

        const apiKey = Deno.env.get("API_key_zerodha");
        const accessToken = activeToken.access_token;

        console.log('Fetching instruments from Zerodha...');
        
        const response = await fetch('https://api.kite.trade/instruments', {
            headers: {
                'Authorization': `token ${apiKey}:${accessToken}`,
                'X-Kite-Version': '3'
            }
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`Zerodha API error (${response.status}):`, errorText);
            let errorMessage = 'Failed to fetch instruments from Zerodha';
            if (response.status === 403) errorMessage = 'Zerodha session expired. Please re-authorize.';
            else if (response.status === 429) errorMessage = 'Zerodha API rate limit exceeded. Please try again later.';
            return Response.json({ error: errorMessage, status_code: response.status }, { status: response.status });
        }

        const csvText = await response.text();
        const lines = csvText.split('\n').filter(line => line.trim());
        
        // Skip header row
        const dataLines = lines.slice(1);
        console.log(`Processing ${dataLines.length} instruments from CSV...`);

        // Parse only NSE/BSE EQ instruments
        // Key: "EXCHANGE:TRADINGSYMBOL" -> instrument data from Zerodha (fresh)
        const freshInstrumentMap = new Map();
        for (const line of dataLines) {
            const parts = line.split(',');
            if (parts.length < 12) continue;

            const instrument_token = parts[0].trim();
            const exchange_token = parts[1].trim();
            const tradingsymbol = parts[2].trim();
            const name = parts[3].trim();
            const instrument_type = parts[9].trim();
            const segment = parts[10].trim();
            const exchange = parts[11].trim();

            if ((exchange === 'NSE' || exchange === 'BSE') && instrument_type === 'EQ') {
                const key = `${exchange}:${tradingsymbol}`;
                freshInstrumentMap.set(key, {
                    instrument_token,
                    exchange_token,
                    tradingsymbol,
                    name: name || tradingsymbol,
                    exchange,
                    instrument_type,
                    segment,
                    last_updated: new Date().toISOString()
                });
            }
        }

        console.log(`Found ${freshInstrumentMap.size} unique NSE/BSE EQ instruments from Zerodha.`);

        // Load existing instruments from DB
        const existingInstruments = await base44.asServiceRole.entities.ZerodhaInstrument.list();
        console.log(`Loaded ${existingInstruments.length} existing instruments from DB.`);

        // Build lookup of existing instruments by key
        const existingMap = new Map(); // key -> existing DB record
        for (const inst of existingInstruments) {
            existingMap.set(`${inst.exchange}:${inst.tradingsymbol}`, inst);
        }

        const toInsert = [];
        const toUpdate = []; // { id, data }

        for (const [key, freshData] of freshInstrumentMap) {
            if (existingMap.has(key)) {
                const existing = existingMap.get(key);
                // Update if instrument_token or exchange_token has changed (Zerodha changes these daily)
                if (
                    existing.instrument_token !== freshData.instrument_token ||
                    existing.exchange_token !== freshData.exchange_token ||
                    existing.name !== freshData.name
                ) {
                    toUpdate.push({ id: existing.id, data: freshData });
                }
            } else {
                toInsert.push(freshData);
            }
        }

        console.log(`To insert: ${toInsert.length}, to update: ${toUpdate.length}, unchanged: ${freshInstrumentMap.size - toInsert.length - toUpdate.length}`);

        const withRetry = async (fn) => {
            let retries = 0;
            while (retries <= 5) {
                try {
                    return await fn();
                } catch (err) {
                    if (err.status === 429 && retries < 5) {
                        const wait = Math.pow(2, retries) * 2000;
                        console.log(`Rate limit hit. Waiting ${wait}ms before retry ${retries + 1}/5...`);
                        await new Promise(r => setTimeout(r, wait));
                        retries++;
                    } else {
                        throw err;
                    }
                }
            }
        };

        // Insert new instruments in batches
        const BATCH_SIZE = 500;
        let insertedCount = 0;
        for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
            const batch = toInsert.slice(i, i + BATCH_SIZE);
            await withRetry(() => base44.asServiceRole.entities.ZerodhaInstrument.bulkCreate(batch));
            insertedCount += batch.length;
            console.log(`Inserted ${insertedCount}/${toInsert.length} new instruments.`);
            if (i + BATCH_SIZE < toInsert.length) {
                await new Promise(r => setTimeout(r, 1500));
            }
        }

        // Update changed instruments one by one (tokens change daily, this is critical)
        let updatedCount = 0;
        const UPDATE_BATCH = 50;
        for (let i = 0; i < toUpdate.length; i += UPDATE_BATCH) {
            const batch = toUpdate.slice(i, i + UPDATE_BATCH);
            await Promise.all(batch.map(({ id, data }) =>
                withRetry(() => base44.asServiceRole.entities.ZerodhaInstrument.update(id, data))
            ));
            updatedCount += batch.length;
            console.log(`Updated ${updatedCount}/${toUpdate.length} instruments.`);
            if (i + UPDATE_BATCH < toUpdate.length) {
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        console.log(`Done. Inserted: ${insertedCount}, Updated: ${updatedCount}, Total in DB: ${existingInstruments.length + insertedCount}`);

        return Response.json({
            status: 'success',
            message: 'Zerodha instruments synced successfully (upsert)',
            inserted: insertedCount,
            updated: updatedCount,
            unchanged: freshInstrumentMap.size - insertedCount - updatedCount,
            total_instruments: existingInstruments.length + insertedCount,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Error fetching Zerodha instruments:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});