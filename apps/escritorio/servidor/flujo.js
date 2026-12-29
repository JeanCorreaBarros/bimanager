'use strict';
const { MAX_SEGUIMIENTOS } = require('./reglas');
const { encargar } = require('./herramientas');
/** Lo que toca al empezar un día: seguimientos, cierres y reuniones pasadas. */
function vencer(a) {
  for (const c of a.todos("SELECT * FROM cita WHERE estado='pendiente' AND (dia<? OR (dia<=? AND tipo IN ('seguimiento','cierre','contenido')))", a.dia, a.dia)) {
    a.hacer("UPDATE cita SET estado='hecha' WHERE id=?", c.id);
    if (!c.empresa_id) continue;
    const emp = a.empresa(c.empresa_id);
    if (c.tipo === 'reunion' && emp.estado === 'reunion') {
      if (a.nombre === 'demo') { a.evento('avance', `Reunión hecha con ${emp.nombre}`, { empresa: emp.id }); encargar(a, 'proponer', `Escribir propuesta para ${emp.nombre}`, { empresa: emp.id, de: 'directora' }); }
      else { a.evento('sistema', `Pasó la fecha de la reunión con ${emp.nombre}`, { empresa: emp.id }); a.decir('directora', `¿Cómo te fue con ${emp.nombre}? Anótalo en su ficha y Ventas escribirá la propuesta.`); }
    }
    if (!['contactada', 'seguimiento'].includes(emp.estado)) continue;
    const enviados = a.uno("SELECT COUNT(*) n FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND estado='enviada'", emp.id).n;
    if (c.tipo === 'seguimiento' && enviados > 0 && enviados <= MAX_SEGUIMIENTOS) encargar(a, 'redactar', `Escribir seguimiento a ${emp.nombre}`, { empresa: emp.id, datos: { numero: enviados }, de: 'directora' });
    if (c.tipo === 'cierre') { a.mover(emp.id, 'perdida', `Sin respuesta tras ${MAX_SEGUIMIENTOS} seguimientos`); a.evento('avance', `${emp.nombre} se cierra sin respuesta`, { empresa: emp.id }); }
  }
}
module.exports = { vencer };
