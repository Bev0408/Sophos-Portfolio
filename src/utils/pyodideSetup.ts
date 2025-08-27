import { loadPyodide } from 'pyodide';

/**
 * Initializes Pyodide and loads required Python packages
 * Returns a Promise that resolves to the Pyodide instance
 */
export const initPyodide = async () => {
  console.log('Initializing Pyodide...');
  
  try {
    // Load the Pyodide instance
    const pyodide = await loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.28.2/full/' // Use stable CDN version
    });
    
    console.log('Pyodide loaded successfully');
    
    // Load micropip first
    await pyodide.loadPackage('micropip');
    
    // Install and import required Python packages
    await pyodide.loadPackagesFromImports(`
      import numpy as np
      import pandas as pd
    `);
    
    // Add scipy separately as it's larger
    await pyodide.loadPackage('scipy');
    
    console.log('Python packages loaded successfully');

    // Set up proxy for yfinance data fetching
    await pyodide.runPythonAsync(`      
      # Define a proxy function to fetch stock data (to handle browser CORS issues)
      def fetch_stock_data(ticker_symbols, period='5y'):
          """
          This is a placeholder function. In a real implementation, 
          we would use JavaScript fetch to proxy the request due to CORS limitations.
          The actual implementation will be handled via JS bridge.
          """
          # This will be replaced with actual JS fetch implementation
          return {"status": "error", "message": "Use JS fetch proxy instead"}
    `);
    
    return pyodide;
  } catch (error) {
    console.error('Error initializing Pyodide:', error);
    throw error;
  }
};

/**
 * JS fetch proxy for yfinance data to handle CORS issues
 * This function will be called from Python code via Pyodide
 */
export const fetchStockDataProxy = async (tickers: string[], period: string = '5y'): Promise<any> => {
  try {
    // In a real app, we would implement a proxy server or use a CORS-enabled API
    // For demo purposes, we'll use a free financial API or our own proxy
    const tickerString = Array.isArray(tickers) ? tickers.join(',') : tickers;
    
    // Example using a hypothetical proxy API (would need to be implemented)
    const response = await fetch(`https://your-proxy-api.com/yfinance?tickers=${tickerString}&period=${period}`);
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error fetching stock data:', error);
    throw error;
  }
};

/**
 * Function to register JS functions in Pyodide
 * This allows Python code to call JavaScript functions
 */
export const registerJSFunctions = (pyodide: any) => {
  // Expose JS fetch proxy to Python
  pyodide.globals.set("js_fetch_stock_data", fetchStockDataProxy);
  
  // Run Python code to use the JS function
  pyodide.runPython(`
    def get_stock_data(tickers, period='5y'):
        """
        Get stock data using JavaScript fetch proxy
        
        Parameters:
        tickers (list): List of ticker symbols
        period (str): Time period for data (default: '5y')
        
        Returns:
        pandas.DataFrame: Stock data
        """
        import pandas as pd
        from js import js_fetch_stock_data
        
        # Call the JavaScript function and convert the result to Python
        result = js_fetch_stock_data(tickers, period)
        
        # Convert to pandas DataFrame
        # This assumes the result is in a format convertible to DataFrame
        if result.get('status') == 'success':
            return pd.DataFrame(result.get('data'))
        else:
            raise Exception(f"Error fetching data: {result.get('message')}")
  `);
  
  console.log('JS functions registered in Pyodide');
};

/**
 * Complete Pyodide initialization and setup function
 * Use this as the main entry point to get a ready-to-use Pyodide instance
 */
export const setupPyodide = async () => {
  const g: any = globalThis as any;
  if (!g.__sophos_pyodide_promise) {
    g.__sophos_pyodide_promise = (async () => {
      const pyodide = await initPyodide();
      registerJSFunctions(pyodide);
      return pyodide;
    })();
  }
  return g.__sophos_pyodide_promise;
};
