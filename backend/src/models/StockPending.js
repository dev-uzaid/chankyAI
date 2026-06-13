import mongoose from 'mongoose';

const StockPendingSchema = new mongoose.Schema({
  ticker: {
    type: String,
    required: true,
    uppercase: true,
    trim: true,
  },
  company_name: {
    type: String,
    required: true,
    trim: true,
  },
  added_by: {
    type: String, // email of user
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'added_to_master', 'rejected'],
    default: 'pending',
  },
  notes: {
    type: String,
    default: '',
  },
  created_date: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('StockPending', StockPendingSchema);
