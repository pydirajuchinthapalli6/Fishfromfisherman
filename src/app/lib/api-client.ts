import { Product, Order, DeliveryArea, GlobalDeliveryPricingConfig } from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000';

async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => res.statusText);
    throw new Error(`API Error [${res.status}]: ${errorText}`);
  }

  return res.json();
}

export const CloudflareApiClient = {
  // Products
  getProducts: () => fetchJson<Product[]>('/api/products'),
  createProduct: (product: Partial<Product>) => 
    fetchJson<Product>('/api/products', { method: 'POST', body: JSON.stringify(product) }),
  updateProduct: (product: Partial<Product>) => 
    fetchJson<Product>('/api/products', { method: 'PUT', body: JSON.stringify(product) }),
  deleteProduct: (id: string) => 
    fetchJson<{ success: boolean; id: string }>(`/api/products?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Orders
  getOrders: () => fetchJson<Order[]>('/api/orders'),
  createOrder: (order: Partial<Order>) => 
    fetchJson<Order>('/api/orders', { method: 'POST', body: JSON.stringify(order) }),
  updateOrderStatus: (orderId: string, status: string, customNote?: string) => 
    fetchJson<Order>('/api/orders', { method: 'PUT', body: JSON.stringify({ orderId, status, customNote }) }),
  deleteOrder: (id: string) => 
    fetchJson<{ success: boolean; id: string }>(`/api/orders?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Delivery & Pricing
  getDeliveryZones: () => fetchJson<{ areas: DeliveryArea[]; config: GlobalDeliveryPricingConfig }>('/api/delivery-zones'),
};
