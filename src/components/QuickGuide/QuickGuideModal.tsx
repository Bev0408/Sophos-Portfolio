import React, { useEffect } from 'react';

interface QuickGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const QuickGuideModal: React.FC<QuickGuideModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white dark:bg-[#0b1220] text-[#111827] dark:text-[#F9FAFB] w-[92vw] max-w-2xl rounded-lg shadow-xl border border-[#e5e7eb] dark:border-[#1f2937]">
        <div className="p-4 border-b border-[#e5e7eb] dark:border-[#1f2937] flex items-center justify-between">
          <h3 className="text-lg font-semibold">Quick Guide</h3>
          <button onClick={onClose} className="px-2 py-1 text-sm rounded hover:bg-[#f3f4f6] dark:hover:bg-[#111827]">Close</button>
        </div>
        <div className="p-4 space-y-3 text-sm">
          <p>Use this guide to navigate the analysis sections:</p>
          <ul className="list-disc pl-5 space-y-2">
            <li><span className="font-medium">1. Portfolio Setup</span> — add tickers and allocations (must sum to 100%).</li>
            <li><span className="font-medium">2. Portfolio Allocation</span> — adjust weights via the interactive pie chart.</li>
            <li><span className="font-medium">3. Efficient Frontier</span> — estimates annualized return, volatility, and Sharpe across portfolios.</li>
            <li><span className="font-medium">4. Monte Carlo</span> — simulates portfolio paths to get a distribution of future outcomes.</li>
            <li><span className="font-medium">5. Asset Charts</span> — TradingView widgets and custom price + SMA charts per asset.</li>
            <li><span className="font-medium">6. Executive Summary</span> — key metrics aggregated from analysis results.</li>
          </ul>
          <p className="text-[#6b7280]">Tip: Hover headings for short definitions.</p>
        </div>
        <div className="px-4 pb-4 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 text-sm rounded bg-[#2563eb] text-white hover:bg-[#1d4ed8]">Got it</button>
        </div>
      </div>
    </div>
  );
};

export default QuickGuideModal;
