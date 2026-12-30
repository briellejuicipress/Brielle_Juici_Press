import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: true },
      { source: "/menu", destination: "/products", permanent: true },
      { source: "/catalog", destination: "/products", permanent: true },
      { source: "/catalog/:slug", destination: "/products", permanent: true },
      { source: "/order", destination: "/delivery", permanent: true },
      {
        source: "/admin",
        destination: "https://brielle-juici-press.vercel.app/admin/login",
        permanent: false,
      },
      {
        source: "/admin/login",
        destination: "https://brielle-juici-press.vercel.app/admin/login",
        permanent: false,
      },
      {
        source: "/admin/:path*",
        destination: "https://brielle-juici-press.vercel.app/admin/:path*",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
