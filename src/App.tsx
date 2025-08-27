import { useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import type { Portfolio } from './types/portfolio'
import { getOrCreatePortfolio } from './utils/storage'
import DashboardLayout from './layouts/DashboardLayout'
import Home from './pages/Home'
import Allocation from './pages/Allocation'
import EfficientFrontierPage from './pages/EfficientFrontierPage'
import MonteCarloPage from './pages/MonteCarloPage'
import AssetsPage from './pages/AssetsPage'
import SummaryPage from './pages/SummaryPage'

function App() {
  const [portfolio, setPortfolio] = useState<Portfolio>(getOrCreatePortfolio());

  const handlePortfolioChange = (updatedPortfolio: Portfolio) => {
    setPortfolio(updatedPortfolio);
  };

  return (
    <Routes>
      <Route element={<DashboardLayout />}>
        <Route
          path="/"
          element={<Home portfolio={portfolio} onPortfolioChange={handlePortfolioChange} />}
        />
        <Route
          path="/allocation"
          element={<Allocation portfolio={portfolio} onPortfolioChange={handlePortfolioChange} />}
        />
        <Route
          path="/efficient-frontier"
          element={<EfficientFrontierPage portfolio={portfolio} />}
        />
        <Route
          path="/monte-carlo"
          element={<MonteCarloPage portfolio={portfolio} />}
        />
        <Route
          path="/assets"
          element={<AssetsPage portfolio={portfolio} />}
        />
        <Route
          path="/summary"
          element={<SummaryPage portfolio={portfolio} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default App
