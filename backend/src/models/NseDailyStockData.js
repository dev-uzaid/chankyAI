import mongoose from 'mongoose';

const NseDailyStockDataSchema = new mongoose.Schema({
  stock_id: {
    type: String,
    required: true,
    index: true,
  },
  ticker: {
    type: String,
    required: true,
    uppercase: true,
    trim: true,
    index: true,
  },
  date: {
    type: Date,
    required: true,
    index: true,
  },
  close_price: {
    type: Number,
    required: true,
  },
});

NseDailyStockDataSchema.index({ stock_id: 1, date: -1 }, { unique: true });

export default mongoose.model('NseDailyStockData', NseDailyStockDataSchema);
