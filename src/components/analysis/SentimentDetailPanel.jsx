import React from 'react';
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Globe, TrendingUp, TrendingDown, Newspaper, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";

export default function SentimentDetailPanel({ analysis }) {
  const score = analysis.sentiment_score || 0;
  const sentimentColor = score > 20 ? 'text-green-600' : score < -20 ? 'text-red-600' : 'text-yellow-600';
  const sentimentBg = score > 20 ? 'bg-green-50 border-green-200' : score < -20 ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200';

  // Build return scenarios chart data
  const scenarioData = [
    { name: 'Bear', value: analysis.predicted_return_bear_market_percent, fill: '#ef4444' },
    { name: 'Neutral', value: analysis.predicted_return_neutral_market_percent, fill: '#eab308' },
    { name: 'Bull', value: analysis.predicted_return_bull_market_percent, fill: '#22c55e' },
    { name: 'Short', value: analysis.predicted_return_short_term_percent, fill: '#6366f1' },
    { name: 'Long', value: analysis.predicted_return_long_term_percent, fill: '#8b5cf6' },
  ].filter(d => d.value != null);

  // Social media sentiment breakdown
  const socialMedia = analysis.social_media_sentiment;
  const socialData = socialMedia
    ? Object.entries(socialMedia).map(([platform, val]) => ({
        platform,
        score: typeof val === 'number' ? val : val?.score || 0,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Overall Sentiment Score */}
      <div className={cn("p-5 rounded-xl border", sentimentBg)}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <MessageSquare className={cn("h-8 w-8", sentimentColor)} />
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wide">Overall Sentiment</p>
              <p className={cn("text-4xl font-bold", sentimentColor)}>
                {score > 0 ? '+' : ''}{score}
              </p>
            </div>
          </div>
          <div className="w-full sm:w-64">
            <div className="relative h-3 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={cn("absolute h-full rounded-full transition-all",
                  score > 20 ? "bg-green-500" : score < -20 ? "bg-red-500" : "bg-yellow-500"
                )}
                style={{ width: `${((score + 100) / 200) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>-100</span><span>Bearish → Bullish</span><span>+100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Return Scenarios Chart */}
      {scenarioData.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-500" /> Predicted Returns by Scenario
          </h3>
          <div className="h-52 bg-slate-50 rounded-xl p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scenarioData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(v) => [`${v?.toFixed(1)}%`, 'Return']} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {scenarioData.map((entry, index) => (
                    <Cell key={index} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Social Media Sentiment */}
      {socialData.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Globe className="h-4 w-4 text-indigo-500" /> Social Media Breakdown
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {socialData.map(({ platform, score: pScore }) => (
              <div key={platform} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-slate-500 capitalize">{platform}</p>
                <p className={cn(
                  "text-lg font-bold mt-1",
                  pScore > 20 ? "text-green-600" : pScore < -20 ? "text-red-600" : "text-yellow-600"
                )}>
                  {pScore > 0 ? '+' : ''}{pScore}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* News Headlines */}
      {analysis.news_headlines?.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-indigo-500" /> Recent News Headlines
          </h3>
          {analysis.analysis_date && (
            <p className="text-xs text-slate-400 mb-3">
              News as of {new Date(analysis.analysis_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          )}
          <ul className="space-y-2">
            {analysis.news_headlines.map((headline, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-slate-600 p-2 rounded-lg bg-slate-50">
                <span className="text-indigo-400 font-bold mt-0.5 flex-shrink-0">•</span>
                {headline}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Analyst Reports */}
      {analysis.analyst_reports_summary && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-indigo-500" /> Analyst Reports Summary
          </h3>
          <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-4 border border-slate-200">{analysis.analyst_reports_summary}</p>
        </div>
      )}

      {/* Geopolitical Impact */}
      {analysis.geopolitical_impact_analysis && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Geopolitical Impact
          </h3>
          <p className="text-sm text-slate-600 bg-amber-50 rounded-xl p-4 border border-amber-200">{analysis.geopolitical_impact_analysis}</p>
        </div>
      )}

      {/* Sentiment Analysis Text */}
      {analysis.sentiment_analysis && (
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-500" /> Full Sentiment Analysis
          </h3>
          <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-4 border border-slate-200 leading-relaxed">{analysis.sentiment_analysis}</p>
        </div>
      )}
    </div>
  );
}