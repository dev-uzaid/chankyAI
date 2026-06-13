import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // Accept parameters from function invocation payload
        const payload = await req.json();
        const requestToken = payload.request_token;
        const status = payload.status;
        const state = payload.state; // User email from authorization

        if (status === 'error' || !requestToken || !state) {
            console.error('Missing required parameters for Zerodha callback:', { status, requestToken, state });
            return Response.json({
                error: 'Authorization failed',
                details: 'Missing required parameters'
            }, { status: 400 });
        }

        const apiKey = Deno.env.get("API_key_zerodha");
        const apiSecret = Deno.env.get("ZERODHA_API_SECRET");

        if (!apiKey || !apiSecret) {
            console.error('Zerodha API keys not set. API_key_zerodha:', apiKey ? 'set' : 'not set', ', ZERODHA_API_SECRET:', apiSecret ? 'set' : 'not set');
            return Response.json({
                error: 'Zerodha API keys not configured',
                details: 'Please set API_key_zerodha and ZERODHA_API_SECRET in your app secrets.'
            }, { status: 500 });
        }

        console.log('Request Token:', requestToken);
        console.log('API Key:', apiKey);

        // Generate session using request token - using Web Crypto API
        const data = apiKey + requestToken + apiSecret;
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);
        const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const checksum = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

        console.log('Checksum:', checksum);
        console.log('Attempting to fetch session token from Zerodha...');

        const response = await fetch('https://api.kite.trade/session/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'X-Kite-Version': '3'
            },
            body: new URLSearchParams({
                api_key: apiKey,
                request_token: requestToken,
                checksum: checksum
            })
        });

        const responseData = await response.json();

        console.log('Zerodha API response status:', response.status);
        console.log('Zerodha API response body:', JSON.stringify(responseData));

        if (!response.ok || !responseData.data?.access_token) {
            return Response.json({ error: 'Failed to get access token', details: responseData }, { status: 400 });
        }

        // Store access token in database (using service role, linked to user from state)
        try {
            console.log(`Attempting to filter existing Zerodha tokens for user: ${state}`);
            const existingTokens = await base44.asServiceRole.entities.ZerodhaToken.filter({ created_by: state });
            console.log(`Found existing tokens: ${existingTokens.length}`);

            const tokenData = {
                access_token: responseData.data.access_token,
                user_id: responseData.data.user_id,
                token_expiry: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
                created_by: state // Associate with the user who initiated authorization
            };

            if (existingTokens.length > 0) {
                console.log(`Updating existing Zerodha token with ID: ${existingTokens[0].id}`);
                await base44.asServiceRole.entities.ZerodhaToken.update(existingTokens[0].id, tokenData);
            } else {
                console.log('Creating new Zerodha token.');
                await base44.asServiceRole.entities.ZerodhaToken.create(tokenData);
            }
            console.log('Zerodha token stored successfully.');

        } catch (dbError) {
            console.error('Error storing Zerodha token in database:', dbError);
            return Response.json({ error: 'Failed to store Zerodha token', details: dbError.message }, { status: 500 });
        }

        return Response.json({
            success: true,
            message: 'Zerodha account successfully linked'
        });

    } catch (error) {
        console.error('Unhandled error in zerodha_auth_callback:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});