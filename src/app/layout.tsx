import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bella Ciao SeaFooods — Fresh Seafood Delivered from Fishing Harbour",
  description:
    "Order the freshest seafood caught daily directly from Visakhapatnam Fishing Harbour. Same-day delivery across Vizag. Fresh Fish, Prawns, Crabs & more — delivered to your doorstep with ice-packed freshness from Bella Ciao SeaFooods.",
  keywords: [
    "Bella Ciao SeaFooods",
    "Bella Ciao Seafoods",
    "Fishing Harbour fish delivery",
    "Vizag seafood delivery",
    "fresh fish Visakhapatnam",
    "seafood order online Vizag",
    "same day fish delivery",
    "Bay of Bengal fresh catch",
    "BELLA CIAO SEAFOOODS",
  ],
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/images/bella_ciao_round.png", type: "image/png" },
    ],
    apple: [
      { url: "/images/bella_ciao_round.png", type: "image/png" },
    ],
  },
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
