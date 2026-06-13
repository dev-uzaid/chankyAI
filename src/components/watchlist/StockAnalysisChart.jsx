import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine, Area, AreaChart
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { TrendingUp, MessageSquare, BarChart3 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const CustomTooltip = ({ active, payload, label, formatter }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="font-medium">
          {entry.name}: {formatter ? formatter(entry.value) : entry.value}
        </p>
      ))}
    </div>
  );
};

export default function StockAnalysisChart({ analyses }) {
  const ticker = analyses?.[0]?.ticker;

  // Fetch full historical daily candles for this ticker
  const { data: historicalCandles = [] } = useQuery({
    queryKey: ['historicalCandles', ticker],
    queryFn: () => base44.entities.HistoricalStockData.filter(
      { ticker, interval: 'day' },
      'timestamp',
      500
    ),
    enabled: !!ticker,
  });

  if (!analyses || analyses.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-slate-500 text-center">No historical analysis data available</p>
        </CardContent>
      </Card>
    );
  }

  const sortedAnalyses = [...analyses].sort((a, b) =>
    new Date(a.analysis_date) - new Date(b.analysis_date)
  );

  const returnData = sortedAnalyses
    .filter(a => a.predicted_return_percent != null)
    .map(a => ({
      date: format(new Date(a.analysis_date), 'MMM dd, yy'),
      shortTerm: a.predicted_return_short_term_percent ?? null,
      longTerm: a.predicted_return_long_term_percent ?? null,
      average: a.predicted_return_percent ?? null,
      bear: a.predicted_return_bear_market_percent ?? null,
      bull: a.predicted_return_bull_market_percent ?? null,
    }));

  const sentimentData = sortedAnalyses
    .filter(a => a.sentiment_score != null)
    .map(a => ({
      date: format(new Date(a.analysis_date), 'MMM dd, yy'),
      sentiment: a.sentiment_score,
    }));

  // Build price chart: use HistoricalStockData candles as the base,
  // then append/overwrite the latest current_price from StockAnalysis
  // as a "today" data point if it's newer than the last candle.
  const buildPriceChartData = () => {
    const points = historicalCandles.map(c => ({
      date: c.timestamp.split('T')[0],
      label: format(parseISO(c.timestamp.split('T')[0]), 'dd MMM yy'),
      price: c.close,
      source: 'historical',
    }));

    // Get the latest current_price from analyses (most recent analysis_date)
    const latestAnalysis = sortedAnalyses
      .filter(a => a.current_price && a.current_price !== 0)
      .slice(-1)[0];

    if (latestAnalysis) {
      const latestDate = latestAnalysis.analysis_date.split('T')[0];
      const lastCandleDate = points.length > 0 ? points[points.length - 1].date : '';

      if (latestDate > lastCandleDate) {
        // Newer than all candles — append it
        points.push({
          date: latestDate,
          label: format(parseISO(latestDate), 'dd MMM yy') + ' ★',
          price: latestAnalysis.current_price,
          source: 'live',
        });
      } else {
        // Find and update the matching date if it exists, or insert
        const idx = points.findIndex(p => p.date === latestDate);
        if (idx !== -1) {
          points[idx] = { ...points[idx], price: latestAnalysis.current_price, source: 'live' };
        }
      }
    }

    // Sample to ~150 points for performance
    const step = Math.max(1, Math.floor(points.length / 150));
    return points.filter((_, i) => i % step === 0 || i === points.length - 1);
  };

  const priceData = buildPriceChartData();

  return (
    <Card className="border border-slate-200 shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-700">Historical Analysis Trends</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="price" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-4">
            <TabsTrigger value="price" className="text-xs flex items-center gap-1">
              <BarChart3 className="h-3 w-3" /> Price History
            </TabsTrigger>
            <TabsTrigger value="returns" className="text-xs flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Expected Returns
            </TabsTrigger>
            <TabsTrigger value="sentiment" className="text-xs flex items-center gap-1">
              <MessageSquare className="h-3 w-3" /> Sentiment
            </TabsTrigger>
          </TabsList>

          {/* PRICE HISTORY CHART (HistoricalStockData + latest current_price) */}
          <TabsContent value="price" className="mt-0">
            {priceData.length > 0 ? (
              <div>
                <p className="text-xs text-slate-500 mb-3">
                  Daily close price from historical data · ★ = latest quote from analysis
                </p>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={priceData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `₹${v}`} domain={['auto', 'auto']} />
                    <Tooltip content={<CustomTooltip formatter={v => `₹${Number(v).toFixed(2)}`} />} />
                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      fill="url(#priceGrad)"
                      dot={false}
                      activeDot={{ r: 4, fill: '#4f46e5' }}
                      name="Price (₹)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-8">
                No price history available. Fetch historical data from the Admin panel.
              </p>
            )}
          </TabsContent>

          {/* RETURNS CHART */}
          <TabsContent value="returns" className="mt-0">
            {returnData.length > 0 ? (
              <div>
                <p className="text-xs text-slate-500 mb-3">Predicted return % across market scenarios over time</p>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={returnData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v}%`} />
                    <Tooltip content={<CustomTooltip formatter={v => `${v?.toFixed(1)}%`} />} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    <ReferenceLine y={0} stroke="#cbd5e1" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="bear" stroke="#ef4444" strokeWidth={1.5} dot={{ r: 3 }} name="Bear %" />
                    <Line type="monotone" dataKey="average" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} name="Avg %" strokeDasharray="5 5" />
                    <Line type="monotone" dataKey="shortTerm" stroke="#3b82f6" strokeWidth={1.5} dot={{ r: 3 }} name="Short-term 6M %" />
                    <Line type="monotone" dataKey="longTerm" stroke="#8b5cf6" strokeWidth={1.5} dot={{ r: 3 }} name="Long-term 1-2Y %" />
                    <Line type="monotone" dataKey="bull" stroke="#10b981" strokeWidth={1.5} dot={{ r: 3 }} name="Bull %" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-8">No return data available</p>
            )}
          </TabsContent>

          {/* SENTIMENT CHART */}
          <TabsContent value="sentiment" className="mt-0">
            {sentimentData.length > 0 ? (
              <div>
                <p className="text-xs text-slate-500 mb-3">Sentiment score over time (positive = bullish, negative = bearish)</p>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={sentimentData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="sentimentGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10 }} domain={[-100, 100]} />
                    <Tooltip content={<CustomTooltip formatter={v => v} />} />
                    <ReferenceLine y={0} stroke="#cbd5e1" strokeDasharray="4 4" />
                    <ReferenceLine y={20} stroke="#10b981" strokeDasharray="2 4" strokeOpacity={0.5} label={{ value: 'Bullish', fontSize: 9, fill: '#10b981', position: 'right' }} />
                    <ReferenceLine y={-20} stroke="#ef4444" strokeDasharray="2 4" strokeOpacity={0.5} label={{ value: 'Bearish', fontSize: 9, fill: '#ef4444', position: 'right' }} />
                    <Area type="monotone" dataKey="sentiment" stroke="#6366f1" strokeWidth={2} fill="url(#sentimentGrad)" dot={{ r: 4, fill: '#6366f1' }} name="Sentiment" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-8">No sentiment data available</p>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}