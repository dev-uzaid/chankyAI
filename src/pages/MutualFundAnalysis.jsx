import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  PiggyBank, Search, Filter, TrendingUp, TrendingDown, 
  CheckCircle2, Clock, AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

const recommendationColors = {
  'Highly Recommended': 'bg-green-100 text-green-800 border-green-200',
  'Recommended': 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Neutral': 'bg-yellow-100 text-yellow-800 border-yellow-200',
  'Not Recommended': 'bg-red-100 text-red-800 border-red-200',
};

const riskColors = {
  'Low': 'bg-green-50 text-green-700',
  'Moderately Low': 'bg-emerald-50 text-emerald-700',
  'Moderate': 'bg-yellow-50 text-yellow-700',
  'Moderately High': 'bg-orange-50 text-orange-700',
  'High': 'bg-red-50 text-red-700',
};

function MutualFundAnalysisCard({ analysis }) {
  return (
    <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900 line-clamp-2">
              {analysis.fund_name}
            </CardTitle>
            <p className="text-sm text-slate-500 font-mono">{analysis.scheme_code}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {analysis.recommendation && (
              <Badge className={cn("border", recommendationColors[analysis.recommendation])}>
                {analysis.recommendation}
              </Badge>
            )}
            {analysis.analysis_status === 'completed' ? (
              <Badge variant="outline" className="text-green-600 border-green-200">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Completed
              </Badge>
            ) : (
              <Badge variant="outline" className="text-slate-500">
                <Clock className="h-3 w-3 mr-1" /> Pending
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Returns */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-slate-50 rounded-lg text-center">
            <p className="text-xs text-slate-500">1Y Return</p>
            <p className={cn(
              "text-lg font-bold",
              (analysis.return_1y || 0) >= 0 ? "text-green-600" : "text-red-600"
            )}>
              {analysis.return_1y ? `${analysis.return_1y.toFixed(1)}%` : 'N/A'}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg text-center">
            <p className="text-xs text-slate-500">3Y CAGR</p>
            <p className={cn(
              "text-lg font-bold",
              (analysis.return_3y || 0) >= 0 ? "text-green-600" : "text-red-600"
            )}>
              {analysis.return_3y ? `${analysis.return_3y.toFixed(1)}%` : 'N/A'}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg text-center">
            <p className="text-xs text-slate-500">5Y CAGR</p>
            <p className={cn(
              "text-lg font-bold",
              (analysis.return_5y || 0) >= 0 ? "text-green-600" : "text-red-600"
            )}>
              {analysis.return_5y ? `${analysis.return_5y.toFixed(1)}%` : 'N/A'}
            </p>
          </div>
        </div>

        {/* NAV & Risk */}
        <div className="flex items-center justify-between p-3 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg">
          <div>
            <span className="text-sm text-slate-500">Current NAV</span>
            <p className="text-lg font-bold text-slate-900">
              ₹{analysis.current_nav?.toFixed(2) || 'N/A'}
            </p>
          </div>
          {analysis.risk_rating && (
            <Badge className={riskColors[analysis.risk_rating]}>
              {analysis.risk_rating} Risk
            </Badge>
          )}
        </div>

        {/* Analysis Summary */}
        {analysis.analysis_summary && (
          <div className="pt-2 border-t">
            <p className="text-xs font-medium text-slate-500 mb-1">Analysis Summary</p>
            <p className="text-sm text-slate-600 line-clamp-4">{analysis.analysis_summary}</p>
          </div>
        )}

        <div className="text-xs text-slate-400 pt-2 border-t">
          {analysis.analysis_date && new Date(analysis.analysis_date).toLocaleDateString('en-IN')}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MutualFundAnalysis() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRecommendation, setFilterRecommendation] = useState('all');

  const { data: analyses = [], isLoading } = useQuery({
    queryKey: ['mfAnalyses'],
    queryFn: () => base44.entities.MutualFundAnalysis.list('-analysis_date'),
  });

  const filteredAnalyses = analyses.filter(analysis => {
    const matchesSearch = 
      analysis.fund_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      analysis.scheme_code?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'all' || analysis.analysis_status === filterStatus;
    const matchesRec = filterRecommendation === 'all' || analysis.recommendation === filterRecommendation;
    return matchesSearch && matchesStatus && matchesRec;
  });

  const completedCount = analyses.filter(a => a.analysis_status === 'completed').length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <PiggyBank className="h-8 w-8 text-blue-600" />
            Mutual Fund Analysis
          </h1>
          <p className="text-slate-500 mt-1">
            {completedCount} of {analyses.length} funds analyzed
          </p>
        </div>

        {/* Filters */}
        <Card className="border-0 shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by fund name or scheme code..."
                  className="pl-10"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="all">All Status</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                </select>
                <select
                  value={filterRecommendation}
                  onChange={(e) => setFilterRecommendation(e.target.value)}
                  className="h-10 rounded-md border border-slate-200 px-3 text-sm"
                >
                  <option value="all">All Recommendations</option>
                  <option value="Highly Recommended">Highly Recommended</option>
                  <option value="Recommended">Recommended</option>
                  <option value="Neutral">Neutral</option>
                  <option value="Not Recommended">Not Recommended</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array(6).fill(0).map((_, i) => (
              <Card key={i} className="border-0 shadow-lg animate-pulse">
                <CardContent className="p-6">
                  <div className="h-6 w-48 bg-slate-200 rounded mb-2" />
                  <div className="h-4 w-24 bg-slate-200 rounded mb-4" />
                  <div className="grid grid-cols-3 gap-2">
                    <div className="h-16 bg-slate-100 rounded" />
                    <div className="h-16 bg-slate-100 rounded" />
                    <div className="h-16 bg-slate-100 rounded" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredAnalyses.length === 0 ? (
          <Card className="border-0 shadow-lg">
            <CardContent className="py-16 text-center">
              <PiggyBank className="h-16 w-16 mx-auto mb-4 text-slate-300" />
              <h3 className="text-lg font-semibold text-slate-700">No analyses found</h3>
              <p className="text-slate-500 mt-1">Run analysis from the Admin panel</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredAnalyses.map((analysis, index) => (
                <motion.div
                  key={analysis.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <MutualFundAnalysisCard analysis={analysis} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}