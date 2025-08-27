import React from 'react';
import type { Portfolio } from '../types/portfolio';
import EfficientFrontier from '../components/EfficientFrontier/EfficientFrontier';

interface EfficientFrontierPageProps {
  portfolio: Portfolio;
}

const EfficientFrontierPage: React.FC<EfficientFrontierPageProps> = ({ portfolio }) => {
  return (
    <section>
      <h2 className="text-2xl font-semibold mb-4" title="Expected annualized return vs volatility; Sharpe derived">Efficient Frontier Analysis</h2>
      <EfficientFrontier portfolio={portfolio} />
    </section>
  );
};

export default EfficientFrontierPage;
