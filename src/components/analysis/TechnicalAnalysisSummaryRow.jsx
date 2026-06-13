import React from 'react';
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, ChevronRight, Target, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

const signalColors = {
  "Strong Buy": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Buy": "bg-green-100 text-green-800 border-green-200",
  "Hold": "bg-yellow-100 text-yellow-800 border-yellow-200",
  "Sell": "bg-orange-100 text-orange-800 border-orange-200",
  "Strong Sell": "bg-red-100 text-red-800 border-red-200",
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

export default function TechnicalAnalysisSummaryRow({ analysis, onClick }) {
  return (
    <div
      onClick={onClick}
      className="flex items-center gap-4 px-4 py-3 hover:bg-slate-800/60 cursor-pointer border-b border-slate-700/50 transition-colors group"
    >
      {/* Ticker & Name */}
      <div className="w-36 min-w-[9rem]">
        <p className="font-bold text-white text-sm">{analysis.ticker}</p>
        <p className="text-xs text-slate-400 truncate">{analysis.company_name}</p>
      </div>

      {/* Trend */}
      <div className="w-36 min-w-[9rem]">
        <p className="text-xs text-slate-500">Trend</p>
        <span className={cn("flex items-center gap-1 text-xs font-semibold", trendColors[analysis.trend] || 'text-slate-300')}>
          <TrendIcon trend={analysis.trend} />
          {analysis.trend || '—'}
        </span>
      </div>

      {/* Signal / Recommendation */}
      <div className="flex-1 flex justify-start">
        {analysis.technical_signal ? (
          <Badge className={cn("border text-xs", signalColors[analysis.technical_signal])}>
            {analysis.technical_signal}
          </Badge>
        ) : (
          <span className="text-slate-500 text-xs">—</span>
        )}
      </div>

      {/* Target */}
      <div className="w-24 min-w-[6rem] hidden sm:block">
        <p className="text-xs text-green-400 flex items-center gap-1"><Target className="h-3 w-3" /> Target</p>
        <p className="text-sm font-semibold text-green-400">
          {analysis.target_price_technical ? `₹${analysis.target_price_technical.toFixed(0)}` : '—'}
        </p>
      </div>

      {/* Stop Loss */}
      <div className="w-24 min-w-[6rem] hidden sm:block">
        <p className="text-xs text-red-400 flex items-center gap-1"><Shield className="h-3 w-3" /> Stop Loss</p>
        <p className="text-sm font-semibold text-red-400">
          {analysis.stop_loss ? `₹${analysis.stop_loss.toFixed(0)}` : '—'}
        </p>
      </div>

      <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-slate-300 transition-colors" />
    </div>
  );
}