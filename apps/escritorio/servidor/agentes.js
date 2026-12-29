'use strict';
// Equipo y permisos. Cada agente solo puede usar las herramientas de su lista (lo comprueba herramientas.js).
// Ninguna herramienta envía ni publica: eso vive aparte, en aprobacion.js, y solo lo llama el botón.
const { publica } = require('./enlaces');
const EQUIPO = [
  { id: 'directora', nombre: 'Directora', oficio: 'Recibe tus órdenes, reparte el trabajo y resume el día', herramientas: ['repartir_trabajo', 'escribir_resumen'] },
  { id: 'investigador', nombre: 'Investigador', oficio: 'Busca empresas y guarda la fuente de cada dato', herramientas: ['guardar_empresa', 'guardar_hallazgos'] },
  { id: 'analista', nombre: 'Analista', oficio: 'Detecta problemas comprobables y puntúa de 0 a 100', herramientas: ['guardar_problemas', 'guardar_puntuacion'] },
  { id: 'estratega', nombre: 'Estratega', oficio: 'Elige qué servicio ofrecer y qué beneficio tendría', herramientas: ['guardar_oferta'] },
  { id: 'redactora', nombre: 'Redactora', oficio: 'Escribe mensajes cortos y hasta 2 seguimientos', herramientas: ['guardar_borrador'] },
  { id: 'creador', nombre: 'Creador de contenido', oficio: 'Prepara publicaciones y guiones de video', herramientas: ['guardar_contenido'] },
  { id: 'demos', nombre: 'Demos', oficio: 'Prepara muestras para los mejores prospectos', herramientas: ['guardar_demo'] },
  { id: 'ventas', nombre: 'Ventas', oficio: 'Prepara reuniones, objeciones y propuestas', herramientas: ['guardar_preparacion', 'guardar_propuesta'] },
  { id: 'calidad', nombre: 'Control de calidad', oficio: 'Comprueba datos, enlaces y ortografía', herramientas: ['dictaminar'] },
];
const permisos = (x) => ({ enlaces: (x?.enlaces || []).filter((e) => publica(e.url)).slice(0, 10), carpeta: x?.carpeta === true, whatsapp: x?.whatsapp === true, pc: x?.pc === true, flujo: x?.whatsapp === true && Array.isArray(x.flujo) ? x.flujo : [] });
/** Los nueve de siempre con el nombre y las indicaciones que se eligieron en el panel, y después los agentes propios. Un agente propio solo puede entregar informes.
 * Uno de los nueve también recibe encargos si le dieron enlaces, carpeta o funciones: su trabajo de siempre no cambia. */
function equipoDe(a) {
  const cambios = a.leer('agentes') || [], de = new Map(cambios.map((x) => [x.clave, x])), todas = a.leer('funciones') || [], suyas = (id) => todas.filter((f) => f.clave === id);
  return [...EQUIPO.map((b) => { const c = de.get(b.id); const x = { ...(c ? { ...b, nombre: c.nombre, oficio: c.oficio, instrucciones: c.instrucciones } : b), ...permisos(c), funciones: suyas(b.id) }; x.encargos = !!(x.enlaces.length || x.carpeta || x.funciones.length); return x.encargos ? { ...x, herramientas: [...b.herramientas, 'guardar_informe'] } : x; }), ...cambios.filter((x) => !EQUIPO.some((b) => b.id === x.clave)).map((x) => ({ id: x.clave, nombre: x.nombre, oficio: x.oficio, instrucciones: x.instrucciones, diario: x.diario || '', web: x.web === true, propio: true, chat: x.tipo === 'chat', encargos: true, ...permisos(x), funciones: suyas(x.clave), herramientas: ['guardar_informe'] }))];
}
module.exports = Object.assign(EQUIPO, { equipoDe });
