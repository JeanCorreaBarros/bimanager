// Conexión con la base. En producción, PostgreSQL. La base de prueba solo se usa si se pide con PANEL_PRUEBA=1.
import { ESQUEMA } from './esquema.js';

export const esPrueba = () => process.env.PANEL_PRUEBA === '1' && !process.env.DATABASE_URL;

async function abrirPostgres() {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 10000 });
  pool.on('error', (e) => console.error('Base de datos:', e.message));
  const tx = async (fn) => {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query('COMMIT'); return r; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
  };
  await tx(async (q) => { await q('SELECT pg_advisory_xact_lock(7252026)'); await q(ESQUEMA); });
  return { q: async (s, p) => (await pool.query(s, p)).rows, tx, cerrar: () => pool.end() };
}
async function abrirPrueba() {
  const { PGlite } = await import('@electric-sql/pglite');
  const b = await PGlite.create(process.env.PANEL_PRUEBA_CARPETA || 'memory://');
  await b.exec(ESQUEMA);
  const db = { q: async (s, p) => (await b.query(s, p)).rows, tx: (fn) => b.transaction((t) => fn(async (s, p) => (await t.query(s, p)).rows)), cerrar: () => b.close() };
  if (process.env.PANEL_SEMILLA === '1') await (await import('./semilla.js')).sembrar(db);
  return db;
}
/** Una sola conexión por proceso. Si falla al abrir, el siguiente pedido lo vuelve a intentar. */
export function base() {
  if (!globalThis.__base) {
    if (!process.env.DATABASE_URL && !esPrueba()) throw new Error('Falta DATABASE_URL.');
    globalThis.__base = (process.env.DATABASE_URL ? abrirPostgres() : abrirPrueba()).catch((e) => { globalThis.__base = null; throw e; });
  }
  return globalThis.__base;
}
export const q = async (s, p) => (await base()).q(s, p);
export const uno = async (s, p) => (await q(s, p))[0] || null;
export const tx = async (fn) => (await base()).tx(fn);
