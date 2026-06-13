import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  FileText, Upload, ExternalLink, ChevronDown, ChevronUp, 
  Plus, X, Loader2, AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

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

function UploadForm({ stockId, ticker, onSuccess, onCancel }) {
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !form.fund_house) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('stock_id', stockId);
      fd.append('ticker', ticker);
      fd.append('fund_house', form.fund_house);
      fd.append('report_title', form.report_title);
      fd.append('report_date', form.report_date);
      fd.append('report_type', form.report_type);

      const res = await base44.functions.invoke('uploadFundHouseReport', fd);
      if (res.data?.status === 'success') {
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
    <form onSubmit={handleSubmit} className="p-4 border border-indigo-200 bg-indigo-50 rounded-xl space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-indigo-800">Upload Fund House Report</p>
        <button type="button" onClick={onCancel}><X className="h-4 w-4 text-slate-400 hover:text-slate-600" /></button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <Input
          placeholder="Fund House (e.g. Motilal Oswal)"
          value={form.fund_house}
          onChange={e => setForm({ ...form, fund_house: e.target.value })}
          required
          className="bg-white"
        />
        <Input
          placeholder="Report Title (optional)"
          value={form.report_title}
          onChange={e => setForm({ ...form, report_title: e.target.value })}
          className="bg-white"
        />
        <Input
          type="date"
          value={form.report_date}
          onChange={e => setForm({ ...form, report_date: e.target.value })}
          className="bg-white"
        />
        <Select value={form.report_type} onValueChange={v => setForm({ ...form, report_type: v })}>
          <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['Initiation', 'Update', 'Result Review', 'Sector Report', 'Annual Report', 'Other'].map(t => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div
        className="border-2 border-dashed border-indigo-300 rounded-lg p-4 text-center cursor-pointer hover:border-indigo-500 transition-colors bg-white"
        onClick={() => fileRef.current?.click()}
      >
        <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={e => setFile(e.target.files[0])} />
        {file ? (
          <p className="text-sm text-indigo-700 font-medium">{file.name}</p>
        ) : (
          <div className="flex flex-col items-center gap-1 text-slate-400">
            <Upload className="h-6 w-6" />
            <p className="text-xs">Click to select PDF</p>
          </div>
        )}
      </div>
      {error && (
        <div className="flex items-center gap-2 text-red-600 text-xs">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button type="submit" size="sm" disabled={!file || !form.fund_house || uploading}>
          {uploading ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Uploading & Summarizing...</> : 'Upload Report'}
        </Button>
      </div>
    </form>
  );
}

function ReportCard({ report, onDelete }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      <div className="flex items-start gap-3 p-4">
        <div className="p-2 bg-blue-50 rounded-lg flex-shrink-0">
          <FileText className="h-5 w-5 text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-sm font-semibold text-slate-900">{report.fund_house}</p>
              <p className="text-xs text-slate-500">{report.report_title || report.report_type} · {report.report_date}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {report.recommendation && (
                <Badge className={cn("border text-xs", recColors[report.recommendation] || 'bg-slate-100 text-slate-700')}>
                  {report.recommendation}
                </Badge>
              )}
              {report.target_price && (
                <span className="text-xs font-semibold text-indigo-700">
                  TP: ₹{Number(report.target_price).toLocaleString('en-IN')}
                </span>
              )}
              {report.pdf_url && (
                <a href={report.pdf_url} target="_blank" rel="noopener noreferrer">
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-indigo-600">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </a>
              )}
            </div>
          </div>

          {report.summary && (
            <div className="mt-2">
              <p className={cn("text-xs text-slate-600 leading-relaxed", !expanded && "line-clamp-2")}>
                {report.summary}
              </p>
              {(report.summary?.length > 150 || report.key_points?.length > 0) && (
                <button
                  className="text-xs text-indigo-600 hover:underline mt-1 flex items-center gap-1"
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? <><ChevronUp className="h-3 w-3" />Less</> : <><ChevronDown className="h-3 w-3" />More</>}
                </button>
              )}
            </div>
          )}

          {expanded && report.key_points?.length > 0 && (
            <ul className="mt-2 space-y-1">
              {report.key_points.map((pt, i) => (
                <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                  <span className="text-indigo-400 mt-0.5">•</span> {pt}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FundHouseReports({ stockId, ticker, isAdmin }) {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['fundHouseReports', stockId],
    queryFn: () => base44.entities.FundHouseReport.filter({ stock_id: stockId }, '-report_date', 50),
    enabled: !!stockId,
  });

  const handleSuccess = () => {
    setShowForm(false);
    queryClient.invalidateQueries({ queryKey: ['fundHouseReports', stockId] });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          <FileText className="h-4 w-4 text-indigo-600" />
          Fund House Reports
          {reports.length > 0 && (
            <Badge variant="outline" className="text-xs">{reports.length}</Badge>
          )}
        </h3>
        {isAdmin && !showForm && (
          <Button variant="outline" size="sm" className="gap-1" onClick={() => setShowForm(true)}>
            <Plus className="h-3 w-3" /> Upload Report
          </Button>
        )}
      </div>

      {showForm && (
        <UploadForm
          stockId={stockId}
          ticker={ticker}
          onSuccess={handleSuccess}
          onCancel={() => setShowForm(false)}
        />
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-slate-400 text-sm py-4">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="text-center py-6 text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
          <p className="text-xs">No fund house reports uploaded yet.</p>
          {isAdmin && (
            <Button variant="ghost" size="sm" className="mt-2 text-indigo-600" onClick={() => setShowForm(true)}>
              <Plus className="h-3 w-3 mr-1" /> Upload first report
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map(report => (
            <ReportCard key={report.id} report={report} />
          ))}
        </div>
      )}
    </div>
  );
}