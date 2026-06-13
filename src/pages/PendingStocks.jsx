import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { 
  Clock, CheckCircle2, XCircle, Plus, AlertCircle, Building2
} from "lucide-react";
import { motion } from "framer-motion";

export default function PendingStocks() {
  const queryClient = useQueryClient();
  const [selectedStock, setSelectedStock] = useState(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    ticker: '',
    company_name: '',
    exchange: 'NSE',
    sector: '',
    isin: ''
  });

  const { data: pendingStocks = [], isLoading } = useQuery({
    queryKey: ['pendingStocks'],
    queryFn: () => base44.entities.StockPending.list('-created_date'),
  });

  const addToMasterMutation = useMutation({
    mutationFn: async (data) => {
      // Create stock in master
      await base44.entities.Stock.create({
        ticker: data.ticker,
        company_name: data.company_name,
        exchange: data.exchange,
        sector: data.sector,
        isin: data.isin,
        is_active: true
      });
      // Update pending status
      await base44.entities.StockPending.update(selectedStock.id, { status: 'added_to_master' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pendingStocks'] });
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      toast.success('Stock added to master');
      setIsAddDialogOpen(false);
      setSelectedStock(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id) => {
      await base44.entities.StockPending.update(id, { status: 'rejected' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pendingStocks'] });
      toast.success('Stock rejected');
    },
  });

  const handleAddToMaster = (stock) => {
    setSelectedStock(stock);
    setFormData({
      ticker: stock.ticker,
      company_name: stock.company_name || '',
      exchange: 'NSE',
      sector: '',
      isin: ''
    });
    setIsAddDialogOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    addToMasterMutation.mutate(formData);
  };

  const statusColors = {
    pending: 'bg-amber-100 text-amber-800 border-amber-200',
    added_to_master: 'bg-green-100 text-green-800 border-green-200',
    rejected: 'bg-red-100 text-red-800 border-red-200'
  };

  const pendingCount = pendingStocks.filter(s => s.status === 'pending').length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Clock className="h-8 w-8 text-amber-600" />
            Pending Stocks
          </h1>
          <p className="text-slate-500 mt-1">
            {pendingCount} stocks awaiting addition to master data
          </p>
        </div>

        {/* Info Card */}
        <Card className="border-0 shadow-lg mb-6 bg-gradient-to-r from-amber-50 to-orange-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <p className="font-medium text-amber-900">Stocks Added Without Master Data</p>
                <p className="text-sm text-amber-700 mt-1">
                  These stocks were added to portfolios but don't exist in the master database. 
                  Add them to master to enable analysis.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="border-0 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Ticker</TableHead>
                  <TableHead>Company Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added By</TableHead>
                  <TableHead>Date Added</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array(3).fill(0).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell><div className="h-4 w-20 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-40 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-20 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-32 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-24 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-32 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-20 bg-slate-200 rounded ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : pendingStocks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12">
                      <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-400" />
                      <p className="text-slate-500">No pending stocks</p>
                      <p className="text-sm text-slate-400 mt-1">All stocks are synced with master data</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  pendingStocks.map((stock, index) => (
                    <motion.tr
                      key={stock.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.02 }}
                      className="border-b hover:bg-slate-50"
                    >
                      <TableCell className="font-bold text-amber-700">{stock.ticker}</TableCell>
                      <TableCell className="font-medium">{stock.company_name || '-'}</TableCell>
                      <TableCell>
                        <Badge className={statusColors[stock.status]}>
                          {stock.status === 'pending' && <Clock className="h-3 w-3 mr-1" />}
                          {stock.status === 'added_to_master' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                          {stock.status === 'rejected' && <XCircle className="h-3 w-3 mr-1" />}
                          {stock.status?.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-600">{stock.added_by || stock.created_by}</TableCell>
                      <TableCell className="text-slate-500">
                        {stock.created_date ? new Date(stock.created_date).toLocaleDateString('en-IN') : '-'}
                      </TableCell>
                      <TableCell className="text-slate-500 max-w-xs truncate">{stock.notes || '-'}</TableCell>
                      <TableCell className="text-right">
                        {stock.status === 'pending' && (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleAddToMaster(stock)}
                              className="bg-emerald-600 hover:bg-emerald-700 gap-1"
                            >
                              <Plus className="h-4 w-4" /> Add to Master
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => rejectMutation.mutate(stock.id)}
                              className="text-red-600 hover:bg-red-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </motion.tr>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {/* Add to Master Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Add Stock to Master</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700">Ticker</label>
                  <Input
                    value={formData.ticker}
                    onChange={(e) => setFormData({ ...formData, ticker: e.target.value.toUpperCase() })}
                    disabled
                    className="mt-1 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Exchange</label>
                  <select
                    value={formData.exchange}
                    onChange={(e) => setFormData({ ...formData, exchange: e.target.value })}
                    className="mt-1 w-full h-10 rounded-md border border-slate-200 px-3"
                  >
                    <option value="NSE">NSE</option>
                    <option value="BSE">BSE</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Company Name *</label>
                <Input
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  placeholder="Full company name"
                  required
                  className="mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-700">Sector</label>
                  <Input
                    value={formData.sector}
                    onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                    placeholder="e.g., IT, Banking"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">ISIN</label>
                  <Input
                    value={formData.isin}
                    onChange={(e) => setFormData({ ...formData, isin: e.target.value })}
                    placeholder="ISIN code"
                    className="mt-1"
                  />
                </div>
              </div>
              <Button 
                type="submit" 
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                disabled={addToMasterMutation.isPending}
              >
                {addToMasterMutation.isPending ? 'Adding...' : 'Add to Master'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}