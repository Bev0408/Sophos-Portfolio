declare module 'lightweight-charts' {
  export interface IChartApi {
    // v4 legacy helpers (kept for compatibility)
    addLineSeries(options?: any): any;
    addAreaSeries(options?: any): any;
    addBarSeries(options?: any): any;
    // v5 unified series creation API
    addSeries(seriesConstructor: any, options?: any): any;
    remove(): void;
    resize(width: number, height: number): void;
    timeScale(): any;
    applyOptions(options: any): void;
  }
  
  export function createChart(container: HTMLElement, options?: any): IChartApi;
  
  // v5 series constructors (runtime values)
  export const LineSeries: any;
  
  // v5 markers primitive
  export function createSeriesMarkers(series: any, markers?: any[]): {
    markers(): any[];
    setMarkers(markers: any[]): void;
  };
  
  export const ColorType: {
    Solid: 'solid';
    VerticalGradient: 'verticalGradient';
  };
}
