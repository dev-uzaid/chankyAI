import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { TrendingUp } from 'lucide-react';

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    notation: 'compact',
  }).format(value);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3">
        <p className="text-xs text-slate-500 mb-1">{label}</p>
        <p className="text-sm font-bold text-purple-700">
          {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(payload[0].value)}
        </p>
      </div>
    );
  }
  return null;
};

export default function PortfolioValueChart({ chartData, isLoading }) {
  if (isLoading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="w-6 h-6 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!chartData || chartData.length === 0) {
    return (
      <div className="h-64 flex flex-col items-center justify-center text-slate-400">
        <TrendingUp className="h-10 w-10 mb-2 text-slate-300" />
        <p className="text-sm">No historical data available</p>
        <p className="text-xs mt-1">Ensure historical data has been fetched for your stocks</p>
      </div>
    );
  }

  // Sample data to max ~120 points for chart performance
  const step = Math.max(1, Math.floor(chartData.length / 120));
  const sampledData = chartData.filter((_, i) => i % step === 0 || i === chartData.length - 1);

  const formattedData = sampledData.map(d => ({
    ...d,
    label: format(parseISO(d.date), 'dd MMM yy'),
  }));

  const firstValue = formattedData[0]?.totalValue || 0;
  const lastValue = formattedData[formattedData.length - 1]?.totalValue || 0;
  const gain = lastValue - firstValue;
  const gainPct = firstValue > 0 ? ((gain / firstValue) * 100).toFixed(2) : 0;
  const isPositive = gain >= 0;

  return (
    <div>
      <div className="flex items-center gap-4 mb-4">
        <div>
          <p className="text-xs text-slate-500">1 Year Change</p>
          <p className={`text-lg font-bold ${isPositive ? 'text-emerald-600' : 'text-red-600'}`}>
            {isPositive ? '+' : ''}{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(gain)}
            <span className="text-sm font-normal ml-1">({isPositive ? '+' : ''}{gainPct}%)</span>
          </p>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={formattedData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tickFormatter={formatCurrency}
            tick={{ fontSize: 11, fill: '#94a3b8' }}
            tickLine={false}
            axisLine={false}
            width={70}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="totalValue"
            stroke="#7c3aed"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: '#7c3aed' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}