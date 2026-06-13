import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, 
  Clock, Activity, BarChart3, MessageSquare 
} from "lucide-react";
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

export default function AnalysisCard({ analysis }) {
  const sentimentPercent = ((analysis.sentiment_score || 0) + 100) / 2;
  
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

  return (
    <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900">
              {analysis.company_name}
            </CardTitle>
            <p className="text-sm text-slate-500 font-medium">{analysis.ticker}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {analysis.recommendation && (
              <Badge className={cn("border", recommendationColors[analysis.recommendation])}>
                {analysis.recommendation}
              </Badge>
            )}
            {analysis.analysis_status === 'completed' ? (
              <Badge variant="outline" className="text-green-600 border-green-200">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Completed
              </Badge>
            ) : analysis.analysis_status === 'in_progress' ? (
              <Badge variant="outline" className="text-blue-600 border-blue-200">
                <Activity className="h-3 w-3 mr-1 animate-pulse" /> In Progress
              </Badge>
            ) : (
              <Badge variant="outline" className="text-slate-500">
                <Clock className="h-3 w-3 mr-1" /> Pending
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Fundamental Data */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500">Current Price</p>
            <p className="text-sm font-bold text-slate-900">
              {formatCurrency(analysis.current_price)}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500">P/E Ratio</p>
            <p className="text-sm font-bold text-slate-900">
              {analysis.pe_ratio ? analysis.pe_ratio.toFixed(2) : 'N/A'}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500">52W High/Low</p>
            <p className="text-sm font-bold text-slate-900">
              {formatCurrency(analysis.week_52_high)} / {formatCurrency(analysis.week_52_low)}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <p className="text-xs text-slate-500">Market Cap (Cr)</p>
            <p className="text-sm font-bold text-slate-900">
              ₹{formatNumber(analysis.market_cap_crores)}
            </p>
          </div>
        </div>

        {/* Sentiment Score */}
        {analysis.sentiment_score && analysis.sentiment_score !== 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700 flex items-center gap-1">
                <MessageSquare className="h-4 w-4" /> Sentiment Score
              </span>
              <span className={cn(
                "text-sm font-bold",
                analysis.sentiment_score > 20 ? "text-green-600" : 
                analysis.sentiment_score < -20 ? "text-red-600" : "text-yellow-600"
              )}>
                {analysis.sentiment_score > 0 ? '+' : ''}{analysis.sentiment_score}
              </span>
            </div>
            <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
              <div 
                className={cn(
                  "absolute h-full rounded-full transition-all",
                  analysis.sentiment_score > 20 ? "bg-green-500" : 
                  analysis.sentiment_score < -20 ? "bg-red-500" : "bg-yellow-500"
                )}
                style={{ width: `${sentimentPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Predicted Return */}
        {analysis.predicted_return_percent && analysis.predicted_return_percent !== 0 && (
          <div className="flex items-center justify-between p-3 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg">
            <div className="flex items-center gap-2">
              {analysis.predicted_return_percent >= 0 ? (
                <TrendingUp className="h-5 w-5 text-green-600" />
              ) : (
                <TrendingDown className="h-5 w-5 text-red-600" />
              )}
              <span className="text-sm font-medium text-slate-700">Predicted Return</span>
            </div>
            <span className={cn(
              "text-lg font-bold",
              analysis.predicted_return_percent >= 0 ? "text-green-600" : "text-red-600"
            )}>
              {analysis.predicted_return_percent >= 0 ? '+' : ''}{analysis.predicted_return_percent?.toFixed(1)}%
            </span>
          </div>
        )}

        {/* Outlier Warning */}
        {analysis.predicted_return_percent > 50 && analysis.outlier_justification && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-800">High Return Prediction Justification</p>
                <p className="text-xs text-amber-700 mt-1">{analysis.outlier_justification}</p>
              </div>
            </div>
          </div>
        )}

        {/* Quantitative Risk Metrics */}
        {analysis.risk_metrics_available && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {analysis.beta && analysis.beta !== 0 && (
              <div className="p-2 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                <p className="text-xs text-slate-500">Beta</p>
                <p className={cn(
                  "text-sm font-bold",
                  analysis.beta < 0.8 ? "text-green-600" : 
                  analysis.beta > 1.5 ? "text-red-600" : "text-amber-600"
                )}>
                  {analysis.beta.toFixed(2)}
                </p>
              </div>
            )}
            {analysis.historical_volatility && analysis.historical_volatility !== 0 && (
              <div className="p-2 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                <p className="text-xs text-slate-500">Volatility</p>
                <p className={cn(
                  "text-sm font-bold",
                  analysis.historical_volatility < 20 ? "text-green-600" : 
                  analysis.historical_volatility > 50 ? "text-red-600" : "text-amber-600"
                )}>
                  {analysis.historical_volatility.toFixed(1)}%
                </p>
              </div>
            )}
            {analysis.max_drawdown_percent && analysis.max_drawdown_percent !== 0 && (
              <div className="p-2 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                <p className="text-xs text-slate-500">Max Drawdown</p>
                <p className={cn(
                  "text-sm font-bold",
                  analysis.max_drawdown_percent < 15 ? "text-green-600" : 
                  analysis.max_drawdown_percent > 50 ? "text-red-600" : "text-amber-600"
                )}>
                  {analysis.max_drawdown_percent.toFixed(1)}%
                </p>
              </div>
            )}
            {analysis.sharpe_ratio && analysis.sharpe_ratio !== 0 && (
              <div className="p-2 bg-gradient-to-br from-slate-50 to-slate-100 rounded-lg">
                <p className="text-xs text-slate-500">Sharpe Ratio</p>
                <p className={cn(
                  "text-sm font-bold",
                  analysis.sharpe_ratio > 1 ? "text-green-600" : 
                  analysis.sharpe_ratio < 0 ? "text-red-600" : "text-amber-600"
                )}>
                  {analysis.sharpe_ratio.toFixed(2)}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Risk Quantification Explanation */}
        {analysis.risk_quantification && (
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <p className="text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Risk Assessment
            </p>
            <p className="text-xs text-slate-600">{analysis.risk_quantification}</p>
          </div>
        )}

        {/* Risk & Confidence */}
        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-xs text-slate-500">Risk Level</span>
              <p className={cn("text-sm font-semibold", riskColors[analysis.risk_level] || 'text-slate-600')}>
                {analysis.risk_level || 'N/A'}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Confidence</span>
              <p className="text-sm font-semibold text-slate-700">{analysis.confidence_level || 'N/A'}</p>
            </div>
            {analysis.debt_to_equity && analysis.debt_to_equity !== 0 && (
              <div>
                <span className="text-xs text-slate-500">D/E Ratio</span>
                <p className={cn(
                  "text-sm font-semibold",
                  analysis.debt_to_equity < 0.5 ? "text-green-600" :
                  analysis.debt_to_equity > 2 ? "text-red-600" : "text-amber-600"
                )}>
                  {analysis.debt_to_equity.toFixed(2)}
                </p>
              </div>
            )}
          </div>
          <div className="text-xs text-slate-400">
            {analysis.analysis_date && new Date(analysis.analysis_date).toLocaleDateString('en-IN')}
          </div>
        </div>

        {/* Analysis Summary */}
        {analysis.fundamental_analysis && (
          <div className="pt-2 border-t">
            <p className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
              <BarChart3 className="h-3 w-3" /> Fundamental Analysis
            </p>
            <p className="text-sm text-slate-600 line-clamp-3">{analysis.fundamental_analysis}</p>
          </div>
        )}

        {analysis.sentiment_analysis && (
          <div className="pt-2 border-t">
            <p className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
              <MessageSquare className="h-3 w-3" /> Sentiment Analysis
            </p>
            <p className="text-sm text-slate-600 line-clamp-3">{analysis.sentiment_analysis}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}