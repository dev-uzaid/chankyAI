import React, { useState, useEffect, useRef } from 'react';
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Search, X, Loader2 } from "lucide-react";

export default function SearchableSelect({ 
  items = [], 
  onSelect, 
  placeholder = "Search...",
  displayKey = "name",
  secondaryKey = null,
  isLoading = false,
  value = null,
  onClear = null
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [filteredItems, setFilteredItems] = useState([]);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (query.length > 0) {
      const filtered = items.filter(item => {
        const primary = item[displayKey]?.toLowerCase() || '';
        const secondary = secondaryKey ? (item[secondaryKey]?.toLowerCase() || '') : '';
        const searchTerm = query.toLowerCase();
        return primary.includes(searchTerm) || secondary.includes(searchTerm);
      });
      setFilteredItems(filtered.slice(0, 20));
      setIsOpen(true);
    } else {
      setFilteredItems([]);
      setIsOpen(false);
    }
  }, [query, items, displayKey, secondaryKey]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item) => {
    onSelect(item);
    setQuery('');
    setIsOpen(false);
  };

  const handleClear = () => {
    if (onClear) onClear();
    setQuery('');
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        {value ? (
          <div className="flex items-center justify-between w-full px-3 py-2 pl-10 border rounded-lg bg-slate-50">
            <span className="text-sm font-medium">{value[displayKey]}</span>
            {secondaryKey && value[secondaryKey] && (
              <span className="text-xs text-slate-500 ml-2">({value[secondaryKey]})</span>
            )}
            <button onClick={handleClear} className="ml-2 text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="pl-10 pr-4"
          />
        )}
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 animate-spin" />
        )}
      </div>

      {isOpen && filteredItems.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-auto">
          {filteredItems.map((item, index) => (
            <button
              key={item.id || index}
              onClick={() => handleSelect(item)}
              className={cn(
                "w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors",
                "border-b border-slate-100 last:border-b-0"
              )}
            >
              <div className="font-medium text-sm text-slate-900">{item[displayKey]}</div>
              {secondaryKey && item[secondaryKey] && (
                <div className="text-xs text-slate-500 mt-0.5">{item[secondaryKey]}</div>
              )}
            </button>
          ))}
        </div>
      )}

      {isOpen && query.length > 0 && filteredItems.length === 0 && !isLoading && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg p-4">
          <p className="text-sm text-slate-500 text-center">No results found</p>
        </div>
      )}
    </div>
  );
}