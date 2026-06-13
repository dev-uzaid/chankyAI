import React, { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Loader2, TrendingUp, TrendingDown, PieChart, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const riskColorClass = {
  'Low': 'text-green-600',
  'Medium': 'text-yellow-600',
  'High': 'text-orange-600',
  'Very High': 'text-red-600',
};

export default function PortfolioManager() {
  const [investmentAmount, setInvestmentAmount] = useState('');
  const [investmentPlan, setInvestmentPlan] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);

  const { data: watchlist, isLoading: isLoadingWatchlist } = useQuery({
    queryKey: ['watchlist'],
    queryFn: () => base44.entities.Watchlist.list(),
  });

  const { data: analyses, isLoading: isLoadingAnalyses } = useQuery({
    queryKey: ['stockAnalyses'],
    queryFn: () => base44.entities.StockAnalysis.list(),
  });

  const { data: stocks, isLoading: isLoadingStocks } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list(),
  });

  const handleAmountChange = (e) => {
    const value = e.target.value;
    if (/^\d*\.?\d*$/.test(value)) {
      setInvestmentAmount(value);
    }
  };

  const generateInvestmentPlan = () => {
    setLoadingPlan(true);
    setInvestmentPlan(null);

    setTimeout(() => {
      if (!investmentAmount || parseFloat(investmentAmount) <= 0) {
        alert('Please enter a valid investment amount.');
        setLoadingPlan(false);
        return;
      }
      if (!watchlist || watchlist.length === 0) {
        alert('Your watchlist is empty. Please add stocks to your watchlist first.');
        setLoadingPlan(false);
        return;
      }
      if (!analyses || analyses.length === 0) {
        alert('No stock analysis available. Please run analysis for your watchlist stocks.');
        setLoadingPlan(false);
        return;
      }

      const availableStocks = watchlist
        .map(item => {
          const stockDetails = stocks?.find(s => s.id === item.stock_id);
          const latestAnalysis = analyses
            .filter(a => a.stock_id === item.stock_id && a.analysis_status === 'completed')
            .sort((a, b) => new Date(b.analysis_date) - new Date(a.analysis_date))
            [0];
          
          if (stockDetails && latestAnalysis && latestAnalysis.predicted_return_percent !== null && latestAnalysis.risk_level && latestAnalysis.current_price) {
            const riskScore = {'Low': 1, 'Medium': 2, 'High': 3, 'Very High': 4}[latestAnalysis.risk_level] || 3;
            const returnScore = latestAnalysis.predicted_return_percent || 0;
            const score = returnScore - (riskScore * 5);
            
            return {
              ...item,
              ticker: stockDetails.ticker,
              company_name: stockDetails.company_name,
              sector: stockDetails.sector || 'Unknown',
              predicted_return_percent: latestAnalysis.predicted_return_percent,
              risk_level: latestAnalysis.risk_level,
              current_price: latestAnalysis.current_price,
              recommendation: latestAnalysis.recommendation,
              confidence_level: latestAnalysis.confidence_level,
              predicted_return_bull_market_percent: latestAnalysis.predicted_return_bull_market_percent,
              predicted_return_neutral_market_percent: latestAnalysis.predicted_return_neutral_market_percent,
              predicted_return_bear_market_percent: latestAnalysis.predicted_return_bear_market_percent,
              score: score
            };
          }
          return null;
        })
        .filter(Boolean);

      if (availableStocks.length === 0) {
        setInvestmentPlan([]);
        setLoadingPlan(false);
        return;
      }

      availableStocks.sort((a, b) => b.score - a.score);

      const selectedForPortfolio = [];
      const selectedSectors = new Set();
      const maxStocks = Math.min(10, availableStocks.length);

      for (const stock of availableStocks) {
        if (selectedForPortfolio.length >= maxStocks) break;
        
        if (!selectedSectors.has(stock.sector)) {
          selectedForPortfolio.push(stock);
          selectedSectors.add(stock.sector);
        }
      }

      if (selectedForPortfolio.length < maxStocks) {
        for (const stock of availableStocks) {
          if (selectedForPortfolio.length >= maxStocks) break;
          if (!selectedForPortfolio.find(s => s.id === stock.id)) {
            selectedForPortfolio.push(stock);
          }
        }
      }

      const totalAmount = parseFloat(investmentAmount);
      const allocationPerStock = totalAmount / selectedForPortfolio.length;

      const plan = selectedForPortfolio.map(stock => ({
        ...stock,
        allocated_amount: allocationPerStock,
        quantity_to_buy: Math.floor(allocationPerStock / stock.current_price),
        allocation_percent: (allocationPerStock / totalAmount) * 100
      }));

      setInvestmentPlan(plan);
      setLoadingPlan(false);
    }, 500);
  };

  const isLoadingData = isLoadingWatchlist || isLoadingAnalyses || isLoadingStocks;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <Card className="shadow-xl border-0 bg-white/80 backdrop-blur">
          <CardHeader className="pb-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-xl">
            <CardTitle className="text-3xl font-bold flex items-center gap-3">
              <PieChart className="h-8 w-8" />
              Portfolio Manager
            </CardTitle>
            <CardDescription className="text-indigo-100">
              AI-powered diversified portfolio with minimum risk and maximum returns
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-6">
              <div>
                <Label htmlFor="investment-amount" className="text-lg font-semibold text-slate-700 mb-2 block">
                  Total Investment Amount (INR)
                </Label>
                <Input
                  id="investment-amount"
                  type="text"
                  placeholder="e.g., 100000"
                  value={investmentAmount}
                  onChange={handleAmountChange}
                  className="text-xl py-6 border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                />
              </div>
              <Button 
                onClick={generateInvestmentPlan}
                disabled={isLoadingData || loadingPlan || !investmentAmount || parseFloat(investmentAmount) <= 0}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-6 text-lg font-semibold shadow-lg"
              >
                {loadingPlan ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Generating Plan...</>
                ) : (
                  'Generate Investment Plan'
                )}
              </Button>

              {isLoadingData && (
                <div className="flex items-center justify-center p-8 text-indigo-600">
                  <Loader2 className="mr-2 h-6 w-6 animate-spin" /> Loading market data...
                </div>
              )}

              {investmentPlan && investmentPlan.length > 0 && (
                <div className="mt-8 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-slate-800">Portfolio Summary</h3>
                    <Badge className="bg-green-100 text-green-800 text-sm px-3 py-1">
                      {investmentPlan.length} Diversified Stocks
                    </Badge>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-medium text-slate-600">Total Investment</p>
                          <PieChart className="h-5 w-5 text-indigo-600" />
                        </div>
                        <p className="text-3xl font-bold text-indigo-600">
                          ₹{parseFloat(investmentAmount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">Allocated across {investmentPlan.length} stocks</p>
                      </CardContent>
                    </Card>

                    <Card className="border-green-200 bg-gradient-to-br from-green-50 to-white">
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-medium text-slate-600">Expected Return</p>
                          <TrendingUp className="h-5 w-5 text-green-600" />
                        </div>
                        <p className="text-3xl font-bold text-green-600">
                          +{(investmentPlan.reduce((sum, s) => sum + s.predicted_return_percent, 0) / investmentPlan.length).toFixed(1)}%
                        </p>
                        <p className="text-xs text-slate-500 mt-1">Weighted average return</p>
                      </CardContent>
                    </Card>

                    <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-white">
                      <CardContent className="pt-6">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-medium text-slate-600">Risk Profile</p>
                          <AlertCircle className="h-5 w-5 text-orange-600" />
                        </div>
                        <div className="flex gap-2 flex-wrap mt-2">
                          {['Low', 'Medium', 'High', 'Very High'].map(risk => {
                            const count = investmentPlan.filter(s => s.risk_level === risk).length;
                            return count > 0 ? (
                              <Badge key={risk} variant="outline" className="text-xs">
                                {risk}: {count}
                              </Badge>
                            ) : null;
                          })}
                        </div>
                        <p className="text-xs text-slate-500 mt-2">Diversified risk exposure</p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <h3 className="text-2xl font-bold text-slate-800">Detailed Investment Plan</h3>
                  </div>
                  
                  <div className="grid grid-cols-1 gap-6">
                    {investmentPlan.map((stock, index) => (
                      <Card key={stock.id} className="shadow-md border-l-4 border-indigo-500 hover:shadow-lg transition-shadow">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <Badge variant="outline" className="font-mono text-lg px-3 py-1">
                                  {index + 1}
                                </Badge>
                                <CardTitle className="text-2xl font-bold text-slate-800">
                                  {stock.ticker}
                                </CardTitle>
                                <Badge className="bg-slate-100 text-slate-700">
                                  {stock.sector}
                                </Badge>
                              </div>
                              <p className="text-slate-600 font-medium">{stock.company_name}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-slate-500">Allocation</p>
                              <p className="text-2xl font-bold text-indigo-600">
                                {stock.allocation_percent.toFixed(1)}%
                              </p>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {/* Investment Details */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-50 rounded-lg">
                            <div>
                              <p className="text-xs text-slate-500 mb-1">Investment</p>
                              <p className="text-lg font-bold text-slate-800">
                                ₹{stock.allocated_amount?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 mb-1">Quantity</p>
                              <p className="text-lg font-bold text-slate-800">
                                {stock.quantity_to_buy} units
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 mb-1">Price/Unit</p>
                              <p className="text-lg font-bold text-slate-800">
                                ₹{stock.current_price?.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-slate-500 mb-1">Risk Level</p>
                              <p className={cn("text-lg font-bold", riskColorClass[stock.risk_level])}>
                                {stock.risk_level}
                              </p>
                            </div>
                          </div>

                          {/* Return Predictions Chart */}
                          <div className="space-y-2">
                            <p className="font-semibold text-slate-700">Return Predictions by Market Scenario:</p>
                            <div className="space-y-2">
                              {stock.predicted_return_bull_market_percent !== null && (
                                <div>
                                  <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600">🐂 Bull Market</span>
                                    <span className="font-bold text-green-600">
                                      +{stock.predicted_return_bull_market_percent?.toFixed(1)}%
                                    </span>
                                  </div>
                                  <Progress 
                                    value={Math.min(100, Math.max(0, stock.predicted_return_bull_market_percent))} 
                                    className="h-2 bg-slate-200"
                                  />
                                </div>
                              )}
                              {stock.predicted_return_neutral_market_percent !== null && (
                                <div>
                                  <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600">➡️ Neutral Market</span>
                                    <span className="font-bold text-blue-600">
                                      {stock.predicted_return_neutral_market_percent >= 0 ? '+' : ''}
                                      {stock.predicted_return_neutral_market_percent?.toFixed(1)}%
                                    </span>
                                  </div>
                                  <Progress 
                                    value={Math.min(100, Math.max(0, stock.predicted_return_neutral_market_percent))} 
                                    className="h-2 bg-slate-200"
                                  />
                                </div>
                              )}
                              {stock.predicted_return_bear_market_percent !== null && (
                                <div>
                                  <div className="flex justify-between text-sm mb-1">
                                    <span className="text-slate-600">🐻 Bear Market</span>
                                    <span className="font-bold text-orange-600">
                                      {stock.predicted_return_bear_market_percent >= 0 ? '+' : ''}
                                      {stock.predicted_return_bear_market_percent?.toFixed(1)}%
                                    </span>
                                  </div>
                                  <Progress 
                                    value={Math.min(100, Math.max(0, stock.predicted_return_bear_market_percent + 50))} 
                                    className="h-2 bg-slate-200"
                                  />
                                </div>
                              )}
                              <div className="pt-2 border-t border-slate-200">
                                <div className="flex justify-between items-center">
                                  <span className="text-sm font-semibold text-slate-700">Weighted Average</span>
                                  <span className={cn(
                                    "text-xl font-bold flex items-center gap-1",
                                    stock.predicted_return_percent >= 0 ? "text-green-600" : "text-red-600"
                                  )}>
                                    {stock.predicted_return_percent >= 0 ? '+' : ''}
                                    {stock.predicted_return_percent?.toFixed(1)}%
                                    {stock.predicted_return_percent >= 0 ? 
                                      <TrendingUp className="h-5 w-5" /> : 
                                      <TrendingDown className="h-5 w-5" />
                                    }
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Justification */}
                          <div className="mt-4 p-4 bg-indigo-50 rounded-lg border border-indigo-100">
                            <p className="font-semibold text-indigo-900 mb-3 flex items-center gap-2">
                              <AlertCircle className="h-4 w-4" />
                              Why This Stock?
                            </p>
                            <ul className="space-y-2 text-sm text-slate-700">
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-600 font-bold">•</span>
                                <span><strong>Strong Returns:</strong> Predicted weighted return of {stock.predicted_return_percent?.toFixed(1)}% with {stock.confidence_level} confidence level</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-600 font-bold">•</span>
                                <span><strong>Risk Assessment:</strong> Classified as {stock.risk_level} risk, balancing growth potential with volatility management</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-600 font-bold">•</span>
                                <span><strong>Sector Diversity:</strong> {stock.sector} sector exposure helps distribute portfolio risk across industries</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-600 font-bold">•</span>
                                <span><strong>Recommendation:</strong> {stock.recommendation} rating based on comprehensive fundamental and sentiment analysis</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-600 font-bold">•</span>
                                <span><strong>Market Resilience:</strong> Shows {stock.predicted_return_bear_market_percent >= -10 ? 'good' : 'moderate'} downside protection in bear market scenarios</span>
                              </li>
                            </ul>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {investmentPlan && investmentPlan.length === 0 && !loadingPlan && (
                <Card className="border-yellow-300 bg-yellow-50">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-yellow-900">No suitable stocks found</p>
                        <p className="text-sm text-yellow-700 mt-1">
                          Add more stocks to your watchlist or run analysis for existing ones to generate a portfolio plan.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}