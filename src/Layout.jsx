import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard, TrendingUp, PiggyBank, Briefcase, BarChart3,
  Upload, Settings, Menu, X, ChevronRight, Clock, LogOut, User, Eye, PieChart, UserCog, PlusCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const navigation = [
  { name: 'Dashboard', href: 'Dashboard', icon: LayoutDashboard },
  { name: 'Watchlist', href: 'Watchlist', icon: TrendingUp },
  { name: 'Stock Master', href: 'StockMaster', icon: TrendingUp },
  { name: 'Mutual Fund Master', href: 'MutualFundMaster', icon: PiggyBank },
  { name: 'Portfolio Setup', href: 'PortfolioSetup', icon: UserCog },
  { name: 'Portfolio', href: 'Portfolio', icon: Briefcase },
  { name: 'Add Investment', href: 'AddInvestment', icon: PlusCircle },
  { name: 'Portfolio Manager', href: 'PortfolioManager', icon: PieChart },
  { name: 'Stock Analysis', href: 'StockAnalysis', icon: BarChart3 },
  { name: 'MF Analysis', href: 'MutualFundAnalysis', icon: BarChart3 },
  { name: 'Pending Stocks', href: 'PendingStocks', icon: Clock },
];

const adminNavigation = [
  { name: 'Bulk Upload', href: 'AdminUpload', icon: Upload },
  { name: 'Run Analysis', href: 'AdminAnalysis', icon: BarChart3 },
];

export default function Layout({ children, currentPageName }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const location = useLocation();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = await base44.auth.me();
        setUser(userData);
      } catch (e) {
        // Not logged in
      }
    };
    fetchUser();
  }, []);

  const handleLogout = () => {
    base44.auth.logout();
  };

  const isActivePage = (href) => {
    return currentPageName === href;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="flex items-center justify-between px-4 h-16">
          <div className="flex items-center gap-3">
            <img 
              src="/logo.png" 
              alt="ChanakyAI Logo" 
              className="w-10 h-10 rounded-xl object-cover"
            />
            <span className="font-bold text-lg text-slate-900">ChanakyAI</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          >
            {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-40 bg-black/50"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed top-0 left-0 z-50 h-full w-72 bg-white border-r border-slate-200 transition-transform duration-300",
        "lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-3 px-6 h-20 border-b border-slate-100">
            <img 
              src="/logo.png" 
              alt="ChanakyAI Logo" 
              className="w-11 h-11 rounded-xl object-cover shadow-lg"
            />
            <div>
              <span className="font-bold text-xl text-slate-900">ChanakyAI</span>
              <p className="text-xs text-slate-500">Indian Market Analysis</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto py-6 px-3">
            <div className="space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={createPageUrl(item.href)}
                  onClick={() => setIsSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                    isActivePage(item.href)
                      ? "bg-indigo-50 text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  <item.icon className={cn(
                    "h-5 w-5",
                    isActivePage(item.href) ? "text-indigo-600" : "text-slate-400"
                  )} />
                  {item.name}
                  {isActivePage(item.href) && (
                    <ChevronRight className="h-4 w-4 ml-auto text-indigo-400" />
                  )}
                </Link>
              ))}
            </div>

            {/* Admin Section */}
            {user?.role === 'admin' && (
              <div className="mt-8">
                <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Admin
                </p>
                <div className="space-y-1">
                  {adminNavigation.map((item) => (
                    <Link
                      key={item.name}
                      to={createPageUrl(item.href)}
                      onClick={() => setIsSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                        isActivePage(item.href)
                          ? "bg-purple-50 text-purple-700 shadow-sm"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <item.icon className={cn(
                        "h-5 w-5",
                        isActivePage(item.href) ? "text-purple-600" : "text-slate-400"
                      )} />
                      {item.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </nav>

          {/* User Profile */}
          {user && (
            <div className="p-4 border-t border-slate-100">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center">
                  <User className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{user.full_name || user.email}</p>
                  <Badge variant="outline" className="text-xs mt-0.5">
                    {user.role || 'user'}
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  className="text-slate-400 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className={cn(
        "min-h-screen transition-all duration-300",
        "lg:pl-72",
        "pt-16 lg:pt-0"
      )}>
        {children}
      </main>
    </div>
  );
}