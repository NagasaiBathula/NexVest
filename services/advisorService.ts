
import { v4 as uuidv4 } from 'uuid';
import { InvestmentProfile, AdvisorResult, EquityBreakdown, PortfolioAllocation } from '../types';
import * as riskEngine from './riskEngine';
import * as geminiService from './geminiService';
import * as storageService from './storageService';

export const generatePlan = async (userId: string, profile: InvestmentProfile): Promise<AdvisorResult> => {
  // 1. Calculate Risk and Type
  const riskScore = riskEngine.calculateRiskScore(profile);
  const investorType = riskEngine.determineInvestorType(riskScore);
  
  // 2. Initialize Allocation (Default to engine fallback first)
  let allocation: PortfolioAllocation = riskEngine.getRecommendedAllocation(riskScore);
  let equityBreakdown: EquityBreakdown;

  // 3. Generate Specific Equity Suggestions & Allocation (AI First)
  try {
    // Attempt to get real, AI-generated suggestions AND dynamic allocation
    const aiData = await geminiService.generateStockSuggestions(profile, investorType);
    
    // OVERRIDE engine allocation with AI allocation if valid
    if (aiData.allocation && 
       (aiData.allocation.equity + aiData.allocation.debt + aiData.allocation.gold) === 100) {
       allocation = aiData.allocation;
    }

    // Helper to calculate amounts based on the (possibly new) equity allocation
    const monthlyEquityInvestment = profile.monthlySavingsTarget * (allocation.equity / 100);
    
    const deduplicate = (list: any[]) => {
      const seen = new Set<string>();
      return (list || []).filter(item => {
        if (!item || !item.symbol) return false;
        const sym = String(item.symbol).toUpperCase().trim();
        if (seen.has(sym)) return false;
        seen.add(sym);
        return true;
      });
    };

    const cleanEtf = deduplicate(aiData.etf || []);
    const etfSymbols = new Set(cleanEtf.map(e => String(e.symbol).toUpperCase().trim()));
    const cleanStocks = deduplicate(aiData.stocks || []).filter(
      s => !etfSymbols.has(String(s.symbol).toUpperCase().trim())
    );

    equityBreakdown = {
      etf: riskEngine.normalizeAndDistribute(cleanEtf, monthlyEquityInvestment),
      stocks: riskEngine.normalizeAndDistribute(cleanStocks, monthlyEquityInvestment)
    };

  } catch (error) {
    console.warn("AI Stock suggestion failed, using fallback engine.", error);
    
    // Fallback logic
    const monthlyEquityInvestment = profile.monthlySavingsTarget * (allocation.equity / 100);
    
    equityBreakdown = riskEngine.getEquitySuggestions(
      investorType, 
      monthlyEquityInvestment, 
      profile.currency
    );
  }
  
  // 4. Project Growth (Using the final allocation, whether AI or Engine)
  const { projected, inflationAdjustedCorpus, totalInvested, chart } = riskEngine.calculateGrowth(profile, allocation);

  // 5. Get AI Explanation
  const aiExplanation = await geminiService.generateAIExplanation(
    profile, 
    allocation, 
    investorType, 
    projected,
    equityBreakdown // Pass equityBreakdown for more detailed analysis
  );

  const result: AdvisorResult = {
    id: uuidv4(),
    date: new Date().toISOString(),
    profile,
    riskScore,
    investorType,
    allocation,
    equityBreakdown, 
    projectedCorpus: projected,
    inflationAdjustedCorpus,
    totalInvested,
    growthChart: chart,
    aiExplanation
  };

  // 6. Save to History
  await storageService.saveHistory(userId, result);

  return result;
};

export const getHistory = async (userId: string): Promise<AdvisorResult[]> => {
  // Simulate API delay for realism
  await new Promise(resolve => setTimeout(resolve, 300));
  return await storageService.getHistory(userId);
};
