import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// --- Technical Indicator Calculations ---

function calcSMA(closes, period) {
    if (closes.length < period) return null;
    const slice = closes.slice(-period);
    return slice.reduce((a, b) => a + b, 0) / period;
}

function calcEMA(closes, period) {
    if (closes.length < period) return null;
    const k = 2 / (period + 1);
    let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
    for (let i = period; i < closes.length; i++) {
        ema = closes[i] * k + ema * (1 - k);
    }
    return ema;
}

function calcRSI(closes, period = 14) {
    if (closes.length < period + 1) return null;
    let gains = 0, losses = 0;
    for (let i = closes.length - period; i < closes.length; i++) {
        const diff = closes[i] - closes[i - 1];
        if (diff > 0) gains += diff;
        else losses -= diff;
    }
    const avgGain = gains / period;
    const avgLoss = losses / period;
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
}

function calcMACD(closes) {
    const ema12 = calcEMA(closes, 12);
    const ema26 = calcEMA(closes, 26);
    if (ema12 === null || ema26 === null) return null;
    const macdLine = ema12 - ema26;

    // Signal line: 9-period EMA of macdLine values (approximate with last value)
    // For simplicity, compute MACD line series for last 9+26 periods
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

function calcBollinger(closes, period = 20) {
    if (closes.length < period) return null;
    const slice = closes.slice(-period);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance = slice.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / period;
    const stdDev = Math.sqrt(variance);
    return {
        upper: mean + 2 * stdDev,
        middle: mean,
        lower: mean - 2 * stdDev
    };
}

function calcSupertrend(candles, period = 10, multiplier = 3) {
    if (candles.length < period + 1) return null;

    // Step 1: Calculate True Range and ATR
    const trValues = [];
    for (let i = 1; i < candles.length; i++) {
        const tr = Math.max(
            candles[i].high - candles[i].low,
            Math.abs(candles[i].high - candles[i - 1].close),
            Math.abs(candles[i].low - candles[i - 1].close)
        );
        trValues.push(tr);
    }

    // Compute smoothed ATR using EMA (Wilder's smoothing = RMA)
    const atrValues = new Array(trValues.length).fill(null);
    // Initial ATR = simple average of first `period` TR values
    let atr = trValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
    atrValues[period - 1] = atr;
    for (let i = period; i < trValues.length; i++) {
        atr = (atr * (period - 1) + trValues[i]) / period;
        atrValues[i] = atr;
    }

    // Step 2: Calculate basic bands and Supertrend
    // candles[i] corresponds to trValues[i-1] and atrValues[i-1]
    const result = [];
    let prevSupertrend = null;
    let prevUpperBand = null;
    let prevLowerBand = null;
    let prevTrend = 'Uptrend'; // default

    for (let i = period; i < candles.length; i++) {
        const c = candles[i];
        const atrVal = atrValues[i - 1]; // atrValues is 1-indexed relative to candles
        if (atrVal == null) continue;

        const hl2 = (c.high + c.low) / 2;
        const basicUpper = hl2 + multiplier * atrVal;
        const basicLower = hl2 - multiplier * atrVal;

        // Final upper band: cannot exceed basicUpper if prev close was below it
        const finalUpper = (prevUpperBand == null || basicUpper < prevUpperBand || candles[i - 1].close > prevUpperBand)
            ? basicUpper : prevUpperBand;

        // Final lower band: cannot go below basicLower if prev close was above it
        const finalLower = (prevLowerBand == null || basicLower > prevLowerBand || candles[i - 1].close < prevLowerBand)
            ? basicLower : prevLowerBand;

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
            date: c.timestamp ? c.timestamp.slice(0, 10) : String(i),
            close: parseFloat(c.close.toFixed(2)),
            supertrend: parseFloat(supertrendLine.toFixed(2)),
            trend
        });

        prevUpperBand = finalUpper;
        prevLowerBand = finalLower;
        prevSupertrend = supertrendLine;
        prevTrend = trend;
    }

    return result;
}

function detectCandlestickPatterns(candles) {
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

    // Doji
    if (body <= range * 0.1 && range > 0) patterns.push('Doji');

    // Hammer (bullish)
    if (lowerShadow >= body * 2 && upperShadow <= body * 0.5 && last.close > last.open)
        patterns.push('Hammer (Bullish)');

    // Shooting Star (bearish)
    if (upperShadow >= body * 2 && lowerShadow <= body * 0.5 && last.close < last.open)
        patterns.push('Shooting Star (Bearish)');

    // Bullish Engulfing
    if (prev.close < prev.open && last.close > last.open &&
        last.open < prev.close && last.close > prev.open)
        patterns.push('Bullish Engulfing');

    // Bearish Engulfing
    if (prev.close > prev.open && last.close < last.open &&
        last.open > prev.close && last.close < prev.open)
        patterns.push('Bearish Engulfing');

    // Morning Star
    if (prev2.close < prev2.open &&
        Math.abs(prev.close - prev.open) < (prev2.open - prev2.close) * 0.3 &&
        last.close > last.open && last.close > (prev2.open + prev2.close) / 2)
        patterns.push('Morning Star (Bullish)');

    // Evening Star
    if (prev2.close > prev2.open &&
        Math.abs(prev.close - prev.open) < (prev2.close - prev2.open) * 0.3 &&
        last.close < last.open && last.close < (prev2.open + prev2.close) / 2)
        patterns.push('Evening Star (Bearish)');

    return patterns;
}

// --- Main Handler ---

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Unauthorized. Admin access required.' }, { status: 403 });
        }

        const body = await req.json();
        const { stockIds, interval = 'day' } = body;

        if (!stockIds || stockIds.length === 0) {
            return Response.json({ error: 'stockIds are required' }, { status: 400 });
        }

        // Process only one stock per call to avoid gateway timeouts
        const stockId = stockIds[0];
        const stocks = await base44.asServiceRole.entities.Stock.filter({ id: { "$in": [stockId] } });
        if (stocks.length === 0) {
            return Response.json({ error: 'Stock not found' }, { status: 404 });
        }
        const stock = stocks[0];

        try {
            console.log(`Running technical analysis for ${stock.ticker}...`);

            const candles = await base44.asServiceRole.entities.HistoricalStockData.filter(
                { stock_id: stock.id, interval },
                'timestamp',
                500
            );

            if (candles.length < 30) {
                return Response.json({ status: 'failed', ticker: stock.ticker, reason: `Not enough candle data (${candles.length} candles). Fetch historical data first.` });
            }

            candles.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            const closes = candles.map(c => c.close);
            const volumes = candles.map(c => c.volume);
            const currentPrice = closes[closes.length - 1];

            const sma20 = calcSMA(closes, 20);
            const sma50 = calcSMA(closes, 50);
            const sma200 = calcSMA(closes, 200);
            const ema20 = calcEMA(closes, 20);
            const rsi = calcRSI(closes, 14);
            const macdResult = calcMACD(closes);
            const bb = calcBollinger(closes, 20);

            const avgVol20 = calcSMA(volumes, 20);
            const recentAvgVol = calcSMA(volumes.slice(-5), 5);
            const volumeTrend = recentAvgVol && avgVol20
                ? recentAvgVol > avgVol20 * 1.1 ? 'Increasing' : recentAvgVol < avgVol20 * 0.9 ? 'Decreasing' : 'Neutral'
                : 'Neutral';

            const rsiSignal = rsi ? (rsi > 70 ? 'Overbought' : rsi < 30 ? 'Oversold' : 'Neutral') : 'Neutral';
            const macdSignal = macdResult ? (macdResult.macd > macdResult.signal ? 'Bullish' : 'Bearish') : 'Neutral';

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
            const resistanceLevels = [...new Set(sortedHighs.slice(0, 3).map(c => parseFloat(c.high.toFixed(2))))];
            const supportLevels = [...new Set(sortedLows.slice(0, 3).map(c => parseFloat(c.low.toFixed(2))))];

            const ohlcCandles = candles.slice(-10).map(c => ({ open: c.open, high: c.high, low: c.low, close: c.close }));
            const candlestickPatterns = detectCandlestickPatterns(ohlcCandles);

            // Supertrend (period=10, multiplier=3)
            const supertrendSeries = calcSupertrend(candles, 10, 3);
            const latestST = supertrendSeries && supertrendSeries.length > 0 ? supertrendSeries[supertrendSeries.length - 1] : null;
            // Store last 120 candles for the chart
            const supertrendSeriesForStorage = supertrendSeries ? supertrendSeries.slice(-120) : [];

            const indicatorSummary = {
                ticker: stock.ticker,
                company: stock.company_name,
                current_price: currentPrice,
                trend,
                rsi: rsi ? rsi.toFixed(2) : 'N/A',
                rsi_signal: rsiSignal,
                macd: macdResult ? macdResult.macd.toFixed(4) : 'N/A',
                macd_signal: macdResult ? macdResult.signal?.toFixed(4) : 'N/A',
                macd_histogram: macdResult ? macdResult.histogram?.toFixed(4) : 'N/A',
                macd_crossover: macdSignal,
                sma_20: sma20?.toFixed(2),
                sma_50: sma50?.toFixed(2),
                sma_200: sma200?.toFixed(2),
                ema_20: ema20?.toFixed(2),
                bollinger_upper: bb?.upper?.toFixed(2),
                bollinger_middle: bb?.middle?.toFixed(2),
                bollinger_lower: bb?.lower?.toFixed(2),
                bollinger_signal: bollingerSignal,
                volume_trend: volumeTrend,
                avg_volume_20d: avgVol20?.toFixed(0),
                golden_cross: goldenCross,
                death_cross: deathCross,
                support_levels: supportLevels,
                resistance_levels: resistanceLevels,
                candlestick_patterns: candlestickPatterns,
                total_candles_analyzed: candles.length,
                interval
            };

            console.log(`Indicators calculated for ${stock.ticker}. Sending to AI...`);

            const aiResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
                prompt: `You are an expert technical analyst specializing in Indian equity markets. 
                    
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

Be specific with price levels and reasoning. Focus on actionable insights for Indian retail investors.`,
                response_json_schema: {
                    type: "object",
                    properties: {
                        technical_summary: { type: "string", description: "Detailed technical analysis narrative" },
                        technical_signal: { type: "string", enum: ["Strong Buy", "Buy", "Hold", "Sell", "Strong Sell"] },
                        chart_patterns: { type: "array", items: { type: "string" }, description: "Detected chart patterns" },
                        target_price_technical: { type: "number", description: "Technical price target" },
                        stop_loss: { type: "number", description: "Suggested stop-loss" },
                        risk_reward_ratio: { type: "number", description: "Risk/reward ratio" },
                        key_levels_analysis: { type: "string", description: "Analysis of key support/resistance levels" }
                    }
                }
            });

            const existingTA = await base44.asServiceRole.entities.TechnicalAnalysis.filter({ stock_id: stock.id });
            const taData = {
                stock_id: stock.id,
                ticker: stock.ticker,
                company_name: stock.company_name,
                analysis_date: new Date().toISOString(),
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
                analysis_status: 'completed'
            };

            if (existingTA.length > 0) {
                await base44.asServiceRole.entities.TechnicalAnalysis.update(existingTA[0].id, taData);
            } else {
                await base44.asServiceRole.entities.TechnicalAnalysis.create(taData);
            }

            console.log(`Technical analysis saved for ${stock.ticker}`);
            return Response.json({ status: 'success', ticker: stock.ticker, message: 'Technical analysis completed' });

        } catch (err) {
            console.error(`Technical analysis failed for ${stock.ticker}:`, err.message);
            return Response.json({ status: 'failed', ticker: stock.ticker, reason: err.message });
        }

    } catch (error) {
        console.error('performTechnicalAnalysis error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});