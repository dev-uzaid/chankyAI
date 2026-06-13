import mongoose from 'mongoose';

const HistoricalDataJobSchema = new mongoose.Schema({
  batch_id: {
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
  stock_id: {
    type: String,
    required: true,
    index: true,
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'done', 'failed'],
    default: 'pending',
    index: true,
  },
  candles_saved: {
    type: Number,
    default: 0,
  },
  created_date: {
    type: Date,
    default: Date.now,
  },
  error_message: {
    type: String,
    default: '',
  },
});

export default mongoose.model('HistoricalDataJob', HistoricalDataJobSchema);
