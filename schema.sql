-- ============================================================
-- FISH FROM FISHERMAN — CLOUDFLARE D1 DATABASE SCHEMA
-- ============================================================

-- 1. PRODUCTS TABLE
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price_per_kg REAL NOT NULL,
    stock_kg REAL NOT NULL,
    is_in_stock INTEGER NOT NULL DEFAULT 1,
    is_todays_special INTEGER NOT NULL DEFAULT 0,
    image TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 2. ORDERS TABLE
CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    delivery_address TEXT NOT NULL,
    items_json TEXT NOT NULL,
    subtotal REAL NOT NULL,
    delivery_fee REAL NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
    special_instructions TEXT,
    custom_note TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 3. DELIVERY ZONES TABLE
CREATE TABLE IF NOT EXISTS delivery_zones (
    id TEXT PRIMARY KEY,
    area_name TEXT NOT NULL,
    distance_km REAL NOT NULL,
    estimated_minutes INTEGER NOT NULL,
    is_serviceable INTEGER NOT NULL DEFAULT 1
);

-- 4. DELIVERY PRICING CONFIG TABLE
CREATE TABLE IF NOT EXISTS delivery_pricing_config (
    id TEXT PRIMARY KEY DEFAULT 'global_config',
    port_name TEXT NOT NULL DEFAULT 'Jaalari Peta, Visakhapatnam',
    base_km REAL NOT NULL DEFAULT 1,
    base_fee REAL NOT NULL DEFAULT 0,
    per_km_fee REAL NOT NULL DEFAULT 10,
    minimum_order_value_free_delivery REAL NOT NULL DEFAULT 1500,
    weight_slab_kg REAL NOT NULL DEFAULT 2,
    cutting_fee_per_slab REAL NOT NULL DEFAULT 20,
    packaging_ice_fee_per_slab REAL NOT NULL DEFAULT 40,
    packaging_normal_fee_per_slab REAL NOT NULL DEFAULT 20
);

-- INITIAL SEED DATA FOR PRODUCTS
INSERT OR IGNORE INTO products (id, name, description, price_per_kg, stock_kg, is_in_stock, is_todays_special, image)
VALUES 
('prod-tuna', 'Fresh Yellowfin Tuna', 'Caught daily in the deep waters of the Bay of Bengal. Rich in flavor, perfect for steaks or sashimi.', 24.5, 45, 1, 0, '/images/tuna.png'),
('prod-salmon', 'Atlantic Salmon Fillet', 'Sashimi-grade, skin-on fresh salmon fillet. High omega-3 content for a healthy meal.', 19.99, 30, 1, 1, '/images/salmon.png'),
('prod-snapper', 'Red Snapper', 'Whole red snapper. Sweet, mild flavor with firm texture. Great for grilling or curry.', 14.5, 20, 1, 0, '/images/snapper.png'),
('prod-prawns', 'Jumbo Tiger Prawns', 'Freshly harvested prawns, sweet and crunchy. Ideal for butter garlic or Vizag-style masala.', 28.0, 15, 1, 0, '/images/prawns.png'),
('prod-cod', 'Pacific Cod Fillet', 'Flaky white fish with a mild, clean flavor profile. Sourced sustainably, perfect for frying.', 16.5, 25, 1, 0, '/images/cod.png');

-- INITIAL SEED DATA FOR DELIVERY PRICING CONFIG
INSERT OR IGNORE INTO delivery_pricing_config (id, port_name, base_km, base_fee, per_km_fee, minimum_order_value_free_delivery, weight_slab_kg, cutting_fee_per_slab, packaging_ice_fee_per_slab, packaging_normal_fee_per_slab)
VALUES ('global_config', 'Jaalari Peta, Visakhapatnam', 1, 0, 10, 1500, 2, 20, 40, 20);
