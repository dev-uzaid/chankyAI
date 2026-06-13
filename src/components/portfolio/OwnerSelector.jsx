import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { ChevronDown, Users, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * OwnerSelector
 *
 * Single-select mode (default for Add Investment forms):
 *   value: string (owner_name)
 *   onChange: (ownerName: string) => void
 *   singleSelect: true
 *
 * Multi-select mode (Portfolio filter):
 *   value: string[]  (empty array = all owners)
 *   onChange: (ownerNames: string[]) => void
 *   allowAll: true
 */
export default function OwnerSelector({
    value,
    onChange,
    owners = [],
    placeholder = "Select owner",
    allowAll = false,
    singleSelect = false,
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    const normalizedOwners = useMemo(() =>
        owners.map(o => typeof o === 'string' ? { owner_name: o, broker_name: null } : o),
        [owners]
    );

    // ── Multi-select helpers ──────────────────────────────────────────────────
    const selectedArr = useMemo(() => {
        if (singleSelect) return [];
        return Array.isArray(value) ? value : (value === 'all' || value === '' ? [] : [value]);
    }, [singleSelect, value]);

    const allSelected = !singleSelect && (selectedArr.length === 0 || selectedArr.length === normalizedOwners.length);

    // ── Click-outside ────────────────────────────────────────────────────────
    useEffect(() => {
        const handleClick = (e) => {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', handleClick);
        return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    // ── Handlers ─────────────────────────────────────────────────────────────
    const handleSingleSelect = (ownerName) => {
        onChange(ownerName);
        setOpen(false);
    };

    const toggleOwner = (ownerName) => {
        const next = selectedArr.includes(ownerName)
            ? selectedArr.filter(o => o !== ownerName)
            : [...selectedArr, ownerName];
        onChange(next.length === normalizedOwners.length ? [] : next);
    };

    // ── Label ─────────────────────────────────────────────────────────────────
    const triggerLabel = () => {
        if (singleSelect) {
            if (!value) return placeholder;
            const o = normalizedOwners.find(o => o.owner_name === value);
            return o ? `${o.owner_name}${o.broker_name ? ` (${o.broker_name})` : ''}` : value;
        }
        if (allSelected || selectedArr.length === 0) return 'All Owners';
        if (selectedArr.length === 1) {
            const o = normalizedOwners.find(o => o.owner_name === selectedArr[0]);
            return o ? `${o.owner_name}${o.broker_name ? ` (${o.broker_name})` : ''}` : selectedArr[0];
        }
        return `${selectedArr.length} owners selected`;
    };

    return (
        <div className="relative" ref={ref}>
            <Button
                variant="outline"
                className="min-w-[200px] w-full justify-between gap-2 h-9 text-sm font-normal"
                onClick={() => setOpen(o => !o)}
                type="button"
            >
                <span className="flex items-center gap-2 truncate">
                    <Users className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className={cn("truncate", !value && singleSelect && "text-slate-400")}>{triggerLabel()}</span>
                </span>
                <ChevronDown className={cn("h-4 w-4 text-slate-400 shrink-0 transition-transform", open && "rotate-180")} />
            </Button>

            {open && (
                <div className="absolute z-50 mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                    {/* Multi-select: "All Owners" option */}
                    {!singleSelect && allowAll && (
                        <div
                            className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer border-b border-slate-100"
                            onClick={() => onChange([])}
                        >
                            <span className={cn(
                                "h-4 w-4 rounded border flex items-center justify-center shrink-0",
                                allSelected ? "bg-indigo-600 border-indigo-600" : "border-slate-300"
                            )}>
                                {allSelected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                            </span>
                            <span className="text-sm font-medium text-slate-700">All Owners (Consolidated)</span>
                        </div>
                    )}

                    <div className="max-h-60 overflow-y-auto">
                        {normalizedOwners.length === 0 && (
                            <p className="px-4 py-3 text-sm text-slate-400">No owners configured.</p>
                        )}
                        {normalizedOwners.map(owner => {
                            const checked = singleSelect
                                ? value === owner.owner_name
                                : (allSelected || selectedArr.includes(owner.owner_name));

                            return (
                                <div
                                    key={owner.owner_name}
                                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 cursor-pointer"
                                    onClick={() => singleSelect ? handleSingleSelect(owner.owner_name) : toggleOwner(owner.owner_name)}
                                >
                                    <span className={cn(
                                        "flex items-center justify-center shrink-0",
                                        singleSelect
                                            ? "h-4 w-4 rounded-full border-2 " + (checked ? "border-indigo-600 bg-indigo-600" : "border-slate-300")
                                            : "h-4 w-4 rounded border " + (checked ? "bg-indigo-600 border-indigo-600" : "border-slate-300")
                                    )}>
                                        {singleSelect
                                            ? checked && <span className="h-1.5 w-1.5 rounded-full bg-white block" />
                                            : checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />
                                        }
                                    </span>
                                    <span className="text-sm leading-tight">
                                        <span className="font-medium text-slate-800">{owner.owner_name}</span>
                                        {owner.broker_name && (
                                            <span className="text-slate-500 ml-1">({owner.broker_name})</span>
                                        )}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}