import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  FileText, Upload, ExternalLink, Plus, X, Loader2,
  AlertCircle, Search, Trash2, ChevronDown, ChevronUp, Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import WebSearchReportsForm from './WebSearchReportsForm';

const recColors = {
  'Buy': 'bg-green-100 text-green-800 border-green-200',
  'Strong Buy': 'bg-green-100 text-green-800 border-green-200',
  'Outperform': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Hold': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Neutral': 'bg-slate-100 text-slate-700 border-slate-200',
  'Underperform': 'bg-orange-100 text-orange-800 border-orange-200',
  'Sell': 'bg-red-100 text-red-800 border-red-200',
  'Strong Sell': 'bg-red-100 text-red-800 border-red-200',
};

function UploadForm({ stocks, onSuccess, onCancel }) {
  const [selectedStockId, setSelectedStockId] = useState('');
  const [stockSearch, setStockSearch] = useState('');
  const [form, setForm] = useState({
    fund_house: '',
    report_title: '',
    report_date: new Date().toISOString().slice(0, 10),
    report_type: 'Update',
  });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef();

  const filteredStocks = stocks.filter(s =>
    s.ticker.toLowerCase().includes(stockSearch.toLowerCase()) ||
    s.company_name.toLowerCase().includes(stockSearch.toLowerCase())
  ).slice(0, 20);

  const selectedStock = stocks.find(s => s.id === selectedStockId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !form.fund_house || !selectedStockId) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('stock_id', selectedStockId);
      fd.append('ticker', selectedStock.ticker);
      fd.append('fund_house', form.fund_house);
      fd.append('report_title', form.report_title);
      fd.append('report_date', form.report_date);
      fd.append('report_type', form.report_type);

      const res = await base44.functions.invoke('uploadFundHouseReport', fd);
      if (res.data?.status === 'success') {
        toast.success(`Report uploaded for ${selectedStock.ticker}`);
        onSuccess();
      } else {
        setError(res.data?.error || 'Upload failed');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 border border-indigo-500/40 bg-indigo-950/30 rounded-xl space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-indigo-300">Upload Fund House Report</p>
        <button type="button" onClick={onCancel}><X className="h-4 w-4 text-slate-400 hover:text-slate-200" /></button>
      </div>

      {/* Stock selector */}
      <div className="space-y-1">
        <Input
          placeholder="Search stock by ticker or name..."
          value={stockSearch}
          onChange={e => { setStockSearch(e.target.value); setSelectedStockId(''); }}
          className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 text-xs"
        />
        {stockSearch && !selectedStockId && (
          <div className="bg-slate-800 border border-slate-600 rounded-lg overflow-hidden max-h-40 overflow-y-auto">
            {filteredStocks.length === 0 ? (
              <p className="text-xs text-slate-400 p-2">No stocks found</p>
            ) : filteredStocks.map(s => (
              <button
                key={s.id}
                type="button"
                className="w-full text-left px-3 py-2 text-xs text-white hover:bg-slate-700 flex items-center gap-2"
                onClick={() => { setSelectedStockId(s.id); setStockSearch(s.ticker + ' — ' + s.company_name); }}
              >
                <span className="font-bold text-indigo-300">{s.ticker}</span>
                <span className="text-slate-400">{s.company_name}</span>
              </button>
            ))}
          </div>
        )}
        {selectedStock && (
          <p className="text-xs text-green-400">Selected: <b>{selectedStock.ticker}</b> — {selectedStock.company_name}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Input
          placeholder="Fund House (e.g. Motilal Oswal)"
          value={form.fund_house}
          onChange={e => setForm({ ...form, fund_house: e.target.value })}
          required
          className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 text-xs"
        />
        <Input
          placeholder="Report Title (optional)"
          value={form.report_title}
          onChange={e => setForm({ ...form, report_title: e.target.value })}
          className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 text-xs"
        />
        <Input
          type="date"
          value={form.report_date}
          onChange={e => setForm({ ...form, report_date: e.target.value })}
          className="bg-slate-700/50 border-slate-600 text-white text-xs"
        />
        <Select value={form.report_type} onValueChange={v => setForm({ ...form, report_type: v })}>
          <SelectTrigger className="bg-slate-700/50 border-slate-600 text-white h-9 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['Initiation', 'Update', 'Result Review', 'Sector Report', 'Annual Report', 'Other'].map(t => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div
        className="border-2 border-dashed border-indigo-500/40 rounded-lg p-4 text-center cursor-pointer hover:border-indigo-400 transition-colors bg-slate-800/50"
        onClick={() => fileRef.current?.click()}
      >
        <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={e => setFile(e.target.files[0])} />
        {file ? (
          <p className="text-sm text-indigo-300 font-medium">{file.name}</p>
        ) : (
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <Upload className="h-6 w-6" />
            <p className="text-xs">Click to select PDF</p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-red-400 text-xs">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="ghost" size="sm" className="text-slate-400" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={!file || !form.fund_house || !selectedStockId || uploading}
          className="bg-indigo-600 hover:bg-indigo-700">
          {uploading ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Uploading & Summarizing...</> : 'Upload Report'}
        </Button>
      </div>
    </form>
  );
}

function ReportRow({ report, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete report from ${report.fund_house} for ${report.ticker}?`)) return;
    setDeleting(true);
    await base44.entities.FundHouseReport.delete(report.id);
    onDelete(report.id);
    setDeleting(false);
  };

  const isRecent = report.report_date && (() => {
    const d = new Date(report.report_date);
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
    return d >= oneMonthAgo;
  })();

  return (
    <div className="border border-slate-700 rounded-lg bg-slate-800/50 overflow-hidden">
      <div className="flex items-start gap-3 p-3">
        <div className="p-1.5 bg-indigo-900/50 rounded flex-shrink-0">
          <FileText className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-indigo-300">{report.ticker}</p>
                <p className="text-xs font-semibold text-white">{report.fund_house}</p>
                {isRecent && (
                  <Badge className="bg-green-900/50 text-green-300 border-green-700 text-[10px] px-1 py-0">Recent</Badge>
                )}
              </div>
              <p className="text-xs text-slate-400">{report.report_title || report.report_type} · {report.report_date}</p>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {report.recommendation && (
                <Badge className={cn("border text-xs", recColors[report.recommendation] || 'bg-slate-100 text-slate-700')}>
                  {report.recommendation}
                </Badge>
              )}
              {report.target_price && (
                <span className="text-xs font-semibold text-indigo-300">
                  TP: ₹{Number(report.target_price).toLocaleString('en-IN')}
                </span>
              )}
              {report.pdf_url && (
                <a href={report.pdf_url} target="_blank" rel="noopener noreferrer">
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-indigo-300">
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                </a>
              )}
              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-500 hover:text-red-400"
                onClick={handleDelete} disabled={deleting}>
                {deleting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              </Button>
            </div>
          </div>
          {report.summary && (
            <div className="mt-1">
              <p className={cn("text-xs text-slate-400 leading-relaxed", !expanded && "line-clamp-1")}>
                {report.summary}
              </p>
              <button className="text-[10px] text-indigo-400 hover:underline flex items-center gap-0.5 mt-0.5"
                onClick={() => setExpanded(!expanded)}>
                {expanded ? <><ChevronUp className="h-3 w-3" />Less</> : <><ChevronDown className="h-3 w-3" />More</>}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminFundHouseReportsCard({ stocks = [], selectedStockIds = [] }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [showWebSearch, setShowWebSearch] = useState(false);
  const [tickerSearch, setTickerSearch] = useState('');

  const { data: allReports = [], isLoading } = useQuery({
    queryKey: ['allFundHouseReports'],
    queryFn: () => base44.entities.FundHouseReport.list('-report_date', 200),
  });

  const handleDelete = (id) => {
    queryClient.setQueryData(['allFundHouseReports'], prev => prev.filter(r => r.id !== id));
  };

  const handleUploadSuccess = () => {
    setShowForm(false);
    queryClient.invalidateQueries({ queryKey: ['allFundHouseReports'] });
  };

  const filtered = tickerSearch
    ? allReports.filter(r =>
        r.ticker?.toLowerCase().includes(tickerSearch.toLowerCase()) ||
        r.fund_house?.toLowerCase().includes(tickerSearch.toLowerCase())
      )
    : allReports;

  const oneMonthAgo = new Date();
  oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
  const recentCount = allReports.filter(r => r.report_date && new Date(r.report_date) >= oneMonthAgo).length;

  return (
    <Card className="border-0 shadow-xl bg-slate-800/50 backdrop-blur">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-white text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-400" />
            Fund House Reports
            <Badge className="bg-slate-700 text-slate-300 text-xs">{allReports.length}</Badge>
            {recentCount > 0 && (
              <Badge className="bg-green-900/50 text-green-300 border-green-700 text-xs">{recentCount} recent</Badge>
            )}
          </CardTitle>
          {!showForm && !showWebSearch && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline"
                className="border-emerald-600 text-emerald-400 hover:bg-emerald-900/30 h-8 text-xs gap-1"
                onClick={() => setShowWebSearch(true)}>
                <Globe className="h-3 w-3" /> Search Web
              </Button>
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 h-8 text-xs gap-1"
                onClick={() => setShowForm(true)}>
                <Plus className="h-3 w-3" /> Upload Report
              </Button>
            </div>
          )}
        </div>
        <p className="text-xs text-slate-400 mt-1">Reports within the last month are used to enhance fundamental analysis</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {showWebSearch && (
          <WebSearchReportsForm
            stocks={stocks}
            selectedStockIds={selectedStockIds}
            onSuccess={handleUploadSuccess}
            onCancel={() => setShowWebSearch(false)}
          />
        )}
        {showForm && (
          <UploadForm
            stocks={stocks}
            onSuccess={handleUploadSuccess}
            onCancel={() => setShowForm(false)}
          />
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Search by ticker or fund house..."
            value={tickerSearch}
            onChange={e => setTickerSearch(e.target.value)}
            className="pl-9 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-400 text-xs h-8"
          />
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 text-slate-400 text-sm py-6 justify-center">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading reports...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <FileText className="h-8 w-8 mx-auto mb-2 text-slate-600" />
            <p className="text-xs">{tickerSearch ? 'No reports match your search' : 'No reports uploaded yet'}</p>
          </div>
        ) : (
          <ScrollArea className="h-[300px] pr-1">
            <div className="space-y-2">
              {filtered.map(report => (
                <ReportRow key={report.id} report={report} onDelete={handleDelete} />
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}