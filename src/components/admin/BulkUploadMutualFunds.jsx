import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export default function BulkUploadMutualFunds() {
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
        setFile(selectedFile);
        setResults(null);
      } else {
        toast.error('Please upload a CSV file');
      }
    }
  };

  const parseCSV = (text) => {
    const lines = text.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const data = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim());
      if (values.length === headers.length) {
        const row = {};
        headers.forEach((header, index) => {
          row[header] = values[index];
        });
        data.push(row);
      }
    }
    return data;
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setProgress(0);
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      const data = parseCSV(text);
      
      let successCount = 0;
      let errorCount = 0;
      const errors = [];
      const batchSize = 10;

      for (let i = 0; i < data.length; i += batchSize) {
        const batch = data.slice(i, i + batchSize);
        
        for (const row of batch) {
          const fundData = {
            scheme_code: row.scheme_code || row.code,
            fund_name: row.fund_name || row.name || row.scheme_name,
            amc: row.amc || row.asset_management_company,
            category: row.category || 'Other',
            sub_category: row.sub_category,
            fund_type: row.fund_type || 'Open Ended',
            nav: row.nav ? parseFloat(row.nav) : null,
            aum_crores: row.aum_crores || row.aum ? parseFloat(row.aum_crores || row.aum) : null,
            expense_ratio: row.expense_ratio ? parseFloat(row.expense_ratio) : null,
            is_active: true,
          };

          if (!fundData.scheme_code || !fundData.fund_name || !fundData.amc) {
            errorCount++;
            errors.push(`Row ${i + 1}: Missing required fields`);
            continue;
          }

          try {
            await base44.entities.MutualFund.create(fundData);
            successCount++;
          } catch (error) {
            errorCount++;
            errors.push(`${fundData.scheme_code}: ${error.message}`);
          }
        }

        setProgress(Math.round(((i + batch.length) / data.length) * 100));
      }

      setResults({ successCount, errorCount, errors, total: data.length });
      setUploading(false);
      queryClient.invalidateQueries({ queryKey: ['mutualFunds'] });
      
      if (successCount > 0) {
        toast.success(`Successfully uploaded ${successCount} mutual funds`);
      }
      if (errorCount > 0) {
        toast.error(`${errorCount} funds failed to upload`);
      }
    };

    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const template = 'scheme_code,fund_name,amc,category,sub_category,fund_type,nav,aum_crores,expense_ratio\n119551,SBI Bluechip Fund - Direct Plan - Growth,SBI Mutual Fund,Equity,Large Cap,Open Ended,75.50,35000,0.95';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mutual_funds_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-blue-600" />
          Bulk Upload Mutual Funds
        </CardTitle>
        <CardDescription>
          Upload a CSV file with mutual fund data. Required: scheme_code, fund_name, amc, category
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={downloadTemplate}
          className="gap-2"
        >
          <Download className="h-4 w-4" />
          Download Template
        </Button>

        <div className="border-2 border-dashed border-slate-200 rounded-lg p-8 text-center hover:border-blue-400 transition-colors">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
            id="mf-upload"
          />
          <label htmlFor="mf-upload" className="cursor-pointer">
            <Upload className="h-10 w-10 text-slate-400 mx-auto mb-3" />
            <p className="text-sm text-slate-600">
              {file ? file.name : 'Click to upload CSV file'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              CSV files only
            </p>
          </label>
        </div>

        {file && (
          <Button 
            onClick={handleUpload} 
            disabled={uploading}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            {uploading ? 'Uploading...' : 'Upload Mutual Funds'}
          </Button>
        )}

        {uploading && (
          <div className="space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-slate-500 text-center">{progress}% complete</p>
          </div>
        )}

        {results && (
          <div className="space-y-3 p-4 bg-slate-50 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span className="text-sm">{results.successCount} funds uploaded successfully</span>
            </div>
            {results.errorCount > 0 && (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="text-sm text-red-600">{results.errorCount} errors</span>
                  <div className="mt-2 max-h-32 overflow-auto text-xs text-slate-500">
                    {results.errors.slice(0, 5).map((err, i) => (
                      <p key={i}>{err}</p>
                    ))}
                    {results.errors.length > 5 && (
                      <p className="text-slate-400">...and {results.errors.length - 5} more</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}