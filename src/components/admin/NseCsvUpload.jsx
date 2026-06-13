import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from '@/api/base44Client';
import { toast } from "sonner";
import { Upload, Loader2, CheckCircle2, AlertCircle, FileText } from "lucide-react";
import { Alert } from "@/components/ui/alert";

export default function NseCsvUpload() {
    const [file, setFile] = useState(null);
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadResult, setUploadResult] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            if (!selectedFile.name.endsWith('.csv')) {
                toast.error('Please select a CSV file');
                return;
            }
            setFile(selectedFile);
            setUploadResult(null);
        }
    };

    const handleUpload = async () => {
        if (!file) {
            toast.error('Please select a file');
            return;
        }

        if (!date) {
            toast.error('Please select a date');
            return;
        }

        setIsUploading(true);
        setUploadResult(null);

        try {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const fileContent = e.target.result.split(',')[1]; // Get base64 content

                    const response = await base44.functions.invoke('processNseCsv', {
                        fileContent: fileContent,
                        date: date
                    });
                    
                    if (response.status === 200) {
                        setUploadResult(response.data);
                        toast.success(`Successfully processed ${response.data.success} stocks`);
                        setFile(null);
                        // Reset file input
                        document.getElementById('nse-file-input').value = '';
                    } else {
                        const errorMsg = response.data?.error || response.data?.debug || 'Upload failed';
                        toast.error(errorMsg);
                        setUploadResult({ status: 'error', error: errorMsg });
                    }
                } catch (innerError) {
                    const errorMsg = innerError.response?.data?.error || innerError.response?.data?.debug || innerError.message;
                    toast.error(`Upload failed: ${errorMsg}`);
                    setUploadResult({ status: 'error', error: errorMsg });
                } finally {
                    setIsUploading(false);
                }
            };
            reader.readAsDataURL(file);
        } catch (error) {
            toast.error(`Upload failed: ${error.message}`);
            setUploadResult({ status: 'error', error: error.message });
            setIsUploading(false);
        }
    };

    return (
        <Card className="border-0 shadow-xl bg-slate-800/50 backdrop-blur">
            <CardHeader>
                <CardTitle className="text-white text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5 text-green-400" />
                    Upload NSE Daily Data CSV
                </CardTitle>
                <CardDescription className="text-slate-400">
                    Upload daily stock data from NSE website (CSV format)
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="date" className="text-slate-300">
                        Data Date
                    </Label>
                    <Input
                        id="date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="bg-slate-700/50 border-slate-600 text-white"
                        disabled={isUploading}
                    />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="nse-file-input" className="text-slate-300">
                        CSV File
                    </Label>
                    <div className="flex gap-2">
                        <Input
                            id="nse-file-input"
                            type="file"
                            accept=".csv"
                            onChange={handleFileChange}
                            className="bg-slate-700/50 border-slate-600 text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700"
                            disabled={isUploading}
                        />
                    </div>
                    {file && (
                        <p className="text-sm text-slate-400 flex items-center gap-2">
                            <FileText className="h-4 w-4" />
                            {file.name} ({(file.size / 1024).toFixed(2)} KB)
                        </p>
                    )}
                </div>

                <Button
                    onClick={handleUpload}
                    disabled={!file || !date || isUploading}
                    className="w-full bg-green-600 hover:bg-green-700"
                >
                    {isUploading ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Processing CSV...
                        </>
                    ) : (
                        <>
                            <Upload className="h-4 w-4 mr-2" />
                            Upload & Process
                        </>
                    )}
                </Button>

                {uploadResult && (
                    <Alert className={uploadResult.status === 'success' ? 'bg-green-900/30 border-green-500/50' : 'bg-red-900/30 border-red-500/50'}>
                        <div className="flex items-start gap-3">
                            {uploadResult.status === 'success' ? (
                                <CheckCircle2 className="h-5 w-5 text-green-400 mt-0.5" />
                            ) : (
                                <AlertCircle className="h-5 w-5 text-red-400 mt-0.5" />
                            )}
                            <div className="flex-1">
                                <h4 className={`font-semibold ${uploadResult.status === 'success' ? 'text-green-300' : 'text-red-300'}`}>
                                    {uploadResult.status === 'success' ? 'Upload Successful' : 'Upload Failed'}
                                </h4>
                                {uploadResult.status === 'success' ? (
                                    <div className="mt-2 text-sm text-slate-300 space-y-1">
                                        <p>Date: {uploadResult.date}</p>
                                        <p>Successfully processed: {uploadResult.success} stocks</p>
                                        {uploadResult.failed > 0 && (
                                            <p className="text-yellow-400">Failed: {uploadResult.failed} stocks</p>
                                        )}
                                        {uploadResult.errors && uploadResult.errors.length > 0 && (
                                            <div className="mt-2">
                                                <p className="font-medium text-yellow-400">Errors:</p>
                                                <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5">
                                                    {uploadResult.errors.map((error, idx) => (
                                                        <li key={idx}>{error}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="mt-1 text-sm text-red-300">{uploadResult.error}</p>
                                )}
                            </div>
                        </div>
                    </Alert>
                )}

                <div className="text-xs text-slate-400 space-y-1 mt-4 p-3 bg-slate-700/30 rounded-lg">
                    <p className="font-semibold text-slate-300">Expected CSV Format:</p>
                    <p>• Must contain headers: SYMBOL, OPEN, HIGH, LOW, LTP/CLOSE</p>
                    <p>• Optional: Volume, %CHNG, 52W H, 52W L, 30D, 365D, P/E</p>
                    <p>• Stock tickers must exist in Stock Master</p>
                </div>
            </CardContent>
        </Card>
    );
}