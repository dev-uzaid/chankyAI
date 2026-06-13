import React from 'react';
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, ChevronRight, CheckCircle2, Clock, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const recommendationColors = {
  'Strong Buy': 'bg-green-100 text-green-800 border-green-200',
  'Buy': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Hold': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Sell': 'bg-orange-100 text-orange-800 border-orange-200',
  'Strong Sell': 'bg-red-100 text-red-800 border-red-200',
};

// Infer profit trend from fundamental_analysis text or predicted_return
function getProfitTrend(analysis) {
  const text = (analysis.fundamental_analysis || '').toLowerCase();
  if (text.includes('profit growth') || text.includes('increasing profit') || text.includes('profit increase') || text.includes('revenue growth')) {
    return 'increasing';
  }
  if (text.includes('profit declin') || text.includes('declining profit') || text.includes('profit fall') || text.includes('net loss')) {
    return 'declining';
  }
  if (analysis.predicted_return_percent > 10) return 'increasing';
  if (analysis.predicted_return_percent < -5) return 'declining';
  return null;
}

export default function StockAnalysisSummaryRow({ analysis, onClick }) {
  const profitTrend = getProfitTrend(analysis);

  const formatPrice = (v) => v ? `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';

  return (
    <div
      onClick={onClick}
      className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50 cursor-pointer border-b border-slate-100 transition-colors group"
    >
      {/* Ticker & Name */}
      <div className="w-36 min-w-[9rem]">
        <p className="font-bold text-slate-900 text-sm">{analysis.ticker}</p>
        <p className="text-xs text-slate-500 truncate">{analysis.company_name}</p>
      </div>

      {/* Current Price */}
      <div className="w-24 min-w-[6rem]">
        <p className="text-xs text-slate-400">Price</p>
        <p className="text-sm font-semibold text-slate-800">{formatPrice(analysis.current_price)}</p>
      </div>

      {/* PE Ratio */}
      <div className="w-20 min-w-[5rem]">
        <p className="text-xs text-slate-400">P/E</p>
        <p className="text-sm font-semibold text-slate-800">
          {analysis.pe_ratio ? analysis.pe_ratio.toFixed(1) : '—'}
        </p>
      </div>

      {/* D/E Ratio */}
      <div className="w-20 min-w-[5rem]">
        <p className="text-xs text-slate-400">D/E</p>
        <p className={cn(
          "text-sm font-semibold",
          analysis.debt_to_equity == null ? 'text-slate-400' :
          analysis.debt_to_equity < 0.5 ? 'text-green-600' :
          analysis.debt_to_equity > 2 ? 'text-red-600' : 'text-amber-600'
        )}>
          {analysis.debt_to_equity != null ? analysis.debt_to_equity.toFixed(2) : '—'}
        </p>
      </div>

      {/* Profit Trend */}
      <div className="w-28 min-w-[7rem] hidden sm:block">
        <p className="text-xs text-slate-400">Profit Trend</p>
        {profitTrend === 'increasing' ? (
          <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
            <TrendingUp className="h-3 w-3" /> Increasing
          </span>
        ) : profitTrend === 'declining' ? (
          <span className="flex items-center gap-1 text-red-600 text-xs font-medium">
            <TrendingDown className="h-3 w-3" /> Declining
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        )}
      </div>

      {/* Recommendation */}
      <div className="flex-1 flex justify-center">
        {analysis.recommendation ? (
          <Badge className={cn("border text-xs", recommendationColors[analysis.recommendation])}>
            {analysis.recommendation}
          </Badge>
        ) : (
          <span className="text-slate-300 text-xs">—</span>
        )}
      </div>

      {/* Status */}
      <div className="hidden md:block">
        {analysis.analysis_status === 'completed' ? (
          <CheckCircle2 className="h-4 w-4 text-green-500" />
        ) : analysis.analysis_status === 'in_progress' ? (
          <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
        ) : (
          <Clock className="h-4 w-4 text-slate-300" />
        )}
      </div>

      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
    </div>
  );
}