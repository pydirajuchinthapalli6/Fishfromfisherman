import { getD1Binding } from './d1';
import { Product, Order, DeliveryArea, GlobalDeliveryPricingConfig } from '../types';

export class D1DataService {
  // PRODUCTS
  async getProducts(): Promise<Product[]> {
    const d1 = getD1Binding();
    if (!d1) return [];

    try {
      const { results } = await d1.prepare(
        `SELECT id, name, description, price_per_kg as pricePerKg, stock_kg as stockKg, 
                is_in_stock as isInStock, is_todays_special as isTodaysSpecial, image
         FROM products ORDER BY name ASC`
      ).all<any>();

      return results.map(p => ({
        ...p,
        isInStock: Boolean(p.isInStock),
        isTodaysSpecial: Boolean(p.isTodaysSpecial)
      }));
    } catch (err) {
      console.error("[Userpage D1 Error] getProducts:", err);
      return [];
    }
  }

  // ORDERS
  async getOrders(): Promise<Order[]> {
    const d1 = getD1Binding();
    if (!d1) return [];

    try {
      const { results } = await d1.prepare(
        `SELECT id, customer_name as customerName, customer_phone as customerPhone,
                items_json as itemsJson, items_total as itemsTotal, delivery_distance_km as deliveryDistanceKm,
                delivery_fee as deliveryFee, grand_total as grandTotal, status, delivery_address as deliveryAddress,
                fulfillment_tier as fulfillmentTier, scheduled_delivery_time as scheduledDeliveryTime,
                created_at as createdAt, updated_at as updatedAt
         FROM orders ORDER BY created_at DESC`
      ).all<any>();

      return results.map(row => ({
        ...row,
        items: JSON.parse(row.itemsJson || '[]'),
        verificationLogs: []
      }));
    } catch (err) {
      console.error("[Userpage D1 Error] getOrders:", err);
      return [];
    }
  }

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    const d1 = getD1Binding();
    const id = orderData.id || `ord-${Date.now().toString(36).slice(-6)}`;
    const now = new Date().toISOString();
    const itemsJson = JSON.stringify(orderData.items || []);

    if (d1) {
      try {
        await d1.prepare(
          `INSERT INTO orders 
           (id, customer_name, customer_phone, items_json, items_total, delivery_distance_km, delivery_fee, grand_total, status, delivery_address, payment_method, special_instructions, fulfillment_tier, scheduled_delivery_time, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          id,
          orderData.customerName || 'Customer',
          orderData.customerPhone || '',
          itemsJson,
          orderData.itemsTotal || 0,
          orderData.deliveryDistanceKm || 0,
          orderData.deliveryFee || 0,
          orderData.grandTotal || 0,
          orderData.status || 'pending_verification',
          orderData.deliveryAddress || '',
          'Cash on Delivery',
          '',
          orderData.fulfillmentTier || 'general_order',
          orderData.scheduledDeliveryTime || now,
          now,
          now
        ).run();

        // Also record notification log in Cloudflare D1
        const notifId = `notif-${Date.now()}`;
        const msg = `Your order #${id} has been submitted to Fish From Fisherman! We are confirming fresh stock.`;
        await d1.prepare(
          `INSERT INTO notification_logs (id, order_id, customer_name, customer_phone, status, message, sent_at, channel)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          notifId,
          id,
          orderData.customerName || 'Customer',
          orderData.customerPhone || '',
          orderData.status || 'pending_verification',
          msg,
          now,
          'WhatsApp'
        ).run();
      } catch (err) {
        console.error("[Userpage D1 Error] createOrder:", err);
      }
    }

    const createdOrder: Order = {
      id,
      customerName: orderData.customerName || '',
      customerPhone: orderData.customerPhone || '',
      items: orderData.items || [],
      itemsTotal: orderData.itemsTotal || 0,
      deliveryDistanceKm: orderData.deliveryDistanceKm || 0,
      deliveryFee: orderData.deliveryFee || 0,
      grandTotal: orderData.grandTotal || 0,
      status: (orderData.status as any) || 'pending_verification',
      deliveryAddress: orderData.deliveryAddress || '',
      fulfillmentTier: orderData.fulfillmentTier || 'general_order',
      scheduledDeliveryTime: orderData.scheduledDeliveryTime || now,
      verificationLogs: [],
      createdAt: now,
      updatedAt: now
    };

    return createdOrder;
  }

  // DELIVERY AREAS & PRICING
  async getDeliveryZones(): Promise<{ areas: DeliveryArea[]; config: GlobalDeliveryPricingConfig }> {
    const d1 = getD1Binding();
    const defaultConfig: GlobalDeliveryPricingConfig = {
      portName: "Jaalari Peta, Visakhapatnam",
      baseKm: 1,
      baseFee: 0,
      perKmFee: 10,
      minimumOrderValueFreeDelivery: 1500,
      weightSlabKg: 2,
      cuttingFeePerSlab: 20,
      packagingIceFeePerSlab: 40,
      packagingNormalFeePerSlab: 20,
    };

    if (!d1) return { areas: [], config: defaultConfig };

    try {
      const { results: areaResults } = await d1.prepare(
        `SELECT name, distance_km as distanceKm, fee FROM delivery_areas ORDER BY distance_km ASC`
      ).all<any>();

      const cfgRow = await d1.prepare(
        `SELECT port_name as portName, base_km as baseKm, base_fee as baseFee, per_km_fee as perKmFee,
                minimum_order_value_free_delivery as minimumOrderValueFreeDelivery, weight_slab_kg as weightSlabKg,
                cutting_fee_per_slab as cuttingFeePerSlab, packaging_ice_fee_per_slab as packagingIceFeePerSlab,
                packaging_normal_fee_per_slab as packagingNormalFeePerSlab
         FROM pricing_config WHERE id = 'global'`
      ).first<any>();

      return {
        areas: areaResults || [],
        config: cfgRow || defaultConfig
      };
    } catch (err) {
      console.error("[Userpage D1 Error] getDeliveryZones:", err);
      return { areas: [], config: defaultConfig };
    }
  }
}

export const d1DbService = new D1DataService();
