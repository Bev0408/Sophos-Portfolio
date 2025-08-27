# Sophos Portfolio

A web-based portfolio analysis tool designed to showcase quantitative finance skills through institutional-grade analysis for retail investors. Using Modern Portfolio Theory (MPT) and Monte Carlo simulations, this application allows users to analyze risk-return trade-offs and forecast outcomes for portfolios including equities and cryptocurrencies.

## Features

- **Portfolio Input and Management**: Create and manage portfolios with stocks and cryptocurrencies
- **Interactive Pie Chart**: Visualize and rebalance your portfolio with an intuitive drag interface
- **Efficient Frontier Analysis**: Optimize your portfolio based on MPT principles
- **Monte Carlo Simulation**: Forecast potential portfolio outcomes over time
- **TradingView Integration**: Professional-grade charts for assets and analysis results
- **Executive Summary**: Get key metrics about your portfolio's performance

## Technology Stack

- **Frontend**: React with TypeScript (Vite)
- **Styling**: Tailwind CSS
- **Charting**:
  - TradingView Charting Library for advanced visualizations
  - Recharts for interactive pie charts
- **Calculations**:
  - Pyodide (Python in the browser) for financial analysis
  - Libraries: numpy, pandas, scipy

## Getting Started

### Prerequisites

- Node.js (v18+)
- npm (v8+)

### Installation

```bash
# Clone the repository
git clone <repository-url>

# Navigate to project directory
cd sophos-portfolio

# Install dependencies
npm install

# Start development server
npm run dev
```

## Usage

1. Add assets to your portfolio with ticker symbols (e.g., AAPL, MSFT, BTC-USD)
2. Adjust allocations using the interactive pie chart
3. View Efficient Frontier analysis to understand optimal allocations
4. Run Monte Carlo simulations to forecast future outcomes
5. Explore asset charts for detailed price history

## Development

```bash
# Run development server with hot-reload
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linting
npm run lint
```

## License

MIT

## Acknowledgements

- [TradingView](https://www.tradingview.com/) for charting capabilities
- [Pyodide](https://pyodide.org/) for bringing Python to the browser
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [Recharts](https://recharts.org/) for interactive data visualizations
