import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { 
  TrendingUp, TrendingDown, AlertTriangle, BarChart3, MessageSquare, Loader2, Activity
} from "lucide-react";
import { cn } from "@/lib/utils";
import StockAnalysisChart from "./StockAnalysisChart";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import TechnicalAnalysisCard from "@/components/analysis/TechnicalAnalysisCard";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from 'recharts';
import { format, subMonths, startOfMonth } from 'date-fns';

const recommendationColors = {
  'Strong Buy': 'bg-green-100 text-green-800 border-green-200',
  'Buy': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Hold': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Sell': 'bg-orange-100 text-orange-800 border-orange-200',
  'Strong Sell': 'bg-red-100 text-red-800 border-red-200',
};

const riskColors = {
  'Low': 'text-green-600',
  'Medium': 'text-yellow-600',
  'High': 'text-orange-600',
  'Very High': 'text-red-600',
};

export default function StockDetailDialog({ analysis, technicalAnalysis, stockId, open, onOpenChange }) {
  const [activeTab, setActiveTab] = React.useState('fundamental');
  const [chartRange, setChartRange] = React.useState('1Y');

  const effectiveStockId = stockId || analysis?.stock_id;

  const { data: historicalAnalyses, isLoading } = useQuery({
    queryKey: ['stock-historical-analysis', effectiveStockId],
    queryFn: () => base44.entities.StockAnalysis.filter({ stock_id: effectiveStockId }, '-analysis_date'),
    enabled: open && !!effectiveStockId,
  });

  const { data: historicalPrices, isLoading: isLoadingPrices } = useQuery({
    queryKey: ['historical-prices', effectiveStockId],
    queryFn: () => base44.entities.HistoricalStockData.filter({ stock_id: effectiveStockId, interval: 'day' }, 'timestamp', 730),
    enabled: open && !!effectiveStockId,
  });

  if (!analysis) return null;

  const formatCurrency = (value) => {
    if (!value) return 'N/A';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatNumber = (value) => {
    if (!value) return 'N/A';
    return new Intl.NumberFormat('en-IN').format(value);
  };

  // Build price chart data - one data point per month (last available in each month)
  const allPrices = [...(historicalPrices || [])].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  // Determine cutoff based on selected range, anchored to start of current month
  const now = new Date();
  const monthsBack = chartRange === '2Y' ? 24 : 12;
  const cutoff = startOfMonth(subMonths(now, monthsBack - 1));

  // Filter to range, then pick the last candle of each calendar month
  const rangeFiltered = allPrices.filter(p => new Date(p.timestamp) >= cutoff);
  const monthMap = new Map();
  rangeFiltered.forEach(p => {
    const d = new Date(p.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthMap.set(key, p); // last candle wins (sorted ascending)
  });
  const sampledPrices = Array.from(monthMap.values());

  // For 2Y view, show every 2nd month label to avoid clutter
  const xInterval = chartRange === '2Y' ? 1 : 0;

  const priceChartData = sampledPrices.map((p, idx) => ({
    date: format(new Date(p.timestamp), 'MMM yy'),
    close: p.close,
    _idx: idx,
  }));

  const latestPrice = analysis.current_price;
  if (latestPrice && analysis.predicted_return_short_term_percent != null) {
    priceChartData.push({
      date: '6M Target',
      predicted_short: parseFloat((latestPrice * (1 + analysis.predicted_return_short_term_percent / 100)).toFixed(2)),
    });
  }
  if (latestPrice && analysis.predicted_return_long_term_percent != null) {
    priceChartData.push({
      date: '1-2Y Target',
      predicted_long: parseFloat((latestPrice * (1 + analysis.predicted_return_long_term_percent / 100)).toFixed(2)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div>
              <span className="text-xl font-bold">{analysis.company_name}</span>
              <span className="text-sm text-slate-500 ml-2">{analysis.ticker}</span>
            </div>
            {analysis.recommendation && (
              <Badge className={cn("border", recommendationColors[analysis.recommendation])}>
                {analysis.recommendation}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[calc(90vh-120px)] pr-4">
          <div>
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mb-4">
              <TabsList className="bg-slate-100">
                <TabsTrigger value="fundamental"><BarChart3 className="h-4 w-4 mr-1" /> Fundamental</TabsTrigger>
                <TabsTrigger value="technical"><Activity className="h-4 w-4 mr-1" /> Technical</TabsTrigger>
                <TabsTrigger value="chart"><TrendingUp className="h-4 w-4 mr-1" /> Price Chart</TabsTrigger>
              </TabsList>
            </Tabs>

            {/* TECHNICAL TAB */}
            {activeTab === 'technical' && (
              <div>
                {technicalAnalysis ? (
                  <TechnicalAnalysisCard analysis={technicalAnalysis} />
                ) : (
                  <div className="text-center py-8 text-slate-500">
                    <Activity className="h-10 w-10 mx-auto mb-3 text-slate-300" />
                    <p>No technical analysis available for this stock.</p>
                  </div>
                )}
              </div>
            )}

            {/* PRICE CHART TAB */}
            {activeTab === 'chart' && (
              <div className="space-y-4">
                {isLoadingPrices ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                  </div>
                ) : historicalPrices && historicalPrices.length > 0 ? (
                  <div className="p-4 bg-white rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-semibold text-slate-700">Historical Price & Price Targets</p>
                      <div className="flex items-center gap-3">
                        {/* Range selector */}
                        <div className="flex rounded-md border border-slate-200 overflow-hidden text-xs font-medium">
                          {['1Y', '2Y'].map(r => (
                            <button
                              key={r}
                              onClick={() => setChartRange(r)}
                              className={`px-3 py-1 transition-colors ${chartRange === r ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                        <div className="flex gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-indigo-500 rounded" /> Close</span>
                          <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-emerald-500 rounded" /> 6M Target</span>
                          <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-purple-500 rounded" /> 1-2Y Target</span>
                        </div>
                      </div>
                    </div>
                    <ResponsiveContainer width="100%" height={320}>
                      <LineChart data={priceChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 10 }}
                          interval={xInterval}
                        />
                        <YAxis tick={{ fontSize: 10 }} domain={['auto', 'auto']} tickFormatter={v => `₹${v}`} />
                        <Tooltip
                          formatter={(value, name) => [`₹${Number(value).toFixed(2)}`, name]}
                          contentStyle={{ fontSize: 12, borderRadius: 8 }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="close" stroke="#4f46e5" strokeWidth={2} dot={false} name="Close Price" connectNulls={false} />
                        <Line type="monotone" dataKey="predicted_short" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 5, fill: '#10b981' }} name="6M Price Target" connectNulls={false} />
                        <Line type="monotone" dataKey="predicted_long" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 5, fill: '#8b5cf6' }} name="1-2Y Price Target" connectNulls={false} />
                        {latestPrice && <ReferenceLine y={latestPrice} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: 'Current', fontSize: 10, fill: '#94a3b8' }} />}
                      </LineChart>
                    </ResponsiveContainer>
                    {/* Price target summary pills */}
                    <div className="flex gap-3 mt-3 flex-wrap">
                      {analysis.predicted_return_short_term_percent != null && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200">
                          <span className="text-xs text-emerald-700 font-medium">6M Target:</span>
                          <span className="text-xs font-bold text-emerald-800">
                            ₹{(latestPrice * (1 + analysis.predicted_return_short_term_percent / 100)).toFixed(0)}
                          </span>
                          <span className={cn("text-xs font-semibold", analysis.predicted_return_short_term_percent >= 0 ? 'text-green-600' : 'text-red-600')}>
                            ({analysis.predicted_return_short_term_percent >= 0 ? '+' : ''}{analysis.predicted_return_short_term_percent.toFixed(1)}%)
                          </span>
                        </div>
                      )}
                      {analysis.predicted_return_long_term_percent != null && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-50 border border-purple-200">
                          <span className="text-xs text-purple-700 font-medium">1-2Y Target:</span>
                          <span className="text-xs font-bold text-purple-800">
                            ₹{(latestPrice * (1 + analysis.predicted_return_long_term_percent / 100)).toFixed(0)}
                          </span>
                          <span className={cn("text-xs font-semibold", analysis.predicted_return_long_term_percent >= 0 ? 'text-green-600' : 'text-red-600')}>
                            ({analysis.predicted_return_long_term_percent >= 0 ? '+' : ''}{analysis.predicted_return_long_term_percent.toFixed(1)}%)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500">
                    <p>No historical price data available.</p>
                  </div>
                )}
              </div>
            )}

            {/* FUNDAMENTAL TAB */}
            {activeTab === 'fundamental' && (
              <div className="space-y-6">
                {/* Key Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500">Current Price</p>
                    <p className="text-sm font-bold text-slate-900">{formatCurrency(analysis.current_price)}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500">P/E Ratio</p>
                    <p className="text-sm font-bold text-slate-900">{analysis.pe_ratio ? analysis.pe_ratio.toFixed(2) : 'N/A'}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500">52W High/Low</p>
                    <p className="text-sm font-bold text-slate-900">
                      {formatCurrency(analysis.week_52_high)} / {formatCurrency(analysis.week_52_low)}
                    </p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500">Market Cap (Cr)</p>
                    <p className="text-sm font-bold text-slate-900">₹{formatNumber(analysis.market_cap_crores)}</p>
                  </div>
                </div>

                {/* Market Scenario Predictions */}
                {analysis.predicted_return_percent !== null && analysis.predicted_return_percent !== undefined && (
                  <div className="p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-200">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-semibold text-slate-700">Market Scenario Returns</p>
                      <Badge variant="outline" className="text-xs">
                        {analysis.confidence_level || 'N/A'} Confidence
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <div className="text-center p-3 rounded-lg bg-red-50 border border-red-200">
                        <p className="text-xs text-red-600 font-medium mb-1">Bear Market</p>
                        <p className={cn("text-lg font-bold", (analysis.predicted_return_bear_market_percent || 0) >= 0 ? "text-green-600" : "text-red-600")}>
                          {(analysis.predicted_return_bear_market_percent || 0) >= 0 ? '+' : ''}{analysis.predicted_return_bear_market_percent?.toFixed(1) || 'N/A'}%
                        </p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-blue-50 border border-blue-200">
                        <p className="text-xs text-blue-600 font-medium mb-1">Neutral Market</p>
                        <p className={cn("text-lg font-bold", (analysis.predicted_return_neutral_market_percent || 0) >= 0 ? "text-green-600" : "text-red-600")}>
                          {(analysis.predicted_return_neutral_market_percent || 0) >= 0 ? '+' : ''}{analysis.predicted_return_neutral_market_percent?.toFixed(1) || 'N/A'}%
                        </p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-green-50 border border-green-200">
                        <p className="text-xs text-green-600 font-medium mb-1">Bull Market</p>
                        <p className={cn("text-lg font-bold", (analysis.predicted_return_bull_market_percent || 0) >= 0 ? "text-green-600" : "text-red-600")}>
                          {(analysis.predicted_return_bull_market_percent || 0) >= 0 ? '+' : ''}{analysis.predicted_return_bull_market_percent?.toFixed(1) || 'N/A'}%
                        </p>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-indigo-200">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-slate-600">Weighted Average</p>
                        <div className="flex items-center gap-2">
                          <p className={cn("text-2xl font-bold", analysis.predicted_return_percent >= 0 ? "text-green-600" : "text-red-600")}>
                            {analysis.predicted_return_percent >= 0 ? '+' : ''}{analysis.predicted_return_percent?.toFixed(1)}%
                          </p>
                          {analysis.predicted_return_percent >= 0
                            ? <TrendingUp className="h-5 w-5 text-green-600" />
                            : <TrendingDown className="h-5 w-5 text-red-600" />}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Outlier Warning */}
                {analysis.predicted_return_percent > 50 && analysis.outlier_justification && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-amber-800">High Return Prediction Justification</p>
                        <p className="text-sm text-amber-700 mt-1">{analysis.outlier_justification}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Risk Assessment */}
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-sm font-medium text-slate-700 mb-2">Risk Assessment</p>
                  <p className={cn("text-xl font-bold mb-2", riskColors[analysis.risk_level] || 'text-slate-600')}>
                    {analysis.risk_level || 'N/A'}
                  </p>
                  {analysis.risk_quantification && (
                    <p className="text-xs text-slate-600">{analysis.risk_quantification}</p>
                  )}
                </div>

                {/* Quantitative Risk Metrics */}
                {analysis.risk_metrics_available && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {analysis.beta != null && (
                      <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                        <p className="text-xs text-slate-500">Beta</p>
                        <p className={cn("text-sm font-bold", analysis.beta < 0.8 ? "text-green-600" : analysis.beta > 1.5 ? "text-red-600" : "text-amber-600")}>
                          {analysis.beta.toFixed(2)}
                        </p>
                      </div>
                    )}
                    {analysis.historical_volatility != null && (
                      <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                        <p className="text-xs text-slate-500">Volatility</p>
                        <p className={cn("text-sm font-bold", analysis.historical_volatility < 20 ? "text-green-600" : analysis.historical_volatility > 50 ? "text-red-600" : "text-amber-600")}>
                          {analysis.historical_volatility.toFixed(1)}%
                        </p>
                      </div>
                    )}
                    {analysis.max_drawdown_percent != null && (
                      <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                        <p className="text-xs text-slate-500">Max Drawdown</p>
                        <p className={cn("text-sm font-bold", analysis.max_drawdown_percent < 15 ? "text-green-600" : analysis.max_drawdown_percent > 50 ? "text-red-600" : "text-amber-600")}>
                          {analysis.max_drawdown_percent.toFixed(1)}%
                        </p>
                      </div>
                    )}
                    {analysis.sharpe_ratio != null && (
                      <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                        <p className="text-xs text-slate-500">Sharpe Ratio</p>
                        <p className={cn("text-sm font-bold", analysis.sharpe_ratio > 1 ? "text-green-600" : analysis.sharpe_ratio < 0 ? "text-red-600" : "text-amber-600")}>
                          {analysis.sharpe_ratio.toFixed(2)}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Sentiment Score */}
                {analysis.sentiment_score !== null && analysis.sentiment_score !== undefined && (
                  <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-slate-700 flex items-center gap-1">
                        <MessageSquare className="h-4 w-4" /> Sentiment Score
                      </span>
                      <span className={cn("text-lg font-bold",
                        analysis.sentiment_score > 20 ? "text-green-600" :
                        analysis.sentiment_score < -20 ? "text-red-600" : "text-yellow-600"
                      )}>
                        {analysis.sentiment_score > 0 ? '+' : ''}{analysis.sentiment_score}
                      </span>
                    </div>
                    <div className="relative h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={cn("absolute h-full rounded-full transition-all",
                          analysis.sentiment_score > 20 ? "bg-green-500" :
                          analysis.sentiment_score < -20 ? "bg-red-500" : "bg-yellow-500"
                        )}
                        style={{ width: `${((analysis.sentiment_score || 0) + 100) / 2}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Fundamental Analysis */}
                {analysis.fundamental_analysis && (
                  <div className="p-4 bg-white border border-slate-200 rounded-lg">
                    <p className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                      <BarChart3 className="h-4 w-4" /> Fundamental Analysis
                    </p>
                    <p className="text-sm text-slate-600 whitespace-pre-wrap">{analysis.fundamental_analysis}</p>
                  </div>
                )}

                {/* Sentiment Analysis */}
                {analysis.sentiment_analysis && (
                  <div className="p-4 bg-white border border-slate-200 rounded-lg">
                    <p className="text-sm font-medium text-slate-700 mb-2 flex items-center gap-1">
                      <MessageSquare className="h-4 w-4" /> Sentiment Analysis
                    </p>
                    <p className="text-sm text-slate-600 whitespace-pre-wrap">{analysis.sentiment_analysis}</p>
                  </div>
                )}

                {/* Geopolitical Impact Analysis */}
                {analysis.geopolitical_impact_analysis && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-sm font-medium text-amber-900 mb-3 flex items-center gap-1">
                      <AlertTriangle className="h-4 w-4" /> Geopolitical Impact Analysis
                    </p>
                    <p className="text-sm text-amber-900 whitespace-pre-wrap mb-4">{analysis.geopolitical_impact_analysis}</p>
                    {analysis.geopolitical_news_items && analysis.geopolitical_news_items.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-amber-300">
                        <p className="text-xs font-semibold text-amber-800 mb-2">Key Geopolitical Events:</p>
                        {analysis.geopolitical_news_items.map((item, idx) => (
                          <div key={idx} className="bg-white/60 rounded p-2 border border-amber-200">
                            <p className="text-xs font-medium text-slate-800">{item.headline}</p>
                            <div className="flex items-center justify-between mt-1">
                              <p className="text-xs text-slate-500">Source: {item.source}</p>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 italic">{item.impact}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Historical Analysis Trend Charts */}
                {isLoading ? (
                  <div className="flex items-center justify-center p-6">
                    <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                  </div>
                ) : historicalAnalyses && historicalAnalyses.length > 0 && (
                  <StockAnalysisChart analyses={historicalAnalyses} />
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}