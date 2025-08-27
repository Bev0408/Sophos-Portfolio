import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import type { Asset, Portfolio } from '../../types/portfolio';
import { savePortfolio } from '../../utils/storage';
import { validateTicker } from '../../utils/dataFetching';

interface PortfolioInputProps {
  portfolio: Portfolio;
  onPortfolioChange: (portfolio: Portfolio) => void;
}

const PortfolioInput = ({ portfolio, onPortfolioChange }: PortfolioInputProps) => {
  const [newTicker, setNewTicker] = useState('');
  const [newAllocation, setNewAllocation] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  
  // Validate ticker using the data fetching service
  const handleTickerValidation = async (ticker: string): Promise<boolean> => {
    setIsValidating(true);
    
    try {
      const isValid = await validateTicker(ticker);
      return isValid;
    } finally {
      setIsValidating(false);
    }
  };
  
  // Calculate the total allocation
  const getTotalAllocation = (assets: Asset[]): number => {
    return assets.reduce((sum, asset) => sum + asset.allocation, 0);
  };
  
  // Handle form submission for adding a new asset
  const handleAddAsset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!newTicker.trim()) {
      setError('Ticker symbol is required');
      return;
    }
    
    if (newAllocation <= 0) {
      setError('Allocation must be greater than 0');
      return;
    }
    
    // Check if ticker already exists in portfolio
    if (portfolio.assets.some(asset => asset.ticker.toUpperCase() === newTicker.toUpperCase())) {
      setError('This asset is already in your portfolio');
      return;
    }
    
    // Validate ticker
    const isValid = await handleTickerValidation(newTicker);
    if (!isValid) {
      setError('Invalid ticker symbol');
      return;
    }
    
    // Check total allocation
    const currentTotal = getTotalAllocation(portfolio.assets);
    if (currentTotal + newAllocation > 100) {
      setError('Total allocation cannot exceed 100%');
      return;
    }
    
    // Add new asset
    const updatedAssets = [
      ...portfolio.assets,
      {
        ticker: newTicker.toUpperCase(),
        allocation: newAllocation,
      }
    ];
    
    const updatedPortfolio = {
      ...portfolio,
      assets: updatedAssets,
      updatedAt: new Date()
    };
    
    // Update storage and notify parent
    savePortfolio(updatedPortfolio);
    onPortfolioChange(updatedPortfolio);
    
    // Reset form
    setNewTicker('');
    setNewAllocation(0);
  };
  
  // Remove an asset from portfolio
  const handleRemoveAsset = (tickerToRemove: string) => {
    const updatedAssets = portfolio.assets.filter(
      asset => asset.ticker !== tickerToRemove
    );
    
    const updatedPortfolio = {
      ...portfolio,
      assets: updatedAssets,
      updatedAt: new Date()
    };
    
    savePortfolio(updatedPortfolio);
    onPortfolioChange(updatedPortfolio);
  };
  
  // Notify parent component of portfolio changes on component mount only
  useEffect(() => {
    onPortfolioChange(portfolio);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  
  return (
    <div className="bg-[#ffffff] dark:bg-[#1f2937] p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-bold mb-4">Portfolio Assets</h2>
      
      {/* Asset list */}
      {portfolio.assets.length > 0 ? (
        <div className="mb-6">
          <h3 className="text-lg font-medium mb-2">Current Assets</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b dark:border-[#374151]">
                  <th className="py-2">Ticker</th>
                  <th className="py-2">Allocation (%)</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.assets.map((asset) => (
                  <tr key={asset.ticker} className="border-b dark:border-[#374151]">
                    <td className="py-2">{asset.ticker}</td>
                    <td className="py-2">{asset.allocation}%</td>
                    <td className="py-2">
                      <button
                        onClick={() => handleRemoveAsset(asset.ticker)}
                        className="text-[#dc2626] hover:text-[#991b1b] dark:text-[#f87171] dark:hover:text-[#fca5a5]"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="font-medium">
                  <td className="py-2">Total</td>
                  <td className="py-2">{getTotalAllocation(portfolio.assets)}%</td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-[#6b7280] dark:text-[#9ca3af] mb-4">
          No assets in portfolio. Add your first asset below.
        </p>
      )}
      
      {/* Add new asset form */}
      <form onSubmit={handleAddAsset} className="space-y-4">
        <h3 className="text-lg font-medium">Add New Asset</h3>
        
        {error && (
          <div className="bg-[#fee2e2] border-l-4 border-[#ef4444] text-[#b91c1c] p-4 mb-4" role="alert">
            <p>{error}</p>
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ticker" className="block text-sm font-medium mb-1">
              Ticker Symbol
            </label>
            <input
              type="text"
              id="ticker"
              placeholder="e.g., AAPL, BTC-USD"
              value={newTicker}
              onChange={(e) => setNewTicker(e.target.value)}
              className="w-full px-3 py-2 border border-[#d1d5db] rounded-md focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              required
            />
          </div>
          
          <div>
            <label htmlFor="allocation" className="block text-sm font-medium mb-1">
              Allocation (%)
            </label>
            <input
              type="number"
              id="allocation"
              min="0.1"
              max="100"
              step="0.1"
              value={newAllocation || ''}
              onChange={(e) => setNewAllocation(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-[#d1d5db] rounded-md focus:outline-none focus:ring-2 focus:ring-[#3b82f6]"
              required
            />
          </div>
        </div>
        
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isValidating}
            className="px-4 py-2 bg-[#2563eb] text-white rounded-md hover:bg-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#3b82f6] focus:ring-offset-2 disabled:opacity-50"
          >
            {isValidating ? 'Validating...' : 'Add Asset'}
          </button>
        </div>
      </form>
      
      {/* Help text */}
      <div className="mt-6 text-sm text-[#6b7280] dark:text-[#9ca3af]">
        <p><strong>Note:</strong> Total allocation must equal 100% for analysis. You can add assets now and adjust allocations later using the pie chart.</p>
      </div>
    </div>
  );
};

export default PortfolioInput;
