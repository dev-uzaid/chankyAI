import mongoose from 'mongoose';

const FundHouseReportSchema = new mongoose.Schema({
  stock_id: {
    type: String,
    required: true,
    index: true,
  },
  fund_house: {
    type: String,
    required: true,
    trim: true,
  },
  report_date: {
    type: Date,
    required: true,
    index: true,
  },
  report_type: {
    type: String,
    trim: true,
  },
  recommendation: {
    type: String,
    trim: true,
  },
  target_price: {
    type: Number,
  },
  summary: {
    type: String,
    default: '',
  },
  key_points: {
    type: [String],
    default: [],
  },
  file_url: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('FundHouseReport', FundHouseReportSchema);
