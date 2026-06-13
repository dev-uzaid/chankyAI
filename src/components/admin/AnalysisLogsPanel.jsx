import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function AnalysisLogsPanel({ analysisLogs }) {
  return (
    <Card className="border border-emerald-200 bg-emerald-50/60 shadow-sm h-full flex flex-col">
      <CardHeader className="pb-3 pt-4 px-4 bg-emerald-100/50 rounded-t-xl border-b border-emerald-200">
        <CardTitle className="text-emerald-700 text-base font-semibold flex items-center gap-2">
          <ArrowRight className="h-4 w-4" /> Analysis Logs
        </CardTitle>
        <p className="text-emerald-500 text-xs mt-0.5">Real-time logs from all analysis operations</p>
      </CardHeader>
      <CardContent className="flex-1 pt-3 px-4 pb-4 overflow-hidden">
        <ScrollArea className="h-[calc(100vh-240px)] font-mono">
          <div className="space-y-1 pr-2">
            {analysisLogs.length === 0 ? (
              <div className="text-center py-16 text-emerald-300">
                <ArrowRight className="h-8 w-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">Logs will appear here when analysis starts...</p>
              </div>
            ) : (
              analysisLogs.map((log, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`py-0.5 text-xs leading-relaxed ${
                    log.type === 'error' ? 'text-red-500' :
                    log.type === 'success' ? 'text-emerald-600' :
                    'text-slate-500'
                  }`}
                >
                  <span className="text-slate-400 mr-1.5">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  {log.message}
                </motion.div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}