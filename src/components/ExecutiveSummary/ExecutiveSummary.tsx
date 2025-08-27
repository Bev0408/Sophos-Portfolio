import React, { useEffect, useMemo, useState } from 'react';
import type { Portfolio } from '../../types/portfolio';
import {
  calculateEfficientFrontier,
  runMonteCarloSimulation,
  type EfficientFrontierResult,
  type MonteCarloResult,
} from '../../utils/financialAnalysis';

interface ExecutiveSummaryProps {
  portfolio: Portfolio;
  years?: number;
  initialInvestment?: number;
  simulationCount?: number;
}

const formatPercent = (v: number | undefined | null) =>
  typeof v === 'number' && isFinite(v) ? `${(v * 100).toFixed(2)}%` : '—';

const formatNumber = (v: number | undefined | null, digits: number = 2) =>
  typeof v === 'number' && isFinite(v) ? v.toFixed(digits) : '—';

const formatCurrency = (v: number | undefined | null, currency = 'USD') =>
  typeof v === 'number' && isFinite(v)
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(v)
    : '—';

const ExecutiveSummary: React.FC<ExecutiveSummaryProps> = ({
  portfolio,
  years = 10,
  initialInvestment = 10000,
  simulationCount = 1000,
}) => {
  const hasAssets = useMemo(() => (portfolio?.assets || []).length > 0, [portfolio]);

  const [efResult, setEfResult] = useState<EfficientFrontierResult | null>(null);
  const [efError, setEfError] = useState<string | null>(null);
  const [efLoading, setEfLoading] = useState(false);

  const [mcResult, setMcResult] = useState<MonteCarloResult | null>(null);
  const [mcError, setMcError] = useState<string | null>(null);
  const [mcLoading, setMcLoading] = useState(false);

  useEffect(() => {
    if (!hasAssets) {
      setEfResult(null);
      setMcResult(null);
      return;
    }

    let cancelled = false;

    // Efficient Frontier
    setEfLoading(true);
    setEfError(null);
    calculateEfficientFrontier(portfolio)
      .then((res) => {
        if (!cancelled) setEfResult(res);
      })
      .catch((e) => {
        if (!cancelled) setEfError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setEfLoading(false);
      });

    // Monte Carlo (uses internal caching)
    setMcLoading(true);
    setMcError(null);
    runMonteCarloSimulation(portfolio, years, initialInvestment, simulationCount)
      .then((res) => {
        if (!cancelled) setMcResult(res);
      })
      .catch((e) => {
        if (!cancelled) setMcError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setMcLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasAssets, portfolio, years, initialInvestment, simulationCount]);

  const cagrFromMedian = useMemo(() => {
    if (!mcResult?.statistics?.median_final_value || !years || !initialInvestment) return null;
    const ratio = mcResult.statistics.median_final_value / initialInvestment;
    if (ratio <= 0) return null;
    return Math.pow(ratio, 1 / years) - 1;
  }, [mcResult, years, initialInvestment]);

  if (!hasAssets) return null;

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Efficient Frontier Summary */}
        <div className="bg-white dark:bg-[#0b1220] border border-[#e5e7eb] dark:border-[#1f2937] rounded-lg shadow-sm">
          <div className="p-4 border-b border-[#e5e7eb] dark:border-[#1f2937] flex items-center justify-between">
            <h3 className="font-semibold">Efficient Frontier Summary</h3>
            {efLoading && <span className="text-xs text-[#6b7280]">Loading…</span>}
          </div>
          {efError ? (
            <div className="p-4 text-sm text-[#b91c1c] bg-[#fee2e2]">{efError}</div>
          ) : (
            <div className="p-4 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs uppercase text-[#6b7280]" title="Portfolio with highest Sharpe ratio (risk-adjusted return)">Max Sharpe</div>
                <div className="mt-1 text-sm">Return: {formatPercent(efResult?.max_sharpe_ratio?.return)}</div>
                <div className="text-sm">Volatility: {formatPercent(efResult?.max_sharpe_ratio?.volatility)}</div>
                <div className="text-sm">Sharpe: {formatNumber(efResult?.max_sharpe_ratio?.sharpe_ratio, 2)}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-[#6b7280]" title="Portfolio with lowest volatility (risk)">Min Volatility</div>
                <div className="mt-1 text-sm">Return: {formatPercent(efResult?.min_volatility?.return)}</div>
                <div className="text-sm">Volatility: {formatPercent(efResult?.min_volatility?.volatility)}</div>
                <div className="text-sm">Sharpe: {formatNumber(efResult?.min_volatility?.sharpe_ratio, 2)}</div>
              </div>
            </div>
          )}
          <div className="px-4 pb-4 text-[11px] text-[#6b7280]">Annualized metrics estimated from historical returns.</div>
        </div>

        {/* Monte Carlo Summary */}
        <div className="bg-white dark:bg-[#0b1220] border border-[#e5e7eb] dark:border-[#1f2937] rounded-lg shadow-sm">
          <div className="p-4 border-b border-[#e5e7eb] dark:border-[#1f2937] flex items-center justify-between">
            <h3 className="font-semibold">Monte Carlo Summary</h3>
            {mcLoading && <span className="text-xs text-[#6b7280]">Running…</span>}
          </div>
          {mcError ? (
            <div className="p-4 text-sm text-[#b91c1c] bg-[#fee2e2]">{mcError}</div>
          ) : (
            <div className="p-4 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs uppercase text-[#6b7280]" title="Median ending portfolio value across simulations">Median Final Value</div>
                <div className="mt-1 text-sm">{formatCurrency(mcResult?.statistics?.median_final_value)}</div>
                <div className="text-xs text-[#6b7280]">Initial: {formatCurrency(initialInvestment)}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-[#6b7280]" title="5th to 95th percentile of ending values">90% CI (Final)</div>
                <div className="mt-1 text-sm">
                  {formatCurrency(mcResult?.statistics?.lower_ci)} — {formatCurrency(mcResult?.statistics?.upper_ci)}
                </div>
                <div className="text-xs text-[#6b7280]">Horizon: {years}y · Sims: {simulationCount}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-[#6b7280]" title="Approx. annualized growth from median final value">Median CAGR (approx)</div>
                <div className="mt-1 text-sm">{formatPercent(cagrFromMedian ?? null)}</div>
                <div className="text-xs text-[#6b7280]">From median final value</div>
              </div>
            </div>
          )}
          <div className="px-4 pb-4 text-[11px] text-[#6b7280]">Simulated daily returns from historical distribution; results are illustrative.</div>
        </div>
      </div>
    </div>
  );
};

export default ExecutiveSummary;
