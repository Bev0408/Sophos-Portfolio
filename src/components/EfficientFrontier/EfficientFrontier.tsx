import { useState, useEffect, useRef } from 'react';
import { createChart, ColorType, LineSeries, createSeriesMarkers } from 'lightweight-charts';
import type { Portfolio } from '../../types/portfolio';
import { calculateEfficientFrontier, type EfficientFrontierResult } from '../../utils/financialAnalysis';

interface EfficientFrontierProps {
  portfolio: Portfolio;
}

interface ChartDataPoint {
  time: number; // volatility (used as x-axis)
  value: number; // return (used as y-axis)
  name: string;
  isOptimal?: boolean;
}

const EfficientFrontier = ({ portfolio }: EfficientFrontierProps) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<EfficientFrontierResult | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const seriesRef = useRef<any>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  // Calculate efficient frontier when portfolio changes
  useEffect(() => {
    if (portfolio.assets.length < 2) {
      setResults(null);
      setError(null);
      return;
    }

    const runCalculation = async () => {
      setLoading(true);
      setError(null);
      try {
        console.log('Starting efficient frontier calculation...');
        const frontierResults = await calculateEfficientFrontier(portfolio);
        setResults(frontierResults);
        console.log('Raw frontier results:', frontierResults);
        console.log('Portfolios data:', frontierResults.portfolios);
        console.log('Returns array length:', frontierResults.portfolios.returns?.length);
        console.log('Volatilities array length:', frontierResults.portfolios.volatilities?.length);
        
        // Convert results to chart data
        const returns = frontierResults.portfolios.returns || [];
        const volatilities = frontierResults.portfolios.volatilities || [];
        
        if (returns.length === 0 || volatilities.length === 0) {
          console.error('Empty returns or volatilities arrays');
          throw new Error('No efficient frontier data generated');
        }
        
        const plotData: ChartDataPoint[] = returns.map((ret, index) => ({
          time: volatilities[index] * 100, // volatility as time (x-axis) in percent
          value: ret, // return as value (y-axis) in decimal for percent priceFormat
          name: `Portfolio ${index + 1}`,
        }));

        // Add special points for optimal portfolios
        plotData.push({
          time: frontierResults.max_sharpe_ratio.volatility * 100,
          value: frontierResults.max_sharpe_ratio.return,
          name: 'Max Sharpe Ratio',
          isOptimal: true,
        });

        plotData.push({
          time: frontierResults.min_volatility.volatility * 100,
          value: frontierResults.min_volatility.return,
          name: 'Min Volatility',
          isOptimal: true,
        });

        // Sort by volatility (time) for line series and validate
        plotData.sort((a, b) => a.time - b.time);
        
        // Validate all data points
        const invalidPoints = plotData.filter(d => 
          isNaN(d.time) || isNaN(d.value) || 
          !isFinite(d.time) || !isFinite(d.value) ||
          typeof d.time !== 'number' || typeof d.value !== 'number'
        );
        
        if (invalidPoints.length > 0) {
          console.error('Invalid data points found:', invalidPoints);
          throw new Error(`Found ${invalidPoints.length} invalid data points`);
        }

        console.log('Data validation passed, setting chart data');
        setChartData(plotData);
        console.log('Efficient frontier calculation completed');
        console.log('Chart data sample:', plotData.slice(0, 3));
        console.log('Number of frontier points:', plotData.filter(d => !d.isOptimal).length);
        console.log('Number of optimal points:', plotData.filter(d => d.isOptimal).length);
      } catch (err) {
        console.error('Error calculating efficient frontier:', err);
        setError(err instanceof Error ? err.message : 'Failed to calculate efficient frontier');
      } finally {
        setLoading(false);
      }
    };

    runCalculation();
  }, [portfolio]);

  // Initialize TradingView chart
  useEffect(() => {
    if (chartData.length === 0 || !chartContainerRef.current) return;

    let drawCloud: () => void = () => {};
    let tsApiRef: any = null;

    try {
      console.log('Initializing TradingView chart with data:', chartData.length, 'points');
      
      // Clean up existing chart
      if (chartRef.current) {
        console.log('Cleaning up existing chart');
        chartRef.current.remove();
        chartRef.current = null;
        seriesRef.current = null;
      }

      // Create new chart
      console.log('Creating new chart');
      chartRef.current = createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight || 400,
        layout: { 
          background: { type: ColorType.Solid, color: '#ffffff' }, 
          textColor: '#333' 
        },
        grid: { 
          vertLines: { visible: true, color: '#e0e0e0' }, 
          horzLines: { visible: true, color: '#e0e0e0' } 
        },
        rightPriceScale: {
          borderColor: '#cccccc',
        },
        localization: {
          locale: 'en-GB',
          timeFormatter: (time: any) => {
            const num = typeof time === 'number'
              ? time
              : (typeof time === 'object' && time !== null && 'timestamp' in time ? Number((time as any).timestamp) : Number(time));
            return Number.isFinite(num) ? `${num.toFixed(0)}%` : '';
          },
        },
        timeScale: {
          borderColor: '#cccccc',
          tickMarkFormatter: (time: any) => {
            const num = typeof time === 'number' 
              ? time 
              : (typeof time === 'object' && time !== null && 'timestamp' in time ? Number((time as any).timestamp) : Number(time));
            return Number.isFinite(num) ? `${num.toFixed(0)}%` : '';
          },
        },
      });

      // Add line series for Efficient Frontier (v5.x API)
      console.log('Adding line series using v5.x API');
      seriesRef.current = chartRef.current.addSeries(LineSeries, {
        color: '#10b981',
        lineWidth: 3,
        priceFormat: {
          type: 'percent',
          precision: 2,
          minMove: 0.01,
        },
      });

      // Filter and validate data for line (exclude optimal points)
      const frontierData = chartData.filter(d => !d.isOptimal);
      console.log('Frontier data points:', frontierData.length);
      
      // Validate data format
      const validData = frontierData.filter(d => 
        typeof d.time === 'number' && 
        typeof d.value === 'number' && 
        !isNaN(d.time) && 
        !isNaN(d.value) &&
        isFinite(d.time) && 
        isFinite(d.value)
      );
      
      if (validData.length === 0) {
        console.error('No valid data points for chart');
        return;
      }
      
      console.log('Setting data:', validData.slice(0, 3));
      seriesRef.current.setData(validData);

      // Helper to ensure visible ranges include cloud extents
      const applyCloudRanges = () => {
        try {
          if (results?.random_cloud && chartRef.current && seriesRef.current) {
            const cloudVolsPct = results.random_cloud.volatilities.map(v => v * 100);
            const frontierTimes = validData.map(d => d.time);
            const allX = [...frontierTimes, ...cloudVolsPct, 0];
            const xMin = Math.min(...allX);
            const xMax = Math.max(...allX);
            const ts = chartRef.current.timeScale();
            if (ts && typeof ts.setVisibleRange === 'function' && Number.isFinite(xMin) && Number.isFinite(xMax)) {
              ts.setVisibleRange({ from: xMin, to: xMax });
            }

            // Expand Y autoscale to cloud as well
            const dataMin = Math.min(...validData.map(d => d.value));
            const dataMax = Math.max(...validData.map(d => d.value));
            const cloudMin = Math.min(...results.random_cloud.returns);
            const cloudMax = Math.max(...results.random_cloud.returns);
            const minValue = Math.min(dataMin, cloudMin);
            const maxValue = Math.max(dataMax, cloudMax);
            const pad = Math.max(0.01, (maxValue - minValue) * 0.05);
            seriesRef.current.applyOptions({
              autoscaleInfoProvider: (original: any) => {
                try { if (typeof original === 'function') original(); } catch {}
                return { priceRange: { minValue: minValue - pad, maxValue: maxValue + pad } } as any;
              }
            });
          }
        } catch (e) {
          console.warn('Failed to widen ranges for cloud:', e);
        }
      };
      applyCloudRanges();

      // Add markers for optimal portfolios
      const optimalPoints = chartData.filter(d => d.isOptimal);
      if (optimalPoints.length > 0) {
        console.log('Adding markers for optimal points (v5 markers API):', optimalPoints.length);
        const markers = optimalPoints.map(point => ({
          time: point.time,
          position: 'aboveBar' as const,
          color: point.name.includes('Sharpe') ? '#10b981' : '#ef4444',
          shape: 'circle' as const,
          text: point.name,
          size: 1,
        }));

        // v5: use createSeriesMarkers primitive instead of series.setMarkers
        createSeriesMarkers(seriesRef.current, markers);
      }

      // Add Capital Market Line (simple approximation with risk-free ~ 0)
      try {
        const maxSharpe = chartData.find(d => d.name === 'Max Sharpe Ratio');
        if (maxSharpe) {
          const cmlSeries = chartRef.current.addSeries(LineSeries, {
            color: '#9CA3AF',
            lineWidth: 1,
            // Dashed style; value is library enum at runtime, keep as any for local types
            lineStyle: 1 as any,
          });
          cmlSeries.setData([
            { time: 0, value: 0 },
            { time: maxSharpe.time, value: maxSharpe.value },
          ]);
        }
      } catch (e) {
        console.warn('Failed to draw Capital Market Line:', e);
      }

      // Define draw function for random portfolio cloud overlay if available
      drawCloud = () => {
        try {
          const canvas = overlayCanvasRef.current as HTMLCanvasElement | null;
          if (!canvas || !chartRef.current || !seriesRef.current || !results?.random_cloud) return;
          const container = chartContainerRef.current as HTMLDivElement;
          const wrapper = container.parentElement as HTMLDivElement; // relative wrapper
          const dpr = window.devicePixelRatio || 1;
          const width = ((wrapper?.clientWidth ?? container.clientWidth) || 1);
          const height = (((wrapper?.clientHeight ?? container.clientHeight) ?? 400) || 1);
          canvas.width = Math.max(1, Math.floor(width * dpr));
          canvas.height = Math.max(1, Math.floor(height * dpr));
          canvas.style.width = width + 'px';
          canvas.style.height = height + 'px';
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);
          // clip drawing strictly to the chart area to avoid bleed
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, width, height);
          ctx.clip();

          const ts: any = chartRef.current.timeScale();
          const prices = results.random_cloud.returns;
          const vols = results.random_cloud.volatilities;
          const s: any = seriesRef.current;

          // Helper to map price -> y
          const priceToCoord = (val: number) => {
            if (s && typeof s.priceToCoordinate === 'function') return s.priceToCoordinate(val);
            const ps = s?.priceScale?.();
            if (ps && typeof ps.priceToCoordinate === 'function') return ps.priceToCoordinate(val);
            return null;
          };

          // Interpolate X between existing series time coordinates
          const seriesTimes: number[] = (chartData.filter(d => !d.isOptimal)).map(d => d.time);
          if (seriesTimes.length < 2) return;
          const n = seriesTimes.length;

          // Pre-fetch coordinates for existing times
          const timeCoords: Array<number | null> = seriesTimes.map(t => ts.timeToCoordinate ? ts.timeToCoordinate(t) : null);
          if (timeCoords.some(c => c == null)) {
            // If times aren't ready yet, try again later
            requestAnimationFrame(drawCloud);
            return;
          }

          ctx.fillStyle = 'rgba(239, 68, 68, 0.6)';

          // Binary search to find segment for a given t
          const findLeftIndex = (t: number) => {
            let lo = 0, hi = n - 1;
            if (t < seriesTimes[0] || t > seriesTimes[n - 1]) return -1;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              const v = seriesTimes[mid];
              if (v === t) return mid;
              if (v < t) lo = mid + 1; else hi = mid - 1;
            }
            return Math.max(0, lo - 1);
          };

          for (let i = 0; i < Math.min(prices.length, vols.length); i++) {
            const t = vols[i] * 100; // match x-axis scaling
            let x: number | null = null;
            // 1) Try direct mapping if available
            if (typeof ts?.timeToCoordinate === 'function') {
              const cx = ts.timeToCoordinate(t);
              if (Number.isFinite(cx)) x = cx as number;
            }
            // 2) Fallback: interpolate/clamp using existing series times
            if (x == null) {
              const li = findLeftIndex(t);
              if (li < 0) {
                x = timeCoords[0] as number; // clamp left
              } else if (li >= n - 1) {
                x = timeCoords[n - 1] as number; // clamp right
              } else {
                const t1 = seriesTimes[li];
                const t2 = seriesTimes[li + 1];
                const x1 = timeCoords[li] as number;
                const x2 = timeCoords[li + 1] as number;
                if (isFinite(x1) && isFinite(x2) && t2 !== t1) {
                  const r = (t - t1) / (t2 - t1);
                  x = x1 + r * (x2 - x1);
                }
              }
            }

            const y = priceToCoord(prices[i]);
            if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) continue;
            if (y < 0 || y > height) continue; // skip points outside current viewport vertically
            if (x < 0 || x > width) continue;   // skip horizontally out-of-bounds too
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } catch (e) {
          console.warn('Cloud overlay draw skipped:', e);
        }
        finally {
          try { const canvas = overlayCanvasRef.current; const ctx = canvas?.getContext('2d'); ctx?.restore(); } catch {}
        }
      };

      // Subscribe to time scale changes (pan/zoom) to redraw overlay
      try {
        tsApiRef = chartRef.current.timeScale();
        if (tsApiRef && typeof tsApiRef.subscribeVisibleTimeRangeChange === 'function') {
          tsApiRef.subscribeVisibleTimeRangeChange(drawCloud);
        }
      } catch {}

      // Fit content to show all data
      console.log('Fitting chart content');
      try { chartRef.current.timeScale().fitContent(); } catch {}
      applyCloudRanges();
      drawCloud();

      console.log('Chart initialization completed successfully');
    } catch (error) {
      console.error('Error initializing TradingView chart:', error);
      setError('Failed to initialize chart: ' + (error instanceof Error ? error.message : 'Unknown error'));
    }

    // Handle resize
    const handleResize = () => {
      try {
        if (chartContainerRef.current && chartRef.current) {
          chartRef.current.resize(
            chartContainerRef.current.clientWidth,
            chartContainerRef.current.clientHeight || 400
          );
          // redraw overlay
          const canvas = overlayCanvasRef.current as HTMLCanvasElement | null;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
          // redraw points after resize
          // wrap in rAF for smoother render
          requestAnimationFrame(() => {
            try {
              const ts: any = chartRef.current?.timeScale?.();
              if (ts) {
                // small debounce via rAF is enough here
              }
              // call draw regardless; it will no-op if prerequisites are missing
              (drawCloud as any)();
            } catch {}
          });
        }
      } catch (error) {
        console.error('Error resizing chart:', error);
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      console.log('Cleaning up chart effect');
      window.removeEventListener('resize', handleResize);
      try {
        if (tsApiRef && typeof tsApiRef.unsubscribeVisibleTimeRangeChange === 'function') {
          tsApiRef.unsubscribeVisibleTimeRangeChange(drawCloud);
        }
      } catch {}
      try {
        if (chartRef.current) {
          chartRef.current.remove();
          chartRef.current = null;
        }
        seriesRef.current = null;
      } catch (error) {
        console.error('Error cleaning up chart:', error);
      }
    };
  }, [chartData, results]);


  if (portfolio.assets.length < 2) {
    return (
      <div className="bg-[#ffffff] dark:bg-[#1f2937] p-6 rounded-lg shadow-md text-center">
        <h2 className="text-xl font-bold mb-4">Efficient Frontier Analysis</h2>
        <p className="text-[#6b7280] dark:text-[#9ca3af]">
          Add at least 2 assets to your portfolio to see efficient frontier analysis
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#ffffff] dark:bg-[#1f2937] p-6 rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Efficient Frontier Analysis</h2>
        {loading && (
          <div className="flex items-center text-[#6b7280] dark:text-[#9ca3af]">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#3b82f6] mr-2"></div>
            Calculating...
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 p-3 bg-[#fee2e2] border border-[#fca5a5] text-[#dc2626] rounded">
          <p><strong>Error:</strong> {error}</p>
          <p className="text-sm mt-1">
            This might be due to insufficient data or correlation issues. Try with different assets.
          </p>
        </div>
      )}

      {results && !loading && (
        <div className="space-y-6">
          {/* Efficient Frontier Chart */}
          <div>
            <h3 className="text-lg font-medium mb-3">Risk-Return Efficient Frontier</h3>
            <div className="relative h-96 w-full border rounded-lg bg-white overflow-hidden">
              {chartData.length > 0 ? (
                <>
                  <div ref={chartContainerRef} className="w-full h-full" />
                  {/* Overlay canvas for random cloud */}
                  <canvas ref={overlayCanvasRef} className="absolute inset-0 pointer-events-none z-30"></canvas>
                  {/* Axis labels overlays */}
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-sm text-[#111827] z-30 pointer-events-none bg-white/90 px-2 py-1 rounded shadow-sm">
                    Risk (Volatility) %
                  </div>
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 -rotate-90 origin-left text-sm text-[#111827] z-30 pointer-events-none bg-white/90 px-2 py-1 rounded shadow-sm font-medium">
                    Expected Return %
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  <div className="text-center">
                    <p>No chart data available</p>
                    <p className="text-sm mt-2">Check console for debugging information</p>
                  </div>
                </div>
              )}
            </div>
            <div className="mt-2 text-sm text-[#6b7280] dark:text-[#9ca3af]">
              <p>• Green line: Efficient frontier curve ({chartData.filter(d => !d.isOptimal).length} portfolios)</p>
              <p>• Green/Red circles: Optimal portfolios ({chartData.filter(d => d.isOptimal).length} points)</p>
              <p>• X-axis: Volatility (Risk) • Y-axis: Expected Return</p>
              <p>• Total data points: {chartData.length}</p>
            </div>
          </div>

          {/* Optimal Portfolio Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#f3f4f6] dark:bg-[#374151] rounded-lg">
              <h4 className="font-medium text-[#10b981] mb-2">Maximum Sharpe Ratio Portfolio</h4>
              <div className="space-y-1 text-sm">
                <p><strong>Expected Return:</strong> {(results.max_sharpe_ratio.return * 100).toFixed(2)}%</p>
                <p><strong>Volatility:</strong> {(results.max_sharpe_ratio.volatility * 100).toFixed(2)}%</p>
                <p><strong>Sharpe Ratio:</strong> {results.max_sharpe_ratio.sharpe_ratio.toFixed(3)}</p>
                <div className="mt-2">
                  <p><strong>Allocation:</strong></p>
                  {portfolio.assets.map((asset, index) => (
                    <p key={asset.ticker} className="text-xs ml-2">
                      {asset.ticker}: {(results.max_sharpe_ratio.allocation[index] * 100).toFixed(1)}%
                    </p>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-[#f3f4f6] dark:bg-[#374151] rounded-lg">
              <h4 className="font-medium text-[#3b82f6] mb-2">Minimum Volatility Portfolio</h4>
              <div className="space-y-1 text-sm">
                <p><strong>Expected Return:</strong> {(results.min_volatility.return * 100).toFixed(2)}%</p>
                <p><strong>Volatility:</strong> {(results.min_volatility.volatility * 100).toFixed(2)}%</p>
                <p><strong>Sharpe Ratio:</strong> {results.min_volatility.sharpe_ratio.toFixed(3)}</p>
                <div className="mt-2">
                  <p><strong>Allocation:</strong></p>
                  {portfolio.assets.map((asset, index) => (
                    <p key={asset.ticker} className="text-xs ml-2">
                      {asset.ticker}: {(results.min_volatility.allocation[index] * 100).toFixed(1)}%
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Analysis Summary */}
          <div className="p-4 bg-[#f0f9ff] dark:bg-[#1e3a8a] rounded-lg">
            <h4 className="font-medium mb-2">Portfolio Analysis Summary</h4>
            <div className="text-sm space-y-1">
              <p>• <strong>{chartData.filter(d => !d.isOptimal).length}</strong> efficient portfolios calculated</p>
              <p>• <strong>Risk Range:</strong> {Math.min(...chartData.map(d => d.time)).toFixed(2)}% - {Math.max(...chartData.map(d => d.time)).toFixed(2)}% volatility</p>
              <p>• <strong>Return Range:</strong> {(Math.min(...chartData.map(d => d.value)) * 100).toFixed(2)}% - {(Math.max(...chartData.map(d => d.value)) * 100).toFixed(2)}% expected return</p>
              <p>• The efficient frontier shows optimal risk-return combinations for your asset selection</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EfficientFrontier;
