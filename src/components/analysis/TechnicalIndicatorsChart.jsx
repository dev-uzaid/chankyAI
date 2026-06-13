import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell, Legend, ComposedChart, Area
} from 'recharts';
import { Activity } from 'lucide-react';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-300 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="font-medium">
          {entry.name}: {entry.value != null ? (typeof entry.value === 'number' ? entry.value.toFixed(2) : entry.value) : 'N/A'}
        </p>
      ))}
    </div>
  );
};

export default function TechnicalIndicatorsChart({ analysis }) {
  if (!analysis) return null;

  // Moving averages bar chart
  const maData = [
    { label: 'Price', value: analysis.current_price, fill: '#6366f1' },
    { label: 'SMA 20', value: analysis.sma_20, fill: '#3b82f6' },
    { label: 'SMA 50', value: analysis.sma_50, fill: '#8b5cf6' },
    { label: 'SMA 200', value: analysis.sma_200, fill: '#ec4899' },
    { label: 'EMA 20', value: analysis.ema_20, fill: '#06b6d4' },
  ].filter(d => d.value);

  // Support & Resistance levels
  const srData = [
    ...(analysis.resistance_levels || []).map((v, i) => ({ label: `R${i + 1}`, value: v, type: 'Resistance' })),
    { label: 'Price', value: analysis.current_price, type: 'Current' },
    ...(analysis.support_levels || []).map((v, i) => ({ label: `S${i + 1}`, value: v, type: 'Support' })),
  ].filter(d => d.value).sort((a, b) => b.value - a.value);

  const fillColor = (type) =>
    type === 'Resistance' ? '#ef4444' : type === 'Support' ? '#22c55e' : '#6366f1';

  // Bollinger + Price
  const bollingerData = analysis.bollinger_upper && analysis.bollinger_lower ? [
    { label: 'Upper', value: analysis.bollinger_upper, fill: '#ef4444' },
    { label: 'Middle', value: analysis.bollinger_middle || analysis.sma_20, fill: '#eab308' },
    { label: 'Price', value: analysis.current_price, fill: '#6366f1' },
    { label: 'Lower', value: analysis.bollinger_lower, fill: '#22c55e' },
  ] : [];

  // MACD
  const macdData = analysis.macd_value != null ? [
    { label: 'MACD', value: analysis.macd_value },
    { label: 'Signal', value: analysis.macd_signal_value },
    { label: 'Histogram', value: analysis.macd_histogram },
  ].filter(d => d.value != null) : [];

  return (
    <Card className="border-0 bg-slate-800/50">
      <CardHeader className="pb-2">
        <CardTitle className="text-white text-sm flex items-center gap-2">
          <Activity className="h-4 w-4 text-blue-400" /> Technical Indicator Charts
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="ma">
          <TabsList className="bg-slate-700 w-full mb-4 flex-wrap h-auto gap-0.5">
            <TabsTrigger value="ma" className="text-xs flex-1 data-[state=active]:bg-slate-600 text-slate-300">Moving Avgs</TabsTrigger>
            <TabsTrigger value="sr" className="text-xs flex-1 data-[state=active]:bg-slate-600 text-slate-300">S &amp; R</TabsTrigger>
            {bollingerData.length > 0 && (
              <TabsTrigger value="bb" className="text-xs flex-1 data-[state=active]:bg-slate-600 text-slate-300">Bollinger</TabsTrigger>
            )}
            {macdData.length > 0 && (
              <TabsTrigger value="macd" className="text-xs flex-1 data-[state=active]:bg-slate-600 text-slate-300">MACD</TabsTrigger>
            )}
            {analysis.supertrend_series && analysis.supertrend_series.length > 0 && (
              <TabsTrigger value="supertrend" className="text-xs flex-1 data-[state=active]:bg-slate-600 text-slate-300">Supertrend</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="ma">
            {maData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={maData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={v => `₹${v}`} domain={['auto', 'auto']} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} name="Price (₹)">
                    {maData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-500 text-xs text-center py-8">No moving average data</p>
            )}
          </TabsContent>

          <TabsContent value="sr">
            {srData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={srData} layout="vertical" margin={{ top: 5, right: 20, left: 30, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={v => `₹${v}`} domain={['auto', 'auto']} />
                  <YAxis type="category" dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} width={28} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} name="Level (₹)">
                    {srData.map((entry, index) => (
                      <Cell key={index} fill={fillColor(entry.type)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-slate-500 text-xs text-center py-8">No support/resistance data</p>
            )}
          </TabsContent>

          {bollingerData.length > 0 && (
            <TabsContent value="bb">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={bollingerData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={v => `₹${v}`} domain={['auto', 'auto']} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} name="Price (₹)">
                    {bollingerData.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </TabsContent>
          )}

          {macdData.length > 0 && (
            <TabsContent value="macd">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={macdData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="4 4" />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} name="Value">
                    {macdData.map((entry, index) => (
                      <Cell key={index} fill={entry.value >= 0 ? '#22c55e' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </TabsContent>
          )}
          {analysis.supertrend_series && analysis.supertrend_series.length > 0 && (
            <TabsContent value="supertrend">
              <SupertrendChart series={analysis.supertrend_series} supertrendSignal={analysis.supertrend_signal} supertrendValue={analysis.supertrend_value} />
            </TabsContent>
          )}
        </Tabs>
      </CardContent>
    </Card>
  );
}

function SupertrendChart({ series, supertrendSignal, supertrendValue }) {
  // Build segments: each point knows its own trend color
  // We split the supertrend line into uptrend (green) and downtrend (red) values
  const data = series.map(d => ({
    date: d.date,
    close: d.close,
    supertrendUp: d.trend === 'Uptrend' ? d.supertrend : null,
    supertrendDown: d.trend === 'Downtrend' ? d.supertrend : null,
  }));

  const tickInterval = Math.max(1, Math.floor(data.length / 8));

  return (
    <div>
      <div className="flex items-center gap-4 mb-3 text-xs">
        <span className={`font-semibold px-2 py-0.5 rounded-full ${supertrendSignal === 'Uptrend' ? 'bg-emerald-900/60 text-emerald-400' : 'bg-red-900/60 text-red-400'}`}>
          {supertrendSignal || '—'} · ST: {supertrendValue != null ? `₹${supertrendValue}` : '—'}
        </span>
        <span className="flex items-center gap-1 text-slate-400"><span className="inline-block w-3 h-0.5 bg-sky-400 rounded" /> Price</span>
        <span className="flex items-center gap-1 text-slate-400"><span className="inline-block w-3 h-0.5 bg-emerald-400 rounded" /> ST Uptrend</span>
        <span className="flex items-center gap-1 text-slate-400"><span className="inline-block w-3 h-0.5 bg-red-400 rounded" /> ST Downtrend</span>
      </div>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 9, fill: '#94a3b8' }}
            interval={tickInterval}
            tickFormatter={v => v ? v.slice(5) : ''}
          />
          <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickFormatter={v => `₹${v}`} domain={['auto', 'auto']} width={55} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="bg-slate-800 border border-slate-600 rounded-lg p-2 text-xs">
                  <p className="text-slate-300 mb-1">{label}</p>
                  {payload.map((e, i) => e.value != null && (
                    <p key={i} style={{ color: e.color }} className="font-medium">{e.name}: ₹{e.value?.toFixed(2)}</p>
                  ))}
                </div>
              );
            }}
          />
          <Line type="monotone" dataKey="close" stroke="#38bdf8" dot={false} strokeWidth={1.5} name="Close" connectNulls />
          <Line type="monotone" dataKey="supertrendUp" stroke="#22c55e" dot={false} strokeWidth={2} name="ST Uptrend" connectNulls={false} strokeDasharray="0" />
          <Line type="monotone" dataKey="supertrendDown" stroke="#ef4444" dot={false} strokeWidth={2} name="ST Downtrend" connectNulls={false} strokeDasharray="0" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}