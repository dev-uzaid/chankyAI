import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, PiggyBank, Briefcase, BarChart3, 
  ArrowRight, Activity, AlertCircle, Clock, CheckCircle2
} from "lucide-react";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { data: stocks = [] } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list(),
  });

  const { data: mutualFunds = [] } = useQuery({
    queryKey: ['mutualFunds'],
    queryFn: () => base44.entities.MutualFund.list(),
  });

  const { data: portfolio = [] } = useQuery({
    queryKey: ['portfolio'],
    queryFn: () => base44.entities.Portfolio.list(),
  });

  const { data: analyses = [] } = useQuery({
    queryKey: ['stockAnalyses'],
    queryFn: () => base44.entities.StockAnalysis.list('-analysis_date', 5),
  });

  const { data: pendingStocks = [] } = useQuery({
    queryKey: ['pendingStocks'],
    queryFn: () => base44.entities.StockPending.filter({ status: 'pending' }),
  });

  const stocksInPortfolio = portfolio.filter(p => p.item_type === 'stock').length;
  const fundsInPortfolio = portfolio.filter(p => p.item_type === 'mutual_fund').length;
  const completedAnalyses = analyses.filter(a => a.analysis_status === 'completed').length;

  const statsCards = [
    {
      title: 'Stocks in Master',
      value: stocks.length,
      icon: TrendingUp,
      color: 'from-emerald-500 to-emerald-600',
      link: 'StockMaster'
    },
    {
      title: 'Mutual Funds',
      value: mutualFunds.length,
      icon: PiggyBank,
      color: 'from-blue-500 to-blue-600',
      link: 'MutualFundMaster'
    },
    {
      title: 'Portfolio Items',
      value: portfolio.length,
      icon: Briefcase,
      color: 'from-purple-500 to-purple-600',
      link: 'Portfolio'
    },
    {
      title: 'Analyses Done',
      value: completedAnalyses,
      icon: BarChart3,
      color: 'from-amber-500 to-amber-600',
      link: 'StockAnalysis'
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Financial Sentiment Dashboard</h1>
          <p className="text-slate-500 mt-1">Track, analyze, and manage your investments</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          {statsCards.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Link to={createPageUrl(stat.link)}>
                <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden group cursor-pointer">
                  <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-5 transition-opacity`} />
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-500">{stat.title}</p>
                        <p className="text-3xl font-bold text-slate-900 mt-2">{stat.value}</p>
                      </div>
                      <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.color}`}>
                        <stat.icon className="h-6 w-6 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Analyses */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <Activity className="h-5 w-5 text-emerald-600" />
                Recent Analyses
              </CardTitle>
              <Link to={createPageUrl('StockAnalysis')}>
                <Button variant="ghost" size="sm" className="gap-1 text-emerald-600 hover:text-emerald-700">
                  View All <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {analyses.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <BarChart3 className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                  <p>No analyses yet</p>
                  <Link to={createPageUrl('AdminAnalysis')}>
                    <Button size="sm" className="mt-3">Run Analysis</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {analyses.slice(0, 5).map((analysis) => (
                    <div 
                      key={analysis.id} 
                      className="flex items-center justify-between p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{analysis.ticker}</p>
                        <p className="text-sm text-slate-500">{analysis.company_name}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        {analysis.recommendation && (
                          <Badge variant="outline" className="text-xs">
                            {analysis.recommendation}
                          </Badge>
                        )}
                        {analysis.analysis_status === 'completed' ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                        ) : (
                          <Clock className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link to={createPageUrl('Portfolio')}>
                <Button variant="outline" className="w-full justify-start gap-3 h-14 hover:bg-emerald-50 hover:border-emerald-200">
                  <div className="p-2 bg-emerald-100 rounded-lg">
                    <Briefcase className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">Add to Portfolio</p>
                    <p className="text-xs text-slate-500">Add stocks or mutual funds</p>
                  </div>
                </Button>
              </Link>
              <Link to={createPageUrl('AdminAnalysis')}>
                <Button variant="outline" className="w-full justify-start gap-3 h-14 hover:bg-blue-50 hover:border-blue-200">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <BarChart3 className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">Run Stock Analysis</p>
                    <p className="text-xs text-slate-500">AI-powered sentiment analysis</p>
                  </div>
                </Button>
              </Link>
              <Link to={createPageUrl('AdminUpload')}>
                <Button variant="outline" className="w-full justify-start gap-3 h-14 hover:bg-purple-50 hover:border-purple-200">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-purple-600" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium">Bulk Upload</p>
                    <p className="text-xs text-slate-500">Import stocks or mutual funds</p>
                  </div>
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Pending Stocks Alert */}
          {pendingStocks.length > 0 && (
            <Card className="border-0 shadow-lg lg:col-span-2 bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-amber-100 rounded-xl">
                    <AlertCircle className="h-6 w-6 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-amber-900">Pending Stocks Require Attention</h3>
                    <p className="text-sm text-amber-700 mt-1">
                      {pendingStocks.length} stock(s) were added to portfolio but not found in master data. 
                      Analysis will be performed once added to master.
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {pendingStocks.slice(0, 5).map((stock) => (
                        <Badge key={stock.id} variant="outline" className="bg-white border-amber-300">
                          {stock.ticker}
                        </Badge>
                      ))}
                      {pendingStocks.length > 5 && (
                        <Badge variant="outline" className="bg-white border-amber-300">
                          +{pendingStocks.length - 5} more
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Link to={createPageUrl('PendingStocks')}>
                    <Button size="sm" className="bg-amber-600 hover:bg-amber-700">
                      Review
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}