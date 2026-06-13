import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { toast } from "sonner";
import { BarChart3 } from "lucide-react";
import SelectStocksPanel from '@/components/admin/SelectStocksPanel';
import AnalysisSelectionPanel from '@/components/admin/AnalysisSelectionPanel';
import AnalysisLogsPanel from '@/components/admin/AnalysisLogsPanel';

const BATCH_SIZE = 5;

export default function AdminAnalysis() {
  const queryClient = useQueryClient();
  const [selectedStocks, setSelectedStocks] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [analysisType, setAnalysisType] = useState('');
  const [currentBatch, setCurrentBatch] = useState(0);
  const [totalBatches, setTotalBatches] = useState(0);
  const [currentStock, setCurrentStock] = useState('');
  const [analysisLogs, setAnalysisLogs] = useState([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [isUserLoading, setIsUserLoading] = useState(true); // Added state
  const [isFetchingData, setIsFetchingData] = useState(false);
  const [isFetchingInstruments, setIsFetchingInstruments] = useState(false);
  const [isFetchingHistorical, setIsFetchingHistorical] = useState(false);
  const [isRunningTechnical, setIsRunningTechnical] = useState(false);
  const [historicalInterval, setHistoricalInterval] = useState('day');
  const [historicalDays, setHistoricalDays] = useState('365');
  const [currentBatchId, setCurrentBatchId] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = await base44.auth.me();
        setCurrentUser(userData);
      } catch (e) {
        console.error('Failed to fetch user:', e);
      } finally {
        setIsUserLoading(false); // Set to false in finally block
      }
    };
    fetchUser();
  }, []);

  const { data: zerodhaTokens = [] } = useQuery({
    queryKey: ['zerodhaTokens'],
    queryFn: () => base44.entities.ZerodhaToken.list(),
    refetchInterval: 60000,
  });

  // Sort tokens by created_date descending to get the latest token
  const latestToken = zerodhaTokens.length > 0 
    ? [...zerodhaTokens].sort((a, b) => new Date(b.created_date) - new Date(a.created_date))[0]
    : null;

  const isTokenExpired = latestToken?.token_expiry
    ? new Date(latestToken.token_expiry) < new Date()
    : zerodhaTokens.length === 0 ? false : true;

  const needsAuth = true; // Always show auth button to ensure fresh token

  const handleZerodhaAuth = () => {
    const redirectUri = `${window.location.origin}${createPageUrl('ZerodhaCallback')}`;
    const authUrl = `https://kite.zerodha.com/connect/login?api_key=qftpdppelf86the3&v=3&state=${encodeURIComponent(currentUser?.email || '')}&redirect_uri=${encodeURIComponent(redirectUri)}`;
    window.location.href = authUrl;
  };

  const { data: stocks = [], isLoading: stocksLoading } = useQuery({
    queryKey: ['stocks'],
    queryFn: () => base44.entities.Stock.list('ticker'),
  });

  const { data: existingAnalyses = [] } = useQuery({
    queryKey: ['stockAnalyses'],
    queryFn: () => base44.entities.StockAnalysis.list(),
  });

  const { data: watchlistItems = [], isError: watchlistError } = useQuery({
    queryKey: ['allWatchlistItems'],
    queryFn: async () => {
      const response = await base44.functions.invoke('getAllWatchlistStocks');
      return response.data.stocks || [];
    },
    enabled: !!currentUser && currentUser.role === 'admin',
    retry: 2,
  });

  const { data: portfolioItems = [] } = useQuery({
    queryKey: ['portfolio'],
    queryFn: () => base44.entities.Portfolio.list(),
  });

  const { data: historicalJobs = [], refetch: refetchJobs } = useQuery({
    queryKey: ['historicalJobs', currentBatchId],
    queryFn: () => currentBatchId
      ? base44.entities.HistoricalDataJob.filter({ batch_id: currentBatchId }, 'created_date', 200)
      : Promise.resolve([]),
    enabled: !!currentBatchId,
    refetchInterval: currentBatchId ? 10000 : false, // poll every 10s while a batch is active
  });

  const analyzedTickers = existingAnalyses.map(a => a.ticker);

  const addLog = (message, type = 'info') => {
    setAnalysisLogs(prev => [{
      timestamp: new Date().toISOString(),
      message,
      type
    }, ...prev].slice(0, 100));
  };

  const performFundamentalAnalysis = async (stock) => {
    setCurrentStock(`${stock.ticker} - ${stock.company_name}`);
    addLog(`Starting fundamental analysis for ${stock.ticker}...`, 'info');

    try {
      addLog(`Fetching fundamental data for ${stock.ticker}...`, 'info');

      // Fetch recent fund house reports (last 1 month)
      const oneMonthAgo = new Date();
      oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const allReports = await base44.entities.FundHouseReport.filter({ stock_id: stock.id }, '-report_date', 20);
      const recentReports = allReports.filter(r => r.report_date && new Date(r.report_date) >= oneMonthAgo);

      let fundHouseContext = '';
      if (recentReports.length > 0) {
        addLog(`Found ${recentReports.length} recent fund house report(s) for ${stock.ticker} — incorporating into analysis`, 'success');
        fundHouseContext = `\n\n---\nPROFESSIONAL ANALYST REPORTS (Last 1 Month) — USE THESE AS PRIMARY DATA SOURCES:\n` +
          recentReports.map(r =>
            `Fund House: ${r.fund_house} | Date: ${r.report_date} | Type: ${r.report_type}${r.recommendation ? ` | Recommendation: ${r.recommendation}` : ''}${r.target_price ? ` | Target Price: ₹${r.target_price}` : ''}\n` +
            (r.summary ? `Summary: ${r.summary}\n` : '') +
            (r.key_points?.length > 0 ? `Key Points:\n${r.key_points.map(p => `- ${p}`).join('\n')}\n` : '')
          ).join('\n---\n') +
          `\n---\nIMPORTANT: These are verified analyst reports. Cross-reference and incorporate their findings, target prices, and recommendations into your analysis.`;
      } else {
        addLog(`No recent fund house reports found for ${stock.ticker} — relying on internet sources`, 'info');
      }
      
      const fundamentalPrompt = `You are a Senior Equity Research Analyst specializing in the Indian Stock Market (BSE/NSE). Perform a rigorous Top-Down Fundamental Analysis for ${stock.ticker} (${stock.company_name}) traded on ${stock.exchange}${stock.sector ? `, Sector: ${stock.sector}` : ''}.

Use reliable PRIMARY sources: Moneycontrol, BSE India, NSE India, company annual reports, SEBI filings, and reputed financial news (ET, Mint, Bloomberg Quint). Cross-verify data wherever possible.

---
TASK 1: MACRO & INDUSTRY CHECK
- Evaluate current Indian economic headwinds (Inflation rate, RBI interest rate stance, GDP growth outlook) specifically affecting the sector of ${stock.company_name}.
- Perform a Porter's Five Forces analysis for the Indian competitive landscape of this company's industry:
  1. Threat of New Entrants
  2. Bargaining Power of Suppliers
  3. Bargaining Power of Buyers
  4. Threat of Substitutes
  5. Industry Rivalry

---
TASK 2: QUANTITATIVE TRAJECTORY (YoY & QoQ)
- Analyze the last 3 Annual Results (Year-over-Year) AND last 4 Quarters (Quarter-over-Quarter).
- For each period, identify: Revenue (₹ Cr), EBITDA Margin (%), Net Profit (₹ Cr).
- CRUCIAL: Compare "Cash Flow from Operations" vs "Net Profit" for the latest year. Explicitly state both numbers and flag any significant divergence as an accrual vs. cash earnings risk.

---
TASK 3: DEBT & SOLVENCY STRESS TEST
- State the Debt-to-Equity Ratio (D/E) and Interest Coverage Ratio (EBIT / Interest Expense). Give actual numbers.
- Compare ROCE (Return on Capital Employed) against the estimated Cost of Debt. State whether the company is CREATING or DESTROYING value.
- State the Promoter Pledging percentage. If pledging > 10%, explicitly flag it as HIGH RISK.

---
TASK 4: QUALITATIVE & GOVERNANCE
- Assess Management Integrity: any past controversies, accounting irregularities, related-party transactions? Any notable governance actions (auditor changes, board reshuffles)?
- Capital Allocation History: How has the company used its free cash flow in the last 3 years? (Dividends, Buybacks, Capex, Acquisitions). Cite specific examples if possible.
- Identify the company's Economic Moat: Brand, Cost Leadership, Regulatory License, Network Effects, Switching Costs — explain WHY this moat exists and how durable it is.

---
TASK 5: VALUATION & VERDICT
- State current P/E and P/B ratios. Compare against: (a) company's own 5-year historical median P/E & P/B, and (b) key listed peers in the same sector.
- Investment Thesis:
  - BULL CASE: What are the top 2-3 catalysts that could drive significant upside? (e.g., capacity expansion, new product launches, regulatory tailwind)
  - BEAR CASE: What are the top 2-3 risks that could cause significant downside? (e.g., competition, regulatory risk, commodity price spike)
  - MARGIN OF SAFETY: At the current price, is there a sufficient margin of safety? Is the stock undervalued, fairly valued, or overvalued?

---
IMPORTANT RULES:
- If any data point is unavailable from verified sources, state exactly "Data not available" — NEVER estimate, assume, or fabricate.
- All financial figures must be in Indian Rupees (INR/₹) or percentages as applicable.
- Be precise, factual, and structured. No speculation.${fundHouseContext}`;

      const fundamentalResult = await base44.integrations.Core.InvokeLLM({
        prompt: fundamentalPrompt,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            current_price: { type: "number", description: "Current market price in INR, null if not available" },
            pe_ratio: { type: "number", description: "Current P/E ratio (TTM), null if not available" },
            pb_ratio: { type: "number", description: "Current P/B ratio, null if not available" },
            week_52_high: { type: "number", description: "52 week high price in INR, null if not available" },
            week_52_low: { type: "number", description: "52 week low price in INR, null if not available" },
            market_cap_crores: { type: "number", description: "Market capitalization in crores INR, null if not available" },
            indian_economic_headwinds: { type: "string", description: "Summary of Indian macroeconomic headwinds (inflation, RBI rates, GDP) affecting the sector." },
            porters_five_forces_analysis: { type: "string", description: "Detailed Porter's Five Forces analysis for the Indian competitive landscape of this company." },
            revenue_growth_yoy: { type: "string", description: "Revenue figures and YoY growth for last 3 annual results (e.g., FY22: ₹X Cr, FY23: ₹Y Cr (+Z%), FY24: ₹A Cr (+B%))." },
            ebitda_margin_trend: { type: "string", description: "EBITDA margin for last 3 annual results and last 4 quarters with QoQ trend." },
            net_profit_trend: { type: "string", description: "Net Profit for last 3 annual results and last 4 quarters with commentary." },
            cash_flow_vs_net_profit: { type: "string", description: "Comparison of Cash Flow from Operations vs Net Profit (latest year). State actual numbers and flag any divergence." },
            debt_to_equity: { type: "number", description: "Debt to equity ratio, null if not available" },
            interest_coverage_ratio: { type: "number", description: "Interest Coverage Ratio (EBIT / Interest Expense), null if not available" },
            roce_vs_cost_of_debt: { type: "string", description: "ROCE (%) vs estimated Cost of Debt (%) — is the company creating or destroying value?" },
            promoter_pledging_percent: { type: "number", description: "Promoter pledging percentage, null if not available" },
            promoter_pledging_risk_flag: { type: "boolean", description: "True if promoter pledging > 10% (high risk flag)" },
            management_integrity_assessment: { type: "string", description: "Assessment of management integrity, governance quality, any past controversies or related-party issues." },
            capital_allocation_history: { type: "string", description: "Capital allocation history over last 3 years: dividends, buybacks, capex, acquisitions with specific examples." },
            moat_type: { type: "string", description: "Type of economic moat (e.g., Brand, Cost Leadership, Regulatory License, Network Effects)" },
            moat_analysis: { type: "string", description: "Detailed explanation of the company's moat and its durability." },
            pe_historical_comparison: { type: "string", description: "Current P/E vs 5-year historical median P/E and vs key sector peers." },
            pb_historical_comparison: { type: "string", description: "Current P/B vs 5-year historical median P/B and vs key sector peers." },
            investment_thesis_bull_case: { type: "string", description: "Top 2-3 bull case catalysts that could drive significant upside." },
            investment_thesis_bear_case: { type: "string", description: "Top 2-3 risks that could cause significant downside." },
            margin_of_safety_assessment: { type: "string", description: "Margin of safety at current price: undervalued, fairly valued, or overvalued with justification." },
            beta: { type: "number", description: "Beta relative to Nifty 50, null if not available" },
            historical_volatility: { type: "number", description: "Annualized historical volatility percentage, null if not available" },
            max_drawdown_percent: { type: "number", description: "Max drawdown percentage over last 1-3 years, null if not available" },
            sharpe_ratio: { type: "number", description: "Sharpe ratio, null if not available" },
            fundamental_analysis: { type: "string", description: "Comprehensive overall summary of the top-down fundamental analysis across all 5 tasks." },
            data_available: { type: "boolean", description: "Whether sufficient fundamental data was found to conduct the analysis." }
          }
        }
      });

      addLog(`Fundamental data received for ${stock.ticker}`, 'success');

      const analysisData = {
        stock_id: stock.id,
        ticker: stock.ticker,
        company_name: stock.company_name,
        analysis_date: new Date().toISOString(),

        // Basic market data
        current_price: fundamentalResult.current_price,
        pe_ratio: fundamentalResult.pe_ratio,
        week_52_high: fundamentalResult.week_52_high,
        week_52_low: fundamentalResult.week_52_low,
        market_cap_crores: fundamentalResult.market_cap_crores,
        debt_to_equity: fundamentalResult.debt_to_equity,
        beta: fundamentalResult.beta,
        historical_volatility: fundamentalResult.historical_volatility,
        max_drawdown_percent: fundamentalResult.max_drawdown_percent,
        sharpe_ratio: fundamentalResult.sharpe_ratio,
        risk_metrics_available: !!(fundamentalResult.beta || fundamentalResult.historical_volatility),
        fundamental_data_available: fundamentalResult.data_available !== false,

        // Full analysis text (combined for backward compat)
        fundamental_analysis: [
          fundamentalResult.fundamental_analysis,
          fundamentalResult.indian_economic_headwinds ? `\n\n📊 MACRO & INDUSTRY:\n${fundamentalResult.indian_economic_headwinds}` : '',
          fundamentalResult.porters_five_forces_analysis ? `\n\n🔍 PORTER'S FIVE FORCES:\n${fundamentalResult.porters_five_forces_analysis}` : '',
          fundamentalResult.revenue_growth_yoy ? `\n\n📈 REVENUE TRAJECTORY:\n${fundamentalResult.revenue_growth_yoy}` : '',
          fundamentalResult.ebitda_margin_trend ? `\n\n📊 EBITDA MARGINS:\n${fundamentalResult.ebitda_margin_trend}` : '',
          fundamentalResult.net_profit_trend ? `\n\n💰 NET PROFIT TREND:\n${fundamentalResult.net_profit_trend}` : '',
          fundamentalResult.cash_flow_vs_net_profit ? `\n\n💧 CASH FLOW vs NET PROFIT:\n${fundamentalResult.cash_flow_vs_net_profit}` : '',
          fundamentalResult.roce_vs_cost_of_debt ? `\n\n🏦 ROCE vs COST OF DEBT:\n${fundamentalResult.roce_vs_cost_of_debt}` : '',
          fundamentalResult.promoter_pledging_risk_flag ? `\n\n⚠️ PROMOTER PLEDGING RISK: ${fundamentalResult.promoter_pledging_percent}% pledged — HIGH RISK` : '',
          fundamentalResult.moat_analysis ? `\n\n🏰 ECONOMIC MOAT (${fundamentalResult.moat_type}):\n${fundamentalResult.moat_analysis}` : '',
          fundamentalResult.management_integrity_assessment ? `\n\n👔 MANAGEMENT & GOVERNANCE:\n${fundamentalResult.management_integrity_assessment}` : '',
          fundamentalResult.capital_allocation_history ? `\n\n💼 CAPITAL ALLOCATION:\n${fundamentalResult.capital_allocation_history}` : '',
          fundamentalResult.pe_historical_comparison ? `\n\n📉 VALUATION (P/E):\n${fundamentalResult.pe_historical_comparison}` : '',
          fundamentalResult.pb_historical_comparison ? `\n\n📉 VALUATION (P/B):\n${fundamentalResult.pb_historical_comparison}` : '',
          fundamentalResult.investment_thesis_bull_case ? `\n\n🐂 BULL CASE:\n${fundamentalResult.investment_thesis_bull_case}` : '',
          fundamentalResult.investment_thesis_bear_case ? `\n\n🐻 BEAR CASE:\n${fundamentalResult.investment_thesis_bear_case}` : '',
          fundamentalResult.margin_of_safety_assessment ? `\n\n🛡️ MARGIN OF SAFETY:\n${fundamentalResult.margin_of_safety_assessment}` : '',
        ].filter(Boolean).join(''),

        analysis_status: 'completed',
        batch_id: `batch_${Date.now()}`
      };

      await base44.entities.StockAnalysis.create(analysisData);
      addLog(`✓ Fundamental analysis saved for ${stock.ticker}`, 'success');
      return true;
    } catch (error) {
      addLog(`✗ Error in fundamental analysis for ${stock.ticker}: ${error.message}`, 'error');
      await base44.entities.StockAnalysis.create({
        stock_id: stock.id,
        ticker: stock.ticker,
        company_name: stock.company_name,
        analysis_date: new Date().toISOString(),
        analysis_status: 'failed',
        batch_id: `batch_${Date.now()}`
      });
      return false;
    }
  };

  const performSentimentAnalysis = async (stock) => {
    setCurrentStock(`${stock.ticker} - ${stock.company_name}`);
    addLog(`Starting sentiment analysis for ${stock.ticker}...`, 'info');

    try {
      const latestAnalyses = await base44.entities.StockAnalysis.filter(
        { stock_id: stock.id },
        '-analysis_date',
        1
      );
      
      const fundamentalData = latestAnalyses.length > 0 ? latestAnalyses[0] : null;
      
      if (!fundamentalData || !fundamentalData.current_price) {
        addLog(`⚠ No fundamental data found for ${stock.ticker}. Run fundamental analysis first.`, 'error');
        return false;
      }

      addLog(`Performing sentiment analysis for ${stock.ticker}...`, 'info');

      const sentimentPrompt = `You are a sentiment analysis expert. Analyze the current market sentiment for Indian stock ${stock.ticker} (${stock.company_name}).

TASK: Comprehensive Sentiment Analysis

Step 1 - News Analysis:
- Search for recent news headlines about ${stock.company_name}
- Identify key events, announcements, earnings reports
- Note any regulatory or legal issues

Step 2 - Social Media Sentiment:
- Analyze sentiment from financial discussions on platforms like:
  * Twitter/X finance community
  * Reddit (r/IndianStockMarket, r/IndianStreetBets)
  * YouTube stock analysis channels
  * StockTwits and similar platforms

Step 3 - Professional Analyst Views:
- Summarize recent analyst reports and ratings
- Note any target price revisions
- Identify consensus view (bullish/bearish/neutral)

Step 4 - Overall Assessment:
- Combine all sentiment sources
- Assign a sentiment score from -100 (extremely bearish) to +100 (extremely bullish)
- Provide reasoning using chain of thought

Be objective and evidence-based.`;

      const sentimentResult = await base44.integrations.Core.InvokeLLM({
        prompt: sentimentPrompt,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            sentiment_score: { type: "number", description: "Overall sentiment score -100 to +100" },
            sentiment_analysis: { type: "string", description: "Detailed sentiment analysis" },
            news_headlines: { type: "array", items: { type: "string" }, description: "Key news headlines" },
            social_media_sentiment: {
              type: "object",
              properties: {
                twitter: { type: "string" },
                reddit: { type: "string" },
                youtube: { type: "string" },
                overall: { type: "string" }
              }
            },
            analyst_reports_summary: { type: "string", description: "Summary of analyst reports" }
          }
        }
      });

      addLog(`Sentiment analysis completed for ${stock.ticker}`, 'success');
      addLog(`Analyzing geopolitical impact for ${stock.ticker}...`, 'info');

      const geopoliticalPrompt = `You are a geopolitical analyst specializing in financial markets. Analyze how recent geopolitical events affect Indian stock ${stock.ticker} (${stock.company_name}).

TASK: Comprehensive Geopolitical Impact Analysis

Step 1 - Identify Relevant Geopolitical Events:
Search for recent geopolitical news that could impact this stock, including:
- Global trade tensions and tariffs (US-China, India-specific trade deals)
- Regional conflicts and stability (Middle East, Russia-Ukraine, South China Sea)
- Government policy changes (India's domestic policies, international relations)
- Currency fluctuations and forex market impacts
- Global commodity price movements (oil, metals, etc.)
- International sanctions and their supply chain effects
- Climate agreements and environmental regulations

Step 2 - Sector-Specific Impact:
Consider how these events specifically affect ${stock.company_name}'s sector (${stock.sector || 'the company sector'}):
- Supply chain disruptions
- Import/export regulations
- Raw material availability and costs
- Market access changes
- Competitive landscape shifts

Step 3 - Document Sources:
For each geopolitical event mentioned, provide:
- Clear headline/summary of the event
- Credible news source (Reuters, Bloomberg, ET, Mint, etc.)
- Date of the event
- Specific impact on this stock (positive/negative/neutral)

Step 4 - Overall Assessment:
- Rate the geopolitical risk exposure (Low/Medium/High)
- Predict potential price impact percentage from geopolitical factors
- Identify key geopolitical indicators to monitor

Be factual, cite sources, and avoid speculation.`;

      const geopoliticalResult = await base44.integrations.Core.InvokeLLM({
        prompt: geopoliticalPrompt,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            geopolitical_impact_analysis: { 
              type: "string", 
              description: "Comprehensive analysis of geopolitical impact on stock price" 
            },
            geopolitical_news_items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  headline: { type: "string" },
                  source: { type: "string" },
                  impact: { type: "string" }
                }
              }
            },
            geopolitical_risk_level: {
              type: "string",
              enum: ["Low", "Medium", "High"]
            }
          }
        }
      });

      addLog(`Geopolitical analysis completed for ${stock.ticker}`, 'success');
      addLog(`Fetching technical analysis data for ${stock.ticker}...`, 'info');

      // Fetch latest technical analysis for this stock
      const latestTechnical = await base44.entities.TechnicalAnalysis.filter(
        { stock_id: stock.id },
        '-analysis_date',
        1
      );
      const technicalData = latestTechnical.length > 0 ? latestTechnical[0] : null;
      if (technicalData) {
        addLog(`Technical data found for ${stock.ticker}: ${technicalData.technical_signal || 'N/A'} signal`, 'success');
      } else {
        addLog(`No technical analysis found for ${stock.ticker} — will proceed without it`, 'info');
      }

      addLog(`Generating prediction for ${stock.ticker}...`, 'info');

      const predictionPrompt = `You are a quantitative analyst. Based on the following data for ${stock.ticker} (${stock.company_name}), generate a prediction.

      FUNDAMENTAL DATA (Weight: 40%):
      ${JSON.stringify(fundamentalData, null, 2)}

      TECHNICAL ANALYSIS DATA (Weight: 40%):
      ${technicalData ? JSON.stringify(technicalData, null, 2) : 'Not available — do not penalize; derive technical signals from fundamental momentum if possible.'}

      SENTIMENT & GEOPOLITICAL DATA (Weight: 20% combined):
      Sentiment: ${JSON.stringify(sentimentResult, null, 2)}
      Geopolitical: ${JSON.stringify(geopoliticalResult, null, 2)}

      TASK: Generate Investment Recommendation with Time-Based and Market Scenario Analysis

      CRITICAL WEIGHTING FRAMEWORK:
      - Fundamental Analysis: 40% weight
        * Business quality, earnings trajectory, debt levels, moat, valuation
      - Technical Analysis: 40% weight
        * Trend direction (${technicalData?.trend || 'N/A'}), RSI (${technicalData?.rsi || 'N/A'}), MACD signal (${technicalData?.macd_signal || 'N/A'}), price vs moving averages, support/resistance, chart patterns
        * Technical signal from analysis: ${technicalData?.technical_signal || 'N/A'}
        * Target price (technical): ${technicalData?.target_price_technical || 'N/A'}, Stop loss: ${technicalData?.stop_loss || 'N/A'}
      - Sentiment + Geopolitical: 20% weight
        * Market sentiment, news flow, geopolitical risk

      Step 1 - Quantitative Risk Analysis:
      Using the calculated risk metrics:
      - **Beta ${fundamentalData.beta || 'N/A'}**: Interpret market sensitivity
      - **Volatility ${fundamentalData.historical_volatility || 'N/A'}%**: Assess price fluctuation risk
      - **Max Drawdown ${fundamentalData.max_drawdown_percent || 'N/A'}%**: Evaluate downside risk
      - **Sharpe Ratio ${fundamentalData.sharpe_ratio || 'N/A'}**: Consider risk-adjusted returns
      - **Debt/Equity ${fundamentalData.debt_to_equity || 'N/A'}**: Evaluate financial leverage risk

      Assign a Risk Level (Low/Medium/High/Very High) based on:
      - Beta: <0.8=Low, 0.8-1.2=Medium, 1.2-1.5=High, >1.5=Very High
      - Volatility: <20%=Low, 20-35%=Medium, 35-50%=High, >50%=Very High
      - Max Drawdown: <15%=Low, 15-30%=Medium, 30-50%=High, >50%=Very High

      Step 2 - Combine Analysis using the 40/40/20 framework:
      - Fundamental score (40%): Rate 1-10 based on earnings quality, valuation, debt, moat
      - Technical score (40%): Rate 1-10 based on trend, momentum indicators, support/resistance levels
      - Sentiment+Geopolitical score (20%): Rate 1-10 based on news sentiment and geopolitical risk
      - Weighted composite score determines the recommendation

      Step 3 - Risk Quantification Explanation:
      Provide a detailed explanation of how each risk metric was interpreted, which metrics drove the risk level assignment, and specific risk factors investors should monitor.

      Step 4 - Time-Based Return Predictions:
      A) Short-term (6 months): Focus on immediate catalysts, near-term technical trends.
      B) Long-term (1-2 years): Focus on business fundamentals, industry tailwinds, competitive positioning.

      Step 5 - Market Scenario-Based Predictions:
      A) Bull Market (Nifty 50 up 15-20%)
      B) Neutral Market (Nifty 50 flat to +5%)
      C) Bear Market (Nifty 50 down 10-15%)

      Step 6 - Weighted Average Return:
      Average Return = (Bull × 0.30) + (Neutral × 0.50) + (Bear × 0.20)

      Step 7 - Overall Recommendation:
      Assign confidence level and recommendation. High risk stocks require higher expected returns to justify "Buy" ratings.

      CRITICAL: If any predicted return exceeds 50%, you MUST provide specific justification with fundamental catalyst, why it is NOT a hallucination, and historical precedent.`;

      const predictionResult = await base44.integrations.Core.InvokeLLM({
        prompt: predictionPrompt,
        add_context_from_internet: false,
        response_json_schema: {
          type: "object",
          properties: {
            predicted_return_short_term_percent: { type: "number" },
            predicted_return_long_term_percent: { type: "number" },
            predicted_return_bull_market_percent: { type: "number" },
            predicted_return_neutral_market_percent: { type: "number" },
            predicted_return_bear_market_percent: { type: "number" },
            predicted_return_percent: { type: "number" },
            recommendation: { type: "string", enum: ["Strong Buy", "Buy", "Hold", "Sell", "Strong Sell"] },
            confidence_level: { type: "string", enum: ["High", "Medium", "Low"] },
            risk_level: { type: "string", enum: ["Low", "Medium", "High", "Very High"] },
            risk_quantification: { type: "string" },
            outlier_justification: { type: "string" },
            reasoning_chain: { type: "string" }
          }
        }
      });

      addLog(`Prediction generated for ${stock.ticker}`, 'success');

      const analysisData = {
        ...fundamentalData,
        analysis_date: new Date().toISOString(),
        sentiment_score: sentimentResult.sentiment_score,
        sentiment_analysis: sentimentResult.sentiment_analysis,
        news_headlines: sentimentResult.news_headlines,
        social_media_sentiment: sentimentResult.social_media_sentiment,
        analyst_reports_summary: sentimentResult.analyst_reports_summary,
        geopolitical_impact_analysis: geopoliticalResult.geopolitical_impact_analysis,
        geopolitical_news_items: geopoliticalResult.geopolitical_news_items,
        predicted_return_short_term_percent: predictionResult.predicted_return_short_term_percent,
        predicted_return_long_term_percent: predictionResult.predicted_return_long_term_percent,
        predicted_return_percent: predictionResult.predicted_return_percent,
        predicted_return_bull_market_percent: predictionResult.predicted_return_bull_market_percent,
        predicted_return_neutral_market_percent: predictionResult.predicted_return_neutral_market_percent,
        predicted_return_bear_market_percent: predictionResult.predicted_return_bear_market_percent,
        recommendation: predictionResult.recommendation,
        confidence_level: predictionResult.confidence_level,
        risk_level: predictionResult.risk_level,
        risk_quantification: predictionResult.risk_quantification,
        outlier_justification: predictionResult.predicted_return_percent > 50 
          ? predictionResult.outlier_justification 
          : null,
        analysis_status: 'completed',
        batch_id: `batch_${Date.now()}`
      };

      await base44.entities.StockAnalysis.create(analysisData);
      addLog(`✓ Sentiment analysis saved for ${stock.ticker}`, 'success');
      return true;
    } catch (error) {
      addLog(`✗ Error in sentiment analysis for ${stock.ticker}: ${error.message}`, 'error');
      await base44.entities.StockAnalysis.create({
        stock_id: stock.id,
        ticker: stock.ticker,
        company_name: stock.company_name,
        analysis_date: new Date().toISOString(),
        analysis_status: 'failed',
        batch_id: `batch_${Date.now()}`
      });
      return false;
    }
  };

  const runAnalysis = async (type) => {
    if (selectedStocks.length === 0) {
      toast.error('Please select at least one stock to analyze');
      return;
    }

    setIsRunning(true);
    setAnalysisType(type);
    setCompletedCount(0);
    setFailedCount(0);
    setAnalysisLogs([]);
    
    const stocksToAnalyze = stocks.filter(s => selectedStocks.includes(s.id));
    const batches = Math.ceil(stocksToAnalyze.length / BATCH_SIZE);
    setTotalBatches(batches);

    const analysisFunction = type === 'fundamental' ? performFundamentalAnalysis : performSentimentAnalysis;
    const analysisName = type === 'fundamental' ? 'Fundamental' : 'Sentiment';

    addLog(`Starting ${analysisName} analysis of ${stocksToAnalyze.length} stocks in ${batches} batches of ${BATCH_SIZE}`, 'info');

    let completed = 0;
    let failed = 0;

    for (let batchIndex = 0; batchIndex < batches; batchIndex++) {
      setCurrentBatch(batchIndex + 1);
      const batchStart = batchIndex * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, stocksToAnalyze.length);
      const batch = stocksToAnalyze.slice(batchStart, batchEnd);

      addLog(`\n--- Batch ${batchIndex + 1}/${batches} (${batch.length} stocks) ---`, 'info');

      for (const stock of batch) {
        const success = await analysisFunction(stock);
        if (success) {
          completed++;
          setCompletedCount(completed);
        } else {
          failed++;
          setFailedCount(failed);
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      queryClient.invalidateQueries({ queryKey: ['stockAnalyses'] });

      if (batchIndex < batches - 1) {
        addLog(`Batch ${batchIndex + 1} complete. Starting next batch...`, 'info');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }

    addLog(`\n=== ${analysisName} Analysis Complete ===`, 'success');
    addLog(`Completed: ${completed}, Failed: ${failed}`, 'info');
    
    setIsRunning(false);
    setAnalysisType('');
    setCurrentStock('');
    toast.success(`${analysisName} analysis complete! ${completed} stocks analyzed.`);
  };

  const handleGetData = async () => {
    if (selectedStocks.length === 0) {
      toast.error('Please select at least one stock to fetch data for');
      return;
    }
    setIsFetchingData(true);
    addLog(`Fetching real-time stock data from Zerodha for ${selectedStocks.length} selected stocks...`, 'info');
    try {
      const response = await base44.functions.invoke('zerodha_data', { stockIds: selectedStocks });
      if (response.data.status === 'success') {
        addLog(`Successfully fetched and updated data for ${response.data.updated_stocks} stocks.`, 'success');
        toast.success(`Fetched and updated data for ${response.data.updated_stocks} stocks.`);
        queryClient.invalidateQueries({ queryKey: ['stockAnalyses'] });
      } else {
        addLog(`Failed to fetch Zerodha data: ${response.data.error}`, 'error');
        toast.error(`Failed to fetch Zerodha data: ${response.data.error}`);
      }
    } catch (error) {
      addLog(`Error fetching Zerodha data: ${error.message}`, 'error');
      toast.error(`Error fetching Zerodha data: ${error.message}`);
    } finally {
      setIsFetchingData(false);
    }
  };

  const handleFetchHistoricalData = async () => {
    if (selectedStocks.length === 0) {
      toast.error('Please select at least one stock');
      return;
    }
    setIsFetchingHistorical(true);
    addLog(`Queuing ${selectedStocks.length} stocks for historical data fetch (${historicalDays}-day ${historicalInterval})...`, 'info');
    try {
      const response = await base44.functions.invoke('fetchHistoricalData', {
        stockIds: selectedStocks,
        interval: historicalInterval,
        days: parseInt(historicalDays)
      });
      if (response.data.status === 'queued') {
        const batchId = response.data.batch_id;
        setCurrentBatchId(batchId);
        const total = response.data.total;
        addLog(`✓ Queued ${total} jobs (batch: ${batchId}). Processing now...`, 'success');
        toast.success(`Queued ${total} stocks. Processing started!`);
        refetchJobs();

        // Immediately process all jobs one by one without waiting for the scheduler
        // After every 10 scrips, pause for 30 seconds to avoid Zerodha rate limits
        for (let i = 0; i < total; i++) {
          addLog(`Processing job ${i + 1}/${total}...`, 'info');
          const jobRes = await base44.functions.invoke('processHistoricalDataJob', {});
          if (jobRes.data.status === 'success') {
            addLog(`✓ ${jobRes.data.ticker}: ${jobRes.data.candles_saved} candles saved`, 'success');
          } else if (jobRes.data.status === 'skipped') {
            addLog(`⏭ ${jobRes.data.ticker}: ${jobRes.data.message}`, 'info');
          } else if (jobRes.data.status === 'idle') {
            addLog('No more pending jobs.', 'info');
            break;
          } else {
            addLog(`Job failed: ${jobRes.data.reason || jobRes.data.error}`, 'error');
          }
          refetchJobs();

          // After every 10 scrips (and not on the last one), wait 30 seconds
          if ((i + 1) % 10 === 0 && (i + 1) < total) {
            addLog(`Processed ${i + 1} scrips. Pausing 30 seconds to avoid rate limits...`, 'info');
            await new Promise(resolve => setTimeout(resolve, 30000));
            addLog('Resuming...', 'info');
          }
        }

        addLog('All historical data jobs processed.', 'success');
        toast.success('Historical data fetch complete!');
      } else {
        addLog(`Failed: ${response.data.error}`, 'error');
        toast.error(response.data.error);
      }
    } catch (error) {
      addLog(`Error: ${error.message}`, 'error');
      toast.error(error.message);
    } finally {
      setIsFetchingHistorical(false);
    }
  };

  const handleRunTechnicalAnalysis = async () => {
    if (selectedStocks.length === 0) {
      toast.error('Please select at least one stock');
      return;
    }
    setIsRunningTechnical(true);
    addLog(`Running technical analysis for ${selectedStocks.length} stocks...`, 'info');
    let successCount = 0;
    let failedCount = 0;
    try {
      for (let i = 0; i < selectedStocks.length; i++) {
        const stockId = selectedStocks[i];
        const stock = stocks.find(s => s.id === stockId);
        addLog(`Analyzing ${stock?.ticker || stockId} (${i + 1}/${selectedStocks.length})...`, 'info');
        const response = await base44.functions.invoke('performTechnicalAnalysis', {
          stockIds: [stockId],
          interval: historicalInterval
        });
        if (response.data.status === 'success') {
          addLog(`✓ ${response.data.ticker}: Technical analysis done`, 'success');
          successCount++;
        } else {
          addLog(`✗ ${response.data.ticker || stockId}: ${response.data.reason || response.data.error}`, 'error');
          failedCount++;
        }
        // Small delay between stocks
        if (i < selectedStocks.length - 1) {
          await new Promise(r => setTimeout(r, 1000));
        }
      }
      addLog(`Technical analysis complete: ${successCount} done, ${failedCount} failed.`, 'success');
      toast.success(`Technical analysis done for ${successCount} stocks`);
      queryClient.invalidateQueries({ queryKey: ['stockAnalyses'] });
    } catch (error) {
      addLog(`Error: ${error.message}`, 'error');
      toast.error(error.message);
    } finally {
      setIsRunningTechnical(false);
    }
  };

  const handleFetchInstruments = async () => {
    setIsFetchingInstruments(true);
    addLog('Fetching Zerodha instruments list...', 'info');
    try {
      const response = await base44.functions.invoke('fetchZerodhaInstruments');
      if (response.data.status === 'success') {
        addLog(`Successfully fetched ${response.data.total_instruments} instruments from Zerodha`, 'success');
        toast.success(`Fetched ${response.data.total_instruments} instruments from Zerodha`);
      } else {
        addLog(`Failed to fetch instruments: ${response.data.error}`, 'error');
        toast.error(`Failed to fetch instruments: ${response.data.error}`);
      }
    } catch (error) {
      addLog(`Error fetching instruments: ${error.message}`, 'error');
      toast.error(`Error fetching instruments: ${error.message}`);
    } finally {
      setIsFetchingInstruments(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedStocks.length === stocks.length) {
      setSelectedStocks([]);
    } else {
      setSelectedStocks(stocks.map(s => s.id));
    }
  };

  const selectWatchlistStocks = () => {
    const uniqueWatchlistStockIds = [...new Set(watchlistItems.map(item => item.stock_id))]
      .filter(id => stocks.some(s => s.id === id));
    setSelectedStocks(uniqueWatchlistStockIds);
    toast.success(`Selected ${uniqueWatchlistStockIds.length} unique stocks from all user watchlists`);
  };

  const selectPortfolioStocks = () => {
    const portfolioStockIds = portfolioItems
      .filter(item => item.item_type === 'stock')
      .map(item => stocks.find(s => s.id === item.reference_id)?.id)
      .filter(Boolean);
    setSelectedStocks(portfolioStockIds);
    toast.success(`Selected ${portfolioStockIds.length} stocks from portfolio`);
  };

  const toggleStock = (stockId) => {
    setSelectedStocks(prev => 
      prev.includes(stockId) 
        ? prev.filter(id => id !== stockId)
        : [...prev, stockId]
    );
  };

  const filteredStocks = stocks.filter(stock => {
    const query = searchQuery.toLowerCase();
    return stock.ticker.toLowerCase().includes(query) || 
           stock.company_name.toLowerCase().includes(query);
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/30 to-violet-50/20">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="h-7 w-7 text-indigo-400" />
            Admin Analysis Panel
          </h1>
          <p className="text-slate-400 text-sm mt-0.5">AI-powered Top-Down Fundamental & Sentiment Analysis</p>
        </div>

        {/* 3-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Column 1: Select Stocks */}
          <SelectStocksPanel
            stocks={stocks}
            selectedStocks={selectedStocks}
            toggleStock={toggleStock}
            toggleSelectAll={toggleSelectAll}
            selectWatchlistStocks={selectWatchlistStocks}
            selectPortfolioStocks={selectPortfolioStocks}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            stocksLoading={stocksLoading}
            analyzedTickers={analyzedTickers}
            watchlistItems={watchlistItems}
            portfolioItems={portfolioItems}
          />

          {/* Column 2: Analysis Selection */}
          <AnalysisSelectionPanel
            needsAuth={needsAuth}
            isUserLoading={isUserLoading}
            isTokenExpired={isTokenExpired}
            zerodhaTokens={zerodhaTokens}
            handleZerodhaAuth={handleZerodhaAuth}
            isFetchingInstruments={isFetchingInstruments}
            handleFetchInstruments={handleFetchInstruments}
            isFetchingData={isFetchingData}
            handleGetData={handleGetData}
            historicalInterval={historicalInterval}
            setHistoricalInterval={setHistoricalInterval}
            historicalDays={historicalDays}
            setHistoricalDays={setHistoricalDays}
            isFetchingHistorical={isFetchingHistorical}
            handleFetchHistoricalData={handleFetchHistoricalData}
            isRunningTechnical={isRunningTechnical}
            handleRunTechnicalAnalysis={handleRunTechnicalAnalysis}
            currentBatchId={currentBatchId}
            historicalJobs={historicalJobs}
            refetchJobs={refetchJobs}
            isRunning={isRunning}
            analysisType={analysisType}
            runAnalysis={runAnalysis}
            completedCount={completedCount}
            failedCount={failedCount}
            currentStock={currentStock}
            currentBatch={currentBatch}
            totalBatches={totalBatches}
            selectedStocks={selectedStocks}
            stocks={stocks}
          />

          {/* Column 3: Analysis Logs */}
          <AnalysisLogsPanel analysisLogs={analysisLogs} />
        </div>
      </div>
    </div>
  );
}