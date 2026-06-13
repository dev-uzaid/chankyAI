import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { 
  TrendingUp, Search, Plus, Edit2, Trash2, 
  Building2, ArrowUpDown, Filter, RefreshCcw
} from "lucide-react";
import { motion } from "framer-motion";

export default function StockMaster() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState('ticker');
  const [sortOrder, setSortOrder] = useState('asc');
  const [filterExchange, setFilterExchange] = useState('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingStock, setEditingStock] = useState(null);
  const [formData, setFormData] = useState({
    ticker: '',
    company_name: '',
    exchange: 'NSE',
    sector: '',
    isin: ''
  });

  const { data: stocks = [], isLoading } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Stock.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      toast.success('Stock added successfully');
      setIsAddDialogOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Stock.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      toast.success('Stock updated successfully');
      setEditingStock(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Stock.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      toast.success('Stock deleted');
    },
  });

  const updateStocksMutation = useMutation({
    mutationFn: () => base44.functions.invoke('zerodha_data'),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      const data = response.data;
      if (data.status === 'success') {
        toast.success(`Updated ${data.updated_stocks} stocks successfully!`);
      } else {
        toast.error(data.error || 'Update failed');
      }
    },
    onError: (error) => {
      toast.error(`Failed to update stocks: ${error.message}`);
    },
  });

  const resetForm = () => {
    setFormData({
      ticker: '',
      company_name: '',
      exchange: 'NSE',
      sector: '',
      isin: ''
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingStock) {
      updateMutation.mutate({ id: editingStock.id, data: formData });
    } else {
      createMutation.mutate({ ...formData, is_active: true });
    }
  };

  const handleEdit = (stock) => {
    setEditingStock(stock);
    setFormData({
      ticker: stock.ticker,
      company_name: stock.company_name,
      exchange: stock.exchange,
      sector: stock.sector || '',
      isin: stock.isin || ''
    });
    setIsAddDialogOpen(true);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const filteredStocks = stocks
    .filter(stock => {
      const matchesSearch = 
        stock.ticker?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        stock.company_name?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesExchange = filterExchange === 'all' || stock.exchange === filterExchange;
      return matchesSearch && matchesExchange;
    })
    .sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      return sortOrder === 'asc' 
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <TrendingUp className="h-8 w-8 text-emerald-600" />
              Stock Master
            </h1>
            <p className="text-slate-500 mt-1">{stocks.length} stocks in database</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => updateStocksMutation.mutate()}
              disabled={updateStocksMutation.isPending}
              className="gap-2"
            >
              {updateStocksMutation.isPending ? (
                <><RefreshCcw className="h-4 w-4 animate-spin" /> Updating...</>
              ) : (
                <><RefreshCcw className="h-4 w-4" /> Update from Zerodha</>
              )}
            </Button>
            <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
            setIsAddDialogOpen(open);
            if (!open) {
              setEditingStock(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700 gap-2">
                <Plus className="h-4 w-4" /> Add Stock
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{editingStock ? 'Edit Stock' : 'Add New Stock'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700">Ticker *</label>
                    <Input
                      value={formData.ticker}
                      onChange={(e) => setFormData({ ...formData, ticker: e.target.value.toUpperCase() })}
                      placeholder="e.g., RELIANCE"
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700">Exchange *</label>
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
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {editingStock ? 'Update Stock' : 'Add Stock'}
                </Button>
              </form>
            </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Filters */}
        <Card className="border-0 shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by ticker or company name..."
                  className="pl-10"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={filterExchange}
                  onChange={(e) => setFilterExchange(e.target.value)}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="all">All Exchanges</option>
                  <option value="NSE">NSE</option>
                  <option value="BSE">BSE</option>
                  <option value="Both">Both</option>
                </select>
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
                  <TableHead 
                    className="cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('ticker')}
                  >
                    <div className="flex items-center gap-1">
                      Ticker <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('company_name')}
                  >
                    <div className="flex items-center gap-1">
                      Company Name <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </TableHead>
                  <TableHead>Exchange</TableHead>
                  <TableHead>Sector</TableHead>
                  <TableHead>ISIN</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell><div className="h-4 w-20 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-40 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-16 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-24 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-32 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-16 bg-slate-200 rounded ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredStocks.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <Building2 className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                      <p className="text-slate-500">No stocks found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStocks.map((stock, index) => (
                    <motion.tr
                      key={stock.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.02 }}
                      className="border-b hover:bg-slate-50"
                    >
                      <TableCell className="font-bold text-emerald-700">{stock.ticker}</TableCell>
                      <TableCell className="font-medium">{stock.company_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {stock.exchange}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-600">{stock.sector || '-'}</TableCell>
                      <TableCell className="text-slate-500 text-sm font-mono">{stock.isin || '-'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(stock)}
                            className="h-8 w-8"
                          >
                            <Edit2 className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(stock.id)}
                            className="h-8 w-8 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>
    </div>
  );
}