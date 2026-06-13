import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { TrendingUp, AlertTriangle, Plus, Trash2 } from "lucide-react";
import SearchableSelect from '../ui/SearchableSelect';
import OwnerSelector from './OwnerSelector';

const emptyTranche = () => ({ quantity: '', purchasePrice: '', purchaseDate: '' });

export default function AddStockForm({ onSuccess, owners = [], onAddOwner }) {
  const queryClient = useQueryClient();
  const [selectedStock, setSelectedStock] = useState(null);
  const [manualTicker, setManualTicker] = useState('');
  const [manualName, setManualName] = useState('');
  const [ownerName, setOwnerName] = useState('Self');
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [showNotFoundWarning, setShowNotFoundWarning] = useState(false);
  const [tranches, setTranches] = useState([emptyTranche()]);

  const { data: stocks = [], isLoading } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list(),
  });

  const addToPortfolioMutation = useMutation({
    mutationFn: async (data) => base44.entities.Portfolio.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolio'] }),
  });

  const addToPendingMutation = useMutation({
    mutationFn: async (data) => base44.entities.StockPending.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['stockPending'] }),
  });

  const resetForm = () => {
    setSelectedStock(null);
    setManualTicker('');
    setManualName('');
    setOwnerName('Self');
    setIsManualEntry(false);
    setShowNotFoundWarning(false);
    setTranches([emptyTranche()]);
  };

  const updateTranche = (index, field, value) => {
    setTranches(prev => prev.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  const addTranche = () => setTranches(prev => [...prev, emptyTranche()]);

  const removeTranche = (index) => setTranches(prev => prev.filter((_, i) => i !== index));

  const handleSubmit = async (e) => {
    e.preventDefault();

    const ticker = selectedStock?.ticker || manualTicker;
    const name = selectedStock?.company_name || manualName;

    if (!ticker || !name) {
      toast.error('Please select or enter stock details');
      return;
    }

    const validTranches = tranches.filter(t => t.quantity || t.purchasePrice || t.purchaseDate);
    const tranchesToSave = validTranches.length > 0 ? validTranches : [emptyTranche()];

    for (const tranche of tranchesToSave) {
      await addToPortfolioMutation.mutateAsync({
        item_type: 'stock',
        reference_id: selectedStock?.id || null,
        ticker_or_code: ticker.toUpperCase(),
        name: name,
        owner_name: ownerName || 'Self',
        quantity: tranche.quantity ? parseFloat(tranche.quantity) : null,
        purchase_price: tranche.purchasePrice ? parseFloat(tranche.purchasePrice) : null,
        purchase_date: tranche.purchaseDate || null,
        is_from_master: !!selectedStock,
      });
    }

    toast.success(`Stock added to portfolio (${tranchesToSave.length} tranche${tranchesToSave.length > 1 ? 's' : ''})`);
    resetForm();
    if (onSuccess) onSuccess();

    if (!selectedStock && manualTicker) {
      await addToPendingMutation.mutateAsync({
        ticker: manualTicker.toUpperCase(),
        company_name: manualName,
        status: 'pending',
        notes: 'Added via portfolio - not in master'
      });
      toast.info('Stock not found in Master Table. Analysis will be performed later.');
    }
  };

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <TrendingUp className="h-5 w-5 text-emerald-600" />
          Add Stock to Portfolio
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Stock Selection */}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-slate-700">
              Search Stock (Ticker or Company Name)
            </Label>
            <SearchableSelect
              items={stocks}
              onSelect={(stock) => { setSelectedStock(stock); setIsManualEntry(false); setShowNotFoundWarning(false); }}
              placeholder="Search by ticker or company name..."
              displayKey="company_name"
              secondaryKey="ticker"
              isLoading={isLoading}
              value={selectedStock}
              onClear={() => setSelectedStock(null)}
            />
            {!selectedStock && (
              <button
                type="button"
                onClick={() => { setIsManualEntry(true); setSelectedStock(null); setShowNotFoundWarning(true); }}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 mt-1"
              >
                <Plus className="h-3 w-3" />
                Stock not listed? Add manually
              </button>
            )}
          </div>

          {isManualEntry && (
            <>
              {showNotFoundWarning && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800">
                    Stock not found in Master Table. It will be added to pending list and analysis will be performed later.
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-slate-700">Ticker Symbol</Label>
                  <Input
                    value={manualTicker}
                    onChange={(e) => setManualTicker(e.target.value.toUpperCase())}
                    placeholder="e.g., RELIANCE"
                    className="uppercase"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-slate-700">Company Name</Label>
                  <Input
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="e.g., Reliance Industries"
                  />
                </div>
              </div>
            </>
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
                className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center gap-1 font-medium"
              >
                <Plus className="h-3 w-3" />
                Add Tranche
              </button>
            </div>

            {/* Column Headers */}
            <div className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 px-1">
              <span className="text-xs font-medium text-slate-500">Quantity</span>
              <span className="text-xs font-medium text-slate-500">Purchase Price (₹)</span>
              <span className="text-xs font-medium text-slate-500">Purchase Date</span>
              <span />
            </div>

            <div className="space-y-2">
              {tranches.map((tranche, index) => (
                <div key={index} className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 items-center">
                  <Input
                    type="number"
                    value={tranche.quantity}
                    onChange={(e) => updateTranche(index, 'quantity', e.target.value)}
                    placeholder="Shares"
                    min="0"
                    step="1"
                  />
                  <Input
                    type="number"
                    value={tranche.purchasePrice}
                    onChange={(e) => updateTranche(index, 'purchasePrice', e.target.value)}
                    placeholder="Price"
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
            className="w-full bg-emerald-600 hover:bg-emerald-700"
            disabled={addToPortfolioMutation.isPending}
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