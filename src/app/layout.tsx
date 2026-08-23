import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fish From Fisherman — Fresh Fish Delivered from Jaalari Peta",
  description:
    "Order the freshest fish caught daily from Jaalari Peta, Visakhapatnam. Same-day delivery across Vizag. Fresh Tuna, Salmon, Red Snapper, Prawns & more — delivered to your doorstep with ice-packed freshness.",
  keywords: [
    "Jaalari Peta fish delivery",
    "Vizag fish delivery",
    "fresh fish Visakhapatnam",
    "fish order online Vizag",
    "same day fish delivery",
    "Bay of Bengal fresh catch",
    "Fish From Fisherman",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
