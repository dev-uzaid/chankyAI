import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AnalysisProgress({ 
  totalStocks, 
  completedCount, 
  inProgressCount,
  failedCount,
  currentBatch,
  totalBatches,
  currentStock,
  isRunning 
}) {
  const progressPercent = totalStocks > 0 ? (completedCount / totalStocks) * 100 : 0;

  return (
    <Card className="border-0 shadow-lg bg-gradient-to-br from-slate-900 to-slate-800 text-white">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-lg">
          <span className="flex items-center gap-2">
            <Activity className={cn("h-5 w-5", isRunning && "animate-pulse text-emerald-400")} />
            Analysis Progress
          </span>
          {isRunning && (
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">
              <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Running
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-slate-300">Overall Progress</span>
            <span className="font-mono font-bold">{completedCount}/{totalStocks}</span>
          </div>
          <div className="relative h-3 bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="absolute h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="p-3 bg-slate-700/50 rounded-lg text-center">
            <Clock className="h-5 w-5 text-slate-400 mx-auto mb-1" />
            <p className="text-2xl font-bold">{totalStocks - completedCount - inProgressCount - failedCount}</p>
            <p className="text-xs text-slate-400">Pending</p>
          </div>
          <div className="p-3 bg-blue-500/20 rounded-lg text-center">
            <Loader2 className={cn("h-5 w-5 text-blue-400 mx-auto mb-1", isRunning && "animate-spin")} />
            <p className="text-2xl font-bold text-blue-400">{inProgressCount}</p>
            <p className="text-xs text-blue-300">In Progress</p>
          </div>
          <div className="p-3 bg-emerald-500/20 rounded-lg text-center">
            <CheckCircle2 className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
            <p className="text-2xl font-bold text-emerald-400">{completedCount}</p>
            <p className="text-xs text-emerald-300">Completed</p>
          </div>
          <div className="p-3 bg-red-500/20 rounded-lg text-center">
            <XCircle className="h-5 w-5 text-red-400 mx-auto mb-1" />
            <p className="text-2xl font-bold text-red-400">{failedCount}</p>
            <p className="text-xs text-red-300">Failed</p>
          </div>
        </div>

        {isRunning && currentStock && (
          <div className="p-3 bg-slate-700/50 rounded-lg">
            <p className="text-xs text-slate-400 mb-1">Currently Analyzing</p>
            <p className="font-semibold text-emerald-400">{currentStock}</p>
            <p className="text-xs text-slate-500 mt-1">
              Batch {currentBatch} of {totalBatches}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}