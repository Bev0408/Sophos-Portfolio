import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createChart, ColorType, LineSeries } from 'lightweight-charts';
import type { Portfolio } from '../../types/portfolio';
import { fetchAssetData, type AssetData } from '../../utils/dataFetching';

interface AssetAnalysisChartsProps {
  portfolio: Portfolio;
}

const useTheme = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return theme;
};

const AssetPricePanel: React.FC<{ ticker: string }> = ({ ticker }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const seriesRef = useRef<any>(null);
  const smaRef = useRef<any>(null);
  const [data, setData] = useState<AssetData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAssetData(ticker, '1y', '1d')
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [ticker]);

  useEffect(() => {
    if (!containerRef.current || !data?.prices?.length) return;

    // Cleanup old chart
    if (chartRef.current) {
      try { chartRef.current.remove(); } catch {}
      chartRef.current = null;
      seriesRef.current = null;
      smaRef.current = null;
    }

    const container = containerRef.current;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight || 360,
      layout: {
        background: { type: ColorType.Solid, color: theme === 'dark' ? '#0b1220' : '#ffffff' },
        textColor: theme === 'dark' ? '#e5e7eb' : '#111827',
      },
      grid: {
        vertLines: { visible: true, color: theme === 'dark' ? '#1f2937' : '#e5e7eb' },
        horzLines: { visible: true, color: theme === 'dark' ? '#1f2937' : '#e5e7eb' },
      },
      rightPriceScale: { borderColor: theme === 'dark' ? '#374151' : '#d1d5db' },
      timeScale: { borderColor: theme === 'dark' ? '#374151' : '#d1d5db' },
      localization: { locale: 'en-GB' },
    });
    chartRef.current = chart;

    const main = chart.addSeries(LineSeries, {
      color: '#3b82f6',
      lineWidth: 2,
    });
    seriesRef.current = main;

    // Map to UTCTimestamp seconds
    const lineData = data.prices.map(p => ({
      time: Math.floor(new Date(p.date + 'T00:00:00Z').getTime() / 1000),
      value: p.close,
    }));
    main.setData(lineData);

    // Optional: simple SMA(20)
    try {
      const period = 20;
      const smaData: Array<{ time: number; value: number } | { time: number } & any> = [];
      let sum = 0;
      for (let i = 0; i < lineData.length; i++) {
        sum += lineData[i].value;
        if (i >= period) sum -= lineData[i - period].value;
        if (i >= period - 1) {
          smaData.push({ time: lineData[i].time, value: Number((sum / period).toFixed(2)) });
        }
      }
      const sma = chart.addSeries(LineSeries, {
        color: '#9CA3AF',
        lineWidth: 1,
        lineStyle: 1 as any, // dashed
      });
      sma.setData(smaData as any);
      smaRef.current = sma;
    } catch {}

    try { chart.timeScale().fitContent(); } catch {}

    const onResize = () => {
      if (!containerRef.current || !chartRef.current) return;
      chartRef.current.resize(containerRef.current.clientWidth, containerRef.current.clientHeight || 360);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      try { chart.remove(); } catch {}
      chartRef.current = null;
      seriesRef.current = null;
      smaRef.current = null;
    };
  }, [data, theme]);

  return (
    <div className="bg-white dark:bg-[#0b1220] border border-[#e5e7eb] dark:border-[#1f2937] rounded-lg shadow-sm">
      <div className="p-3 border-b border-[#e5e7eb] dark:border-[#1f2937] flex items-center justify-between">
        <div className="font-medium">{ticker}</div>
        <div className="text-xs text-[#6b7280]">Custom (Lightweight Charts)</div>
      </div>
      {error && (
        <div className="p-3 text-sm text-[#b91c1c] bg-[#fee2e2]">{error}</div>
      )}
      <div className="w-full" style={{ height: 360 }}>
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-[#6b7280]">Loading...</div>
        ) : (
          <div ref={containerRef} className="w-full h-full" />
        )}
      </div>
    </div>
  );
};

const AssetAnalysisCharts: React.FC<AssetAnalysisChartsProps> = ({ portfolio }) => {
  const assets = useMemo(() => (portfolio?.assets || []).filter(a => a?.ticker), [portfolio]);
  if (assets.length === 0) return null;
  return (
    <div className="space-y-6">
      {assets.map((a, idx) => (
        <AssetPricePanel key={`${a.ticker}-${idx}`} ticker={a.ticker} />
      ))}
    </div>
  );
};

export default AssetAnalysisCharts;
