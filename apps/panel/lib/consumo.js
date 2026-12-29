// Tokens de Claude que gasta cada agente. Los cuenta la app; el panel los suma entre todos los computadores.
import { q } from './db.js';
import { exigir } from './negocio.js';
const N = Number;
/** Llega el total del día, no la diferencia: repetir un envío no cuenta doble. */
export async function guardarConsumo(x, empresa, { base, dias, tareas }) {
  for (const d of dias) await x('INSERT INTO consumo VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(empresa_id,base,dia,clave) DO UPDATE SET nombre=excluded.nombre,entrada=GREATEST(consumo.entrada,excluded.entrada),salida=GREATEST(consumo.salida,excluded.salida),memoria=GREATEST(consumo.memoria,excluded.memoria),llamadas=GREATEST(consumo.llamadas,excluded.llamadas)', [empresa, base, d.dia, d.clave, d.nombre, d.entrada, d.salida, d.memoria, d.llamadas]);
  for (const t of tareas) await x('INSERT INTO consumo_tarea VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(empresa_id,externo) DO UPDATE SET fecha=excluded.fecha,entrada=excluded.entrada,salida=excluded.salida,memoria=excluded.memoria,llamadas=excluded.llamadas', [empresa, `${base}-${t.externo}`, t.clave, t.nombre, t.titulo, t.fecha, t.entrada, t.salida, t.memoria, t.llamadas]);
  if (tareas.length) await x("DELETE FROM consumo_tarea WHERE empresa_id=$1 AND fecha<now()-interval '60 days'", [empresa]);
}
export const hoyEn = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
export async function consumo(yo, hoy = hoyEn()) {
  exigir(yo, 'ver'); const d = new Date(`${hoy}T12:00:00Z`), mas = (n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, sem = mas(-((d.getUTCDay() + 6) % 7)), T = 'entrada+salida+memoria', S = (i) => `COALESCE(SUM(${T}) FILTER (WHERE dia>=$${i}::date),0)::text`;
  const agentes = (await q(`SELECT clave,(array_agg(nombre ORDER BY dia DESC))[1] nombre,${S(2)} hoy,${S(3)} semana,${S(4)} mes,${S(5)} ano FROM consumo WHERE empresa_id=$1 AND dia>=LEAST($3::date,$5::date) AND dia<=$2::date GROUP BY clave`, [yo.empresa_id, hoy, sem, hoy.slice(0, 8) + '01', hoy.slice(0, 5) + '01-01'])).map((a) => ({ ...a, hoy: N(a.hoy), semana: N(a.semana), mes: N(a.mes), ano: N(a.ano) }));
  const de = new Map((await q(`SELECT dia::text dia,SUM(${T})::text n FROM consumo WHERE empresa_id=$1 AND dia>=$2::date GROUP BY dia`, [yo.empresa_id, mas(-29)])).map((x) => [x.dia, N(x.n)]));
  const tareas = (await q('SELECT externo,clave,nombre,titulo,fecha,entrada::text,salida::text,memoria::text,llamadas FROM consumo_tarea WHERE empresa_id=$1 ORDER BY fecha DESC LIMIT 60', [yo.empresa_id])).map((t) => ({ ...t, entrada: N(t.entrada), salida: N(t.salida), memoria: N(t.memoria) }));
  return { agentes, tareas, dias: Array.from({ length: 30 }, (_, i) => ({ dia: mas(i - 29), n: de.get(mas(i - 29)) || 0 })) };
}
