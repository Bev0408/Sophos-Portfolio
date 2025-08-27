import React, { useEffect, useMemo } from 'react';
import type { Portfolio } from '../../types/portfolio';

declare global {
  interface Window {
    TradingView?: any;
  }
}

let tvScriptLoadingPromise: Promise<void> | null = null;

function ensureTradingViewScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.TradingView) return Promise.resolve();
  if (!tvScriptLoadingPromise) {
    tvScriptLoadingPromise = new Promise<void>((resolve, reject) => {
      const scriptId = 'tradingview-widget-script';
      if (document.getElementById(scriptId)) {
        // If script tag exists, wait a tick and resolve when global is ready
        const check = () => (window.TradingView ? resolve() : setTimeout(check, 50));
        check();
        return;
      }
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://s3.tradingview.com/tv.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load TradingView tv.js'));
      document.head.appendChild(script);
    });
  }
  return tvScriptLoadingPromise;
}

interface AssetChartsProps {
  portfolio: Portfolio;
}

const AssetCharts: React.FC<AssetChartsProps> = ({ portfolio }) => {
  const assets = useMemo(
    () => (portfolio?.assets || []).filter(a => a?.ticker && a.ticker.trim().length > 0),
    [portfolio]
  );

  const theme = useMemo(() => {
    if (typeof document === 'undefined') return 'light';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }, []);

  const containers = useMemo(() => {
    return assets.map((a, idx) => ({
      key: `${a.ticker}-${idx}`,
      id: `tv_widget_${a.ticker.replace(/[^a-zA-Z0-9_]/g, '_')}_${idx}`,
      ticker: a.ticker,
    }));
  }, [assets]);

  useEffect(() => {
    let cancelled = false;
    ensureTradingViewScript()
      .then(() => {
        if (cancelled || !window.TradingView) return;
        containers.forEach(({ id, ticker }) => {
          const container = document.getElementById(id);
          if (!container) return;
          // Clear previous content if any
          container.innerHTML = '';
          try {
            new window.TradingView.widget({
              autosize: true,
              symbol: ticker,
              interval: 'D',
              timezone: 'Etc/UTC',
              theme,
              style: '1',
              locale: 'en',
              hide_top_toolbar: false,
              hide_legend: false,
              withdateranges: true,
              range: '12M',
              allow_symbol_change: true,
              container_id: id,
            });
          } catch (e) {
            console.warn(`TradingView widget init failed for ${ticker}`, e);
          }
        });
      })
      .catch((e) => console.warn('TradingView script load failed:', e));

    return () => {
      cancelled = true;
      // Best-effort cleanup: clear containers; widgets are detached with DOM removal
      containers.forEach(({ id }) => {
        const container = document.getElementById(id);
        if (container) container.innerHTML = '';
      });
    };
  }, [containers, theme]);

  if (assets.length === 0) {
    return (
      <div className="p-4 bg-[#f9fafb] dark:bg-[#0f172a] rounded border border-[#e5e7eb] dark:border-[#1f2937] text-sm">
        Add assets to see embedded TradingView price charts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {containers.map(({ key, id, ticker }) => (
        <div key={key} className="bg-white dark:bg-[#0b1220] border border-[#e5e7eb] dark:border-[#1f2937] rounded-lg shadow-sm">
          <div className="p-3 border-b border-[#e5e7eb] dark:border-[#1f2937] flex items-center justify-between">
            <div className="font-medium">{ticker}</div>
            <div className="text-xs text-[#6b7280]">TradingView Widget</div>
          </div>
          <div className="w-full" style={{ height: 420 }}>
            <div id={id} style={{ width: '100%', height: '100%' }} />
          </div>
        </div>
      ))}
    </div>
  );
};

export default AssetCharts;
