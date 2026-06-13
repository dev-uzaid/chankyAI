import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch user's stock portfolio
    const portfolioItems = await base44.entities.Portfolio.filter({ created_by: user.email });
    const stockItems = portfolioItems.filter(p => p.item_type === 'stock');

    if (stockItems.length === 0) {
      return Response.json({ chartData: [] });
    }

    // Get unique stock_ids and build a map of ticker -> holdings
    const tickerHoldings = {};
    for (const item of stockItems) {
      const ticker = item.ticker_or_code;
      if (!tickerHoldings[ticker]) tickerHoldings[ticker] = [];
      tickerHoldings[ticker].push({ quantity: item.quantity || 0, purchase_date: item.purchase_date });
    }

    const tickers = Object.keys(tickerHoldings);

    // Calculate date range: last 365 days
    const endDate = new Date();
    const startDate = new Date();
    startDate.setFullYear(startDate.getFullYear() - 1);
    const startDateStr = startDate.toISOString().split('T')[0];

    // Fetch historical data for all tickers in parallel
    const historicalDataPromises = tickers.map(ticker =>
      base44.asServiceRole.entities.HistoricalStockData.filter(
        { ticker, interval: 'day' },
        'timestamp',
        500
      ).then(data => ({ ticker, data }))
    );

    const historicalResults = await Promise.all(historicalDataPromises);

    // Build a map: { ticker -> { dateStr -> close } }
    const priceMap = {};
    for (const { ticker, data } of historicalResults) {
      priceMap[ticker] = {};
      for (const candle of data) {
        const dateStr = candle.timestamp.split('T')[0];
        if (dateStr >= startDateStr) {
          priceMap[ticker][dateStr] = candle.close;
        }
      }
    }

    // Collect all trading dates across all tickers
    const allDates = new Set();
    for (const ticker of tickers) {
      for (const dateStr of Object.keys(priceMap[ticker] || {})) {
        allDates.add(dateStr);
      }
    }

    const sortedDates = Array.from(allDates).sort();

    // For each date, calculate total portfolio value
    // carry forward last known price if no data for a specific date
    const lastKnownPrice = {};
    const chartData = [];

    for (const dateStr of sortedDates) {
      let totalValue = 0;
      let hasAnyData = false;

      for (const ticker of tickers) {
        if (priceMap[ticker] && priceMap[ticker][dateStr]) {
          lastKnownPrice[ticker] = priceMap[ticker][dateStr];
        }

        const price = lastKnownPrice[ticker];
        if (price) {
          const holdings = tickerHoldings[ticker];
          // Only count holdings purchased on or before this date
          const qty = holdings.reduce((sum, h) => {
            const purchaseDate = h.purchase_date ? h.purchase_date.split('T')[0] : '2000-01-01';
            if (purchaseDate <= dateStr) {
              return sum + (h.quantity || 0);
            }
            return sum;
          }, 0);
          totalValue += qty * price;
          hasAnyData = true;
        }
      }

      if (hasAnyData) {
        chartData.push({
          date: dateStr,
          totalValue: Math.round(totalValue),
        });
      }
    }

    return Response.json({ chartData });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});