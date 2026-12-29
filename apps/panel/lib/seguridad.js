import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derivar = promisify(scrypt), COSTO = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Error con un texto pensado para mostrarse a la persona. */
export class Aviso extends Error { constructor(m, codigo = 400, extra = {}) { super(m); this.codigo = codigo; this.extra = extra; } }

export const huella = (t) => createHash('sha256').update(String(t)).digest('hex');
export const llave = () => randomBytes(32).toString('base64url');

export function revisarClave(c) {
  if (typeof c !== 'string' || c.length < 10) throw new Aviso('La contraseña debe tener al menos 10 caracteres.');
  if (c.length > 200) throw new Aviso('La contraseña es demasiado larga.');
  if (new Set(c).size < 5) throw new Aviso('La contraseña es muy fácil de adivinar. Mezcla más letras o números.');
}
export async function cifrarClave(c) {
  const sal = randomBytes(16); return `s1$${sal.toString('base64url')}$${(await derivar(c.normalize('NFKC'), sal, 32, COSTO)).toString('base64url')}`;
}
const FALSA = `s1$${Buffer.alloc(16).toString('base64url')}$${Buffer.alloc(32).toString('base64url')}`;
/** Tarda lo mismo exista o no la persona, para no revelar qué correos tienen cuenta. */
export async function comprobarClave(c, guardada) {
  const [, sal, h] = (guardada || FALSA).split('$'), esperado = Buffer.from(h, 'base64url');
  const dado = await derivar(String(c).slice(0, 200).normalize('NFKC'), Buffer.from(sal, 'base64url'), 32, COSTO);
  return timingSafeEqual(dado, esperado) && !!guardada;
}

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin I, L, O, 0 ni 1, que se confunden
export function crearCodigo(nombre) {
  const p = nombre.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'EMPRE';
  return `${p}-${Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join('')}`;
}
export const limpiarCodigo = (c) => String(c || '').trim().toUpperCase().slice(0, 20);
export const limpiarCorreo = (c) => String(c || '').trim().toLowerCase().slice(0, 200);
export function correoValido(c) { const v = limpiarCorreo(c); if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(v)) throw new Aviso('Escribe un correo válido.'); return v; }
export function texto(v, campo, max = 120, min = 1) {
  const s = String(v ?? '').trim(); if (s.length < min) throw new Aviso(`Falta ${campo}.`); if (s.length > max) throw new Aviso(`Es muy largo: ${campo}.`); return s;
}
