import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BarChart3, Search, CheckCircle2, AlertTriangle, Activity } from "lucide-react";
import { motion } from "framer-motion";
import UnifiedStockSummaryRow from '@/components/analysis/UnifiedStockSummaryRow';
import StockAnalysisDetailModal from '@/components/analysis/StockAnalysisDetailModal';

export default function StockAnalysis() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRecommendation, setFilterRecommendation] = useState('all');
  const [sortField, setSortField] = useState('analysis_date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [selectedStock, setSelectedStock] = useState(null);

  const { data: analyses = [], isLoading } = useQuery({
    queryKey: ['stockAnalyses'],
    queryFn: () => base44.entities.StockAnalysis.list('-analysis_date'),
  });

  const { data: technicalAnalyses = [], isLoading: technicalLoading } = useQuery({
    queryKey: ['technicalAnalyses'],
    queryFn: () => base44.entities.TechnicalAnalysis.list('-analysis_date'),
  });

  // Latest Zerodha prices from NseDailyStockData (sorted desc, pick latest per stock_id)
  const { data: dailyPrices = [] } = useQuery({
    queryKey: ['nseDailyPricesLatest'],
    queryFn: () => base44.entities.NseDailyStockData.list('-date', 500),
  });

  // Merge fundamental + technical by ticker, inject latest Zerodha price
  const mergedStocks = useMemo(() => {
    // Latest daily price per stock_id
    const latestPriceByStockId = {};
    dailyPrices.forEach(d => {
      if (!latestPriceByStockId[d.stock_id] ||
          new Date(d.date) > new Date(latestPriceByStockId[d.stock_id].date)) {
        latestPriceByStockId[d.stock_id] = d;
      }
    });

    const techMap = {};
    technicalAnalyses.forEach(ta => {
      if (!techMap[ta.ticker] || new Date(ta.analysis_date) > new Date(techMap[ta.ticker].analysis_date)) {
        techMap[ta.ticker] = ta;
      }
    });

    // Start with all fundamental analyses
    const byTicker = {};
    analyses.forEach(a => {
      if (!byTicker[a.ticker] || new Date(a.analysis_date) > new Date(byTicker[a.ticker].analysis_date)) {
        const dailyPrice = latestPriceByStockId[a.stock_id];
        // Overlay live Zerodha price onto fundamental record
        const fundamentalWithLivePrice = dailyPrice
          ? { ...a, current_price: dailyPrice.close_price, _live_price_date: dailyPrice.date }
          : a;
        byTicker[a.ticker] = { fundamental: fundamentalWithLivePrice, technical: techMap[a.ticker] || null };
      }
    });

    // Add any tickers that only have technical analysis
    Object.keys(techMap).forEach(ticker => {
      if (!byTicker[ticker]) {
        byTicker[ticker] = { fundamental: null, technical: techMap[ticker] };
      }
    });

    return Object.values(byTicker);
  }, [analyses, technicalAnalyses, dailyPrices]);

  const filteredStocks = useMemo(() => {
    return mergedStocks
      .filter(({ fundamental, technical }) => {
        const ticker = fundamental?.ticker || technical?.ticker || '';
        const name = fundamental?.company_name || technical?.company_name || '';
        const q = searchQuery.toLowerCase();
        const matchesSearch = ticker.toLowerCase().includes(q) || name.toLowerCase().includes(q);
        const matchesRec = filterRecommendation === 'all' || fundamental?.recommendation === filterRecommendation;
        return matchesSearch && matchesRec;
      })
      .sort((a, b) => {
        const fa = a.fundamental, fb = b.fundamental;
        if (sortField === 'analysis_date') {
          const aDate = new Date(fa?.analysis_date || 0);
          const bDate = new Date(fb?.analysis_date || 0);
          return sortOrder === 'desc' ? bDate - aDate : aDate - bDate;
        }
        if (sortField === 'sentiment_score') {
          return sortOrder === 'desc'
            ? (fb?.sentiment_score || 0) - (fa?.sentiment_score || 0)
            : (fa?.sentiment_score || 0) - (fb?.sentiment_score || 0);
        }
        if (sortField === 'predicted_return') {
          return sortOrder === 'desc'
            ? (fb?.predicted_return_percent || 0) - (fa?.predicted_return_percent || 0)
            : (fa?.predicted_return_percent || 0) - (fb?.predicted_return_percent || 0);
        }
        return 0;
      });
  }, [mergedStocks, searchQuery, filterRecommendation, sortField, sortOrder]);

  const completedCount = analyses.filter(a => a.analysis_status === 'completed').length;
  const technicalCount = technicalAnalyses.filter(a => a.analysis_status === 'completed').length;
  const outliersCount = analyses.filter(a => (a.predicted_return_percent || 0) > 50).length;

  const statsCards = [
    { label: 'Stocks Tracked', value: mergedStocks.length, icon: BarChart3, color: 'text-slate-600' },
    { label: 'Fundamental Done', value: completedCount, icon: CheckCircle2, color: 'text-green-600' },
    { label: 'Technical Done', value: technicalCount, icon: Activity, color: 'text-indigo-600' },
    { label: 'High Returns (>50%)', value: outliersCount, icon: AlertTriangle, color: 'text-red-600' },
  ];

  const loading = isLoading || technicalLoading;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <BarChart3 className="h-8 w-8 text-indigo-600" />
            Stock Analysis
          </h1>
          <p className="text-slate-500 mt-1">Click any stock to view Fundamental, Technical & Sentiment analysis</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statsCards.map((stat, index) => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }}>
              <Card className="border-0 shadow-lg">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                      <p className="text-xs text-slate-500">{stat.label}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Filters */}
        <Card className="border-0 shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by ticker or company..."
                  className="pl-10"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={filterRecommendation}
                  onChange={(e) => setFilterRecommendation(e.target.value)}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="all">All Recommendations</option>
                  <option value="Strong Buy">Strong Buy</option>
                  <option value="Buy">Buy</option>
                  <option value="Hold">Hold</option>
                  <option value="Sell">Sell</option>
                  <option value="Strong Sell">Strong Sell</option>
                </select>
                <select
                  value={`${sortField}-${sortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split('-');
                    setSortField(field);
                    setSortOrder(order);
                  }}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="analysis_date-desc">Latest First</option>
                  <option value="analysis_date-asc">Oldest First</option>
                  <option value="sentiment_score-desc">Highest Sentiment</option>
                  <option value="sentiment_score-asc">Lowest Sentiment</option>
                  <option value="predicted_return-desc">Highest Return</option>
                  <option value="predicted_return-asc">Lowest Return</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stock List */}
        {loading ? (
          <Card className="border-0 shadow-lg">
            <CardContent className="p-0">
              {Array(6).fill(0).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-slate-100 animate-pulse">
                  <div className="w-40 h-8 bg-slate-200 rounded" />
                  <div className="w-24 h-6 bg-slate-100 rounded" />
                  <div className="w-28 h-6 bg-slate-100 rounded hidden sm:block" />
                  <div className="w-36 h-6 bg-slate-100 rounded hidden md:block" />
                </div>
              ))}
            </CardContent>
          </Card>
        ) : filteredStocks.length === 0 ? (
          <Card className="border-0 shadow-lg">
            <CardContent className="py-16 text-center">
              <BarChart3 className="h-16 w-16 mx-auto mb-4 text-slate-300" />
              <h3 className="text-lg font-semibold text-slate-700">No analyses found</h3>
              <p className="text-slate-500 mt-1">Run analysis from the Admin panel to see results here</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-0 shadow-lg overflow-hidden">
            {/* Table Header */}
            <div className="flex items-center gap-4 px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wide">
              <div className="w-40 min-w-[10rem]">Stock</div>
              <div className="w-24 min-w-[6rem]">Price</div>
              <div className="w-28 min-w-[7rem] hidden sm:block">Fundamental</div>
              <div className="w-36 min-w-[9rem] hidden md:block">Technical Trend</div>
              <div className="w-24 min-w-[6rem] hidden lg:block">Sentiment</div>
              <div className="w-24 min-w-[6rem] hidden lg:block">Predicted</div>
              <div className="w-16 min-w-[4rem] hidden xl:block">P/E</div>
              <div className="w-4 ml-auto" />
            </div>
            {filteredStocks.map((stockData) => (
              <UnifiedStockSummaryRow
                key={stockData.fundamental?.id || stockData.technical?.id}
                stockData={stockData}
                onClick={() => setSelectedStock(stockData)}
              />
            ))}
          </Card>
        )}

        <StockAnalysisDetailModal
          open={!!selectedStock}
          onClose={() => setSelectedStock(null)}
          stockData={selectedStock}
        />
      </div>
    </div>
  );
}