import mongoose from 'mongoose';

const MutualFundAnalysisSchema = new mongoose.Schema({
  fund_name: {
    type: String,
    required: true,
  },
  scheme_code: {
    type: String,
    required: true,
    index: true,
  },
  recommendation: {
    type: String,
    enum: ['Highly Recommended', 'Recommended', 'Neutral', 'Not Recommended'],
  },
  analysis_status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'pending',
  },
  return_1y: {
    type: Number,
  },
  return_3y: {
    type: Number,
  },
  return_5y: {
    type: Number,
  },
  current_nav: {
    type: Number,
  },
  risk_rating: {
    type: String,
    enum: ['Low', 'Moderately Low', 'Moderate', 'Moderately High', 'High'],
  },
  analysis_summary: {
    type: String,
    default: '',
  },
  analysis_date: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

export default mongoose.model('MutualFundAnalysis', MutualFundAnalysisSchema);
