import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PlusCircle, TrendingUp, PiggyBank, Upload, ArrowLeft } from "lucide-react";
import AddStockForm from '@/components/portfolio/AddStockForm';
import AddMutualFundForm from '@/components/portfolio/AddMutualFundForm';
import BulkUploadStocksDialog from '@/components/portfolio/BulkUploadStocksDialog';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function AddInvestment() {
  const [activeTab, setActiveTab] = useState('stock');
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);

  const { data: savedOwners = [] } = useQuery({
    queryKey: ['portfolioOwners'],
    queryFn: () => base44.entities.PortfolioOwner.list(),
  });

  const owners = useMemo(() => [...savedOwners].sort((a, b) => a.owner_name.localeCompare(b.owner_name)), [savedOwners]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link to={createPageUrl('Portfolio')}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <PlusCircle className="h-8 w-8 text-indigo-600" />
              Add Investment
            </h1>
            <p className="text-slate-500 mt-1">Add stocks or mutual funds to your portfolio</p>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-slate-100 mb-6 w-full">
            <TabsTrigger value="stock" className="flex-1 gap-2">
              <TrendingUp className="h-4 w-4" /> Add Stock
            </TabsTrigger>
            <TabsTrigger value="mutual_fund" className="flex-1 gap-2">
              <PiggyBank className="h-4 w-4" /> Add Mutual Fund
            </TabsTrigger>
            <TabsTrigger value="bulk" className="flex-1 gap-2">
              <Upload className="h-4 w-4" /> Bulk Upload
            </TabsTrigger>
          </TabsList>

          <TabsContent value="stock">
            <AddStockForm
              owners={owners}
              onSuccess={() => {}}
            />
          </TabsContent>

          <TabsContent value="mutual_fund">
            <AddMutualFundForm
              owners={owners}
              onSuccess={() => {}}
            />
          </TabsContent>

          <TabsContent value="bulk">
            <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl border border-slate-200 shadow-lg gap-4">
              <Upload className="h-12 w-12 text-slate-300" />
              <p className="text-slate-600 text-center">
                Upload multiple stocks at once using a CSV file.
              </p>
              <Button
                onClick={() => setBulkUploadOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 gap-2"
              >
                <Upload className="h-4 w-4" /> Open Bulk Upload
              </Button>
            </div>
          </TabsContent>
        </Tabs>

        <BulkUploadStocksDialog
          isOpen={bulkUploadOpen}
          onOpenChange={setBulkUploadOpen}
          onSuccess={() => setBulkUploadOpen(false)}
          owners={owners}
        />
      </div>
    </div>
  );
}