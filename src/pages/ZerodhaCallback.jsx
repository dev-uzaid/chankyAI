import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ZerodhaCallback() {
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState('processing');
  const [message, setMessage] = useState('Processing Zerodha authorization...');

  useEffect(() => {
    const handleCallback = async () => {
      const urlParams = new URLSearchParams(location.search);
      const requestToken = urlParams.get('request_token');
      const zerodhaStatus = urlParams.get('status');

      if (zerodhaStatus === 'error' || !requestToken) {
        setStatus('error');
        setMessage('Zerodha authorization failed or was cancelled. Missing required parameters.');
        return;
      }

      try {
        // Get current user instead of relying on state parameter from URL
        const user = await base44.auth.me();
        if (!user) {
          setStatus('error');
          setMessage('You must be logged in to authorize Zerodha.');
          return;
        }

        const response = await base44.functions.invoke('zerodha_auth_callback', {
          request_token: requestToken,
          status: zerodhaStatus,
          state: user.email
        });

        if (response.data && !response.data.error) {
          setStatus('success');
          setMessage('Zerodha account successfully linked! Redirecting to Admin Analysis...');
          setTimeout(() => navigate(createPageUrl('AdminAnalysis')), 3000);
        } else {
          setStatus('error');
          setMessage(`Zerodha authorization failed: ${response.data?.details || response.data?.error || 'Unknown error'}`);
        }
      } catch (error) {
        console.error('Error invoking zerodha_auth_callback:', error);
        setStatus('error');
        setMessage(`An unexpected error occurred: ${error.message}`);
      }
    };

    handleCallback();
  }, [location, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-100 p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className={cn(
            "flex items-center justify-center gap-2",
            status === 'success' ? 'text-green-600' :
            status === 'error' ? 'text-red-600' : 'text-indigo-600'
          )}>
            {status === 'processing' && <Loader2 className="h-6 w-6 animate-spin" />}
            {status === 'success' && <CheckCircle2 className="h-6 w-6" />}
            {status === 'error' && <XCircle className="h-6 w-6" />}
            {status === 'processing' ? 'Authorizing Zerodha' :
             status === 'success' ? 'Authorization Successful' : 'Authorization Failed'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-700 mt-2">{message}</p>
          {status === 'error' && (
            <button
              onClick={() => navigate(createPageUrl('AdminAnalysis'))}
              className="mt-4 text-sm text-indigo-600 hover:underline"
            >
              Go back to Admin Analysis
            </button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}