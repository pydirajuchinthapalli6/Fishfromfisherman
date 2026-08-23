import { d1DbService } from './d1-service';
import { Product, Order, DeliveryArea, GlobalDeliveryPricingConfig } from '../types';

export const StorageProvider = {
  // PRODUCTS
  async getProducts(): Promise<Product[]> {
    return d1DbService.getProducts();
  },

  // ORDERS
  async getOrders(): Promise<Order[]> {
    return d1DbService.getOrders();
  },

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    return d1DbService.createOrder(orderData);
  },

  // DELIVERY ZONES & PRICING
  async getDeliveryZones(): Promise<{ areas: DeliveryArea[]; config: GlobalDeliveryPricingConfig }> {
    return d1DbService.getDeliveryZones();
  },
};
