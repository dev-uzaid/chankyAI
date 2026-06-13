import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download, RefreshCw } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const BATCH_SIZE = 50;

export default function BulkUpdateBseTickers() {
  const [file, setFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const validTypes = ['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];
      if (validTypes.includes(selectedFile.type) || selectedFile.name.endsWith('.csv') || selectedFile.name.endsWith('.xlsx')) {
        setFile(selectedFile);
        setResults(null);
      } else {
        toast.error('Please upload a CSV or Excel (.xlsx) file');
      }
    }
  };

  const parseCSV = (text) => {
    const lines = text.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const data = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      if (values.some(v => v)) {
        const row = {};
        headers.forEach((header, index) => { row[header] = values[index] || ''; });
        data.push(row);
      }
    }
    return data;
  };

  const handleUpload = async () => {
    if (!file) return;
    setProcessing(true);
    setProgress(0);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      const records = parseCSV(text);

      if (records.length === 0) {
        toast.error('No valid records found in file');
        setProcessing(false);
        return;
      }

      let totalSuccess = 0;
      let totalFailed = 0;
      const allResults = [];

      // Process in batches
      for (let i = 0; i < records.length; i += BATCH_SIZE) {
        const batch = records.slice(i, i + BATCH_SIZE);
        try {
          const response = await base44.functions.invoke('bulkUpdateBseTickers', { records: batch });
          const data = response.data;
          totalSuccess += data.success || 0;
          totalFailed += data.failed || 0;
          if (data.results) allResults.push(...data.results);
        } catch (err) {
          totalFailed += batch.length;
          toast.error(`Batch error: ${err.message}`);
        }
        setProgress(Math.round(((i + batch.length) / records.length) * 100));
      }

      setResults({ successCount: totalSuccess, failedCount: totalFailed, details: allResults, total: records.length });
      setProcessing(false);

      if (totalSuccess > 0) toast.success(`Successfully updated ${totalSuccess} stocks with BSE tickers`);
      if (totalFailed > 0) toast.error(`${totalFailed} stocks failed to update`);
    };

    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const template = 'id,bse_ticker\nabc123,500325\ndef456,532540';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bse_ticker_update_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const failedResults = results?.details?.filter(r => r.status === 'failed') || [];
  const successResults = results?.details?.filter(r => r.status === 'success') || [];

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="h-5 w-5 text-blue-600" />
          Update Stocks with BSE Tickers
        </CardTitle>
        <CardDescription>
          Upload a CSV to update existing stocks with their BSE scrip codes. Match is done by ISIN → NSE ticker → Company Name.
          <br />
          Required columns: <strong>id</strong> (Stock entity ID) and <strong>bse_ticker</strong> (BSE scrip code)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
          <Download className="h-4 w-4" />
          Download Template
        </Button>

        <div className="border-2 border-dashed border-slate-200 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileChange}
            className="hidden"
            id="bse-ticker-upload"
          />
          <label htmlFor="bse-ticker-upload" className="cursor-pointer">
            <FileSpreadsheet className="h-10 w-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm text-slate-600">
              {file ? file.name : 'Click to upload CSV file'}
            </p>
            <p className="text-xs text-slate-400 mt-1">CSV files only</p>
          </label>
        </div>

        {file && !processing && (
          <Button onClick={handleUpload} className="w-full bg-blue-600 hover:bg-blue-700 gap-2">
            <Upload className="h-4 w-4" />
            Update BSE Tickers
          </Button>
        )}

        {processing && (
          <div className="space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-slate-500 text-center">{progress}% complete</p>
          </div>
        )}

        {results && (
          <div className="space-y-3 p-4 bg-slate-50 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium">{results.successCount} of {results.total} stocks updated successfully</span>
            </div>
            {results.failedCount > 0 && (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="text-sm text-red-600">{results.failedCount} failed</span>
                  <div className="mt-2 max-h-40 overflow-auto text-xs text-slate-500 space-y-1">
                    {failedResults.slice(0, 10).map((r, i) => (
                      <p key={i} className="text-red-500">
                        {r.bse_ticker || JSON.stringify(r.record)}: {r.reason}
                      </p>
                    ))}
                    {failedResults.length > 10 && (
                      <p className="text-slate-400">...and {failedResults.length - 10} more</p>
                    )}
                  </div>
                </div>
              </div>
            )}
            {successResults.length > 0 && (
              <div className="mt-2 max-h-40 overflow-auto text-xs text-slate-600 space-y-1 border-t pt-2">
                <p className="font-medium text-slate-700 mb-1">Updated stocks:</p>
                {successResults.slice(0, 10).map((r, i) => (
                  <p key={i} className="text-green-700">
                    {r.company} : {r.old_ticker} → {r.bse_ticker} (BSE)
                  </p>
                ))}
                {successResults.length > 10 && (
                  <p className="text-slate-400">...and {successResults.length - 10} more</p>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}