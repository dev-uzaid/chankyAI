import HistoricalStockData from '../models/HistoricalStockData.js';
import TechnicalAnalysis from '../models/TechnicalAnalysis.js';
import Stock from '../models/Stock.js';
import { invokeLLM } from './aiService.js';

// --- Technical Indicator Calculations ---

export function calcSMA(closes, period) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

export function calcEMA(closes, period) {
  if (closes.length < period) return null;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

export function calcRSI(closes, period = 14) {
  if (closes.length < period + 1) return null;
  let gains = 0,
    losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function calcMACD(closes) {
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);
  if (ema12 === null || ema26 === null) return null;
  const macdLine = ema12 - ema26;

  // Signal line: 9-period EMA of MACD values
  const macdSeries = [];
  const minLen = 26;
  for (let i = minLen; i <= closes.length; i++) {
    const slice = closes.slice(0, i);
    const e12 = calcEMA(slice, 12);
    const e26 = calcEMA(slice, 26);
    if (e12 !== null && e26 !== null) macdSeries.push(e12 - e26);
  }
  const signalLine = macdSeries.length >= 9 ? calcEMA(macdSeries, 9) : null;
  const histogram = signalLine !== null ? macdLine - signalLine : null;

  return { macd: macdLine, signal: signalLine, histogram };
}

export function calcBollinger(closes, period = 20) {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
  const stdDev = Math.sqrt(variance);
  return {
    upper: mean + 2 * stdDev,
    middle: mean,
    lower: mean - 2 * stdDev,
  };
}

export function calcATR(candles, period = 14) {
  if (candles.length < period + 1) return null;
  const trValues = [];
  for (let i = 1; i < candles.length; i++) {
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );
    trValues.push(tr);
  }

  let atr = trValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trValues.length; i++) {
    atr = (atr * (period - 1) + trValues[i]) / period;
  }
  return atr;
}

export function calcVWAP(candles) {
  let sumPV = 0;
  let sumV = 0;
  for (const c of candles) {
    const typicalPrice = (c.high + c.low + c.close) / 3;
    sumPV += typicalPrice * c.volume;
    sumV += c.volume;
  }
  return sumV > 0 ? sumPV / sumV : null;
}

export function calcSupertrend(candles, period = 10, multiplier = 3) {
  if (candles.length < period + 1) return null;

  const trValues = [];
  for (let i = 1; i < candles.length; i++) {
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );
    trValues.push(tr);
  }

  const atrValues = new Array(trValues.length).fill(null);
  let atr = trValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
  atrValues[period - 1] = atr;
  for (let i = period; i < trValues.length; i++) {
    atr = (atr * (period - 1) + trValues[i]) / period;
    atrValues[i] = atr;
  }

  const result = [];
  let prevSupertrend = null;
  let prevUpperBand = null;
  let prevLowerBand = null;
  let prevTrend = 'Uptrend';

  for (let i = period; i < candles.length; i++) {
    const c = candles[i];
    const atrVal = atrValues[i - 1];
    if (atrVal == null) continue;

    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + multiplier * atrVal;
    const basicLower = hl2 - multiplier * atrVal;

    const finalUpper =
      prevUpperBand == null || basicUpper < prevUpperBand || candles[i - 1].close > prevUpperBand
        ? basicUpper
        : prevUpperBand;

    const finalLower =
      prevLowerBand == null || basicLower > prevLowerBand || candles[i - 1].close < prevLowerBand
        ? basicLower
        : prevLowerBand;

    let trend;
    if (prevSupertrend == null) {
      trend = 'Uptrend';
    } else if (prevTrend === 'Downtrend' && c.close > finalUpper) {
      trend = 'Uptrend';
    } else if (prevTrend === 'Uptrend' && c.close < finalLower) {
      trend = 'Downtrend';
    } else {
      trend = prevTrend;
    }

    const supertrendLine = trend === 'Uptrend' ? finalLower : finalUpper;

    result.push({
      date: c.timestamp ? new Date(c.timestamp).toISOString().slice(0, 10) : String(i),
      close: parseFloat(c.close.toFixed(2)),
      supertrend: parseFloat(supertrendLine.toFixed(2)),
      trend,
    });

    prevUpperBand = finalUpper;
    prevLowerBand = finalLower;
    prevSupertrend = supertrendLine;
    prevTrend = trend;
  }

  return result;
}

export function detectCandlestickPatterns(candles) {
  const patterns = [];
  const n = candles.length;
  if (n < 3) return patterns;

  const last = candles[n - 1];
  const prev = candles[n - 2];
  const prev2 = candles[n - 3];

  const body = Math.abs(last.close - last.open);
  const range = last.high - last.low;
  const upperShadow = last.high - Math.max(last.open, last.close);
  const lowerShadow = Math.min(last.open, last.close) - last.low;

  if (body <= range * 0.1 && range > 0) patterns.push('Doji');

  if (lowerShadow >= body * 2 && upperShadow <= body * 0.5 && last.close > last.open)
    patterns.push('Hammer (Bullish)');

  if (upperShadow >= body * 2 && lowerShadow <= body * 0.5 && last.close < last.open)
    patterns.push('Shooting Star (Bearish)');

  if (
    prev.close < prev.open &&
    last.close > last.open &&
    last.open < prev.close &&
    last.close > prev.open
  )
    patterns.push('Bullish Engulfing');

  if (
    prev.close > prev.open &&
    last.close < last.open &&
    last.open > prev.close &&
    last.close < prev.open
  )
    patterns.push('Bearish Engulfing');

  if (
    prev2.close < prev2.open &&
    Math.abs(prev.close - prev.open) < (prev2.open - prev2.close) * 0.3 &&
    last.close > last.open &&
    last.close > (prev2.open + prev2.close) / 2
  )
    patterns.push('Morning Star (Bullish)');

  if (
    prev2.close > prev2.open &&
    Math.abs(prev.close - prev.open) < (prev2.close - prev2.open) * 0.3 &&
    last.close < last.open &&
    last.close < (prev2.open + prev2.close) / 2
  )
    patterns.push('Evening Star (Bearish)');

  return patterns;
}

// --- Main Engine Executer ---

export const runTechnicalAnalysisJob = async (stockId, interval = 'day') => {
  const stock = await Stock.findById(stockId);
  if (!stock) {
    throw new Error('Stock not found');
  }

  console.log(`Running technical indicators engine for ${stock.ticker}...`);

  const candles = await HistoricalStockData.find({ stock_id: stockId, interval })
    .sort({ timestamp: 1 })
    .limit(500);

  if (candles.length < 30) {
    throw new Error(`Insufficient candle data (${candles.length} candles). Fetch history first.`);
  }

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const currentPrice = closes[closes.length - 1];

  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const sma200 = calcSMA(closes, 200);
  const ema20 = calcEMA(closes, 20);
  const rsi = calcRSI(closes, 14);
  const macdResult = calcMACD(closes);
  const bb = calcBollinger(closes, 20);
  const atr = calcATR(candles, 14);
  const vwap = calcVWAP(candles);

  const avgVol20 = calcSMA(volumes, 20);
  const recentAvgVol = calcSMA(volumes.slice(-5), 5);
  const volumeTrend =
    recentAvgVol && avgVol20
      ? recentAvgVol > avgVol20 * 1.1
        ? 'Increasing'
        : recentAvgVol < avgVol20 * 0.9
        ? 'Decreasing'
        : 'Neutral'
      : 'Neutral';

  const rsiSignal = rsi ? (rsi > 70 ? 'Overbought' : rsi < 30 ? 'Oversold' : 'Neutral') : 'Neutral';
  const macdSignal = macdResult
    ? macdResult.macd > macdResult.signal
      ? 'Bullish'
      : 'Bearish'
    : 'Neutral';

  let bollingerSignal = 'Near Middle';
  if (bb) {
    if (currentPrice >= bb.upper * 0.98) bollingerSignal = 'Near Upper Band';
    else if (currentPrice <= bb.lower * 1.02) bollingerSignal = 'Near Lower Band';
  }

  let trend = 'Sideways';
  if (sma20 && sma50 && sma200) {
    if (currentPrice > sma20 && sma20 > sma50 && sma50 > sma200) trend = 'Strong Uptrend';
    else if (currentPrice > sma50 && sma50 > sma200) trend = 'Uptrend';
    else if (currentPrice < sma20 && sma20 < sma50 && sma50 < sma200) trend = 'Strong Downtrend';
    else if (currentPrice < sma50 && sma50 < sma200) trend = 'Downtrend';
  }

  let goldenCross = false;
  let deathCross = false;
  if (closes.length >= 210 && sma50 && sma200) {
    const prevSma50 = calcSMA(closes.slice(0, -1), 50);
    const prevSma200 = calcSMA(closes.slice(0, -1), 200);
    if (prevSma50 && prevSma200) {
      goldenCross = prevSma50 < prevSma200 && sma50 > sma200;
      deathCross = prevSma50 > prevSma200 && sma50 < sma200;
    }
  }

  const recent = candles.slice(-60);
  const sortedHighs = [...recent].sort((a, b) => b.high - a.high);
  const sortedLows = [...recent].sort((a, b) => a.low - b.low);
  const resistanceLevels = [
    ...new Set(sortedHighs.slice(0, 3).map((c) => parseFloat(c.high.toFixed(2)))),
  ];
  const supportLevels = [
    ...new Set(sortedLows.slice(0, 3).map((c) => parseFloat(c.low.toFixed(2)))),
  ];

  const ohlcCandles = candles
    .slice(-10)
    .map((c) => ({ open: c.open, high: c.high, low: c.low, close: c.close }));
  const candlestickPatterns = detectCandlestickPatterns(ohlcCandles);

  const supertrendSeries = calcSupertrend(candles, 10, 3);
  const latestST =
    supertrendSeries && supertrendSeries.length > 0
      ? supertrendSeries[supertrendSeries.length - 1]
      : null;
  const supertrendSeriesForStorage = supertrendSeries ? supertrendSeries.slice(-120) : [];

  const indicatorSummary = {
    ticker: stock.ticker,
    company: stock.company_name,
    current_price: currentPrice,
    trend,
    rsi: rsi ? parseFloat(rsi.toFixed(2)) : null,
    rsi_signal: rsiSignal,
    macd: macdResult ? parseFloat(macdResult.macd.toFixed(4)) : null,
    macd_signal: macdResult?.signal ? parseFloat(macdResult.signal.toFixed(4)) : null,
    macd_histogram: macdResult?.histogram ? parseFloat(macdResult.histogram.toFixed(4)) : null,
    macd_crossover: macdSignal,
    sma_20: sma20 ? parseFloat(sma20.toFixed(2)) : null,
    sma_50: sma50 ? parseFloat(sma50.toFixed(2)) : null,
    sma_200: sma200 ? parseFloat(sma200.toFixed(2)) : null,
    ema_20: ema20 ? parseFloat(ema20.toFixed(2)) : null,
    atr: atr ? parseFloat(atr.toFixed(2)) : null,
    vwap: vwap ? parseFloat(vwap.toFixed(2)) : null,
    bollinger_upper: bb ? parseFloat(bb.upper.toFixed(2)) : null,
    bollinger_middle: bb ? parseFloat(bb.middle.toFixed(2)) : null,
    bollinger_lower: bb ? parseFloat(bb.lower.toFixed(2)) : null,
    bollinger_signal: bollingerSignal,
    volume_trend: volumeTrend,
    avg_volume_20d: avgVol20 ? parseFloat(avgVol20.toFixed(0)) : null,
    golden_cross: goldenCross,
    death_cross: deathCross,
    support_levels: supportLevels,
    resistance_levels: resistanceLevels,
    candlestick_patterns: candlestickPatterns,
    total_candles_analyzed: candles.length,
    interval,
  };

  console.log(`Indicators calculated. Running technical AI prompt...`);

  const aiPrompt = `You are an expert technical analyst specializing in Indian equity markets. 
                    
Analyze the following technical indicators for ${stock.ticker} (${stock.company_name}) and provide a comprehensive technical analysis:

INDICATOR DATA:
${JSON.stringify(indicatorSummary, null, 2)}

TASK:
1. Interpret each indicator in context of the Indian market
2. Identify any chart patterns (Head & Shoulders, Double Top/Bottom, Cup & Handle, Triangles, Flags, Pennants, etc.)
3. Determine the overall technical signal strength
4. Calculate a realistic price target based on technical levels (support/resistance, Fibonacci extensions)
5. Suggest a stop-loss level
6. Provide a concise but detailed technical analysis narrative (3-5 paragraphs)
7. Calculate risk/reward ratio: (target - current) / (current - stop_loss)

Be specific with price levels and reasoning. Focus on actionable insights for Indian retail investors.`;

  const aiResult = await invokeLLM({
    prompt: aiPrompt,
    response_json_schema: {
      type: 'object',
      properties: {
        technical_summary: { type: 'string', description: 'Detailed technical analysis narrative' },
        technical_signal: {
          type: 'string',
          enum: ['Strong Buy', 'Buy', 'Hold', 'Sell', 'Strong Sell'],
        },
        chart_patterns: {
          type: 'array',
          items: { type: 'string' },
          description: 'Detected chart patterns',
        },
        target_price_technical: { type: 'number', description: 'Technical price target' },
        stop_loss: { type: 'number', description: 'Suggested stop-loss' },
        risk_reward_ratio: { type: 'number', description: 'Risk/reward ratio' },
        key_levels_analysis: { type: 'string', description: 'Analysis of key support/resistance levels' },
      },
    },
  });

  const taData = {
    stock_id: stock._id.toString(),
    ticker: stock.ticker,
    company_name: stock.company_name,
    analysis_date: new Date(),
    interval,
    current_price: currentPrice,
    trend,
    support_levels: supportLevels,
    resistance_levels: resistanceLevels,
    rsi: rsi ? parseFloat(rsi.toFixed(2)) : null,
    rsi_signal: rsiSignal,
    macd_signal: macdSignal,
    macd_value: macdResult ? parseFloat(macdResult.macd.toFixed(4)) : null,
    macd_signal_value: macdResult?.signal ? parseFloat(macdResult.signal.toFixed(4)) : null,
    macd_histogram: macdResult?.histogram ? parseFloat(macdResult.histogram.toFixed(4)) : null,
    sma_20: sma20 ? parseFloat(sma20.toFixed(2)) : null,
    sma_50: sma50 ? parseFloat(sma50.toFixed(2)) : null,
    sma_200: sma200 ? parseFloat(sma200.toFixed(2)) : null,
    ema_20: ema20 ? parseFloat(ema20.toFixed(2)) : null,
    price_vs_sma20: sma20 ? (currentPrice > sma20 ? 'Above' : 'Below') : null,
    price_vs_sma50: sma50 ? (currentPrice > sma50 ? 'Above' : 'Below') : null,
    price_vs_sma200: sma200 ? (currentPrice > sma200 ? 'Above' : 'Below') : null,
    golden_cross: goldenCross,
    death_cross: deathCross,
    bollinger_upper: bb ? parseFloat(bb.upper.toFixed(2)) : null,
    bollinger_lower: bb ? parseFloat(bb.lower.toFixed(2)) : null,
    bollinger_middle: bb ? parseFloat(bb.middle.toFixed(2)) : null,
    bollinger_signal: bollingerSignal,
    volume_trend: volumeTrend,
    avg_volume_20d: avgVol20 ? parseFloat(avgVol20.toFixed(0)) : null,
    candlestick_patterns: candlestickPatterns,
    supertrend_value: latestST ? latestST.supertrend : null,
    supertrend_signal: latestST ? latestST.trend : null,
    supertrend_series: supertrendSeriesForStorage,
    chart_patterns: aiResult.chart_patterns || [],
    technical_summary: aiResult.technical_summary,
    technical_signal: aiResult.technical_signal,
    target_price_technical: aiResult.target_price_technical,
    stop_loss: aiResult.stop_loss,
    risk_reward_ratio: aiResult.risk_reward_ratio,
    analysis_status: 'completed',
  };

  // Upsert TechnicalAnalysis record
  await TechnicalAnalysis.findOneAndUpdate({ stock_id: stock._id.toString() }, taData, {
    upsert: true,
    new: true,
  });

  console.log(`Technical analysis saved for ${stock.ticker}`);
  return { status: 'success', ticker: stock.ticker };
};
