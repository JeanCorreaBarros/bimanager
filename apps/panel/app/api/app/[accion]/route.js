// Puerta de la app de escritorio. Cada pedido lleva su llave; si la empresa está desactivada responde bloqueada: true.
import { z } from 'zod';
import * as n from '../../../../lib/negocio.js';
import { disenoApp, guardarFuncion, guardarSitio, informes } from '../../../../lib/diseno.js';
import { borradorChat, soltarChat, tomarChat } from '../../../../lib/chat.js';
import { clavesConexion } from '../../../../lib/flujo.js';
import { claveIa } from '../../../../lib/trabajo.js';
import { planDe, seVe } from '../../../../lib/planes.js';
import { Aviso, huella } from '../../../../lib/seguridad.js';
import { ipDe } from '../../../../lib/sesion.js';
const t = (max, min = 0) => z.string().trim().min(min).max(max), senal = z.enum(['conectado', 'falta', 'error']).optional(), meta = z.tuple([z.number().int().min(0).max(9999), z.number().int().min(0).max(9999)]).optional();
const gasto = { entrada: z.number().int().min(0).max(1e12), salida: z.number().int().min(0).max(1e12), memoria: z.number().int().min(0).max(1e12), llamadas: z.number().int().min(0).max(1e6) };
const externo = t(80, 1), base = z.string().regex(/^[0-9a-f]{12}$/), marca = z.string().regex(/^[0-9a-f]{64}$/);
const FORMAS = {
  entrar: z.object({ codigo: t(20, 1), correo: t(200, 1), clave: z.string().min(1).max(200), marca: t(200, 16), equipo: t(80, 1), tipo: z.enum(['escritorio', 'movil']).default('escritorio') }),
  latido: z.object({ copia: z.boolean().optional(), claude: senal, correo: senal, voz: senal }),
  diseno: z.object({}), informes: z.object({}),
  sitio: z.object({ url: t(300, 8), que: t(300, 3), claves: z.array(t(20, 2)).max(40), antes: z.object({ url: t(300, 8), que: t(300, 3) }).nullable().default(null) }),
  aprender: z.object({ clave: t(20, 2), nombre: t(80, 3), para: t(300).default(''), pasos: z.array(z.record(z.string(), z.unknown())).min(1).max(60) }), // el detalle de cada paso lo revisa guardarFuncion
  tomar: z.object({}), claveia: z.object({}), conexiones: z.object({}), aprobadas: z.object({}), salir: z.object({}),
  terminar: z.object({ id: z.union([z.string(), z.number()]).transform(String), estado: z.enum(['hecha', 'fallo']), resultado: t(2000) }),
  enviada: z.object({ externo }),
  contactos: z.object({ base, lista: z.array(z.object({ huella: marca, baja: z.boolean() })).max(500) }),
  salida: z.object({ base, externo, huellas: z.array(marca).min(1).max(4), dia: z.iso.date(), limite: z.number().int().min(1).max(1000), cuenta: z.boolean() }),
  tomarchat: z.object({}), borradorchat: z.object({ id: z.uuid(), texto: t(2000), falta: t(500).default('') }), soltarchat: z.object({ id: z.uuid() }),
  oficina: z.object({}), clientes: z.object({ buscar: t(80).default('') }), piezas: z.object({}), ordenes: z.object({}),
  ordenar: z.object({ texto: t(1000, 3) }), cancelar: z.object({ id: t(15, 1) }),
  decidir: z.object({ id: t(15, 1), aprobar: z.boolean(), asunto: t(200).default(''), cuerpo: z.string().max(5000).default(''), leido: z.object({ asunto: z.string().max(5000), cuerpo: z.string().max(6000) }).optional() }),
  sincronizar: z.object({
    clientes: z.array(z.object({ externo, nombre: t(200, 1), ciudad: t(80).default('Sin confirmar'), sector: t(120).default('Sin confirmar'), estado: z.enum(['por_contactar', 'contactada', 'respondio', 'con_reunion', 'ganada', 'descartada', 'no_contactar']), ultimoContacto: z.iso.datetime().nullable().default(null), sigue: t(200).default('') })).max(200).default([]),
    piezas: z.array(z.object({ externo, clienteExterno: t(80).nullable().default(null), tipo: z.enum(['mensaje', 'contenido']), titulo: t(200, 1), detalle: t(200).default(''), asunto: t(200).default(''), cuerpo: t(5000, 1) })).max(100).default([]),
    agentes: z.array(z.object({ clave: t(40, 1), nombre: t(80, 1), oficio: t(200).default(''), estado: z.enum(['trabajando', 'libre', 'pausa']), tarea: t(300).default(''), avance: z.number().int().min(0).max(100).nullable().default(null) })).max(30).default([]),
    actividad: z.array(z.object({ externo, agente: t(80).default(''), texto: t(500, 1), fecha: z.iso.datetime() })).max(200).default([]),
    informes: z.array(z.object({ externo, clave: t(40, 1), titulo: t(200, 1), texto: t(6000, 1), fecha: z.iso.datetime() })).max(50).default([]),
    consumo: z.object({ base, dias: z.array(z.object({ dia: z.iso.date(), clave: t(40, 1), nombre: t(80, 1), ...gasto })).max(300), tareas: z.array(z.object({ externo: t(40, 1), clave: t(40, 1), nombre: t(80, 1), titulo: t(200, 1), fecha: z.iso.datetime(), ...gasto })).max(100) }).optional(),
    retiradas: z.array(externo).max(500).default([]),
    resumen: z.object({ nuevas: meta, mensajes: meta, reels: meta, reuniones: meta }).nullable().default(null),
  }),
};
const HACER = {
  latido: (s, d) => n.latido(s, d),
  tomar: async (s) => ({ orden: await n.tomarOrden(s) }),
  claveia: (s) => claveIa(s), conexiones: (s) => clavesConexion(s),
  terminar: async (s, d) => { await n.terminarOrden(s, d); },
  sincronizar: async (s, d) => { await n.sincronizar(s, d); },
  aprobadas: async (s) => ({ piezas: await n.aprobadas(s), rechazadas: await n.rechazadas(s), esperan: await n.esperan(s) }),
  enviada: async (s, d) => { await n.marcarEnviada(s, d.externo); },
  contactos: (s, d) => n.contactos(s, d), salida: async (s, d) => { await n.pedirSalida(s, d); },
  tomarchat: async (s) => ({ chat: await tomarChat(s) }), borradorchat: async (s, d) => { await borradorChat(s, d); }, soltarchat: async (s, d) => { await soltarChat(s, d); },
  salir: async (s) => { await n.salirApp(s); },
};
// Lo que puede hacer cualquier sesión, también la del celular. Cada función revisa los permisos de la persona.
Object.assign(HACER, {
  diseno: (s) => disenoApp(s), aprender: async (s, { clave, ...f }) => { await guardarFuncion(s, clave, f); }, sitio: async (s, d) => { await guardarSitio(s, d); }, informes: async (s) => ({ informes: await informes(s) }), oficina: (s) => n.oficina(s), clientes: async (s, d) => ({ clientes: await n.clientes(s, d) }), piezas: async (s) => ({ piezas: await n.piezas(s) }), ordenes: async (s) => ({ ordenes: await n.ordenes(s) }),
  ordenar: async (s, d) => { await n.ordenar(s, d.texto); }, cancelar: async (s, d) => { await n.cancelarOrden(s, d.id); },
  decidir: async (s, d) => { await n.decidir(s, d.id, d.aprobar, { asunto: d.asunto, cuerpo: d.cuerpo, antes: d.leido && huella(d.leido.asunto + '\n' + d.leido.cuerpo) }); },
});
/** Lo que la empresa no muestra en el celular tampoco se entrega. */
const PANTALLA = { clientes: 'clientes' };
const LIBRES = new Set(['latido', 'diseno', 'aprender', 'sitio', 'informes', 'salir', 'oficina', 'clientes', 'piezas', 'ordenes', 'ordenar', 'cancelar', 'decidir']), MAX = 2_000_000, dar = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(p, { params }) {
  try {
    const { accion } = await params; if (!Object.hasOwn(FORMAS, accion)) return dar({ error: 'No existe.' }, 404);
    if (Number(p.headers.get('content-length')) > MAX) return dar({ error: 'Es demasiado grande.' }, 413);
    // La llave se comprueba antes de leer los datos.
    const s = accion === 'entrar' ? null : await n.deApp((p.headers.get('authorization') || '').replace(/^Bearer /, ''), !LIBRES.has(accion));
    if (s?.tipo === 'movil' && PANTALLA[accion] && !seVe(await planDe(s.empresa_id), PANTALLA[accion], 'movil')) return dar({ error: 'Esa opción no está activa en el celular.' }, 403);
    const crudo = await p.text(); if (crudo.length > MAX) return dar({ error: 'Es demasiado grande.' }, 413);
    let j; try { j = JSON.parse(crudo || '{}'); } catch { return dar({ error: 'Los datos no son válidos.' }, 400); }
    const d = FORMAS[accion].safeParse(j); if (!d.success) return dar({ error: 'Los datos no son válidos.', campos: d.error.issues.slice(0, 5).map((i) => i.path.join('.')) }, 400);
    return dar((s ? await HACER[accion](s, d.data) : await n.entrarApp({ ...d.data, ip: ipDe(p.headers) })) ?? { ok: true });
  } catch (e) { if (e instanceof Aviso) return dar({ error: e.message, ...e.extra }, e.codigo); console.error(e); return dar({ error: 'Algo falló.' }, 500); }
}
