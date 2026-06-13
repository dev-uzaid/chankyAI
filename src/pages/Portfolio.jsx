import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Briefcase, TrendingUp, PiggyBank, Settings, PlusCircle, TrendingDown } from "lucide-react";
import ConsolidatedPortfolioTable from '@/components/portfolio/ConsolidatedPortfolioTable';
import OwnerSelector from '@/components/portfolio/OwnerSelector';
import PortfolioValueChart from '@/components/portfolio/PortfolioValueChart';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

export default function Portfolio() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('all');
  const [selectedOwner, setSelectedOwner] = useState([]);

  const handleDelete = (id) => {
    deleteMutation.mutate(id);
  };

  const { data: portfolio = [], isLoading } = useQuery({
    queryKey: ['portfolio'],
    queryFn: () => base44.entities.Portfolio.list('-created_date'),
  });

  const { data: savedOwners = [] } = useQuery({
    queryKey: ['portfolioOwners'],
    queryFn: () => base44.entities.PortfolioOwner.list(),
  });

  // Fetch latest StockAnalysis to get current prices
  const { data: stockAnalysisList = [] } = useQuery({
    queryKey: ['stockAnalysisPrices'],
    queryFn: () => base44.entities.StockAnalysis.list('-analysis_date', 500),
  });

  // Fetch historical portfolio value for chart
  const { data: chartResponse, isLoading: isChartLoading } = useQuery({
    queryKey: ['historicalPortfolioValue'],
    queryFn: () => base44.functions.invoke('getHistoricalPortfolioValue', {}),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Portfolio.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      toast.success('Item removed from portfolio');
    },
  });

  const portfolioOwners = useMemo(() => {
    return savedOwners.slice().sort((a, b) => a.owner_name.localeCompare(b.owner_name));
  }, [savedOwners]);

  // Build a map: ticker -> latest current_price from StockAnalysis
  const currentPriceMap = useMemo(() => {
    const map = {};
    // stockAnalysisList is sorted by -analysis_date so first occurrence per ticker is latest
    for (const sa of stockAnalysisList) {
      if (sa.ticker && sa.current_price && !map[sa.ticker]) {
        map[sa.ticker] = sa.current_price;
      }
    }
    return map;
  }, [stockAnalysisList]);

  const ownerFiltered = selectedOwner.length === 0
    ? portfolio
    : portfolio.filter(p => selectedOwner.includes(p.owner_name));
  const stockItems = ownerFiltered.filter(p => p.item_type === 'stock');
  const fundItems = ownerFiltered.filter(p => p.item_type === 'mutual_fund');

  const formatCurrency = (value) => {
    if (value == null) return '-';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  // Current market value for stocks (uses current price from StockAnalysis)
  const calculateCurrentStockValue = (items) => {
    return items.reduce((sum, item) => {
      const currentPrice = currentPriceMap[item.ticker_or_code];
      const price = currentPrice || item.purchase_price || 0;
      return sum + (item.quantity || 0) * price;
    }, 0);
  };

  // Invested value (purchase price based)
  const calculateInvestedValue = (items) => {
    return items.reduce((sum, item) => sum + (item.quantity || 0) * (item.purchase_price || 0), 0);
  };

  const currentStockValue = calculateCurrentStockValue(stockItems);
  const investedStockValue = calculateInvestedValue(stockItems);
  const stockPnL = currentStockValue - investedStockValue;
  const stockPnLPct = investedStockValue > 0 ? ((stockPnL / investedStockValue) * 100).toFixed(2) : 0;

  const fundInvestedValue = calculateInvestedValue(fundItems);
  const totalInvested = investedStockValue + fundInvestedValue;
  const totalCurrentValue = currentStockValue + fundInvestedValue; // MF uses invested value for now

  const filteredPortfolio = activeTab === 'all'
    ? ownerFiltered
    : activeTab === 'stocks'
    ? stockItems
    : fundItems;

  const chartData = chartResponse?.data?.chartData || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Briefcase className="h-8 w-8 text-purple-600" />
              My Portfolio
            </h1>
            <p className="text-slate-500 mt-1">
              {stockItems.length} stocks, {fundItems.length} mutual funds
              {selectedOwner.length > 0 && <span className="ml-2 text-purple-600 font-medium">— {selectedOwner.join(', ')}</span>}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <OwnerSelector
              value={selectedOwner}
              onChange={setSelectedOwner}
              owners={portfolioOwners}
              placeholder="Filter by owner"
              allowAll={true}
            />
            <Link to={createPageUrl('AddInvestment')}>
              <Button className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                <PlusCircle className="h-4 w-4" /> Add Investment
              </Button>
            </Link>
            <Link to={createPageUrl('PortfolioSetup')}>
              <Button variant="outline" className="gap-2">
                <Settings className="h-4 w-4" /> Manage Owners
              </Button>
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {/* Stocks Current Value */}
          <Card className="border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Stocks Market Value</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">
                    {formatCurrency(currentStockValue)}
                  </p>
                  <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${stockPnL >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {stockPnL >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {stockPnL >= 0 ? '+' : ''}{formatCurrency(stockPnL)} ({stockPnL >= 0 ? '+' : ''}{stockPnLPct}%)
                  </div>
                </div>
                <div className="p-3 bg-emerald-100 rounded-xl">
                  <TrendingUp className="h-6 w-6 text-emerald-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Funds Invested Value */}
          <Card className="border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Mutual Funds Value</p>
                  <p className="text-2xl font-bold text-blue-700 mt-1">
                    {formatCurrency(fundInvestedValue)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">At invested cost</p>
                </div>
                <div className="p-3 bg-blue-100 rounded-xl">
                  <PiggyBank className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Total Invested */}
          <Card className="border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Total Invested</p>
                  <p className="text-2xl font-bold text-slate-700 mt-1">
                    {formatCurrency(totalInvested)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">At purchase price</p>
                </div>
                <div className="p-3 bg-slate-100 rounded-xl">
                  <Briefcase className="h-6 w-6 text-slate-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Total Current Value */}
          <Card className="border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Total Current Value</p>
                  <p className="text-2xl font-bold text-purple-700 mt-1">
                    {formatCurrency(totalCurrentValue)}
                  </p>
                  <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${stockPnL >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {stockPnL >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    Stocks P&L: {stockPnL >= 0 ? '+' : ''}{formatCurrency(stockPnL)}
                  </div>
                </div>
                <div className="p-3 bg-purple-100 rounded-xl">
                  <Briefcase className="h-6 w-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Portfolio Value Chart */}
        <Card className="border-0 shadow-lg mb-8">
          <CardHeader>
            <CardTitle className="text-base text-slate-700 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-purple-600" />
              Stock Portfolio Value — 1 Year
            </CardTitle>
          </CardHeader>
          <CardContent>
            <PortfolioValueChart chartData={chartData} isLoading={isChartLoading} />
          </CardContent>
        </Card>

        {/* Portfolio Table - Consolidated View */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <CardTitle className="text-base text-slate-700">
                Consolidated Holdings
                <span className="ml-2 text-sm font-normal text-slate-400">(click a row to expand by holder)</span>
              </CardTitle>
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="bg-slate-100">
                  <TabsTrigger value="all">All ({portfolio.length})</TabsTrigger>
                  <TabsTrigger value="stocks">Stocks ({stockItems.length})</TabsTrigger>
                  <TabsTrigger value="funds">Mutual Funds ({fundItems.length})</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <ConsolidatedPortfolioTable
              items={filteredPortfolio}
              isLoading={isLoading}
              onDelete={handleDelete}
              currentPriceMap={currentPriceMap}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}