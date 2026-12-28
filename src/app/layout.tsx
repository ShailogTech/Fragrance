import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LazyToaster } from "@/components/LazyToaster";
import { WhatsAppEngagement } from "@/components/WhatsAppEngagement";
import { StorefrontTransitions } from "@/components/StorefrontTransitions";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter-latin",
  weight: "100 900",
  display: "swap",
});

const rupee = localFont({
  src: "./fonts/inter-rupee.woff2",
  variable: "--font-rupee",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
});

const dmSans = localFont({
  src: [{ path: './fonts/dm-sans-regular.ttf', weight: '400' }, { path: './fonts/dm-sans-bold.ttf', weight: '700' }],
  variable: '--font-dm-sans', display: 'swap', preload: false,
});

// Display type used throughout the storefront.
const playfairDisplay = localFont({
  src: [
    { path: "./fonts/playfair-latin.woff2", style: "normal", weight: "400 900" },
    { path: "./fonts/playfair-latin-italic.woff2", style: "italic", weight: "400 900" },
  ],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Agarbathi, Sambrani Cups & Pooja Essentials | Shri Fragrance",
    template: "%s | Shri Fragrance",
  },
  description:
    "Agarbathi, sambrani cups and combo packs for daily pooja, festivals and gifting, by Shri Fragrance of Salem, Tamil Nadu. Jasmine, sandal, rose, champa and more.",
  // No canonical here: every page would inherit it and point at the home page.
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
    siteName: SITE_NAME,
    locale: "en_IN",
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
    <html lang="en-IN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${rupee.variable} ${playfairDisplay.variable} ${dmSans.variable} antialiased bg-background text-foreground`}
      >
        <AnalyticsTracker />
        <StorefrontTransitions />
        {children}
        <WhatsAppEngagement />
        <LazyToaster />
      </body>
    </html>
  );
}
