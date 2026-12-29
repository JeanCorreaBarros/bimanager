import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import * as n from './negocio.js';
import { Aviso } from './seguridad.js';
const segura = () => process.env.NODE_ENV === 'production' && process.env.PANEL_PRUEBA !== '1';
export const nombreCookie = () => (segura() ? '__Host-panel' : 'panel');
export const llaveWeb = async () => (await cookies()).get(nombreCookie())?.value;
export const quien = cache(async () => n.deSesion(await llaveWeb()));
export async function guardarSesion(llave, dias) { (await cookies()).set(nombreCookie(), llave, { httpOnly: true, secure: segura(), sameSite: 'lax', path: '/', maxAge: dias * 86400 }); }
/** La última dirección de la lista la escribe el proxy de EasyPanel; las anteriores las puede inventar el visitante. */
export const ipDe = (h) => (h.get('x-forwarded-for') || '').split(',').pop().trim() || 'local';
export const ip = async () => ipDe(await headers());
export async function maestro() { const yo = await quien(); if (!yo) redirect('/master'); if (!yo.maestro) notFound(); return yo; }
/** Cada persona solo entra a su empresa. El ID de la dirección tiene que ser el suyo. */
export async function deEmpresa(params) { const yo = await quien(); if (!yo) redirect('/entrar'); if ((await params).codigo !== yo.codigo) notFound(); return yo; }
/** Ejecuta una acción y convierte los avisos en texto; los fallos internos no se muestran. */
export async function intentar(fn) {
  try { return await fn(); } catch (e) { if (e instanceof Aviso) return { error: e.message }; if (e?.digest) throw e; console.error(e); return { error: 'Algo falló. Inténtalo otra vez.' }; }
}
export function urlPanel() { const u = process.env.PANEL_URL; if (!u) throw new Error('Falta PANEL_URL.'); return u.replace(/\/+$/, ''); }
