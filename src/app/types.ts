// ===== Types aligned with admin backend =====

export type ProductCategory =
  | 'fresh-catch'
  | 'sea-fish'
  | 'crabs'
  | 'prawns'
  | 'dry-fish'
  | 'marine-fish'
  | 'freshwater-fish'
  | 'fillets-steaks'
  | 'lobsters'
  | 'fish'
  | 'special';

export interface ProductRecipeStep {
  title: string;
  detail: string;
  durationSec: number;
}

export interface ProductRecipe {
  dishTitle: string;
  prepTime: string;
  cookTime: string;
  bestFor: string;
  ingredients: string[];
  steps: ProductRecipeStep[];
}

export interface Product {
  id: string;
  name: string;
  description: string;
  matter?: string;
  tag?: string;
  pricePerKg: number;
  stockKg: number;
  isInStock: boolean;
  isTodaysSpecial: boolean;
  category?: ProductCategory;
  image?: string;
  videoUrl?: string;
  recipe?: ProductRecipe;
  updatedAt?: string;
}

export type ProcessingType = 'whole' | 'cut';
export type PackagingType = 'ice' | 'normal';

export interface CartItem {
  product: Product;
  quantityKg: number;
  processingType: ProcessingType;
  packagingType: PackagingType;
}

export type FulfillmentTier = 'late_booking' | 'fresh_tuna' | 'general_order';
export type OrderStatus = 'pending_verification' | 'prep' | 'out_for_delivery' | 'completed';

export interface VerificationLogEntry {
  id: string;
  adminName: string;
  status: 'verified' | 'failed_contact' | 'rejected';
  notes: string;
  loggedAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantityKg: number;
  pricePerKg: number;
  processingType: ProcessingType;
  packagingType: PackagingType;
}

export interface UserAccount {
  id: string;
  phone: string;
  name?: string;
  address?: string;
  orderCount: number;
  createdAt: string;
}

export interface RewardConfig {
  enabled: boolean;
  orderInterval: number;
  title: string;
  description: string;
  discountType: 'percentage' | 'flat' | 'free_item';
  discountValue: number;
  offerBadge?: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  itemsTotal: number;
  deliveryDistanceKm: number;
  deliveryFee: number;
  grandTotal: number;
  status: OrderStatus;
  deliveryAddress: string;
  fulfillmentTier: FulfillmentTier;
  scheduledDeliveryTime: string;
  userId?: string;
  userOrderNumber?: number;
  rewardApplied?: boolean;
  rewardTitle?: string;
  rewardDetails?: string;
  rewardDiscountInr?: number;
  verificationLogs: VerificationLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppMessage {
  id: string;
  sender: 'admin' | 'customer' | 'system';
  recipientName: string;
  recipientPhone: string;
  body: string;
  timestamp: string;
  isTemplate: boolean;
}

export interface GlobalDeliveryPricingConfig {
  portName: string;
  baseKm: number;
  baseFee: number;
  perKmFee: number;
  minimumOrderValueFreeDelivery: number;
  weightSlabKg: number;
  cuttingFeePerSlab: number;
  packagingIceFeePerSlab: number;
  packagingNormalFeePerSlab: number;
}

export function calculateSlabFee(
  quantityKg: number,
  slabKg: number = 2,
  pricePerSlab: number = 20
): number {
  if (!quantityKg || quantityKg <= 0 || !pricePerSlab || pricePerSlab <= 0) return 0;
  const x = slabKg > 0 ? slabKg : 2;
  const slabs = quantityKg % x === 0 ? Math.floor(quantityKg / x) : Math.floor(quantityKg / x) + 1;
  return slabs * pricePerSlab;
}

// ===== Vizag Delivery Area types =====

export interface DeliveryArea {
  name: string;
  distanceKm: number;
  fee: number;
}

// Pre-calculated delivery areas from Fishing Harbour, Vizag
export const DELIVERY_AREAS: DeliveryArea[] = [
  { name: 'Visakhapatnam Fishing Harbour (Base)', distanceKm: 0, fee: 0 },
  { name: "Lawson's Bay Colony", distanceKm: 2, fee: 20 },
  { name: 'Pedda Waltair / AU Campus', distanceKm: 2.5, fee: 25 },
  { name: 'Beach Road / Pandurangapuram', distanceKm: 3, fee: 30 },
  { name: 'Siripuram', distanceKm: 3.5, fee: 35 },
  { name: 'RK Beach / Park Hotel Area', distanceKm: 3.5, fee: 35 },
  { name: 'MVP Colony', distanceKm: 4, fee: 40 },
  { name: 'Maharanipeta (KGH Area)', distanceKm: 4.5, fee: 45 },
  { name: 'CBM Compound', distanceKm: 4.5, fee: 45 },
  { name: 'Jagadamba Junction', distanceKm: 5, fee: 50 },
  { name: 'Dwaraka Nagar (RTC Complex)', distanceKm: 5.5, fee: 55 },
  { name: 'Seethammadhara', distanceKm: 6, fee: 60 },
  { name: 'Maddilapalem', distanceKm: 6, fee: 60 },
  { name: 'Isukathota', distanceKm: 6.5, fee: 65 },
  { name: 'Old Town / One Town', distanceKm: 7, fee: 70 },
  { name: 'Akkayyapalem', distanceKm: 7.5, fee: 75 },
  { name: 'Dondaparthy / Railway Station', distanceKm: 7.5, fee: 75 },
  { name: 'Hanumanthawaka Junction', distanceKm: 7.5, fee: 75 },
  { name: 'Arilova / Health City', distanceKm: 9, fee: 90 },
  { name: 'Yendada', distanceKm: 10, fee: 100 },
  { name: 'Rushikonda / IT Hill', distanceKm: 12, fee: 120 },
  { name: 'NAD Junction', distanceKm: 12, fee: 120 },
  { name: 'Gopalapatnam', distanceKm: 14, fee: 140 },
  { name: 'Madhurawada', distanceKm: 14, fee: 140 },
  { name: 'Simhachalam', distanceKm: 16, fee: 160 },
  { name: 'Kommadi Junction', distanceKm: 16, fee: 160 },
  { name: 'Gajuwaka / BHPV', distanceKm: 16, fee: 160 },
  { name: 'Pendurthi', distanceKm: 19, fee: 190 },
  { name: 'Kurmannapalem / Steel Plant', distanceKm: 22, fee: 220 },
  { name: 'Duvvada Area', distanceKm: 24, fee: 240 },
  { name: 'Bheemunipatnam (Bheemili)', distanceKm: 26, fee: 260 },
  { name: 'Anakapalle', distanceKm: 40, fee: 400 },
  { name: 'Others / Custom Area', distanceKm: 0, fee: 0 },
];

// USD to INR conversion (admin stores in USD)
export const USD_TO_INR = 83;

// Product image mapping
export const PRODUCT_IMAGES: Record<string, string> = {
  'prod-tuna': '/images/tuna.png',
  'prod-salmon': '/images/salmon.png',
  'prod-snapper': '/images/snapper.png',
  'prod-prawns': '/images/prawns.png',
  'prod-cod': '/images/cod.png',
  'prod-crab-blue': '/images/crabs.jpg',
  'prod-mud-crab': '/images/mud-crab.jpg',
  'prod-butterfly-prawns': '/images/butterfly-prawns.jpg',
  'prod-seer': '/images/seer-fish.jpg',
  'prod-pomfret': '/images/pomfret.jpg',
  'prod-sardines': '/images/sardines.jpg',
  'prod-rohu': '/images/freshwater-fish.jpg',
  'prod-catla': '/images/freshwater-steaks.jpg',
  'prod-dry-anchovies': '/images/dry-fish.jpg',
  'prod-dry-prawns': '/images/dry-prawns.jpg',
  'prod-dry-mix': '/images/dry-fish-mix.jpg',
  'prod-lobster-whole': '/images/lobster-whole.jpg',
  'prod-lobster-tails': '/images/lobster.jpg',
};

// Fulfillment tier logic
export function getFulfillmentTier(hasTuna: boolean, currentHour: number): FulfillmentTier {
  if (currentHour >= 18) return 'late_booking';
  if (hasTuna && currentHour < 15) return 'fresh_tuna';
  return 'general_order';
}

export function getFulfillmentLabel(tier: FulfillmentTier): string {
  switch (tier) {
    case 'late_booking':
      return 'Next Day by 10:00 AM';
    case 'fresh_tuna':
      return 'Today between 6:00–7:00 PM';
    case 'general_order':
      return 'Same Day Delivery';
  }
}

export function getFulfillmentDescription(tier: FulfillmentTier): string {
  switch (tier) {
    case 'late_booking':
      return 'Ordered after 6 PM — processed overnight for early morning dispatch.';
    case 'fresh_tuna':
      return 'Fresh tuna sourced directly from boats arriving 3–5 PM.';
    case 'general_order':
      return 'Coordinated directly with you for same-day delivery.';
  }
}
