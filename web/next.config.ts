import path from "node:path";
import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
/* 'unsafe-inline' en los scripts: Next los escribe dentro de páginas ya compiladas, que no pueden llevar una clave por visita. Aun así, nada puede cargarse de otro sitio ni enviarse a él. */
const policy = (extra = "") => [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${extra}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}${extra}`, "media-src 'self' blob:", "worker-src 'self' blob:", "frame-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'",
].join("; ");
const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Content-Security-Policy", value: policy() },
];

const config: NextConfig = {
  devIndicators: false,
  // Las pruebas usan su propia carpeta para no molestar a npm run dev.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@electric-sql/pglite", "nodemailer", "pg"],
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: { root: path.resolve(__dirname) },
  experimental: { optimizePackageImports: ["react-icons/lu", "react-icons/fa6"] },
  headers: async () => [
    { source: "/:path*", headers },
    // Se abre en el Chromecast y necesita la biblioteca de Google.
    { source: "/cast.html", headers: [{ key: "Content-Security-Policy", value: policy(" https://www.gstatic.com") }] },
  ],
  // Una sola dirección para todo el mundo.
  redirects: async () => [{ source: "/:path*", has: [{ type: "host", value: "browscreen.*\\.vercel\\.app" }], destination: "https://browscreen.app/:path*", permanent: true }],
};

export default config;
