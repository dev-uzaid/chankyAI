import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2, LinkIcon, RefreshCw, ArrowDownCircle, Activity,
  BarChart3, Play, CheckCircle2, XCircle, AlertTriangle
} from "lucide-react";
import AdminFundHouseReportsCard from '@/components/admin/AdminFundHouseReportsCard';

export default function AnalysisSelectionPanel({
  // Zerodha state
  needsAuth, isUserLoading, isTokenExpired, zerodhaTokens, handleZerodhaAuth,
  isFetchingInstruments, handleFetchInstruments,
  isFetchingData, handleGetData,
  // Historical
  historicalInterval, setHistoricalInterval,
  historicalDays, setHistoricalDays,
  isFetchingHistorical, handleFetchHistoricalData,
  isRunningTechnical, handleRunTechnicalAnalysis,
  currentBatchId, historicalJobs, refetchJobs,
  // Fundamental & Sentiment
  isRunning, analysisType, runAnalysis,
  completedCount, failedCount, currentStock, currentBatch, totalBatches,
  selectedStocks, stocks,
  // Fund house
}) {
  const selectedCount = selectedStocks.length;

  return (
    <div className="space-y-4 h-full overflow-y-auto pr-1">

      {/* 1. Zerodha Auth */}
      <Card className="border border-orange-200 bg-orange-50/60 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-4 bg-orange-100/50 rounded-t-xl border-b border-orange-200">
          <CardTitle className="text-orange-700 text-sm font-semibold flex items-center gap-2">
            <LinkIcon className="h-4 w-4" /> Zerodha Integration
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-3 px-4 pb-4 space-y-3">
          {/* Token status */}
          {zerodhaTokens.length > 0 && !isTokenExpired ? (
            <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
              <span>Authorized · Market data updates at 9:30 AM, 1:00 PM, 4:00 PM IST</span>
            </div>
          ) : (
            <div className={`flex items-center gap-2 text-xs rounded-lg px-3 py-2 ${isTokenExpired ? 'text-red-700 bg-red-50 border border-red-200' : 'text-orange-700 bg-orange-50 border border-orange-200'}`}>
              {isTokenExpired ? <XCircle className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
              <span>{isTokenExpired ? 'Token expired — please re-authorize.' : 'Not authorized — click Re-authorize.'}</span>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-orange-400 hover:bg-orange-500 text-white text-xs h-8"
              onClick={handleZerodhaAuth}
              disabled={isUserLoading}
            >
              {isUserLoading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <LinkIcon className="h-3 w-3 mr-1" />}
              {zerodhaTokens.length === 0 ? 'Authorize' : 'Re-authorize'} Zerodha
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="bg-white border-orange-300 text-orange-700 hover:bg-orange-50 text-xs h-8"
              onClick={handleFetchInstruments}
              disabled={isFetchingInstruments}
            >
              {isFetchingInstruments ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <RefreshCw className="h-3 w-3 mr-1" />}
              Sync Instruments
            </Button>
            <Button
              size="sm"
              className="bg-sky-400 hover:bg-sky-500 text-white text-xs h-8"
              onClick={handleGetData}
              disabled={isFetchingData || selectedCount === 0}
            >
              {isFetchingData ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <ArrowDownCircle className="h-3 w-3 mr-1" />}
              Get Quote {selectedCount > 0 ? `(${selectedCount})` : ''}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 2. Historical Chart Data + Technical Analysis */}
      <Card className="border border-indigo-200 bg-indigo-50/60 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-4 bg-indigo-100/50 rounded-t-xl border-b border-indigo-200">
          <CardTitle className="text-indigo-700 text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4" /> Historical Chart Data & Technical Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-3 px-4 pb-4 space-y-3">
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={historicalInterval} onValueChange={setHistoricalInterval}>
              <SelectTrigger className="w-28 bg-white border-indigo-300 text-indigo-700 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">Daily</SelectItem>
                <SelectItem value="60minute">60 Min</SelectItem>
                <SelectItem value="30minute">30 Min</SelectItem>
                <SelectItem value="15minute">15 Min</SelectItem>
                <SelectItem value="5minute">5 Min</SelectItem>
              </SelectContent>
            </Select>
            <Select value={historicalDays} onValueChange={setHistoricalDays}>
              <SelectTrigger className="w-28 bg-white border-indigo-300 text-indigo-700 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="90">90 days</SelectItem>
                <SelectItem value="180">180 days</SelectItem>
                <SelectItem value="365">1 year</SelectItem>
                <SelectItem value="730">2 years</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="bg-indigo-400 hover:bg-indigo-500 text-white text-xs h-8"
              onClick={handleFetchHistoricalData}
              disabled={isFetchingHistorical || selectedCount === 0}
            >
              {isFetchingHistorical ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <ArrowDownCircle className="h-3 w-3 mr-1" />}
              Fetch History {selectedCount > 0 ? `(${selectedCount})` : ''}
            </Button>
            <Button
              size="sm"
              className="bg-purple-400 hover:bg-purple-500 text-white text-xs h-8"
              onClick={handleRunTechnicalAnalysis}
              disabled={isRunningTechnical || selectedCount === 0}
            >
              {isRunningTechnical ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Activity className="h-3 w-3 mr-1" />}
              Technical Analysis {selectedCount > 0 ? `(${selectedCount})` : ''}
            </Button>
          </div>
          <p className="text-indigo-400 text-xs">Step 1: Fetch history → Step 2: Run technical analysis</p>

          {/* Historical Data Queue (shown inline when active) */}
          {currentBatchId && historicalJobs.length > 0 && (
            <div className="mt-2 border border-indigo-200 rounded-lg bg-white p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-indigo-600">Historical Data Queue</p>
                <Button variant="ghost" size="sm" onClick={refetchJobs} className="text-indigo-400 h-6 w-6 p-0">
                  <RefreshCw className="h-3 w-3" />
                </Button>
              </div>
              <div className="flex gap-3 text-xs mb-2">
                <span className="text-amber-600">Pending: <b>{historicalJobs.filter(j => j.status === 'pending').length}</b></span>
                <span className="text-blue-600">Processing: <b>{historicalJobs.filter(j => j.status === 'processing').length}</b></span>
                <span className="text-emerald-600">Done: <b>{historicalJobs.filter(j => j.status === 'done').length}</b></span>
                <span className="text-red-500">Failed: <b>{historicalJobs.filter(j => j.status === 'failed').length}</b></span>
              </div>
              <ScrollArea className="h-[120px]">
                <div className="space-y-1">
                  {historicalJobs.map(job => (
                    <div key={job.id} className="flex items-center justify-between text-xs py-0.5 px-1">
                      <span className="font-mono text-slate-700">{job.ticker}</span>
                      <div className="flex items-center gap-1.5">
                        {job.candles_saved && <span className="text-slate-400">{job.candles_saved} candles</span>}
                        <Badge className={`text-xs px-1.5 py-0 ${
                          job.status === 'done' ? 'bg-emerald-100 text-emerald-700' :
                          job.status === 'failed' ? 'bg-red-100 text-red-700' :
                          job.status === 'processing' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-500'
                        }`}>
                          {job.status === 'processing' && <Loader2 className="h-2 w-2 mr-0.5 animate-spin inline" />}
                          {job.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 3. Fund House Reports */}
      <div className="rounded-xl overflow-hidden border border-teal-200">
        <AdminFundHouseReportsCard stocks={stocks} selectedStockIds={selectedStocks} />
      </div>

      {/* 4. Fundamental Analysis */}
      <Card className="border border-blue-200 bg-blue-50/60 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-4 bg-blue-100/50 rounded-t-xl border-b border-blue-200">
          <CardTitle className="text-blue-700 text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4" /> Fundamental Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-3 px-4 pb-4">
          <Button
            className="w-full bg-blue-400 hover:bg-blue-500 text-white text-sm h-9"
            onClick={() => runAnalysis('fundamental')}
            disabled={isRunning || selectedCount === 0}
          >
            {isRunning && analysisType === 'fundamental' ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Running Fundamental...</>
            ) : (
              <><BarChart3 className="h-4 w-4 mr-2" />Run Fundamental Analysis {selectedCount > 0 ? `(${selectedCount})` : ''}</>
            )}
          </Button>
          {isRunning && analysisType === 'fundamental' && (
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-xs text-blue-600 mb-1">
                <span>Progress</span>
                <span>{Math.round((completedCount + failedCount) / selectedCount * 100)}%</span>
              </div>
              <Progress value={(completedCount + failedCount) / selectedCount * 100} className="h-1.5 bg-blue-100" />
              <div className="grid grid-cols-3 gap-2 text-center text-xs mt-2">
                <div className="bg-white rounded-lg p-2 border border-blue-100">
                  <p className="text-emerald-600 font-bold">{completedCount}</p>
                  <p className="text-slate-400">Done</p>
                </div>
                <div className="bg-white rounded-lg p-2 border border-blue-100">
                  <p className="text-red-500 font-bold">{failedCount}</p>
                  <p className="text-slate-400">Failed</p>
                </div>
                <div className="bg-white rounded-lg p-2 border border-blue-100">
                  <p className="text-blue-600 font-bold">{currentBatch}/{totalBatches}</p>
                  <p className="text-slate-400">Batch</p>
                </div>
              </div>
              {currentStock && (
                <p className="text-xs text-blue-500 truncate">Analyzing: {currentStock}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Sentiment Analysis */}
      <Card className="border border-pink-200 bg-pink-50/60 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-4 bg-pink-100/50 rounded-t-xl border-b border-pink-200">
          <CardTitle className="text-pink-700 text-sm font-semibold flex items-center gap-2">
            <Play className="h-4 w-4" /> Sentiment Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-3 px-4 pb-4">
          <Button
            className="w-full bg-pink-400 hover:bg-pink-500 text-white text-sm h-9"
            onClick={() => runAnalysis('sentiment')}
            disabled={isRunning || selectedCount === 0}
          >
            {isRunning && analysisType === 'sentiment' ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Running Sentiment...</>
            ) : (
              <><Play className="h-4 w-4 mr-2" />Run Sentiment Analysis {selectedCount > 0 ? `(${selectedCount})` : ''}</>
            )}
          </Button>
          {isRunning && analysisType === 'sentiment' && (
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-xs text-pink-600 mb-1">
                <span>Progress</span>
                <span>{Math.round((completedCount + failedCount) / selectedCount * 100)}%</span>
              </div>
              <Progress value={(completedCount + failedCount) / selectedCount * 100} className="h-1.5 bg-pink-100" />
              <div className="grid grid-cols-3 gap-2 text-center text-xs mt-2">
                <div className="bg-white rounded-lg p-2 border border-pink-100">
                  <p className="text-emerald-600 font-bold">{completedCount}</p>
                  <p className="text-slate-400">Done</p>
                </div>
                <div className="bg-white rounded-lg p-2 border border-pink-100">
                  <p className="text-red-500 font-bold">{failedCount}</p>
                  <p className="text-slate-400">Failed</p>
                </div>
                <div className="bg-white rounded-lg p-2 border border-pink-100">
                  <p className="text-pink-600 font-bold">{currentBatch}/{totalBatches}</p>
                  <p className="text-slate-400">Batch</p>
                </div>
              </div>
              {currentStock && (
                <p className="text-xs text-pink-500 truncate">Analyzing: {currentStock}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}