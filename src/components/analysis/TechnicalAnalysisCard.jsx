import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Activity, BarChart2, Target, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

const signalColors = {
    "Strong Buy": "bg-emerald-500 text-white",
    "Buy": "bg-green-500 text-white",
    "Hold": "bg-yellow-500 text-white",
    "Sell": "bg-orange-500 text-white",
    "Strong Sell": "bg-red-500 text-white",
};

const trendColors = {
    "Strong Uptrend": "text-emerald-400",
    "Uptrend": "text-green-400",
    "Sideways": "text-yellow-400",
    "Downtrend": "text-orange-400",
    "Strong Downtrend": "text-red-400",
};

const TrendIcon = ({ trend }) => {
    if (trend?.includes('Up')) return <TrendingUp className="h-4 w-4" />;
    if (trend?.includes('Down')) return <TrendingDown className="h-4 w-4" />;
    return <Minus className="h-4 w-4" />;
};

const IndicatorRow = ({ label, value, signal, signalColor }) => (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-700/50">
        <span className="text-slate-400 text-xs">{label}</span>
        <div className="flex items-center gap-2">
            <span className="text-white text-xs font-medium">{value}</span>
            {signal && (
                <Badge className={cn("text-xs px-1.5 py-0", signalColor || "bg-slate-600")}>
                    {signal}
                </Badge>
            )}
        </div>
    </div>
);

export default function TechnicalAnalysisCard({ analysis }) {
    if (!analysis) return null;

    const priceVsSma20Color = analysis.price_vs_sma20 === 'Above' ? 'bg-green-600' : 'bg-red-600';
    const priceVsSma50Color = analysis.price_vs_sma50 === 'Above' ? 'bg-green-600' : 'bg-red-600';
    const priceVsSma200Color = analysis.price_vs_sma200 === 'Above' ? 'bg-green-600' : 'bg-red-600';

    return (
        <Card className="border-0 bg-slate-800/50 backdrop-blur">
            <CardHeader className="pb-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="text-white text-base flex items-center gap-2">
                        <Activity className="h-5 w-5 text-blue-400" />
                        Technical Analysis
                        <span className="text-slate-400 text-xs font-normal">({analysis.interval} chart)</span>
                    </CardTitle>
                    <div className="flex items-center gap-2">
                        <span className={cn("flex items-center gap-1 text-sm font-semibold", trendColors[analysis.trend] || 'text-slate-300')}>
                            <TrendIcon trend={analysis.trend} />
                            {analysis.trend}
                        </span>
                        {analysis.technical_signal && (
                            <Badge className={cn("text-sm px-3", signalColors[analysis.technical_signal])}>
                                {analysis.technical_signal}
                            </Badge>
                        )}
                    </div>
                </div>
                {(analysis.golden_cross || analysis.death_cross) && (
                    <div className="mt-2">
                        {analysis.golden_cross && (
                            <Badge className="bg-emerald-600 text-white mr-2">⭐ Golden Cross</Badge>
                        )}
                        {analysis.death_cross && (
                            <Badge className="bg-red-700 text-white">💀 Death Cross</Badge>
                        )}
                    </div>
                )}
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Price Levels */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="text-center p-2 bg-slate-700/40 rounded-lg">
                        <p className="text-xs text-slate-400">Current</p>
                        <p className="text-sm font-bold text-white">₹{analysis.current_price?.toFixed(2)}</p>
                    </div>
                    <div className="text-center p-2 bg-green-900/30 rounded-lg">
                        <p className="text-xs text-green-400 flex items-center justify-center gap-1">
                            <Target className="h-3 w-3" /> Target
                        </p>
                        <p className="text-sm font-bold text-green-400">
                            {analysis.target_price_technical ? `₹${analysis.target_price_technical?.toFixed(2)}` : 'N/A'}
                        </p>
                    </div>
                    <div className="text-center p-2 bg-red-900/30 rounded-lg">
                        <p className="text-xs text-red-400 flex items-center justify-center gap-1">
                            <Shield className="h-3 w-3" /> Stop Loss
                        </p>
                        <p className="text-sm font-bold text-red-400">
                            {analysis.stop_loss ? `₹${analysis.stop_loss?.toFixed(2)}` : 'N/A'}
                        </p>
                    </div>
                </div>

                {analysis.risk_reward_ratio && (
                    <div className="text-center text-xs text-slate-400">
                        Risk/Reward: <span className="text-white font-semibold">1 : {Math.abs(analysis.risk_reward_ratio).toFixed(2)}</span>
                    </div>
                )}

                {/* Moving Averages */}
                <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1">
                        <BarChart2 className="h-3 w-3" /> Moving Averages
                    </p>
                    <IndicatorRow
                        label="SMA 20"
                        value={analysis.sma_20 ? `₹${analysis.sma_20}` : 'N/A'}
                        signal={analysis.price_vs_sma20}
                        signalColor={priceVsSma20Color}
                    />
                    <IndicatorRow
                        label="SMA 50"
                        value={analysis.sma_50 ? `₹${analysis.sma_50}` : 'N/A'}
                        signal={analysis.price_vs_sma50}
                        signalColor={priceVsSma50Color}
                    />
                    <IndicatorRow
                        label="SMA 200"
                        value={analysis.sma_200 ? `₹${analysis.sma_200}` : 'N/A'}
                        signal={analysis.price_vs_sma200}
                        signalColor={priceVsSma200Color}
                    />
                    <IndicatorRow
                        label="EMA 20"
                        value={analysis.ema_20 ? `₹${analysis.ema_20}` : 'N/A'}
                    />
                </div>

                {/* Oscillators */}
                <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Oscillators</p>
                    <IndicatorRow
                        label="RSI (14)"
                        value={analysis.rsi ? analysis.rsi.toFixed(1) : 'N/A'}
                        signal={analysis.rsi_signal}
                        signalColor={
                            analysis.rsi_signal === 'Overbought' ? 'bg-red-600' :
                            analysis.rsi_signal === 'Oversold' ? 'bg-green-600' : 'bg-slate-600'
                        }
                    />
                    <IndicatorRow
                        label="MACD"
                        value={analysis.macd_value?.toFixed(3) || 'N/A'}
                        signal={analysis.macd_signal}
                        signalColor={analysis.macd_signal === 'Bullish' ? 'bg-green-600' : analysis.macd_signal === 'Bearish' ? 'bg-red-600' : 'bg-slate-600'}
                    />
                    <IndicatorRow
                        label="Bollinger"
                        value={`${analysis.bollinger_lower?.toFixed(0)} - ${analysis.bollinger_upper?.toFixed(0)}`}
                        signal={analysis.bollinger_signal}
                        signalColor={
                            analysis.bollinger_signal === 'Near Upper Band' ? 'bg-red-600' :
                            analysis.bollinger_signal === 'Near Lower Band' ? 'bg-green-600' : 'bg-slate-600'
                        }
                    />
                    <IndicatorRow
                        label="Volume Trend"
                        value={analysis.avg_volume_20d ? `Avg: ${(analysis.avg_volume_20d / 100000).toFixed(2)}L` : 'N/A'}
                        signal={analysis.volume_trend}
                        signalColor={
                            analysis.volume_trend === 'Increasing' ? 'bg-green-600' :
                            analysis.volume_trend === 'Decreasing' ? 'bg-red-600' : 'bg-slate-600'
                        }
                    />
                </div>

                {/* Support / Resistance */}
                {(analysis.support_levels?.length > 0 || analysis.resistance_levels?.length > 0) && (
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-xs text-green-400 mb-1">Support Levels</p>
                            {analysis.support_levels?.map((l, i) => (
                                <p key={i} className="text-xs text-white">₹{l.toFixed(2)}</p>
                            ))}
                        </div>
                        <div>
                            <p className="text-xs text-red-400 mb-1">Resistance Levels</p>
                            {analysis.resistance_levels?.map((l, i) => (
                                <p key={i} className="text-xs text-white">₹{l.toFixed(2)}</p>
                            ))}
                        </div>
                    </div>
                )}

                {/* Patterns */}
                {(analysis.candlestick_patterns?.length > 0 || analysis.chart_patterns?.length > 0) && (
                    <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Patterns Detected</p>
                        <div className="flex flex-wrap gap-1">
                            {[...(analysis.chart_patterns || []), ...(analysis.candlestick_patterns || [])].map((p, i) => (
                                <Badge key={i} variant="outline" className="text-xs border-indigo-500/50 text-indigo-300">
                                    {p}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}

                {/* Summary */}
                {analysis.technical_summary && (
                    <div className="bg-slate-700/30 rounded-lg p-3">
                        <p className="text-xs text-slate-400 uppercase tracking-wide mb-2">Technical Summary</p>
                        <p className="text-xs text-slate-300 leading-relaxed">{analysis.technical_summary}</p>
                    </div>
                )}

                <p className="text-xs text-slate-600">
                    Analysis date: {new Date(analysis.analysis_date).toLocaleString('en-IN')}
                </p>
            </CardContent>
        </Card>
    );
}