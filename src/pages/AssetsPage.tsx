import React from 'react';
import type { Portfolio } from '../types/portfolio';
import AssetCharts from '../components/AssetCharts/AssetCharts';
import AssetAnalysisCharts from '../components/AssetCharts/AssetAnalysisCharts';

interface AssetsPageProps {
  portfolio: Portfolio;
}

const AssetsPage: React.FC<AssetsPageProps> = ({ portfolio }) => {
  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-2xl font-semibold mb-4" title="TradingView widgets per asset ticker">Asset Charts</h2>
        <AssetCharts portfolio={portfolio} />
      </section>

      <section>
        <h2 className="text-2xl font-semibold mb-4" title="Lightweight-charts price with SMA(20)">Custom Asset Analysis</h2>
        <AssetAnalysisCharts portfolio={portfolio} />
      </section>
    </div>
  );
};

export default AssetsPage;
