// Puerta pública de los chats. Un navegador solo entra desde los sitios que la empresa autorizó.
import { z } from 'zod';
import { chatPublico, escribirChat, leerChat } from '../../../../../lib/chat.js';
import { Aviso } from '../../../../../lib/seguridad.js';
import { ipDe, urlPanel } from '../../../../../lib/sesion.js';
const FORMAS = { config: z.object({}), leer: z.object({ llave: z.string().max(100), desde: z.string().regex(/^\d{1,15}$/).default('0') }), escribir: z.object({ llave: z.string().max(100).optional(), texto: z.string().trim().max(1000).optional(), nombre: z.string().trim().max(80).optional(), rapida: z.number().int().min(0).max(20).optional() }) };
const desde = (p) => p.headers.get('origin'), propio = (o) => o === new URL(urlPanel()).origin;
const dar = (o, status, origen) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store', Vary: 'Origin', ...(origen ? { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST' } : {}) } });
async function atender(p, params, previa) {
  let o = null;
  try {
    const { id, accion } = await params, de = desde(p), c = await chatPublico(id); if (!Object.hasOwn(FORMAS, accion)) return dar({ error: 'No existe.' }, 404);
    if (de && !propio(de) && !c.config.sitios.includes(de)) return dar({ error: 'Este sitio no está autorizado para usar el chat.' }, 403); o = de; if (previa) return dar({}, 200, o);
    const crudo = await p.text(); if (crudo.length > 8000) return dar({ error: 'Es demasiado largo.' }, 413, o); let j; try { j = JSON.parse(crudo || '{}'); } catch { j = null; } const d = FORMAS[accion].safeParse(j); if (!d.success) return dar({ error: 'Los datos no son válidos.' }, 400, o);
    return dar(accion === 'config' ? c.ver : accion === 'leer' ? await leerChat(c, d.data) : await escribirChat(c, d.data, { ip: ipDe(p.headers), sitio: (() => { try { return new URL(p.headers.get('x-sitio') || de || '').host.slice(0, 120); } catch { return ''; } })() }), 200, o);
  } catch (e) { if (e instanceof Aviso) return dar({ error: e.message }, e.codigo, o); console.error(e); return dar({ error: 'Algo falló.' }, 500, o); }
}
export const POST = (p, { params }) => atender(p, params);
export const OPTIONS = (p, { params }) => atender(p, params, true);
