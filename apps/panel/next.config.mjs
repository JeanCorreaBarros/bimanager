import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  outputFileTracingRoot: raiz,
  turbopack: { root: raiz },
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'nodemailer', '@electric-sql/pglite'],
  // La base de prueba nunca viaja a la imagen de producción.
  outputFileTracingExcludes: { '/*': ['node_modules/@electric-sql/**'] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    ] }];
  },
};
