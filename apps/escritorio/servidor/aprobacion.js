'use strict';
// Lo que solo puede hacer la persona. Ni el motor ni las herramientas de los agentes importan este archivo.
const { ErrorRegla, revisarMensaje, MAX_SEGUIMIENTOS } = require('./reglas');
const { encargar, AUTOR, FUERA } = require('./herramientas');
const { sumarDias } = require('./almacen');
const { validarVideo, otroDiseno, figurasRecientes } = require('./videos');
const { FORMATOS, encargarUna } = require('./contenido');

const pendiente = (a, id) => {
  const p = a.uno('SELECT * FROM pieza WHERE id=?', id);
  if (!p) throw new ErrorRegla('Esa pieza no existe.', 404);
  if (p.estado !== 'por_aprobar') throw new ErrorRegla('Esta pieza ya no espera tu aprobación.');
  return p;
};
const enviadosHoy = (a) => a.uno("SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND dia_salida=?", a.dia).n;
const cambios = (a, p, { asunto, cuerpo, video } = {}) => {
  const n = { asunto: asunto === undefined ? p.asunto : String(asunto).slice(0, 200), cuerpo: cuerpo === undefined ? p.cuerpo : String(cuerpo).slice(0, 8000) };
  if (!n.cuerpo.trim()) throw new ErrorRegla('El texto no puede quedar vacío.', 400);
  if (n.asunto !== p.asunto || n.cuerpo !== p.cuerpo) {
    a.hacer('UPDATE pieza SET asunto=?, cuerpo=? WHERE id=?', n.asunto, n.cuerpo, p.id);
    a.evento('tuyo', `Editaste ${p.empresa_id ? 'el texto para ' + a.empresa(p.empresa_id).nombre : p.asunto}`, { empresa: p.empresa_id });
  }
  if (p.video && video !== undefined) { const { formato, tema, servicio, para, hora, fecha, relato } = JSON.parse(p.video), v = JSON.stringify(validarVideo({ ...video, formato, tema, servicio, para, hora, fecha, relato })); if (v !== p.video) { a.hacer('UPDATE pieza SET video=?, archivo=NULL WHERE id=?', v, p.id); n.video = v; } }
  return { ...p, ...n };
};
const fallosDe = (a, p) => (p.tipo === 'mensaje' ? revisarMensaje(p, { empresa: a.empresa(p.empresa_id), ajustes: a.ajustes }) : []);

function guardar(a, id, texto) { return a.tx(() => ({ fallos: fallosDe(a, cambios(a, pendiente(a, id), texto)) })); }

/** Anota que el texto salió y programa lo que sigue. */
function registrarSalida(a, p, e) {
  a.hacer("UPDATE pieza SET estado='enviada', salida_en=?, dia_salida=? WHERE id=?", new Date().toISOString(), a.dia, p.id);
  if (p.tipo === 'propuesta') return a.mover(e.id, 'propuesta');
  a.mover(e.id, p.numero ? 'seguimiento' : 'contactada');
  const cuando = sumarDias(a.dia, a.ajustes.limites.diasEntreSeguimientos);
  if (p.numero < MAX_SEGUIMIENTOS) a.cita('seguimiento', cuando, `Seguimiento ${p.numero + 1} a ${e.nombre}`, e.id);
  else a.cita('cierre', cuando, `Cerrar ${e.nombre} si no responde`, e.id);
}
/** entregar: en la demo simula la salida. En modo real no hay envío: queda lista para que la persona la mande. */
function aprobar(a, id, texto, { confirmo = false, entregar }) {
  return a.tx(() => {
    const p = cambios(a, pendiente(a, id), texto);
    const e = p.empresa_id ? a.empresa(p.empresa_id) : null;
    if (e && (a.estaExcluido(e) || FUERA.includes(e.estado))) throw new ErrorRegla(`${e.nombre} ya no se puede contactar.`);
    const fallos = fallosDe(a, p), duros = fallos.filter((f) => f.duro);
    if (duros.length) throw new ErrorRegla(duros.map((f) => f.texto).join(' '));
    if (fallos.length && !confirmo) { const err = new ErrorRegla(fallos.map((f) => f.texto).join(' ')); err.confirmable = true; throw err; }
    const ya = new Date().toISOString(), sale = p.tipo === 'mensaje' || p.tipo === 'propuesta';
    if (p.tipo === 'mensaje') {
      const max = a.ajustes.limites.contactosPorDia;
      if (enviadosHoy(a) >= max) throw new ErrorRegla(`Llegaste al límite de ${max} contactos por día. Sigue mañana o cámbialo en Ajustes.`);
      if (a.uno("SELECT 1 x FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND dia_salida=?", e.id, a.dia)) throw new ErrorRegla(`Hoy ya le escribiste a ${e.nombre}.`);
    }
    a.hacer("UPDATE pieza SET estado='aprobada', aprobada_en=? WHERE id=?", ya, id);
    const demo = a.nombre === 'demo';
    if (sale && demo) { entregar(p, e); registrarSalida(a, p, e); }
    if (sale && !demo) { a.hacer('UPDATE pieza SET dia_salida=? WHERE id=?', a.dia, id); if (p.tipo === 'mensaje' && !p.numero) a.mover(e.id, 'lista'); }
    if (p.tipo === 'contenido') { const v = p.video ? JSON.parse(p.video) : {}; a.cita('contenido', v.para >= a.dia ? v.para : a.dia, p.asunto, null, v.hora || null); }
    a.evento('tuyo', `Aprobaste ${e ? { mensaje: 'el mensaje a ', propuesta: 'la propuesta a ', demo: 'la muestra para ' }[p.tipo] + e.nombre : p.asunto}${!sale ? '' : demo ? ' (envío simulado)' : '. Falta que lo envíes'}`, { empresa: p.empresa_id });
  });
}
/** Pide piezas sueltas, además del plan. No se publican: el equipo las escribe y llegan a Por aprobar. */
function crearContenido(a, motor, { cuantos = 1, formato = 'reel', tema = '' }) {
  const n = Number(cuantos); if (!Number.isInteger(n) || n < 1 || n > 5) throw new ErrorRegla('Puedes pedir de 1 a 5 piezas.', 400);
  if (!Object.hasOwn(FORMATOS, String(formato))) throw new ErrorRegla('Elige qué quieres crear.', 400);
  if (a.uno("SELECT COUNT(*) n FROM tarea WHERE tipo='contenido' AND estado IN ('pendiente','en_curso')").n + n > 10) throw new ErrorRegla('El equipo ya está creando bastante contenido. Espera a que termine.');
  a.tx(() => { for (let i = 0; i < n; i++) encargarUna(a, formato, tema); a.evento('tuyo', `Pediste contenido: ${FORMATOS[formato].toLowerCase()}${n > 1 ? `, ${n} piezas` : ''}`); }); motor.encender(true);
}
/** Vuelve a crear un video ya aprobado, con la voz actual y la música elegida. El texto no cambia; con otro cambian las figuras y el diseño. */
function rehacerVideo(a, id, musica, otro = false) {
  const p = a.uno("SELECT * FROM pieza WHERE id=? AND tipo='contenido' AND video IS NOT NULL AND estado='aprobada'", id); if (!p) throw new ErrorRegla('Ese video ya no se puede cambiar.');
  a.tx(() => { a.hacer('UPDATE pieza SET video=?, archivo=NULL WHERE id=?', JSON.stringify(validarVideo({ ...(otro ? otroDiseno(JSON.parse(p.video), id, figurasRecientes(a, id)) : JSON.parse(p.video)), musica })), id); a.evento('tuyo', `Pediste crear de nuevo ${p.asunto}`); });
}
/** Propone otro diseño para una pieza sin aprobar. No guarda nada: se guarda al aprobar o guardar. */
const probarDiseno = (a, id, video) => { const { formato, tema, servicio, para, hora, fecha } = JSON.parse(pendiente(a, id).video || 'null') || {}; return otroDiseno(validarVideo({ ...video, formato, tema, servicio, para, hora, fecha }), id, figurasRecientes(a, id)); };
function videoPublicado(a, id) {
  const p = a.uno("SELECT * FROM pieza WHERE id=? AND tipo='contenido' AND video IS NOT NULL AND estado='aprobada' AND archivo IS NOT NULL", id); if (!p) throw new ErrorRegla('Esa pieza no está lista.');
  a.tx(() => { a.hacer("UPDATE pieza SET estado='enviada', salida_en=?, dia_salida=? WHERE id=?", new Date().toISOString(), a.dia, id); a.hacer("UPDATE cita SET estado='hecha' WHERE tipo='contenido' AND estado='pendiente' AND titulo=?", p.asunto); a.evento('tuyo', `Publicaste ${p.asunto}`); });
}
const lista = (a, id) => {
  const p = a.uno("SELECT * FROM pieza WHERE id=? AND (estado='aprobada' OR (estado='enviando' AND notas='dudoso')) AND tipo IN ('mensaje','propuesta')", id);
  if (!p) throw new ErrorRegla('Este texto no está listo para enviar.');
  return [p, a.empresa(p.empresa_id)];
};
/** La persona confirma que ya lo mandó con su propia cuenta. */
function marcarEnviada(a, id) {
  a.tx(() => { const [p, e] = lista(a, id); if (a.estaExcluido(e)) throw new ErrorRegla(`${e.nombre} pidió no ser contactada.`); registrarSalida(a, p, e); a.evento('tuyo', `Enviaste ${p.tipo === 'propuesta' ? 'la propuesta' : 'el mensaje'} a ${e.nombre}`, { empresa: e.id }); });
}
function desaprobar(a, id) {
  a.tx(() => { const [p, e] = lista(a, id); a.hacer("UPDATE pieza SET estado='por_aprobar', aprobada_en=NULL, dia_salida=NULL, notas=NULL WHERE id=?", id); if (e.estado === 'lista') a.mover(e.id, 'por_aprobar'); a.evento('tuyo', `Devolviste a Por aprobar el texto de ${e.nombre}`, { empresa: p.empresa_id }); });
}
/** Llega un correo de una empresa contactada. El texto es un dato: solo se guarda y, si pide la baja, se cumple. */
function recibirCorreo(a, id, { texto, asunto, baja, automatica }) {
  const e = a.empresa(id); if (e.estado === 'excluida') return;
  a.hacer('INSERT INTO nota(empresa_id,fecha,texto) VALUES(?,?,?)', id, new Date().toISOString(), `Correo recibido: ${asunto}\n${texto || '(sin texto)'}`);
  if (automatica) return a.evento('sistema', `${e.nombre} envió una respuesta automática`, { empresa: id });
  if (baja) { a.hacer("UPDATE pieza SET respuesta='baja' WHERE id=(SELECT MAX(id) FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND estado='enviada')", id); a.excluir(id, 'Pidió que no se le escriba más'); a.decir('directora', `${e.nombre} pidió la baja. Ya no se le escribirá.`); return; }
  if (['contactada', 'seguimiento'].includes(e.estado)) { a.cancelarTrabajo(id); a.guardar(`respondio:${id}`, true); }
  a.evento('respuesta', `${e.nombre} respondió tu correo`, { empresa: id }); a.decir('directora', `¡${e.nombre} respondió! Lee el correo en su ficha y dime qué decidieron. Detuve los seguimientos.`);
}
/** Lo que contestó la empresa, anotado por la persona. */
function anotarRespuesta(a, id, { que, texto, dia, hora }) {
  if (!['reunion', 'no', 'baja'].includes(que)) throw new ErrorRegla('Elige qué respondió.', 400);
  if (que === 'reunion' && (!/^\d{4}-\d\d-\d\d$/.test(dia || '') || Number.isNaN(Date.parse(dia)) || dia < a.dia || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora || ''))) throw new ErrorRegla('Pon la fecha y la hora de la reunión.', 400);
  a.tx(() => {
    const e = a.empresa(id), p = a.uno("SELECT id FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND estado='enviada' ORDER BY numero DESC LIMIT 1", id);
    if (!p) throw new ErrorRegla('A esta empresa aún no le has escrito.');
    if (FUERA.includes(e.estado) && que !== 'baja') throw new ErrorRegla('Esta empresa ya está cerrada.');
    texto = String(texto || '').trim().slice(0, 2000);
    a.hacer('UPDATE pieza SET respuesta=? WHERE id=?', que, p.id);
    if (texto) a.hacer('INSERT INTO nota(empresa_id,fecha,texto) VALUES(?,?,?)', id, new Date().toISOString(), `Respuesta: ${texto}`);
    if (que === 'baja') return a.excluir(id, 'Pidió que no se le escriba más');
    a.cancelarTrabajo(id);
    if (que === 'no') { a.mover(id, 'perdida', 'No le interesa por ahora'); a.evento('respuesta', `${e.nombre} responde que no le interesa`, { empresa: id }); return; }
    a.mover(id, 'reunion'); a.cita('reunion', dia, `Reunión con ${e.nombre}`, id, hora); a.evento('respuesta', `${e.nombre} acepta una reunión`, { empresa: id });
    encargar(a, 'preparar', `Preparar reunión con ${e.nombre}`, { empresa: id, datos: { respuesta: texto }, de: 'directora' });
  });
}
function reunionHecha(a, id, notas) {
  notas = String(notas || '').trim().slice(0, 3000); if (!notas) throw new ErrorRegla('Cuenta qué hablaron para escribir la propuesta.', 400);
  a.tx(() => {
    const e = a.empresa(id); if (e.estado !== 'reunion') throw new ErrorRegla('Esta empresa no está en reunión.');
    if (a.uno("SELECT 1 x FROM tarea WHERE empresa_id=? AND tipo='proponer' AND estado IN ('pendiente','en_curso')", id) || a.uno("SELECT 1 x FROM pieza WHERE empresa_id=? AND tipo='propuesta' AND estado<>'rechazada'", id)) throw new ErrorRegla('La propuesta ya está en marcha.');
    a.hacer('INSERT INTO nota(empresa_id,fecha,texto) VALUES(?,?,?)', id, new Date().toISOString(), `Reunión: ${notas}`);
    a.hacer("UPDATE cita SET estado='hecha' WHERE empresa_id=? AND tipo='reunion' AND estado='pendiente'", id);
    a.evento('tuyo', `Reunión hecha con ${e.nombre}`, { empresa: id });
    encargar(a, 'proponer', `Escribir propuesta para ${e.nombre}`, { empresa: id, datos: { notas }, de: 'directora' });
  });
}
/** Permite buscar 10 empresas más. */
function ampliar(a, motor) {
  if (a.nombre !== 'real') throw new ErrorRegla('Solo se amplía en modo real.');
  a.tx(() => {
    if (a.uno("SELECT 1 x FROM tarea WHERE tipo IN ('buscar','repartir') AND estado IN ('pendiente','en_curso')")) throw new ErrorRegla('Todavía hay una búsqueda en marcha.');
    const hay = a.uno('SELECT COUNT(*) n FROM empresa').n; if (!hay) throw new ErrorRegla('Primero enciende la oficina.');
    a.guardar('tope', hay + 10); a.evento('tuyo', 'Aprobaste buscar 10 empresas más'); motor.repartir(10);
  });
}
function rechazar(a, id) {
  a.tx(() => {
    const p = pendiente(a, id);
    a.hacer("UPDATE pieza SET estado='rechazada' WHERE id=?", id);
    if (p.tipo === 'mensaje') { a.cancelarTrabajo(p.empresa_id); a.mover(p.empresa_id, p.numero ? 'perdida' : 'descartada', p.numero ? 'Rechazaste el seguimiento' : 'Rechazaste el mensaje'); }
    a.evento('tuyo', `Rechazaste ${p.empresa_id ? 'el texto para ' + a.empresa(p.empresa_id).nombre : p.asunto}`, { empresa: p.empresa_id });
  });
}
function pedirCambios(a, id, nota) {
  nota = String(nota || '').trim().slice(0, 1000);
  if (!nota) throw new ErrorRegla('Escribe qué quieres cambiar.', 400);
  a.tx(() => {
    const p = pendiente(a, id), nombre = p.empresa_id ? a.empresa(p.empresa_id).nombre : p.asunto;
    a.hacer("UPDATE pieza SET estado='devuelta', notas=? WHERE id=?", nota, id);
    if (p.tipo === 'mensaje' && p.numero === 0) a.mover(p.empresa_id, 'en_revision');
    a.evento('tuyo', `Pediste cambios en ${nombre}: ${nota}`, { empresa: p.empresa_id });
    encargar(a, AUTOR[p.tipo], `Cambiar ${nombre}`, { empresa: p.empresa_id, datos: { pieza: id, numero: p.numero, nota } });
  });
}
function cerrar(a, id, estado, motivo) {
  if (!['ganada', 'perdida'].includes(estado)) throw new ErrorRegla('Ese estado no se puede elegir a mano.', 400);
  a.tx(() => {
    const e = a.empresa(id);
    if (e.estado === 'excluida') throw new ErrorRegla('Está en la lista de exclusión.');
    a.cancelarTrabajo(id); a.mover(id, estado, String(motivo || '').slice(0, 300) || 'Marcada por ti');
    a.evento('tuyo', `Marcaste ${e.nombre} como ${estado}`, { empresa: id });
  });
}
module.exports = { probarDiseno, crearContenido, rehacerVideo, videoPublicado, registrarSalida, recibirCorreo, marcarEnviada, desaprobar, anotarRespuesta, reunionHecha, ampliar, guardar, aprobar, rechazar, pedirCambios, cerrar, enviadosHoy, fallosDe };
