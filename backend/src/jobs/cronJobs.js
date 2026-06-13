import cron from 'node-cron';
import { updateLiveQuotes } from '../services/zerodhaService.js';
import ZerodhaToken from '../models/ZerodhaToken.js';
import StockPending from '../models/StockPending.js';
import Stock from '../models/Stock.js';

// Setup background crons
export const initSchedulers = () => {
  console.log('Initializing background cron schedulers...');

  // 1. Refresh live stock prices during market hours (Monday-Friday at 9:30 AM, 1:00 PM, 4:00 PM IST)
  // Crons run in server local timezone. To map to IST (GMT+5:30), we adjust or run regularly.
  // We can also schedule a recurring check every hour during market hours
  cron.schedule('0 9,13,16 * * 1-5', async () => {
    console.log('Cron triggered: Refreshing live stock quotes from Zerodha...');
    try {
      const result = await updateLiveQuotes();
      console.log(`Cron success: Updated quotes for ${result.updated_stocks} stocks.`);
    } catch (err) {
      console.error('Cron failure in updateLiveQuotes:', err.message);
    }
  });

  // 2. Prune expired Zerodha session tokens daily at midnight
  cron.schedule('0 0 * * *', async () => {
    console.log('Cron triggered: Cleaning expired Zerodha session tokens...');
    try {
      const result = await ZerodhaToken.deleteMany({ token_expiry: { $lt: new Date() } });
      console.log(`Cron success: Removed ${result.deletedCount} expired Zerodha tokens.`);
    } catch (err) {
      console.error('Cron failure in token pruning:', err.message);
    }
  });

  // 3. Daily check for Stock Pending reviews
  cron.schedule('0 1 * * *', async () => {
    console.log('Cron triggered: Reviewing pending stocks...');
    try {
      const pendings = await StockPending.find({ status: 'pending' });
      for (const p of pendings) {
        // If it got added to master in the background, mark it resolved
        const exists = await Stock.findOne({ ticker: p.ticker });
        if (exists) {
          p.status = 'added_to_master';
          p.notes = `Auto-resolved by daily check. Stock exists in Master.`;
          await p.save();
        }
      }
      console.log(`Cron success: Reviewed ${pendings.length} pending items.`);
    } catch (err) {
      console.error('Cron failure in pending review:', err.message);
    }
  });
};
