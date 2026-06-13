import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { PiggyBank, Plus, Trash2 } from "lucide-react";
import SearchableSelect from '../ui/SearchableSelect';
import OwnerSelector from './OwnerSelector';

const emptyTranche = () => ({ units: '', purchaseNav: '', purchaseDate: '' });

export default function AddMutualFundForm({ onSuccess, owners = [], onAddOwner }) {
  const queryClient = useQueryClient();
  const [selectedFund, setSelectedFund] = useState(null);
  const [ownerName, setOwnerName] = useState('Self');
  const [tranches, setTranches] = useState([emptyTranche()]);

  const { data: funds = [], isLoading } = useQuery({
    queryKey: ['mutualFunds'],
    queryFn: () => base44.entities.MutualFund.list(),
  });

  const addToPortfolioMutation = useMutation({
    mutationFn: async (data) => base44.entities.Portfolio.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolio'] }),
  });

  const resetForm = () => {
    setSelectedFund(null);
    setOwnerName('Self');
    setTranches([emptyTranche()]);
  };

  const updateTranche = (index, field, value) => {
    setTranches(prev => prev.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  const addTranche = () => setTranches(prev => [...prev, emptyTranche()]);

  const removeTranche = (index) => setTranches(prev => prev.filter((_, i) => i !== index));

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedFund) {
      toast.error('Please select a mutual fund');
      return;
    }

    const validTranches = tranches.filter(t => t.units || t.purchaseNav || t.purchaseDate);
    const tranchesToSave = validTranches.length > 0 ? validTranches : [emptyTranche()];

    for (const tranche of tranchesToSave) {
      await addToPortfolioMutation.mutateAsync({
        item_type: 'mutual_fund',
        reference_id: selectedFund.id,
        ticker_or_code: selectedFund.scheme_code,
        name: selectedFund.fund_name,
        owner_name: ownerName || 'Self',
        quantity: tranche.units ? parseFloat(tranche.units) : null,
        purchase_price: tranche.purchaseNav ? parseFloat(tranche.purchaseNav) : null,
        purchase_date: tranche.purchaseDate || null,
        is_from_master: true,
      });
    }

    toast.success(`Mutual Fund added to portfolio (${tranchesToSave.length} tranche${tranchesToSave.length > 1 ? 's' : ''})`);
    resetForm();
    if (onSuccess) onSuccess();
  };

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <PiggyBank className="h-5 w-5 text-blue-600" />
          Add Mutual Fund to Portfolio
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Fund Selection */}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-slate-700">Search Mutual Fund</Label>
            <SearchableSelect
              items={funds}
              onSelect={setSelectedFund}
              placeholder="Search by fund name..."
              displayKey="fund_name"
              secondaryKey="amc"
              isLoading={isLoading}
              value={selectedFund}
              onClear={() => setSelectedFund(null)}
            />
          </div>

          {selectedFund && (
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-slate-500">AMC:</span>
                  <span className="ml-2 font-medium">{selectedFund.amc}</span>
                </div>
                <div>
                  <span className="text-slate-500">Category:</span>
                  <span className="ml-2 font-medium">{selectedFund.category}</span>
                </div>
                <div>
                  <span className="text-slate-500">Scheme Code:</span>
                  <span className="ml-2 font-medium">{selectedFund.scheme_code}</span>
                </div>
              </div>
            </div>
          )}

          {/* Owner */}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-slate-700">Portfolio Owner</Label>
            <OwnerSelector
              value={ownerName}
              onChange={setOwnerName}
              owners={owners}
              placeholder="Select owner"
              singleSelect={true}
            />
          </div>

          {/* Tranches */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium text-slate-700">Purchase Tranches</Label>
              <button
                type="button"
                onClick={addTranche}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
              >
                <Plus className="h-3 w-3" />
                Add Tranche
              </button>
            </div>

            {/* Column Headers */}
            <div className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 px-1">
              <span className="text-xs font-medium text-slate-500">Units</span>
              <span className="text-xs font-medium text-slate-500">Purchase NAV (₹)</span>
              <span className="text-xs font-medium text-slate-500">Purchase Date</span>
              <span />
            </div>

            <div className="space-y-2">
              {tranches.map((tranche, index) => (
                <div key={index} className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 items-center">
                  <Input
                    type="number"
                    value={tranche.units}
                    onChange={(e) => updateTranche(index, 'units', e.target.value)}
                    placeholder="Units"
                    min="0"
                    step="0.001"
                  />
                  <Input
                    type="number"
                    value={tranche.purchaseNav}
                    onChange={(e) => updateTranche(index, 'purchaseNav', e.target.value)}
                    placeholder="NAV"
                    min="0"
                    step="0.01"
                  />
                  <Input
                    type="date"
                    value={tranche.purchaseDate}
                    onChange={(e) => updateTranche(index, 'purchaseDate', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => removeTranche(index)}
                    disabled={tranches.length === 1}
                    className="text-slate-300 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <Button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700"
            disabled={addToPortfolioMutation.isPending || !selectedFund}
          >
            {addToPortfolioMutation.isPending
              ? 'Adding...'
              : `Add to Portfolio${tranches.length > 1 ? ` (${tranches.length} Tranches)` : ''}`}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}