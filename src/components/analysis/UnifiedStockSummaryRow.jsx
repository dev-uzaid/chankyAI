import React from 'react';
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, ChevronRight, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const recommendationColors = {
  'Strong Buy': 'bg-green-100 text-green-800 border-green-200',
  'Buy': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Hold': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Sell': 'bg-orange-100 text-orange-800 border-orange-200',
  'Strong Sell': 'bg-red-100 text-red-800 border-red-200',
};

const trendColors = {
  "Strong Uptrend": "text-emerald-600",
  "Uptrend": "text-green-600",
  "Sideways": "text-yellow-600",
  "Downtrend": "text-orange-600",
  "Strong Downtrend": "text-red-600",
};

const TrendIcon = ({ trend }) => {
  if (trend?.includes('Up')) return <TrendingUp className="h-3 w-3" />;
  if (trend?.includes('Down')) return <TrendingDown className="h-3 w-3" />;
  return <Minus className="h-3 w-3" />;
};

export default function UnifiedStockSummaryRow({ stockData, onClick }) {
  const { fundamental, technical } = stockData;
  const analysis = fundamental || {};
  const ta = technical || null;

  const formatPrice = (v) => v ? `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';

  const sentimentScore = analysis.sentiment_score;
  const sentimentColor = sentimentScore > 20 ? 'text-green-600' :
    sentimentScore < -20 ? 'text-red-600' : 'text-yellow-600';

  return (
    <div
      onClick={onClick}
      className="flex items-center gap-4 px-4 py-3 hover:bg-indigo-50/50 cursor-pointer border-b border-slate-100 transition-colors group"
    >
      {/* Ticker & Name */}
      <div className="w-40 min-w-[10rem]">
        <p className="font-bold text-slate-900 text-sm">{analysis.ticker || ta?.ticker}</p>
        <p className="text-xs text-slate-500 truncate">{analysis.company_name || ta?.company_name}</p>
      </div>

      {/* Price */}
      <div className="w-24 min-w-[6rem]">
        <p className="text-xs text-slate-400">Price</p>
        <p className="text-sm font-semibold text-slate-800">{formatPrice(analysis.current_price || ta?.current_price)}</p>
      </div>

      {/* Fundamental Recommendation */}
      <div className="w-28 min-w-[7rem] hidden sm:block">
        <p className="text-xs text-slate-400 mb-1">Fundamental</p>
        {analysis.recommendation ? (
          <Badge className={cn("border text-xs", recommendationColors[analysis.recommendation])}>
            {analysis.recommendation}
          </Badge>
        ) : (
          <span className="text-slate-300 text-xs">—</span>
        )}
      </div>

      {/* Technical Signal */}
      <div className="w-36 min-w-[9rem] hidden md:block">
        <p className="text-xs text-slate-400 mb-1">Technical</p>
        {ta ? (
          <div className="flex items-center gap-1">
            <span className={cn("flex items-center gap-0.5 text-xs font-semibold", trendColors[ta.trend] || 'text-slate-500')}>
              <TrendIcon trend={ta.trend} />
              {ta.trend || '—'}
            </span>
          </div>
        ) : (
          <span className="text-slate-300 text-xs">—</span>
        )}
      </div>

      {/* Sentiment */}
      <div className="w-24 min-w-[6rem] hidden lg:block">
        <p className="text-xs text-slate-400 mb-1">Sentiment</p>
        {sentimentScore != null ? (
          <span className={cn("text-sm font-bold flex items-center gap-1", sentimentColor)}>
            <MessageSquare className="h-3 w-3" />
            {sentimentScore > 0 ? '+' : ''}{sentimentScore}
          </span>
        ) : (
          <span className="text-slate-300 text-xs">—</span>
        )}
      </div>

      {/* Predicted Return */}
      <div className="w-24 min-w-[6rem] hidden lg:block">
        <p className="text-xs text-slate-400">Predicted</p>
        {analysis.predicted_return_percent != null ? (
          <span className={cn(
            "text-sm font-bold",
            analysis.predicted_return_percent >= 0 ? "text-green-600" : "text-red-600"
          )}>
            {analysis.predicted_return_percent >= 0 ? '+' : ''}{analysis.predicted_return_percent?.toFixed(1)}%
          </span>
        ) : (
          <span className="text-slate-300 text-xs">—</span>
        )}
      </div>

      {/* P/E */}
      <div className="w-16 min-w-[4rem] hidden xl:block">
        <p className="text-xs text-slate-400">P/E</p>
        <p className="text-sm font-semibold text-slate-700">
          {analysis.pe_ratio ? analysis.pe_ratio.toFixed(1) : '—'}
        </p>
      </div>

      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-500 transition-colors ml-auto flex-shrink-0" />
    </div>
  );
}