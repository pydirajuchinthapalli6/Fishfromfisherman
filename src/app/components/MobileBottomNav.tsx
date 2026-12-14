"use client";

import React from "react";

export type MobileBottomNavTab = "home" | "products" | "category" | "delivery";

interface MobileBottomNavProps {
  activeTab: MobileBottomNavTab;
  categoryOpen?: boolean;
  cartCount?: number;
  onSelectHome: () => void;
  onSelectProducts: () => void;
  onSelectCategory: () => void;
  onSelectDelivery: () => void;
  onOpenCart?: () => void;
}

export default function MobileBottomNav({
  activeTab,
  categoryOpen = false,
  cartCount = 0,
  onSelectHome,
  onSelectProducts,
  onSelectCategory,
  onSelectDelivery,
  onOpenCart,
}: MobileBottomNavProps) {
  const effectiveTab: MobileBottomNavTab = categoryOpen ? "category" : activeTab;

  const items: Array<{
    id: MobileBottomNavTab;
    label: string;
    onClick: () => void;
    ariaExpanded?: boolean;
    icon: (isActive: boolean) => React.ReactNode;
  }> = [
    {
      id: "home",
      label: "Home",
      onClick: onSelectHome,
      icon: (isActive) => (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={isActive ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={isActive ? "1.8" : "1.75"}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      ),
    },
    {
      id: "products",
      label: "Products",
      onClick: onSelectProducts,
      icon: (isActive) => (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? "2" : "1.75"}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 10l2-5h10l2 5" />
          <path d="M4 10h16l-1.4 9.2a1.6 1.6 0 0 1-1.6 1.3H7a1.6 1.6 0 0 1-1.6-1.3L4 10z" />
          <path d="M9.5 14v3" />
          <path d="M14.5 14v3" />
        </svg>
      ),
    },
    {
      id: "category",
      label: "Category",
      onClick: onSelectCategory,
      ariaExpanded: categoryOpen,
      icon: (isActive) => (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill={isActive ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
        </svg>
      ),
    },
    {
      id: "delivery",
      label: "Delivery",
      onClick: onSelectDelivery,
      icon: (isActive) => (
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={isActive ? "2" : "1.75"}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 6h11v9H3z" />
          <path d="M14 9h4.2l2.8 3.2V15h-7V9z" />
          <circle cx="7.5" cy="17.5" r="2" />
          <circle cx="17.5" cy="17.5" r="2" />
        </svg>
      ),
    },
  ];

  return (
    <nav
      className={`mobile-bottom-nav ${cartCount > 0 ? "has-cart" : ""}`}
      aria-label="Mobile quick navigation"
    >
      {items.map((item) => {
        const isActive = effectiveTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-bottom-nav-item ${isActive ? "active" : ""}`}
            onClick={item.onClick}
            aria-current={isActive ? "page" : undefined}
            aria-expanded={item.ariaExpanded}
          >
            <span className="mobile-bottom-nav-indicator" aria-hidden="true" />
            <span className="mobile-bottom-nav-icon">{item.icon(isActive)}</span>
            <span className="mobile-bottom-nav-label">{item.label}</span>
          </button>
        );
      })}

      {cartCount > 0 && onOpenCart && (
        <button
          type="button"
          className="mobile-bottom-nav-cart-box"
          onClick={onOpenCart}
          aria-label={`View cart with ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span className="mobile-bottom-nav-cart-count">{cartCount > 99 ? "99+" : cartCount}</span>
        </button>
      )}
    </nav>
  );
}
