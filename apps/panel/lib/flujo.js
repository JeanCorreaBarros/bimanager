// El flujo de WhatsApp de cada agente y las conexiones donde puede consultar. La empresa los arma aquí; la app de escritorio los ejecuta.
import { z } from 'zod';
import { q } from './db.js';
import { Aviso } from './seguridad.js';
import { exigir } from './negocio.js';
import { exigirPlan, planDe, usa } from './planes.js';
import { cambiar, diseno, enlaceValido } from './diseno.js';
import { cifrar, descifrar, puedeGuardarClave } from './trabajo.js';
const t = (max, min = 0) => z.string().trim().min(min).max(max), plano = (s) => s.replace(/\s+/g, ' ').trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Los datos que escribe la empresa entre llaves dentro de una dirección: {número de pedido}. */
export const variables = (url) => [...new Set([...url.matchAll(/\{([^{}]+)\}/g)].map((m) => plano(m[1])))];
export const CLASES = ['texto', 'numero', 'telefono', 'correo', 'documento', 'codigo', 'fecha'];
const PASO = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('pedir'), datos: z.array(z.object({ nombre: t(60, 2).refine((n) => !/[{}]/.test(n)), clase: z.enum(CLASES), opcional: z.boolean().default(false) })).min(1).max(8) }),
  z.object({ tipo: z.literal('consultar'), conexion: z.uuid() }),
  z.object({ tipo: z.literal('responder'), texto: t(800, 3) }),
  z.object({ tipo: z.literal('imagen'), archivo: t(160, 5).refine((a) => /\.(png|jpe?g)$/i.test(a) && !/(^|[\\/])\.\.?([\\/]|$)|^[\\/]|:/.test(a)), cuando: t(200).default('') }),
  z.object({ tipo: z.literal('persona'), cuando: t(200, 3) }),
]);
const MAL = { pedir: 'Escribe el nombre de cada dato que pide.', consultar: 'Elige dónde consultar.', responder: 'Escribe cómo debe responder.', imagen: 'La imagen es un archivo .png o .jpg de la carpeta de los agentes. Por ejemplo: Catálogo/precios.png.', persona: 'Escribe cuándo debe atender una persona.' };
const CONEXION = z.object({ nombre: t(60, 2), que: t(300, 3), url: z.string().trim().max(500), encabezado: t(60).default('') });

export const conexiones = async (s) => (await q('SELECT id::text,nombre,que,url,encabezado,secreto IS NOT NULL AS con_clave FROM conexion WHERE empresa_id=$1 ORDER BY nombre,id', [s.empresa_id]));
export async function flujo(yo, clave) { exigir(yo, 'administrar'); const [d, l] = await Promise.all([diseno(yo), conexiones(yo)]), a = d.equipo.find((x) => x.clave === clave); return a && { agente: a, pasos: a.flujo || [], conexiones: l, cifra: puedeGuardarClave() }; }
export function guardarFlujo(yo, clave, pasos) {
  exigir(yo, 'administrar'); if (!Array.isArray(pasos) || pasos.length > 20) throw new Aviso('Un flujo tiene hasta 20 pasos.');
  const l = pasos.map((p, i) => { const r = PASO.safeParse(p); if (!r.success) throw new Aviso(`Paso ${i + 1}. ${MAL[p?.tipo] || 'No es válido.'}`); return r.data; });
  return cambiar(yo, null, `Cambió el flujo de WhatsApp de un agente`, async (d, x, plan) => {
    exigirPlan(plan, 'whatsapp'); const i = d.agentes.findIndex((a) => a.clave === clave); if (i < 0 || !d.agentes[i].whatsapp) throw new Aviso('Primero dale a ese agente el permiso de ayudar con WhatsApp.');
    const hay = await x('SELECT id::text,nombre,url FROM conexion WHERE empresa_id=$1', [yo.empresa_id]), sabe = new Set();
    l.forEach((p, n) => {
      if (p.tipo === 'pedir') for (const y of p.datos) { const k = plano(y.nombre); if (sabe.has(k)) throw new Aviso(`Paso ${n + 1}. El dato «${y.nombre}» está dos veces.`); sabe.add(k); }
      if (p.tipo === 'consultar') { const c = hay.find((y) => y.id === p.conexion); if (!c) throw new Aviso(`Paso ${n + 1}. Esa conexión ya no existe.`); const falta = variables(c.url).filter((v) => !sabe.has(v)); if (falta.length) throw new Aviso(`Paso ${n + 1}. Para consultar ${c.nombre} hace falta pedir antes: ${falta.join(', ')}.`); }
    });
    return { agentes: d.agentes.map((a, k) => (k === i ? { ...a, flujo: l } : a)) };
  });
}
/** Una conexión solo consulta: la app hace GET a esa dirección y nada más. La clave se guarda cifrada y no vuelve a salir al panel. */
export async function guardarConexion(yo, id, datos) {
  exigir(yo, 'administrar'); const r = CONEXION.safeParse(datos); if (!r.success) throw new Aviso('Escribe el nombre de la conexión y qué información da.'); const c = r.data, clave = (datos.clave || '').trim();
  const base = c.url.split(/[?#]/)[0].replace(/^https:\/\//i, ''); if (/[{}]/.test(c.url.replace(/\{[^{}]{1,60}\}/g, '')) || !enlaceValido(c.url.replace(/\{[^{}]+\}/g, 'x')) || base.split('/')[0].includes('{')) throw new Aviso('La dirección empieza por https:// y es pública. Los datos van entre llaves después del sitio: https://api.tutienda.com/pedidos/{número de pedido}.');
  if (c.encabezado && (!/^[A-Za-z][A-Za-z0-9-]*$/.test(c.encabezado) || /^(host|cookie|content-length|connection|transfer-encoding)$/i.test(c.encabezado))) throw new Aviso('El nombre del encabezado solo lleva letras, números y guiones. Por ejemplo: X-Api-Key.');
  if (clave && (clave.length > 1000 || !/^[\x20-\x7e]+$/.test(clave))) throw new Aviso('Esa clave tiene letras que no se pueden usar.'); if (clave && !puedeGuardarClave()) throw new Aviso('Este panel todavía no puede guardar claves. Quien lo administra debe poner CLAVE_SECRETA en el servidor.');
  await cambiar(yo, null, id ? `Cambió la conexión ${c.nombre}` : `Agregó la conexión ${c.nombre}`, async (d, x, plan) => {
    exigirPlan(plan, 'whatsapp'); let g = clave ? cifrar(clave, yo.empresa_id) : null;
    if (id) {
      const [v] = await x('SELECT url,secreto FROM conexion WHERE id=$1 AND empresa_id=$2', [id, yo.empresa_id]); if (!v) throw new Aviso('Esa conexión ya no existe.', 404);
      // La clave guardada nunca viaja a un sitio distinto del que la pidió.
      if (!clave && !datos.sinClave && v.secreto) { if (new URL(v.url.replace(/\{[^{}]+\}/g, 'x')).host !== new URL(c.url.replace(/\{[^{}]+\}/g, 'x')).host) throw new Aviso('Cambiaste el sitio de la conexión. Escribe otra vez su clave.'); g = v.secreto; }
      // Si la dirección pide datos nuevos, los flujos que la usan tienen que pedirlos antes.
      for (const a of d.agentes) { const sabe = new Set(); for (const p of a.flujo || []) { if (p.tipo === 'pedir') p.datos.forEach((y) => sabe.add(plano(y.nombre))); if (p.tipo === 'consultar' && p.conexion === id) { const falta = variables(c.url).filter((k) => !sabe.has(k)); if (falta.length) throw new Aviso(`El flujo de ${a.nombre} no pide antes: ${falta.join(', ')}. Agrégalo a su flujo primero.`); } } }
      await x('UPDATE conexion SET nombre=$3,que=$4,url=$5,encabezado=$6,secreto=$7 WHERE id=$1 AND empresa_id=$2', [id, yo.empresa_id, c.nombre, c.que, c.url, c.encabezado, g]);
    } else { const [{ n }] = await x('SELECT count(*)::int n FROM conexion WHERE empresa_id=$1', [yo.empresa_id]); if (n >= 10) throw new Aviso('Puedes tener hasta 10 conexiones.'); await x('INSERT INTO conexion(empresa_id,nombre,que,url,encabezado,secreto) VALUES($1,$2,$3,$4,$5,$6)', [yo.empresa_id, c.nombre, c.que, c.url, c.encabezado, g]); }
    return {}; // sube la versión: las apps reciben la conexión nueva
  });
}
export const quitarConexion = (yo, id) => cambiar(yo, null, 'Quitó una conexión', async (d, x) => {
  const usa = d.agentes.find((a) => (a.flujo || []).some((p) => p.tipo === 'consultar' && p.conexion === id)); if (usa) throw new Aviso(`La usa el flujo de ${usa.nombre}. Quita primero ese paso.`);
  if (!(await x('DELETE FROM conexion WHERE id=$1 AND empresa_id=$2 RETURNING id', [id, yo.empresa_id])).length) throw new Aviso('Esa conexión ya no existe.', 404); return {};
});
/** Las claves de las conexiones, solo para un computador que trabaja. La app las pide al consultar y no las guarda. */
export async function clavesConexion(s) {
  if (s.tipo !== 'escritorio' || !usa(await planDe(s.empresa_id), 'whatsapp')) return { claves: {} }; const l = await q('SELECT id::text,secreto FROM conexion WHERE empresa_id=$1 AND secreto IS NOT NULL', [s.empresa_id]); if (l.length && !puedeGuardarClave()) throw new Aviso('El panel no puede leer las claves. Falta CLAVE_SECRETA en el servidor.', 409);
  const claves = {}; for (const c of l) try { claves[c.id] = descifrar(c.secreto, s.empresa_id); } catch { /* clave guardada con otra CLAVE_SECRETA: la consulta fallará y se verá en la app */ } return { claves };
}
