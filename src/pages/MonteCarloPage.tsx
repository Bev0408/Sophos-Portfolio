import React from 'react';
import type { Portfolio } from '../types/portfolio';
import MonteCarlo from '../components/MonteCarlo/MonteCarlo';

interface MonteCarloPageProps {
  portfolio: Portfolio;
}

const MonteCarloPage: React.FC<MonteCarloPageProps> = ({ portfolio }) => {
  return (
    <section>
      <h2 className="text-2xl font-semibold mb-4" title="Simulate portfolio paths to assess outcome distribution">Monte Carlo Simulation</h2>
      <MonteCarlo portfolio={portfolio} />
    </section>
  );
};

export default MonteCarloPage;
