// Lo que la empresa decide para todas sus apps: quién define el plan del día y qué clave de IA usan los agentes.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { q, esPrueba, tx, uno } from './db.js';
import { Aviso, huella } from './seguridad.js';
import { anotar, exigir } from './negocio.js';
const n = (max, min = 0) => z.coerce.number().int().min(min).max(max);
const METAS = z.object({ empresasPorDia: n(15), mensajesPorDia: n(30), contenidosPorDia: n(6), extrasPorDia: n(4), reunionesPorSemana: n(50), clientesPorMes: n(50), inicio: n(13, 5), finDeSemana: z.boolean() });
export const METAS_BASE = { empresasPorDia: 5, mensajesPorDia: 5, contenidosPorDia: 3, extrasPorDia: 2, reunionesPorSemana: 2, clientesPorMes: 1, inicio: 8, finDeSemana: true };
const MAL = { empresasPorDia: 'Las empresas por día van de 0 a 15.', mensajesPorDia: 'Los mensajes por día van de 0 a 30.', contenidosPorDia: 'Los reels por día van de 0 a 6.', extrasPorDia: 'Las piezas extra por día van de 0 a 4.', inicio: 'La hora de inicio va de 5 a 13.' };

/** La llave que cifra las claves de IA sale de CLAVE_SECRETA, que nunca está en la base: una copia robada de la base no las revela. */
const secreto = () => { const s = process.env.CLAVE_SECRETA || (esPrueba() ? 'solo-para-la-base-de-prueba-local-1234' : ''); return s.length >= 32 ? Buffer.from(hkdfSync('sha256', s, 'bi-voomanager', 'clave-ia', 32)) : null; };
export const puedeGuardarClave = () => !!secreto();
export function cifrar(t, empresa) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', secreto(), iv); c.setAAD(Buffer.from(empresa)); const d = Buffer.concat([c.update(t, 'utf8'), c.final()]); return ['v1', iv, c.getAuthTag(), d].map((x) => (typeof x === 'string' ? x : x.toString('base64url'))).join('$'); }
export function descifrar(g, empresa) { const [, iv, sello, d] = g.split('$').map((x) => Buffer.from(x, 'base64url')), c = createDecipheriv('aes-256-gcm', secreto(), iv); c.setAAD(Buffer.from(empresa)); c.setAuthTag(sello); return Buffer.concat([c.update(d), c.final()]).toString('utf8'); }

const leer = (empresa, x = q) => x('SELECT propia,trabajo,ia_clave FROM empresa WHERE id=$1', [empresa]).then(([e]) => ({ propia: e.propia, clave: e.ia_clave, plan: e.trabajo.plan === 'panel' ? 'panel' : 'app', ia: e.trabajo.ia === 'panel' ? 'panel' : 'app', metas: { ...METAS_BASE, ...e.trabajo.metas }, pista: e.trabajo.pista || '' }));
/** Lo que ve quien dirige. La clave guardada no vuelve a salir: solo sus últimas letras. */
export async function trabajo(yo) { exigir(yo, 'administrar'); const { clave, ...t } = await leer(yo.empresa_id); return { ...t, hay: !!clave, cifra: puedeGuardarClave() }; }
export async function guardarMetas(yo, { plan, metas }) {
  exigir(yo, 'administrar'); if (!['panel', 'app'].includes(plan)) throw new Aviso('Elige quién define el plan del día.'); const r = plan === 'panel' ? METAS.safeParse(metas) : null; if (r && !r.success) throw new Aviso(MAL[r.error.issues[0].path[0]] || 'Revisa las metas.');
  await tx(async (x) => { await x('UPDATE empresa SET trabajo=trabajo||$2::jsonb WHERE id=$1', [yo.empresa_id, JSON.stringify({ plan, ...(r ? { metas: r.data } : {}) })]); await anotar(x, yo.empresa_id, yo.nombre, plan === 'panel' ? 'Definió el plan del día desde el panel' : 'Dejó que cada computador decida su plan del día'); });
}
export async function guardarIa(yo, { ia, clave = '' }) {
  exigir(yo, 'administrar'); if (!['panel', 'app'].includes(ia)) throw new Aviso('Elige qué clave usan los agentes.'); clave = clave.trim();
  await tx(async (x) => {
    const [e] = await x('SELECT propia,ia_clave FROM empresa WHERE id=$1 FOR UPDATE', [yo.empresa_id]); if (e.propia) throw new Aviso('Tu empresa trabaja con su cuenta de Claude, sin claves.', 403); let g = null;
    if (ia === 'panel') { if (clave) { if (!/^sk-ant-[\w-]{20,300}$/.test(clave)) throw new Aviso('Esa clave no parece de Claude. Empieza por sk-ant-.'); if (!puedeGuardarClave()) throw new Aviso('Este panel todavía no puede guardar claves. Quien lo administra debe poner CLAVE_SECRETA en el servidor.'); g = cifrar(clave, yo.empresa_id); } else if (!e.ia_clave) throw new Aviso('Escribe la clave de la API de Claude.'); else g = e.ia_clave; }
    // Si cada computador usa la suya, la del panel se borra: no se guarda un secreto que nadie usa.
    await x('UPDATE empresa SET ia_clave=$2,trabajo=trabajo||$3::jsonb WHERE id=$1', [yo.empresa_id, g, JSON.stringify({ ia, ...(ia === 'app' ? { pista: '' } : clave ? { pista: clave.slice(-4) } : {}) })]); await anotar(x, yo.empresa_id, yo.nombre, ia === 'app' ? 'Dejó que cada computador use su clave de IA' : clave ? 'Cambió la clave de IA de la empresa' : 'Puso a todos con la clave de IA de la empresa');
  });
}
/** Lo que recibe cada app en su latido. marca: cambia cuando cambia la clave, sin decir nada de ella. */
export async function trabajoApp(empresa) { const t = await leer(empresa); return { plan: t.plan, metas: t.plan === 'panel' ? t.metas : null, ...(t.propia ? {} : { ia: t.ia, marca: t.ia === 'panel' && t.clave ? huella(t.clave).slice(0, 16) : null }) }; }
/** Solo para un computador que trabaja, de una empresa activa que eligió una clave para todos. */
export async function claveIa(s) { const t = await leer(s.empresa_id); if (s.tipo !== 'escritorio' || t.propia || t.ia !== 'panel' || !t.clave) return { clave: null }; if (!secreto()) throw new Aviso('El panel no puede leer la clave de IA. Falta CLAVE_SECRETA en el servidor.', 409); try { return { clave: descifrar(t.clave, s.empresa_id) }; } catch { throw new Aviso('La clave de IA guardada ya no se puede leer. Escríbela otra vez en el panel.', 409); } }
