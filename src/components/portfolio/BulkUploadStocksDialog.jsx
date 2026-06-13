import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { base44 } from '@/api/base44Client';
import { Loader2, Upload, Download } from 'lucide-react';
import OwnerSelector from '@/components/portfolio/OwnerSelector';

export default function BulkUploadStocksDialog({ isOpen, onOpenChange, onSuccess, owners = [], onAddOwner }) {
    const [csvInput, setCsvInput] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [uploadResults, setUploadResults] = useState(null);
    const [ownerName, setOwnerName] = useState('');

    const parseCsv = (csvText) => {
        const lines = csvText.trim().split('\n');
        if (lines.length === 0) return [];

        const headers = lines[0].split(',').map(h => h.trim());
        const requiredHeaders = ['ticker', 'name', 'quantity', 'purchase_price'];
        
        const missingHeaders = requiredHeaders.filter(rh => !headers.includes(rh));
        if (missingHeaders.length > 0) {
            toast.error(`Missing required headers: ${missingHeaders.join(', ')}`);
            return null;
        }

        const stocks = [];
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            if (values.length === headers.length) {
                const stock = {};
                headers.forEach((header, index) => {
                    stock[header] = values[index];
                });
                stocks.push(stock);
            }
        }
        return stocks;
    };

    const handleUpload = async () => {
        if (!csvInput) {
            toast.error('Please paste CSV data.');
            return;
        }

        setIsUploading(true);
        setUploadResults(null);

        const stocksToUpload = parseCsv(csvInput);
        if (!stocksToUpload || stocksToUpload.length === 0) {
            setIsUploading(false);
            return;
        }

        if (!ownerName) {
            toast.error('Please select or add a portfolio owner.');
            setIsUploading(false);
            return;
        }

        try {
            const response = await base44.functions.invoke('bulkUploadPortfolioStocks', { stocksData: stocksToUpload, ownerName });
            setUploadResults(response.data);
            if (response.data.status === 'success') {
                toast.success('Bulk upload completed!');
                onSuccess();
                setCsvInput('');
            } else {
                toast.error(`Upload failed: ${response.data.message || response.data.error}`);
            }
        } catch (error) {
            toast.error(`Error during upload: ${error.message}`);
        } finally {
            setIsUploading(false);
        }
    };

    const handleClose = () => {
        setCsvInput('');
        setUploadResults(null);
        setOwnerName('');
        onOpenChange(false);
    };

    const downloadTemplate = () => {
        const templateData = `ticker,name,quantity,purchase_price,purchase_date,notes
RELIANCE,Reliance Industries Ltd,25,2850.50,2024-01-15,Long term investment
TCS,Tata Consultancy Services,10,3500.00,2024-02-20,Blue chip stock
INFY,Infosys Ltd,15,1450.75,2024-03-10,IT sector`;

        const blob = new Blob([templateData], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'portfolio_stocks_template.csv';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Template downloaded!');
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Bulk Upload Stocks to Portfolio</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    {/* Owner Selection */}
                    <div className="grid gap-2">
                        <Label>Portfolio Owner <span className="text-red-500">*</span></Label>
                        <OwnerSelector
                            value={ownerName}
                            onChange={setOwnerName}
                            owners={owners}
                            onAddOwner={(name) => {
                                setOwnerName(name);
                                if (onAddOwner) onAddOwner(name);
                            }}
                            placeholder="Select owner for this batch"
                        />
                        <p className="text-xs text-slate-500">All imported stocks will be assigned to this owner.</p>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                            <p className="text-sm text-slate-600">
                                Paste CSV data with columns: ticker, name, quantity, purchase_price, purchase_date (optional), notes (optional)
                            </p>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={downloadTemplate}
                            className="gap-2 shrink-0"
                        >
                            <Download className="h-4 w-4" />
                            Download Template
                        </Button>
                    </div>
                    <p className="text-xs text-slate-500 font-mono bg-slate-50 p-2 rounded">
                        ticker,name,quantity,purchase_price,purchase_date,notes<br/>
                        TCS,Tata Consultancy Services,10,3500.50,2023-01-15,Long term
                    </p>
                    <div className="grid gap-2">
                        <Label htmlFor="csv-data">CSV Data</Label>
                        <Textarea
                            id="csv-data"
                            placeholder="Paste your CSV data here..."
                            rows={10}
                            value={csvInput}
                            onChange={(e) => setCsvInput(e.target.value)}
                            disabled={isUploading}
                        />
                    </div>
                    {uploadResults && (
                        <div className="mt-2 p-4 rounded-lg bg-slate-50 border">
                            <h3 className="font-semibold mb-2">Upload Summary</h3>
                            <div className="space-y-1 text-sm">
                                <p>✓ Added to portfolio: <span className="font-medium text-green-600">{uploadResults.successCount}</span></p>
                                <p>⚠ Pending review: <span className="font-medium text-orange-600">{uploadResults.pendingCount}</span></p>
                                <p>✗ Failed: <span className="font-medium text-red-600">{uploadResults.failedCount}</span></p>
                            </div>
                            {uploadResults.errors.length > 0 && (
                                <div className="mt-3">
                                    <p className="font-medium text-red-600 text-sm">Errors:</p>
                                    <ul className="list-disc list-inside text-xs text-red-500 max-h-20 overflow-y-auto mt-1">
                                        {uploadResults.errors.map((error, index) => (
                                            <li key={index}>{error}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {uploadResults.pendingStocks.length > 0 && (
                                <div className="mt-3">
                                    <p className="font-medium text-orange-600 text-sm">Pending Stocks (not in master data):</p>
                                    <ul className="list-disc list-inside text-xs text-orange-500 max-h-20 overflow-y-auto mt-1">
                                        {uploadResults.pendingStocks.map((stock, index) => (
                                            <li key={index}>{stock.ticker} - {stock.company_name}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <DialogFooter>
                    <Button 
                        onClick={handleUpload}
                        disabled={isUploading}
                        className="bg-emerald-600 hover:bg-emerald-700 gap-2"
                    >
                        {isUploading ? (
                            <><Loader2 className="h-4 w-4 animate-spin" /> Uploading...</>
                        ) : (
                            <><Upload className="h-4 w-4" /> Upload Stocks</>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}