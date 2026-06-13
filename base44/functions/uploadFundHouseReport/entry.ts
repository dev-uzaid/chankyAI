import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (user?.role !== 'admin') {
            return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
        }

        const formData = await req.formData();
        const file = formData.get('file');
        const stockId = formData.get('stock_id');
        const ticker = formData.get('ticker');
        const fundHouse = formData.get('fund_house');
        const reportTitle = formData.get('report_title') || '';
        const reportDate = formData.get('report_date') || new Date().toISOString().slice(0, 10);
        const reportType = formData.get('report_type') || 'Update';

        if (!file || !stockId || !ticker || !fundHouse) {
            return Response.json({ error: 'Missing required fields: file, stock_id, ticker, fund_house' }, { status: 400 });
        }

        // Upload PDF
        const uploadedFile = await base44.asServiceRole.integrations.Core.UploadFile({ file });
        const pdfUrl = uploadedFile.file_url;

        // Extract text content from PDF for summarization
        let extractedData = null;
        try {
            extractedData = await base44.asServiceRole.integrations.Core.ExtractDataFromUploadedFile({
                file_url: pdfUrl,
                json_schema: {
                    type: 'object',
                    properties: {
                        summary: { type: 'string', description: 'A concise 3-5 sentence summary of the report' },
                        recommendation: { type: 'string', description: 'Buy/Hold/Sell recommendation if mentioned' },
                        target_price: { type: 'number', description: 'Target price in INR if mentioned' },
                        key_points: {
                            type: 'array',
                            items: { type: 'string' },
                            description: 'Up to 6 key bullet points from the report'
                        }
                    }
                }
            });
        } catch (e) {
            console.warn('Failed to extract data from PDF:', e.message);
        }

        const output = extractedData?.output || {};

        // Normalize recommendation
        const validRecs = ['Buy', 'Strong Buy', 'Outperform', 'Hold', 'Neutral', 'Underperform', 'Sell', 'Strong Sell'];
        const rec = validRecs.find(r => (output.recommendation || '').toLowerCase().includes(r.toLowerCase())) || null;

        // Save report record
        const report = await base44.asServiceRole.entities.FundHouseReport.create({
            stock_id: stockId,
            ticker,
            fund_house: fundHouse,
            report_title: reportTitle || `${fundHouse} - ${reportType}`,
            report_date: reportDate,
            report_type: reportType,
            recommendation: rec,
            target_price: output.target_price || null,
            summary: output.summary || null,
            key_points: output.key_points || [],
            pdf_url: pdfUrl,
        });

        return Response.json({ status: 'success', report });

    } catch (error) {
        console.error('uploadFundHouseReport error:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});