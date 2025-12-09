export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  minStockLevel?: number; // For stock alerts
  image?: string; // Base64 data URI
  barcode?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  points: number;
  totalSpent: number;
}

export interface PaymentPart {
  method: 'cash' | 'card' | 'gift_card';
  amount: number;
}

export interface Sale {
  id: string;
  items: CartItem[];
  total: number;
  subtotal: number;
  tax: number;
  discount: number;
  date: string;
  payments: PaymentPart[];
  customerId?: string;
  status: 'completed' | 'refunded' | 'partially_refunded';
}

export interface AIParsedProduct {
  name: string;
  description: string;
  category: string;
  suggestedPrice: number;
  suggestedStock?: number; // Quantity/stock count detected from image
  barcode?: string;
}

export interface AIStockCount {
  count: number;
  confidence: number;
}

export enum ViewState {
  LOGIN = 'LOGIN',
  POS = 'POS',
  INVENTORY = 'INVENTORY',
  REPORTS = 'REPORTS',
  CUSTOMERS = 'CUSTOMERS'
}

export interface User {
  id: string;
  name: string;
  role: 'admin' | 'cashier';
  pin: string;
}
