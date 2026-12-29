import { cookies } from 'next/headers';
import * as n from '../../lib/negocio.js';
import { nombreCookie } from '../../lib/sesion.js';
export async function POST(p) {
  const o = p.headers.get('sec-fetch-site'); if (o && o !== 'same-origin') return new Response(null, { status: 403 });
  const c = await cookies(), k = nombreCookie(), a = (await n.deSesion(c.get(k)?.value))?.maestro ? '/master' : '/entrar'; await n.salir(c.get(k)?.value); c.set(k, '', { path: '/', maxAge: 0, httpOnly: true, secure: k.startsWith('__Host-'), sameSite: 'lax' });
  return new Response(null, { status: 303, headers: { Location: a } });
}
