import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from "@/components/ui/card";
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
  PiggyBank, Search, Plus, Edit2, Trash2, 
  Building2, ArrowUpDown, Filter
} from "lucide-react";
import { motion } from "framer-motion";

export default function MutualFundMaster() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState('fund_name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [filterCategory, setFilterCategory] = useState('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingFund, setEditingFund] = useState(null);
  const [formData, setFormData] = useState({
    scheme_code: '',
    fund_name: '',
    amc: '',
    category: 'Equity',
    sub_category: '',
    fund_type: 'Open Ended'
  });

  const { data: funds = [], isLoading } = useQuery({
    queryKey: ['mutualFunds'],
    queryFn: () => base44.entities.MutualFund.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.MutualFund.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mutualFunds'] });
      toast.success('Mutual fund added');
      setIsAddDialogOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.MutualFund.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mutualFunds'] });
      toast.success('Mutual fund updated');
      setEditingFund(null);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.MutualFund.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mutualFunds'] });
      toast.success('Mutual fund deleted');
    },
  });

  const resetForm = () => {
    setFormData({
      scheme_code: '',
      fund_name: '',
      amc: '',
      category: 'Equity',
      sub_category: '',
      fund_type: 'Open Ended'
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingFund) {
      updateMutation.mutate({ id: editingFund.id, data: formData });
    } else {
      createMutation.mutate({ ...formData, is_active: true });
    }
  };

  const handleEdit = (fund) => {
    setEditingFund(fund);
    setFormData({
      scheme_code: fund.scheme_code,
      fund_name: fund.fund_name,
      amc: fund.amc,
      category: fund.category,
      sub_category: fund.sub_category || '',
      fund_type: fund.fund_type || 'Open Ended'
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

  const categoryColors = {
    'Equity': 'bg-emerald-100 text-emerald-800',
    'Debt': 'bg-blue-100 text-blue-800',
    'Hybrid': 'bg-purple-100 text-purple-800',
    'Solution Oriented': 'bg-amber-100 text-amber-800',
    'Other': 'bg-slate-100 text-slate-800'
  };

  const filteredFunds = funds
    .filter(fund => {
      const matchesSearch = 
        fund.fund_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fund.scheme_code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fund.amc?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = filterCategory === 'all' || fund.category === filterCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      const aVal = a[sortField] || '';
      const bVal = b[sortField] || '';
      return sortOrder === 'asc' 
        ? aVal.toString().localeCompare(bVal.toString())
        : bVal.toString().localeCompare(aVal.toString());
    });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <PiggyBank className="h-8 w-8 text-blue-600" />
              Mutual Fund Master
            </h1>
            <p className="text-slate-500 mt-1">{funds.length} mutual funds in database</p>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
            setIsAddDialogOpen(open);
            if (!open) {
              setEditingFund(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700 gap-2">
                <Plus className="h-4 w-4" /> Add Fund
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{editingFund ? 'Edit Mutual Fund' : 'Add New Mutual Fund'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700">Scheme Code *</label>
                    <Input
                      value={formData.scheme_code}
                      onChange={(e) => setFormData({ ...formData, scheme_code: e.target.value })}
                      placeholder="e.g., 119551"
                      required
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700">Category *</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="mt-1 w-full h-10 rounded-md border border-slate-200 px-3"
                    >
                      <option value="Equity">Equity</option>
                      <option value="Debt">Debt</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Solution Oriented">Solution Oriented</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Fund Name *</label>
                  <Input
                    value={formData.fund_name}
                    onChange={(e) => setFormData({ ...formData, fund_name: e.target.value })}
                    placeholder="Full fund name"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">AMC *</label>
                  <Input
                    value={formData.amc}
                    onChange={(e) => setFormData({ ...formData, amc: e.target.value })}
                    placeholder="Asset Management Company"
                    required
                    className="mt-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700">Sub-Category</label>
                    <Input
                      value={formData.sub_category}
                      onChange={(e) => setFormData({ ...formData, sub_category: e.target.value })}
                      placeholder="e.g., Large Cap"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700">Fund Type</label>
                    <select
                      value={formData.fund_type}
                      onChange={(e) => setFormData({ ...formData, fund_type: e.target.value })}
                      className="mt-1 w-full h-10 rounded-md border border-slate-200 px-3"
                    >
                      <option value="Open Ended">Open Ended</option>
                      <option value="Close Ended">Close Ended</option>
                      <option value="Interval">Interval</option>
                    </select>
                  </div>
                </div>
                <Button 
                  type="submit" 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  disabled={createMutation.isPending || updateMutation.isPending}
                >
                  {editingFund ? 'Update Fund' : 'Add Fund'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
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
                  placeholder="Search by name, code, or AMC..."
                  className="pl-10"
                />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="all">All Categories</option>
                  <option value="Equity">Equity</option>
                  <option value="Debt">Debt</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Solution Oriented">Solution Oriented</option>
                  <option value="Other">Other</option>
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
                    onClick={() => handleSort('scheme_code')}
                  >
                    <div className="flex items-center gap-1">
                      Code <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </TableHead>
                  <TableHead 
                    className="cursor-pointer hover:bg-slate-100"
                    onClick={() => handleSort('fund_name')}
                  >
                    <div className="flex items-center gap-1">
                      Fund Name <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </TableHead>
                  <TableHead>AMC</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Sub-Category</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => (
                    <TableRow key={i} className="animate-pulse">
                      <TableCell><div className="h-4 w-16 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-48 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-32 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-20 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-24 bg-slate-200 rounded" /></TableCell>
                      <TableCell><div className="h-4 w-16 bg-slate-200 rounded ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredFunds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <Building2 className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                      <p className="text-slate-500">No mutual funds found</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredFunds.map((fund, index) => (
                    <motion.tr
                      key={fund.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: index * 0.02 }}
                      className="border-b hover:bg-slate-50"
                    >
                      <TableCell className="font-mono text-sm text-blue-700">{fund.scheme_code}</TableCell>
                      <TableCell className="font-medium max-w-xs truncate">{fund.fund_name}</TableCell>
                      <TableCell className="text-slate-600">{fund.amc}</TableCell>
                      <TableCell>
                        <Badge className={categoryColors[fund.category] || categoryColors['Other']}>
                          {fund.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-500">{fund.sub_category || '-'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(fund)}
                            className="h-8 w-8"
                          >
                            <Edit2 className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteMutation.mutate(fund.id)}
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