import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (user?.role !== 'admin') {
            return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }

        const { stock_id, ticker, company_name, max_age_months = 3 } = await req.json();
        if (!stock_id || !ticker) {
            return Response.json({ error: 'Missing stock_id or ticker' }, { status: 400 });
        }

        // Calculate cutoff date based on max_age_months
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - max_age_months);
        const cutoffDateStr = cutoffDate.toISOString().slice(0, 10);

        // Step 1: Search the web for research reports
        const searchResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: `Search for recent analyst/brokerage research reports for the Indian stock "${ticker}" (${company_name || ''}). 
Find PDF links from fund houses, brokerages, and research firms like: Motilal Oswal, ICICI Securities, Kotak Securities, HDFC Securities, Axis Securities, Emkay, Edelweiss, Anand Rathi, Nomura, Goldman Sachs, Morgan Stanley, Jefferies, UBS, Citi, JM Financial, Nirmal Bang, Angel Broking, Sharekhan, Geojit, etc.

IMPORTANT: Only include reports published on or after ${cutoffDateStr} (within the last ${max_age_months} months). Ignore older reports.

Return up to 8 results as a JSON array. For each result, extract:
- pdf_url: Direct URL to the PDF (if available, otherwise the page URL)
- fund_house: Name of the brokerage/fund house
- report_title: Title of the report
- report_date: Date of report (YYYY-MM-DD format if possible)
- report_type: One of [Initiation, Update, Result Review, Sector Report, Annual Report, Other]
- recommendation: One of [Buy, Strong Buy, Outperform, Hold, Neutral, Underperform, Sell, Strong Sell] if mentioned
- target_price: Target price in INR as a number if mentioned

Only include results that are clearly analyst reports for this specific stock published within the last ${max_age_months} months. If no direct PDF is found, include page URLs.`,
            add_context_from_internet: true,
            response_json_schema: {
                type: 'object',
                properties: {
                    results: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                pdf_url: { type: 'string' },
                                fund_house: { type: 'string' },
                                report_title: { type: 'string' },
                                report_date: { type: 'string' },
                                report_type: { type: 'string' },
                                recommendation: { type: 'string' },
                                target_price: { type: 'number' }
                            }
                        }
                    }
                }
            }
        });

        const searchResults = searchResult?.results || [];

        if (searchResults.length === 0) {
            return Response.json({ status: 'success', processed: 0, skipped: 0, results: [], message: 'No reports found on the web for this stock.' });
        }

        // Step 2: Fetch existing reports for this stock to check duplicates
        const existingReports = await base44.asServiceRole.entities.FundHouseReport.filter({ stock_id });

        const validRecs = ['Buy', 'Strong Buy', 'Outperform', 'Hold', 'Neutral', 'Underperform', 'Sell', 'Strong Sell'];

        let processed = 0;
        let skipped = 0;
        const results = [];

        for (const found of searchResults) {
            if (!found.fund_house || !found.pdf_url) {
                skipped++;
                continue;
            }

            // Skip reports older than max_age_months
            if (found.report_date && found.report_date < cutoffDateStr) {
                console.log(`Skipping old report from ${found.report_date} (cutoff: ${cutoffDateStr})`);
                skipped++;
                continue;
            }

            // Normalize recommendation
            const rec = found.recommendation
                ? validRecs.find(r => (found.recommendation || '').toLowerCase().includes(r.toLowerCase())) || null
                : null;

            const reportTitle = found.report_title || `${found.fund_house} - ${found.report_type || 'Update'}`;

            // Check for duplicate based on report_title and fund_house
            const duplicate = existingReports.find(r =>
                r.fund_house?.toLowerCase() === found.fund_house?.toLowerCase() &&
                r.report_title?.toLowerCase() === reportTitle.toLowerCase()
            );

            // Try to download the PDF and upload to Base44 storage
            let pdfUrl = found.pdf_url;
            let extractedData = null;

            try {
                // Attempt to download the PDF
                const pdfResp = await fetch(found.pdf_url, {
                    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ResearchBot/1.0)' },
                    signal: AbortSignal.timeout(15000)
                });

                if (pdfResp.ok) {
                    const contentType = pdfResp.headers.get('content-type') || '';
                    const isPdf = contentType.includes('pdf') || found.pdf_url.toLowerCase().includes('.pdf');

                    if (isPdf) {
                        const pdfBuffer = await pdfResp.arrayBuffer();
                        const pdfBlob = new Blob([pdfBuffer], { type: 'application/pdf' });
                        const fileName = `${ticker}_${found.fund_house.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
                        const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

                        // Upload to Base44
                        const uploaded = await base44.asServiceRole.integrations.Core.UploadFile({ file: pdfFile });
                        pdfUrl = uploaded.file_url;

                        // Extract structured data from the uploaded PDF
                        try {
                            extractedData = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
                                file_url: pdfUrl,
                                json_schema: {
                                    type: 'object',
                                    properties: {
                                        summary: { type: 'string', description: 'A concise 3-5 sentence summary of the report' },
                                        recommendation: { type: 'string', description: 'Buy/Hold/Sell recommendation if mentioned' },
                                        target_price: { type: 'number', description: 'Target price in INR if mentioned' },
                                        report_title: { type: 'string', description: 'Full title of the report' },
                                        fund_house: { type: 'string', description: 'Name of the brokerage/fund house that published this report' },
                                        report_date: { type: 'string', description: 'Date of the report in YYYY-MM-DD format' },
                                        key_points: {
                                            type: 'array',
                                            items: { type: 'string' },
                                            description: 'Up to 6 key bullet points from the report'
                                        }
                                    }
                                }
                            });
                        } catch (e) {
                            console.warn('PDF extraction failed:', e.message);
                        }
                    }
                }
            } catch (e) {
                console.warn('PDF download failed, using original URL:', e.message);
            }

            const extracted = extractedData?.output || {};

            // Merge data: extracted PDF data takes priority over web search data
            const finalRec = extracted.recommendation
                ? validRecs.find(r => extracted.recommendation.toLowerCase().includes(r.toLowerCase())) || rec
                : rec;

            const finalData = {
                stock_id,
                ticker,
                fund_house: extracted.fund_house || found.fund_house,
                report_title: extracted.report_title || reportTitle,
                report_date: extracted.report_date || found.report_date || new Date().toISOString().slice(0, 10),
                report_type: found.report_type || 'Update',
                recommendation: finalRec,
                target_price: extracted.target_price || found.target_price || null,
                summary: extracted.summary || null,
                key_points: extracted.key_points || [],
                pdf_url: pdfUrl,
            };

            if (duplicate) {
                // Update existing record
                await base44.asServiceRole.entities.FundHouseReport.update(duplicate.id, finalData);
                results.push({ action: 'updated', id: duplicate.id, ticker, fund_house: finalData.fund_house, report_title: finalData.report_title });
            } else {
                // Create new record
                const created = await base44.asServiceRole.entities.FundHouseReport.create(finalData);
                results.push({ action: 'created', id: created.id, ticker, fund_house: finalData.fund_house, report_title: finalData.report_title });
                existingReports.push(created); // avoid duplicates within same batch
            }

            processed++;
        }

        return Response.json({ status: 'success', processed, skipped, results });

    } catch (error) {
        console.error('searchFundHouseReports error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});