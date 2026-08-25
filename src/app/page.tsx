"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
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
} from "./types";

// ===== API Configuration =====
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3000";
const ADMINPAGE_URL = process.env.NEXT_PUBLIC_ADMINPAGE_URL || "http://localhost:3000";
const ADMIN_WHATSAPP = "917569725147";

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

// ===== Main Page Component =====
export default function HomePage() {
  // ----- State -----
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>(DELIVERY_AREAS);
  const [selectedArea, setSelectedArea] = useState<DeliveryArea>(DELIVERY_AREAS[0]);
  const [areaSearchTerm, setAreaSearchTerm] = useState("");
  const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
  const [customAreaName, setCustomAreaName] = useState("");
  const areaSelectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (areaSelectRef.current && !areaSelectRef.current.contains(event.target as Node)) {
        setIsAreaDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; show: boolean }>({ message: "", show: false });
  const [cartBadgeAnimate, setCartBadgeAnimate] = useState(false);

  // Pricing & Weight Slab Config state
  const [pricingConfig, setPricingConfig] = useState<GlobalDeliveryPricingConfig>({
    portName: "Jaalari Peta, Visakhapatnam",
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
  const [orderSuccess, setOrderSuccess] = useState<{ orderId: string; total: number; whatsappUrl: string } | null>(null);

  const isCheckoutValid = Boolean(
    customerName.trim() && customerPhone.trim() && deliveryAddress.trim()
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
      let res = await fetch(`${API_BASE}/api/products?_t=${Date.now()}`).catch(() => null);
      if (!res || !res.ok) {
        res = await fetch(`/api/products?_t=${Date.now()}`).catch(() => null);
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
        }
        if (dataZones.config) {
          setPricingConfig(dataZones.config);
        }
      }
    } catch {
      // Use initial DELIVERY_AREAS
    }
  }, []);

  useEffect(() => {
    fetchProductsAndZones();
    const interval = setInterval(() => {
      fetchProductsAndZones();
    }, 10000); // Live sync every 10s
    return () => clearInterval(interval);
  }, [fetchProductsAndZones]);

  // ----- Scroll handler -----
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ----- Body scroll lock when cart is open -----
  useEffect(() => {
    if (cartOpen) {
      document.body.classList.add("cart-open");
    } else {
      document.body.classList.remove("cart-open");
    }
    return () => document.body.classList.remove("cart-open");
  }, [cartOpen]);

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

  const addToCart = useCallback(
    (product: Product) => {
      if (!product.isInStock) return;
      const qty = quantities[product.id] || 1;
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id ? { ...item, quantityKg: item.quantityKg + qty } : item
          );
        }
        return [...prev, { product, quantityKg: qty, processingType: "whole" as ProcessingType, packagingType: "ice" as PackagingType }];
      });
      setCartBadgeAnimate(true);
      setTimeout(() => setCartBadgeAnimate(false), 400);
      showToast(`${product.name} added to cart!`);
    },
    [quantities, showToast]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const updateCartItemOption = useCallback(
    (productId: string, field: "processingType" | "packagingType", value: ProcessingType | PackagingType) => {
      setCart((prev) =>
        prev.map((item) => (item.product.id === productId ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const updateQuantity = useCallback((productId: string, delta: number) => {
    setQuantities((prev) => {
      const newQty = Math.max(0.5, (prev[productId] || 1) + delta);
      return { ...prev, [productId]: Math.round(newQty * 2) / 2 };
    });
  }, []);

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
  const todaysSpecial = products.find((p) => p.isTodaysSpecial);
  const regularProducts = products.filter((p) => !p.isTodaysSpecial);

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
  const grandTotal = itemsTotal + cuttingFee + packagingFee + deliveryFee;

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

    let msg = `*FISH FROM FISHERMAN — NEW ORDER*\n\n`;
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

    msg += `Thank You for choosing Fish From Fisherman!`;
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
      verificationLogs: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      let resOrder = await fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      }).catch(() => null);

      if (!resOrder || !resOrder.ok) {
        await fetch(`/api/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(order),
        }).catch(() => null);
      }
    } catch {
      // Order saved in local persistent storage or queued
    }

    // Generate WhatsApp notification URL to send order details to Admin WhatsApp number
    const whatsappMessage = generateWhatsAppMessage(orderId, grandTotal, currentCart);
    const whatsappUrl = buildWhatsAppUrl(ADMIN_WHATSAPP, whatsappMessage);

    // Automatically send order details to Admin WhatsApp number when booking/placing order
    window.open(whatsappUrl, "_blank");

    setOrderPlacing(false);
    setOrderSuccess({ orderId, total: grandTotal, whatsappUrl });
    setCart([]);
    setCheckoutMode(false);
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryAddress("");
    setPaymentMethod("Cash on Delivery");
    setSpecialInstructions("");
  };

  // ----- Smooth Scroll Handler -----
  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.getElementById(id);
    if (target) {
      const navHeight = 72;
      const targetPosition = target.getBoundingClientRect().top + window.scrollY - navHeight;
      window.scrollTo({
        top: Math.max(0, targetPosition),
        behavior: "smooth",
      });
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
                  src="/images/fish.png"
                  alt="Fish From Fisherman Logo"
                  width={84}
                  height={84}
                  className="intro-logo-img"
                  priority
                />
              </div>
              <h1 className="intro-brand-title">
                <span className="part1">FISH FROM</span>{" "}
                <span className="part2">FISHERMAN</span>
              </h1>
              <p className="intro-tagline">
                DIRECTLY FROM FISHERMAN • FRESH CATCH DAILY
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
      <nav className={`navbar ${isScrolled ? "scrolled" : ""}`} id="navbar">
        <a href="#hero" onClick={(e) => scrollToSection(e, "hero")} className="nav-logo">
          <span className="nav-logo-icon">
            <Image
              src="/images/fish.png"
              alt="Fish From Fisherman Logo"
              width={38}
              height={38}
              className="nav-logo-img"
              priority
            />
          </span>
          <span className="nav-logo-text">
            FISH FROM <span>FISHERMAN</span>
          </span>
        </a>

        <ul className={`nav-links ${mobileMenuOpen ? "mobile-open" : ""}`}>
          <li>
            <a href="#hero" onClick={(e) => scrollToSection(e, "hero")}>
              Home
            </a>
          </li>
          <li>
            <a href="#todays-special" onClick={(e) => scrollToSection(e, "todays-special")}>
              Catch of the Day
            </a>
          </li>
          <li>
            <a href="#catalog" onClick={(e) => scrollToSection(e, "catalog")}>
              Our Fish
            </a>
          </li>
          <li>
            <a href="#delivery" onClick={(e) => scrollToSection(e, "delivery")}>
              Delivery
            </a>
          </li>
        </ul>

        <button
          className="nav-cart-btn"
          onClick={() => setCartOpen(true)}
          id="cart-toggle-btn"
          aria-label="Open shopping cart"
        >
          🛒 Cart
          {cart.length > 0 && (
            <span className={`nav-cart-badge ${cartBadgeAnimate ? "animate" : ""}`}>
              {cart.length}
            </span>
          )}
        </button>

        <button
          className="nav-mobile-toggle"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
        >
          <span />
          <span />
          <span />
        </button>
      </nav>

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
            Fresh catch available now • Jaalari Peta
          </div>
          <h1>
            Fresh From <span className="highlight">Vizag Waters</span> to Your Doorstep
          </h1>
          <p className="hero-subtitle">
            Directly from Jaalari Peta&apos;s fishermans. From the boats of the Bay of Bengal to
            your kitchen — same-day delivery across Vizag with ice-packed freshness guaranteed.
          </p>
          <div className="hero-cta-group">
            <a href="#catalog" onClick={(e) => scrollToSection(e, "catalog")} className="btn-primary">
              <Image
                src="/images/fish.png"
                alt="Fish Logo"
                width={24}
                height={24}
                className="btn-marlin-icon"
              />
              Explore Fresh Catch
            </a>
            <a href="#delivery" onClick={(e) => scrollToSection(e, "delivery")} className="btn-secondary">
              🕐 How Delivery Works
            </a>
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

      {/* ===== TODAY'S SPECIAL ===== */}
      {todaysSpecial && (
        <section className="todays-special-section" id="todays-special">
          <div className="special-card animate-on-scroll">
            <div className="special-image-wrapper">
              <Image
                src={todaysSpecial.image || PRODUCT_IMAGES[todaysSpecial.id] || "/images/salmon.png"}
                alt={todaysSpecial.name}
                fill
                style={{ objectFit: "cover" }}
                sizes="(max-width: 1024px) 100vw, 50vw"
                unoptimized
              />
              <span className="special-badge">⚡ Today&apos;s Special</span>
              {!todaysSpecial.isInStock && (
                <span className="product-stock-badge out-of-stock" style={{ position: "absolute", top: "1rem", left: "1rem", zIndex: 3 }}>
                  <span className="dot" />
                  Out of stock
                </span>
              )}
            </div>
            <div className="special-info">
              <span className="special-label">
                {todaysSpecial.isInStock ? "⭐ Limited Stock — High Market Availability" : "❌ Currently Out of Stock"}
              </span>
              <h3>{todaysSpecial.name}</h3>
              <p className="special-description">{todaysSpecial.description}</p>
              <div className="special-actions">
                <div className="special-price-row">
                  <div className="special-price">
                    <span className="price-value">{formatINR(toINR(todaysSpecial.pricePerKg))}</span>
                    <span className="price-unit">per kg</span>
                  </div>
                  <div className="product-qty-controls special-qty-controls">
                    <button
                      className="qty-btn"
                      onClick={() => updateQuantity(todaysSpecial.id, -0.5)}
                      disabled={!todaysSpecial.isInStock}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="qty-value">{(quantities[todaysSpecial.id] || 1).toFixed(1)} kg</span>
                    <button
                      className="qty-btn"
                      onClick={() => updateQuantity(todaysSpecial.id, 0.5)}
                      disabled={!todaysSpecial.isInStock}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  className="special-add-btn"
                  onClick={(e) => {
                    createRipple(e);
                    todaysSpecial.isInStock && addToCart(todaysSpecial);
                  }}
                  disabled={!todaysSpecial.isInStock}
                  id="special-add-btn"
                >
                  {todaysSpecial.isInStock ? "🛒 Add to Cart" : "Out of Stock"}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== PRODUCT CATALOG ===== */}
      <section className="section catalog-section" id="catalog">
        <div className="section-header animate-on-scroll">
          <h2>
            Our <span className="accent">Fresh Catch</span>
          </h2>
          <p>Handpicked daily from the Bay of Bengal. Every fish guaranteed fresh from the fisherman.</p>
          <div className="section-line" />
        </div>

        <div className="catalog-grid">
          {regularProducts.map((product, index) => (
            <div
              key={product.id}
              className="product-card animate-on-scroll"
              style={{ animationDelay: `${index * 0.1}s` }}
              id={`product-${product.id}`}
            >
              <div className="product-card-image">
                <Image
                  src={product.image || PRODUCT_IMAGES[product.id] || "/images/cod.png"}
                  alt={product.name}
                  fill
                  style={{ objectFit: "cover" }}
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  unoptimized
                />
                <span className={`product-stock-badge ${!product.isInStock ? "out-of-stock" : ""}`}>
                  <span className="dot" />
                  {product.isInStock ? `${product.stockKg} kg left` : "Out of stock"}
                </span>
              </div>
              <div className="product-card-body">
                <h3 className="product-card-name">{product.name}</h3>
                <p className="product-card-desc">{product.description}</p>
                <div className="product-card-footer">
                  <div className="product-price">
                    {formatINR(toINR(product.pricePerKg))} <span>/ kg</span>
                  </div>
                  <div className="product-qty-controls">
                    <button
                      className="qty-btn"
                      onClick={() => updateQuantity(product.id, -0.5)}
                      disabled={!product.isInStock}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="qty-value">{(quantities[product.id] || 1).toFixed(1)} kg</span>
                    <button
                      className="qty-btn"
                      onClick={() => updateQuantity(product.id, 0.5)}
                      disabled={!product.isInStock}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  className="add-to-cart-btn"
                  onClick={(e) => {
                    createRipple(e);
                    addToCart(product);
                  }}
                  disabled={!product.isInStock}
                  id={`add-${product.id}`}
                >
                  🛒 Add to Cart
                </button>
              </div>
            </div>
          ))}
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
          <h2>🛒 Your Cart {cart.length > 0 && `(${cart.length})`}</h2>
          <button className="cart-close-btn" onClick={() => setCartOpen(false)} aria-label="Close cart">
            ✕
          </button>
        </div>

        <div className="cart-body">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <span className="cart-empty-icon">🐠</span>
              <p>Your cart is empty</p>
              <span>Add some fresh fish from our catalog!</span>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.product.id} className="cart-item" id={`cart-item-${item.product.id}`}>
                <div className="cart-item-header">
                  <span className="cart-item-name">{item.product.name}</span>
                  <button
                    className="cart-item-remove"
                    onClick={() => removeFromCart(item.product.id)}
                    aria-label={`Remove ${item.product.name}`}
                  >
                    ✕ Remove
                  </button>
                </div>
                <div className="cart-item-details">
                  <div className="cart-item-qty-row">
                    <div className="product-qty-controls cart-qty-controls">
                      <button
                        className="qty-btn small"
                        onClick={() => updateCartItemQuantity(item.product.id, -0.5)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span className="qty-value">{item.quantityKg.toFixed(1)} kg</span>
                      <button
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
                <div className="cart-item-options">
                  <div className="toggle-group">
                    <span className="toggle-label">Processing</span>
                    <div className="toggle-switch">
                      <button
                        className={`toggle-option ${item.processingType === "whole" ? "active" : ""}`}
                        onClick={() => updateCartItemOption(item.product.id, "processingType", "whole")}
                      >
                        🐟 Whole
                      </button>
                      <button
                        className={`toggle-option ${item.processingType === "cut" ? "active" : ""}`}
                        onClick={() => updateCartItemOption(item.product.id, "processingType", "cut")}
                      >
                        🔪 Cut
                      </button>
                    </div>
                  </div>
                  <div className="toggle-group">
                    <span className="toggle-label">Packaging</span>
                    <div className="toggle-switch">
                      <button
                        className={`toggle-option ${item.packagingType === "ice" ? "active" : ""}`}
                        onClick={() => updateCartItemOption(item.product.id, "packagingType", "ice")}
                      >
                        🧊 Ice Pack
                      </button>
                      <button
                        className={`toggle-option ${item.packagingType === "normal" ? "active" : ""}`}
                        onClick={() => updateCartItemOption(item.product.id, "packagingType", "normal")}
                      >
                        📦 Normal
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-footer">
            {/* Delivery Area Searchable Selector */}
            <div className="delivery-area-select" ref={areaSelectRef}>
              <label htmlFor="delivery-area-input">
                Delivery Area <span style={{ color: "#ef4444" }}>*</span>
              </label>
              <div className="searchable-area-input-wrapper">
                <span className="search-area-icon">📍</span>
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
                            <span>➕ Use &quot;{areaSearchTerm.trim()}&quot; as Custom Area</span>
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
                            <span>📍 {othersArea.name}</span>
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
                      background: "#ffffff",
                      border: "1px solid #0277bd",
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
              <span className="info-icon">🕐</span>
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
                  <span>🔪 Cutting Charges</span>
                  <span>{formatINR(cuttingFee)}</span>
                </div>
              )}
              <div className="cart-summary-row">
                <span>{cart.length > 0 && cart.some(i => i.packagingType === "ice") ? "🧊 Ice Pack" : "📦 Normal Pack"} Packaging</span>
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
              <div className="cart-summary-row total">
                <span>Grand Total</span>
                <span className="summary-value">{formatINR(grandTotal)}</span>
              </div>
            </div>

            {/* Checkout Form */}
            {!checkoutMode ? (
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
                  <select
                    id="payment-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="Cash on Delivery">💵 Cash on Delivery</option>
                    <option value="PhonePe">🟣 PhonePe</option>
                    <option value="Google Pay">🔵 Google Pay</option>
                  </select>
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
                  <p style={{ fontSize: "0.825rem", color: "#f59e0b", margin: "0.25rem 0 0.75rem", textAlign: "center" }}>
                    ⚠️ Please fill in all required fields (*) to place your order.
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
                  {orderPlacing ? "Placing Order..." : `🎣 Place Order — ${formatINR(grandTotal)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* ===== ORDER SUCCESS MODAL ===== */}
      {orderSuccess && (
        <div className="success-overlay" id="success-modal">
          <div className="success-modal">
            <div className="success-icon-badge-container">
              <div className="success-icon-halo" />
              <div className="success-icon-circle">
                <span>🌊</span>
                <span className="success-check-badge">✅</span>
              </div>
            </div>
            <h3 className="success-title">Thank You for Your Order! 🙏</h3>
            <p className="success-subtitle">
              Your fresh catch order has been successfully placed and received by our admin team at Jaalari Peta.
            </p>
            
            <div className="success-details-box">
              <div className="success-order-pill">Order #{orderSuccess.orderId}</div>
              <div className="success-total-row">
                <span className="success-total-label">Grand Total:</span>
                <span className="success-total-value">{formatINR(orderSuccess.total)}</span>
              </div>
            </div>

            <p className="success-callout">
              📞 We will call you shortly to verify your delivery location & confirmed arrival time.
            </p>

            <div className="success-actions-group">
              <a
                href={orderSuccess.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="success-whatsapp-btn"
              >
                💬 Send via WhatsApp (Optional)
              </a>
              <button
                className="success-close-btn"
                onClick={() => {
                  setOrderSuccess(null);
                  setCartOpen(false);
                }}
                id="success-close-btn"
              >
                Close & Continue Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== FOOTER ===== */}
      <footer className="footer" id="footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="footer-logo">
              <Image
                src="/images/fish.png"
                alt="Fish From Fisherman Logo"
                width={36}
                height={36}
                className="footer-logo-img"
              />
              <span className="footer-logo-text">
                FISH FROM <span>FISHERMAN</span>
              </span>
            </div>
            <p>
              Fresh fish delivered daily directly from Jaalari Peta. We bring the freshest catch
              of the Bay of Bengal straight to your kitchen with same-day delivery across Vizag.
            </p>
          </div>
          <div className="footer-section">
            <h4>Contact Us</h4>
            <ul>
              <li><a href="tel:+917569725147">📞 +91 75697 25147</a></li>
              <li><a href="mailto:pydirajuchinthapalli6@gmail.com">📧 pydirajuchinthapalli6@gmail.com</a></li>
              <li><a href="#">📍 Jaalari Peta, Visakhapatnam</a></li>
              <li><a href="https://wa.me/917569725147" target="_blank" rel="noopener noreferrer">💬 WhatsApp Order</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Fish From Fisherman. All rights reserved.</span>
          <span>Powered by the Bay of Bengal 🌊</span>
        </div>
      </footer>

      {/* ===== TOAST NOTIFICATION ===== */}
      <div className={`toast ${toast.show ? "show" : ""}`} role="status" aria-live="polite">
        <span className="toast-icon">✅</span>
        {toast.message}
      </div>
    </>
  );
}
