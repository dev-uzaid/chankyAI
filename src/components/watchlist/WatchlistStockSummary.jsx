import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, ArrowRight, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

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

export default function WatchlistStockSummary({ analysis, technicalAnalysis, onClick }) {
  const formatCurrency = (value) => {
    if (!value) return 'N/A';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  return (
    <Card 
      className="border-0 shadow hover:shadow-lg transition-all duration-300 cursor-pointer group"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{analysis.company_name}</h3>
            <p className="text-sm text-slate-500 font-medium">{analysis.ticker}</p>
          </div>
          <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
        </div>

        <div className="flex items-center gap-2 mb-3">
          {analysis.recommendation && (
            <Badge className={cn("border text-xs", recommendationColors[analysis.recommendation])}>
              {analysis.recommendation}
            </Badge>
          )}
          {technicalAnalysis?.technical_signal && (
            <Badge variant="outline" className={cn("text-xs flex items-center gap-1", recommendationColors[technicalAnalysis.technical_signal])}>
              <Activity className="h-3 w-3" /> {technicalAnalysis.technical_signal}
            </Badge>
          )}
          {analysis.risk_level && (
            <Badge variant="outline" className={cn("text-xs", riskColors[analysis.risk_level])}>
              Risk: {analysis.risk_level}
            </Badge>
          )}
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">Short-term (6M)</p>
              <div className="flex items-center gap-1">
                {analysis.predicted_return_short_term_percent >= 0 ? (
                  <TrendingUp className="h-3 w-3 text-green-600" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-red-600" />
                )}
                <p className={cn(
                  "text-sm font-bold",
                  analysis.predicted_return_short_term_percent >= 0 ? "text-green-600" : "text-red-600"
                )}>
                  {analysis.predicted_return_short_term_percent >= 0 ? '+' : ''}{analysis.predicted_return_short_term_percent?.toFixed(1)}%
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500">Long-term (1-2Y)</p>
              <div className="flex items-center gap-1">
                {analysis.predicted_return_long_term_percent >= 0 ? (
                  <TrendingUp className="h-3 w-3 text-green-600" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-red-600" />
                )}
                <p className={cn(
                  "text-sm font-bold",
                  analysis.predicted_return_long_term_percent >= 0 ? "text-green-600" : "text-red-600"
                )}>
                  {analysis.predicted_return_long_term_percent >= 0 ? '+' : ''}{analysis.predicted_return_long_term_percent?.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <p className="text-xs text-slate-500">Current Price</p>
              <p className="text-sm font-bold text-slate-900">
                {formatCurrency(analysis.current_price)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Sentiment</p>
              <p className={cn(
                "text-sm font-bold",
                analysis.sentiment_score > 20 ? "text-green-600" : 
                analysis.sentiment_score < -20 ? "text-red-600" : "text-yellow-600"
              )}>
                {analysis.sentiment_score > 0 ? '+' : ''}{analysis.sentiment_score}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}