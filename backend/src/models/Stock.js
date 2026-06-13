import mongoose from 'mongoose';

const StockSchema = new mongoose.Schema({
  ticker: {
    type: String,
    required: [true, 'Please add ticker symbol'],
    unique: true,
    uppercase: true,
    trim: true,
    index: true,
  },
  company_name: {
    type: String,
    required: [true, 'Please add company name'],
    trim: true,
  },
  exchange: {
    type: String,
    enum: ['NSE', 'BSE', 'Both'],
    default: 'NSE',
  },
  sector: {
    type: String,
    trim: true,
  },
  industry: {
    type: String,
    trim: true,
  },
  isin: {
    type: String,
    trim: true,
    index: true,
  },
  market_cap: {
    type: Number,
  },
  zerodha_instrument_token: {
    type: Number,
    index: true,
  },
  is_active: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Stock', StockSchema);
