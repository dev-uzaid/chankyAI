import {
  calcSMA,
  calcEMA,
  calcRSI,
  calcBollinger,
} from '../src/services/technicalAnalysisService.js';

describe('Technical Indicators Engine Tests', () => {
  
  test('calcSMA (Simple Moving Average)', () => {
    const data = [10, 20, 30, 40, 50];
    // SMA of last 3 elements: (30 + 40 + 50) / 3 = 40
    expect(calcSMA(data, 3)).toBe(40);
    // Handles insufficient data
    expect(calcSMA(data, 10)).toBeNull();
  });

  test('calcEMA (Exponential Moving Average)', () => {
    const data = [10, 11, 12, 13, 14, 15];
    const ema3 = calcEMA(data, 3);
    // EMA calculates multiplier k = 2 / (3 + 1) = 0.5
    // Base EMA = average of first 3 elements (10 + 11 + 12) / 3 = 11
    // Step 4: 13 * 0.5 + 11 * 0.5 = 12
    // Step 5: 14 * 0.5 + 12 * 0.5 = 13
    // Step 6: 15 * 0.5 + 13 * 0.5 = 14
    expect(ema3).toBeCloseTo(14, 2);
    expect(calcEMA(data, 10)).toBeNull();
  });

  test('calcRSI (Relative Strength Index)', () => {
    // Steady uptrend: always gain, RSI should approach/equal 100
    const uptrend = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];
    const rsiValue = calcRSI(uptrend, 14);
    expect(rsiValue).toBe(100);

    // Handles insufficient data
    expect(calcRSI([10, 20], 14)).toBeNull();
  });

  test('calcBollinger (Bollinger Bands)', () => {
    const data = Array(20).fill(100); // flat series: mean=100, variance/stddev=0
    const bb = calcBollinger(data, 20);
    expect(bb.middle).toBe(100);
    expect(bb.upper).toBe(100);
    expect(bb.lower).toBe(100);

    expect(calcBollinger([100], 20)).toBeNull();
  });
});
