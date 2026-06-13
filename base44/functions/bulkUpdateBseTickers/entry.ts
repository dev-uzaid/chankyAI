import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        const body = await req.json();
        const { records } = body;

        if (!records || records.length === 0) {
            return Response.json({ error: 'No records provided.' }, { status: 400 });
        }

        // Each record must have: id (Stock entity id), bse_ticker (new ticker)
        // Match by id, then update ticker to BSE ticker and exchange to BSE

        let successCount = 0;
        let failedCount = 0;
        const results = [];

        for (const record of records) {
            try {
                const stockId = record.id;
                const bseTicker = record.bse_ticker || record.ticker;

                if (!stockId) {
                    failedCount++;
                    results.push({ record, status: 'failed', reason: 'No stock id provided' });
                    continue;
                }

                if (!bseTicker) {
                    failedCount++;
                    results.push({ record, status: 'failed', reason: 'No BSE ticker provided' });
                    continue;
                }

                // Fetch existing stock to get old ticker for logging
                const stocks = await base44.asServiceRole.entities.Stock.filter({ id: stockId }, undefined, 1);
                if (stocks.length === 0) {
                    failedCount++;
                    results.push({ id: stockId, status: 'failed', reason: 'Stock not found with given id' });
                    continue;
                }

                const stock = stocks[0];

                // Update ticker to BSE ticker and exchange to BSE
                await base44.asServiceRole.entities.Stock.update(stockId, {
                    ticker: bseTicker.toString(),
                    exchange: 'BSE'
                });

                successCount++;
                results.push({ bse_ticker: bseTicker, old_ticker: stock.ticker, company: stock.company_name, status: 'success' });

            } catch (err) {
                failedCount++;
                results.push({ record, status: 'failed', reason: err.message });
            }
        }

        return Response.json({
            status: 'success',
            message: `Updated ${successCount}/${records.length} stocks with BSE tickers`,
            success: successCount,
            failed: failedCount,
            results
        });

    } catch (error) {
        console.error('bulkUpdateBseTickers error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});