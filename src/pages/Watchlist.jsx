import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Trash2, Eye, TrendingUp, AlertCircle, Filter, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import SearchableSelect from "@/components/ui/SearchableSelect";
import WatchlistStockSummary from "@/components/watchlist/WatchlistStockSummary";
import StockDetailDialog from "@/components/watchlist/StockDetailDialog";

export default function Watchlist() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [notes, setNotes] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [signalFilter, setSignalFilter] = useState('all');
  const [selectedAnalysisForDetail, setSelectedAnalysisForDetail] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const queryClient = useQueryClient();

  const { data: watchlistItems = [], isLoading: watchlistLoading } = useQuery({
    queryKey: ['watchlist'],
    queryFn: () => base44.entities.Watchlist.list(),
  });

  const { data: stocks = [] } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list(),
  });

  const { data: allAnalyses = [] } = useQuery({
    queryKey: ['stockAnalyses'],
    queryFn: () => base44.entities.StockAnalysis.list('-analysis_date'),
  });

  const { data: allTechnicalAnalyses = [] } = useQuery({
    queryKey: ['technicalAnalyses'],
    queryFn: () => base44.entities.TechnicalAnalysis.list('-analysis_date'),
  });

  const addToWatchlistMutation = useMutation({
    mutationFn: (data) => base44.entities.Watchlist.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
      setIsAddDialogOpen(false);
      setSelectedStock(null);
      setNotes('');
      setTargetPrice('');
    },
  });

  const removeFromWatchlistMutation = useMutation({
    mutationFn: (id) => base44.entities.Watchlist.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    },
  });

  const handleAddToWatchlist = () => {
    if (!selectedStock) return;

    addToWatchlistMutation.mutate({
      stock_id: selectedStock.id,
      ticker: selectedStock.ticker,
      company_name: selectedStock.company_name,
      notes: notes || undefined,
      target_price: targetPrice ? parseFloat(targetPrice) : undefined,
    });
  };

  const handleRemove = (id) => {
    if (confirm('Remove this stock from your watchlist?')) {
      removeFromWatchlistMutation.mutate(id);
    }
  };

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      const response = await base44.functions.invoke('zerodha_data');
      if (response.data.status === 'success') {
        queryClient.invalidateQueries({ queryKey: ['stockAnalyses'] });
        queryClient.invalidateQueries({ queryKey: ['watchlist'] });
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const watchlistWithAnalysis = watchlistItems.map(item => {
    const latestAnalysis = allAnalyses
      .filter(a => a.ticker === item.ticker)
      .sort((a, b) => new Date(b.analysis_date) - new Date(a.analysis_date))[0];

    const latestTechnicalAnalysis = allTechnicalAnalyses
      .filter(ta => ta.ticker === item.ticker)
      .sort((a, b) => new Date(b.analysis_date) - new Date(a.analysis_date))[0];
    
    return {
      ...item,
      analysis: latestAnalysis,
      technicalAnalysis: latestTechnicalAnalysis,
    };
  });

  const filteredWatchlist = watchlistWithAnalysis
    .filter(item => {
      const matchesSearch = item.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.ticker.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (!matchesSearch) return false;
      
      if (signalFilter === 'all') return true;
      
      if (!item.analysis) return false;
      
      if (signalFilter === 'buy') {
        return item.analysis.recommendation === 'Strong Buy' || item.analysis.recommendation === 'Buy';
      }
      if (signalFilter === 'sell') {
        return item.analysis.recommendation === 'Sell' || item.analysis.recommendation === 'Strong Sell';
      }
      
      return true;
    })
    .sort((a, b) => {
      if (!a.analysis || !b.analysis) return 0;
      const returnA = a.analysis.predicted_return_percent || 0;
      const returnB = b.analysis.predicted_return_percent || 0;
      return returnB - returnA;
    });

  const availableStocks = stocks.filter(stock => 
    !watchlistItems.some(item => item.stock_id === stock.id)
  );

  const stocksWithRecommendations = filteredWatchlist.filter(item => item.analysis?.recommendation);
  const buyRecommendations = stocksWithRecommendations.filter(item => 
    ['Strong Buy', 'Buy'].includes(item.analysis?.recommendation)
  ).length;
  const sellRecommendations = stocksWithRecommendations.filter(item => 
    ['Sell', 'Strong Sell'].includes(item.analysis?.recommendation)
  ).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
                <Eye className="h-8 w-8 text-indigo-600" />
                My Watchlist
              </h1>
              <p className="text-slate-600 mt-1">Track your favorite stocks with AI-powered analysis</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleRefreshData}
                disabled={isRefreshing}
                className="border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                <RefreshCw className={cn("h-5 w-5 mr-2", isRefreshing && "animate-spin")} />
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-indigo-600 hover:bg-indigo-700">
                    <Plus className="h-5 w-5 mr-2" />
                    Add Stock
                  </Button>
                </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Stock to Watchlist</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-2 block">
                      Select Stock
                    </label>
                    <SearchableSelect
                      items={availableStocks}
                      displayKey="ticker"
                      secondaryKey="company_name"
                      value={selectedStock}
                      onSelect={setSelectedStock}
                      onClear={() => setSelectedStock(null)}
                      placeholder="Search by ticker or company name..."
                      isLoading={stocks.length === 0}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-2 block">
                      Target Price (Optional)
                    </label>
                    <Input
                      type="number"
                      placeholder="Enter target price"
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 mb-2 block">
                      Notes (Optional)
                    </label>
                    <Textarea
                      placeholder="Add your notes about this stock..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="h-24"
                    />
                  </div>
                  <Button
                    onClick={handleAddToWatchlist}
                    disabled={!selectedStock || addToWatchlistMutation.isPending}
                    className="w-full bg-indigo-600 hover:bg-indigo-700"
                  >
                    {addToWatchlistMutation.isPending ? 'Adding...' : 'Add to Watchlist'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card className="border-0 shadow-md">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">Total Stocks</p>
                    <p className="text-2xl font-bold text-slate-900">{watchlistItems.length}</p>
                  </div>
                  <Eye className="h-8 w-8 text-slate-400" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-md">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-500">With Analysis</p>
                    <p className="text-2xl font-bold text-slate-900">{stocksWithRecommendations.length}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-indigo-400" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-md bg-gradient-to-br from-green-50 to-emerald-50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-700">Buy Signals</p>
                    <p className="text-2xl font-bold text-green-900">{buyRecommendations}</p>
                  </div>
                  <TrendingUp className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-md bg-gradient-to-br from-red-50 to-orange-50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-red-700">Sell Signals</p>
                    <p className="text-2xl font-bold text-red-900">{sellRecommendations}</p>
                  </div>
                  <AlertCircle className="h-8 w-8 text-red-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Search and Filter */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <Input
                placeholder="Search watchlist..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-500" />
              <Tabs value={signalFilter} onValueChange={setSignalFilter}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="buy">Buy Signals</TabsTrigger>
                  <TabsTrigger value="sell">Sell Signals</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </div>

        {/* Watchlist Items */}
        {watchlistLoading ? (
          <div className="text-center py-12">
            <p className="text-slate-500">Loading watchlist...</p>
          </div>
        ) : filteredWatchlist.length === 0 ? (
          <Card className="border-0 shadow-md">
            <CardContent className="py-12 text-center">
              <Eye className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 mb-2">Your watchlist is empty</p>
              <p className="text-sm text-slate-400">Add stocks to start tracking their analysis</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Stocks with Analysis - Summary Cards */}
            {filteredWatchlist.filter(item => item.analysis).length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Analyzed Stocks ({filteredWatchlist.filter(item => item.analysis).length})
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredWatchlist.filter(item => item.analysis).map((item) => (
                    <div key={item.id} className="space-y-2">
                      <div className="relative">
                        <WatchlistStockSummary
                          analysis={item.analysis}
                          technicalAnalysis={item.technicalAnalysis}
                          onClick={() => setSelectedAnalysisForDetail(item)}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemove(item.id)}
                          className="absolute top-2 right-2 h-6 w-6 text-slate-400 hover:text-red-600 z-10"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                      {(item.notes || item.target_price) && (
                        <Card className="border-0 shadow-sm bg-amber-50">
                          <CardContent className="p-3">
                            {item.target_price && (
                              <p className="text-xs text-slate-700 mb-1">
                                <span className="font-semibold">Target:</span> ₹{item.target_price.toFixed(2)}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-xs text-slate-600">
                                <span className="font-semibold">Notes:</span> {item.notes}
                              </p>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Stocks without Analysis */}
            {filteredWatchlist.filter(item => !item.analysis).length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Awaiting Analysis ({filteredWatchlist.filter(item => !item.analysis).length})
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredWatchlist.filter(item => !item.analysis).map((item) => (
                    <Card key={item.id} className="border-0 shadow-md">
                      <CardContent className="py-6">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">{item.company_name}</h3>
                            <p className="text-sm text-slate-500">{item.ticker}</p>
                            {item.target_price && (
                              <p className="text-xs text-slate-600 mt-2">
                                Target: ₹{item.target_price.toFixed(2)}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-xs text-slate-600 mt-2">{item.notes}</p>
                            )}
                            <Badge variant="outline" className="mt-3 text-amber-700 border-amber-300">
                              <AlertCircle className="h-3 w-3 mr-1" />
                              No analysis
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemove(item.id)}
                            className="h-6 w-6 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Detail Dialog */}
        <StockDetailDialog
          analysis={selectedAnalysisForDetail?.analysis}
          technicalAnalysis={selectedAnalysisForDetail?.technicalAnalysis}
          stockId={selectedAnalysisForDetail?.stock_id}
          open={!!selectedAnalysisForDetail}
          onOpenChange={(open) => !open && setSelectedAnalysisForDetail(null)}
        />
      </div>
    </div>
  );
}