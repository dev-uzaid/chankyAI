/**
 * fetchHistoricalData
 * 
 * This function NO LONGER processes data directly.
 * It simply enqueues one HistoricalDataJob per stock and returns immediately.
 * The actual data fetching is done by processHistoricalDataJob (called by a scheduled automation).
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        const body = await req.json();
        const { stockIds, interval = 'day', days = 365 } = body;

        if (!stockIds || stockIds.length === 0) {
            return Response.json({ error: 'stockIds are required' }, { status: 400 });
        }

        // Fetch stock info to get tickers
        const stocks = await base44.asServiceRole.entities.Stock.filter(
            { id: { "$in": stockIds } }, undefined, stockIds.length + 10
        );

        if (stocks.length === 0) {
            return Response.json({ error: 'No stocks found for the given IDs' }, { status: 404 });
        }

        const batchId = `batch_${Date.now()}`;

        // Delete any existing pending/failed jobs for these stocks+interval to avoid duplicates
        const existingJobs = await base44.asServiceRole.entities.HistoricalDataJob.filter(
            { interval, status: { "$in": ["pending", "processing"] } },
            undefined, 500
        );
        const existingForStocks = existingJobs.filter(j => stockIds.includes(j.stock_id));
        for (const job of existingForStocks) {
            await base44.asServiceRole.entities.HistoricalDataJob.delete(job.id);
        }

        // Enqueue one job per stock
        const jobs = stocks.map(stock => ({
            stock_id: stock.id,
            ticker: stock.ticker,
            interval,
            days,
            status: 'pending',
            batch_id: batchId
        }));

        await base44.asServiceRole.entities.HistoricalDataJob.bulkCreate(jobs);

        return Response.json({
            status: 'queued',
            message: `Queued ${jobs.length} stocks for historical data fetch. The scheduled automation will process them one by one.`,
            batch_id: batchId,
            total: jobs.length
        });

    } catch (error) {
        console.error('fetchHistoricalData error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});