import React, { useState } from 'react';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Briefcase, ChevronDown, ChevronRight, AlertCircle, Trash2, Users, TrendingUp, TrendingDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function ConsolidatedPortfolioTable({ items, isLoading, onDelete, currentPriceMap = {} }) {
  const [expandedRows, setExpandedRows] = useState({});

  const formatCurrency = (value) => {
    if (value == null) return '-';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatPct = (value) => {
    if (value == null) return '-';
    const sign = value >= 0 ? '+' : '';
    return `${sign}${value.toFixed(2)}%`;
  };

  // Group by ticker_or_code
  const consolidated = items.reduce((acc, item) => {
    const key = item.ticker_or_code;
    if (!acc[key]) {
      acc[key] = {
        ticker_or_code: item.ticker_or_code,
        name: item.name,
        item_type: item.item_type,
        is_from_master: item.is_from_master,
        holdings: [],
      };
    }
    acc[key].holdings.push(item);
    return acc;
  }, {});

  const consolidatedList = Object.values(consolidated).sort((a, b) =>
    a.ticker_or_code.localeCompare(b.ticker_or_code)
  );

  const getTotalQty = (holdings) => holdings.reduce((s, h) => s + (h.quantity || 0), 0);
  const getTotalInvested = (holdings) => holdings.reduce((s, h) => s + ((h.quantity || 0) * (h.purchase_price || 0)), 0);
  const getAvgPrice = (holdings) => {
    const totalQty = getTotalQty(holdings);
    const totalCost = getTotalInvested(holdings);
    return totalQty > 0 ? totalCost / totalQty : 0;
  };

  const toggleRow = (key) => setExpandedRows(prev => ({ ...prev, [key]: !prev[key] }));

  const ownerColors = [
    'bg-indigo-50 text-indigo-700 border-indigo-200',
    'bg-emerald-50 text-emerald-700 border-emerald-200',
    'bg-amber-50 text-amber-700 border-amber-200',
    'bg-pink-50 text-pink-700 border-pink-200',
    'bg-cyan-50 text-cyan-700 border-cyan-200',
  ];

  const allOwners = [...new Set(items.map(i => i.owner_name || 'Self'))];
  const ownerColorMap = {};
  allOwners.forEach((o, idx) => { ownerColorMap[o] = ownerColors[idx % ownerColors.length]; });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array(4).fill(0).map((_, i) => (
          <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
        ))}
      </div>
    );
  }

  if (consolidatedList.length === 0) {
    return (
      <div className="text-center py-16">
        <Briefcase className="h-12 w-12 mx-auto mb-3 text-slate-300" />
        <p className="text-slate-500">No items in portfolio</p>
        <p className="text-sm text-slate-400 mt-1">Add stocks or mutual funds to get started</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="bg-slate-50">
            <TableHead className="w-8"></TableHead>
            <TableHead>Ticker/Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead className="text-right">Total Qty</TableHead>
            <TableHead className="text-right">Avg. Price</TableHead>
            <TableHead className="text-right">Invested</TableHead>
            <TableHead className="text-right">Curr. Price</TableHead>
            <TableHead className="text-right">Curr. Value</TableHead>
            <TableHead className="text-right">P&amp;L</TableHead>
            <TableHead className="text-right">P&amp;L %</TableHead>
            <TableHead>Holders</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {consolidatedList.map((scrip) => {
            const isExpanded = !!expandedRows[scrip.ticker_or_code];
            const totalQty = getTotalQty(scrip.holdings);
            const totalInvested = getTotalInvested(scrip.holdings);
            const avgPrice = getAvgPrice(scrip.holdings);

            const currentPrice = scrip.item_type === 'stock'
              ? currentPriceMap[scrip.ticker_or_code] || null
              : null;
            const currentValue = currentPrice != null ? totalQty * currentPrice : null;
            const pnl = currentValue != null ? currentValue - totalInvested : null;
            const pnlPct = pnl != null && totalInvested > 0 ? (pnl / totalInvested) * 100 : null;
            const isPositive = pnl != null ? pnl >= 0 : null;

            return (
              <React.Fragment key={scrip.ticker_or_code}>
                <TableRow
                  className="cursor-pointer hover:bg-slate-50 border-b"
                  onClick={() => toggleRow(scrip.ticker_or_code)}
                >
                  <TableCell>
                    {isExpanded
                      ? <ChevronDown className="h-4 w-4 text-slate-400" />
                      : <ChevronRight className="h-4 w-4 text-slate-400" />
                    }
                  </TableCell>
                  <TableCell className="font-bold text-slate-800">
                    <div className="flex items-center gap-1">
                      {scrip.ticker_or_code}
                      {!scrip.is_from_master && (
                        <AlertCircle className="h-4 w-4 text-amber-500" title="Not in master data" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium text-slate-700 max-w-xs truncate">{scrip.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={scrip.item_type === 'stock'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                      }
                    >
                      {scrip.item_type === 'stock' ? 'Stock' : 'MF'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold">{totalQty || '-'}</TableCell>
                  <TableCell className="text-right">{formatCurrency(avgPrice)}</TableCell>
                  <TableCell className="text-right font-semibold text-slate-700">{formatCurrency(totalInvested)}</TableCell>
                  <TableCell className="text-right text-slate-600">
                    {currentPrice != null ? formatCurrency(currentPrice) : <span className="text-slate-300">—</span>}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-slate-800">
                    {currentValue != null ? formatCurrency(currentValue) : <span className="text-slate-300">—</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    {pnl != null ? (
                      <span className={`flex items-center justify-end gap-1 font-semibold text-sm ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                        {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {isPositive ? '+' : ''}{formatCurrency(pnl)}
                      </span>
                    ) : <span className="text-slate-300">—</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    {pnlPct != null ? (
                      <span className={`font-semibold text-sm ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                        {formatPct(pnlPct)}
                      </span>
                    ) : <span className="text-slate-300">—</span>}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {[...new Set(scrip.holdings.map(h => h.owner_name || 'Self'))].map(owner => (
                        <Badge key={owner} variant="outline" className={`text-xs ${ownerColorMap[owner]}`}>
                          {owner}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>

                {/* Expanded: per-owner breakdown */}
                <AnimatePresence>
                  {isExpanded && scrip.holdings.map((holding, idx) => {
                    const hCurrentPrice = scrip.item_type === 'stock' ? currentPriceMap[scrip.ticker_or_code] || null : null;
                    const hCurrentValue = hCurrentPrice != null ? (holding.quantity || 0) * hCurrentPrice : null;
                    const hInvested = (holding.quantity || 0) * (holding.purchase_price || 0);
                    const hPnl = hCurrentValue != null ? hCurrentValue - hInvested : null;
                    const hPnlPct = hPnl != null && hInvested > 0 ? (hPnl / hInvested) * 100 : null;
                    const hPositive = hPnl != null ? hPnl >= 0 : null;

                    return (
                      <motion.tr
                        key={holding.id}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ delay: idx * 0.03 }}
                        className="bg-slate-50/70 border-b border-dashed border-slate-200"
                      >
                        <TableCell></TableCell>
                        <TableCell colSpan={1}>
                          <div className="flex items-center gap-2 pl-4">
                            <Users className="h-3.5 w-3.5 text-slate-400" />
                            <Badge variant="outline" className={`text-xs ${ownerColorMap[holding.owner_name || 'Self']}`}>
                              {holding.owner_name || 'Self'}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-500 text-sm">
                          {holding.purchase_date
                            ? new Date(holding.purchase_date).toLocaleDateString('en-IN')
                            : '-'}
                        </TableCell>
                        <TableCell></TableCell>
                        <TableCell className="text-right font-mono text-slate-600">{holding.quantity || '-'}</TableCell>
                        <TableCell className="text-right text-slate-600">{formatCurrency(holding.purchase_price)}</TableCell>
                        <TableCell className="text-right text-slate-600">{formatCurrency(hInvested)}</TableCell>
                        <TableCell className="text-right text-slate-500">
                          {hCurrentPrice != null ? formatCurrency(hCurrentPrice) : <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="text-right text-slate-600">
                          {hCurrentValue != null ? formatCurrency(hCurrentValue) : <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          {hPnl != null ? (
                            <span className={`font-semibold text-xs ${hPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                              {hPositive ? '+' : ''}{formatCurrency(hPnl)}
                            </span>
                          ) : <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          {hPnlPct != null ? (
                            <span className={`font-semibold text-xs ${hPositive ? 'text-emerald-600' : 'text-red-500'}`}>
                              {formatPct(hPnlPct)}
                            </span>
                          ) : <span className="text-slate-300">—</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => { e.stopPropagation(); onDelete(holding.id); }}
                            className="h-7 w-7 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </Button>
                        </TableCell>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </React.Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}