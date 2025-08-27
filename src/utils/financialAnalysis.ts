import type { Portfolio } from '../types/portfolio';
import { setupPyodide } from './pyodideSetup';
import { fetchMultipleAssets, getReturnsData, type AssetData } from './dataFetching';

export interface EfficientFrontierResult {
  portfolios: {
    returns: number[];
    volatilities: number[];
    allocations: number[][];
    sharpe_ratios: number[];
  };
  random_cloud?: {
    returns: number[];
    volatilities: number[];
  };
  max_sharpe_ratio: {
    return: number;
    volatility: number;
    sharpe_ratio: number;
    allocation: number[];
  };
  min_volatility: {
    return: number;
    volatility: number;
    sharpe_ratio: number;
    allocation: number[];
  };
}

export interface MonteCarloResult {
  final_values: number[];
  trajectories: number[][];
  time_points: number[];
  percentiles: {
    [key: string]: number[];
  };
  statistics: {
    median_final_value: number;
    lower_ci: number;
    upper_ci: number;
  };
}

// Simple in-memory cache for Monte Carlo results to avoid recomputation with identical inputs
const monteCarloCache: Map<string, MonteCarloResult> = new Map();

/**
 * Calculate the efficient frontier for a portfolio
 * @param portfolio The portfolio to analyze
 * @returns Promise resolving to the efficient frontier data
 */
export const calculateEfficientFrontier = async (portfolio: Portfolio): Promise<EfficientFrontierResult> => {
  console.log('Calculating efficient frontier...');
  
  try {
    // Fetch real price data for all assets
    const tickers = portfolio.assets.map(asset => asset.ticker);
    const assetDataResults = await fetchMultipleAssets(tickers);
    const assetsArray = Object.values(assetDataResults) as AssetData[];
    const returnsData = getReturnsData(assetsArray);
    
    const pyodide = await setupPyodide();
    
    // Ensure all packages are available
    await pyodide.runPythonAsync(`
      import numpy as np
      import pandas as pd
      from scipy import optimize
      print("All packages loaded successfully")
    `);
    
    // Convert portfolio and returns data to Python format
    console.log('Returns data structure:', returnsData);
    pyodide.globals.set('tickers', tickers);
    pyodide.globals.set('allocations', portfolio.assets.map(asset => asset.allocation / 100));
    
    // Convert returns data to arrays for each ticker
    const tickerArrays: { [key: string]: number[] } = {};
    tickers.forEach(ticker => {
      tickerArrays[ticker] = returnsData[ticker] || [];
    });
    
    console.log('Ticker arrays:', tickerArrays);
    pyodide.globals.set('ticker_returns', tickerArrays);
    
    // Run the Python code for efficient frontier calculation
    const result = await pyodide.runPythonAsync(`
      import numpy as np
      import pandas as pd
      from scipy import optimize
      
      # Use real returns data from JavaScript
      # Convert the ticker_returns dictionary to a proper DataFrame
      returns_data_dict = ticker_returns.to_py()
      
      # Debug: check data structure
      print("Returns data keys:", list(returns_data_dict.keys()))
      for ticker in list(returns_data_dict.keys())[:2]:  # Check first 2 tickers
          print(f"{ticker} data length:", len(returns_data_dict[ticker]))
          print(f"{ticker} first 5 values:", returns_data_dict[ticker][:5])
      
      returns_df = pd.DataFrame(returns_data_dict)
      
      # Ensure we have enough data points for meaningful analysis
      if len(returns_df) < 30:
          raise ValueError("Insufficient historical data for analysis")
      
      # Calculate mean returns and covariance from the real data
      mean_returns = returns_df.mean() * 252  # Annualized
      cov_matrix = returns_df.cov() * 252  # Annualized
      
      num_assets = len(tickers)
      
      # Function to calculate portfolio performance
      def portfolio_performance(weights, mean_returns, cov_matrix):
          returns = np.sum(mean_returns * weights)
          volatility = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
          sharpe_ratio = returns / volatility  # Assuming risk-free rate is 0
          return returns, volatility, sharpe_ratio
      
      # Function for negative Sharpe ratio (for minimization)
      def neg_sharpe_ratio(weights, mean_returns, cov_matrix):
          returns, volatility, sharpe = portfolio_performance(weights, mean_returns, cov_matrix)
          return -sharpe
      
      # Function for portfolio volatility (for minimization)
      def portfolio_volatility(weights, mean_returns, cov_matrix):
          return portfolio_performance(weights, mean_returns, cov_matrix)[1]
      
      # Constraints and bounds for optimization
      def get_optimization_params(n_assets):
          constraints = ({'type': 'eq', 'fun': lambda x: np.sum(x) - 1})
          bounds = tuple((0, 1) for _ in range(n_assets))
          return constraints, bounds
      
      # Calculate the efficient frontier
      n_assets = len(tickers)
      constraints, bounds = get_optimization_params(n_assets)
      
      # Maximize Sharpe ratio
      max_sharpe_weights = optimize.minimize(
          neg_sharpe_ratio, 
          np.array(allocations),  # Initial guess from user allocations
          args=(mean_returns, cov_matrix),
          method='SLSQP',
          bounds=bounds,
          constraints=constraints
      )
      
      max_sharpe_return, max_sharpe_volatility, max_sharpe_ratio = portfolio_performance(
          max_sharpe_weights['x'], mean_returns, cov_matrix
      )
      
      # Minimize volatility
      min_vol_weights = optimize.minimize(
          portfolio_volatility,
          np.array(allocations),  # Initial guess from user allocations
          args=(mean_returns, cov_matrix),
          method='SLSQP',
          bounds=bounds,
          constraints=constraints
      )
      
      min_vol_return, min_vol_volatility, min_vol_sharpe = portfolio_performance(
          min_vol_weights['x'], mean_returns, cov_matrix
      )
      
      # Generate efficient frontier
      target_returns = np.linspace(min_vol_return, max_sharpe_return * 1.2, 50)
      efficient_portfolios = []
      
      for target in target_returns:
          constraints = (
              {'type': 'eq', 'fun': lambda x: np.sum(x) - 1},
              {'type': 'eq', 'fun': lambda x: portfolio_performance(x, mean_returns, cov_matrix)[0] - target}
          )
          
          result = optimize.minimize(
              portfolio_volatility,
              np.array(allocations),  # Initial guess
              args=(mean_returns, cov_matrix),
              method='SLSQP',
              bounds=bounds,
              constraints=constraints
          )
          
          if result['success']:
              efficient_portfolios.append(result['x'])
      
      # Convert lists to arrays for efficient calculations
      efficient_portfolios = np.array(efficient_portfolios)
      
      # Calculate returns and volatilities for frontier portfolios
      returns_array = np.array([portfolio_performance(weights, mean_returns, cov_matrix)[0] for weights in efficient_portfolios])
      volatility_array = np.array([portfolio_performance(weights, mean_returns, cov_matrix)[1] for weights in efficient_portfolios])
      sharpe_array = np.array([portfolio_performance(weights, mean_returns, cov_matrix)[2] for weights in efficient_portfolios])

      # Generate random portfolio cloud for visualization (not optimized)
      random_count = 300
      rand_weights = np.random.dirichlet(np.ones(n_assets), size=random_count)
      rand_returns = rand_weights @ mean_returns.values
      rand_vols = np.sqrt(np.einsum('ij,jk,ik->i', rand_weights, cov_matrix.values, rand_weights))
      
      # Debug: Check arrays before creating result
      print(f"Efficient portfolios shape: {efficient_portfolios.shape}")
      print(f"Returns array length: {len(returns_array)}")
      print(f"Volatility array length: {len(volatility_array)}")
      print(f"Sample returns: {returns_array[:3]}")
      print(f"Sample volatilities: {volatility_array[:3]}")
      
      # Create a result dictionary
      result = {
          'portfolios': {
              'returns': returns_array.tolist(),
              'volatilities': volatility_array.tolist(),
              'allocations': efficient_portfolios.tolist(),
              'sharpe_ratios': sharpe_array.tolist()
          },
          'random_cloud': {
              'returns': rand_returns.tolist(),
              'volatilities': rand_vols.tolist(),
          },
          'max_sharpe_ratio': {
              'return': float(max_sharpe_return),
              'volatility': float(max_sharpe_volatility),
              'sharpe_ratio': float(max_sharpe_ratio),
              'allocation': max_sharpe_weights['x'].tolist()
          },
          'min_volatility': {
              'return': float(min_vol_return),
              'volatility': float(min_vol_volatility),
              'sharpe_ratio': float(min_vol_sharpe),
              'allocation': min_vol_weights['x'].tolist()
          }
      }
      
      print("Final result structure:", result.keys())
      print("Portfolios keys:", result['portfolios'].keys())
      
      result
    `);
    
    return result.toJs() as EfficientFrontierResult;
  } catch (error) {
    console.error('Error calculating efficient frontier:', error);
    throw error;
  }
};

/**
 * Run Monte Carlo simulation for a portfolio
 * @param portfolio The portfolio to simulate
 * @param years Number of years to simulate
 * @param initialInvestment Initial investment amount
 * @returns Promise resolving to the Monte Carlo simulation results
 */
export const runMonteCarloSimulation = async (
  portfolio: Portfolio, 
  years: number = 10,
  initialInvestment: number = 10000,
  simulationCount: number = 1000
): Promise<MonteCarloResult> => {
  console.log('Running Monte Carlo simulation...');
  
  try {
    // Build a cache key based on inputs
    const key = JSON.stringify({
      t: portfolio.assets.map(a => ({ t: a.ticker, w: a.allocation })),
      y: years,
      i: initialInvestment,
      s: simulationCount,
    });

    const cached = monteCarloCache.get(key);
    if (cached) {
      console.log('Monte Carlo cache hit');
      return cached;
    }

    console.time('monteCarlo_total');

    // Fetch real (mocked) price data and convert to returns
    const tickers = portfolio.assets.map(asset => asset.ticker);
    const assetDataResults = await fetchMultipleAssets(tickers);
    const assetsArray = Object.values(assetDataResults) as AssetData[];
    const returnsData = getReturnsData(assetsArray);

    const pyodide = await setupPyodide();

    // Convert inputs to Python
    pyodide.globals.set('tickers', tickers);
    pyodide.globals.set('allocations', portfolio.assets.map(asset => asset.allocation / 100));
    pyodide.globals.set('years', years);
    pyodide.globals.set('initial_investment', initialInvestment);
    pyodide.globals.set('simulation_count', simulationCount);

    // Convert returns data to arrays for each ticker
    const tickerArrays: { [key: string]: number[] } = {};
    tickers.forEach(ticker => {
      tickerArrays[ticker] = returnsData[ticker] || [];
    });
    pyodide.globals.set('ticker_returns', tickerArrays);

    // Run the Python code for Monte Carlo simulation using real returns
    const result = await pyodide.runPythonAsync(`
      import numpy as np
      import pandas as pd
      
      # Build returns DataFrame from JS-provided arrays
      returns_data_dict = ticker_returns.to_py() if hasattr(ticker_returns, 'to_py') else ticker_returns
      returns_df = pd.DataFrame(returns_data_dict)
      
      # Ensure enough data
      if len(returns_df) < 30:
          raise ValueError("Insufficient historical data for Monte Carlo simulation")
      
      # Daily statistics
      mean_returns = returns_df.mean()
      cov_matrix = returns_df.cov()
      
      # Monte Carlo simulation parameters
      num_simulations = int(simulation_count)
      T = int(252 * years)  # trading days
      
      # Portfolio daily distribution
      weights = np.array(allocations)
      portfolio_mean = float(np.sum(weights * mean_returns.values))
      portfolio_var = float(np.dot(weights.T, np.dot(cov_matrix.values, weights)))
      portfolio_std = float(np.sqrt(portfolio_var))
      
      # Simulate daily returns
      np.random.seed(42)
      daily_returns = np.random.normal(portfolio_mean, portfolio_std, size=(T, num_simulations))
      
      # Cumulative and values
      cumulative_returns = np.cumprod(1 + daily_returns, axis=0)
      portfolio_values = initial_investment * cumulative_returns
      
      # Percentiles across simulations for each time point
      final_values = portfolio_values[-1, :]
      percentiles = {
          '10%': np.percentile(portfolio_values, 10, axis=1).tolist(),
          '25%': np.percentile(portfolio_values, 25, axis=1).tolist(),
          '50%': np.percentile(portfolio_values, 50, axis=1).tolist(),
          '75%': np.percentile(portfolio_values, 75, axis=1).tolist(),
          '90%': np.percentile(portfolio_values, 90, axis=1).tolist()
      }
      
      # Statistics on final values
      median_final = float(np.median(final_values))
      lower_ci = float(np.percentile(final_values, 5))
      upper_ci = float(np.percentile(final_values, 95))
      
      # Time points for plotting
      time_points = list(range(T))
      
      # Sample some trajectories and transpose to shape [num_samples][T]
      num_trajectories_to_return = int(min(50, num_simulations))
      sampled_indices = np.random.choice(num_simulations, size=num_trajectories_to_return, replace=False)
      selected_trajectories = portfolio_values[:, sampled_indices].T.tolist()
      
      # Create result dictionary
      result = {
          'final_values': final_values.tolist(),
          'trajectories': selected_trajectories,
          'time_points': time_points,
          'percentiles': percentiles,
          'statistics': {
              'median_final_value': median_final,
              'lower_ci': lower_ci,
              'upper_ci': upper_ci
          }
      }
      
      result
    `);

    const jsResult = result.toJs() as MonteCarloResult;
    monteCarloCache.set(key, jsResult);
    console.timeEnd('monteCarlo_total');
    return jsResult;
  } catch (error) {
    console.error('Error running Monte Carlo simulation:', error);
    throw error;
  }
};
