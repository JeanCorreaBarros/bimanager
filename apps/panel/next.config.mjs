import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  outputFileTracingRoot: raiz,
  turbopack: { root: raiz },
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: '6mb' } }, // documentos del chat, hasta 5 MB
  serverExternalPackages: ['pg', 'nodemailer', 'unpdf', '@electric-sql/pglite'],
  // La base de prueba nunca viaja a la imagen de producción.
  outputFileTracingExcludes: { '/*': ['node_modules/@electric-sql/**'] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    ] },
    // La ventana de chat es lo único que se puede mostrar dentro de otra web; ella misma dice en cuáles.
    { source: '/((?!chat/).*)', headers: [{ key: 'X-Frame-Options', value: 'DENY' }, { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" }] }];
  },
};
