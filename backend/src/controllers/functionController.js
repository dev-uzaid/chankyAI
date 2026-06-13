import {
  authenticateZerodha,
  syncInstruments,
  updateLiveQuotes,
  fetchHistoricalCandles,
} from '../services/zerodhaService.js';
import { runTechnicalAnalysisJob } from '../services/technicalAnalysisService.js';
import { invokeLLM } from '../services/aiService.js';
import Portfolio from '../models/Portfolio.js';
import Stock from '../models/Stock.js';
import Watchlist from '../models/Watchlist.js';
import StockPending from '../models/StockPending.js';
import HistoricalStockData from '../models/HistoricalStockData.js';
import HistoricalDataJob from '../models/HistoricalDataJob.js';
import FundHouseReport from '../models/FundHouseReport.js';

// 1. Zerodha Auth Callback
export const handleZerodhaAuthCallback = async (req, res, next) => {
  try {
    const { request_token } = req.body;
    const result = await authenticateZerodha(request_token);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// 2. Fetch Latest Quotes / Zerodha Data
export const handleZerodhaData = async (req, res, next) => {
  try {
    const { stockIds } = req.body || {};
    const result = await updateLiveQuotes(stockIds);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// 3. Get Watchlist Stocks
export const handleGetAllWatchlistStocks = async (req, res, next) => {
  try {
    const userEmail = req.user.email;
    const watchlistItems = await Watchlist.find({ created_by: userEmail });
    const stockIds = watchlistItems.map((item) => item.stock_id);
    const stocks = await Stock.find({ _id: { $in: stockIds } });

    // Map watchlist items with stock details
    const mapped = watchlistItems.map((item) => {
      const stock = stocks.find((s) => s._id.toString() === item.stock_id);
      return {
        id: item._id.toString(),
        stock_id: item.stock_id,
        ticker: stock ? stock.ticker : '',
        company_name: stock ? stock.company_name : '',
        notes: item.notes || '',
        target_price: item.target_price || null,
      };
    });

    res.json({ status: 'success', stocks: mapped });
  } catch (error) {
    next(error);
  }
};

// 4. Fetch Historical Data (Job queuing)
export const handleFetchHistoricalData = async (req, res, next) => {
  try {
    const { stockIds, interval = 'day', days = 365 } = req.body;
    if (!stockIds || stockIds.length === 0) {
      return res.status(400).json({ error: 'stockIds are required' });
    }

    const batchId = `batch_${Date.now()}`;
    const jobs = [];

    const stocks = await Stock.find({ _id: { $in: stockIds } });
    for (const stock of stocks) {
      const job = await HistoricalDataJob.create({
        batch_id: batchId,
        ticker: stock.ticker,
        stock_id: stock._id.toString(),
        status: 'pending',
      });
      jobs.push(job);
    }

    res.json({
      status: 'queued',
      batch_id: batchId,
      total: jobs.length,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Process single Historical Data Job
export const handleProcessHistoricalDataJob = async (req, res, next) => {
  try {
    const nextJob = await HistoricalDataJob.findOne({ status: 'pending' }).sort({ created_date: 1 });
    if (!nextJob) {
      return res.json({ status: 'idle', message: 'No pending historical data jobs' });
    }

    nextJob.status = 'processing';
    await nextJob.save();

    try {
      const result = await fetchHistoricalCandles(nextJob.stock_id, 'day', 365);
      nextJob.status = 'done';
      nextJob.candles_saved = result.candles_saved;
      await nextJob.save();
      res.json({ status: 'success', ticker: nextJob.ticker, candles_saved: result.candles_saved });
    } catch (err) {
      nextJob.status = 'failed';
      nextJob.error_message = err.message;
      await nextJob.save();
      res.json({ status: 'failed', ticker: nextJob.ticker, error: err.message });
    }
  } catch (error) {
    next(error);
  }
};

// 6. Perform Technical Analysis
export const handlePerformTechnicalAnalysis = async (req, res, next) => {
  try {
    const { stockIds, interval = 'day' } = req.body;
    if (!stockIds || stockIds.length === 0) {
      return res.status(400).json({ error: 'stockIds are required' });
    }

    const results = [];
    for (const stockId of stockIds) {
      try {
        const result = await runTechnicalAnalysisJob(stockId, interval);
        results.push(result);
      } catch (err) {
        results.push({ status: 'failed', stockId, reason: err.message });
      }
    }

    res.json({ status: 'success', ticker: results[0]?.ticker, results });
  } catch (error) {
    next(error);
  }
};

// 7. Sync Instruments
export const handleFetchZerodhaInstruments = async (req, res, next) => {
  try {
    const result = await syncInstruments();
    res.json(result);
  } catch (error) {
    next(error);
  }
};

// 8. Bulk Upload Portfolio Stocks
export const handleBulkUploadPortfolioStocks = async (req, res, next) => {
  try {
    const { stocksData, ownerName } = req.body;
    const userEmail = req.user.email;

    if (!Array.isArray(stocksData) || stocksData.length === 0) {
      return res.status(400).json({ error: 'Invalid or empty stocks data provided' });
    }

    let successCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    const pendingStocks = [];
    const errors = [];

    for (const item of stocksData) {
      try {
        if (!item.ticker || !item.name || !item.quantity || !item.purchase_price) {
          errors.push(`Missing fields for stock: ${JSON.stringify(item)}`);
          failedCount++;
          continue;
        }

        const masterStock = await Stock.findOne({ ticker: item.ticker });

        const portfolioItem = {
          item_type: 'stock',
          ticker_or_code: item.ticker,
          name: item.name,
          owner_name: ownerName || 'Self',
          quantity: parseFloat(item.quantity),
          purchase_price: parseFloat(item.purchase_price),
          purchase_date: item.purchase_date ? new Date(item.purchase_date) : undefined,
          notes: item.notes || '',
          created_by: userEmail,
        };

        if (masterStock) {
          portfolioItem.reference_id = masterStock._id.toString();
          portfolioItem.is_from_master = true;
          portfolioItem.current_value = portfolioItem.quantity * masterStock.market_cap; // temporary close
          await Portfolio.create(portfolioItem);
          successCount++;
        } else {
          portfolioItem.reference_id = item.ticker;
          portfolioItem.is_from_master = false;
          portfolioItem.current_value = portfolioItem.quantity * portfolioItem.purchase_price;
          await Portfolio.create(portfolioItem);
          successCount++;

          const existingPending = await StockPending.findOne({ ticker: item.ticker, status: 'pending' });
          if (!existingPending) {
            const newPending = await StockPending.create({
              ticker: item.ticker,
              company_name: item.name,
              added_by: userEmail,
              status: 'pending',
              notes: 'Added via bulk upload to portfolio.',
            });
            pendingStocks.push(newPending);
            pendingCount++;
          } else {
            pendingCount++;
          }
        }
      } catch (error) {
        errors.push(`Failed to process ${item.ticker}: ${error.message}`);
        failedCount++;
      }
    }

    res.json({
      status: 'success',
      message: 'Bulk upload completed.',
      successCount,
      pendingCount,
      failedCount,
      pendingStocks: pendingStocks.map((s) => ({ ticker: s.ticker, company_name: s.company_name })),
      errors,
    });
  } catch (error) {
    next(error);
  }
};

// 9. Process NSE Stock Masters Upload
export const handleProcessNseCsv = async (req, res, next) => {
  try {
    const { chunk } = req.body;
    if (!Array.isArray(chunk)) {
      return res.status(400).json({ error: 'chunk parameter must be an array' });
    }

    let saved = 0;
    for (const item of chunk) {
      if (!item.SYMBOL || !item.NAME_OF_COMPANY) continue;
      
      const ticker = item.SYMBOL.trim();
      const company_name = item.NAME_OF_COMPANY.trim();
      const sector = item.SECTOR ? item.SECTOR.trim() : '';
      const isin = item.ISIN_NUMBER ? item.ISIN_NUMBER.trim() : '';

      await Stock.findOneAndUpdate(
        { ticker },
        {
          ticker,
          company_name,
          exchange: 'NSE',
          sector,
          isin,
          is_active: true,
        },
        { upsert: true, new: true }
      );
      saved++;
    }

    res.json({ status: 'success', saved });
  } catch (error) {
    next(error);
  }
};

// 10. Bulk Update BSE Tickers Mapping
export const handleBulkUpdateBseTickers = async (req, res, next) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records)) {
      return res.status(400).json({ error: 'records parameter must be an array' });
    }

    let updated = 0;
    for (const record of records) {
      if (!record.ticker || !record.bse_code) continue;
      const stock = await Stock.findOne({ ticker: record.ticker });
      if (stock) {
        stock.exchange = 'Both';
        // Cache code inside ISIN or similar fields if needed, or save custom fields
        await stock.save();
        updated++;
      }
    }
    res.json({ status: 'success', updated });
  } catch (error) {
    next(error);
  }
};

// 11. Search Fund House Analyst Reports
export const handleSearchFundHouseReports = async (req, res, next) => {
  try {
    const { query } = req.body;
    const reports = await FundHouseReport.find({
      $or: [
        { fund_house: { $regex: query, $options: 'i' } },
        { summary: { $regex: query, $options: 'i' } },
      ],
    });
    res.json({ status: 'success', reports });
  } catch (error) {
    next(error);
  }
};

// 12. Upload Fund House PDF Report
export const handleUploadFundHouseReport = async (req, res, next) => {
  try {
    const { stockId, fundHouse, reportDate, reportType, recommendation, targetPrice } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'PDF Report file is required' });
    }

    const fileUrl = `/uploads/${req.file.filename}`;

    console.log(`Analyzing uploaded report for stockId ${stockId}...`);

    // Run AI report parsing
    const aiPrompt = `You are a financial analyst. Read and summarize this fund house report details:
Fund House: ${fundHouse}
Report Type: ${reportType}
Recommendation: ${recommendation}
Target Price: ${targetPrice}

Provide a comprehensive, structured text summary (1-2 paragraphs) of the core research details and extract 3 key points.`;

    const aiResult = await invokeLLM({
      prompt: aiPrompt,
      response_json_schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Brief report summary' },
          key_points: { type: 'array', items: { type: 'string' }, description: '3 key bullets' },
        },
      },
    });

    const report = await FundHouseReport.create({
      stock_id: stockId,
      fund_house: fundHouse,
      report_date: reportDate ? new Date(reportDate) : new Date(),
      report_type: reportType,
      recommendation,
      target_price: targetPrice ? parseFloat(targetPrice) : null,
      summary: aiResult.summary,
      key_points: aiResult.key_points || [],
      file_url: fileUrl,
    });

    res.json({ status: 'success', report });
  } catch (error) {
    next(error);
  }
};

// 13. Get Historical Portfolio Values
export const handleGetHistoricalPortfolioValue = async (req, res, next) => {
  try {
    const userEmail = req.user.email;
    const holdings = await Portfolio.find({ created_by: userEmail });
    if (holdings.length === 0) {
      return res.json({ status: 'success', history: [] });
    }

    const stockTickers = [...new Set(holdings.filter((h) => h.item_type === 'stock').map((h) => h.ticker_or_code))];
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const candles = await HistoricalStockData.find({
      ticker: { $in: stockTickers },
      interval: 'day',
      timestamp: { $gte: thirtyDaysAgo },
    });

    const candlesByDate = {};
    candles.forEach((c) => {
      const dateStr = c.timestamp.toISOString().slice(0, 10);
      if (!candlesByDate[dateStr]) {
        candlesByDate[dateStr] = {};
      }
      candlesByDate[dateStr][c.ticker] = c.close;
    });

    const sortedDates = Object.keys(candlesByDate).sort();
    const history = sortedDates.map((dateStr) => {
      let value = 0;
      holdings.forEach((h) => {
        if (h.item_type === 'stock') {
          const price = candlesByDate[dateStr][h.ticker_or_code] || h.purchase_price;
          value += h.quantity * price;
        } else {
          // Mock Mutual Fund returns
          value += h.quantity * (h.current_value / h.quantity || h.purchase_price);
        }
      });
      return {
        date: dateStr,
        value: parseFloat(value.toFixed(2)),
      };
    });

    res.json({ status: 'success', data: { history } });
  } catch (error) {
    next(error);
  }
};
