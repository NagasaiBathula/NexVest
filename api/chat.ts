import { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, Type } from '@google/genai';
import * as Sentry from '@sentry/node';
import { logger } from '../src/utils/logger';

// Initialize Sentry Node SDK if DSN is available
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 1.0,
  });
}

// In-memory rate limiting
const rateLimitMap = new Map<string, number[]>();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // CORS Headers for API requests
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST requests for normal operations
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Rate Limiting
  const rawIp = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown';
  const ip = Array.isArray(rawIp) ? rawIp[0] : (typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : 'unknown');
  const now = Date.now();
  const limitWindow = 60 * 1000;
  const maxRequests = 30; // 30 requests per minute

  let timestamps = rateLimitMap.get(ip) || [];
  timestamps = timestamps.filter(t => now - t < limitWindow);
  
  if (timestamps.length >= maxRequests) {
    logger.warn('Rate Limit Triggered', { context: 'Vercel API', ip });
    
    if (process.env.SENTRY_DSN) {
      Sentry.captureMessage(`Rate Limit Triggered for IP: ${ip}`, 'warning');
      await Sentry.flush(2000);
    }
    
    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
  }
  
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);

  // Validate Body
  const { action, payload } = req.body || {};
  if (!action) {
    logger.warn('Validation Failure: Missing action', { context: 'Vercel API', ip });
    
    if (process.env.SENTRY_DSN) {
      Sentry.captureMessage('Validation Failure: Missing action', 'warning');
      await Sentry.flush(2000);
    }
    
    return res.status(400).json({ error: 'Missing action' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    logger.error('API key not configured on server', { context: 'Vercel API', ip });
    
    if (process.env.SENTRY_DSN) {
      Sentry.captureMessage('GEMINI_API_KEY missing on server', 'error');
      await Sentry.flush(2000);
    }
    
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Vercel environment variables.' });
  }

  let ai: GoogleGenAI;
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (err: any) {
    logger.error('Failed to initialize GoogleGenAI client', { context: 'Vercel API', error: err, ip });
    return res.status(500).json({ error: 'Failed to initialize AI client: ' + (err?.message || String(err)) });
  }

  const startTime = Date.now();

  try {
    if (action === 'explain') {
      const { profile, allocation, investorType, projectedCorpus, equityBreakdown } = payload || {};
      if (!profile || !allocation || !investorType) {
        logger.warn('Validation Failure: Missing payload parameters for explain', { context: 'Vercel API', ip });
        return res.status(400).json({ error: 'Missing required payload parameters for explain action' });
      }

      let stocksContext = "";
      if (equityBreakdown) {
        const allAssets = [...(equityBreakdown.etf || []), ...(equityBreakdown.stocks || [])];
        const assetDetails = allAssets.slice(0, 5).map((s: any) => `${s.symbol} (${s.sector})`).join(', ');
        stocksContext = `Recommended Assets: ${assetDetails}`;
      }

      const prompt = `
        Act as a knowledgeable financial advisor.
        Analyze this investment plan for a ${profile.age}-year-old user with the goal: "${profile.financialGoal}".
        Risk Profile: ${investorType}.
        Allocation: ${allocation.equity}% Equity, ${allocation.debt}% Debt, ${allocation.gold}% Gold.
        ${stocksContext}

        **Strict Output Format (4 bullet points):**
        • **Strategy:** [Short, catchy strategy name]
        • **Why It Fits:** [Briefly explain alignment with age/risk]
        • **Asset Spotlight:** [Specifically mention 1-2 assets from the provided list. Explain their sector relevance or why they were chosen (e.g. "Tech for growth", "Banking for stability"). Be specific.]
        • **Action:** [One simple next step]

        Use clear, accessible language. Total length under 100 words.
      `;

      const generateWithFallback = async (params: any) => {
        try {
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-2.0-flash',
          });
        } catch (err: any) {
          logger.warn('gemini-2.0-flash failed, trying gemini-1.5-flash fallback', { context: 'Vercel API', error: err?.message || String(err) });
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-1.5-flash',
          });
        }
      };

      const response = await generateWithFallback({
        contents: prompt,
      });

      const durationMs = Date.now() - startTime;
      logger.info('Gemini Explanation Generated', { context: 'Vercel API', durationMs, ip, action });

      return res.status(200).json({ text: response.text || "AI analysis unavailable." });

    } else if (action === 'suggest') {
      const { profile, investorType } = payload || {};
      if (!profile || !investorType) {
        logger.warn('Validation Failure: Missing payload parameters for suggest', { context: 'Vercel API', ip });
        return res.status(400).json({ error: 'Missing required payload parameters for suggest action' });
      }

      const prompt = `
        Act as a senior financial strategist.
        
        1. Determine the optimal Asset Allocation (Equity %, Debt %, Gold %) for this user:
           - Profile: ${profile.age} years old, ${investorType} Risk Profile.
           - Goal: ${profile.financialGoal}.
           - Current Market Context: Assume current real-world market conditions.
           - Constraint: Equity + Debt + Gold must equal 100.
        
           - IMPORTANT: All stock and ETF tickers MUST be unique, distinct, and non-overlapping across both lists.
           - The 'allocationPercent' items in 'etf' MUST sum to EXACTLY 100.
           - The 'allocationPercent' items in 'stocks' MUST sum to EXACTLY 100.
      `;

      const schema = {
        type: Type.OBJECT,
        properties: {
          allocation: {
            type: Type.OBJECT,
            description: "Recommended asset split based on current market data and user profile",
            properties: {
                equity: { type: Type.NUMBER, description: "Percentage for Stocks/Equity" },
                debt: { type: Type.NUMBER, description: "Percentage for Bonds/FDs" },
                gold: { type: Type.NUMBER, description: "Percentage for Gold/Commodities" }
            },
            required: ["equity", "gold", "debt"]
          },
          etf: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                symbol: { type: Type.STRING, description: "Stock Ticker e.g. AAPL or HDFCBANK" },
                name: { type: Type.STRING, description: "Full Name" },
                sector: { type: Type.STRING },
                allocationPercent: { type: Type.NUMBER, description: "Percentage of equity portion, e.g. 25" }
              },
              required: ["symbol", "name", "sector", "allocationPercent"]
            }
          },
          stocks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                symbol: { type: Type.STRING },
                name: { type: Type.STRING },
                sector: { type: Type.STRING },
                allocationPercent: { type: Type.NUMBER }
              },
              required: ["symbol", "name", "sector", "allocationPercent"]
            }
          }
        },
        required: ["allocation", "etf", "stocks"]
      };

      const generateWithFallback = async (params: any) => {
        try {
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-2.0-flash',
          });
        } catch (err: any) {
          logger.warn('gemini-2.0-flash failed, trying gemini-1.5-flash fallback', { context: 'Vercel API', error: err?.message || String(err) });
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-1.5-flash',
          });
        }
      };

      const response = await generateWithFallback({
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      const durationMs = Date.now() - startTime;
      logger.info('Gemini Suggestions Generated', { context: 'Vercel API', durationMs, ip, action });

      if (response.text) {
        return res.status(200).json(JSON.parse(response.text));
      }
      throw new Error("Empty response from Gemini API");

    } else if (action === 'chat') {
      const { profile, allocation, riskScore, messages, message } = payload || {};
      if (!profile || !allocation || !riskScore || !messages || !message) {
        logger.warn('Validation Failure: Missing payload parameters for chat', { context: 'Vercel API', ip });
        return res.status(400).json({ error: 'Missing required payload parameters for chat action' });
      }

      const systemInstruction = `
        You are a friendly and encouraging financial advisor assistant for a COMPLETE BEGINNER.
        You are chatting with a user about their specifically generated investment plan.
        
        **Context:**
        - Goal: ${profile.financialGoal}
        - Monthly Investment: ${profile.currency}${profile.monthlySavingsTarget}
        - Horizon: ${profile.investmentHorizonYears} years
        - Risk Profile: ${profile.riskTolerance} (Score: ${riskScore}/100)
        - Asset Allocation: Equity ${allocation.equity}%, Debt ${allocation.debt}%, Gold ${allocation.gold}%
        
        **Rules:**
        - Use extremely simple language. No jargon.
        - Explain concepts like "Equity" as "buying small pieces of companies" and "Debt" as "loaning money safely".
        - Answer questions specifically about *this* plan.
        - Keep answers concise (max 2-3 sentences) unless asked for details.
        - Be professional but conversational.
      `;

      const contents = [
        ...messages.map((m: any) => ({
          role: m.role,
          parts: [{ text: m.text }]
        })),
        {
          role: 'user',
          parts: [{ text: message }]
        }
      ];

      const generateWithFallback = async (params: any) => {
        try {
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-2.0-flash',
          });
        } catch (err: any) {
          logger.warn('gemini-2.0-flash failed, trying gemini-1.5-flash fallback', { context: 'Vercel API', error: err?.message || String(err) });
          return await ai.models.generateContent({
            ...params,
            model: 'gemini-1.5-flash',
          });
        }
      };

      const response = await generateWithFallback({
        contents: contents,
        config: {
          systemInstruction: systemInstruction
        }
      });

      const durationMs = Date.now() - startTime;
      logger.info('Gemini Chat Response Generated', { context: 'Vercel API', durationMs, ip, action });

      return res.status(200).json({ text: response.text || "I'm having trouble thinking right now." });

    } else {
      logger.warn(`Invalid action type: ${action}`, { context: 'Vercel API', ip });
      return res.status(400).json({ error: 'Invalid action type' });
    }
  } catch (error: any) {
    const durationMs = Date.now() - startTime;
    logger.error('Unexpected Gemini API Failure', { context: 'Vercel API', error, durationMs, ip, action });
    
    if (process.env.SENTRY_DSN) {
      Sentry.captureException(error);
      await Sentry.flush(2000);
    }
    
    return res.status(500).json({ error: error?.message || 'Internal Server Error' });
  }
}
