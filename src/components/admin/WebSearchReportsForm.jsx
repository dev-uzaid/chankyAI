import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Loader2, Globe, AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";

export default function WebSearchReportsForm({ stocks = [], selectedStockIds = [], onSuccess, onCancel }) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [allResults, setAllResults] = useState([]);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const selectedStocks = stocks.filter(s => selectedStockIds.includes(s.id));

  const handleSearch = async () => {
    if (selectedStocks.length === 0) return;
    setLoading(true);
    setError(null);
    setAllResults([]);
    setDone(false);

    let anySuccess = false;
    for (let i = 0; i < selectedStocks.length; i++) {
      const stock = selectedStocks[i];
      setProgress({ current: i + 1, total: selectedStocks.length, ticker: stock.ticker });
      try {
        const res = await base44.functions.invoke('searchFundHouseReports', {
          stock_id: stock.id,
          ticker: stock.ticker,
          company_name: stock.company_name,
          max_age_months: 3,
        });
        const data = res.data;
        if (data?.status === 'success') {
          if (data.processed > 0) anySuccess = true;
          setAllResults(prev => [...prev, { ticker: stock.ticker, ...data }]);
        } else {
          setAllResults(prev => [...prev, { ticker: stock.ticker, processed: 0, results: [], error: data?.error }]);
        }
      } catch (err) {
        setAllResults(prev => [...prev, { ticker: stock.ticker, processed: 0, results: [], error: err.message }]);
      }
      if (i < selectedStocks.length - 1) {
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    setLoading(false);
    setDone(true);
    setProgress(null);
    if (anySuccess) onSuccess();
  };

  return (
    <div className="p-4 border border-emerald-500/40 bg-emerald-950/20 rounded-xl space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-emerald-400" />
          <p className="text-sm font-semibold text-emerald-300">Search Web for Reports</p>
        </div>
        <button type="button" onClick={onCancel}>
          <X className="h-4 w-4 text-slate-400 hover:text-slate-200" />
        </button>
      </div>

      <p className="text-xs text-slate-400">
        Searches for brokerage research reports from the last 3 months for the stocks selected in the main panel.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {selectedStocks.length === 0 ? (
          <p className="text-xs text-yellow-400">No stocks selected. Select stocks in the main panel first.</p>
        ) : (
          selectedStocks.map(s => (
            <span key={s.id} className="bg-emerald-900/50 border border-emerald-700 text-emerald-300 text-xs px-2 py-0.5 rounded-full">
              {s.ticker}
            </span>
          ))
        )}
      </div>

      {loading && progress && (
        <div className="flex items-center gap-2 text-xs text-emerald-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Searching {progress.ticker}... ({progress.current}/{progress.total})
        </div>
      )}

      {done && allResults.length > 0 && (
        <div className="space-y-2">
          {allResults.map((stockResult, si) => (
            <div key={si}>
              <p className="text-xs font-semibold text-slate-400 mb-1">{stockResult.ticker} — {stockResult.processed || 0} report(s) saved</p>
              {stockResult.results?.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-xs p-2 rounded-lg bg-slate-800/60 border border-slate-700 mb-1">
                  {r.action === 'created'
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-green-400 flex-shrink-0" />
                    : <RefreshCw className="h-3.5 w-3.5 text-blue-400 flex-shrink-0" />}
                  <span className="text-slate-300 font-semibold">{r.fund_house}</span>
                  <span className="text-slate-400 truncate flex-1">{r.report_title}</span>
                  <Badge className={r.action === 'created'
                    ? 'bg-green-900/50 text-green-300 border-green-700 text-[10px] px-1 py-0'
                    : 'bg-blue-900/50 text-blue-300 border-blue-700 text-[10px] px-1 py-0'
                  }>{r.action}</Badge>
                </div>
              ))}
              {stockResult.error && (
                <p className="text-xs text-red-400">{stockResult.error}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-red-400 text-xs">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="flex gap-2 justify-end">
        <Button type="button" variant="ghost" size="sm" className="text-slate-400" onClick={onCancel} disabled={loading}>
          {done ? 'Close' : 'Cancel'}
        </Button>
        <Button
          size="sm"
          onClick={handleSearch}
          disabled={selectedStocks.length === 0 || loading}
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          {loading
            ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Searching...</>
            : <><Globe className="h-4 w-4 mr-1" /> Search {selectedStocks.length > 0 ? `${selectedStocks.length} Stock${selectedStocks.length > 1 ? 's' : ''}` : 'Web'}</>
          }
        </Button>
      </div>
    </div>
  );
}