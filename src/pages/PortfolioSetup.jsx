import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Users, Plus, Trash2, CheckCircle, ArrowRight, Pencil } from "lucide-react";
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function PortfolioSetup() {
  const queryClient = useQueryClient();
  const [numOwners, setNumOwners] = useState('');
  const [ownerFields, setOwnerFields] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});

  const { data: savedOwners = [], isLoading } = useQuery({
    queryKey: ['portfolioOwners'],
    queryFn: () => base44.entities.PortfolioOwner.list(),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.PortfolioOwner.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolioOwners'] }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PortfolioOwner.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolioOwners'] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PortfolioOwner.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolioOwners'] }),
  });

  const handleNumChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setNumOwners(e.target.value);
    if (!isNaN(val) && val > 0 && val <= 20) {
      setOwnerFields(
        Array.from({ length: val }, (_, i) => ({
          owner_name: '',
          broker_name: '',
        }))
      );
    } else {
      setOwnerFields([]);
    }
  };

  const handleFieldChange = (index, field, value) => {
    setOwnerFields(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleSaveAll = async () => {
    const valid = ownerFields.filter(f => f.owner_name.trim() && f.broker_name.trim());
    if (valid.length === 0) {
      toast.error('Please fill in at least one owner with a broker name.');
      return;
    }
    // Check for duplicates with existing saved owners
    const existingNames = savedOwners.map(o => o.owner_name.toLowerCase());
    const toSave = valid.filter(f => !existingNames.includes(f.owner_name.trim().toLowerCase()));
    if (toSave.length === 0) {
      toast.info('All entered owners already exist.');
      return;
    }
    await Promise.all(toSave.map(f => createMutation.mutateAsync(f)));
    toast.success(`${toSave.length} owner(s) saved successfully.`);
    setOwnerFields([]);
    setNumOwners('');
  };

  const handleDelete = (id) => {
    deleteMutation.mutate(id);
    toast.success('Owner removed.');
  };

  const handleEdit = (owner) => {
    setEditingId(owner.id);
    setEditData({ owner_name: owner.owner_name, broker_name: owner.broker_name });
  };

  const handleUpdate = () => {
    if (!editData.owner_name.trim() || !editData.broker_name.trim()) {
      toast.error('Both fields are required.');
      return;
    }
    updateMutation.mutate({ id: editingId, data: editData });
    toast.success('Owner updated.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Users className="h-8 w-8 text-indigo-600" />
            Portfolio Setup
          </h1>
          <p className="text-slate-500 mt-1">
            Define the persons whose portfolios you want to manage, along with their brokers.
          </p>
        </div>

        {/* Saved Owners */}
        {savedOwners.length > 0 && (
          <Card className="border-0 shadow-lg mb-8">
            <CardHeader>
              <CardTitle className="text-base text-slate-700 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-500" />
                Saved Portfolio Owners ({savedOwners.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {savedOwners.map((owner) => (
                  <div key={owner.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    {editingId === owner.id ? (
                      <>
                        <Input
                          value={editData.owner_name}
                          onChange={e => setEditData(d => ({ ...d, owner_name: e.target.value }))}
                          className="flex-1"
                          placeholder="Owner Name"
                        />
                        <Input
                          value={editData.broker_name}
                          onChange={e => setEditData(d => ({ ...d, broker_name: e.target.value }))}
                          className="flex-1"
                          placeholder="Broker Name"
                        />
                        <Button size="sm" onClick={handleUpdate} className="bg-indigo-600 hover:bg-indigo-700">Save</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                      </>
                    ) : (
                      <>
                        <div className="flex-1">
                          <p className="font-medium text-slate-900">{owner.owner_name}</p>
                          <p className="text-sm text-slate-500">{owner.broker_name}</p>
                        </div>
                        <Button size="icon" variant="ghost" onClick={() => handleEdit(owner)}>
                          <Pencil className="h-4 w-4 text-slate-400" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => handleDelete(owner.id)}>
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Proceed to Portfolio */}
              <div className="mt-6 flex justify-end">
                <Link to={createPageUrl('Portfolio')}>
                  <Button className="bg-indigo-600 hover:bg-indigo-700 gap-2">
                    Go to My Portfolio <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Add New Owners */}
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-base text-slate-700 flex items-center gap-2">
              <Plus className="h-5 w-5 text-indigo-500" />
              Add Portfolio Owners
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Number of owners */}
            <div className="mb-6">
              <Label className="text-sm font-medium text-slate-700 mb-2 block">
                How many persons' portfolios do you want to manage?
              </Label>
              <Input
                type="number"
                min="1"
                max="20"
                value={numOwners}
                onChange={handleNumChange}
                placeholder="Enter a number (e.g. 3)"
                className="max-w-xs"
              />
            </div>

            {/* Dynamic owner fields */}
            {ownerFields.length > 0 && (
              <div className="space-y-4 mb-6">
                {ownerFields.map((field, index) => (
                  <div key={index} className="flex items-end gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-bold text-indigo-600 shrink-0 mb-1">
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <Label className="text-xs text-slate-500 mb-1 block">Owner Name</Label>
                      <Input
                        value={field.owner_name}
                        onChange={e => handleFieldChange(index, 'owner_name', e.target.value)}
                        placeholder="e.g. Self, Spouse, Child"
                      />
                    </div>
                    <div className="flex-1">
                      <Label className="text-xs text-slate-500 mb-1 block">Broker Name</Label>
                      <Input
                        value={field.broker_name}
                        onChange={e => handleFieldChange(index, 'broker_name', e.target.value)}
                        placeholder="e.g. Zerodha, Groww, HDFC Sec"
                      />
                    </div>
                  </div>
                ))}

                <Button
                  onClick={handleSaveAll}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 gap-2"
                  disabled={createMutation.isPending}
                >
                  <CheckCircle className="h-4 w-4" />
                  {createMutation.isPending ? 'Saving...' : 'Save All Owners'}
                </Button>
              </div>
            )}

            {ownerFields.length === 0 && savedOwners.length === 0 && (
              <p className="text-slate-400 text-sm text-center py-4">Enter a number above to get started.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}