import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload } from "lucide-react";
import BulkUploadStocks from '@/components/admin/BulkUploadStocks';
import BulkUploadMutualFunds from '@/components/admin/BulkUploadMutualFunds';
import NseCsvUpload from '@/components/admin/NseCsvUpload';
import BulkUpdateBseTickers from '@/components/admin/BulkUpdateBseTickers';

export default function AdminUpload() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Upload className="h-8 w-8 text-purple-600" />
            Bulk Upload
          </h1>
          <p className="text-slate-500 mt-1">
            Import stocks and mutual funds from CSV files
          </p>
        </div>

        <div className="space-y-6">
          <NseCsvUpload />
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BulkUploadStocks />
            <BulkUploadMutualFunds />
          </div>

          <BulkUpdateBseTickers />
        </div>
      </div>
    </div>
  );
}