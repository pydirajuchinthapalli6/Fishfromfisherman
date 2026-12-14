"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import MobileBottomNav, { MobileBottomNavTab } from "./components/MobileBottomNav";
import {
  Product,
  CartItem,
  ProcessingType,
  PackagingType,
  DeliveryArea,
  DELIVERY_AREAS,
  USD_TO_INR,
  PRODUCT_IMAGES,
  getFulfillmentTier,
  getFulfillmentLabel,
  getFulfillmentDescription,
  GlobalDeliveryPricingConfig,
  calculateSlabFee,
  UserAccount,
  RewardConfig,
} from "./types";

// ===== API Configuration =====
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3000";
const ADMINPAGE_URL = process.env.NEXT_PUBLIC_ADMINPAGE_URL || "http://localhost:3000";
const ADMIN_WHATSAPP = "919032628352";

// ===== Helper Functions =====
function toINR(usdPrice: number): number {
  return Math.round(usdPrice * USD_TO_INR);
}

function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function generateOrderId(): string {
  return `ord-${Date.now().toString(36).slice(-6)}`;
}

function normalizeAdminCategory(cat?: string): string {
  switch (cat) {
    case "fresh-catch":
      return "fresh-catch";
    case "crabs":
      return "crabs";
    case "prawns":
      return "prawns";
    case "dry-fish":
      return "dry-fish";
    case "sea-fish":
    case "marine-fish":
    case "freshwater-fish":
    case "fillets-steaks":
    case "lobsters":
    case "fish":
    case "special":
    default:
      return "sea-fish";
  }
}

function productMatchesCategory(product: Product, categoryId: string): boolean {
  if (categoryId === "fresh-catch") {
    return Boolean(product.isTodaysSpecial) || normalizeAdminCategory(product.category) === "fresh-catch";
  }
  return normalizeAdminCategory(product.category) === categoryId;
}

function isInstagramUrl(url?: string): boolean {
  return Boolean(url && /instagram\.com/i.test(url));
}

function getYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const match = trimmed.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/);
  if (match && match[1]) {
    return `https://www.youtube.com/embed/${match[1]}`;
  }
  if (trimmed.includes("youtube.com/embed/")) {
    return trimmed;
  }
  return null;
}

// ===== Seafood Categories Data for Mega-Dropdown & Licious-Style Category Rows =====
interface SeafoodSubItem {
  name: string;
  tag?: string;
  description: string;
  priceInr?: number;
  image?: string;
  targetSection?: string;
  productId?: string;
}

interface SeafoodCategoryItem {
  id: string;
  label: string;
  subtitle: string;
  image: string;
  targetSection: string;
  subItems: SeafoodSubItem[];
}

const SEAFOOD_CATEGORIES: SeafoodCategoryItem[] = [
  {
    id: "fresh-catch",
    label: "Fresh Catch",
    subtitle: "Fresh Yellowfin Tuna & daily boat-fresh seafood direct from Visakhapatnam Fishing Harbour",
    image: "/images/tuna.png",
    targetSection: "todays-special",
    subItems: [
      {
        name: "Fresh Yellowfin Tuna",
        tag: "Boat Fresh",
        description: "Caught daily in the deep waters of the Bay of Bengal. Rich in flavor, perfect for steaks or sashimi.",
        priceInr: 2034,
        image: "/images/tuna.png",
        productId: "prod-tuna",
      },
      {
        name: "Jumbo Tiger Prawns",
        tag: "Bestseller",
        description: "Freshly harvested prawns, sweet and crunchy. Ideal for butter garlic or Vizag-style masala.",
        priceInr: 2324,
        image: "/images/prawns.png",
        productId: "prod-prawns",
      },
    ],
  },
  {
    id: "sea-fish",
    label: "Sea Fish",
    subtitle: "Wild Bay of Bengal sea fish steaks, fillets & coastal catch",
    image: "/images/snapper.png",
    targetSection: "category-sea-fish",
    subItems: [
      {
        name: "Red Snapper (Whole / Curry Cut)",
        description: "Sweet, mild white flesh with firm texture — delicious grilled or simmered in tamarind curry.",
        priceInr: 1204,
        image: "/images/snapper.png",
        productId: "prod-snapper",
      },
      {
        name: "Seer Fish / Vanjaram Steaks",
        tag: "Chef's Pick",
        description: "Single-bone firm kingfish steaks prized across Andhra homes for tawa fry and pulusu.",
        priceInr: 780,
        image: "/images/seer-fish.jpg",
      },
      {
        name: "Silver Pomfret (Whole Cleaned)",
        description: "Buttery, melt-in-mouth flatfish gutted and scaled for stuffed fry or tandoor.",
        priceInr: 720,
        image: "/images/pomfret.jpg",
      },
      {
        name: "Coastal Sardines (Cleaned)",
        description: "Omega-rich small silver fish cleaned and ready for crispy turmeric-chilli pan fry.",
        priceInr: 240,
        image: "/images/sardines.jpg",
      },
    ],
  },
  {
    id: "crabs",
    label: "Crabs",
    subtitle: "Freshly caught coastal crabs, cleaned & cut to order",
    image: "/images/crabs.jpg",
    targetSection: "category-crabs",
    subItems: [
      {
        name: "Blue Swimmer Crab (Whole)",
        tag: "Fresh Catch",
        description: "Sweet, tender coastal crab meat ideal for spicy Vizag crab masala or pepper roast.",
        priceInr: 480,
        image: "/images/crabs.jpg",
      },
      {
        name: "Mud Crab (Cleaned & Halved)",
        tag: "Popular",
        description: "Meaty live-caught mud crab halved and de-gilled for effortless rich curries.",
        priceInr: 690,
        image: "/images/mud-crab.jpg",
      },
    ],
  },
  {
    id: "prawns",
    label: "Prawns",
    subtitle: "Sweet & crunchy Bay of Bengal prawns",
    image: "/images/prawns.png",
    targetSection: "category-prawns",
    subItems: [
      {
        name: "Jumbo Tiger Prawns",
        tag: "Bestseller",
        description: "Freshly harvested prawns, sweet and crunchy. Ideal for butter garlic or Vizag masala.",
        priceInr: 2324,
        image: "/images/prawns.png",
        productId: "prod-prawns",
      },
      {
        name: "Butterfly Garlic-Ready Prawns",
        tag: "Zero Waste",
        description: "Deveined, tail-on butterfly prawns ready for pan-searing, grilling, or golden fry.",
        priceInr: 580,
        image: "/images/butterfly-prawns.jpg",
      },
    ],
  },
  {
    id: "dry-fish",
    label: "Dry Fish",
    subtitle: "Traditional sun-dried coastal catch, cleaned & sand-free",
    image: "/images/dry-fish.jpg",
    targetSection: "category-dry-fish",
    subItems: [
      {
        name: "Sun-Dried Nethallu (Anchovies)",
        tag: "Coastal Special",
        description: "Sand-free sun-dried anchovies — crisp and savory for classic Andhra fry and rasam.",
        priceInr: 260,
        image: "/images/dry-fish.jpg",
      },
      {
        name: "Endu Royyalu (Dry Prawns)",
        description: "Aromatic sun-dried prawns cleaned and sorted for brinjal, gongura, or tomato curry.",
        priceInr: 340,
        image: "/images/dry-prawns.jpg",
      },
    ],
  },
];

interface RecipeStep {
  title: string;
  detail: string;
  durationSec: number;
}

interface SeafoodRecipe {
  dishTitle: string;
  prepTime: string;
  cookTime: string;
  bestFor: string;
  ingredients: string[];
  steps: RecipeStep[];
}

function getSeafoodRecipe(itemName: string, categoryLabel: string): SeafoodRecipe {
  const n = itemName.toLowerCase();
  const c = categoryLabel.toLowerCase();

  if (n.includes("crab") || c.includes("crab")) {
    return {
      dishTitle: "Vizag Pepper Crab Masala (Peethala Iguru)",
      prepTime: "15 mins",
      cookTime: "20 mins",
      bestFor: "Spicy Masala Roast & Steamed Rice",
      ingredients: ["Cleaned Crabs", "Crushed Black Pepper", "Shallots & Curry Leaves", "Ginger-Garlic Paste", "Guntur Chilli & Turmeric", "Cold-Pressed Sesame Oil"],
      steps: [
        { title: "Clean & Crack Shells", detail: "Rinse crab halves in turmeric water and gently crack thick claws so the spice marinade reaches inside.", durationSec: 6 },
        { title: "Turmeric & Spice Rub", detail: "Coat evenly with turmeric, salt, ginger-garlic paste, and crushed peppercorns; rest for 10 minutes.", durationSec: 7 },
        { title: "Sauté Aromatics & Sear", detail: "Sauté sliced shallots, green chillies, and curry leaves in sesame oil, then toss in the crab pieces on high heat.", durationSec: 8 },
        { title: "Slow Simmer & Finish", detail: "Cover and simmer 12 minutes until glossy masala clings to the shell; finish with fresh coriander and lime.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("dry") || n.includes("nethallu") || n.includes("royyalu") || c.includes("dry")) {
    return {
      dishTitle: "Crispy Coastal Garlic Dry-Fish Roast",
      prepTime: "10 mins",
      cookTime: "12 mins",
      bestFor: "Crunchy Fry, Rasam Side & Gongura Curry",
      ingredients: ["Sun-Dried Seafood", "Crushed Garlic Cloves", "Sliced Onions", "Curry Leaves", "Kashmiri Chilli & Turmeric", "Groundnut Oil"],
      steps: [
        { title: "Quick Warm Rinse", detail: "Soak briefly in warm water for 3 minutes, rinse clean, and pat completely dry with a kitchen towel.", durationSec: 6 },
        { title: "Crisp Pan Roast", detail: "Shallow-fry on medium-low heat in groundnut oil until lightly golden and crisp; set aside briefly.", durationSec: 7 },
        { title: "Garlic & Curry Leaf Temper", detail: "In the same pan, sauté crushed garlic, sliced onions, and crisp curry leaves until fragrant.", durationSec: 8 },
        { title: "Toss with Spices", detail: "Add turmeric and chilli powder, toss the roasted dry seafood for 2 minutes, and serve hot.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("lobster") || c.includes("lobster")) {
    return {
      dishTitle: "Garlic Herb Butter Split Lobster",
      prepTime: "10 mins",
      cookTime: "12 mins",
      bestFor: "Oven Broil, Grill & Pan Sear",
      ingredients: ["Fresh Lobster / Tails", "Salted Butter", "Minced Garlic", "Fresh Parsley & Lemon", "Smoked Paprika", "Cracked Black Pepper"],
      steps: [
        { title: "Split & Prep Meat", detail: "Butterfly or halve the lobster shell lengthwise, gently lift the meat slightly, and pat dry.", durationSec: 6 },
        { title: "Whip Garlic Herb Butter", detail: "Mix softened butter with minced garlic, paprika, lemon zest, and chopped parsley.", durationSec: 7 },
        { title: "Baste & Grill / Sear", detail: "Brush generously with garlic butter and grill or sear meat-side up for 6–8 minutes until opaque.", durationSec: 8 },
        { title: "Butter Drizzle & Serve", detail: "Spoon remaining warm herb butter over the lobster and serve immediately with charred lemon.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("prawn") || c.includes("prawn")) {
    return {
      dishTitle: "Butter Garlic & Vizag Masala Prawns",
      prepTime: "10 mins",
      cookTime: "8 mins",
      bestFor: "Quick Pan Fry, Starters & Biryani",
      ingredients: ["Cleaned Prawns", "Salted Butter", "Finely Chopped Garlic", "Crushed Black Pepper", "Chilli Flakes & Lemon", "Fresh Coriander"],
      steps: [
        { title: "Pat Dry & Season", detail: "Ensure cleaned prawns are pat-dried; toss with salt, black pepper, and a pinch of turmeric.", durationSec: 6 },
        { title: "Flash High-Heat Sear", detail: "Sear in hot butter and oil for 60–90 seconds per side until they curl into a tender C-shape.", durationSec: 7 },
        { title: "Toss with Garlic & Herbs", detail: "Add minced garlic and chilli flakes, tossing briskly for 60 seconds without overcooking.", durationSec: 8 },
        { title: "Lemon Butter Glaze", detail: "Turn off flame, squeeze fresh lemon juice, garnish with coriander, and serve sizzling.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("salmon")) {
    return {
      dishTitle: "Crispy-Skin Lemon Butter Pan-Seared Salmon",
      prepTime: "5 mins",
      cookTime: "10 mins",
      bestFor: "Pan Sear, Air Fry & Oven Bake",
      ingredients: ["Atlantic Salmon Fillet", "Olive Oil & Butter", "Garlic Cloves", "Lemon Juice & Zest", "Sea Salt & Pepper", "Fresh Dill / Parsley"],
      steps: [
        { title: "Dry & Season Skin", detail: "Blot salmon thoroughly dry with paper towels and season generously with salt and cracked pepper.", durationSec: 6 },
        { title: "Crisp Skin Sear", detail: "Place skin-side down in a hot oiled skillet, press gently for 10 seconds, and sear 4 minutes undisturbed.", durationSec: 7 },
        { title: "Flip & Butter Baste", detail: "Flip carefully, add butter, smashed garlic, and lemon slices, basting the fillet for 2–3 minutes.", durationSec: 8 },
        { title: "Rest & Plate", detail: "Transfer to a warm plate, spoon foaming lemon butter over top, and finish with fresh herbs.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("tuna")) {
    return {
      dishTitle: "Pepper-Crusted Yellowfin Tuna & Coastal Fry",
      prepTime: "10 mins",
      cookTime: "8 mins",
      bestFor: "Tawa Sear, Pepper Steak & Curry",
      ingredients: ["Fresh Yellowfin Tuna", "Cracked Black Pepper", "Ginger-Garlic Paste", "Turmeric & Chilli Powder", "Sesame / Olive Oil", "Lime Wedges"],
      steps: [
        { title: "Pat Dry & Score", detail: "Blot tuna steaks dry so they sear cleanly instead of steaming in the pan.", durationSec: 6 },
        { title: "Aromatic Spice Coat", detail: "Rub evenly with lime juice, ginger-garlic paste, turmeric, and coarse black pepper.", durationSec: 7 },
        { title: "Hot Skillet Sear", detail: "Sear 90 seconds to 2 minutes per side on high heat for juicy centre-cut steaks (or 4 mins for well-done).", durationSec: 8 },
        { title: "Slice & Garnish", detail: "Rest 2 minutes before slicing across the grain; serve with pickled onions and lime.", durationSec: 7 },
      ],
    };
  }

  if (n.includes("rohu") || n.includes("catla") || n.includes("murrel") || n.includes("korameenu") || c.includes("freshwater")) {
    return {
      dishTitle: "Authentic Andhra Chepala Pulusu (Fish Curry)",
      prepTime: "15 mins",
      cookTime: "20 mins",
      bestFor: "Tamarind Fish Pulusu & Mustard Curry",
      ingredients: ["Freshwater Fish Cuts", "Tamarind Pulp", "Onions & Tomatoes", "Fenugreek & Mustard Seeds", "Red Chilli & Coriander", "Curry Leaves"],
      steps: [
        { title: "Salt & Turmeric Rub", detail: "Rub fish pieces with salt and turmeric; rest 10 minutes to firm up the delicate flesh.", durationSec: 6 },
        { title: "Temper & Simmer Gravy", detail: "Pop mustard and fenugreek seeds, sauté onions, tomatoes, and spices, then pour tangy tamarind extract.", durationSec: 7 },
        { title: "Gently Slide Fish In", detail: "Once gravy boils, carefully layer fish pieces in a single flat layer — swirl the pot instead of stirring.", durationSec: 8 },
        { title: "Rest for Deep Flavor", detail: "Simmer 10 minutes until oil floats on top, garnish with coriander, and let rest 30 mins before serving.", durationSec: 7 },
      ],
    };
  }

  return {
    dishTitle: `Coastal Masala ${itemName} Tawa Fry`,
    prepTime: "15 mins",
    cookTime: "12 mins",
    bestFor: "Crispy Tawa Fry, Grill & Coastal Curry",
    ingredients: [itemName, "Ginger-Garlic Paste", "Turmeric & Red Chilli", "Lemon Juice", "Curry Leaves", "Cold-Pressed Oil"],
    steps: [
      { title: "Prep & Light Scoring", detail: "Rinse fresh fish cleanly, pat dry, and score thick portions lightly so spices penetrate deeply.", durationSec: 6 },
      { title: "Coastal Masala Marinade", detail: "Coat with lemon juice, ginger-garlic paste, turmeric, chilli powder, and salt; marinate 15 minutes.", durationSec: 7 },
      { title: "Golden Tawa Sear", detail: "Heat oil with curry leaves on a cast-iron tawa and fry 3–4 minutes per side until golden and crisp.", durationSec: 8 },
      { title: "Serve Piping Hot", detail: "Drain briefly, garnish with crisp curry leaves and sliced onions, and serve with fresh lime.", durationSec: 7 },
    ],
  };
}

interface SelectedItemModalState {
  product: Product;
  categoryLabel: string;
}

interface PlacedOrderRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAreaName: string;
  deliveryDistanceKm: number;
  deliveryAddress: string;
  paymentMethod: string;
  specialInstructions: string;
  items: CartItem[];
  itemsTotal: number;
  cuttingFee: number;
  packagingFee: number;
  deliveryFee: number;
  grandTotal: number;
  status:
    | "Pending Verification"
    | "Accepted"
    | "Out for Delivery"
    | "Delivered"
    | "Confirmed"
    | "Cancelled";
  createdAt: string;
  whatsappUrl: string;
}

function mapBackendOrderStatus(rawStatus?: string): PlacedOrderRecord["status"] {
  const normalized = (rawStatus || "").trim().toLowerCase();
  switch (normalized) {
    case "accepted":
    case "prep":
      return "Accepted";
    case "out_for_delivery":
      return "Out for Delivery";
    case "delivered":
    case "completed":
      return "Delivered";
    case "confirmed":
      return "Confirmed";
    case "cancelled":
      return "Cancelled";
    case "pending_verification":
    case "pending verification":
    default:
      return "Pending Verification";
  }
}

function isOrderCancellableByUser(status?: string): boolean {
  const normalized = (status || "").trim().toLowerCase();
  return normalized === "pending_verification" || normalized === "pending verification";
}

function resolveUserDeliveryArea(
  areaText: string | undefined,
  areas: DeliveryArea[]
): { area: DeliveryArea; customLocality: string } {
  const othersArea = areas.find((a) => a.name.toLowerCase().includes("others")) || {
    name: "Others / Custom Area",
    distanceKm: 0,
    fee: 0,
  };
  const trimmed = (areaText || "").trim();
  if (!trimmed) {
    return { area: othersArea, customLocality: "" };
  }
  const lower = trimmed.toLowerCase();
  if (lower === "others" || lower === "others / custom area") {
    return { area: othersArea, customLocality: "" };
  }
  if (lower.startsWith("others (") && trimmed.endsWith(")")) {
    const inner = trimmed.slice(8, -1).trim();
    return {
      area: {
        name: inner ? `Others (${inner})` : othersArea.name,
        distanceKm: 0,
        fee: 0,
      },
      customLocality: inner,
    };
  }
  const exact = areas.find((a) => a.name.toLowerCase() === lower);
  if (exact) {
    return { area: exact, customLocality: "" };
  }
  const partial = areas.find(
    (a) =>
      !a.name.toLowerCase().includes("others") &&
      (a.name.toLowerCase().includes(lower) || lower.includes(a.name.toLowerCase()))
  );
  if (partial) {
    return { area: partial, customLocality: "" };
  }
  return {
    area: { name: `Others (${trimmed})`, distanceKm: 0, fee: 0 },
    customLocality: trimmed,
  };
}

const DEFAULT_OTHERS_AREA: DeliveryArea =
  DELIVERY_AREAS.find((a) => a.name.toLowerCase().includes("others")) || {
    name: "Others / Custom Area",
    distanceKm: 0,
    fee: 0,
  };

// ===== Main Page Component =====
export default function HomePage() {
  // ----- State -----
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>(DELIVERY_AREAS);
  const [selectedArea, setSelectedArea] = useState<DeliveryArea>(DEFAULT_OTHERS_AREA);
  const [areaSearchTerm, setAreaSearchTerm] = useState("");
  const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
  const [customAreaName, setCustomAreaName] = useState("");
  const areaSelectRef = useRef<HTMLDivElement>(null);

  // ----- Navbar, Mega-Dropdown, Search & Category Showcase State -----
  const [activeNavMenu, setActiveNavMenu] = useState<string | null>(null);
  const [activeMegaCategory, setActiveMegaCategory] = useState<string>(SEAFOOD_CATEGORIES[0].id);
  const [navLocationOpen, setNavLocationOpen] = useState(false);
  const [navSearchQuery, setNavSearchQuery] = useState("");
  const [navSearchFocused, setNavSearchFocused] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [highlightedTargetId, setHighlightedTargetId] = useState<string | null>(null);
  const [selectedItemModal, setSelectedItemModal] = useState<SelectedItemModalState | null>(null);
  const [modalQty, setModalQty] = useState<number>(1);
  const [modalProcessing, setModalProcessing] = useState<ProcessingType>("whole");
  const [modalPackaging, setModalPackaging] = useState<PackagingType>("ice");
  const [recipeVideoPlaying, setRecipeVideoPlaying] = useState<boolean>(false);
  const [recipeVideoTime, setRecipeVideoTime] = useState<number>(0);
  const [videoLargeScreen, setVideoLargeScreen] = useState<boolean>(false);
  const [storeInstagramUrl, setStoreInstagramUrl] = useState<string>("https://www.instagram.com/bellaciaoseafoods/");
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);
  const navSearchInputRef = useRef<HTMLInputElement>(null);
  const categoryRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastMegaPointerTypeRef = useRef<string>("mouse");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (areaSelectRef.current && !areaSelectRef.current.contains(event.target as Node)) {
        setIsAreaDropdownOpen(false);
      }
      if (
        navContainerRef.current &&
        !navContainerRef.current.contains(event.target as Node) &&
        !(event.target instanceof Element && event.target.closest(".mobile-bottom-nav"))
      ) {
        setActiveNavMenu(null);
        setNavLocationOpen(false);
        setNavSearchFocused(false);
        setMobileMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveNavMenu(null);
        setNavLocationOpen(false);
        setNavSearchFocused(false);
        setMobileMenuOpen(false);
        setShowRewardModal(false);
        setVideoLargeScreen((wasLarge) => {
          if (!wasLarge) {
            setSelectedItemModal(null);
            setRecipeVideoPlaying(false);
          }
          return false;
        });
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeBottomTab, setActiveBottomTab] = useState<MobileBottomNavTab>("home");
  const [toast, setToast] = useState<{ message: string; show: boolean }>({ message: "", show: false });
  const [cartBadgeAnimate, setCartBadgeAnimate] = useState(false);

  // Pricing & Weight Slab Config state
  const [pricingConfig, setPricingConfig] = useState<GlobalDeliveryPricingConfig>({
    portName: "Fishing Harbour, Visakhapatnam",
    baseKm: 1,
    baseFee: 0,
    perKmFee: 10,
    minimumOrderValueFreeDelivery: 1500,
    weightSlabKg: 2,
    cuttingFeePerSlab: 20,
    packagingIceFeePerSlab: 40,
    packagingNormalFeePerSlab: 20,
  });

  // Checkout state
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash on Delivery");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [orderPlacing, setOrderPlacing] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderId: string;
    total: number;
    whatsappUrl: string;
    userOrderNumber?: number;
    rewardApplied?: boolean;
    rewardTitle?: string;
    rewardDetails?: string;
    rewardDiscountInr?: number;
  } | null>(null);
  const [cartTab, setCartTab] = useState<"cart" | "orders">("cart");
  const [orderHistory, setOrderHistory] = useState<PlacedOrderRecord[]>([]);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editingOrderDraft, setEditingOrderDraft] = useState<PlacedOrderRecord | null>(null);

  // User Auth (Phone + Password) & 5th-Order Loyalty Reward state
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [userAuthToken, setUserAuthToken] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authPhone, setAuthPhone] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authArea, setAuthArea] = useState("");
  const [authCustomArea, setAuthCustomArea] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authInputsReady, setAuthInputsReady] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileName, setEditProfileName] = useState("");
  const [editProfilePassword, setEditProfilePassword] = useState("");
  const [editProfileArea, setEditProfileArea] = useState("");
  const [editProfileCustomArea, setEditProfileCustomArea] = useState("");
  const [editProfileError, setEditProfileError] = useState<string | null>(null);
  const [editProfileSaving, setEditProfileSaving] = useState(false);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [rewardConfig, setRewardConfig] = useState<RewardConfig>({
    enabled: true,
    orderInterval: 5,
    title: "5th Order Loyalty Reward",
    description: "Congratulations! As a thank-you for your 5th order, you unlocked 15% OFF on catch items.",
    discountType: "percentage",
    discountValue: 15,
    offerBadge: "15% OFF • 5th Order Reward",
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedAuth = localStorage.getItem("bella_ciao_user");
        if (!savedAuth) return;
        const parsed = JSON.parse(savedAuth) as { user?: UserAccount; token?: string };
        if (!parsed?.user) return;
        if (active) {
          setCurrentUser(parsed.user);
          setUserAuthToken(parsed.token || null);
          setCustomerPhone(parsed.user?.phone || "");
          setCustomerName((prev) => prev || parsed.user?.name || "");
          const resolved = resolveUserDeliveryArea(parsed.user.address, DELIVERY_AREAS);
          setSelectedArea(resolved.area);
          setCustomAreaName(resolved.customLocality);
          if (parsed.user.address && !parsed.user.address.toLowerCase().includes("others")) {
            setDeliveryAddress((prev) => prev || parsed.user?.address || "");
          }
        }
        const headers: Record<string, string> = {};
        if (parsed.token) headers.Authorization = `Bearer ${parsed.token}`;
        const q = `?phone=${encodeURIComponent(parsed.user.phone)}&_t=${Date.now()}`;
        let res = await fetch(`${API_BASE}/api/user-auth${q}`, { headers, cache: "no-store" }).catch(() => null);
        if (!res || !res.ok) {
          res = await fetch(`/api/user-auth${q}`, { headers, cache: "no-store" }).catch(() => null);
        }
        if (res && res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user && active) {
            setCurrentUser(data.user);
            const resolvedFresh = resolveUserDeliveryArea(data.user.address, DELIVERY_AREAS);
            setSelectedArea(resolvedFresh.area);
            setCustomAreaName(resolvedFresh.customLocality);
            localStorage.setItem("bella_ciao_user", JSON.stringify({ user: data.user, token: parsed.token }));
          }
        }
      } catch {
        // Ignore auth restore errors
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const savedCart = localStorage.getItem("bella_ciao_cart");
        if (savedCart) {
          const parsedCart = JSON.parse(savedCart);
          if (Array.isArray(parsedCart)) {
            const validItems = parsedCart.filter(
              (item): item is CartItem =>
                Boolean(item && item.product && item.product.id && Number(item.quantityKg) > 0)
            );
            setCart(validItems);
          }
        }
      } catch {
        // Ignore storage read errors
      } finally {
        setCartHydrated(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem("bella_ciao_cart", JSON.stringify(cart));
    } catch {
      // Ignore storage write errors
    }
  }, [cart, cartHydrated]);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem("bella_ciao_orders");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setOrderHistory(parsed);
        }
      } catch {
        // Ignore storage read errors
      }
    });
  }, []);

  const persistOrderHistory = useCallback((nextOrders: PlacedOrderRecord[]) => {
    setOrderHistory(nextOrders);
    try {
      localStorage.setItem("bella_ciao_orders", JSON.stringify(nextOrders));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const syncOrderHistoryStatuses = useCallback(async (): Promise<Array<{ id: string; status?: string }> | null> => {
    try {
      let res = await fetch(`${API_BASE}/api/orders?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok) {
        res = await fetch(`/api/orders?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      }
      if (!res || !res.ok) return null;
      const remoteOrders: Array<{ id: string; status?: string }> = await res.json();
      if (!Array.isArray(remoteOrders)) return null;

      const remoteById = new Map<string, string>();
      remoteOrders.forEach((ro) => {
        if (ro && ro.id) remoteById.set(ro.id, ro.status || "");
      });

      setOrderHistory((prev) => {
        let changed = false;
        const next = prev.map((localOrd) => {
          const remoteStatus = remoteById.get(localOrd.id);
          if (remoteStatus === undefined) return localOrd;
          const mappedStatus = mapBackendOrderStatus(remoteStatus);
          if (mappedStatus !== localOrd.status) {
            changed = true;
            return { ...localOrd, status: mappedStatus };
          }
          return localOrd;
        });
        if (changed) {
          try {
            localStorage.setItem("bella_ciao_orders", JSON.stringify(next));
          } catch {
            // Ignore storage write errors
          }
          return next;
        }
        return prev;
      });

      return remoteOrders;
    } catch {
      return null;
    }
  }, []);

  const isCheckoutValid = Boolean(
    currentUser && customerName.trim() && customerPhone.trim() && deliveryAddress.trim()
  );

  // ----- Intro State -----
  const [showIntro, setShowIntro] = useState(true);
  const [introPhase, setIntroPhase] = useState<"initial" | "enter" | "reveal">("initial");
  const [introExiting, setIntroExiting] = useState(false);

  const closeIntro = useCallback(() => {
    setIntroExiting(true);
    document.body.style.overflow = "";
    setTimeout(() => {
      setShowIntro(false);
      setIntroExiting(false);
    }, 250);
  }, []);

  // Lock body scroll while intro is playing
  useEffect(() => {
    if (showIntro && !introExiting) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showIntro, introExiting]);

  useEffect(() => {
    if (!showIntro) return;

    setIntroPhase("initial");
    setIntroExiting(false);

    const timer0 = setTimeout(() => setIntroPhase("enter"), 60);
    const timer1 = setTimeout(() => setIntroPhase("reveal"), 300);
    const timer2 = setTimeout(() => closeIntro(), 3300);

    return () => {
      clearTimeout(timer0);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [showIntro, closeIntro]);

  // ----- Fetch products & delivery zones from Admin backend or local persistent storage -----
  const fetchProductsAndZones = useCallback(async () => {
    try {
      let res = await fetch(`${API_BASE}/api/products?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      if (!res || !res.ok) {
        res = await fetch(`/api/products?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      }
      if (res && res.ok) {
        const data: Product[] = await res.json();
        setProducts(data);
        setQuantities((prev) => {
          const initQty: Record<string, number> = { ...prev };
          data.forEach((p) => {
            if (initQty[p.id] === undefined) initQty[p.id] = 1;
          });
          return initQty;
        });
      }
    } catch {
      // Fallback products when backend is not running
      setProducts((prev) => {
        if (prev.length > 0) return prev;
        const fallback: Product[] = [
          {
            id: "prod-tuna",
            name: "Fresh Yellowfin Tuna",
            description: "Caught daily in the deep waters of the Bay of Bengal. Rich in flavor, perfect for steaks or sashimi.",
            pricePerKg: 24.5,
            stockKg: 45,
            isInStock: true,
            isTodaysSpecial: false,
            image: "/images/tuna.png",
          },
          {
            id: "prod-salmon",
            name: "Atlantic Salmon Fillet",
            description: "Sashimi-grade, skin-on fresh salmon fillet. High omega-3 content for a healthy meal.",
            pricePerKg: 19.99,
            stockKg: 30,
            isInStock: true,
            isTodaysSpecial: true,
            image: "/images/salmon.png",
          },
          {
            id: "prod-snapper",
            name: "Red Snapper",
            description: "Whole red snapper. Sweet, mild flavor with firm texture. Great for grilling or curry.",
            pricePerKg: 14.5,
            stockKg: 20,
            isInStock: true,
            isTodaysSpecial: false,
            image: "/images/snapper.png",
          },
          {
            id: "prod-prawns",
            name: "Jumbo Tiger Prawns",
            description: "Freshly harvested prawns, sweet and crunchy. Ideal for butter garlic or Vizag-style masala.",
            pricePerKg: 28.0,
            stockKg: 15,
            isInStock: true,
            isTodaysSpecial: false,
            image: "/images/prawns.png",
          },
          {
            id: "prod-cod",
            name: "Pacific Cod Fillet",
            description: "Flaky white fish with a mild, clean flavor profile. Sourced sustainably, perfect for frying.",
            pricePerKg: 16.5,
            stockKg: 25,
            isInStock: true,
            isTodaysSpecial: false,
            image: "/images/cod.png",
          },
        ];
        const initQty: Record<string, number> = {};
        fallback.forEach((p) => (initQty[p.id] = 1));
        setQuantities(initQty);
        return fallback;
      });
    }

    try {
      let resZones = await fetch(`${API_BASE}/api/delivery-zones?_t=${Date.now()}`).catch(() => null);
      if (!resZones || !resZones.ok) {
        resZones = await fetch(`/api/delivery-zones?_t=${Date.now()}`).catch(() => null);
      }
      if (resZones && resZones.ok) {
        const dataZones = await resZones.json();
        if (dataZones.areas && Array.isArray(dataZones.areas) && dataZones.areas.length > 0) {
          const hasOthers = dataZones.areas.some((a: DeliveryArea) =>
            a.name.toLowerCase().includes("others")
          );
          const areasWithOthers = hasOthers
            ? dataZones.areas
            : [...dataZones.areas, { name: "Others / Custom Area", distanceKm: 0, fee: 0 }];
          setDeliveryAreas(areasWithOthers);
          setSelectedArea((prev) => {
            if (prev.name.toLowerCase() === "others / custom area") {
              return areasWithOthers.find((a: DeliveryArea) => a.name.toLowerCase().includes("others")) || prev;
            }
            const rawName = prev.name.toLowerCase().startsWith("others (") && prev.name.endsWith(")")
              ? prev.name.slice(8, -1).trim()
              : prev.name;
            const matched = areasWithOthers.find(
              (a: DeliveryArea) => a.name.toLowerCase() === rawName.toLowerCase()
            );
            return matched || prev;
          });
        }
        if (dataZones.config) {
          setPricingConfig(dataZones.config);
        }
      }
    } catch {
      // Use initial DELIVERY_AREAS
    }

    try {
      let resRewards = await fetch(`${API_BASE}/api/rewards?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      if (!resRewards || !resRewards.ok) {
        resRewards = await fetch(`/api/rewards?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      }
      if (resRewards && resRewards.ok) {
        const rewData: RewardConfig = await resRewards.json();
        setRewardConfig(rewData);
      }
    } catch {
      // Use default rewardConfig
    }

    try {
      let resStore = await fetch(`${API_BASE}/api/store-settings?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      if (!resStore || !resStore.ok) {
        resStore = await fetch(`/api/store-settings?_t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      }
      if (resStore && resStore.ok) {
        const storeData: { instagramUrl?: string } = await resStore.json();
        if (typeof storeData?.instagramUrl === "string") {
          setStoreInstagramUrl(storeData.instagramUrl);
        }
      }
    } catch {
      // Ignore store settings fetch errors
    }

    await syncOrderHistoryStatuses();
  }, [syncOrderHistoryStatuses]);

  useEffect(() => {
    if (cartOpen && cartTab === "orders") {
      syncOrderHistoryStatuses();
    }
  }, [cartOpen, cartTab, syncOrderHistoryStatuses]);

  useEffect(() => {
    if (!editingOrderId) return;
    const currentOrd = orderHistory.find((o) => o.id === editingOrderId);
    if (currentOrd && !isOrderCancellableByUser(currentOrd.status)) {
      setEditingOrderId(null);
      setEditingOrderDraft(null);
    }
  }, [editingOrderId, orderHistory]);

  useEffect(() => {
    fetchProductsAndZones();
    const interval = setInterval(() => {
      fetchProductsAndZones();
    }, 5000); // Live sync every 5s
    const onFocus = () => {
      fetchProductsAndZones();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchProductsAndZones]);

  // ----- Scroll handler -----
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);

      const navbarEl = document.getElementById("navbar");
      const navHeight = navbarEl ? navbarEl.getBoundingClientRect().height : 72;
      const probeY = navHeight + 80;
      const deliveryEl = document.getElementById("delivery");
      const categoryEl = document.getElementById("category-showcase");
      const productsEl = document.getElementById("todays-special");

      if (deliveryEl && deliveryEl.getBoundingClientRect().top <= probeY) {
        setActiveBottomTab("delivery");
      } else if (categoryEl && categoryEl.getBoundingClientRect().top <= probeY) {
        setActiveBottomTab("category");
      } else if (productsEl && productsEl.getBoundingClientRect().top <= probeY) {
        setActiveBottomTab("products");
      } else {
        setActiveBottomTab("home");
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ----- Body scroll lock when cart, item modal, or order success modal is open -----
  useEffect(() => {
    if (cartOpen || selectedItemModal || orderSuccess) {
      document.body.classList.add("cart-open");
    } else {
      document.body.classList.remove("cart-open");
    }
    return () => document.body.classList.remove("cart-open");
  }, [cartOpen, selectedItemModal, orderSuccess]);

  // ----- Recipe Video Playback Timer -----
  useEffect(() => {
    if (!selectedItemModal || !recipeVideoPlaying) return;
    const totalDuration = 28;
    const interval = setInterval(() => {
      setRecipeVideoTime((prev) => {
        if (prev + 0.25 >= totalDuration) {
          setRecipeVideoPlaying(false);
          return totalDuration;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => clearInterval(interval);
  }, [selectedItemModal, recipeVideoPlaying]);

  // ----- Scroll Animation Observer -----
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
    );

    const elements = document.querySelectorAll(".animate-on-scroll");
    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [products]);

  // ----- Cart functions -----
  const showToast = useCallback((message: string) => {
    setToast({ message, show: true });
    setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 2500);
  }, []);

  const addToCartConfigured = useCallback(
    (product: Product, qty: number, processingType: ProcessingType, packagingType: PackagingType) => {
      if (!product.isInStock) return;
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id
              ? { ...item, quantityKg: item.quantityKg + qty, processingType, packagingType }
              : item
          );
        }
        return [...prev, { product, quantityKg: qty, processingType, packagingType }];
      });
      setCartBadgeAnimate(true);
      setTimeout(() => setCartBadgeAnimate(false), 400);
      showToast(`${product.name} (${qty.toFixed(1)} kg) added to cart!`);
    },
    [showToast]
  );

  const openItemDetailsModal = useCallback(
    (product: Product, categoryLabel: string) => {
      setSelectedItemModal({ product, categoryLabel });
      setModalQty(quantities[product.id] || 1);
      setModalProcessing("whole");
      setModalPackaging("ice");
      setRecipeVideoTime(0);
      setRecipeVideoPlaying(true);
      setVideoLargeScreen(false);
    },
    [quantities]
  );

  const closeItemDetailsModal = useCallback(() => {
    setSelectedItemModal(null);
    setRecipeVideoPlaying(false);
    setVideoLargeScreen(false);
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setCheckoutMode(false);
    showToast("Cart cleared");
  }, [showToast]);

  const computeOrderTotals = useCallback(
    (items: CartItem[], areaDeliveryFee: number) => {
      const iTotal = items.reduce((sum, item) => sum + toINR(item.product.pricePerKg) * item.quantityKg, 0);
      const cFee = items.reduce(
        (sum, item) =>
          sum +
          (item.processingType === "cut"
            ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.cuttingFeePerSlab ?? 20)
            : 0),
        0
      );
      const pFee = items.reduce(
        (sum, item) =>
          sum +
          (item.packagingType === "ice"
            ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingIceFeePerSlab ?? 40)
            : calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingNormalFeePerSlab ?? 20)),
        0
      );
      const dFee = items.length > 0 ? areaDeliveryFee : 0;
      return {
        itemsTotal: iTotal,
        cuttingFee: cFee,
        packagingFee: pFee,
        deliveryFee: dFee,
        grandTotal: iTotal + cFee + pFee + dFee,
      };
    },
    [pricingConfig]
  );

  const startEditingOrder = useCallback(
    (order: PlacedOrderRecord) => {
      if (!isOrderCancellableByUser(order.status)) {
        showToast(`Order #${order.id} is already ${order.status.toLowerCase()} and cannot be modified or cancelled.`);
        return;
      }
      setEditingOrderId(order.id);
      setEditingOrderDraft({
        ...order,
        items: order.items.map((it) => ({ ...it })),
      });
    },
    [showToast]
  );

  const updateDraftItemQuantity = useCallback(
    (productId: string, delta: number) => {
      setEditingOrderDraft((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item) => {
          if (item.product.id === productId) {
            const newQty = Math.max(0.5, item.quantityKg + delta);
            return { ...item, quantityKg: Math.round(newQty * 2) / 2 };
          }
          return item;
        });
        const totals = computeOrderTotals(nextItems, prev.deliveryFee);
        return { ...prev, items: nextItems, ...totals };
      });
    },
    [computeOrderTotals]
  );

  const updateDraftItemOption = useCallback(
    (productId: string, field: "processingType" | "packagingType", value: ProcessingType | PackagingType) => {
      setEditingOrderDraft((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item) =>
          item.product.id === productId ? { ...item, [field]: value } : item
        );
        const totals = computeOrderTotals(nextItems, prev.deliveryFee);
        return { ...prev, items: nextItems, ...totals };
      });
    },
    [computeOrderTotals]
  );

  const removeDraftItem = useCallback(
    (productId: string) => {
      setEditingOrderDraft((prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.filter((item) => item.product.id !== productId);
        const totals = computeOrderTotals(nextItems, prev.deliveryFee);
        return { ...prev, items: nextItems, ...totals };
      });
    },
    [computeOrderTotals]
  );

  const saveEditedOrder = useCallback(() => {
    if (!editingOrderDraft) return;
    if (!isOrderCancellableByUser(editingOrderDraft.status)) {
      setEditingOrderId(null);
      setEditingOrderDraft(null);
      showToast(`Order #${editingOrderDraft.id} has already been accepted and cannot be modified.`);
      return;
    }
    if (editingOrderDraft.items.length === 0) {
      const remaining = orderHistory.filter((o) => o.id !== editingOrderDraft.id);
      persistOrderHistory(remaining);
      setEditingOrderId(null);
      setEditingOrderDraft(null);
      showToast("Order removed because all items were deleted");
      return;
    }

    const updatedMsg =
      `*BELLA CIAO SEAFOODS — UPDATED ORDER #${editingOrderDraft.id}*\n` +
      `*Customer:* ${editingOrderDraft.customerName} (${editingOrderDraft.customerPhone})\n` +
      `*Address:* ${editingOrderDraft.deliveryAddress}\n` +
      editingOrderDraft.items
        .map(
          (it, idx) =>
            `${idx + 1}. ${it.product.name} — ${it.quantityKg} Kg (${it.processingType}, ${it.packagingType})`
        )
        .join("\n") +
      `\n*Updated Total:* ${formatINR(editingOrderDraft.grandTotal)}`;

    const updatedRecord: PlacedOrderRecord = {
      ...editingOrderDraft,
      whatsappUrl: `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(updatedMsg)}`,
    };

    const nextOrders = orderHistory.map((o) => (o.id === updatedRecord.id ? updatedRecord : o));
    persistOrderHistory(nextOrders);
    setEditingOrderId(null);
    setEditingOrderDraft(null);
    showToast(`Order #${updatedRecord.id} updated!`);

    // Sync edited order back to Admin backend
    const syncPayload = {
      orderId: updatedRecord.id,
      items: updatedRecord.items.map((it) => ({
        productId: it.product.id,
        productName: it.product.name,
        quantityKg: it.quantityKg,
        pricePerKg: it.product.pricePerKg,
        processingType: it.processingType,
        packagingType: it.packagingType,
      })),
      itemsTotal: updatedRecord.itemsTotal / USD_TO_INR,
      deliveryFee: updatedRecord.deliveryFee / USD_TO_INR,
      grandTotal: updatedRecord.grandTotal / USD_TO_INR,
      deliveryAddress: updatedRecord.deliveryAddress,
    };
    fetch(`${API_BASE}/api/orders`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(syncPayload),
    })
      .catch(() => null)
      .then((res) => {
        if (!res || res.status >= 500) {
          return fetch(`/api/orders`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(syncPayload),
          }).catch(() => null);
        }
        return res;
      });
  }, [editingOrderDraft, orderHistory, persistOrderHistory, showToast]);

  const cancelOrderFromHistory = useCallback(
    async (orderId: string) => {
      const targetOrder = orderHistory.find((o) => o.id === orderId);
      if (targetOrder && !isOrderCancellableByUser(targetOrder.status)) {
        if (editingOrderId === orderId) {
          setEditingOrderId(null);
          setEditingOrderDraft(null);
        }
        showToast(`Order #${orderId} has already been accepted and cannot be cancelled.`);
        return;
      }

      // Live-check backend status before cancelling so an order accepted seconds ago cannot be cancelled
      const remoteOrders = await syncOrderHistoryStatuses();
      const remoteMatch = remoteOrders?.find((o) => o.id === orderId);
      if (remoteMatch && !isOrderCancellableByUser(remoteMatch.status)) {
        const mappedStatus = mapBackendOrderStatus(remoteMatch.status);
        if (editingOrderId === orderId) {
          setEditingOrderId(null);
          setEditingOrderDraft(null);
        }
        showToast(`Order #${orderId} is already ${mappedStatus.toLowerCase()} and cannot be cancelled.`);
        return;
      }

      try {
        let res = await fetch(`${API_BASE}/api/orders`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, status: "cancelled" }),
        }).catch(() => null);

        if (!res || res.status >= 500) {
          res = await fetch(`/api/orders`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId, status: "cancelled" }),
          }).catch(() => null);
        }

        if (res && res.status === 409) {
          const errPayload = await res.json().catch(() => null);
          const mappedStatus = mapBackendOrderStatus(errPayload?.currentStatus);
          const syncedOrders: PlacedOrderRecord[] = orderHistory.map((o) =>
            o.id === orderId ? { ...o, status: mappedStatus } : o
          );
          persistOrderHistory(syncedOrders);
          if (editingOrderId === orderId) {
            setEditingOrderId(null);
            setEditingOrderDraft(null);
          }
          showToast(`Order #${orderId} is already ${mappedStatus.toLowerCase()} and cannot be cancelled.`);
          return;
        }
      } catch {
        // Ignore network errors and proceed only if not locked
      }

      const nextOrders: PlacedOrderRecord[] = orderHistory.map((o) =>
        o.id === orderId ? { ...o, status: "Cancelled" as const } : o
      );
      persistOrderHistory(nextOrders);
      if (editingOrderId === orderId) {
        setEditingOrderId(null);
        setEditingOrderDraft(null);
      }
      showToast(`Order #${orderId} cancelled`);
    },
    [editingOrderId, orderHistory, persistOrderHistory, showToast, syncOrderHistoryStatuses]
  );

  const reorderFromHistory = useCallback(
    (order: PlacedOrderRecord) => {
      setCart(order.items.map((it) => ({ ...it })));
      setCartTab("cart");
      setCartBadgeAnimate(true);
      setTimeout(() => setCartBadgeAnimate(false), 400);
      showToast(`Loaded ${order.items.length} item(s) from #${order.id} into Cart`);
    },
    [showToast]
  );

  const updateCartItemOption = useCallback(
    (productId: string, field: "processingType" | "packagingType", value: ProcessingType | PackagingType) => {
      setCart((prev) =>
        prev.map((item) => (item.product.id === productId ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const updateCartItemQuantity = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const newQty = Math.max(0.5, item.quantityKg + delta);
          return { ...item, quantityKg: Math.round(newQty * 2) / 2 };
        }
        return item;
      })
    );
  }, []);

  // ----- Calculations -----
  // Fresh Catch shows items marked for Fresh Catch or assigned to Fresh Catch category
  const catchOfTheDayProducts = products.filter(
    (p) => p.isTodaysSpecial || normalizeAdminCategory(p.category) === "fresh-catch"
  );

  const itemsTotal = cart.reduce((sum, item) => sum + toINR(item.product.pricePerKg) * item.quantityKg, 0);
  const cuttingFee = cart.reduce(
    (sum, item) =>
      sum +
      (item.processingType === "cut"
        ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.cuttingFeePerSlab ?? 20)
        : 0),
    0
  );
  const packagingFee = cart.length > 0
    ? cart.reduce(
        (sum, item) =>
          sum +
          (item.packagingType === "ice"
            ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingIceFeePerSlab ?? 40)
            : calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingNormalFeePerSlab ?? 20)),
        0
      )
    : 0;
  const deliveryFee = cart.length > 0 ? selectedArea.fee : 0;
  const rewardInterval = rewardConfig.orderInterval > 0 ? rewardConfig.orderInterval : 5;
  const currentUserOrderCount = currentUser?.orderCount ?? 0;
  const nextUserOrderNumber = currentUser ? currentUserOrderCount + 1 : 0;
  const isQualifyingRewardOrder = Boolean(
    currentUser &&
      cart.length > 0 &&
      rewardConfig.enabled &&
      nextUserOrderNumber > 0 &&
      nextUserOrderNumber % rewardInterval === 0
  );
  const rewardDiscountInr = isQualifyingRewardOrder
    ? rewardConfig.discountType === "percentage"
      ? Math.round((itemsTotal * Math.max(0, rewardConfig.discountValue)) / 100)
      : rewardConfig.discountType === "flat"
      ? Math.min(itemsTotal, Math.round(Math.max(0, rewardConfig.discountValue)))
      : 0
    : 0;
  const ordersUntilNextReward = currentUser
    ? rewardInterval - (currentUserOrderCount % rewardInterval)
    : rewardInterval;
  const grandTotal = Math.max(0, itemsTotal + cuttingFee + packagingFee + deliveryFee - rewardDiscountInr);

  const hasTuna = cart.some((item) => item.product.id === "prod-tuna");
  const currentHour = new Date().getHours();
  const fulfillmentTier = getFulfillmentTier(hasTuna, currentHour);

  // ----- WhatsApp Message Generator -----
  const generateWhatsAppMessage = (orderId: string, orderGrandTotal: number, orderCart?: CartItem[]) => {
    const items = orderCart || cart;
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const timeStr = now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    let msg = `*BELLA CIAO SEAFOODS — NEW ORDER*\n\n`;
    msg += `*Customer Details:*\n`;
    msg += `• *Name:* ${customerName}\n`;
    msg += `• *Phone:* ${customerPhone}\n`;
    msg += `• *Delivery Area:* ${selectedArea.name} (${selectedArea.distanceKm} km)\n`;
    msg += `• *Delivery Address:* ${deliveryAddress}\n\n`;
    msg += `*Order ID:* #${orderId}\n`;
    msg += `*Date & Time:* ${dateStr}, ${timeStr}\n\n`;

    msg += `*Order Details:*\n`;
    msg += `------------------------\n`;

    let totalProcFee = 0;
    let totalPackFee = 0;

    items.forEach((item, index) => {
      const pricePerKg = toINR(item.product.pricePerKg);
      const procFee = item.processingType === "cut"
        ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.cuttingFeePerSlab ?? 20)
        : 0;
      const packFee = item.packagingType === "ice"
        ? calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingIceFeePerSlab ?? 40)
        : calculateSlabFee(item.quantityKg, pricingConfig.weightSlabKg || 2, pricingConfig.packagingNormalFeePerSlab ?? 20);

      totalProcFee += procFee;
      totalPackFee += packFee;

      const processingStr = item.processingType === "cut" 
        ? `Cut into Curry/Steak Pieces (+₹${procFee})` 
        : "Whole Fresh Fish (Free)";
      const packagingStr = item.packagingType === "ice" 
        ? `Packed with Thermal Ice (+₹${packFee})` 
        : `Normal Eco Packaging (+₹${packFee})`;

      msg += `${index + 1}. *${item.product.name}*\n`;
      msg += `   • Quantity: ${item.quantityKg} Kg\n`;
      msg += `   • Catch Rate: ${formatINR(pricePerKg)} / Kg\n`;
      msg += `   • Processing: ${processingStr}\n`;
      msg += `   • Packaging: ${packagingStr}\n\n`;
    });

    msg += `------------------------\n`;
    msg += `*Bill Summary:*\n`;
    msg += `• *Fish Amount:* ${formatINR(itemsTotal)}\n`;
    msg += `• *Processing Price:* ${totalProcFee === 0 ? "Free (₹0)" : formatINR(totalProcFee)}\n`;
    msg += `• *Packing Price:* ${formatINR(totalPackFee)}\n`;
    msg += `• *Delivery Price:* ${deliveryFee === 0 ? "Free" : formatINR(deliveryFee)}\n`;
    msg += `• *TOTAL AMOUNT:* *${formatINR(orderGrandTotal)}*\n\n`;
    msg += `*Payment Method:* ${paymentMethod}\n\n`;

    if (specialInstructions.trim()) {
      msg += `*Special Instructions:*\n${specialInstructions}\n\n`;
    }

    msg += `Thank You for choosing Bella Ciao Seafoods!`;
    return msg;
  };

  const buildWhatsAppUrl = (phone: string, message: string) => {
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  const openWhatsAppOrder = () => {
    placeOrder(true);
  };

  // ----- Place Order -----
  const placeOrder = async (openWhatsApp = false) => {
    if (!currentUser) {
      setPendingCheckoutAfterAuth(true);
      setAuthError("Please log in or create an account to place an order.");
      setShowAuthModal(true);
      return;
    }
    if (!isCheckoutValid) return;
    setOrderPlacing(true);

    const orderId = generateOrderId();
    const currentCart = [...cart]; // Save cart before clearing
    const order = {
      id: orderId,
      customerName,
      customerPhone,
      items: cart.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        quantityKg: item.quantityKg,
        pricePerKg: item.product.pricePerKg,
        processingType: item.processingType,
        packagingType: item.packagingType,
      })),
      itemsTotal: itemsTotal / USD_TO_INR, // Convert back to USD for admin
      deliveryDistanceKm: selectedArea.distanceKm,
      deliveryFee: deliveryFee / USD_TO_INR,
      grandTotal: grandTotal / USD_TO_INR,
      status: "pending_verification",
      deliveryAddress,
      paymentMethod,
      specialInstructions,
      fulfillmentTier,
      scheduledDeliveryTime: new Date().toISOString(),
      userId: currentUser?.id,
      userOrderNumber: currentUser ? nextUserOrderNumber : undefined,
      rewardApplied: isQualifyingRewardOrder,
      rewardTitle: isQualifyingRewardOrder ? rewardConfig.title : undefined,
      rewardDetails: isQualifyingRewardOrder ? rewardConfig.description : undefined,
      rewardDiscountInr: isQualifyingRewardOrder ? rewardDiscountInr : 0,
      verificationLogs: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    let serverOrder: {
      userOrderNumber?: number;
      rewardApplied?: boolean;
      rewardTitle?: string;
      rewardDetails?: string;
      rewardDiscountInr?: number;
      grandTotal?: number;
    } | null = null;

    try {
      let resOrder = await fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      }).catch(() => null);

      if (!resOrder || !resOrder.ok) {
        resOrder = await fetch(`/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(order),
        }).catch(() => null);
      }
      if (resOrder && resOrder.ok) {
        serverOrder = await resOrder.json().catch(() => null);
      }
    } catch {
      // Order saved in local persistent storage or queued
    }

    const finalOrderNumber = serverOrder?.userOrderNumber ?? (currentUser ? nextUserOrderNumber : undefined);
    const finalRewardApplied = serverOrder?.rewardApplied ?? isQualifyingRewardOrder;
    const finalRewardTitle = serverOrder?.rewardTitle ?? (finalRewardApplied ? rewardConfig.title : undefined);
    const finalRewardDetails = serverOrder?.rewardDetails ?? (finalRewardApplied ? rewardConfig.description : undefined);
    const finalRewardDiscountInr = serverOrder?.rewardDiscountInr ?? (finalRewardApplied ? rewardDiscountInr : 0);
    const finalTotalInr = serverOrder?.grandTotal !== undefined ? toINR(serverOrder.grandTotal) : grandTotal;

    if (currentUser && finalOrderNumber) {
      const updatedUser: UserAccount = {
        ...currentUser,
        orderCount: finalOrderNumber,
        name: currentUser.name || customerName.trim(),
        address: currentUser.address || deliveryAddress.trim(),
      };
      setCurrentUser(updatedUser);
      try {
        localStorage.setItem("bella_ciao_user", JSON.stringify({ user: updatedUser, token: userAuthToken }));
      } catch {
        // Ignore storage errors
      }
    }

    // Generate WhatsApp notification URL to send order details to Admin WhatsApp number
    const whatsappMessage = generateWhatsAppMessage(orderId, finalTotalInr, currentCart);
    const whatsappUrl = buildWhatsAppUrl(ADMIN_WHATSAPP, whatsappMessage);

    // Save placed order into My Orders history so the user can view, edit, remove, or reorder
    const placedRecord: PlacedOrderRecord = {
      id: orderId,
      customerName,
      customerPhone,
      deliveryAreaName: selectedArea.name,
      deliveryDistanceKm: selectedArea.distanceKm,
      deliveryAddress,
      paymentMethod,
      specialInstructions,
      items: currentCart.map((it) => ({ ...it })),
      itemsTotal,
      cuttingFee,
      packagingFee,
      deliveryFee,
      grandTotal: finalTotalInr,
      status: "Pending Verification",
      createdAt: new Date().toISOString(),
      whatsappUrl,
    };
    persistOrderHistory([placedRecord, ...orderHistory]);

    // Automatically send order details to Admin WhatsApp number when booking/placing order
    window.open(whatsappUrl, "_blank");

    setOrderPlacing(false);
    setCartOpen(false);
    setOrderSuccess({
      orderId,
      total: finalTotalInr,
      whatsappUrl,
      userOrderNumber: finalOrderNumber,
      rewardApplied: finalRewardApplied,
      rewardTitle: finalRewardTitle,
      rewardDetails: finalRewardDetails,
      rewardDiscountInr: finalRewardDiscountInr,
    });
    setCart([]);
    setCheckoutMode(false);
    if (!currentUser) {
      setCustomerName("");
      setCustomerPhone("");
      setDeliveryAddress("");
    }
    setPaymentMethod("Cash on Delivery");
    setSpecialInstructions("");
  };

  // ----- User Auth (Phone + Password) Handlers -----
  const handleUserAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const chosenAreaText =
        authArea === "__custom__"
          ? authCustomArea.trim()
            ? `Others (${authCustomArea.trim()})`
            : "Others / Custom Area"
          : authArea.trim() || "Others / Custom Area";
      const payload = {
        mode: authMode,
        phone: authPhone.trim(),
        password: authPassword,
        name: authMode === "signup" ? authName.trim() : undefined,
        address: chosenAreaText,
      };
      let res = await fetch(`${API_BASE}/api/user-auth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => null);
      if (!res || res.status >= 500) {
        res = await fetch(`/api/user-auth`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => null);
      }
      if (!res) {
        setAuthError("Unable to reach server. Please try again.");
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.user) {
        setAuthError(data.error || "Authentication failed.");
        return;
      }
      const loggedUser: UserAccount = {
        ...data.user,
        address: data.user.address || chosenAreaText,
      };
      const resolvedArea = resolveUserDeliveryArea(loggedUser.address, deliveryAreas);
      setCurrentUser(loggedUser);
      setUserAuthToken(data.token || null);
      setCustomerPhone(loggedUser.phone);
      if (loggedUser.name && !customerName) setCustomerName(loggedUser.name);
      setSelectedArea(resolvedArea.area);
      setCustomAreaName(resolvedArea.customLocality);
      if (loggedUser.address && !loggedUser.address.toLowerCase().includes("others") && !deliveryAddress) {
        setDeliveryAddress(loggedUser.address);
      }
      try {
        localStorage.setItem("bella_ciao_user", JSON.stringify({ user: loggedUser, token: data.token }));
      } catch {
        // Ignore storage write error
      }
      setAuthPassword("");
      setIsEditingProfile(false);
      setShowAuthModal(false);
      if (pendingCheckoutAfterAuth) {
        setPendingCheckoutAfterAuth(false);
        setCartTab("cart");
        setCartOpen(true);
        setCheckoutMode(true);
      }
      showToast(
        authMode === "signup"
          ? `Account created! Welcome, ${loggedUser.name || loggedUser.phone}`
          : `Signed in as ${loggedUser.name || loggedUser.phone}`
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  useEffect(() => {
    if (!showAuthModal) {
      setAuthInputsReady(false);
      setIsEditingProfile(false);
      setEditProfileError(null);
      return;
    }
    if (!currentUser) {
      setAuthInputsReady(false);
      setAuthPhone((prev) => (/[a-zA-Z]/.test(prev) ? "" : prev));
    }
  }, [showAuthModal, currentUser]);

  const openEditProfile = () => {
    if (!currentUser) return;
    setEditProfileName(currentUser.name || "");
    setEditProfilePassword("");
    setEditProfileError(null);
    const resolved = resolveUserDeliveryArea(currentUser.address, deliveryAreas);
    if (resolved.customLocality) {
      setEditProfileArea("__custom__");
      setEditProfileCustomArea(resolved.customLocality);
    } else if (resolved.area.name.toLowerCase().includes("others")) {
      setEditProfileArea("");
      setEditProfileCustomArea("");
    } else {
      setEditProfileArea(resolved.area.name);
      setEditProfileCustomArea("");
    }
    setIsEditingProfile(true);
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setEditProfileError(null);
    if (editProfilePassword && editProfilePassword.length < 4) {
      setEditProfileError("New password must be at least 4 characters.");
      return;
    }

    setEditProfileSaving(true);
    try {
      const chosenAreaText =
        editProfileArea === "__custom__"
          ? editProfileCustomArea.trim()
            ? `Others (${editProfileCustomArea.trim()})`
            : "Others / Custom Area"
          : editProfileArea.trim() || "Others / Custom Area";

      const payload: Record<string, string> = {
        userId: currentUser.id,
        phone: currentUser.phone,
        name: editProfileName.trim(),
        address: chosenAreaText,
      };
      if (editProfilePassword) {
        payload.newPassword = editProfilePassword;
      }

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (userAuthToken) {
        headers.Authorization = `Bearer ${userAuthToken}`;
      }

      let res = await fetch(`${API_BASE}/api/user-auth`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      }).catch(() => null);

      if (!res || res.status === 405 || res.status >= 500) {
        res = await fetch(`/api/user-auth`, {
          method: "PUT",
          headers,
          body: JSON.stringify(payload),
        }).catch(() => null);
      }

      if (!res) {
        setEditProfileError("Unable to reach server. Please try again.");
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.user) {
        setEditProfileError(data?.error || "Failed to update profile.");
        return;
      }

      const updatedUser: UserAccount = {
        ...currentUser,
        ...data.user,
        name: data.user.name ?? editProfileName.trim(),
        address: data.user.address || chosenAreaText,
      };
      setCurrentUser(updatedUser);
      setCustomerName(updatedUser.name || "");

      const resolvedArea = resolveUserDeliveryArea(updatedUser.address, deliveryAreas);
      setSelectedArea(resolvedArea.area);
      setCustomAreaName(resolvedArea.customLocality);
      if (updatedUser.address && !updatedUser.address.toLowerCase().includes("others")) {
        setDeliveryAddress(updatedUser.address);
      }

      try {
        localStorage.setItem("bella_ciao_user", JSON.stringify({ user: updatedUser, token: userAuthToken }));
      } catch {
        // Ignore storage errors
      }

      setEditProfilePassword("");
      setIsEditingProfile(false);
      showToast("Profile updated successfully!");
    } finally {
      setEditProfileSaving(false);
    }
  };

  const handleUserLogout = async () => {
    setCurrentUser(null);
    setUserAuthToken(null);
    setCustomerPhone("");
    setSelectedArea(DEFAULT_OTHERS_AREA);
    setCustomAreaName("");
    setAuthArea("");
    setAuthCustomArea("");
    try {
      localStorage.removeItem("bella_ciao_user");
    } catch {
      // Ignore
    }
    fetch(`${API_BASE}/api/user-auth`, { method: "DELETE" }).catch(() => null);
    fetch(`/api/user-auth`, { method: "DELETE" }).catch(() => null);
    setShowAuthModal(false);
    showToast("Signed out successfully");
  };

  // ----- Smooth Scroll Handler -----
  const scrollToSection = (e: React.MouseEvent<HTMLElement> | null, id: string) => {
    if (e) e.preventDefault();
    setMobileMenuOpen(false);
    setActiveNavMenu(null);
    setNavLocationOpen(false);
    setNavSearchFocused(false);

    const runScroll = () => {
      const target = document.getElementById(id);
      if (!target) return;

      const navbarEl = document.getElementById("navbar");
      const navHeight = navbarEl ? navbarEl.getBoundingClientRect().height : 72;
      const targetPosition = target.getBoundingClientRect().top + window.scrollY - navHeight - 10;
      window.scrollTo({
        top: Math.max(0, targetPosition),
        behavior: "smooth",
      });

      // If target is inside a horizontal scrollable row, center it horizontally without cancelling window.scrollTo
      if (target.classList.contains("licious-item-card")) {
        const parent = target.parentElement;
        if (parent && parent.classList.contains("licious-row-track")) {
          const targetLeft =
            target.offsetLeft - parent.clientWidth / 2 + target.clientWidth / 2;
          parent.scrollTo({
            left: Math.max(0, targetLeft),
            behavior: "smooth",
          });
        }
        setHighlightedTargetId(id);
        setTimeout(() => {
          setHighlightedTargetId((prev) => (prev === id ? null : prev));
        }, 1800);
      }
    };

    // Wait one tick in case a category just expanded before measuring coordinates
    setTimeout(runScroll, 20);
  };

  // ----- Navbar Mega-Dropdown Handler (for Category) -----
  const handleCategoryNavClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setNavLocationOpen(false);
    setNavSearchFocused(false);
    if (activeNavMenu === "category") {
      setActiveNavMenu(null);
    } else {
      setActiveNavMenu("category");
      setActiveMegaCategory(megaMenuCategories[0]?.id || SEAFOOD_CATEGORIES[0].id);
    }
  };

  const scrollCategoryRow = (categoryId: string, direction: "left" | "right") => {
    const rowEl = categoryRowRefs.current[categoryId];
    if (!rowEl) return;
    const scrollAmount = 340;
    rowEl.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  const toggleCategoryExpand = (categoryId: string, expand: boolean) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [categoryId]: expand,
    }));
  };

  const activeCategories = SEAFOOD_CATEGORIES.filter((cat) =>
    products.some((p) => productMatchesCategory(p, cat.id))
  );
  const megaMenuCategories = activeCategories.length > 0 ? activeCategories : SEAFOOD_CATEGORIES;

  const selectedMegaCategoryObj =
    megaMenuCategories.find((cat) => cat.id === activeMegaCategory) || megaMenuCategories[0];

  const selectedMegaCategoryProducts = products.filter((p) =>
    productMatchesCategory(p, selectedMegaCategoryObj.id)
  );

  const navCityDisplay =
    selectedArea.name === "Others / Custom Area"
      ? "Others"
      : selectedArea.name.toLowerCase().startsWith("others (") && selectedArea.name.endsWith(")")
      ? selectedArea.name.slice(8, -1).trim() || "Others"
      : selectedArea.name === "Visakhapatnam Fishing Harbour (Base)"
      ? "Visakhapatnam"
      : selectedArea.name.replace(/\s*\(.*?\)\s*/g, "").trim() || "Others";

  const rawUserPhone = (currentUser?.phone || customerPhone || "").trim();
  const userPhoneDigits = rawUserPhone.replace(/\D/g, "");
  const displayUserPhone =
    userPhoneDigits.length === 10
      ? `+91 ${userPhoneDigits.slice(0, 5)} ${userPhoneDigits.slice(5)}`
      : userPhoneDigits.length === 12 && userPhoneDigits.startsWith("91")
      ? `+91 ${userPhoneDigits.slice(2, 7)} ${userPhoneDigits.slice(7)}`
      : rawUserPhone || "Sign in for phone";

  const trimmedSearch = navSearchQuery.trim().toLowerCase();

  const navSearchResults = trimmedSearch
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(trimmedSearch) ||
          p.description.toLowerCase().includes(trimmedSearch) ||
          (p.matter || "").toLowerCase().includes(trimmedSearch) ||
          (p.tag || "").toLowerCase().includes(trimmedSearch)
      )
    : [];

  const navCategorySearchResults = trimmedSearch
    ? activeCategories.filter((c) => c.label.toLowerCase().includes(trimmedSearch))
    : [];

  const scrollToAdminProduct = (p: Product) => {
    if (document.getElementById(`cat-prod-${p.id}`)) {
      scrollToSection(null, `cat-prod-${p.id}`);
    } else if (document.getElementById(`product-${p.id}`)) {
      scrollToSection(null, `product-${p.id}`);
    } else {
      scrollToSection(null, `category-${normalizeAdminCategory(p.category)}`);
    }
  };

  const handleSearchSubmit = () => {
    if (!trimmedSearch) {
      navSearchInputRef.current?.focus();
      return;
    }
    if (navSearchResults.length > 0) {
      setNavSearchFocused(false);
      scrollToAdminProduct(navSearchResults[0]);
      return;
    }
    if (navCategorySearchResults.length > 0) {
      const cat = navCategorySearchResults[0];
      setNavSearchFocused(false);
      toggleCategoryExpand(cat.id, true);
      scrollToSection(null, cat.targetSection);
    }
  };

  // ----- Ripple Effect -----
  const createRipple = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget;
    const rect = button.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple-effect";
    ripple.style.left = `${e.clientX - rect.left}px`;
    ripple.style.top = `${e.clientY - rect.top}px`;
    button.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  };

  return (
    <>
      {/* ===== INTRO OVERLAY ===== */}
      {showIntro && (
        <div className={`intro-overlay ${introExiting ? "exiting" : ""}`}>
          <div className="intro-ocean-bg">
            <video
              autoPlay
              loop
              muted
              playsInline
              className="intro-video-element"
            >
              <source src="https://assets.mixkit.co/videos/preview/mixkit-ocean-waves-loop-41539-large.mp4" type="video/mp4" />
            </video>
            
            {/* Cinematic Ambient Lighting & Vignette */}
            <div className="intro-ambient-glow" />
            <div className="intro-ocean-overlay-gradient" />

            {/* Subtle Floating Micro Gold/Cyan Dust Particles */}
            <div className="marine-particles">
              <span className="particle p1" />
              <span className="particle p2" />
              <span className="particle p3" />
              <span className="particle p4" />
              <span className="particle p5" />
              <span className="particle p6" />
            </div>
          </div>

          <div className="intro-animation-container">
            {/* Professional Glassmorphic Brand Card */}
            <div className={`intro-brand-card ${introPhase === "reveal" ? "revealed" : introPhase === "enter" ? "entering" : ""}`}>
              <div className="intro-brand-header">
                <span className="intro-luxury-badge">PREMIUM SEAFOOD DIRECT</span>
              </div>
              <div className="intro-logo-glow">
                <Image
                  src="/images/bella_ciao_round.png"
                  alt="Bella Ciao SeaFooods Logo"
                  width={96}
                  height={96}
                  className="intro-logo-img"
                  priority
                />
              </div>
              <h1 className="intro-brand-title">
                <span className="part1">BELLA CIAO</span>{" "}
                <span className="part2">SEAFOOODS</span>
              </h1>
              <p className="intro-tagline">
                DIRECT FROM HARBOUR • FRESH OCEAN CATCH DAILY
              </p>
              <div className="intro-enter-badge">
                <span className="intro-status-text">INITIALIZING FRESH CATCH PORTAL</span>
                <div className="intro-progress-bar">
                  <div className="intro-progress-fill" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== NAVIGATION ===== */}
      <div className="nav-wrapper" ref={navContainerRef}>
        <nav className={`navbar ${isScrolled ? "scrolled" : ""}`} id="navbar">
          <div className="nav-inner">
            {/* Left: Logo + Location & Contact */}
            <div className="nav-left-cluster">
              <a href="#hero" onClick={(e) => scrollToSection(e, "hero")} className="nav-logo">
                <span className="nav-logo-icon">
                  <Image
                    src="/images/bella_ciao_round.png"
                    alt="Bella Ciao SeaFooods Logo"
                    width={40}
                    height={40}
                    className="nav-logo-img"
                    priority
                  />
                </span>
                <span className="nav-logo-text">
                  BELLA CIAO <span>SEAFOOODS</span>
                </span>
              </a>

              <div className="nav-location-wrapper">
                <button
                  type="button"
                  className="nav-location-btn"
                  onClick={() => {
                    setNavLocationOpen((prev) => !prev);
                    setActiveNavMenu(null);
                    setNavSearchFocused(false);
                  }}
                  aria-expanded={navLocationOpen}
                  aria-label="Select delivery location and view contact number"
                >
                  <span className="nav-location-pin" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                  </span>
                  <span className="nav-location-text">
                    <span className="nav-location-city">
                      {navCityDisplay}
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </span>
                    <span className="nav-location-phone">{displayUserPhone}</span>
                  </span>
                </button>

                {navLocationOpen && (
                  <div className="nav-location-popover" role="listbox" aria-label="Delivery areas">
                    <div className="nav-location-popover-header">
                      <span>Delivering Across Vizag</span>
                      <a href="tel:+919032628352" className="nav-location-call-link">
                        Call +91 90326 28352
                      </a>
                    </div>
                    <div className="nav-location-popover-list">
                      {deliveryAreas.slice(0, 12).map((area) => (
                        <button
                          key={area.name}
                          type="button"
                          className={`nav-location-option ${selectedArea.name === area.name ? "active" : ""}`}
                          onClick={() => {
                            setSelectedArea(area);
                            setNavLocationOpen(false);
                            showToast(`Delivery area set to ${area.name}`);
                          }}
                        >
                          <span>{area.name}</span>
                          <span className="nav-location-fee">
                            {area.fee === 0 ? "Base" : formatINR(area.fee)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Center-Left: Rounded Search Bar */}
            <div className="nav-search-container">
              <form
                className={`nav-search-bar ${navSearchFocused ? "focused" : ""}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSearchSubmit();
                }}
              >
                <button
                  type="submit"
                  className="nav-search-icon"
                  aria-label="Search seafood"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </button>
                <input
                  ref={navSearchInputRef}
                  type="text"
                  className="nav-search-input"
                  placeholder="Search for fresh fish, prawns, crabs..."
                  value={navSearchQuery}
                  onChange={(e) => {
                    setNavSearchQuery(e.target.value);
                    setNavSearchFocused(true);
                  }}
                  onFocus={() => {
                    setNavSearchFocused(true);
                    setActiveNavMenu(null);
                    setNavLocationOpen(false);
                  }}
                  aria-label="Search for seafood"
                />
                {navSearchQuery && (
                  <button
                    type="button"
                    className="nav-search-clear"
                    onClick={() => {
                      setNavSearchQuery("");
                      navSearchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                  >
                    ✕
                  </button>
                )}
              </form>

              {navSearchFocused && trimmedSearch.length > 0 && (
                <div className="nav-search-dropdown">
                  {navSearchResults.length === 0 &&
                  navCategorySearchResults.length === 0 ? (
                    <div className="nav-search-empty">
                      No seafood found matching &quot;{navSearchQuery.trim()}&quot;
                    </div>
                  ) : (
                    <>
                      {navSearchResults.map((p) => {
                        const catMeta = SEAFOOD_CATEGORIES.find(
                          (c) => c.id === normalizeAdminCategory(p.category)
                        );
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className="nav-search-item"
                            onClick={() => {
                              setNavSearchFocused(false);
                              scrollToAdminProduct(p);
                            }}
                          >
                            <Image
                              src={p.image || PRODUCT_IMAGES[p.id] || catMeta?.image || "/images/cod.png"}
                              alt={p.name}
                              width={34}
                              height={34}
                              className="nav-search-thumb"
                              unoptimized
                            />
                            <div className="nav-search-item-info">
                              <span className="nav-search-item-title">{p.name}</span>
                              <span className="nav-search-item-sub">
                                {catMeta?.label || "Fresh Catch"} • {formatINR(toINR(p.pricePerKg))} / kg
                              </span>
                            </div>
                          </button>
                        );
                      })}
                      {navCategorySearchResults.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          className="nav-search-item"
                          onClick={() => {
                            setNavSearchFocused(false);
                            toggleCategoryExpand(
                              cat.id === "fresh-catch" ? "todays-special" : cat.id,
                              true
                            );
                            scrollToSection(null, cat.targetSection);
                          }}
                        >
                          <Image
                            src={cat.image}
                            alt={cat.label}
                            width={34}
                            height={34}
                            className="nav-search-thumb"
                          />
                          <div className="nav-search-item-info">
                            <span className="nav-search-item-title">{cat.label}</span>
                            <span className="nav-search-item-sub">Category • View all items</span>
                          </div>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right: Navigation Links & Login / Cart Actions */}
            <div className="nav-right-cluster">
              <ul className={`nav-links ${mobileMenuOpen ? "mobile-open" : ""}`}>
                <li>
                  <a
                    href="#hero"
                    onClick={(e) => scrollToSection(e, "hero")}
                  >
                    <svg className="nav-item-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    <span>Home</span>
                  </a>
                </li>
                <li>
                  <a
                    href="#todays-special"
                    onClick={(e) => scrollToSection(e, "todays-special")}
                  >
                    <svg className="nav-item-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                    <span>Fresh Catch</span>
                  </a>
                </li>
                <li>
                  <a
                    href="#category-showcase"
                    className={activeNavMenu === "category" ? "active" : ""}
                    aria-expanded={activeNavMenu === "category"}
                    onClick={handleCategoryNavClick}
                  >
                    <svg className="nav-item-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    <span>Category</span>
                    <svg className="nav-chevron-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </a>
                </li>
                <li>
                  <a
                    href="#delivery"
                    onClick={(e) => scrollToSection(e, "delivery")}
                  >
                    <svg className="nav-item-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>Delivery</span>
                  </a>
                </li>
              </ul>

              <div className="nav-actions">
                <button
                  type="button"
                  className="nav-login-btn"
                  onClick={() => {
                    setAuthError(null);
                    setShowAuthModal(true);
                  }}
                  aria-label={currentUser ? "Account" : "Login"}
                >
                  <svg className="nav-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>
                    {currentUser
                      ? currentUser.name
                        ? currentUser.name.split(" ")[0]
                        : currentUser.phone.slice(-4)
                      : "Login"}
                  </span>
                </button>

                <button
                  className="nav-cart-btn"
                  onClick={() => {
                    setActiveNavMenu(null);
                    setCartOpen(true);
                  }}
                  id="cart-toggle-btn"
                  aria-label="Open shopping cart"
                >
                  <svg className="nav-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                  <span>Cart</span>
                  {cart.length > 0 && (
                    <span className={`nav-cart-badge ${cartBadgeAnimate ? "animate" : ""}`}>
                      {cart.length}
                    </span>
                  )}
                </button>

                <button
                  className="nav-mobile-toggle"
                  onClick={() => {
                    setActiveNavMenu(null);
                    setNavLocationOpen(false);
                    setNavSearchFocused(false);
                    setMobileMenuOpen(!mobileMenuOpen);
                  }}
                  aria-label="Toggle menu"
                >
                  <span />
                  <span />
                  <span />
                </button>
              </div>
            </div>
          </div>
        </nav>

        {/* ===== TWO-COLUMN MEGA-DROPDOWN MENU ===== */}
        {activeNavMenu && (
          <div className="mega-dropdown-panel" role="region" aria-label="Seafood categories menu">
            {/* Left Column (White Background) */}
            <div className="mega-dropdown-left">
              {megaMenuCategories.map((category) => {
                const isActive = category.id === selectedMegaCategoryObj.id;
                const firstCatProd = products.find((p) =>
                  productMatchesCategory(p, category.id)
                );
                return (
                  <button
                    key={category.id}
                    type="button"
                    className={`mega-category-item ${isActive ? "active" : ""}`}
                    onPointerDown={(e) => {
                      lastMegaPointerTypeRef.current = e.pointerType || "touch";
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") {
                        setActiveMegaCategory(category.id);
                      }
                    }}
                    onClick={() => {
                      const isTouchOrMobile =
                        lastMegaPointerTypeRef.current !== "mouse" ||
                        (typeof window !== "undefined" &&
                          (window.innerWidth <= 768 || window.matchMedia("(hover: none)").matches));
                      if (isTouchOrMobile && activeMegaCategory !== category.id) {
                        setActiveMegaCategory(category.id);
                        return;
                      }
                      setActiveMegaCategory(category.id);
                      scrollToSection(null, category.targetSection);
                    }}
                  >
                    <span className="mega-category-thumb-wrap">
                      <Image
                        src={firstCatProd?.image || category.image}
                        alt={category.label}
                        width={34}
                        height={34}
                        className="mega-category-thumb"
                        unoptimized
                      />
                    </span>
                    <span className="mega-category-label">{category.label}</span>
                    <span className="mega-category-arrow" aria-hidden="true">›</span>
                  </button>
                );
              })}
            </div>

            {/* Right Column (#F8F8F8 Light Gray Background) */}
            <div className="mega-dropdown-right">
              <div className="mega-right-header">
                <h4>{selectedMegaCategoryObj.label}</h4>
                <button
                  type="button"
                  className="mega-close-mobile"
                  onClick={() => setActiveNavMenu(null)}
                  aria-label="Close categories menu"
                >
                  ✕
                </button>
              </div>

              <div className="mega-subitems-list">
                {selectedMegaCategoryProducts.length > 0 ? (
                  selectedMegaCategoryProducts.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      className="mega-subitem-btn"
                      onClick={() => scrollToAdminProduct(prod)}
                    >
                      <span className="mega-subitem-name">{prod.name}</span>
                    </button>
                  ))
                ) : (
                  <div style={{ fontSize: "0.84rem", color: "#64748b", padding: "8px 4px" }}>
                    No items listed in this category yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===== HERO SECTION ===== */}
      <section className="hero" id="hero">
        <div className="hero-bg">
          <Image
            src="/images/hero.avif"
            alt="Visakhapatnam Fishing Harbour at golden hour"
            fill
            style={{ objectFit: "cover" }}
            priority
            sizes="100vw"
          />
        </div>
        <div className="hero-overlay" />
        <div className="hero-content">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            Fresh catch available now • Fishing Harbour
          </div>
          <h1>
            Fresh From <span className="highlight">Vizag Waters</span> to Your Doorstep
          </h1>
          <p className="hero-subtitle">
            Directly from Fishing Harbour&apos;s fishermans. From the boats of the Bay of Bengal to
            your kitchen — same-day delivery across Vizag with ice-packed freshness guaranteed.
          </p>
          <div className="hero-cta-group">
            <a href="#todays-special" onClick={(e) => scrollToSection(e, "todays-special")} className="btn-primary">
              <span>Explore Fresh Catch</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </a>
            <a href="#delivery" onClick={(e) => scrollToSection(e, "delivery")} className="btn-secondary">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>How Delivery Works</span>
            </a>
            <button
              type="button"
              onClick={() => setShowRewardModal(true)}
              className="btn-secondary hero-reward-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="6" />
                <path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11" />
              </svg>
              <span>
                {currentUser
                  ? isQualifyingRewardOrder
                    ? "Reward Ready Next Order"
                    : `${ordersUntilNextReward} Orders to Reward`
                  : "Order Rewards"}
              </span>
            </button>
          </div>
        </div>
        <div className="wave-divider">
          <svg viewBox="0 0 1440 80" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
            <path
              d="M0,40 C180,80 360,0 540,40 C720,80 900,0 1080,40 C1260,80 1440,0 1620,40 C1800,80 1980,0 2160,40 C2340,80 2520,0 2700,40 L2880,40 L2880,80 L0,80 Z"
            />
          </svg>
        </div>
      </section>

      {/* ===== FRESH CATCH (HORIZONTAL SCROLLABLE: TUNA & ALL ITEMS) ===== */}
      {catchOfTheDayProducts.length > 0 && (
        <section className="licious-catch-section" id="todays-special" aria-label="Fresh Catch">
          <div className="licious-categories-container">
            <div className="licious-category-block">
              <div className="licious-category-header">
                <div className="licious-category-title-group">
                  <div className="licious-catch-kicker">⚡ Today&apos;s Harbour Catch</div>
                  <h2 className="licious-category-title">Fresh Catch</h2>
                  <p className="licious-category-subtitle">
                    Fresh Yellowfin Tuna &amp; daily boat-fresh seafood direct from Visakhapatnam Fishing Harbour
                  </p>
                </div>

                <div className="licious-category-actions">
                  {!expandedCategories["todays-special"] && (
                    <div className="licious-scroll-arrows">
                      <button
                        type="button"
                        className="licious-arrow-btn"
                        onClick={() => scrollCategoryRow("todays-special", "left")}
                        aria-label="Scroll Fresh Catch left"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="licious-arrow-btn"
                        onClick={() => scrollCategoryRow("todays-special", "right")}
                        aria-label="Scroll Fresh Catch right"
                      >
                        ›
                      </button>
                    </div>
                  )}

                  {expandedCategories["todays-special"] ? (
                    <button
                      type="button"
                      className="licious-close-btn"
                      onClick={() => toggleCategoryExpand("todays-special", false)}
                    >
                      ✕ Close
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="licious-view-btn"
                      onClick={() => toggleCategoryExpand("todays-special", true)}
                    >
                      View
                    </button>
                  )}
                </div>
              </div>

              <div
                ref={(el) => {
                  categoryRowRefs.current["todays-special"] = el;
                }}
                className={expandedCategories["todays-special"] ? "licious-expanded-grid" : "licious-row-track"}
              >
                {catchOfTheDayProducts.map((product) => (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={0}
                    className={`licious-item-card licious-catch-card clickable ${
                      highlightedTargetId === `product-${product.id}` ? "highlighted" : ""
                    }`}
                    id={`product-${product.id}`}
                    onClick={() => openItemDetailsModal(product, "Fresh Catch")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openItemDetailsModal(product, "Fresh Catch");
                      }
                    }}
                  >
                    <div className="licious-item-image-wrap">
                      <Image
                        src={product.image || PRODUCT_IMAGES[product.id] || "/images/cod.png"}
                        alt={product.name}
                        fill
                        style={{ objectFit: "cover", objectPosition: "center" }}
                        sizes="(max-width: 768px) 228px, 280px"
                        className="licious-item-image"
                        unoptimized
                      />
                    </div>

                    <div className="licious-item-body">
                      <h3 className="licious-item-name">{product.name}</h3>
                      <p className="licious-catch-desc">{product.description}</p>

                      <div className="licious-item-footer">
                        <div className="licious-item-price">
                          {formatINR(toINR(product.pricePerKg))} <span>/ kg</span>
                        </div>
                        <button
                          type="button"
                          className="licious-show-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            openItemDetailsModal(product, "Fresh Catch");
                          }}
                        >
                          Show
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== LICIOUS-STYLE CATEGORY ROWS (SYNCED LIVE FROM ADMIN INVENTORY) ===== */}
      <section className="licious-categories-section" id="category-showcase" aria-label="Shop seafood by category">
        <div className="licious-categories-container">
          {SEAFOOD_CATEGORIES.filter((cat) => cat.id !== "fresh-catch").map((category) => {
            const categoryProducts = products.filter(
              (p) => normalizeAdminCategory(p.category) === category.id
            );
            if (categoryProducts.length === 0) return null;

            const isExpanded = Boolean(expandedCategories[category.id]);
            return (
              <div
                key={category.id}
                className="licious-category-block"
                id={`category-${category.id}`}
              >
                <div className="licious-category-header">
                  <div className="licious-category-title-group">
                    <h2 className="licious-category-title">{category.label}</h2>
                    <p className="licious-category-subtitle">{category.subtitle}</p>
                  </div>

                  <div className="licious-category-actions">
                    {!isExpanded && (
                      <div className="licious-scroll-arrows">
                        <button
                          type="button"
                          className="licious-arrow-btn"
                          onClick={() => scrollCategoryRow(category.id, "left")}
                          aria-label={`Scroll ${category.label} left`}
                        >
                          ‹
                        </button>
                        <button
                          type="button"
                          className="licious-arrow-btn"
                          onClick={() => scrollCategoryRow(category.id, "right")}
                          aria-label={`Scroll ${category.label} right`}
                        >
                          ›
                        </button>
                      </div>
                    )}

                    {isExpanded ? (
                      <button
                        type="button"
                        className="licious-close-btn"
                        onClick={() => toggleCategoryExpand(category.id, false)}
                      >
                        ✕ Close
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="licious-view-btn"
                        onClick={() => toggleCategoryExpand(category.id, true)}
                      >
                        View
                      </button>
                    )}
                  </div>
                </div>

                <div
                  ref={(el) => {
                    categoryRowRefs.current[category.id] = el;
                  }}
                  className={isExpanded ? "licious-expanded-grid" : "licious-row-track"}
                >
                  {categoryProducts.map((product) => {
                    const domId = `cat-prod-${product.id}`;
                    const displayImage =
                      product.image || PRODUCT_IMAGES[product.id] || category.image;
                    const displayPrice = `${formatINR(toINR(product.pricePerKg))} / kg`;

                    return (
                      <div
                        key={product.id}
                        id={domId}
                        role="button"
                        tabIndex={0}
                        className={`licious-item-card clickable ${
                          highlightedTargetId === domId ? "highlighted" : ""
                        }`}
                        onClick={() => openItemDetailsModal(product, category.label)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openItemDetailsModal(product, category.label);
                          }
                        }}
                      >
                        <div className="licious-item-image-wrap">
                          <Image
                            src={displayImage}
                            alt={product.name}
                            fill
                            style={{ objectFit: "cover", objectPosition: "center" }}
                            sizes="(max-width: 768px) 228px, 256px"
                            className="licious-item-image"
                            unoptimized
                          />
                        </div>

                        <div className="licious-item-body">
                          <h3 className="licious-item-name">{product.name}</h3>
                          <p className="licious-catch-desc">{product.description}</p>

                          <div className="licious-item-footer">
                            <span className="licious-item-price">{displayPrice}</span>
                            <button
                              type="button"
                              className="licious-show-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                openItemDetailsModal(product, category.label);
                              }}
                            >
                              Show
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===== DELIVERY INFO ===== */}
      <section className="section delivery-section" id="delivery">
        <div className="section-header animate-on-scroll">
          <h2>
            How <span className="accent">Delivery</span> Works
          </h2>
          <p>From the harbour to your table — here&apos;s our delivery schedule based on your order time.</p>
          <div className="section-line" />
        </div>

        <div className="delivery-grid">
          <div className="delivery-card animate-on-scroll">
            <span className="delivery-card-icon">🐟</span>
            <h3>Fresh Tuna Orders</h3>
            <div className="delivery-time">Today, 6:00 – 7:00 PM</div>
            <p>
              Sourced directly from the boats, which offload fresh catch between 3:00 PM and 5:00 PM. Delivered the same evening.
            </p>
            <span className="booking-window">Book: Morning – Afternoon</span>
          </div>
          <div className="delivery-card animate-on-scroll">
            <span className="delivery-card-icon">📦</span>
            <h3>Same Day Delivery</h3>
            <div className="delivery-time">Same Day</div>
            <p>
              All other fish orders placed between morning and evening are fulfilled same-day by directly
              coordinating with you.
            </p>
            <span className="booking-window">Book: Morning – Evening</span>
          </div>
          <div className="delivery-card animate-on-scroll">
            <span className="delivery-card-icon">🌙</span>
            <h3>Late Bookings</h3>
            <div className="delivery-time">Next Day by 10:00 AM</div>
            <p>
              Orders placed after 6:00 PM are processed overnight for early morning dispatch. Fresh and ready by 10 AM.
            </p>
            <span className="booking-window">Book: After 6:00 PM</span>
          </div>
        </div>
      </section>

      {/* ===== CART OVERLAY & PANEL ===== */}
      <div
        className={`cart-overlay ${cartOpen ? "open" : ""}`}
        onClick={() => setCartOpen(false)}
        id="cart-overlay"
      />
      <aside className={`cart-panel ${cartOpen ? "open" : ""}`} id="cart-panel">
        <div className="cart-header">
          <h2>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            Cart &amp; Orders
          </h2>
          <button className="cart-close-btn" onClick={() => setCartOpen(false)} aria-label="Close cart">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* E-commerce Segmented Tabs: Cart Items vs Ordered Items */}
        <div className="cart-tabs" role="tablist" aria-label="Cart and orders">
          <button
            type="button"
            role="tab"
            aria-selected={cartTab === "cart"}
            className={`cart-tab-btn ${cartTab === "cart" ? "active" : ""}`}
            onClick={() => setCartTab("cart")}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            For Ordering ({cart.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={cartTab === "orders"}
            className={`cart-tab-btn ${cartTab === "orders" ? "active" : ""}`}
            onClick={() => setCartTab("orders")}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
            My Orders ({orderHistory.length})
          </button>
        </div>

        <div className="cart-scroll-region">
        <div className="cart-body">
          {cartTab === "cart" ? (
            cart.length === 0 ? (
              <div className="cart-empty">
                <span className="cart-empty-icon" aria-hidden="true">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                </span>
                <p>Your cart is empty</p>
                <span>Add fresh catch or category items to start ordering!</span>
                <div className="cart-empty-actions">
                  <button
                    type="button"
                    className="cart-empty-cta"
                    onClick={() => {
                      setCartOpen(false);
                      scrollToSection(null, "todays-special");
                    }}
                  >
                    Browse Fresh Catch
                  </button>
                  {orderHistory.length > 0 && (
                    <button
                      type="button"
                      className="cart-empty-secondary"
                      onClick={() => setCartTab("orders")}
                    >
                      View My Orders ({orderHistory.length})
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="cart-subbar">
                  <span className="cart-subbar-count">
                    {cart.length} {cart.length === 1 ? "item" : "items"} ready to order
                  </span>
                  <button type="button" className="cart-clear-btn" onClick={clearCart}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                    Clear Cart
                  </button>
                </div>

                {cart.map((item) => (
                  <div key={item.product.id} className="cart-item" id={`cart-item-${item.product.id}`}>
                    <div className="cart-item-top">
                      <div className="cart-item-thumb-wrap">
                        <Image
                          src={item.product.image || PRODUCT_IMAGES[item.product.id] || "/images/cod.png"}
                          alt={item.product.name}
                          fill
                          style={{ objectFit: "cover", objectPosition: "center" }}
                          sizes="58px"
                          unoptimized
                        />
                      </div>
                      <div className="cart-item-title-col">
                        <div className="cart-item-header">
                          <span className="cart-item-name">{item.product.name}</span>
                          <button
                            type="button"
                            className="cart-item-remove"
                            onClick={() => removeFromCart(item.product.id)}
                            aria-label={`Remove ${item.product.name}`}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            Remove
                          </button>
                        </div>
                        <div className="cart-item-details">
                          <div className="cart-item-qty-row">
                            <div className="product-qty-controls cart-qty-controls">
                              <button
                                type="button"
                                className="qty-btn small"
                                onClick={() => updateCartItemQuantity(item.product.id, -0.5)}
                                aria-label="Decrease quantity"
                              >
                                −
                              </button>
                              <span className="qty-value">{item.quantityKg.toFixed(1)} kg</span>
                              <button
                                type="button"
                                className="qty-btn small"
                                onClick={() => updateCartItemQuantity(item.product.id, 0.5)}
                                aria-label="Increase quantity"
                              >
                                +
                              </button>
                            </div>
                            <span className="cart-item-unit-price">
                              × {formatINR(toINR(item.product.pricePerKg))}
                            </span>
                          </div>
                          <span className="cart-item-line-total">
                            {formatINR(toINR(item.product.pricePerKg) * item.quantityKg)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="cart-item-options">
                      <div className="toggle-group">
                        <span className="toggle-label">Edit Processing</span>
                        <div className="toggle-switch">
                          <button
                            type="button"
                            className={`toggle-option ${item.processingType === "whole" ? "active" : ""}`}
                            onClick={() => updateCartItemOption(item.product.id, "processingType", "whole")}
                          >
                            Whole
                          </button>
                          <button
                            type="button"
                            className={`toggle-option ${item.processingType === "cut" ? "active" : ""}`}
                            onClick={() => updateCartItemOption(item.product.id, "processingType", "cut")}
                          >
                            Cut
                          </button>
                        </div>
                      </div>
                      <div className="toggle-group">
                        <span className="toggle-label">Edit Packaging</span>
                        <div className="toggle-switch">
                          <button
                            type="button"
                            className={`toggle-option ${item.packagingType === "ice" ? "active" : ""}`}
                            onClick={() => updateCartItemOption(item.product.id, "packagingType", "ice")}
                          >
                            Ice Pack
                          </button>
                          <button
                            type="button"
                            className={`toggle-option ${item.packagingType === "normal" ? "active" : ""}`}
                            onClick={() => updateCartItemOption(item.product.id, "packagingType", "normal")}
                          >
                            Normal
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )
          ) : orderHistory.length === 0 ? (
            <div className="cart-empty">
              <span className="cart-empty-icon" aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                  <line x1="12" y1="22.08" x2="12" y2="12" />
                </svg>
              </span>
              <p>No orders placed yet</p>
              <span>Your placed orders will appear here so you can view, edit or cancel before acceptance, and reorder anytime.</span>
              <button
                type="button"
                className="cart-empty-cta"
                onClick={() => setCartTab("cart")}
              >
                Go to Cart
              </button>
            </div>
          ) : (
            <div className="orders-history-list">
              {orderHistory.map((ord) => {
                const canCancelOrEdit = isOrderCancellableByUser(ord.status);
                const statusClass =
                  ord.status === "Cancelled"
                    ? "cancelled"
                    : ord.status === "Accepted" || ord.status === "Confirmed"
                    ? "accepted"
                    : ord.status === "Out for Delivery"
                    ? "out-for-delivery"
                    : ord.status === "Delivered"
                    ? "delivered"
                    : "";
                const isEditing = canCancelOrEdit && editingOrderId === ord.id && editingOrderDraft;
                const displayOrder = isEditing ? editingOrderDraft : ord;
                const formattedDate = new Date(ord.createdAt).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <div key={ord.id} className="order-history-card">
                    <div className="order-history-top">
                      <div>
                        <span className="order-history-id">Order #{ord.id}</span>
                        <span className="order-history-date">{formattedDate}</span>
                      </div>
                      <span className={`order-history-status ${statusClass}`}>
                        {ord.status}
                      </span>
                    </div>

                    <div className="order-history-meta">
                      <span className="order-meta-item">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        {ord.customerName} • {ord.customerPhone}
                      </span>
                      <span className="order-meta-item">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        {ord.deliveryAreaName}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="order-edit-panel">
                        <div className="order-edit-items">
                          {displayOrder.items.map((it) => (
                            <div key={it.product.id} className="order-edit-item-row">
                              <div className="order-edit-item-top">
                                <strong>{it.product.name}</strong>
                                <button
                                  type="button"
                                  className="cart-item-remove"
                                  onClick={() => removeDraftItem(it.product.id)}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                  Remove
                                </button>
                              </div>
                              <div className="order-edit-item-controls">
                                <div className="product-qty-controls cart-qty-controls">
                                  <button
                                    type="button"
                                    className="qty-btn small"
                                    onClick={() => updateDraftItemQuantity(it.product.id, -0.5)}
                                    aria-label="Decrease ordered item quantity"
                                  >
                                    −
                                  </button>
                                  <span className="qty-value">{it.quantityKg.toFixed(1)} kg</span>
                                  <button
                                    type="button"
                                    className="qty-btn small"
                                    onClick={() => updateDraftItemQuantity(it.product.id, 0.5)}
                                    aria-label="Increase ordered item quantity"
                                  >
                                    +
                                  </button>
                                </div>
                                <span className="cart-item-line-total">
                                  {formatINR(toINR(it.product.pricePerKg) * it.quantityKg)}
                                </span>
                              </div>
                              <div className="cart-item-options">
                                <div className="toggle-group">
                                  <span className="toggle-label">Processing</span>
                                  <div className="toggle-switch">
                                    <button
                                      type="button"
                                      className={`toggle-option ${it.processingType === "whole" ? "active" : ""}`}
                                      onClick={() => updateDraftItemOption(it.product.id, "processingType", "whole")}
                                    >
                                      Whole
                                    </button>
                                    <button
                                      type="button"
                                      className={`toggle-option ${it.processingType === "cut" ? "active" : ""}`}
                                      onClick={() => updateDraftItemOption(it.product.id, "processingType", "cut")}
                                    >
                                      Cut
                                    </button>
                                  </div>
                                </div>
                                <div className="toggle-group">
                                  <span className="toggle-label">Packaging</span>
                                  <div className="toggle-switch">
                                    <button
                                      type="button"
                                      className={`toggle-option ${it.packagingType === "ice" ? "active" : ""}`}
                                      onClick={() => updateDraftItemOption(it.product.id, "packagingType", "ice")}
                                    >
                                      Ice
                                    </button>
                                    <button
                                      type="button"
                                      className={`toggle-option ${it.packagingType === "normal" ? "active" : ""}`}
                                      onClick={() => updateDraftItemOption(it.product.id, "packagingType", "normal")}
                                    >
                                      Normal
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="order-edit-address">
                          <label htmlFor={`edit-addr-${ord.id}`}>Edit Delivery Address</label>
                          <textarea
                            id={`edit-addr-${ord.id}`}
                            value={displayOrder.deliveryAddress}
                            onChange={(e) =>
                              setEditingOrderDraft((prev) =>
                                prev ? { ...prev, deliveryAddress: e.target.value } : prev
                              )
                            }
                          />
                        </div>

                        <div className="order-edit-total">
                          <span>Updated Total:</span>
                          <strong>{formatINR(displayOrder.grandTotal)}</strong>
                        </div>

                        <div className="order-history-actions">
                          <button type="button" className="order-action-btn primary" onClick={saveEditedOrder}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            Save Changes
                          </button>
                          <button
                            type="button"
                            className="order-action-btn"
                            onClick={() => {
                              setEditingOrderId(null);
                              setEditingOrderDraft(null);
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="order-history-items">
                          {ord.items.map((it) => (
                            <div key={it.product.id} className="order-history-item-row">
                              <span>
                                <strong>{it.product.name}</strong> ({it.quantityKg.toFixed(1)} kg •{" "}
                                {it.processingType === "cut" ? "Cut" : "Whole"} •{" "}
                                {it.packagingType === "ice" ? "Ice" : "Normal"})
                              </span>
                              <span>{formatINR(toINR(it.product.pricePerKg) * it.quantityKg)}</span>
                            </div>
                          ))}
                        </div>

                        <div className="order-history-address">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                            <polyline points="9 22 9 12 15 12 15 22" />
                          </svg>
                          <span>{ord.deliveryAddress}</span>
                        </div>

                        <div className="order-history-total-row">
                          <span>Grand Total (incl. delivery &amp; packing)</span>
                          <strong>{formatINR(ord.grandTotal)}</strong>
                        </div>

                        {!canCancelOrEdit && ord.status !== "Cancelled" && (
                          <div className="order-locked-notice">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            </svg>
                            <span>
                              {ord.status === "Delivered"
                                ? "Order delivered."
                                : ord.status === "Out for Delivery"
                                ? "Order is out for delivery — cancellation is closed."
                                : "Accepted by store — cancellation is unavailable."}
                            </span>
                          </div>
                        )}

                        <div className="order-history-actions">
                          {canCancelOrEdit && (
                            <button
                              type="button"
                              className="order-action-btn primary"
                              onClick={() => startEditingOrder(ord)}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                              Edit Order
                            </button>
                          )}
                          <button
                            type="button"
                            className="order-action-btn"
                            onClick={() => reorderFromHistory(ord)}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="23 4 23 10 17 10" />
                              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                            </svg>
                            Reorder
                          </button>
                          {canCancelOrEdit && (
                            <button
                              type="button"
                              className="order-action-btn danger"
                              onClick={() => cancelOrderFromHistory(ord.id)}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="15" y1="9" x2="9" y2="15" />
                                <line x1="9" y1="9" x2="15" y2="15" />
                              </svg>
                              Cancel
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {cartTab === "cart" && cart.length > 0 && (
          <div className="cart-footer">
            {/* Delivery Area Searchable Selector */}
            <div className="delivery-area-select" ref={areaSelectRef}>
              <label htmlFor="delivery-area-input">
                Delivery Area <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <div className="searchable-area-input-wrapper">
                <span className="search-area-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <input
                  id="delivery-area-input"
                  type="text"
                  className="searchable-area-input"
                  placeholder="Type to search area (e.g. MVP, Siripuram)..."
                  value={isAreaDropdownOpen ? areaSearchTerm : selectedArea.name}
                  onChange={(e) => {
                    setAreaSearchTerm(e.target.value);
                    if (!isAreaDropdownOpen) setIsAreaDropdownOpen(true);
                  }}
                  onFocus={() => {
                    setAreaSearchTerm("");
                    setIsAreaDropdownOpen(true);
                  }}
                  autoComplete="off"
                />
                {isAreaDropdownOpen && (
                  <button
                    type="button"
                    className="clear-area-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAreaSearchTerm("");
                    }}
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Dropdown Options List */}
              {isAreaDropdownOpen && (
                <div className="area-dropdown-list">
                  {(() => {
                    const query = areaSearchTerm.trim().toLowerCase();
                    const filtered = deliveryAreas.filter(
                      (area) =>
                        area.name.toLowerCase().includes(query) ||
                        area.name.toLowerCase().includes("others")
                    );

                    const exactMatch = deliveryAreas.some(
                      (a) => a.name.toLowerCase() === query
                    );

                    const othersArea = deliveryAreas.find((a) =>
                      a.name.toLowerCase().includes("others")
                    ) || { name: "Others / Custom Area", distanceKm: 0, fee: 0 };

                    return (
                      <>
                        {query.length > 0 && !exactMatch && !query.includes("other") && (
                          <div
                            className="area-dropdown-item others-option"
                            onClick={() => {
                              const customObj: DeliveryArea = {
                                name: `Others (${areaSearchTerm.trim()})`,
                                distanceKm: 0,
                                fee: 0,
                              };
                              setSelectedArea(customObj);
                              setCustomAreaName(areaSearchTerm.trim());
                              setIsAreaDropdownOpen(false);
                            }}
                          >
                            <span>+ Use &quot;{areaSearchTerm.trim()}&quot; as Custom Area</span>
                            <span style={{ fontSize: "0.75rem", opacity: 0.85 }}>------</span>
                          </div>
                        )}

                        {filtered.length > 0 ? (
                          filtered.map((area) => (
                            <div
                              key={area.name}
                              className={`area-dropdown-item ${
                                selectedArea.name === area.name ? "active" : ""
                              } ${area.name.toLowerCase().includes("others") ? "others-option" : ""}`}
                              onClick={() => {
                                setSelectedArea(area);
                                setAreaSearchTerm(area.name);
                                setIsAreaDropdownOpen(false);
                              }}
                            >
                              <span>{area.name}</span>
                              <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>
                                {area.distanceKm > 0 ? `${area.distanceKm} km — ` : ""}
                                {area.name.toLowerCase().includes("others") ? "------" : formatINR(area.fee)}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="no-area-found">
                            No matching area found.
                          </div>
                        )}

                        {!filtered.some((a) => a.name.toLowerCase().includes("others")) && (
                          <div
                            className="area-dropdown-item others-option"
                            onClick={() => {
                              setSelectedArea(othersArea);
                              setAreaSearchTerm(othersArea.name);
                              setIsAreaDropdownOpen(false);
                            }}
                          >
                            <span>{othersArea.name}</span>
                            <span style={{ fontSize: "0.8rem" }}>------</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Custom location input when "Others" is selected */}
              {selectedArea.name.toLowerCase().includes("others") && (
                <div style={{ marginTop: "0.6rem" }}>
                  <label
                    htmlFor="custom-locality"
                    style={{ fontSize: "0.75rem", color: "var(--mist)", display: "block", marginBottom: "4px" }}
                  >
                    Specify Your Area / Locality Name:
                  </label>
                  <input
                    id="custom-locality"
                    type="text"
                    placeholder="e.g. Near Sagar Nagar, MVP Sector 5, Vepagunta..."
                    value={customAreaName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomAreaName(val);
                      setSelectedArea((prev) => ({
                        ...prev,
                        distanceKm: 0,
                        fee: 0,
                        name: val.trim() ? `Others (${val.trim()})` : "Others / Custom Area",
                      }));
                    }}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      background: "rgba(255, 255, 255, 0.95)",
                      border: "1px solid rgba(2, 119, 189, 0.25)",
                      borderRadius: "var(--radius-md)",
                      fontSize: "0.875rem",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              )}
            </div>

            {/* Fulfillment Info */}
            <div className="fulfillment-info">
              <span className="info-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              <span>
                <strong>{getFulfillmentLabel(fulfillmentTier)}</strong> — {getFulfillmentDescription(fulfillmentTier)}
              </span>
            </div>

            {/* Order Summary */}
            <div className="cart-summary">
              <div className="cart-summary-row">
                <span>Items Total</span>
                <span>{formatINR(itemsTotal)}</span>
              </div>
              {cuttingFee > 0 && (
                <div className="cart-summary-row">
                  <span>Cutting Charges</span>
                  <span>{formatINR(cuttingFee)}</span>
                </div>
              )}
              <div className="cart-summary-row">
                <span>{cart.length > 0 && cart.some(i => i.packagingType === "ice") ? "Ice Pack" : "Normal Pack"} Packaging</span>
                <span>{formatINR(packagingFee)}</span>
              </div>
              <div className="cart-summary-row">
                <span>Delivery ({selectedArea.name})</span>
                <span>
                  {selectedArea.name.toLowerCase().includes("others")
                    ? "------"
                    : deliveryFee === 0
                    ? "Free"
                    : formatINR(deliveryFee)}
                </span>
              </div>
              {isQualifyingRewardOrder && (
                <div className="cart-summary-row cart-reward-row">
                  <span>Surprise Order Reward (Order #{nextUserOrderNumber})</span>
                  <span>
                    {rewardDiscountInr > 0
                      ? `-${formatINR(rewardDiscountInr)}`
                      : "Unlocked on Order"}
                  </span>
                </div>
              )}
              <div className="cart-summary-row total">
                <span>Grand Total</span>
                <span className="summary-value">{formatINR(grandTotal)}</span>
              </div>
              {currentUser && rewardConfig.enabled && !isQualifyingRewardOrder && (
                <p className="cart-loyalty-hint">
                  Order #{nextUserOrderNumber} of {rewardInterval} — {ordersUntilNextReward - 1 === 0 ? "next order after this" : `${ordersUntilNextReward - 1} more order(s) after this`} unlocks your surprise reward.
                </p>
              )}
            </div>

            {/* Checkout Form */}
            {!currentUser ? (
              <div className="checkout-auth-gate">
                <p className="checkout-validation-msg" style={{ margin: "0 0 0.75rem" }}>
                  Please log in or create an account with your phone number to place an order.
                </p>
                <button
                  type="button"
                  className="place-order-btn"
                  onClick={() => {
                    setPendingCheckoutAfterAuth(true);
                    setAuthError(null);
                    setShowAuthModal(true);
                  }}
                  id="proceed-checkout-btn"
                >
                  Login / Sign Up to Order →
                </button>
              </div>
            ) : !checkoutMode ? (
              <button
                className="place-order-btn"
                onClick={() => setCheckoutMode(true)}
                id="proceed-checkout-btn"
              >
                Proceed to Checkout →
              </button>
            ) : (
              <div className="checkout-form">
                <div className="form-group">
                  <label htmlFor="customer-name">
                    Your Name <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    placeholder="Enter your full name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="customer-phone">
                    Phone Number <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="delivery-addr">
                    Delivery Address <span style={{ color: "#ef4444" }}>*</span>
                  </label>
                  <textarea
                    id="delivery-addr"
                    placeholder="Full delivery address in Vizag"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="payment-method">Payment Method</label>
                  <button
                    type="button"
                    id="payment-method"
                    className={`payment-method-card ${paymentMethod === "Cash on Delivery" ? "selected" : ""}`}
                    onClick={() => setPaymentMethod("Cash on Delivery")}
                    aria-pressed={paymentMethod === "Cash on Delivery"}
                  >
                    <span className="payment-method-icon" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="6" width="20" height="12" rx="2" />
                        <circle cx="12" cy="12" r="2.5" />
                        <path d="M6 12h.01M18 12h.01" />
                      </svg>
                    </span>
                    <span className="payment-method-info">
                      <strong>Cash on Delivery</strong>
                      <small>Pay at your doorstep when your catch arrives</small>
                    </span>
                    <span className="payment-method-check" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  </button>
                </div>
                <div className="form-group">
                  <label htmlFor="special-instructions">Special Instructions (Optional)</label>
                  <textarea
                    id="special-instructions"
                    placeholder="E.g., Please clean the fish, cut into pieces..."
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                  />
                </div>

                {!isCheckoutValid && (
                  <p className="checkout-validation-msg">
                    Please fill in all required fields (*) to place your order.
                  </p>
                )}

                {/* WhatsApp Order Button */}
                <div className="whatsapp-order-section">
                  <button
                    className="whatsapp-order-btn"
                    onClick={openWhatsAppOrder}
                    disabled={!isCheckoutValid}
                    type="button"
                    id="whatsapp-order-btn"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    Order via WhatsApp
                  </button>
                </div>

                <div className="whatsapp-divider">
                  <span>or</span>
                </div>

                <button
                  className="place-order-btn"
                  onClick={() => placeOrder(false)}
                  disabled={orderPlacing || !isCheckoutValid}
                  id="place-order-btn"
                >
                  {orderPlacing ? "Placing Order..." : `Place Order — ${formatINR(grandTotal)}`}
                </button>
              </div>
            )}
          </div>
        )}
        </div>
      </aside>

      {/* ===== ORDER SUCCESS MODAL ===== */}
      {orderSuccess && (() => {
        const confirmedOrder =
          orderHistory.find((o) => o.id === orderSuccess.orderId) ?? orderHistory[0];
        return (
          <div className="success-overlay" id="success-modal" role="dialog" aria-modal="true" aria-labelledby="success-modal-title">
            <div className="success-modal">
              <div className="success-header-band">
                <div className="success-badge-seal" aria-hidden="true">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </div>
                <span className="success-eyebrow">Order Confirmed</span>
                <h3 className="success-title" id="success-modal-title">
                  Thank You for Your Order
                </h3>
                <p className="success-subtitle">
                  Your fresh catch order has been received by our dispatch team at Fishing Harbour.
                </p>
              </div>

              <div className="success-body-wrap">
                {orderSuccess.rewardApplied ? (
                  <div className="success-reward-banner" role="status">
                    <div className="success-reward-top">
                      <span className="success-reward-pill">
                        Order #{orderSuccess.userOrderNumber} Reward Unlocked
                      </span>
                      {orderSuccess.rewardDiscountInr ? (
                        <strong className="success-reward-saved">
                          Saved {formatINR(orderSuccess.rewardDiscountInr)}
                        </strong>
                      ) : null}
                    </div>
                    <h4 className="success-reward-title">
                      {orderSuccess.rewardTitle || rewardConfig.title}
                    </h4>
                    <p className="success-reward-desc">
                      {orderSuccess.rewardDetails || rewardConfig.description}
                    </p>
                  </div>
                ) : currentUser && rewardConfig.enabled && orderSuccess.userOrderNumber ? (
                  <div className="success-reward-progress">
                    Order #{orderSuccess.userOrderNumber} complete —{" "}
                    <strong>
                      {rewardInterval - (orderSuccess.userOrderNumber % rewardInterval) === rewardInterval
                        ? 0
                        : rewardInterval - (orderSuccess.userOrderNumber % rewardInterval)}
                    </strong>{" "}
                    more order(s) until your next surprise reward.
                  </div>
                ) : null}

                <div className="success-receipt-card">
                  <div className="success-receipt-top">
                    <div className="success-order-id-block">
                      <span className="success-meta-label">Order Reference</span>
                      <strong className="success-order-pill">#{orderSuccess.orderId}</strong>
                    </div>
                    <span className="success-status-chip">Confirmed</span>
                  </div>

                  {confirmedOrder && (
                    <div className="success-receipt-rows">
                      <div className="success-receipt-row">
                        <span>Items</span>
                        <strong>
                          {confirmedOrder.items.length}{" "}
                          {confirmedOrder.items.length === 1 ? "item" : "items"} (
                          {confirmedOrder.items.reduce((acc, it) => acc + it.quantityKg, 0).toFixed(1)} kg)
                        </strong>
                      </div>
                      <div className="success-receipt-row">
                        <span>Delivery Area</span>
                        <strong>{confirmedOrder.deliveryAreaName}</strong>
                      </div>
                      <div className="success-receipt-row">
                        <span>Payment Method</span>
                        <strong>{confirmedOrder.paymentMethod}</strong>
                      </div>
                      {orderSuccess.rewardApplied && orderSuccess.rewardDiscountInr ? (
                        <div className="success-receipt-row">
                          <span>5th-Order Reward</span>
                          <strong style={{ color: "#15803d" }}>
                            -{formatINR(orderSuccess.rewardDiscountInr)}
                          </strong>
                        </div>
                      ) : null}
                    </div>
                  )}

                  <div className="success-total-row">
                    <span className="success-total-label">Grand Total</span>
                    <span className="success-total-value">{formatINR(orderSuccess.total)}</span>
                  </div>
                </div>

                <div className="success-callout">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>
                    We will call you shortly to verify your delivery location and confirmed arrival time.
                  </span>
                </div>

                <div className="success-actions-group">
                  <div className="success-primary-row">
                    <button
                      type="button"
                      className="success-orders-btn"
                      onClick={() => {
                        setOrderSuccess(null);
                        setCartTab("orders");
                        setCartOpen(true);
                      }}
                    >
                      View / Edit Order
                    </button>
                    <button
                      type="button"
                      className="success-close-btn"
                      onClick={() => {
                        setOrderSuccess(null);
                        setCartOpen(false);
                      }}
                      id="success-close-btn"
                    >
                      Continue Shopping
                    </button>
                  </div>
                  <a
                    href={orderSuccess.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="success-whatsapp-btn"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                    </svg>
                    Send Order via WhatsApp (Optional)
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ===== USER AUTH (PHONE + PASSWORD SIGN IN / SIGN UP) MODAL ===== */}
      {showAuthModal && (
        <div
          className="user-auth-overlay"
          id="user-auth-modal"
          onClick={() => setShowAuthModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="User account authentication"
        >
          <div className="user-auth-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-auth-header">
              <h3>
                {currentUser
                  ? isEditingProfile
                    ? "Edit Profile"
                    : "Your Account"
                  : authMode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </h3>
              <button
                type="button"
                className="user-auth-close"
                onClick={() => setShowAuthModal(false)}
                aria-label="Close account modal"
              >
                ✕
              </button>
            </div>

            {currentUser ? (
              isEditingProfile ? (
                <form className="user-auth-form" onSubmit={handleSaveProfileEdit} autoComplete="off">
                  <div className="user-auth-profile-row">
                    <span>Phone Number</span>
                    <strong>{currentUser.phone}</strong>
                  </div>

                  <div className="form-group">
                    <label htmlFor="edit-profile-name">Full Name</label>
                    <input
                      id="edit-profile-name"
                      type="text"
                      placeholder="Enter your name"
                      value={editProfileName}
                      onChange={(e) => setEditProfileName(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="edit-profile-area">Delivery Area</label>
                    <select
                      id="edit-profile-area"
                      value={editProfileArea}
                      onChange={(e) => {
                        setEditProfileArea(e.target.value);
                        if (e.target.value !== "__custom__") {
                          setEditProfileCustomArea("");
                        }
                      }}
                    >
                      <option value="">Not specified — use Others</option>
                      {deliveryAreas
                        .filter((a) => !a.name.toLowerCase().includes("others"))
                        .map((area) => (
                          <option key={area.name} value={area.name}>
                            {area.name}
                            {area.fee > 0 ? ` (${formatINR(area.fee)})` : ""}
                          </option>
                        ))}
                      <option value="__custom__">Others / Enter Custom Area</option>
                    </select>
                  </div>

                  {editProfileArea === "__custom__" && (
                    <div className="form-group">
                      <label htmlFor="edit-profile-custom-area">Custom Area Name</label>
                      <input
                        id="edit-profile-custom-area"
                        type="text"
                        placeholder="Enter area / locality (leave blank for Others)"
                        value={editProfileCustomArea}
                        onChange={(e) => setEditProfileCustomArea(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="edit-profile-password">New Password (Optional)</label>
                    <input
                      id="edit-profile-password"
                      type="password"
                      minLength={4}
                      autoComplete="new-password"
                      placeholder="Leave blank to keep current password"
                      value={editProfilePassword}
                      onChange={(e) => setEditProfilePassword(e.target.value)}
                    />
                  </div>

                  {editProfileError && <p className="user-auth-error">{editProfileError}</p>}

                  <div className="user-auth-edit-actions">
                    <button type="submit" className="user-auth-submit-btn" disabled={editProfileSaving}>
                      {editProfileSaving ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      className="user-auth-cancel-btn"
                      onClick={() => {
                        setIsEditingProfile(false);
                        setEditProfileError(null);
                        setEditProfilePassword("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="user-auth-profile">
                  <div className="user-auth-profile-row">
                    <span>Phone Number</span>
                    <strong>{currentUser.phone}</strong>
                  </div>
                  <div className="user-auth-profile-row">
                    <span>Name</span>
                    <strong>{currentUser.name || "Not provided"}</strong>
                  </div>
                  <div className="user-auth-profile-row">
                    <span>Delivery Area</span>
                    <strong>{currentUser.address || "Others / Custom Area"}</strong>
                  </div>
                  <div className="user-auth-profile-row">
                    <span>Placed Orders</span>
                    <strong>{currentUser.orderCount}</strong>
                  </div>

                  {rewardConfig.enabled && (
                    <div className="user-auth-reward-box">
                      <span className="user-auth-reward-kicker">Surprise Order Reward</span>
                      <p>
                        {currentUser.orderCount > 0 && (currentUser.orderCount + 1) % rewardInterval === 0
                          ? `Your next order (#${currentUser.orderCount + 1}) unlocks a surprise reward!`
                          : `${ordersUntilNextReward} more order(s) to unlock a surprise reward.`}
                      </p>
                    </div>
                  )}

                  <button type="button" className="user-auth-submit-btn" onClick={openEditProfile}>
                    Edit
                  </button>

                  <button type="button" className="user-auth-logout-btn" onClick={handleUserLogout}>
                    Sign Out
                  </button>
                </div>
              )
            ) : (
              <>
                <div className="user-auth-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === "login"}
                    className={`user-auth-tab ${authMode === "login" ? "active" : ""}`}
                    onClick={() => {
                      setAuthMode("login");
                      setAuthError(null);
                      setAuthInputsReady(false);
                    }}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === "signup"}
                    className={`user-auth-tab ${authMode === "signup" ? "active" : ""}`}
                    onClick={() => {
                      setAuthMode("signup");
                      setAuthError(null);
                      setAuthInputsReady(false);
                    }}
                  >
                    Sign Up
                  </button>
                </div>

                <form className="user-auth-form" onSubmit={handleUserAuthSubmit} autoComplete="off">
                  {authMode === "signup" && (
                    <div className="form-group">
                      <label htmlFor="auth-name">Full Name (Optional)</label>
                      <input
                        id="auth-name"
                        name="full_name"
                        type="text"
                        autoComplete="off"
                        placeholder="Enter your name"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="form-group">
                    <label htmlFor="auth-phone">
                      Phone Number <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      id="auth-phone"
                      name="user_mobile_number"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="off"
                      readOnly={!authInputsReady}
                      onFocus={() => setAuthInputsReady(true)}
                      onMouseDown={() => setAuthInputsReady(true)}
                      onTouchStart={() => setAuthInputsReady(true)}
                      required
                      placeholder="10-digit mobile number"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value.replace(/[^\d+\s()-]/g, ""))}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="auth-password">
                      Password <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      id="auth-password"
                      name="user_account_pass"
                      type="password"
                      autoComplete="new-password"
                      readOnly={!authInputsReady}
                      onFocus={() => setAuthInputsReady(true)}
                      onMouseDown={() => setAuthInputsReady(true)}
                      onTouchStart={() => setAuthInputsReady(true)}
                      required
                      minLength={4}
                      placeholder="Minimum 4 characters"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="auth-area">Delivery Area (Optional)</label>
                    <select
                      id="auth-area"
                      value={authArea}
                      onChange={(e) => {
                        setAuthArea(e.target.value);
                        if (e.target.value !== "__custom__") {
                          setAuthCustomArea("");
                        }
                      }}
                    >
                      <option value="">Not specified — use Others</option>
                      {deliveryAreas
                        .filter((a) => !a.name.toLowerCase().includes("others"))
                        .map((area) => (
                          <option key={area.name} value={area.name}>
                            {area.name}
                            {area.fee > 0 ? ` (${formatINR(area.fee)})` : ""}
                          </option>
                        ))}
                      <option value="__custom__">Others / Enter Custom Area</option>
                    </select>
                  </div>

                  {authArea === "__custom__" && (
                    <div className="form-group">
                      <label htmlFor="auth-custom-area">Custom Area Name</label>
                      <input
                        id="auth-custom-area"
                        type="text"
                        placeholder="Enter area / locality (leave blank for Others)"
                        value={authCustomArea}
                        onChange={(e) => setAuthCustomArea(e.target.value)}
                      />
                    </div>
                  )}

                  {authError && <p className="user-auth-error">{authError}</p>}

                  <button type="submit" className="user-auth-submit-btn" disabled={authSubmitting}>
                    {authSubmitting
                      ? "Please wait..."
                      : authMode === "login"
                      ? "Sign In"
                      : "Create Account"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== ITEM DETAILS, RECIPE VIDEO & ADD TO CART MODAL ===== */}
      {selectedItemModal && (() => {
        const modalProduct = selectedItemModal.product;
        const recipe =
          modalProduct.recipe && modalProduct.recipe.steps && modalProduct.recipe.steps.length > 0
            ? modalProduct.recipe
            : getSeafoodRecipe(modalProduct.name, selectedItemModal.categoryLabel);
        const totalDuration = recipe.steps.reduce((s, st) => s + st.durationSec, 0);
        let acc = 0;
        let activeStepIdx = 0;
        for (let i = 0; i < recipe.steps.length; i++) {
          if (recipeVideoTime >= acc) activeStepIdx = i;
          acc += recipe.steps[i].durationSec;
        }
        const activeStep = recipe.steps[activeStepIdx] || recipe.steps[0];
        const progressPct = Math.min(100, Math.round((recipeVideoTime / totalDuration) * 100));
        const unitPriceInr = toINR(modalProduct.pricePerKg);
        const estimatedSubtotal = unitPriceInr * modalQty;
        const ytEmbedUrl = getYouTubeEmbedUrl(modalProduct.videoUrl);
        const isProductInstagram = isInstagramUrl(modalProduct.videoUrl);
        const hasDirectVideo = Boolean(modalProduct.videoUrl && !ytEmbedUrl && !isProductInstagram);
        const instagramHref = isProductInstagram
          ? modalProduct.videoUrl!
          : storeInstagramUrl.trim();
        const openLargeVideoScreen = () => {
          if (modalVideoRef.current && !modalVideoRef.current.paused) {
            modalVideoRef.current.pause();
          }
          setVideoLargeScreen(true);
        };

        return (
          <div
            className="item-detail-overlay"
            onClick={closeItemDetailsModal}
            role="dialog"
            aria-modal="true"
            aria-label={modalProduct.name}
          >
            <div className="item-detail-modal" onClick={(e) => e.stopPropagation()}>
              <div className="item-detail-topbar">
                <span className="item-detail-category-pill">{selectedItemModal.categoryLabel}</span>
                <button
                  type="button"
                  className="item-detail-close"
                  onClick={closeItemDetailsModal}
                  aria-label="Close item details"
                >
                  ✕
                </button>
              </div>

              <div className="item-detail-scroll">
                {/* Top Summary */}
                <div className="item-detail-hero">
                  <div className="item-detail-thumb-wrap">
                    <Image
                      src={modalProduct.image || PRODUCT_IMAGES[modalProduct.id] || "/images/cod.png"}
                      alt={modalProduct.name}
                      fill
                      style={{ objectFit: "cover", objectPosition: "center" }}
                      sizes="220px"
                      unoptimized
                    />
                  </div>
                  <div className="item-detail-hero-info">
                    <h2 className="item-detail-title">{modalProduct.name}</h2>
                    <p className="item-detail-desc">{modalProduct.description}</p>
                    {modalProduct.matter && (
                      <div className="item-detail-matter-box">
                        <span className="item-detail-matter-label">About This Catch</span>
                        <p>{modalProduct.matter}</p>
                      </div>
                    )}
                    <div className="item-detail-price-meta">
                      <span className="item-detail-price">{formatINR(unitPriceInr)} <span>/ kg</span></span>
                      <span className={`item-detail-stock ${modalProduct.isInStock ? "in" : "out"}`}>
                        {modalProduct.isInStock ? "● Fresh & In Stock" : "● Out of Stock"}
                      </span>
                    </div>
                  </div>
                </div>

              {/* Recipe Video Player */}
              <div className="recipe-video-box">
                <div className="recipe-video-header">
                  <div>
                    <span className="recipe-video-kicker">▶ Recipe Video Guide</span>
                    <h3 className="recipe-video-title">{recipe.dishTitle}</h3>
                  </div>
                  <div className="recipe-header-actions">
                    <button
                      type="button"
                      className="recipe-expand-btn"
                      onClick={openLargeVideoScreen}
                      aria-label="Open video in large screen"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                      Large Screen
                    </button>
                    {instagramHref ? (
                      <a
                        href={instagramHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="recipe-ig-link"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                        </svg>
                        Instagram ↗
                      </a>
                    ) : null}
                  </div>
                </div>

                {ytEmbedUrl ? (
                  <div className="recipe-video-stage">
                    <iframe
                      src={ytEmbedUrl}
                      title={recipe.dishTitle}
                      className="recipe-native-video"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                    <button
                      type="button"
                      className="recipe-stage-expand-btn"
                      onClick={openLargeVideoScreen}
                      aria-label="Expand video to large screen"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    </button>
                  </div>
                ) : hasDirectVideo ? (
                  <div className="recipe-video-stage">
                    <video
                      ref={modalVideoRef}
                      src={modalProduct.videoUrl}
                      controls
                      playsInline
                      className="recipe-native-video"
                    />
                    <button
                      type="button"
                      className="recipe-stage-expand-btn"
                      onClick={openLargeVideoScreen}
                      aria-label="Expand video to large screen"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <>
                    <div className={`recipe-video-stage ${recipeVideoPlaying ? "playing" : ""}`}>
                      <Image
                        src={modalProduct.image || PRODUCT_IMAGES[modalProduct.id] || "/images/cod.png"}
                        alt={recipe.dishTitle}
                        fill
                        style={{ objectFit: "cover", objectPosition: "center" }}
                        sizes="740px"
                        className="recipe-video-bg-img"
                        unoptimized
                      />
                      <div className="recipe-video-scrim" />

                      <button
                        type="button"
                        className="recipe-stage-expand-btn"
                        onClick={openLargeVideoScreen}
                        aria-label="Expand guide to large screen"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="15 3 21 3 21 9" />
                          <polyline points="9 21 3 21 3 15" />
                          <line x1="21" y1="3" x2="14" y2="10" />
                          <line x1="3" y1="21" x2="10" y2="14" />
                        </svg>
                      </button>

                      <div className="recipe-video-overlay-content">
                        <span className="recipe-step-pill">
                          Step {activeStepIdx + 1} of {recipe.steps.length} • {activeStep.title}
                        </span>
                        <p className="recipe-step-caption">{activeStep.detail}</p>
                      </div>

                      <button
                        type="button"
                        className="recipe-center-play-btn"
                        onClick={() => {
                          if (recipeVideoTime >= totalDuration) setRecipeVideoTime(0);
                          setRecipeVideoPlaying((prev) => !prev);
                        }}
                        aria-label={recipeVideoPlaying ? "Pause recipe video" : "Play recipe video"}
                      >
                        {recipeVideoPlaying ? "⏸" : "▶"}
                      </button>
                    </div>

                    <div className="recipe-video-controls">
                      <button
                        type="button"
                        className="recipe-ctrl-btn"
                        onClick={() => {
                          if (recipeVideoTime >= totalDuration) setRecipeVideoTime(0);
                          setRecipeVideoPlaying((prev) => !prev);
                        }}
                      >
                        {recipeVideoPlaying ? "⏸ Pause" : "▶ Play"}
                      </button>

                      <div
                        className="recipe-progress-track"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                          setRecipeVideoTime(ratio * totalDuration);
                        }}
                        role="slider"
                        aria-label="Recipe video timeline"
                        aria-valuemin={0}
                        aria-valuemax={totalDuration}
                        aria-valuenow={Math.round(recipeVideoTime)}
                        tabIndex={0}
                      >
                        <div className="recipe-progress-fill" style={{ width: `${progressPct}%` }} />
                      </div>

                      <span className="recipe-time-label">
                        0:{String(Math.floor(recipeVideoTime)).padStart(2, "0")} / 0:{String(totalDuration).padStart(2, "0")}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* How to Cook Section */}
              <div className="how-to-cook-box">
                <div className="how-to-cook-meta">
                  <span>⏱ Prep: <strong>{recipe.prepTime}</strong></span>
                  <span>🍳 Cook: <strong>{recipe.cookTime}</strong></span>
                  <span>🍽 Best For: <strong>{recipe.bestFor}</strong></span>
                </div>

                <div className="recipe-ingredients-row">
                  <span className="recipe-sublabel">Key Ingredients:</span>
                  <div className="recipe-ingredients-chips">
                    {recipe.ingredients.map((ing) => (
                      <span key={ing} className="recipe-ingredient-chip">{ing}</span>
                    ))}
                  </div>
                </div>

                <div className="recipe-steps-list">
                  {recipe.steps.map((st, idx) => {
                    let stepStart = 0;
                    for (let j = 0; j < idx; j++) stepStart += recipe.steps[j].durationSec;
                    return (
                      <button
                        key={st.title}
                        type="button"
                        className={`recipe-step-card ${activeStepIdx === idx ? "active" : ""}`}
                        onClick={() => {
                          setRecipeVideoTime(stepStart);
                          setRecipeVideoPlaying(true);
                        }}
                      >
                        <span className="recipe-step-num">{idx + 1}</span>
                        <div className="recipe-step-text">
                          <strong>{st.title}</strong>
                          <p>{st.detail}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add to Cart Everything Panel */}
              <div className="modal-cart-box">
                <div className="modal-cart-options">
                  <div className="modal-option-group">
                    <span className="modal-option-label">Quantity (Kg)</span>
                    <div className="licious-catch-qty modal-qty-control">
                      <button
                        type="button"
                        className="licious-qty-btn"
                        disabled={!modalProduct.isInStock}
                        onClick={() => setModalQty((q) => Math.max(0.5, Math.round((q - 0.5) * 2) / 2))}
                        aria-label="Decrease modal quantity"
                      >
                        −
                      </button>
                      <span className="licious-qty-val">{modalQty.toFixed(1)} kg</span>
                      <button
                        type="button"
                        className="licious-qty-btn"
                        disabled={!modalProduct.isInStock}
                        onClick={() => setModalQty((q) => Math.round((q + 0.5) * 2) / 2)}
                        aria-label="Increase modal quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="modal-option-group">
                    <span className="modal-option-label">Processing</span>
                    <div className="modal-pill-toggle">
                      <button
                        type="button"
                        className={modalProcessing === "whole" ? "active" : ""}
                        onClick={() => setModalProcessing("whole")}
                      >
                        Whole
                      </button>
                      <button
                        type="button"
                        className={modalProcessing === "cut" ? "active" : ""}
                        onClick={() => setModalProcessing("cut")}
                      >
                        Cut Pieces
                      </button>
                    </div>
                  </div>

                  <div className="modal-option-group">
                    <span className="modal-option-label">Packaging</span>
                    <div className="modal-pill-toggle">
                      <button
                        type="button"
                        className={modalPackaging === "ice" ? "active" : ""}
                        onClick={() => setModalPackaging("ice")}
                      >
                        Ice Pack
                      </button>
                      <button
                        type="button"
                        className={modalPackaging === "normal" ? "active" : ""}
                        onClick={() => setModalPackaging("normal")}
                      >
                        Normal
                      </button>
                    </div>
                  </div>
                </div>

                <div className="modal-cart-actions">
                  <button
                    type="button"
                    className="modal-add-cart-btn"
                    disabled={!modalProduct.isInStock}
                    onClick={(e) => {
                      createRipple(e);
                      addToCartConfigured(modalProduct, modalQty, modalProcessing, modalPackaging);
                    }}
                  >
                    {modalProduct.isInStock
                      ? `Add to Cart — ${formatINR(estimatedSubtotal)}`
                      : "Currently Out of Stock"}
                  </button>
                    {cart.length > 0 && (
                      <button
                        type="button"
                        className="modal-open-cart-btn"
                        onClick={() => {
                          closeItemDetailsModal();
                          setCartOpen(true);
                        }}
                      >
                        View Cart ({cart.length}) →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {videoLargeScreen && (
              <div
                className="video-lightbox-overlay"
                onClick={(e) => {
                  e.stopPropagation();
                  setVideoLargeScreen(false);
                }}
                role="dialog"
                aria-modal="true"
                aria-label={`${recipe.dishTitle} large screen view`}
              >
                <div className="video-lightbox-modal" onClick={(e) => e.stopPropagation()}>
                  <div className="video-lightbox-topbar">
                    <div className="video-lightbox-heading">
                      <span className="video-lightbox-kicker">{modalProduct.name}</span>
                      <h4>{recipe.dishTitle}</h4>
                    </div>
                    <div className="video-lightbox-actions">
                      {instagramHref ? (
                        <a
                          href={instagramHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="recipe-ig-link"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                          </svg>
                          Instagram ↗
                        </a>
                      ) : null}
                      <button
                        type="button"
                        className="video-lightbox-close"
                        onClick={() => setVideoLargeScreen(false)}
                        aria-label="Exit large screen video"
                      >
                        ✕ Exit Large Screen
                      </button>
                    </div>
                  </div>

                  <div className="video-lightbox-stage">
                    {ytEmbedUrl ? (
                      <iframe
                        src={ytEmbedUrl}
                        title={recipe.dishTitle}
                        className="recipe-native-video"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                      />
                    ) : hasDirectVideo ? (
                      <video
                        src={modalProduct.videoUrl}
                        controls
                        autoPlay
                        playsInline
                        className="recipe-native-video"
                      />
                    ) : (
                      <div className={`recipe-video-stage video-lightbox-guide ${recipeVideoPlaying ? "playing" : ""}`}>
                        <Image
                          src={modalProduct.image || PRODUCT_IMAGES[modalProduct.id] || "/images/cod.png"}
                          alt={recipe.dishTitle}
                          fill
                          style={{ objectFit: "cover", objectPosition: "center" }}
                          sizes="1120px"
                          className="recipe-video-bg-img"
                          unoptimized
                        />
                        <div className="recipe-video-scrim" />

                        <div className="recipe-video-overlay-content">
                          <span className="recipe-step-pill">
                            Step {activeStepIdx + 1} of {recipe.steps.length} • {activeStep.title}
                          </span>
                          <p className="recipe-step-caption">{activeStep.detail}</p>
                        </div>

                        <button
                          type="button"
                          className="recipe-center-play-btn"
                          onClick={() => {
                            if (recipeVideoTime >= totalDuration) setRecipeVideoTime(0);
                            setRecipeVideoPlaying((prev) => !prev);
                          }}
                          aria-label={recipeVideoPlaying ? "Pause recipe video" : "Play recipe video"}
                        >
                          {recipeVideoPlaying ? "⏸" : "▶"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* ===== FOOTER ===== */}
      <footer className="footer" id="footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="footer-logo">
              <Image
                src="/images/bella_ciao_round.png"
                alt="Bella Ciao SeaFooods Logo"
                width={42}
                height={42}
                className="footer-logo-img"
              />
              <span className="footer-logo-text">
                BELLA CIAO <span>SEAFOOODS</span>
              </span>
            </div>
            <p>
              Fresh fish delivered daily directly from Visakhapatnam Fishing Harbour. Bella Ciao SeaFooods brings the freshest catch
              of the Bay of Bengal straight to your kitchen with same-day delivery across Vizag.
            </p>
          </div>
          <div className="footer-section">
            <h4>Contact Us</h4>
            <ul>
              <li><a href="tel:+919032628352">📞 +91 90326 28352</a></li>
              <li><a href="mailto:pydirajuchinthapalli6@gmail.com">📧 pydirajuchinthapalli6@gmail.com</a></li>
              <li><a href="#">📍 Fishing Harbour, Visakhapatnam</a></li>
              <li><a href="https://wa.me/919032628352" target="_blank" rel="noopener noreferrer">💬 WhatsApp Order</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Bella Ciao SeaFooods. All rights reserved.</span>
          <span>Powered by the Bay of Bengal 🌊</span>
        </div>
      </footer>

      {/* ===== REWARD PROGRESS MODAL ===== */}
      {showRewardModal && (
        <div
          className="user-auth-overlay"
          id="reward-progress-modal"
          onClick={() => setShowRewardModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Order reward progress"
        >
          <div className="user-auth-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-auth-header">
              <h3>Order Rewards</h3>
              <button
                type="button"
                className="user-auth-close"
                onClick={() => setShowRewardModal(false)}
                aria-label="Close reward tracker"
              >
                ✕
              </button>
            </div>

            {!rewardConfig.enabled ? (
              <div className="user-auth-reward-box">
                <span className="user-auth-reward-kicker">Reward Status</span>
                <p>Loyalty rewards are currently paused. Check back soon for upcoming offers!</p>
              </div>
            ) : (
              <div className="user-auth-profile">
                <div className="user-auth-reward-box">
                  <span className="user-auth-reward-kicker">
                    Every {rewardInterval}th Order Surprise Reward
                  </span>
                  <p>
                    Complete {rewardInterval} orders to unlock a special surprise reward from Bella Ciao SeaFooods — revealed on your {rewardInterval}th order.
                  </p>
                </div>

                {currentUser ? (
                  <>
                    <div className="hero-reward-tracker">
                      <div className="hero-reward-steps" aria-label="Reward cycle progress">
                        {Array.from({ length: rewardInterval }, (_, idx) => {
                          const stepNum = idx + 1;
                          const completedInCycle = currentUserOrderCount % rewardInterval;
                          const isMilestone = stepNum === rewardInterval;
                          const isFilled =
                            currentUserOrderCount > 0 && completedInCycle === 0
                              ? false
                              : stepNum <= completedInCycle;
                          return (
                            <span
                              key={stepNum}
                              className={`hero-reward-step ${isFilled ? "done" : ""} ${
                                isMilestone ? "milestone" : ""
                              }`}
                            >
                              {isFilled ? "✓" : stepNum}
                            </span>
                          );
                        })}
                      </div>
                      <p className="hero-reward-status-text">
                        {isQualifyingRewardOrder ? (
                          <>
                            Your next order (<strong>#{nextUserOrderNumber}</strong>) unlocks your surprise reward!
                          </>
                        ) : (
                          <>
                            <strong>{ordersUntilNextReward}</strong> more{" "}
                            {ordersUntilNextReward === 1 ? "order" : "orders"} needed to unlock your surprise reward.
                          </>
                        )}
                      </p>
                    </div>

                    <div className="user-auth-profile-row">
                      <span>Completed Orders</span>
                      <strong>{currentUserOrderCount}</strong>
                    </div>

                    <button
                      type="button"
                      className="user-auth-submit-btn"
                      onClick={() => {
                        setShowRewardModal(false);
                        scrollToSection(null, catchOfTheDayProducts.length > 0 ? "todays-special" : "category-showcase");
                      }}
                    >
                      Order Fresh Catch →
                    </button>
                  </>
                ) : (
                  <>
                    <div className="hero-reward-tracker">
                      <p className="hero-reward-status-text">
                        Every <strong>{rewardInterval}th order</strong> earns a surprise reward. Sign in with your phone number to see how many orders you have left!
                      </p>
                    </div>
                    <button
                      type="button"
                      className="user-auth-submit-btn"
                      onClick={() => {
                        setShowRewardModal(false);
                        setAuthError(null);
                        setShowAuthModal(true);
                      }}
                    >
                      Login / Sign Up to Track Rewards →
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== MOBILE BOTTOM NAVIGATION BAR ===== */}
      {!showIntro && !cartOpen && !selectedItemModal && !showAuthModal && !showRewardModal && !orderSuccess && (
        <MobileBottomNav
          activeTab={activeBottomTab}
          categoryOpen={activeNavMenu === "category"}
          onSelectHome={() => {
            setActiveBottomTab("home");
            scrollToSection(null, "hero");
          }}
          onSelectProducts={() => {
            setActiveBottomTab("products");
            scrollToSection(null, catchOfTheDayProducts.length > 0 ? "todays-special" : "category-showcase");
          }}
          onSelectCategory={() => {
            setMobileMenuOpen(false);
            setNavLocationOpen(false);
            setNavSearchFocused(false);
            setActiveBottomTab("category");
            if (activeNavMenu === "category") {
              setActiveNavMenu(null);
            } else {
              setActiveNavMenu("category");
              setActiveMegaCategory(megaMenuCategories[0]?.id || SEAFOOD_CATEGORIES[0].id);
            }
          }}
          onSelectDelivery={() => {
            setActiveBottomTab("delivery");
            scrollToSection(null, "delivery");
          }}
        />
      )}

      {/* ===== TOAST NOTIFICATION ===== */}
      <div className={`toast ${toast.show ? "show" : ""}`} role="status" aria-live="polite">
        <span className="toast-icon">✅</span>
        {toast.message}
      </div>
    </>
  );
}
