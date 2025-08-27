import React from 'react';
import type { Portfolio } from '../types/portfolio';
import PortfolioInput from '../components/PortfolioInput/PortfolioInput';

interface HomeProps {
  portfolio: Portfolio;
  onPortfolioChange: (portfolio: Portfolio) => void;
}

const Home: React.FC<HomeProps> = ({ portfolio, onPortfolioChange }) => {
  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-semibold mb-4">Portfolio Setup</h2>
        <PortfolioInput portfolio={portfolio} onPortfolioChange={onPortfolioChange} />
      </section>
    </div>
  );
};

export default Home;
