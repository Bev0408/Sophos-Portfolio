// Data fetching utilities for financial data with CORS handling

export interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AssetData {
  ticker: string;
  name: string;
  prices: PriceData[];
  currentPrice: number;
  change: number;
  changePercent: number;
}

// Generate realistic mock price data for demonstration
const generateMockPriceData = (
  _ticker: string, 
  startPrice: number, 
  days: number = 252, // 1 year of trading days
  volatility: number = 0.02
): PriceData[] => {
  const prices: PriceData[] = [];
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  let currentPrice = startPrice;
  
  for (let i = 0; i < days; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);
    
    // Generate realistic price movement using random walk
    const dailyReturn = (Math.random() - 0.5) * volatility * 2;
    const prevClose = currentPrice;
    
    // Generate OHLC data
    const open = prevClose * (1 + (Math.random() - 0.5) * 0.005); // Small gap
    const dailyRange = open * volatility * (0.5 + Math.random() * 0.5);
    
    const high = open + dailyRange * Math.random();
    const low = open - dailyRange * Math.random();
    const close = open * (1 + dailyReturn);
    
    // Ensure OHLC relationships are correct
    const actualHigh = Math.max(open, close, high);
    const actualLow = Math.min(open, close, low);
    
    const volume = Math.floor(1000000 + Math.random() * 10000000); // Random volume
    
    prices.push({
      date: date.toISOString().split('T')[0],
      open: Number(open.toFixed(2)),
      high: Number(actualHigh.toFixed(2)),
      low: Number(actualLow.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume
    });
    
    currentPrice = close;
  }
  
  return prices;
};

// Mock asset database with realistic starting prices
const MOCK_ASSETS: { [key: string]: { name: string; startPrice: number; volatility: number } } = {
  'AAPL': { name: 'Apple Inc.', startPrice: 175.00, volatility: 0.025 },
  'MSFT': { name: 'Microsoft Corporation', startPrice: 350.00, volatility: 0.022 },
  'GOOGL': { name: 'Alphabet Inc.', startPrice: 140.00, volatility: 0.024 },
  'AMZN': { name: 'Amazon.com Inc.', startPrice: 145.00, volatility: 0.028 },
  'META': { name: 'Meta Platforms Inc.', startPrice: 320.00, volatility: 0.030 },
  'TSLA': { name: 'Tesla Inc.', startPrice: 200.00, volatility: 0.040 },
  'NVDA': { name: 'NVIDIA Corporation', startPrice: 450.00, volatility: 0.035 },
  'JPM': { name: 'JPMorgan Chase & Co.', startPrice: 155.00, volatility: 0.020 },
  'V': { name: 'Visa Inc.', startPrice: 250.00, volatility: 0.018 },
  'JNJ': { name: 'Johnson & Johnson', startPrice: 160.00, volatility: 0.015 },
  'BTC-USD': { name: 'Bitcoin USD', startPrice: 45000.00, volatility: 0.050 },
  'ETH-USD': { name: 'Ethereum USD', startPrice: 2500.00, volatility: 0.055 },
  'DOGE-USD': { name: 'Dogecoin USD', startPrice: 0.08, volatility: 0.080 },
  'XRP-USD': { name: 'XRP USD', startPrice: 0.65, volatility: 0.070 }
};

/**
 * Fetch historical price data for a given ticker
 * This simulates yfinance functionality for demo purposes
 * In production, this would call a real API or proxy service
 */
export const fetchAssetData = async (
  ticker: string, 
  period: string = '1y',
  _interval: string = '1d'
): Promise<AssetData> => {
  // Simulate API call delay
  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));
  
  const assetInfo = MOCK_ASSETS[ticker.toUpperCase()];
  
  if (!assetInfo) {
    throw new Error(`Unknown ticker: ${ticker}`);
  }
  
  // Generate mock price data
  const days = period === '1y' ? 252 : period === '6mo' ? 126 : 30;
  const prices = generateMockPriceData(ticker, assetInfo.startPrice, days, assetInfo.volatility);
  
  // Calculate current metrics
  const currentPrice = prices[prices.length - 1].close;
  const prevPrice = prices[prices.length - 2]?.close || currentPrice;
  const change = currentPrice - prevPrice;
  const changePercent = (change / prevPrice) * 100;
  
  return {
    ticker: ticker.toUpperCase(),
    name: assetInfo.name,
    prices,
    currentPrice: Number(currentPrice.toFixed(2)),
    change: Number(change.toFixed(2)),
    changePercent: Number(changePercent.toFixed(2))
  };
};

/**
 * Fetch data for multiple assets
 * Handles batch requests with error handling
 */
export const fetchMultipleAssets = async (
  tickers: string[],
  period: string = '1y',
  interval: string = '1d'
): Promise<{ [ticker: string]: AssetData }> => {
  const results: { [ticker: string]: AssetData } = {};
  const promises = tickers.map(async ticker => {
    try {
      const data = await fetchAssetData(ticker, period, interval);
      results[ticker.toUpperCase()] = data;
    } catch (error) {
      console.error(`Failed to fetch data for ${ticker}:`, error);
      // Don't include failed requests in results
    }
  });
  
  await Promise.all(promises);
  return results;
};

/**
 * Validate if a ticker is supported
 * This replaces the mock validation in PortfolioInput
 */
export const validateTicker = async (ticker: string): Promise<boolean> => {
  try {
    await fetchAssetData(ticker);
    return true;
  } catch {
    return false;
  }
};

/**
 * Get returns data for portfolio optimization
 * Converts price data to returns format expected by Pyodide
 */
export const getReturnsData = (assetData: AssetData[]): { [ticker: string]: number[] } => {
  const returns: { [ticker: string]: number[] } = {};
  
  assetData.forEach(asset => {
    const assetReturns: number[] = [];
    
    for (let i = 1; i < asset.prices.length; i++) {
      const prevPrice = asset.prices[i - 1].close;
      const currentPrice = asset.prices[i].close;
      const return_ = (currentPrice - prevPrice) / prevPrice;
      assetReturns.push(return_);
    }
    
    returns[asset.ticker] = assetReturns;
  });
  
  return returns;
};

/**
 * CORS Proxy function (for future real API implementation)
 * This would handle calling actual yfinance through a CORS proxy
 */
export const fetchWithCORSProxy = async (url: string, proxyUrl?: string): Promise<any> => {
  const proxy = proxyUrl || 'https://cors-anywhere.herokuapp.com/';
  const response = await fetch(proxy + url);
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  return response.json();
};

// Types are already exported above, no need to re-export
