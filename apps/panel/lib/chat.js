// Agentes de chat. El visitante escribe en la web de la empresa; el agente redacta en el computador de la empresa y una persona aprueba.
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { q, tx, uno } from './db.js';
import { Aviso, huella, llave } from './seguridad.js';
import { anotar, contar, exigir } from './negocio.js';
import { exigirPlan, planDe, usa } from './planes.js';
import { buscarEnDocumentos } from './documentos.js';
import { equipoCon } from '../public/oficina/modelo.js';
const t = (max, min = 0) => z.string().trim().min(min).max(max);
/** Solo el origen: https, o localhost para que un programador lo pruebe. */
export const origen = (u) => { try { const x = new URL(/^[a-z]+:\/\//i.test(u) ? u : `https://${u}`); if (x.protocol === 'https:' && /\.[a-z]{2,}$/i.test(x.hostname)) return x.origin; if (['localhost', '127.0.0.1'].includes(x.hostname) && /^https?:$/.test(x.protocol)) return x.origin; } catch { /* no es una dirección */ } return null; };
const CONFIG = z.object({ titulo: t(60, 2), saludo: t(300, 2), color: z.string().regex(/^#[0-9a-f]{6}$/i), lado: z.enum(['derecha', 'izquierda']), sabe: t(12000), pedirNombre: z.boolean(), sitios: z.array(z.string()).max(10), rapidas: z.array(z.object({ p: t(80, 2), r: t(600, 2) })).max(8) });
const MAL = { titulo: 'El título va de 2 a 60 letras.', saludo: 'El saludo va de 2 a 300 letras.', sabe: 'Lo que sabe va hasta 12000 letras.', rapidas: 'Cada pregunta rápida necesita su respuesta.', sitios: 'Puedes poner hasta 10 sitios.' };
export const configBase = (empresa) => ({ titulo: `Habla con ${empresa}`.slice(0, 60), saludo: 'Hola. ¿En qué te ayudamos?', color: '#7b36f0', lado: 'derecha', sabe: '', pedirNombre: true, sitios: [], rapidas: [] });
const agentes = async (empresa, x = q) => equipoCon((await x('SELECT agentes FROM diseno WHERE empresa_id=$1', [empresa]))[0]?.agentes).filter((a) => a.propio && a.tipo === 'chat');

export async function chats(yo) {
  exigir(yo, 'ver'); const [l, a] = await Promise.all([q('SELECT id,clave,activo,config FROM chat WHERE empresa_id=$1', [yo.empresa_id]), agentes(yo.empresa_id)]), de = new Map(l.map((c) => [c.clave, c]));
  return a.filter((x) => de.has(x.clave)).map((x) => { const c = de.get(x.clave); return { ...c, nombre: x.nombre, oficio: x.oficio, config: { ...configBase(yo.empresa), ...c.config } }; });
}
/** Cada agente de tipo chat recibe su propio ID al crearse. */
export const crearChat = (x, empresa, clave) => x('INSERT INTO chat(id,empresa_id,clave) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [`ch_${randomBytes(12).toString('hex')}`, empresa, clave]);
export async function guardarChat(yo, clave, datos, activo) {
  exigir(yo, 'administrar'); exigirPlan(await planDe(yo.empresa_id), 'chat'); const r = CONFIG.safeParse(datos); if (!r.success) throw new Aviso(MAL[r.error.issues[0].path[0]] || 'Revisa los datos del chat.');
  const sitios = [...new Set(r.data.sitios.map((s) => s.trim()).filter(Boolean).map((s) => { const o = origen(s); if (!o) throw new Aviso(`Este sitio no es válido: ${s}. Escríbelo como https://www.tuempresa.com`); return o; }))];
  return tx(async (x) => { if (!(await x('UPDATE chat SET config=$3::jsonb,activo=$4 WHERE empresa_id=$1 AND clave=$2 RETURNING id', [yo.empresa_id, clave, JSON.stringify({ ...r.data, sitios }), activo === true])).length) throw new Aviso('Ese chat no existe.', 404); await anotar(x, yo.empresa_id, yo.nombre, 'Cambió un agente de chat'); });
}
/** El ID nuevo deja sin servicio el código que ya estaba puesto en otras webs. */
export async function renovarId(yo, clave) { exigir(yo, 'administrar'); if (!(await q('UPDATE chat SET id=$3 WHERE empresa_id=$1 AND clave=$2 AND NOT EXISTS(SELECT 1 FROM conversacion c WHERE c.chat_id=chat.id) RETURNING id', [yo.empresa_id, clave, `ch_${randomBytes(12).toString('hex')}`])).length) throw new Aviso('Ese chat ya tiene conversaciones. Apágalo o crea otro agente de chat.'); }

/* ---------- Bandeja de la empresa ---------- */
export async function conversaciones(yo) {
  exigir(yo, 'ver'); const l = await q("SELECT c.id,c.nombre,c.sitio,c.creada,c.ultimo,h.clave FROM conversacion c JOIN chat h ON h.id=c.chat_id WHERE c.empresa_id=$1 ORDER BY EXISTS(SELECT 1 FROM chat_mensaje m WHERE m.conversacion_id=c.id AND m.estado IN ('espera','pensando','por_aprobar')) DESC, c.ultimo DESC LIMIT 100", [yo.empresa_id]); if (!l.length) return [];
  const m = await q('SELECT id::text,conversacion_id,de,texto,estado,nota,quien,creado FROM chat_mensaje WHERE conversacion_id=ANY($1) ORDER BY id', [l.map((c) => c.id)]); return l.map((c) => ({ ...c, mensajes: m.filter((x) => x.conversacion_id === c.id).slice(-80) }));
}
export const chatsEsperan = async (empresa) => (await uno("SELECT count(DISTINCT c.id)::int n FROM conversacion c JOIN chat_mensaje m ON m.conversacion_id=c.id WHERE c.empresa_id=$1 AND m.estado IN ('espera','pensando','por_aprobar')", [empresa])).n;
const mia = async (x, yo, id) => { const [c] = /^[0-9a-f-]{36}$/i.test(String(id)) ? await x('SELECT id FROM conversacion WHERE id=$1 AND empresa_id=$2 FOR UPDATE', [id, yo.empresa_id]) : []; if (!c) throw new Aviso('Esa conversación no existe.', 404); return c.id; };
/** El clic de una persona. Es la única forma de que una respuesta escrita por un agente llegue al visitante. hasta: último mensaje que esa persona vio. */
export async function responderChat(yo, id, texto, hasta) {
  exigir(yo, 'aprobar'); texto = String(texto || '').trim(); if (!texto) throw new Aviso('Escribe la respuesta.'); if (texto.length > 2000) throw new Aviso('La respuesta va hasta 2000 letras.');
  return tx(async (x) => {
    const c = await mia(x, yo, id); if (hasta && (await x("SELECT 1 FROM chat_mensaje WHERE conversacion_id=$1 AND de='visita' AND id>$2 LIMIT 1", [c, hasta])).length) throw new Aviso('La persona escribió algo más. Léelo antes de responder.', 409);
    await x("UPDATE chat_mensaje SET estado='descartado',actualizado=now() WHERE conversacion_id=$1 AND estado='por_aprobar'", [c]); await x("UPDATE chat_mensaje SET estado='atendido',actualizado=now() WHERE conversacion_id=$1 AND estado IN ('espera','pensando')", [c]);
    await x("INSERT INTO chat_mensaje(conversacion_id,de,texto,estado,quien) VALUES($1,'empresa',$2,'enviado',$3)", [c, texto, yo.nombre]); await x('UPDATE conversacion SET ultimo=now() WHERE id=$1', [c]);
  });
}
/** Cierra sin responder: por ejemplo, publicidad o un mensaje sin sentido. */
export const cerrarChat = (yo, id) => { exigir(yo, 'aprobar'); return tx(async (x) => { const c = await mia(x, yo, id); await x("UPDATE chat_mensaje SET estado=CASE WHEN de='visita' THEN 'atendido' ELSE 'descartado' END,actualizado=now() WHERE conversacion_id=$1 AND estado IN ('espera','pensando','por_aprobar')", [c]); }); };
export const borrarConversacion = (yo, id) => { exigir(yo, 'administrar'); return tx(async (x) => { const c = await mia(x, yo, id); await x('DELETE FROM conversacion WHERE id=$1', [c]); await anotar(x, yo.empresa_id, yo.nombre, 'Borró una conversación de chat'); }); };

/* ---------- Visitantes ---------- */
/** El chat que ve cualquiera. No sale nada interno: ni lo que sabe el agente ni sus indicaciones. */
export async function chatPublico(id) {
  const c = /^ch_[0-9a-f]{24}$/.test(String(id)) && await uno('SELECT h.*,e.nombre empresa,e.activa FROM chat h JOIN empresa e ON e.id=h.empresa_id WHERE h.id=$1', [id]), a = c && c.activo && c.activa && usa(await planDe(c.empresa_id), 'chat') && (await agentes(c.empresa_id)).find((x) => x.clave === c.clave);
  if (!a) throw new Aviso('Este chat no está disponible.', 404); const f = { ...configBase(c.empresa), ...c.config };
  return { id: c.id, empresa_id: c.empresa_id, config: f, ver: { empresa: c.empresa, agente: a.nombre, titulo: f.titulo, saludo: f.saludo, color: f.color, lado: f.lado, pedirNombre: f.pedirNombre, rapidas: f.rapidas.map((r) => r.p) } };
}
const publico = (m) => ({ id: m.id, de: m.de, texto: m.texto, fecha: m.creado });
const deLlave = async (c, ll, x = q) => { const [v] = ll ? await x('SELECT id FROM conversacion WHERE huella=$1 AND chat_id=$2', [huella(ll), c.id]) : []; if (!v) throw new Aviso('Esta conversación terminó. Empieza otra.', 410); return v.id; };
export async function leerChat(c, { llave: ll, desde = '0' }) { const v = await deLlave(c, ll); return { mensajes: (await q("SELECT id::text,de,texto,creado FROM chat_mensaje WHERE conversacion_id=$1 AND id>$2 AND (de='visita' OR estado='enviado') ORDER BY id LIMIT 100", [v, desde])).map(publico) }; }
export async function escribirChat(c, { llave: ll, texto, nombre = '', rapida }, { ip, sitio = '' }) {
  await contar(`chat-ip:${ip}`, 40, 15); await contar(`chat:${c.id}`, 1500, 1440); const r = rapida == null ? null : c.config.rapidas[rapida]; if (rapida != null && !r) throw new Aviso('Esa pregunta ya no está.'); const que = r ? r.p : String(texto || '').trim(); if (!que) throw new Aviso('Escribe un mensaje.');
  return tx(async (x) => {
    let nueva = null, v; if (ll) v = await deLlave(c, ll, x); else { nueva = llave(); v = (await x('INSERT INTO conversacion(chat_id,empresa_id,huella,nombre,sitio) VALUES($1,$2,$3,$4,$5) RETURNING id', [c.id, c.empresa_id, huella(nueva), nombre, sitio]))[0].id; await x("DELETE FROM conversacion WHERE empresa_id=$1 AND ultimo<now()-interval '90 days'", [c.empresa_id]); }
    if ((await x('SELECT count(*)::int n FROM chat_mensaje WHERE conversacion_id=$1', [v]))[0].n >= 200) throw new Aviso('Esta conversación es muy larga. Empieza otra.', 429);
    const l = [(await x("INSERT INTO chat_mensaje(conversacion_id,de,texto,estado) VALUES($1,'visita',$2,$3) RETURNING id::text,de,texto,creado", [v, que, r ? 'atendido' : 'espera']))[0]];
    // Una pregunta rápida trae la respuesta exacta que escribió la empresa. Si había un borrador, ya no responde a lo último que se dijo.
    if (r) l.push((await x("INSERT INTO chat_mensaje(conversacion_id,de,texto,estado,quien) VALUES($1,'empresa',$2,'enviado','Respuesta rápida') RETURNING id::text,de,texto,creado", [v, r.r]))[0]); else await x("UPDATE chat_mensaje SET estado='descartado',actualizado=now() WHERE conversacion_id=$1 AND estado='por_aprobar'", [v]);
    await x('UPDATE conversacion SET ultimo=now() WHERE id=$1', [v]); return { ...(nueva ? { llave: nueva } : {}), mensajes: l.map(publico) };
  });
}

/* ---------- App de escritorio: redactar ---------- */
/** Entrega una conversación para redactar. Lo que un computador dejó a medias vuelve a la fila a los 10 minutos. */
export const tomarChat = (s) => tx(async (x) => {
  if (!usa(await planDe(s.empresa_id, x), 'chat')) return null;
  await x("UPDATE chat_mensaje m SET estado='espera',equipo_id=NULL FROM conversacion c WHERE c.id=m.conversacion_id AND c.empresa_id=$1 AND m.estado='pensando' AND m.actualizado<now()-interval '10 minutes'", [s.empresa_id]);
  const [c] = await x("SELECT c.id,c.nombre,h.clave,h.config FROM conversacion c JOIN chat h ON h.id=c.chat_id WHERE c.empresa_id=$1 AND EXISTS(SELECT 1 FROM chat_mensaje m WHERE m.conversacion_id=c.id AND m.estado='espera') AND NOT EXISTS(SELECT 1 FROM chat_mensaje m WHERE m.conversacion_id=c.id AND m.estado='pensando') ORDER BY c.ultimo LIMIT 1 FOR UPDATE OF c SKIP LOCKED", [s.empresa_id]); if (!c) return null;
  await x("UPDATE chat_mensaje SET estado='pensando',equipo_id=$2,actualizado=now() WHERE conversacion_id=$1 AND estado='espera'", [c.id, s.equipo_id]);
  const mensajes = await x("SELECT de,texto FROM (SELECT id,de,texto FROM chat_mensaje WHERE conversacion_id=$1 AND (de='visita' OR estado='enviado') ORDER BY id DESC LIMIT 20) z ORDER BY id", [c.id]);
  const doc = await buscarEnDocumentos(s.empresa_id, c.clave, mensajes.filter((m) => m.de === 'visita').slice(-3).map((m) => m.texto).join(' '), x), sabe = [c.config.sabe, doc && `De los documentos de la empresa:\n${doc}`].filter(Boolean).join('\n\n');
  return { id: c.id, clave: c.clave, visitante: c.nombre, sabe, mensajes };
});
/** Guarda el borrador. Nunca lo envía. Si la persona ya respondió o llegó algo nuevo, el borrador no sirve y se descarta. */
export const borradorChat = (s, { id, texto, falta }) => tx(async (x) => {
  const c = await mia(x, s, id); if (!(await x("UPDATE chat_mensaje SET estado='atendido',actualizado=now() WHERE conversacion_id=$1 AND estado='pensando' AND equipo_id=$2 RETURNING id", [c, s.equipo_id])).length) throw new Aviso('Esa conversación ya no espera respuesta.', 409);
  if ((await x("SELECT 1 FROM chat_mensaje WHERE conversacion_id=$1 AND estado='espera' LIMIT 1", [c])).length) return;
  await x("INSERT INTO chat_mensaje(conversacion_id,de,texto,estado,nota) VALUES($1,'empresa',$2,'por_aprobar',$3)", [c, texto, falta]);
});
export const soltarChat = (s, { id }) => q("UPDATE chat_mensaje m SET estado='espera',equipo_id=NULL FROM conversacion c WHERE c.id=m.conversacion_id AND c.id::text=$1 AND c.empresa_id=$2 AND m.estado='pensando' AND m.equipo_id=$3", [id, s.empresa_id, s.equipo_id]);
export const chatsDe = async (empresa) => uno("SELECT count(*) FILTER (WHERE m.estado='espera')::int espera,count(DISTINCT c.id) FILTER (WHERE m.estado='por_aprobar')::int aprobar FROM conversacion c JOIN chat_mensaje m ON m.conversacion_id=c.id WHERE c.empresa_id=$1 AND m.estado IN ('espera','por_aprobar')", [empresa]);
