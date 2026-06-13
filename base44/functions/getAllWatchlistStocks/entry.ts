import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized: Admin access required' }, { status: 403 });
        }

        // Use service role to fetch ALL watchlist items across all users (bypasses per-user RLS)
        // Try both list() and filter() methods with a high limit
        let allWatchlistStocks = [];
        try {
            allWatchlistStocks = await base44.asServiceRole.entities.Watchlist.list('-created_date', 2000);
        } catch (e1) {
            console.log('[WARN] list() failed, trying filter():', e1.message);
            allWatchlistStocks = await base44.asServiceRole.entities.Watchlist.filter({}, '-created_date', 2000);
        }

        console.log(`[INFO] Fetched ${allWatchlistStocks.length} watchlist items across all users`);

        return Response.json({ stocks: allWatchlistStocks, count: allWatchlistStocks.length });
    } catch (error) {
        console.error('[ERROR] getAllWatchlistStocks failed:', error.message);
        return Response.json({ error: error.message }, { status: 500 });
    }
});