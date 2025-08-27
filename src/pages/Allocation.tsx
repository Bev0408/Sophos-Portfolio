import React from 'react';
import type { Portfolio } from '../types/portfolio';
import InteractivePieChart from '../components/PieChart/InteractivePieChart';

interface AllocationProps {
  portfolio: Portfolio;
  onPortfolioChange: (portfolio: Portfolio) => void;
}

const Allocation: React.FC<AllocationProps> = ({ portfolio, onPortfolioChange }) => {
  return (
    <section>
      <h2 className="text-2xl font-semibold mb-4">Portfolio Allocation</h2>
      <InteractivePieChart portfolio={portfolio} onPortfolioChange={onPortfolioChange} />
    </section>
  );
};

export default Allocation;
