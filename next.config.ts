import path from "node:path";
import type { NextConfig } from "next";

const produccion = process.env.NODE_ENV === "production";

/**
 * Cabeceras de seguridad para todas las páginas. Next pone scripts y estilos en línea, por eso
 * 'unsafe-inline'; lo importante: nada se carga de otros sitios, nadie puede meter PC Coca dentro
 * de otra página (frame-ancestors) y los formularios solo se envían a la propia app.
 * En desarrollo no va la CSP: el recargado en caliente de Next necesita eval.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const CABECERAS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(produccion
    ? [
        { key: "Content-Security-Policy", value: CSP },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // La imagen Docker (Dockerfile) arma la versión "standalone": solo lo necesario para correr.
  output: process.env.STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: CABECERAS }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Fija la raíz en esta carpeta aunque haya otro package-lock.json más arriba.
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
