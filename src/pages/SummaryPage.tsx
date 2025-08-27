import React from 'react';
import type { Portfolio } from '../types/portfolio';
import ExecutiveSummary from '../components/ExecutiveSummary/ExecutiveSummary';

interface SummaryPageProps {
  portfolio: Portfolio;
}

const SummaryPage: React.FC<SummaryPageProps> = ({ portfolio }) => {
  return (
    <section>
      <h2 className="text-2xl font-semibold mb-4" title="Key metrics from Efficient Frontier and Monte Carlo">Executive Summary</h2>
      <ExecutiveSummary portfolio={portfolio} />
    </section>
  );
};

export default SummaryPage;
