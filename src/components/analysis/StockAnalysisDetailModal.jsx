import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { BarChart3, Activity, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import AnalysisCard from './AnalysisCard';
import TechnicalAnalysisCard from './TechnicalAnalysisCard';
import SentimentDetailPanel from './SentimentDetailPanel';
import StockAnalysisChart from '@/components/watchlist/StockAnalysisChart';
import TechnicalIndicatorsChart from './TechnicalIndicatorsChart';
import FundHouseReports from './FundHouseReports';

const recommendationColors = {
  'Strong Buy': 'bg-green-100 text-green-800 border-green-200',
  'Buy': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Hold': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Sell': 'bg-orange-100 text-orange-800 border-orange-200',
  'Strong Sell': 'bg-red-100 text-red-800 border-red-200',
};

export default function StockAnalysisDetailModal({ open, onClose, stockData }) {
  const [activeTab, setActiveTab] = useState('fundamental');
  const [isAdmin, setIsAdmin] = useState(false);

  const { fundamental, technical } = stockData || {};
  const ticker = fundamental?.ticker || technical?.ticker;
  const companyName = fundamental?.company_name || technical?.company_name;

  useEffect(() => {
    base44.auth.me().then(u => setIsAdmin(u?.role === 'admin')).catch(() => {});
  }, []);

  // Fetch all historical fundamental analyses for this ticker (for charts)
  const { data: allAnalyses = [] } = useQuery({
    queryKey: ['stockAnalysesHistory', ticker],
    queryFn: () => base44.entities.StockAnalysis.filter({ ticker }, '-analysis_date'),
    enabled: !!ticker && open,
  });

  if (!stockData) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-white p-0">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900">{ticker}</DialogTitle>
              <p className="text-sm text-slate-500">{companyName}</p>
              {fundamental?.current_price && (
                <p className="text-base font-bold text-indigo-700 mt-0.5">
                  ₹{Number(fundamental.current_price).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  {fundamental._live_price_date && (
                    <span className="text-xs font-normal text-slate-400 ml-1">
                      · Zerodha ({fundamental._live_price_date})
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {fundamental?.recommendation && (
                <Badge className={cn("border", recommendationColors[fundamental.recommendation])}>
                  {fundamental.recommendation}
                </Badge>
              )}
              {technical?.technical_signal && (
                <Badge variant="outline" className="text-indigo-700 border-indigo-300">
                  <Activity className="h-3 w-3 mr-1" /> {technical.technical_signal}
                </Badge>
              )}
              {fundamental?.sentiment_score != null && (
                <Badge variant="outline" className={cn(
                  "border",
                  fundamental.sentiment_score > 20 ? "text-green-600 border-green-300" :
                  fundamental.sentiment_score < -20 ? "text-red-600 border-red-300" : "text-yellow-600 border-yellow-300"
                )}>
                  <MessageSquare className="h-3 w-3 mr-1" />
                  Sentiment: {fundamental.sentiment_score > 0 ? '+' : ''}{fundamental.sentiment_score}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 pt-4 pb-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-6 bg-slate-100 w-full sm:w-auto">
              <TabsTrigger value="fundamental" className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" /> Fundamental
              </TabsTrigger>
              <TabsTrigger value="technical" disabled={!technical} className="flex items-center gap-2">
                <Activity className="h-4 w-4" /> Technical
              </TabsTrigger>
              <TabsTrigger value="sentiment" disabled={!fundamental?.sentiment_score} className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> Sentiment
              </TabsTrigger>
            </TabsList>

            <TabsContent value="fundamental">
              {fundamental ? (
                <div className="space-y-4">
                  <AnalysisCard analysis={fundamental} />
                  {allAnalyses.length > 1 && (
                    <StockAnalysisChart analyses={allAnalyses} />
                  )}
                  <div className="pt-2 border-t border-slate-100">
                    <FundHouseReports
                      stockId={fundamental.stock_id}
                      ticker={ticker}
                      isAdmin={isAdmin}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-slate-400 text-sm py-8 text-center">No fundamental analysis available for this stock.</p>
              )}
            </TabsContent>

            <TabsContent value="technical">
              {technical ? (
                <div className="bg-slate-900 rounded-xl p-1 space-y-2">
                  <TechnicalAnalysisCard analysis={technical} />
                  <TechnicalIndicatorsChart analysis={technical} />
                </div>
              ) : (
                <p className="text-slate-400 text-sm py-8 text-center">No technical analysis available. Run technical analysis from the Admin panel.</p>
              )}
            </TabsContent>

            <TabsContent value="sentiment">
              {fundamental ? (
                <div className="space-y-4">
                  <SentimentDetailPanel analysis={fundamental} />
                  {allAnalyses.length > 1 && (
                    <StockAnalysisChart analyses={allAnalyses} />
                  )}
                </div>
              ) : (
                <p className="text-slate-400 text-sm py-8 text-center">No sentiment data available.</p>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}