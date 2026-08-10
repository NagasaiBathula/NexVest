import { InvestmentProfile, PortfolioAllocation, StockRecommendation, EquityBreakdown } from '../types';

const parseResponseError = async (response: Response): Promise<string> => {
  let errorMsg = `API request failed with status ${response.status}`;
  try {
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const err = await response.json();
      errorMsg = err.error || errorMsg;
    } else {
      const text = await response.text();
      if (text) errorMsg = text;
    }
  } catch {
    // Fallback if parsing fails
  }
  return errorMsg;
};

export const generateAIExplanation = async (
  profile: InvestmentProfile,
  allocation: PortfolioAllocation,
  investorType: string,
  projectedCorpus: number,
  equityBreakdown?: EquityBreakdown
): Promise<string> => {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'explain',
        payload: {
          profile,
          allocation,
          investorType,
          projectedCorpus,
          equityBreakdown,
        },
      }),
    });

    if (!response.ok) {
      const errMsg = await parseResponseError(response);
      throw new Error(errMsg);
    }

    const data = await response.json();
    return data.text || "AI analysis unavailable.";
  } catch (error) {
    console.error("Explanation Error:", error);
    return "AI analysis is currently unavailable. However, your asset allocation is based on sound financial principles.";
  }
};

export const generateStockSuggestions = async (
  profile: InvestmentProfile,
  investorType: string
): Promise<{ 
  allocation: PortfolioAllocation,
  etf: Omit<StockRecommendation, 'amount'>[], 
  stocks: Omit<StockRecommendation, 'amount'>[] 
}> => {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'suggest',
      payload: {
        profile,
        investorType,
      },
    }),
  });

  if (!response.ok) {
    const errMsg = await parseResponseError(response);
    throw new Error(errMsg);
  }

  return response.json();
};

export const sendChatMessage = async (
  profile: InvestmentProfile,
  allocation: PortfolioAllocation,
  riskScore: number,
  messages: { role: 'user' | 'model'; text: string }[],
  message: string
): Promise<string> => {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'chat',
      payload: {
        profile,
        allocation,
        riskScore,
        messages,
        message,
      },
    }),
  });

  if (!response.ok) {
    const errMsg = await parseResponseError(response);
    throw new Error(errMsg);
  }

  const data = await response.json();
  return data.text;
};

