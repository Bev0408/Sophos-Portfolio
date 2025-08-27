// Define portfolio-related types

export interface Asset {
  ticker: string;
  allocation: number;
  name?: string;
  price?: number;
  change?: number;
}

export interface Portfolio {
  assets: Asset[];
  totalValue?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
