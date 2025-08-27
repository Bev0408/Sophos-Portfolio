import { useState, useCallback } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import type { Portfolio } from '../../types/portfolio';
import { savePortfolio } from '../../utils/storage';

interface InteractivePieChartProps {
  portfolio: Portfolio;
  onPortfolioChange: (portfolio: Portfolio) => void;
}

interface PieDataPoint {
  name: string;
  value: number;
  ticker: string;
  color: string;
}

const COLORS = [
  '#3b82f6', // blue-500
  '#10b981', // green-500
  '#f59e0b', // amber-500
  '#ef4444', // red-500
  '#8b5cf6', // purple-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
  '#84cc16', // lime-500
  '#ec4899', // pink-500
  '#6366f1', // indigo-500
];

const InteractivePieChart = ({ portfolio, onPortfolioChange }: InteractivePieChartProps) => {
  const [allocationEdits, setAllocationEdits] = useState<{ [key: string]: number }>({});

  // Prepare data for the pie chart
  const pieData: PieDataPoint[] = portfolio.assets.map((asset, index) => ({
    name: asset.ticker,
    value: asset.allocation,
    ticker: asset.ticker,
    color: COLORS[index % COLORS.length],
  }));

  // Handle manual allocation input changes
  const handleAllocationChange = useCallback((ticker: string, newValue: number) => {
    setAllocationEdits(prev => ({ ...prev, [ticker]: newValue }));
  }, []);

  // Apply allocation changes to the portfolio
  const applyAllocationChanges = useCallback(() => {
    if (Object.keys(allocationEdits).length === 0) return;

    const updatedAssets = portfolio.assets.map(asset => {
      const newAllocation = allocationEdits[asset.ticker];
      return newAllocation !== undefined 
        ? { ...asset, allocation: Math.max(0, Math.min(100, newAllocation)) }
        : asset;
    });

    const updatedPortfolio = {
      ...portfolio,
      assets: updatedAssets,
      updatedAt: new Date(),
    };

    savePortfolio(updatedPortfolio);
    onPortfolioChange(updatedPortfolio);
    setAllocationEdits({});
  }, [portfolio, allocationEdits, onPortfolioChange]);

  // Auto-rebalance to ensure allocations sum to 100%
  const autoRebalance = useCallback(() => {
    if (portfolio.assets.length === 0) return;

    const equalAllocation = parseFloat((100 / portfolio.assets.length).toFixed(2));
    const updatedAssets = portfolio.assets.map(asset => ({
      ...asset,
      allocation: equalAllocation,
    }));

    // Adjust the last asset to ensure exact 100% total
    const totalSoFar = updatedAssets.slice(0, -1).reduce((sum, asset) => sum + asset.allocation, 0);
    if (updatedAssets.length > 0) {
      updatedAssets[updatedAssets.length - 1].allocation = parseFloat((100 - totalSoFar).toFixed(2));
    }

    const updatedPortfolio = {
      ...portfolio,
      assets: updatedAssets,
      updatedAt: new Date(),
    };

    savePortfolio(updatedPortfolio);
    onPortfolioChange(updatedPortfolio);
  }, [portfolio, onPortfolioChange]);

  // Calculate total allocation
  const totalAllocation = portfolio.assets.reduce((sum, asset) => {
    const editValue = allocationEdits[asset.ticker];
    return sum + (editValue !== undefined ? editValue : asset.allocation);
  }, 0);

  // Custom tooltip for the pie chart
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <div className="bg-white dark:bg-[#374151] p-3 border rounded shadow-lg">
          <p className="font-medium">{data.payload.ticker}</p>
          <p className="text-sm text-[#6b7280] dark:text-[#9ca3af]">
            {data.value.toFixed(2)}% allocation
          </p>
        </div>
      );
    }
    return null;
  };

  if (portfolio.assets.length === 0) {
    return (
      <div className="bg-[#ffffff] dark:bg-[#1f2937] p-6 rounded-lg shadow-md text-center">
        <h2 className="text-xl font-bold mb-4">Portfolio Allocation</h2>
        <p className="text-[#6b7280] dark:text-[#9ca3af]">
          Add assets to your portfolio to see the allocation chart
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#ffffff] dark:bg-[#1f2937] p-6 rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Portfolio Allocation</h2>
        <div className="flex gap-2">
          <button
            onClick={autoRebalance}
            className="px-3 py-1 bg-[#10b981] text-white rounded text-sm hover:bg-[#059669] transition-colors"
          >
            Auto-Rebalance
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="h-80">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={100}
                paddingAngle={0}
                dataKey="value"
                fill="#8884d8"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Manual Allocation Controls */}
        <div>
          <h3 className="text-lg font-medium mb-3">Adjust Allocations</h3>
          <div className="space-y-3">
            {portfolio.assets.map((asset, index) => {
              const editValue = allocationEdits[asset.ticker];
              const currentValue = editValue !== undefined ? editValue : asset.allocation;
              
              return (
                <div key={asset.ticker} className="flex items-center gap-3">
                  <div 
                    className="w-4 h-4 rounded" 
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <div className="flex-1 min-w-0">
                    <label className="block text-sm font-medium text-truncate">
                      {asset.ticker}
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="0.1"
                      value={currentValue}
                      onChange={(e) => handleAllocationChange(asset.ticker, parseFloat(e.target.value))}
                      className="w-20"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={currentValue}
                      onChange={(e) => handleAllocationChange(asset.ticker, parseFloat(e.target.value) || 0)}
                      className="w-16 px-2 py-1 text-sm border border-[#d1d5db] rounded focus:outline-none focus:ring-1 focus:ring-[#3b82f6]"
                    />
                    <span className="text-sm text-[#6b7280] dark:text-[#9ca3af]">%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Total and Actions */}
          <div className="mt-4 pt-4 border-t border-[#e5e7eb] dark:border-[#374151]">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-medium">Total:</span>
              <span className={`text-sm font-medium ${
                Math.abs(totalAllocation - 100) < 0.01 
                  ? 'text-[#10b981]' 
                  : 'text-[#ef4444]'
              }`}>
                {totalAllocation.toFixed(2)}%
              </span>
            </div>
            
            {Object.keys(allocationEdits).length > 0 && (
              <div className="flex gap-2">
                <button
                  onClick={applyAllocationChanges}
                  className="flex-1 px-3 py-2 bg-[#2563eb] text-white rounded text-sm hover:bg-[#1d4ed8] transition-colors"
                >
                  Apply Changes
                </button>
                <button
                  onClick={() => setAllocationEdits({})}
                  className="px-3 py-2 bg-[#6b7280] text-white rounded text-sm hover:bg-[#4b5563] transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
            
            {Math.abs(totalAllocation - 100) > 0.01 && (
              <p className="text-xs text-[#ef4444] mt-2">
                ⚠️ Total allocation must equal 100% for analysis
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default InteractivePieChart;
