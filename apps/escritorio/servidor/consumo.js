'use strict';
// Cuántos tokens de Claude gasta cada agente. Se anota lo que informa Claude en cada respuesta; no se calcula ni se inventa.
const { sumarDias } = require('./almacen'), { equipoDe } = require('./agentes');
const TOTAL = 'entrada+salida+memoria';
/** de: { agente, tarea, titulo }. uso: { entrada, salida, memoria }; memoria es el texto repetido que Claude ya tenía guardado. */
function anotarConsumo(a, de, u) {
  if (!u || !(u.entrada + u.salida + u.memoria > 0)) return; const f = new Date().toISOString();
  a.hacer('INSERT INTO consumo(fecha,dia,agente,tarea,titulo,entrada,salida,memoria) VALUES(?,?,?,?,?,?,?,?)', f, a.dia, de?.agente || 'directora', de?.tarea ?? null, String(de?.titulo || 'Conversación').slice(0, 200), u.entrada, u.salida, u.memoria);
}
const lunes = (dia) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
const guardado = new WeakMap();
function resumenConsumo(a) {
  const nombres = Object.fromEntries(equipoDe(a).map((x) => [x.id, x.nombre])), firma = JSON.stringify([a.uno('SELECT MAX(id) n FROM consumo').n, a.dia, nombres]), v = guardado.get(a); if (v?.firma === firma) return v.r;
  const hoy = a.dia, sem = lunes(hoy), mes = hoy.slice(0, 8) + '01', ano = hoy.slice(0, 5) + '01-01', S = (d) => `SUM(CASE WHEN dia>='${d}' THEN ${TOTAL} ELSE 0 END)`;
  const agentes = a.todos(`SELECT agente clave, ${S(hoy)} hoy, ${S(sem)} semana, ${S(mes)} mes, ${S(ano)} ano FROM consumo WHERE dia>=? GROUP BY agente`, sem < ano ? sem : ano).map((x) => ({ ...x, nombre: nombres[x.clave] || 'Agente que ya no está' }));
  const de = new Map(a.todos(`SELECT dia, SUM(${TOTAL}) n FROM consumo WHERE dia>=? GROUP BY dia`, sumarDias(hoy, -29)).map((x) => [x.dia, x.n]));
  const tareas = a.todos(`SELECT agente clave, titulo, MAX(fecha) fecha, SUM(entrada) entrada, SUM(salida) salida, SUM(memoria) memoria, COUNT(*) llamadas FROM consumo GROUP BY COALESCE('t'||tarea,'c'||id) ORDER BY MAX(id) DESC LIMIT 40`).map((x) => ({ ...x, nombre: nombres[x.clave] || 'Agente que ya no está' }));
  const r = { agentes, dias: Array.from({ length: 30 }, (_, i) => { const dia = sumarDias(hoy, i - 29); return { dia, n: de.get(dia) || 0 }; }), tareas, desde: a.uno('SELECT MIN(dia) d FROM consumo').d || null }; guardado.set(a, { firma, r }); return r;
}
/** Lo nuevo desde el último envío al panel: totales del día por agente y las últimas tareas. */
function consumoNuevo(a) {
  const desde = a.leer('panel:consumo') || 0, l = a.todos('SELECT id,dia,agente,tarea FROM consumo WHERE id>? ORDER BY id LIMIT 300', desde); if (!l.length) return null; const hasta = l.at(-1).id, nombres = Object.fromEntries(equipoDe(a).map((x) => [x.id, x.nombre])), U = 'SUM(entrada) entrada, SUM(salida) salida, SUM(memoria) memoria, COUNT(*) llamadas';
  const dias = [...new Set(l.map((x) => `${x.dia}|${x.agente}`))].map((k) => { const [dia, clave] = k.split('|'); return { dia, clave, nombre: nombres[clave] || clave, ...a.uno(`SELECT ${U} FROM consumo WHERE dia=? AND agente=? AND id<=?`, dia, clave, hasta) }; });
  const tareas = [...new Map(l.map((x) => [x.tarea ? `t${x.tarea}` : `c${x.id}`, x])).entries()].slice(-100).map(([k, x]) => ({ externo: k, clave: x.agente, nombre: nombres[x.agente] || x.agente, ...(x.tarea ? a.uno(`SELECT MAX(titulo) titulo, MAX(fecha) fecha, ${U} FROM consumo WHERE tarea=? AND id<=?`, x.tarea, hasta) : a.uno(`SELECT titulo, fecha, ${U} FROM consumo WHERE id=?`, x.id)) }));
  return { hasta, dias, tareas };
}
module.exports = { anotarConsumo, resumenConsumo, consumoNuevo };
