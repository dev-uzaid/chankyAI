import { KiteConnect } from 'kiteconnect';
import ZerodhaToken from '../models/ZerodhaToken.js';
import ZerodhaInstrument from '../models/ZerodhaInstrument.js';
import Stock from '../models/Stock.js';
import HistoricalStockData from '../models/HistoricalStockData.js';
import NseDailyStockData from '../models/NseDailyStockData.js';
import HistoricalDataJob from '../models/HistoricalDataJob.js';

let activeKiteClient = null;

// Retrieves the latest ZerodhaToken and instantiates KiteConnect
const getKiteClient = async () => {
  if (activeKiteClient) return activeKiteClient;

  const mode = process.env.ZERODHA_MODE || 'mock';
  if (mode === 'mock') return null;

  try {
    const latestToken = await ZerodhaToken.findOne().sort({ created_date: -1 });
    if (!latestToken) {
      console.warn('No active Zerodha token found. Run authorization first.');
      return null;
    }

    const kite = new KiteConnect({
      api_key: process.env.ZERODHA_API_KEY || 'qftpdppelf86the3',
    });
    kite.setAccessToken(latestToken.access_token);
    activeKiteClient = kite;
    return kite;
  } catch (err) {
    console.error('Failed to initialize Kite client:', err);
    return null;
  }
};

// Authenticate request token and exchange for access token
export const authenticateZerodha = async (requestToken) => {
  const mode = process.env.ZERODHA_MODE || 'mock';

  if (mode === 'mock') {
    console.log('Mocking Zerodha authentication callback...');
    const mockToken = `mock_access_token_${Math.random().toString(36).substring(2)}`;
    await ZerodhaToken.create({
      access_token: mockToken,
      token_expiry: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });
    return { access_token: mockToken, status: 'success' };
  }

  try {
    const apiKey = process.env.ZERODHA_API_KEY || 'qftpdppelf86the3';
    const apiSecret = process.env.ZERODHA_API_SECRET;

    if (!apiSecret) {
      throw new Error('ZERODHA_API_SECRET environment variable is missing.');
    }

    const kite = new KiteConnect({ api_key: apiKey });
    const response = await kite.generateSession(requestToken, apiSecret);

    await ZerodhaToken.create({
      access_token: response.access_token,
      token_expiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    activeKiteClient = null; // force re-init
    return { access_token: response.access_token, status: 'success' };
  } catch (error) {
    console.error('Kite token exchange failed:', error);
    throw error;
  }
};

// Sync all instruments (equities/mutual funds/etc) from Kite Connect
export const syncInstruments = async () => {
  const mode = process.env.ZERODHA_MODE || 'mock';

  if (mode === 'mock') {
    console.log('Mocking Zerodha instruments sync...');
    // Create standard mock instruments for NSE/BSE
    const mockEquities = [
      { instrument_token: 341249, tradingsymbol: 'RELIANCE', name: 'RELIANCE INDUSTRIES LTD', exchange: 'NSE' },
      { instrument_token: 2953217, tradingsymbol: 'TCS', name: 'TATA CONSULTANCY SERVICES LTD', exchange: 'NSE' },
      { instrument_token: 408065, tradingsymbol: 'INFY', name: 'INFOSYS LTD', exchange: 'NSE' },
      { instrument_token: 3045, tradingsymbol: 'SBIN', name: 'STATE BANK OF INDIA', exchange: 'NSE' },
      { instrument_token: 340481, tradingsymbol: 'HDFCBANK', name: 'HDFC BANK LTD', exchange: 'NSE' },
      { instrument_token: 1270529, tradingsymbol: 'ICICIBANK', name: 'ICICI BANK LTD', exchange: 'NSE' },
      { instrument_token: 2561, tradingsymbol: 'AXISBANK', name: 'AXIS BANK LTD', exchange: 'NSE' },
      { instrument_token: 134657, tradingsymbol: 'ITC', name: 'ITC LTD', exchange: 'NSE' },
      { instrument_token: 1393665, tradingsymbol: 'BHARTIARTL', name: 'BHARTI AIRTEL LTD', exchange: 'NSE' },
      { instrument_token: 1667585, tradingsymbol: 'LTIM', name: 'LTIMINDTREE LTD', exchange: 'NSE' },
    ];

    await ZerodhaInstrument.deleteMany({});
    await ZerodhaInstrument.insertMany(mockEquities);
    return { status: 'success', total_instruments: mockEquities.length };
  }

  try {
    const kite = await getKiteClient();
    if (!kite) throw new Error('Kite client not initialized. Authorize first.');

    console.log('Downloading Zerodha instruments list (this can take a moment)...');
    const instruments = await kite.getInstruments();
    
    // Filter to NSE/BSE equities
    const filtered = instruments.filter(
      (inst) => (inst.exchange === 'NSE' || inst.exchange === 'BSE') && inst.segment === 'EQ'
    );

    console.log(`Clearing cached instruments and saving ${filtered.length} instruments...`);
    await ZerodhaInstrument.deleteMany({});

    // Bulk save in batches
    const batchSize = 2000;
    for (let i = 0; i < filtered.length; i += batchSize) {
      const batch = filtered.slice(i, i + batchSize).map((inst) => ({
        instrument_token: inst.instrument_token,
        exchange_token: inst.exchange_token,
        tradingsymbol: inst.tradingsymbol,
        name: inst.name,
        last_price: inst.last_price,
        expiry: inst.expiry,
        strike: inst.strike,
        tick_size: inst.tick_size,
        lot_size: inst.lot_size,
        instrument_type: inst.instrument_type,
        segment: inst.segment,
        exchange: inst.exchange,
      }));
      await ZerodhaInstrument.insertMany(batch);
    }

    return { status: 'success', total_instruments: filtered.length };
  } catch (error) {
    console.error('Instruments sync failed:', error);
    throw error;
  }
};

// Fetch historical OHLCV data
export const fetchHistoricalCandles = async (stockId, interval = 'day', days = 365) => {
  const stock = await Stock.findById(stockId);
  if (!stock) throw new Error('Stock not found');

  const mode = process.env.ZERODHA_MODE || 'mock';

  if (mode === 'mock') {
    console.log(`Generating mock historical candles for ${stock.ticker} (${days} days)...`);
    
    // Baseline prices
    const prices = {
      RELIANCE: 2450,
      TCS: 3850,
      INFY: 1530,
      SBIN: 820,
      HDFCBANK: 1580,
      ICICIBANK: 1120,
      AXISBANK: 1140,
      ITC: 430,
      BHARTIARTL: 1380,
      LTIM: 4800,
    };
    
    let currentClose = prices[stock.ticker] || 1000;
    const now = new Date();
    const mockCandles = [];
    const dailyPrices = [];

    // Calculate dates backwards
    for (let i = days; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      
      // Skip weekends
      if (d.getDay() === 0 || d.getDay() === 6) continue;

      // Random Walk price change
      const pctChange = (Math.random() - 0.48) * 0.03; // slightly biased positive long-term
      const open = currentClose;
      const close = currentClose * (1 + pctChange);
      const high = Math.max(open, close) * (1 + Math.random() * 0.015);
      const low = Math.min(open, close) * (1 - Math.random() * 0.015);
      const volume = Math.floor(Math.random() * 1500000) + 100000;

      currentClose = close;

      mockCandles.push({
        stock_id: stock._id.toString(),
        ticker: stock.ticker,
        interval,
        timestamp: d,
        open: parseFloat(open.toFixed(2)),
        high: parseFloat(high.toFixed(2)),
        low: parseFloat(low.toFixed(2)),
        close: parseFloat(close.toFixed(2)),
        volume,
      });

      if (interval === 'day') {
        dailyPrices.push({
          stock_id: stock._id.toString(),
          ticker: stock.ticker,
          date: d,
          close_price: parseFloat(close.toFixed(2)),
        });
      }
    }

    // Save candles
    await HistoricalStockData.deleteMany({ stock_id: stock._id.toString(), interval });
    await HistoricalStockData.insertMany(mockCandles);

    if (dailyPrices.length > 0) {
      await NseDailyStockData.deleteMany({ stock_id: stock._id.toString() });
      await NseDailyStockData.insertMany(dailyPrices);
    }

    return { status: 'success', ticker: stock.ticker, candles_saved: mockCandles.length };
  }

  try {
    const kite = await getKiteClient();
    if (!kite) throw new Error('Kite client not initialized. Authorize first.');

    // Lookup token
    const cachedInst = await ZerodhaInstrument.findOne({ tradingsymbol: stock.ticker, exchange: stock.exchange });
    const instrumentToken = cachedInst ? cachedInst.instrument_token : stock.zerodha_instrument_token;
    if (!instrumentToken) {
      throw new Error(`Zerodha instrument token missing for ${stock.ticker}`);
    }

    const toDate = new Date();
    const fromDate = new Date();
    fromDate.setDate(toDate.getDate() - days);

    console.log(`Fetching Kite historical candles for ${stock.ticker} from ${fromDate.toISOString().slice(0, 10)}...`);
    const response = await kite.getHistoricalData(instrumentToken, interval, fromDate, toDate);

    const savedCandles = response.map((c) => ({
      stock_id: stock._id.toString(),
      ticker: stock.ticker,
      interval,
      timestamp: new Date(c.date),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volume: c.volume,
    }));

    await HistoricalStockData.deleteMany({ stock_id: stock._id.toString(), interval });
    await HistoricalStockData.insertMany(savedCandles);

    if (interval === 'day') {
      const dailyPrices = response.map((c) => ({
        stock_id: stock._id.toString(),
        ticker: stock.ticker,
        date: new Date(c.date),
        close_price: c.close,
      }));
      await NseDailyStockData.deleteMany({ stock_id: stock._id.toString() });
      await NseDailyStockData.insertMany(dailyPrices);
    }

    return { status: 'success', ticker: stock.ticker, candles_saved: savedCandles.length };
  } catch (error) {
    console.error(`Kite historical candles fetch failed for ${stock.ticker}:`, error);
    throw error;
  }
};

// Gets the latest quotes for a list of stocks (or updates all)
export const updateLiveQuotes = async (stockIds = []) => {
  const query = stockIds.length > 0 ? { _id: { $in: stockIds } } : {};
  const stocks = await Stock.find(query);
  const mode = process.env.ZERODHA_MODE || 'mock';

  if (mode === 'mock') {
    let count = 0;
    const now = new Date();
    for (const stock of stocks) {
      const latestPriceObj = await NseDailyStockData.findOne({ stock_id: stock._id.toString() }).sort({ date: -1 });
      let currentPrice = latestPriceObj ? latestPriceObj.close_price : 100;
      
      // Add slight jitter
      const change = (Math.random() - 0.5) * 0.01;
      currentPrice = parseFloat((currentPrice * (1 + change)).toFixed(2));

      await NseDailyStockData.create({
        stock_id: stock._id.toString(),
        ticker: stock.ticker,
        date: now,
        close_price: currentPrice,
      });

      // Update current value of tranches
      await updateTrancheHoldings(stock._id.toString(), currentPrice);
      count++;
    }
    return { status: 'success', updated_stocks: count };
  }

  try {
    const kite = await getKiteClient();
    if (!kite) throw new Error('Kite client not initialized. Authorize first.');

    // Look up instrument tokens for selected stocks
    const queryTokens = [];
    const tokenToStockMap = {};

    for (const stock of stocks) {
      let token = stock.zerodha_instrument_token;
      if (!token) {
        const cached = await ZerodhaInstrument.findOne({ tradingsymbol: stock.ticker, exchange: stock.exchange });
        if (cached) {
          token = cached.instrument_token;
          stock.zerodha_instrument_token = token;
          await stock.save();
        }
      }
      if (token) {
        queryTokens.push(`${stock.exchange}:${stock.ticker}`);
        tokenToStockMap[`${stock.exchange}:${stock.ticker}`] = stock._id.toString();
      }
    }

    if (queryTokens.length === 0) return { status: 'success', updated_stocks: 0 };

    console.log(`Fetching live quotes from Kite Connect for ${queryTokens.length} tickers...`);
    const quotes = await kite.getLTP(queryTokens);
    const now = new Date();
    let count = 0;

    for (const key of Object.keys(quotes)) {
      const price = quotes[key].last_price;
      const stockId = tokenToStockMap[key];
      if (stockId) {
        await NseDailyStockData.create({
          stock_id: stockId,
          ticker: key.split(':')[1],
          date: now,
          close_price: price,
        });

        await updateTrancheHoldings(stockId, price);
        count++;
      }
    }

    return { status: 'success', updated_stocks: count };
  } catch (error) {
    console.error('Kite live quote update failed:', error);
    throw error;
  }
};

// Helper: updates transaction values based on last close price
const updateTrancheHoldings = async (stockId, currentPrice) => {
  try {
    const holdings = await Portfolio.find({ reference_id: stockId, item_type: 'stock' });
    for (const tranche of holdings) {
      tranche.current_value = tranche.quantity * currentPrice;
      await tranche.save();
    }
  } catch (err) {
    console.error(`Failed to update portfolio items for stock ${stockId}:`, err);
  }
};

// --- Realtime WebSocket Broadcast ---

export const startRealtimeMarketFeed = (io) => {
  console.log('Starting Realtime Market Engine...');
  const mode = process.env.ZERODHA_MODE || 'mock';

  if (mode === 'mock') {
    // Set up a simulated interval pushing updates to Socket.IO clients
    setInterval(async () => {
      try {
        const activeSockets = io.sockets.sockets.size;
        if (activeSockets === 0) return; // skip if no clients listening

        const stocks = await Stock.find({ is_active: true });
        const ticks = [];
        const now = new Date();

        for (const stock of stocks) {
          const latestPriceObj = await NseDailyStockData.findOne({ stock_id: stock._id.toString() }).sort({ date: -1 });
          let basePrice = latestPriceObj ? latestPriceObj.close_price : 200;
          const fluctuation = (Math.random() - 0.5) * 0.003; // ±0.15% fluctuation
          const currentPrice = parseFloat((basePrice * (1 + fluctuation)).toFixed(2));

          const tick = {
            stock_id: stock._id.toString(),
            ticker: stock.ticker,
            price: currentPrice,
            change: parseFloat((currentPrice - basePrice).toFixed(2)),
            change_percent: parseFloat(((currentPrice - basePrice) / basePrice * 100).toFixed(2)),
            timestamp: now,
          };
          ticks.push(tick);
        }

        // Broadcast to clients in 'market-feed' channel
        io.emit('market-tick', ticks);
      } catch (err) {
        console.error('Error during mock price simulation:', err.message);
      }
    }, 3000); // every 3 seconds
  } else {
    // Live Kite WebSockets would connect here using KiteTicker
    console.log('Realtime Market Engine: Live mode initialized. Subscribing via KiteTicker requires active OAuth session.');
    // Under live mode, KiteTicker ticks will write prices to DB and invoke io.emit('market-tick', ticks)
  }
};
