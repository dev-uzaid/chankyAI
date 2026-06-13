import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();

        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { stocksData, ownerName } = await req.json();

        if (!Array.isArray(stocksData) || stocksData.length === 0) {
            return Response.json({ error: 'Invalid or empty stocks data provided' }, { status: 400 });
        }

        let successCount = 0;
        let pendingCount = 0;
        let failedCount = 0;
        const pendingStocks = [];
        const errors = [];

        for (const item of stocksData) {
            try {
                if (!item.ticker || !item.name || !item.quantity || !item.purchase_price) {
                    errors.push(`Missing required fields for stock: ${JSON.stringify(item)}`);
                    failedCount++;
                    continue;
                }

                const existingStocks = await base44.asServiceRole.entities.Stock.filter({ ticker: item.ticker });
                const masterStock = existingStocks.length > 0 ? existingStocks[0] : null;

                const portfolioItem = {
                    item_type: 'stock',
                    ticker_or_code: item.ticker,
                    name: item.name,
                    owner_name: ownerName || 'Self',
                    quantity: parseFloat(item.quantity),
                    purchase_price: parseFloat(item.purchase_price),
                    purchase_date: item.purchase_date ? new Date(item.purchase_date).toISOString() : undefined,
                    notes: item.notes || '',
                };

                if (masterStock) {
                    portfolioItem.reference_id = masterStock.id;
                    portfolioItem.is_from_master = true;
                    await base44.entities.Portfolio.create(portfolioItem);
                    successCount++;
                } else {
                    portfolioItem.reference_id = item.ticker;
                    portfolioItem.is_from_master = false;
                    await base44.entities.Portfolio.create(portfolioItem);
                    successCount++;

                    const existingPending = await base44.entities.StockPending.filter({ ticker: item.ticker, status: 'pending' });
                    if (existingPending.length === 0) {
                        const newPending = await base44.entities.StockPending.create({
                            ticker: item.ticker,
                            company_name: item.name,
                            added_by: user.email,
                            status: 'pending',
                            notes: `Added via bulk upload to portfolio. Review for master addition.`
                        });
                        pendingStocks.push(newPending);
                        pendingCount++;
                    } else {
                        pendingCount++;
                    }
                }
            } catch (error) {
                console.error(`Failed to process stock ${item.ticker}:`, error.message);
                errors.push(`Failed to process ${item.ticker}: ${error.message}`);
                failedCount++;
            }
        }

        return Response.json({
            status: 'success',
            message: 'Bulk upload completed.',
            successCount,
            pendingCount,
            failedCount,
            pendingStocks: pendingStocks.map(s => ({ ticker: s.ticker, company_name: s.company_name })),
            errors
        });

    } catch (error) {
        console.error('Bulk upload portfolio stocks error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});