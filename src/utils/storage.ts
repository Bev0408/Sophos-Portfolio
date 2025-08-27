import type { Portfolio } from '../types/portfolio';

// LocalStorage keys
const PORTFOLIO_KEY = 'sophos_portfolio';

/**
 * Save portfolio to localStorage
 */
export const savePortfolio = (portfolio: Portfolio): void => {
  try {
    localStorage.setItem(PORTFOLIO_KEY, JSON.stringify({
      ...portfolio,
      updatedAt: new Date(),
    }));
  } catch (error) {
    console.error('Error saving portfolio to localStorage:', error);
  }
};

/**
 * Load portfolio from localStorage
 */
export const loadPortfolio = (): Portfolio | null => {
  try {
    const portfolioData = localStorage.getItem(PORTFOLIO_KEY);
    if (!portfolioData) return null;
    
    const portfolio = JSON.parse(portfolioData);
    return {
      ...portfolio,
      // Convert date strings back to Date objects
      createdAt: portfolio.createdAt ? new Date(portfolio.createdAt) : undefined,
      updatedAt: portfolio.updatedAt ? new Date(portfolio.updatedAt) : undefined,
    };
  } catch (error) {
    console.error('Error loading portfolio from localStorage:', error);
    return null;
  }
};

/**
 * Create a new portfolio
 */
export const createNewPortfolio = (): Portfolio => {
  const newPortfolio: Portfolio = {
    assets: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  
  savePortfolio(newPortfolio);
  return newPortfolio;
};

/**
 * Get current portfolio or create new one if none exists
 */
export const getOrCreatePortfolio = (): Portfolio => {
  return loadPortfolio() || createNewPortfolio();
};
