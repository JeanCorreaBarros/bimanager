'use strict';
const fs = require('node:fs'), path = require('node:path');
const { Almacen } = require('./almacen');
const { crearServidor } = require('./servidor');
const { pedirCambios } = require('./aprobacion');
const { validarVideo, otroDiseno, figurasRecientes } = require('./videos');
/** La demo se retiró a petición de la persona: borra sus datos ficticios. Nunca toca los datos reales. */
function borrarDemo(carpeta) {
  for (const [dir, regla] of [[carpeta, /^(demo\.sqlite(-wal|-shm)?|modo\.txt)$/], [path.join(carpeta, 'copias'), /^demo-[\w-]+\.sqlite$/]]) if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (regla.test(f)) fs.rmSync(path.join(dir, f), { force: true });
}
/** El dueño pidió ofrecer plataforma escolar: se añade una sola vez a los servicios guardados. Si luego la quita, no vuelve. */
function sumarEscolar(a) {
  if (a.leer('escolar')) return;
  if (fs.existsSync(a.rutaAjustes()) && !a.ajustes.servicios.some((s) => /escolar/i.test(s.nombre))) a.guardarAjustes({ ...a.ajustes, servicios: [...a.ajustes.servicios, { nombre: 'Plataforma escolar', precio: 'sin confirmar' }] });
  a.guardar('escolar', true);
}
/** El dueño pidió 3 reels diarios como mínimo: sube una sola vez una meta guardada más baja. Después manda lo que ponga en Plan del día. */
function subirReels(a) {
  if (a.leer('tresReels')) return;
  if (fs.existsSync(a.rutaAjustes()) && a.ajustes.metas.contenidosPorDia < 3) a.guardarAjustes({ ...a.ajustes, metas: { ...a.ajustes.metas, contenidosPorDia: 3 } });
  a.guardar('tresReels', true);
}
/** El dueño pidió buscar clientes todos los días: se activa una sola vez en metas ya guardadas. */
function buscarADiario(a) {
  if (a.leer('buscarADiario')) return;
  if (fs.existsSync(a.rutaAjustes()) && !a.ajustes.metas.finDeSemana) a.guardarAjustes({ ...a.ajustes, metas: { ...a.ajustes.metas, finDeSemana: true } });
  a.guardar('buscarADiario', true);
}
/** El dueño pidió historias y diseños distintos: renueva una sola vez lo que aún no ha aprobado. */
function renovarContenido(a) {
  if (a.leer('historias')) return;
  for (const p of a.todos("SELECT id,video FROM pieza WHERE tipo='contenido' AND estado='por_aprobar' AND video IS NOT NULL ORDER BY id")) {
    const v = JSON.parse(p.video); if (v.relato || v.diseno != null) continue;
    if ((v.formato || 'reel') === 'reel') pedirCambios(a, p.id, 'Cuéntalo como una historia con gancho, un problema que crece y el resultado gracias a Bi-voo.');
    else a.hacer('UPDATE pieza SET video=? WHERE id=?', JSON.stringify(otroDiseno(validarVideo(v), p.id, figurasRecientes(a, p.id))), p.id);
  }
  a.guardar('historias', true);
}
/** Abre los datos reales de una carpeta. BIVOO_DEMO=1 solo lo usan las pruebas automáticas, en carpetas temporales. */
module.exports = function preparar(carpeta, extra = {}) {
  const demo = process.env.BIVOO_DEMO === '1', nombre = demo ? 'demo' : 'real'; if (!demo) borrarDemo(carpeta);
  const almacen = new Almacen(carpeta, nombre); almacen.copiaDiaria(); if (!demo) { sumarEscolar(almacen); subirReels(almacen); buscarADiario(almacen); renovarContenido(almacen); }
  return crearServidor({ ...extra, almacenes: { [nombre]: almacen }, modo: nombre });
};
