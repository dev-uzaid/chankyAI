import mongoose from 'mongoose';

const StockAnalysisSchema = new mongoose.Schema({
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
  company_name: {
    type: String,
    trim: true,
  },
  analysis_date: {
    type: Date,
    default: Date.now,
    index: true,
  },
  current_price: {
    type: Number,
  },
  pe_ratio: {
    type: Number,
  },
  week_52_high: {
    type: Number,
  },
  week_52_low: {
    type: Number,
  },
  market_cap_crores: {
    type: Number,
  },
  debt_to_equity: {
    type: Number,
  },
  beta: {
    type: Number,
  },
  historical_volatility: {
    type: Number,
  },
  max_drawdown_percent: {
    type: Number,
  },
  sharpe_ratio: {
    type: Number,
  },
  risk_metrics_available: {
    type: Boolean,
    default: false,
  },
  fundamental_data_available: {
    type: Boolean,
    default: false,
  },
  fundamental_analysis: {
    type: String,
    default: '',
  },
  sentiment_score: {
    type: Number,
  },
  sentiment_analysis: {
    type: String,
    default: '',
  },
  news_headlines: {
    type: [String],
    default: [],
  },
  social_media_sentiment: {
    twitter: { type: String, default: '' },
    reddit: { type: String, default: '' },
    youtube: { type: String, default: '' },
    overall: { type: String, default: '' },
  },
  analyst_reports_summary: {
    type: String,
    default: '',
  },
  geopolitical_impact_analysis: {
    type: String,
    default: '',
  },
  geopolitical_news_items: [
    {
      headline: String,
      source: String,
      impact: String,
    },
  ],
  predicted_return_short_term_percent: {
    type: Number,
  },
  predicted_return_long_term_percent: {
    type: Number,
  },
  predicted_return_percent: {
    type: Number,
  },
  predicted_return_bull_market_percent: {
    type: Number,
  },
  predicted_return_neutral_market_percent: {
    type: Number,
  },
  predicted_return_bear_market_percent: {
    type: Number,
  },
  recommendation: {
    type: String,
    enum: ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'],
  },
  confidence_level: {
    type: String,
    enum: ['High', 'Medium', 'Low'],
  },
  risk_level: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Very High'],
  },
  risk_quantification: {
    type: String,
    default: '',
  },
  outlier_justification: {
    type: String,
    default: '',
  },
  analysis_status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'pending',
  },
  batch_id: {
    type: String,
    trim: true,
  },
});

export default mongoose.model('StockAnalysis', StockAnalysisSchema);
