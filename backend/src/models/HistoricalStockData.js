import mongoose from 'mongoose';

const HistoricalStockDataSchema = new mongoose.Schema({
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
  interval: {
    type: String,
    required: true,
    trim: true,
  },
  timestamp: {
    type: Date,
    required: true,
    index: true,
  },
  open: {
    type: Number,
    required: true,
  },
  high: {
    type: Number,
    required: true,
  },
  low: {
    type: Number,
    required: true,
  },
  close: {
    type: Number,
    required: true,
  },
  volume: {
    type: Number,
    required: true,
  },
});

// Compound index to guarantee uniqueness of candles
HistoricalStockDataSchema.index({ stock_id: 1, interval: 1, timestamp: -1 }, { unique: true });

export default mongoose.model('HistoricalStockData', HistoricalStockDataSchema);
