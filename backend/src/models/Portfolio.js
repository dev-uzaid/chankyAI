import mongoose from 'mongoose';

const PortfolioSchema = new mongoose.Schema({
  item_type: {
    type: String,
    enum: ['stock', 'mutual_fund'],
    required: [true, 'Please add item type'],
  },
  reference_id: {
    type: String, // Reference to Stock or MutualFund ID
    required: true,
  },
  ticker_or_code: {
    type: String,
    required: [true, 'Please add ticker or scheme code'],
    uppercase: true,
    trim: true,
  },
  name: {
    type: String,
    required: [true, 'Please add name'],
    trim: true,
  },
  owner_name: {
    type: String,
    default: 'Self',
    trim: true,
  },
  quantity: {
    type: Number,
    required: [true, 'Please add quantity'],
  },
  purchase_price: {
    type: Number,
    required: [true, 'Please add purchase price'],
  },
  purchase_date: {
    type: Date,
  },
  current_value: {
    type: Number,
  },
  is_from_master: {
    type: Boolean,
    default: true,
  },
  notes: {
    type: String,
    default: '',
  },
  created_by: {
    type: String, // email of the user
    required: true,
  },
  created_date: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Portfolio', PortfolioSchema);
