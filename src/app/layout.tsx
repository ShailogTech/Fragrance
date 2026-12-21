import type { Metadata } from "next";
import { Inter, Geist_Mono, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { WhatsAppEngagement } from "@/components/WhatsAppEngagement";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";

const inter = Inter({
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://shrifragrance.in"),
  title: {
    default: "Shri Fragrance - Sacred South Indian Agarbathi & Pooja Essentials",
    template: "%s | Shri Fragrance",
  },
  description:
    "Premium handcrafted agarbathi, sambrani cups, and traditional pooja essentials inspired by South Indian temples. Sandalwood, jasmine, nag champa and more.",
  keywords: [
    "shri fragrance",
    "agarbathi",
    "incense",
    "sambrani",
    "pooja",
    "south indian",
    "temple",
    "sandalwood",
    "jasmine",
  ],
  authors: [{ name: "Shri Fragrance" }],
  alternates: { canonical: "https://shrifragrance.in/" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
    apple: ["/apple-touch-icon.png"],
  },
  openGraph: {
    type: "website",
    url: "https://shrifragrance.in/",
    siteName: "Shri Fragrance",
    title: "Shri Fragrance - Sacred South Indian Agarbathi & Pooja Essentials",
    description:
      "Premium handcrafted agarbathi, sambrani cups, and traditional pooja essentials inspired by South Indian temples.",
    images: [
      {
        url: "/icon-512x512.png",
        width: 512,
        height: 512,
        alt: "Shri Fragrance Official Logo",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${geistMono.variable} ${playfairDisplay.variable} antialiased bg-background text-foreground`}
      >
        <AnalyticsTracker />
        {children}
        <WhatsAppEngagement />
        <Toaster />
      </body>
    </html>
  );
}
