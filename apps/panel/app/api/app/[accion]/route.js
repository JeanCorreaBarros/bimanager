// Puerta de la app de escritorio. Cada pedido lleva su llave; si la empresa está desactivada responde bloqueada: true.
import { z } from 'zod';
import * as n from '../../../../lib/negocio.js';
import { Aviso } from '../../../../lib/seguridad.js';
import { ipDe } from '../../../../lib/sesion.js';
const t = (max, min = 0) => z.string().trim().min(min).max(max), senal = z.enum(['conectado', 'falta', 'error']).optional(), meta = z.tuple([z.number().int().min(0).max(9999), z.number().int().min(0).max(9999)]).optional();
const externo = t(80, 1);
const FORMAS = {
  entrar: z.object({ codigo: t(20, 1), correo: t(200, 1), clave: z.string().min(1).max(200), marca: t(200, 16), equipo: t(80, 1) }),
  latido: z.object({ claude: senal, correo: senal, voz: senal }),
  tomar: z.object({}), aprobadas: z.object({}), salir: z.object({}),
  terminar: z.object({ id: z.union([z.string(), z.number()]).transform(String), estado: z.enum(['hecha', 'fallo']), resultado: t(2000) }),
  enviada: z.object({ externo }),
  sincronizar: z.object({
    clientes: z.array(z.object({ externo, nombre: t(200, 1), ciudad: t(80).default('Sin confirmar'), sector: t(120).default('Sin confirmar'), estado: z.enum(['por_contactar', 'contactada', 'respondio', 'con_reunion', 'ganada', 'descartada', 'no_contactar']), ultimoContacto: z.iso.datetime().nullable().default(null), sigue: t(200).default('') })).max(200).default([]),
    piezas: z.array(z.object({ externo, clienteExterno: t(80).nullable().default(null), tipo: z.enum(['mensaje', 'contenido']), titulo: t(200, 1), detalle: t(200).default(''), asunto: t(200).default(''), cuerpo: t(5000, 1) })).max(100).default([]),
    resumen: z.object({ nuevas: meta, mensajes: meta, reels: meta, reuniones: meta }).nullable().default(null),
  }),
};
const HACER = {
  latido: (s, d) => n.latido(s, d),
  tomar: async (s) => ({ orden: await n.tomarOrden(s) }),
  terminar: async (s, d) => { await n.terminarOrden(s, d); },
  sincronizar: async (s, d) => { await n.sincronizar(s, d); },
  aprobadas: async (s) => ({ piezas: await n.aprobadas(s) }),
  enviada: async (s, d) => { await n.marcarEnviada(s, d.externo); },
  salir: async (s) => { await n.salirApp(s); },
};
const LIBRES = new Set(['latido', 'salir']), MAX = 2_000_000, dar = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(p, { params }) {
  try {
    const { accion } = await params; if (!Object.hasOwn(FORMAS, accion)) return dar({ error: 'No existe.' }, 404);
    if (Number(p.headers.get('content-length')) > MAX) return dar({ error: 'Es demasiado grande.' }, 413);
    // La llave se comprueba antes de leer los datos.
    const s = accion === 'entrar' ? null : await n.deApp((p.headers.get('authorization') || '').replace(/^Bearer /, ''), !LIBRES.has(accion));
    const crudo = await p.text(); if (crudo.length > MAX) return dar({ error: 'Es demasiado grande.' }, 413);
    let j; try { j = JSON.parse(crudo || '{}'); } catch { return dar({ error: 'Los datos no son válidos.' }, 400); }
    const d = FORMAS[accion].safeParse(j); if (!d.success) return dar({ error: 'Los datos no son válidos.', campos: d.error.issues.slice(0, 5).map((i) => i.path.join('.')) }, 400);
    return dar((s ? await HACER[accion](s, d.data) : await n.entrarApp({ ...d.data, ip: ipDe(p.headers) })) ?? { ok: true });
  } catch (e) { if (e instanceof Aviso) return dar({ error: e.message, ...e.extra }, e.codigo); console.error(e); return dar({ error: 'Algo falló.' }, 500); }
}
