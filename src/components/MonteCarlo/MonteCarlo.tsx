import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Portfolio } from '../../types/portfolio';
import { runMonteCarloSimulation, type MonteCarloResult } from '../../utils/financialAnalysis';
import { createChart, ColorType, LineStyle, LineSeries, type IChartApi, type ISeriesApi } from 'lightweight-charts';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

interface MonteCarloProps {
  portfolio: Portfolio;
}

const MonteCarlo: React.FC<MonteCarloProps> = ({ portfolio }) => {
  const [years, setYears] = useState<number>(10);
  const [initialInvestment, setInitialInvestment] = useState<number>(10000);
  const [simulationCount, setSimulationCount] = useState<number>(1000);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MonteCarloResult | null>(null);

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRefs = useRef<{ [key: string]: ISeriesApi<'Line'> }>({});

  const canRun = useMemo(() => portfolio && portfolio.assets && portfolio.assets.length > 0, [portfolio]);

  // Build histogram of final values for distribution visualization
  const histogramData = useMemo(() => {
    if (!result) return [] as { label: string; count: number }[];
    const values = result.final_values;
    if (!values || values.length === 0) return [] as { label: string; count: number }[];

    const min = Math.min(...values);
    const max = Math.max(...values);
    if (!isFinite(min) || !isFinite(max)) return [] as { label: string; count: number }[];

    const bins = 20;
    const width = Math.max((max - min) / bins, Math.max(1, (min + max) / 200));
    const edges: number[] = Array.from({ length: bins + 1 }, (_, i) => min + i * width);
    const counts = new Array(bins).fill(0) as number[];

    for (const v of values) {
      let idx = Math.floor((v - min) / width);
      if (idx >= bins) idx = bins - 1; // include max in last bin
      if (idx < 0) idx = 0;
      counts[idx] += 1;
    }

    const fmt = (n: number) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    const data = counts.map((c, i) => {
      const a = edges[i];
      const b = edges[i + 1];
      return { label: `${fmt(a)}–${fmt(b)}`, count: c };
    });

    return data;
  }, [result]);

  const runSimulation = useCallback(async () => {
    if (!canRun) return;
    setLoading(true);
    setError(null);
    try {
      const res = await runMonteCarloSimulation(portfolio, years, initialInvestment, simulationCount);
      setResult(res);
    } catch (e: any) {
      console.error('Monte Carlo error:', e);
      setError(e?.message || 'Failed to run simulation');
    } finally {
      setLoading(false);
    }
  }, [canRun, portfolio, years, initialInvestment, simulationCount]);

  useEffect(() => {
    // Initialize chart when container mounts
    if (!chartContainerRef.current) return;
    if (chartRef.current) return; // already created

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'white' },
        textColor: '#111827',
      },
      grid: {
        vertLines: { color: 'rgba(0,0,0,0.05)' },
        horzLines: { color: 'rgba(0,0,0,0.05)' },
      },
      height: 320,
      crosshair: { mode: 0 },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false },
    });

    chartRef.current = chart;
    console.log('MonteCarlo chart created; addSeries type:', typeof (chart as any).addSeries);

    const handleResize = () => {
      if (!chartContainerRef.current || !chartRef.current) return;
      const rect = chartContainerRef.current.getBoundingClientRect();
      chartRef.current.applyOptions({ width: Math.floor(rect.width) });
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
      seriesRefs.current = {} as any;
    };
  }, []);

  // Helper to add or get a line series by key
  const getSeries = useCallback((key: string, color: string, lineStyle: number = LineStyle.Solid) => {
    const chart = chartRef.current;
    if (!chart) {
      console.warn('MonteCarlo: chart not initialized');
      return null;
    }
    const chartAny: any = chart;
    if (typeof chartAny.addSeries !== 'function') {
      console.warn('MonteCarlo: chart API missing addSeries (v5). Skipping series creation. Chart object:', chartAny);
      return null;
    }
    if (seriesRefs.current[key]) return seriesRefs.current[key];
    const s = chartAny.addSeries(LineSeries, { color, lineWidth: 2, lineStyle });
    seriesRefs.current[key] = s;
    return s;
  }, []);

  // Render/Update chart when results change
  useEffect(() => {
    if (!result || !chartRef.current) return;

    const chart = chartRef.current as any;
    if (typeof chart.addSeries !== 'function') {
      console.warn('MonteCarlo: chart API invalid during render (missing addSeries). Aborting series rendering.');
      return;
    }

    // Clear existing series (support both classic and v5 primitives)
    Object.values(seriesRefs.current).forEach((s: any) => {
      try {
        if (typeof chart.removeSeries === 'function') {
          chart.removeSeries(s);
        } else if (s && typeof s.remove === 'function') {
          s.remove();
        }
      } catch {}
    });
    seriesRefs.current = {} as any;

    // Build time axis as sequential days from now
    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);

    const toTime = (dayIndex: number) => {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + dayIndex);
      // lightweight-charts expects seconds since epoch for UTCTimestamp
      return Math.floor(d.getTime() / 1000);
    };

    const { time_points, percentiles, trajectories } = result;

    // Percentile lines: 10, 50, 90
    const p10 = getSeries('p10', '#9CA3AF');
    const p50 = getSeries('p50', '#1F2937');
    const p90 = getSeries('p90', '#9CA3AF');

    if (p10 && p50 && p90) {
      p10.setData(time_points.map((t, i) => ({ time: toTime(i), value: percentiles['10%'][i] })));
      p50.setData(time_points.map((t, i) => ({ time: toTime(i), value: percentiles['50%'][i] })));
      p90.setData(time_points.map((t, i) => ({ time: toTime(i), value: percentiles['90%'][i] })));
    }

    // Add a few sample trajectories (up to 5)
    const maxTraj = Math.min(trajectories.length, 5);
    for (let k = 0; k < maxTraj; k++) {
      const color = 'rgba(239, 68, 68, 0.6)'; // red-ish
      const s = getSeries(`traj_${k}`, color, LineStyle.Dotted);
      if (s) {
        s.setData(time_points.map((t, i) => ({ time: toTime(i), value: trajectories[k][i] })));
      }
    }

    chart.timeScale().fitContent();
  }, [result, getSeries]);

  return (
    <div className="p-4 bg-white dark:bg-[#0b1220] border border-[#e5e7eb] dark:border-[#1f2937] rounded-lg shadow-sm">
      <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Years</label>
          <input
            type="number"
            min={1}
            max={50}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            className="w-full rounded border px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Initial Investment</label>
          <input
            type="number"
            min={100}
            step={100}
            value={initialInvestment}
            onChange={(e) => setInitialInvestment(Number(e.target.value))}
            className="w-full rounded border px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Simulations</label>
          <select
            value={simulationCount}
            onChange={(e) => setSimulationCount(Number(e.target.value))}
            className="w-full rounded border px-3 py-2"
          >
            <option value={250}>250</option>
            <option value={500}>500</option>
            <option value={1000}>1000</option>
            <option value={2000}>2000</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            onClick={runSimulation}
            disabled={!canRun || loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded disabled:opacity-50"
          >
            {loading ? 'Running...' : 'Run Simulation'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded bg-red-50 text-red-700 border border-red-200">
          {error}
        </div>
      )}

      <div className="mb-4">
        <div ref={chartContainerRef} className="w-full" style={{ minHeight: 320 }} />
      </div>

      {result && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="p-3 rounded bg-[#f9fafb] dark:bg-[#0f172a] border border-[#e5e7eb] dark:border-[#1f2937]">
            <div className="text-[#6b7280]">Median Final Value</div>
            <div className="text-lg font-semibold">{result.statistics.median_final_value.toLocaleString(undefined, { style: 'currency', currency: 'USD' })}</div>
          </div>
          <div className="p-3 rounded bg-[#f9fafb] dark:bg-[#0f172a] border border-[#e5e7eb] dark:border-[#1f2937]">
            <div className="text-[#6b7280]">5th Percentile</div>
            <div className="text-lg font-semibold">{result.statistics.lower_ci.toLocaleString(undefined, { style: 'currency', currency: 'USD' })}</div>
          </div>
          <div className="p-3 rounded bg-[#f9fafb] dark:bg-[#0f172a] border border-[#e5e7eb] dark:border-[#1f2937]">
            <div className="text-[#6b7280]">95th Percentile</div>
            <div className="text-lg font-semibold">{result.statistics.upper_ci.toLocaleString(undefined, { style: 'currency', currency: 'USD' })}</div>
          </div>
        </div>
      )}

      {result && histogramData.length > 0 && (
        <div className="mt-6">
          <div className="text-sm font-medium mb-2">Final Value Distribution (Histogram)</div>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" interval={0} tick={{ fontSize: 10 }} angle={-35} textAnchor="end" height={60} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => [v, 'Count']} />
                <Bar dataKey="count" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {!result && (
        <div className="text-sm text-[#6b7280]">Run the simulation to see projected portfolio value trajectories and percentile bands.</div>
      )}
    </div>
  );
};

export default MonteCarlo;
