import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Eye, Briefcase, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

export default function SelectStocksPanel({
  stocks, selectedStocks, toggleStock, toggleSelectAll,
  selectWatchlistStocks, selectPortfolioStocks,
  searchQuery, setSearchQuery, stocksLoading,
  analyzedTickers, watchlistItems, portfolioItems
}) {
  const filteredStocks = stocks.filter(stock => {
    const query = searchQuery.toLowerCase();
    return stock.ticker.toLowerCase().includes(query) ||
           stock.company_name.toLowerCase().includes(query);
  });

  return (
    <Card className="border border-violet-200 bg-violet-50/60 shadow-sm h-full flex flex-col">
      <CardHeader className="pb-3 bg-violet-100/60 rounded-t-xl border-b border-violet-200">
        <div className="flex items-center justify-between mb-2">
          <CardTitle className="text-violet-800 text-base font-semibold">Select Stocks</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSelectAll}
            className="text-violet-600 hover:text-violet-800 hover:bg-violet-200 text-xs"
          >
            {selectedStocks.length === stocks.length ? 'Deselect All' : 'Select All'}
          </Button>
        </div>
        <div className="flex gap-2 mb-2">
          <Button
            variant="outline"
            size="sm"
            onClick={selectWatchlistStocks}
            disabled={watchlistItems.length === 0}
            className="flex-1 bg-white border-violet-300 text-violet-700 hover:bg-violet-100 text-xs"
          >
            <Eye className="h-3 w-3 mr-1" />
            Watchlist ({new Set(watchlistItems.map(i => i.stock_id)).size})
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={selectPortfolioStocks}
            disabled={portfolioItems.filter(i => i.item_type === 'stock').length === 0}
            className="flex-1 bg-white border-violet-300 text-violet-700 hover:bg-violet-100 text-xs"
          >
            <Briefcase className="h-3 w-3 mr-1" />
            Portfolio ({portfolioItems.filter(i => i.item_type === 'stock').length})
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-violet-400" />
          <Input
            placeholder="Search ticker or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-white border-violet-300 text-slate-700 placeholder:text-violet-300 text-sm h-8"
          />
        </div>
        <CardDescription className="text-violet-500 text-xs mt-1">
          {selectedStocks.length} of {stocks.length} selected
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden pt-3 px-3 pb-3">
        <ScrollArea className="h-[calc(100vh-340px)]">
          <div className="space-y-1.5 pr-2">
            {stocksLoading ? (
              Array(6).fill(0).map((_, i) => (
                <div key={i} className="h-11 bg-violet-100 rounded-lg animate-pulse" />
              ))
            ) : filteredStocks.length === 0 ? (
              <div className="text-center py-10 text-violet-400">
                <p className="text-sm">{searchQuery ? 'No stocks found' : 'Upload stocks first'}</p>
              </div>
            ) : (
              filteredStocks.map(stock => (
                <motion.div
                  key={stock.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors ${
                    selectedStocks.includes(stock.id)
                      ? 'bg-violet-200/80 border border-violet-400/50'
                      : 'bg-white hover:bg-violet-100/70 border border-transparent'
                  }`}
                  onClick={() => toggleStock(stock.id)}
                >
                  <Checkbox
                    checked={selectedStocks.includes(stock.id)}
                    className="border-violet-400 data-[state=checked]:bg-violet-500 data-[state=checked]:border-violet-500"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm">{stock.ticker}</p>
                    <p className="text-xs text-slate-500 truncate">{stock.company_name}</p>
                  </div>
                  {analyzedTickers.includes(stock.ticker) && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
                  )}
                </motion.div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}