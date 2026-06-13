import mongoose from 'mongoose';

const TechnicalAnalysisSchema = new mongoose.Schema({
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
  interval: {
    type: String,
    default: 'day',
  },
  current_price: {
    type: Number,
  },
  trend: {
    type: String,
    enum: ['Strong Uptrend', 'Uptrend', 'Sideways', 'Downtrend', 'Strong Downtrend'],
  },
  support_levels: {
    type: [Number],
    default: [],
  },
  resistance_levels: {
    type: [Number],
    default: [],
  },
  rsi: {
    type: Number,
  },
  rsi_signal: {
    type: String,
    enum: ['Overbought', 'Neutral', 'Oversold'],
  },
  macd_signal: {
    type: String,
    enum: ['Bullish', 'Bearish', 'Neutral'],
  },
  macd_value: {
    type: Number,
  },
  macd_signal_value: {
    type: Number,
  },
  macd_histogram: {
    type: Number,
  },
  sma_20: {
    type: Number,
  },
  sma_50: {
    type: Number,
  },
  sma_200: {
    type: Number,
  },
  ema_20: {
    type: Number,
  },
  price_vs_sma20: {
    type: String,
    enum: ['Above', 'Below'],
  },
  price_vs_sma50: {
    type: String,
    enum: ['Above', 'Below'],
  },
  price_vs_sma200: {
    type: String,
    enum: ['Above', 'Below'],
  },
  golden_cross: {
    type: Boolean,
  },
  death_cross: {
    type: Boolean,
  },
  bollinger_upper: {
    type: Number,
  },
  bollinger_lower: {
    type: Number,
  },
  bollinger_middle: {
    type: Number,
  },
  bollinger_signal: {
    type: String,
    enum: ['Near Upper Band', 'Near Middle', 'Near Lower Band'],
  },
  volume_trend: {
    type: String,
    enum: ['Increasing', 'Decreasing', 'Neutral'],
  },
  avg_volume_20d: {
    type: Number,
  },
  candlestick_patterns: {
    type: [String],
    default: [],
  },
  chart_patterns: {
    type: [String],
    default: [],
  },
  technical_summary: {
    type: String,
    default: '',
  },
  technical_signal: {
    type: String,
    enum: ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'],
  },
  target_price_technical: {
    type: Number,
  },
  stop_loss: {
    type: Number,
  },
  risk_reward_ratio: {
    type: Number,
  },
  analysis_status: {
    type: String,
    enum: ['pending', 'completed', 'failed'],
    default: 'pending',
  },
  supertrend_value: {
    type: Number,
  },
  supertrend_signal: {
    type: String,
    enum: ['Uptrend', 'Downtrend'],
  },
  supertrend_series: [
    {
      date: String,
      close: Number,
      supertrend: Number,
      trend: String,
    },
  ],
});

export default mongoose.model('TechnicalAnalysis', TechnicalAnalysisSchema);
