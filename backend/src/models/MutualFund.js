import mongoose from 'mongoose';

const MutualFundSchema = new mongoose.Schema({
  scheme_code: {
    type: String,
    required: [true, 'Please add scheme code'],
    unique: true,
    trim: true,
    index: true,
  },
  fund_name: {
    type: String,
    required: [true, 'Please add fund name'],
    trim: true,
  },
  amc: {
    type: String,
    required: [true, 'Please add AMC name'],
    trim: true,
  },
  category: {
    type: String,
    trim: true,
  },
  sub_category: {
    type: String,
    trim: true,
  },
  fund_type: {
    type: String,
    trim: true,
  },
  nav: {
    type: Number,
  },
  aum_crores: {
    type: Number,
  },
  expense_ratio: {
    type: Number,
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

export default mongoose.model('MutualFund', MutualFundSchema);
