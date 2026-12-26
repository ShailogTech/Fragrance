/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";

// Only cache public assets aggressively in production. In development,
// `immutable` JS chunks make the browser reuse stale client bundles after
// code changes, which causes React hydration mismatches and blocks HMR.
const publicAssetHeaders = isProd
  ? [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }]
  : [{ key: "Cache-Control", value: "no-store" }];

const nextConfig = {
  // Allow LAN mobile testing (e.g. http://10.1.40.80:3000) to load Next.js dev resources & HMR.
  allowedDevOrigins: ["10.1.40.80", "localhost", "127.0.0.1"],

  // The deploy watcher (scripts/deploy-watch.mjs) builds into .next-new and
  // swaps it in only after a successful build, so a broken build can never
  // take down the serving .next directory.
  distDir: process.env.NEXT_DIST_DIR || ".next",

  // Type-check only the candidate build, never stale serving route validators.
  typescript: {
    tsconfigPath: process.env.NEXT_DIST_DIR === ".next-new" ? "tsconfig.deploy.json" : "tsconfig.json",
  },

  // Don't advertise the framework version in responses.
  poweredByHeader: false,

  // Enable React strict mode for better development experience
  reactStrictMode: true,

  // Baseline security headers on every response. A strict CSP is
  // deliberately NOT set here: the app renders inline <style> blocks and
  // loads Google Fonts, so a CSP needs careful tuning — add one only with
  // a report-only rollout first.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          // Harmless over plain HTTP (browsers ignore it); protects all
          // HTTPS deployments (IIS/Nginx/Caddy TLS termination).
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
        ],
      },
      // Cache static assets aggressively (production only)
      {
        source: "/images/:path*",
        headers: publicAssetHeaders,
      },
      {
        source: "/assets/:path*",
        headers: publicAssetHeaders,
      },
      {
        source: "/videos/:path*",
        headers: publicAssetHeaders,
      },
      {
        source: "/fonts/:path*",
        headers: publicAssetHeaders,
      },
      {
        // Hero Section Manager uploads use unique random file names, so a
        // replaced image always gets a new URL and can be cached hard.
        source: "/uploads/hero/:path*",
        headers: publicAssetHeaders,
      },
      // NOTE: Do not override Cache-Control for /_next/static or /_next/image.
      // Next.js already sets the correct caching per environment; forcing
      // `immutable` in dev serves stale HMR chunks and breaks hydration.
    ];
  },

  // Image optimization configuration
  images: {
    // Enable modern formats
    formats: ["image/avif", "image/webp"],
    
    // Configure allowed quality values
    qualities: [75, 85, 90],
    
    // Device widths for responsive images
    deviceSizes: [420, 640, 768, 1024, 1280, 1536, 1920],
    
    // Image widths for responsive images
    imageSizes: [48, 64, 96, 128, 192, 256, 320],
    
    // Enable loader for local images
    loader: "default",
    
    // Minimum cache TTL (seconds)
    minimumCacheTTL: 31536000,
    
    // Allow local images
    remotePatterns: [
      { protocol: "https", hostname: "placehold.co" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
    
    // Dangerously allow SVG (if needed)
    dangerouslyAllowSVG: false,
    
    // Content Security Policy for images
    contentSecurityPolicy: "default-src 'self'; img-src 'self' data: https:;",
  },

  // Experimental features for better performance
  experimental: {
    // The Hero Section Manager uploads background videos up to 30 MB. The
    // proxy buffers request bodies (default limit 10 MB), so allow the 32 MB
    // multipart ceiling enforced by /api/admin/hero/media itself.
    proxyClientMaxBodySize: "33mb",

    // Optimize package imports
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-icons",
      "@radix-ui/react-slot",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "@radix-ui/react-tooltip",
      "@radix-ui/react-popover",
      "@radix-ui/react-hover-card",
      "@radix-ui/react-scroll-area",
      "@radix-ui/react-separator",
      "@radix-ui/react-label",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-radio-group",
      "@radix-ui/react-switch",
      "@radix-ui/react-slider",
      "@radix-ui/react-progress",
      "@radix-ui/react-avatar",
      "@radix-ui/react-badge",
      "@radix-ui/react-toast",
      "@radix-ui/react-alert-dialog",
      "@radix-ui/react-collapsible",
      "@radix-ui/react-context-menu",
      "@radix-ui/react-hover-card",
      "@radix-ui/react-menubar",
      "@radix-ui/react-navigation-menu",
      "@radix-ui/react-pagination",
      "@radix-ui/react-resizable-panels",
      "@radix-ui/react-toggle",
      "@radix-ui/react-toggle-group",
      "@radix-ui/react-aspect-ratio",
      "@radix-ui/react-accordion",
    ],
  },

  // Compiler options
  compiler: {
    // Keep errors and warnings: server failures are reported through them.
    removeConsole: isProd && { exclude: ["error", "warn"] },
  },
};

export default nextConfig;
