import { getD1Binding } from './d1';
import { Product, Order, DeliveryArea, GlobalDeliveryPricingConfig, UserAccount, RewardConfig } from '../types';
import { DEFAULT_REWARD_CONFIG, normalizePhone, hashPassword, verifyPassword, computeRewardForOrder } from './userAuth';

export class D1DataService {
  private productsSchemaPromise: Promise<void> | null = null;
  private loyaltySchemaPromise: Promise<void> | null = null;

  private async ensureLoyaltySchema(d1: NonNullable<ReturnType<typeof getD1Binding>>): Promise<void> {
    if (!this.loyaltySchemaPromise) {
      this.loyaltySchemaPromise = (async () => {
        try {
          await d1.prepare(
            `CREATE TABLE IF NOT EXISTS users (
               id TEXT PRIMARY KEY,
               phone TEXT UNIQUE NOT NULL,
               password_hash TEXT NOT NULL,
               name TEXT,
               address TEXT,
               order_count INTEGER NOT NULL DEFAULT 0,
               created_at TEXT NOT NULL,
               updated_at TEXT NOT NULL
             )`
          ).run();

          await d1.prepare(
            `CREATE TABLE IF NOT EXISTS reward_config (
               id TEXT PRIMARY KEY DEFAULT 'global',
               enabled INTEGER NOT NULL DEFAULT 1,
               order_interval INTEGER NOT NULL DEFAULT 5,
               title TEXT NOT NULL,
               description TEXT NOT NULL,
               discount_type TEXT NOT NULL DEFAULT 'percentage',
               discount_value REAL NOT NULL DEFAULT 15,
               offer_badge TEXT,
               updated_at TEXT NOT NULL
             )`
          ).run();

          await d1.prepare(
            `INSERT OR IGNORE INTO reward_config (id, enabled, order_interval, title, description, discount_type, discount_value, offer_badge, updated_at)
             VALUES ('global', ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            DEFAULT_REWARD_CONFIG.enabled ? 1 : 0,
            DEFAULT_REWARD_CONFIG.orderInterval,
            DEFAULT_REWARD_CONFIG.title,
            DEFAULT_REWARD_CONFIG.description,
            DEFAULT_REWARD_CONFIG.discountType,
            DEFAULT_REWARD_CONFIG.discountValue,
            DEFAULT_REWARD_CONFIG.offerBadge || '',
            new Date().toISOString()
          ).run();

          const { results: orderCols } = await d1.prepare(`PRAGMA table_info(orders)`).all<{ name: string }>();
          const existingOrderCols = new Set(orderCols.map((c) => c.name));
          const requiredOrderCols: [string, string][] = [
            ['user_id', 'TEXT'],
            ['user_order_number', 'INTEGER'],
            ['reward_applied', 'INTEGER NOT NULL DEFAULT 0'],
            ['reward_title', 'TEXT'],
            ['reward_details', 'TEXT'],
            ['reward_discount_inr', 'REAL NOT NULL DEFAULT 0'],
          ];
          for (const [col, colType] of requiredOrderCols) {
            if (!existingOrderCols.has(col)) {
              await d1.prepare(`ALTER TABLE orders ADD COLUMN ${col} ${colType}`).run();
            }
          }
        } catch (err) {
          this.loyaltySchemaPromise = null;
          throw err;
        }
      })();
    }
    return this.loyaltySchemaPromise;
  }

  private async ensureProductsSchema(d1: NonNullable<ReturnType<typeof getD1Binding>>): Promise<void> {
    if (!this.productsSchemaPromise) {
      this.productsSchemaPromise = (async () => {
        try {
          const { results: cols } = await d1.prepare(`PRAGMA table_info(products)`).all<{ name: string }>();
          const existingCols = new Set(cols.map((c) => c.name));
          const requiredCols: [string, string][] = [
            ['matter', 'TEXT'],
            ['tag', 'TEXT'],
            ['category', 'TEXT'],
            ['video_url', 'TEXT'],
            ['recipe_json', 'TEXT'],
          ];
          for (const [col, colType] of requiredCols) {
            if (!existingCols.has(col)) {
              await d1.prepare(`ALTER TABLE products ADD COLUMN ${col} ${colType}`).run();
            }
          }
        } catch (err) {
          this.productsSchemaPromise = null;
          throw err;
        }
      })();
    }
    return this.productsSchemaPromise;
  }

  // PRODUCTS
  async getProducts(): Promise<Product[]> {
    const d1 = getD1Binding();
    if (!d1) return [];

    try {
      await this.ensureProductsSchema(d1);
      const { results } = await d1.prepare(
        `SELECT id, name, description, matter, tag, price_per_kg as pricePerKg, stock_kg as stockKg, 
                is_in_stock as isInStock, is_todays_special as isTodaysSpecial, category, image,
                video_url as videoUrl, recipe_json as recipeJson, updated_at as updatedAt
         FROM products ORDER BY name ASC`
      ).all<Omit<Product, 'isInStock' | 'isTodaysSpecial' | 'recipe'> & {
        isInStock: number | boolean;
        isTodaysSpecial: number | boolean;
        recipeJson?: string | null;
      }>();

      return results.map((p) => {
        let parsedRecipe = undefined;
        if (p.recipeJson) {
          try {
            parsedRecipe = JSON.parse(p.recipeJson);
          } catch {
            parsedRecipe = undefined;
          }
        }
        return {
          ...p,
          isInStock: Boolean(p.isInStock),
          isTodaysSpecial: Boolean(p.isTodaysSpecial),
          recipe: parsedRecipe,
        };
      });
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

    let userOrderNumber = orderData.userOrderNumber;
    let rewardApplied = Boolean(orderData.rewardApplied);
    let rewardTitle = orderData.rewardTitle;
    let rewardDetails = orderData.rewardDetails;
    let rewardDiscountInr = orderData.rewardDiscountInr || 0;
    let finalGrandTotal = orderData.grandTotal || 0;
    let resolvedUserId = orderData.userId;

    if (d1) {
      try {
        await this.ensureLoyaltySchema(d1);
        const normPhone = normalizePhone(orderData.customerPhone || '');
        let matchedUser: { id: string; order_count: number } | null = null;
        if (orderData.userId) {
          matchedUser = await d1
            .prepare(`SELECT id, order_count FROM users WHERE id = ?`)
            .bind(orderData.userId)
            .first<{ id: string; order_count: number }>();
        }
        if (!matchedUser && normPhone) {
          matchedUser = await d1
            .prepare(`SELECT id, order_count FROM users WHERE phone = ?`)
            .bind(normPhone)
            .first<{ id: string; order_count: number }>();
        }

        if (matchedUser) {
          resolvedUserId = matchedUser.id;
          const nextCount = (Number(matchedUser.order_count) || 0) + 1;
          userOrderNumber = nextCount;
          const cfg = await this.getRewardConfig();
          const computed = computeRewardForOrder(nextCount, orderData.itemsTotal || 0, cfg);
          if (!rewardApplied && computed.rewardApplied) {
            rewardApplied = true;
            rewardTitle = computed.rewardTitle;
            rewardDetails = computed.rewardDetails;
            rewardDiscountInr = computed.rewardDiscountInr;
            finalGrandTotal = Math.max(0, finalGrandTotal - computed.rewardDiscountUsd);
          } else if (rewardApplied && !rewardTitle) {
            rewardTitle = cfg.title;
            rewardDetails = cfg.description;
          }

          await d1
            .prepare(
              `UPDATE users SET order_count = ?, name = COALESCE(NULLIF(name, ''), ?), address = COALESCE(NULLIF(address, ''), ?), updated_at = ? WHERE id = ?`
            )
            .bind(nextCount, orderData.customerName || '', orderData.deliveryAddress || '', now, matchedUser.id)
            .run();
        }

        await d1.prepare(
          `INSERT INTO orders 
           (id, customer_name, customer_phone, items_json, items_total, delivery_distance_km, delivery_fee, grand_total, status, delivery_address, payment_method, special_instructions, fulfillment_tier, scheduled_delivery_time, user_id, user_order_number, reward_applied, reward_title, reward_details, reward_discount_inr, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          id,
          orderData.customerName || 'Customer',
          orderData.customerPhone || '',
          itemsJson,
          orderData.itemsTotal || 0,
          orderData.deliveryDistanceKm || 0,
          orderData.deliveryFee || 0,
          finalGrandTotal,
          orderData.status || 'pending_verification',
          orderData.deliveryAddress || '',
          'Cash on Delivery',
          '',
          orderData.fulfillmentTier || 'general_order',
          orderData.scheduledDeliveryTime || now,
          resolvedUserId || null,
          userOrderNumber ?? null,
          rewardApplied ? 1 : 0,
          rewardTitle || null,
          rewardDetails || null,
          rewardDiscountInr,
          now,
          now
        ).run();

        // Also record notification log in Cloudflare D1
        const notifId = `notif-${Date.now()}`;
        const msg = `Your order #${id} has been submitted to Bella Ciao Seafoods! We are confirming fresh stock.`;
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
      grandTotal: finalGrandTotal,
      status: (orderData.status as Order['status']) || 'pending_verification',
      deliveryAddress: orderData.deliveryAddress || '',
      fulfillmentTier: orderData.fulfillmentTier || 'general_order',
      scheduledDeliveryTime: orderData.scheduledDeliveryTime || now,
      userId: resolvedUserId,
      userOrderNumber,
      rewardApplied,
      rewardTitle,
      rewardDetails,
      rewardDiscountInr,
      verificationLogs: [],
      createdAt: now,
      updatedAt: now
    };

    return createdOrder;
  }

  async updateOrder(
    orderId: string,
    updates: Record<string, unknown>
  ): Promise<{ success: boolean; blocked?: boolean; currentStatus?: string; error?: string }> {
    const d1 = getD1Binding();
    if (!d1) return { success: false, error: 'Database unavailable.' };
    try {
      const current = await d1
        .prepare(`SELECT * FROM orders WHERE id = ?`)
        .bind(orderId)
        .first<{
          items_json: string;
          items_total: number;
          delivery_fee: number;
          grand_total: number;
          delivery_address: string;
          status: string;
        }>();
      if (!current) return { success: false, error: 'Order not found.' };

      const normalizedCurrentStatus = String(current.status || 'pending_verification').trim().toLowerCase();
      const isPendingVerification =
        normalizedCurrentStatus === 'pending_verification' ||
        normalizedCurrentStatus === 'pending verification';

      if (!isPendingVerification) {
        return {
          success: false,
          blocked: true,
          currentStatus: current.status,
          error: 'Order has already been accepted by the store and cannot be modified or cancelled.',
        };
      }

      const now = new Date().toISOString();
      const nextItemsJson = updates.items ? JSON.stringify(updates.items) : current.items_json;
      const nextItemsTotal = updates.itemsTotal !== undefined ? Number(updates.itemsTotal) : current.items_total;
      const nextDeliveryFee = updates.deliveryFee !== undefined ? Number(updates.deliveryFee) : current.delivery_fee;
      const nextGrandTotal = updates.grandTotal !== undefined ? Number(updates.grandTotal) : current.grand_total;
      const nextAddress = updates.deliveryAddress !== undefined ? String(updates.deliveryAddress) : current.delivery_address;
      const nextStatus = updates.status !== undefined ? String(updates.status) : current.status;
      await d1.prepare(
        `UPDATE orders SET items_json = ?, items_total = ?, delivery_fee = ?, grand_total = ?, delivery_address = ?, status = ?, updated_at = ? WHERE id = ?`
      ).bind(nextItemsJson, nextItemsTotal, nextDeliveryFee, nextGrandTotal, nextAddress, nextStatus, now, orderId).run();
      return { success: true, currentStatus: nextStatus };
    } catch (err) {
      console.error("[Userpage D1 Error] updateOrder:", err);
      return { success: false, error: 'Failed to update order.' };
    }
  }

  async getRewardConfig(): Promise<RewardConfig> {
    const d1 = getD1Binding();
    if (!d1) return DEFAULT_REWARD_CONFIG;
    try {
      await this.ensureLoyaltySchema(d1);
      const row = await d1
        .prepare(
          `SELECT enabled, order_interval as orderInterval, title, description,
                  discount_type as discountType, discount_value as discountValue,
                  offer_badge as offerBadge, updated_at as updatedAt
           FROM reward_config WHERE id = 'global'`
        )
        .first<{
          enabled: number | boolean;
          orderInterval: number;
          title: string;
          description: string;
          discountType: RewardConfig['discountType'];
          discountValue: number;
          offerBadge?: string;
          updatedAt?: string;
        }>();
      if (!row) return DEFAULT_REWARD_CONFIG;
      return { ...row, enabled: Boolean(row.enabled) };
    } catch (err) {
      console.error("[Userpage D1 Error] getRewardConfig:", err);
      return DEFAULT_REWARD_CONFIG;
    }
  }

  async registerUser(phone: string, password: string, name?: string, address?: string): Promise<{ user?: UserAccount; error?: string }> {
    const normPhone = normalizePhone(phone);
    if (normPhone.length < 10) return { error: 'Please enter a valid 10-digit phone number.' };
    if (password.length < 4) return { error: 'Password must be at least 4 characters.' };
    const d1 = getD1Binding();
    if (!d1) return { error: 'Database unavailable.' };
    try {
      await this.ensureLoyaltySchema(d1);
      const existing = await d1.prepare(`SELECT id FROM users WHERE phone = ?`).bind(normPhone).first<{ id: string }>();
      if (existing) {
        return { error: 'An account with this phone number already exists. Please sign in.' };
      }
      const id = `usr-${Date.now().toString(36)}`;
      const now = new Date().toISOString();
      const passwordHash = hashPassword(password);
      const savedAddress = address?.trim() || 'Others / Custom Area';
      await d1
        .prepare(
          `INSERT INTO users (id, phone, password_hash, name, address, order_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .bind(id, normPhone, passwordHash, name?.trim() || '', savedAddress, now, now)
        .run();
      return {
        user: {
          id,
          phone: normPhone,
          name: name?.trim() || '',
          address: savedAddress,
          orderCount: 0,
          createdAt: now,
        },
      };
    } catch (err) {
      console.error("[Userpage D1 Error] registerUser:", err);
      return { error: 'Failed to create account.' };
    }
  }

  async loginUser(phone: string, password: string, address?: string): Promise<{ user?: UserAccount; error?: string }> {
    const normPhone = normalizePhone(phone);
    if (normPhone.length < 10 || !password) return { error: 'Please enter phone number and password.' };
    const d1 = getD1Binding();
    if (!d1) return { error: 'Database unavailable.' };
    try {
      await this.ensureLoyaltySchema(d1);
      const row = await d1
        .prepare(
          `SELECT id, phone, password_hash as passwordHash, name, address, order_count as orderCount, created_at as createdAt
           FROM users WHERE phone = ?`
        )
        .bind(normPhone)
        .first<UserAccount & { passwordHash: string }>();
      if (!row || !verifyPassword(password, row.passwordHash)) {
        return { error: 'Invalid phone number or password.' };
      }
      const nextAddress =
        address !== undefined
          ? address.trim() || 'Others / Custom Area'
          : row.address && row.address.trim().length > 0
          ? row.address.trim()
          : 'Others / Custom Area';

      if (nextAddress !== (row.address || '')) {
        await d1
          .prepare(`UPDATE users SET address = ?, updated_at = ? WHERE id = ?`)
          .bind(nextAddress, new Date().toISOString(), row.id)
          .run();
      }

      return {
        user: {
          id: row.id,
          phone: row.phone,
          name: row.name || '',
          address: nextAddress,
          orderCount: Number(row.orderCount) || 0,
          createdAt: row.createdAt,
        },
      };
    } catch (err) {
      console.error("[Userpage D1 Error] loginUser:", err);
      return { error: 'Failed to sign in.' };
    }
  }

  async getUserByIdOrPhone(userId?: string, phone?: string): Promise<UserAccount | undefined> {
    const d1 = getD1Binding();
    if (!d1) return undefined;
    try {
      await this.ensureLoyaltySchema(d1);
      const normPhone = phone ? normalizePhone(phone) : '';
      const row = userId
        ? await d1
            .prepare(`SELECT id, phone, name, address, order_count as orderCount, created_at as createdAt FROM users WHERE id = ?`)
            .bind(userId)
            .first<UserAccount>()
        : normPhone
        ? await d1
            .prepare(`SELECT id, phone, name, address, order_count as orderCount, created_at as createdAt FROM users WHERE phone = ?`)
            .bind(normPhone)
            .first<UserAccount>()
        : null;
      if (!row) return undefined;
      return { ...row, orderCount: Number(row.orderCount) || 0 };
    } catch (err) {
      console.error("[Userpage D1 Error] getUserByIdOrPhone:", err);
      return undefined;
    }
  }

  async updateUserProfile(
    userId: string | undefined,
    phone: string | undefined,
    updates: { name?: string; address?: string; newPassword?: string }
  ): Promise<{ user?: UserAccount; error?: string }> {
    const d1 = getD1Binding();
    if (!d1) return { error: 'Database unavailable.' };
    try {
      await this.ensureLoyaltySchema(d1);
      const normPhone = phone ? normalizePhone(phone) : '';
      const existing = userId
        ? await d1
            .prepare(`SELECT id, phone, name, address, order_count as orderCount, created_at as createdAt FROM users WHERE id = ?`)
            .bind(userId)
            .first<UserAccount>()
        : normPhone
        ? await d1
            .prepare(`SELECT id, phone, name, address, order_count as orderCount, created_at as createdAt FROM users WHERE phone = ?`)
            .bind(normPhone)
            .first<UserAccount>()
        : null;

      if (!existing) {
        return { error: 'User account not found.' };
      }

      if (updates.newPassword !== undefined && updates.newPassword.length > 0 && updates.newPassword.length < 4) {
        return { error: 'New password must be at least 4 characters.' };
      }

      const now = new Date().toISOString();
      const nextName = updates.name !== undefined ? updates.name.trim() : existing.name || '';
      const nextAddress =
        updates.address !== undefined ? updates.address.trim() || 'Others / Custom Area' : existing.address || 'Others / Custom Area';

      if (updates.newPassword && updates.newPassword.length >= 4) {
        const nextHash = hashPassword(updates.newPassword);
        await d1
          .prepare(`UPDATE users SET name = ?, address = ?, password_hash = ?, updated_at = ? WHERE id = ?`)
          .bind(nextName, nextAddress, nextHash, now, existing.id)
          .run();
      } else {
        await d1
          .prepare(`UPDATE users SET name = ?, address = ?, updated_at = ? WHERE id = ?`)
          .bind(nextName, nextAddress, now, existing.id)
          .run();
      }

      return {
        user: {
          id: existing.id,
          phone: existing.phone,
          name: nextName,
          address: nextAddress,
          orderCount: Number(existing.orderCount) || 0,
          createdAt: existing.createdAt,
        },
      };
    } catch (err) {
      console.error("[Userpage D1 Error] updateUserProfile:", err);
      return { error: 'Failed to update profile.' };
    }
  }

  // DELIVERY AREAS & PRICING
  async getDeliveryZones(): Promise<{ areas: DeliveryArea[]; config: GlobalDeliveryPricingConfig }> {
    const d1 = getD1Binding();
    const defaultConfig: GlobalDeliveryPricingConfig = {
      portName: "Fishing Harbour, Visakhapatnam",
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

  async getStoreSettings(): Promise<{ instagramUrl: string }> {
    const defaultUrl = 'https://www.instagram.com/bellaciaoseafoods/';
    const d1 = getD1Binding();
    if (!d1) return { instagramUrl: defaultUrl };
    try {
      await d1.prepare(
        `CREATE TABLE IF NOT EXISTS store_settings (
           key TEXT PRIMARY KEY,
           value TEXT NOT NULL,
           updated_at TEXT NOT NULL
         )`
      ).run();
      await d1
        .prepare(
          `INSERT OR IGNORE INTO store_settings (key, value, updated_at)
           VALUES ('instagram_url', ?, ?)`
        )
        .bind(defaultUrl, new Date().toISOString())
        .run();
      const row = await d1
        .prepare(`SELECT value FROM store_settings WHERE key = 'instagram_url'`)
        .first<{ value: string }>();
      return { instagramUrl: row?.value || defaultUrl };
    } catch (err) {
      console.error("[Userpage D1 Error] getStoreSettings:", err);
      return { instagramUrl: defaultUrl };
    }
  }
}

export const d1DbService = new D1DataService();
