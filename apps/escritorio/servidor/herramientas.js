'use strict';
// Todo lo que un agente puede hacer. No hay ninguna herramienta para enviar ni publicar.
const { equipoDe } = require('./agentes');
const { ErrorRegla, revisarMensaje, claveContacto, MAX_SEGUIMIENTOS, TAMANO_PILOTO } = require('./reglas');
const { validarVideo, sinRepetir, figurasRecientes } = require('./videos');

const DURACION = { repartir: 9000, resumir: 6000, buscar: 5000, analizar: 5500, puntuar: 3500, ofertar: 5500, redactar: 6500, revisar: 4500, contenido: 9000, demo: 9000, preparar: 8000, proponer: 9000, encargo: 9000 };
const AGENTE = { repartir: 'directora', resumir: 'directora', buscar: 'investigador', analizar: 'analista', puntuar: 'analista', ofertar: 'estratega', redactar: 'redactora', revisar: 'calidad', contenido: 'creador', demo: 'demos', preparar: 'ventas', proponer: 'ventas' };
const AUTOR = { mensaje: 'redactar', contenido: 'contenido', demo: 'demo', propuesta: 'proponer' };
const FUERA = ['excluida', 'perdida', 'ganada', 'descartada'];

function encargar(a, tipo, titulo, { empresa = null, datos = {}, de = null, agente = AGENTE[tipo] } = {}) {
  a.hacer('INSERT INTO tarea(tipo,agente,empresa_id,datos,titulo,duracion,creada) VALUES(?,?,?,?,?,?,?)', tipo, agente, empresa, JSON.stringify(datos), titulo, DURACION[tipo], new Date().toISOString());
  if (de && de !== agente) a.evento('entrega', titulo, { agente: de, para: agente, empresa });
}

/** Da un trabajo a un agente propio, o a uno de los nueve con permisos o funciones nuevas. */
function encargarPropio(a, quien, texto, de = null) {
  const x = equipoDe(a).find((e) => e.encargos && e.id === quien); texto = String(texto || '').trim().slice(0, 1000); if (!x || !texto) return null;
  encargar(a, 'encargo', texto.split('\n')[0].slice(0, 120), { datos: { texto }, agente: x.id, de }); return x;
}

function nuevaPieza(a, { tipo, empresa = null, numero = 0, canal = null, asunto = null, cuerpo, variante = null, pieza = null, video = null }, de) {
  if (pieza) { // corrección de una pieza devuelta
    const p = a.uno('SELECT * FROM pieza WHERE id=?', pieza);
    if (!p || p.estado !== 'devuelta') throw new ErrorRegla('Esa pieza ya no espera cambios.');
    a.hacer("UPDATE pieza SET asunto=?, cuerpo=?, video=?, estado='en_revision' WHERE id=?", asunto, cuerpo, video, pieza);
  } else {
    pieza = Number(a.hacer('INSERT INTO pieza(tipo,empresa_id,numero,canal,asunto,cuerpo,variante,video,creada) VALUES(?,?,?,?,?,?,?,?,?)', tipo, empresa, numero, canal, asunto, cuerpo, variante, video, new Date().toISOString()).lastInsertRowid);
  }
  encargar(a, 'revisar', `Revisar ${empresa ? a.empresa(empresa).nombre : 'contenido'}`, { empresa, datos: { pieza }, de });
  return pieza;
}

const ACCIONES = {
  repartir_trabajo(a, { grupos } = {}) {
    if (grupos) {
      for (const [grupo, cupo] of grupos) encargar(a, 'buscar', `Buscar ${cupo} de ${grupo}`, { datos: { grupo, cupo } });
      a.evento('orden', `La Directora reparte la búsqueda en ${a.ajustes.empresa.pais}`, { agente: 'directora' });
      return;
    }
    const faltan = TAMANO_PILOTO - a.uno('SELECT COUNT(*) n FROM empresa').n - a.uno("SELECT COUNT(*) n FROM tarea WHERE tipo='buscar' AND estado IN ('pendiente','en_curso')").n;
    for (let i = 0; i < faltan; i++) encargar(a, 'buscar', 'Buscar una empresa');
    encargar(a, 'contenido', 'Preparar un video para redes');
    a.evento('orden', `La Directora reparte el piloto de ${TAMANO_PILOTO} empresas`, { agente: 'directora' });
    a.decir('directora', `Equipo en marcha. Buscaremos ${TAMANO_PILOTO} empresas y pararemos ahí. Los mensajes te llegarán a Por aprobar.`);
  },
  escribir_resumen(a, { texto }) { a.decir('directora', texto); a.evento('resumen', 'La Directora escribe el resumen', { agente: 'directora' }); },

  guardar_empresa(a, e) {
    if (!Array.isArray(e.datos) || e.datos.some((d) => !d.campo || !d.valor || (d.valor !== 'sin confirmar' && !d.fuente))) throw new ErrorRegla('Cada dato necesita su fuente.');
    const contacto = claveContacto(e.contacto), clave = claveContacto(e.web) || e.nombre.toLowerCase();
    if (a.uno('SELECT 1 x FROM exclusion WHERE clave IN (?,?)', clave, contacto || '-')) throw new ErrorRegla('Esa empresa está en la lista de exclusión.');
    if (a.ajeno(clave, contacto)) throw new ErrorRegla('Esa empresa ya la atiende otro computador o pidió la baja.');
    const ya = new Date().toISOString();
    const id = Number(a.hacer('INSERT INTO empresa(clave,nombre,sector,web,canal,contacto,contacto_clave,datos,creada,actualizada) VALUES(?,?,?,?,?,?,?,?,?,?)', clave, e.nombre, e.sector, e.web, e.canal, e.contacto, contacto, JSON.stringify(e.datos), ya, ya).lastInsertRowid);
    a.evento('avance', `Encontrada: ${e.nombre}`, { agente: 'investigador', empresa: id });
    encargar(a, 'analizar', `Analizar ${e.nombre}`, { empresa: id, de: 'investigador' });
  },
  guardar_hallazgos(a, { empresas, fuera, grupo, cupo, vuelta }) {
    let n = 0;
    for (const e of empresas) { if (a.uno('SELECT COUNT(*) n FROM empresa').n >= a.tope || n >= cupo) break; ACCIONES.guardar_empresa(a, e); n++; }
    a.guardar('descartes', [...(a.leer('descartes') || []), ...fuera.map((f) => f.dominio)].slice(-200));
    for (const f of fuera) a.evento('sistema', `${f.nombre} no entra: ${f.motivo}`, { agente: 'investigador' });
    const faltan = Math.min(cupo - n, a.tope - a.uno('SELECT COUNT(*) n FROM empresa').n);
    if (faltan > 0 && vuelta < 4) encargar(a, 'buscar', `Buscar ${faltan} más de ${grupo}`, { datos: { grupo, cupo: faltan, vuelta: vuelta + 1 } });
    else if (faltan > 0) a.evento('sistema', `Faltaron ${faltan} de ${grupo}: no aparecieron más con datos comprobables`, { agente: 'investigador' });
  },
  guardar_problemas(a, { empresa, problemas, razones }) {
    if (problemas.some((p) => !p.texto || !p.prueba)) throw new ErrorRegla('Cada problema necesita una prueba.');
    a.hacer('UPDATE empresa SET problemas=? WHERE id=?', JSON.stringify(problemas), empresa); a.mover(empresa, 'analizada');
    const { nombre } = a.empresa(empresa);
    a.evento('avance', `${nombre}: ${problemas.length} ${problemas.length === 1 ? 'problema comprobable' : 'problemas comprobables'}`, { agente: 'analista', empresa });
    encargar(a, 'puntuar', `Puntuar ${nombre}`, { empresa, datos: { razones } });
  },
  guardar_puntuacion(a, { empresa, razones }) {
    if (!razones.length || razones.some((r) => !r.porque || r.puntos < 0 || r.puntos > r.max) || razones.reduce((s, r) => s + r.max, 0) !== 100) throw new ErrorRegla('La puntuación debe sumar sobre 100 y explicar cada parte.');
    const total = razones.reduce((s, r) => s + r.puntos, 0), { nombre } = a.empresa(empresa);
    a.hacer('UPDATE empresa SET puntuacion=?, razones=? WHERE id=?', total, JSON.stringify(razones), empresa); a.mover(empresa, 'puntuada');
    a.evento('avance', `${nombre}: ${total} de 100`, { agente: 'analista', empresa });
    const min = a.ajustes.limites.puntuacionMinima;
    if (total < min) { a.mover(empresa, 'descartada', `Puntuación ${total}, por debajo del mínimo de ${min}`); a.evento('avance', `${nombre} se descarta: no la necesita lo suficiente`, { agente: 'analista', empresa }); } else encargar(a, 'ofertar', `Elegir oferta para ${nombre}`, { empresa, de: 'analista' });
  },
  guardar_oferta(a, { empresa, servicio, beneficio, porque }) {
    const e = a.empresa(empresa);
    if (!a.ajustes.servicios.some((s) => s.nombre === servicio)) throw new ErrorRegla('Ese servicio no está en Ajustes.');
    a.hacer('UPDATE empresa SET oferta=? WHERE id=?', JSON.stringify({ servicio, beneficio, porque }), empresa); a.mover(empresa, 'con_oferta');
    a.evento('avance', `${e.nombre}: ofrecer ${servicio.replace(/^./, (l) => l.toLowerCase())}`, { agente: 'estratega', empresa });
    encargar(a, 'redactar', `Escribir a ${e.nombre}`, { empresa, datos: { numero: 0 }, de: 'estratega' });
    if (e.puntuacion >= 80) encargar(a, 'demo', `Preparar muestra para ${e.nombre}`, { empresa, de: 'estratega' });
  },
  guardar_borrador(a, b) {
    if (!Number.isInteger(b.numero) || b.numero < 0 || b.numero > MAX_SEGUIMIENTOS) throw new ErrorRegla(`Como máximo ${MAX_SEGUIMIENTOS} seguimientos.`);
    const e = a.empresa(b.empresa);
    if (a.estaExcluido(e) || FUERA.includes(e.estado)) throw new ErrorRegla('A esta empresa ya no se le escribe.');
    if (b.numero === 0) a.mover(b.empresa, 'en_revision');
    nuevaPieza(a, { ...b, tipo: 'mensaje', canal: e.canal }, 'redactora');
    a.evento('avance', b.pieza ? `Mensaje corregido para ${e.nombre}` : b.numero ? `Seguimiento ${b.numero} escrito para ${e.nombre}` : `Mensaje escrito para ${e.nombre}`, { agente: 'redactora', empresa: b.empresa });
  },
  guardar_contenido(a, b) { nuevaPieza(a, { ...b, video: b.video ? JSON.stringify(sinRepetir(validarVideo(b.video), figurasRecientes(a, b.pieza || 0))) : null, empresa: null, tipo: 'contenido' }, 'creador'); a.evento('avance', `Contenido listo para revisar: ${b.asunto}`, { agente: 'creador' }); },
  guardar_demo(a, b) { nuevaPieza(a, { ...b, tipo: 'demo' }, 'demos'); a.evento('avance', `Muestra preparada para ${a.empresa(b.empresa).nombre}`, { agente: 'demos', empresa: b.empresa }); },
  guardar_preparacion(a, { empresa, preparacion }) {
    a.hacer('UPDATE empresa SET preparacion=? WHERE id=?', JSON.stringify(preparacion), empresa);
    a.evento('avance', `Reunión preparada con ${a.empresa(empresa).nombre}`, { agente: 'ventas', empresa });
  },
  guardar_propuesta(a, b) { nuevaPieza(a, { ...b, tipo: 'propuesta', canal: a.empresa(b.empresa).canal }, 'ventas'); a.evento('avance', `Propuesta escrita para ${a.empresa(b.empresa).nombre}`, { agente: 'ventas', empresa: b.empresa }); },

  /** Lo que entrega un agente propio. Queda para leer: no crea mensajes ni publicaciones. */
  guardar_informe(a, { tarea, titulo, texto }) {
    const t = a.uno("SELECT * FROM tarea WHERE id=? AND tipo='encargo'", tarea); if (!t) throw new ErrorRegla('Ese trabajo ya no existe.');
    titulo = String(titulo || '').trim().slice(0, 200) || t.titulo; texto = String(texto || '').trim().slice(0, 6000); if (!texto) throw new ErrorRegla('El informe está vacío.');
    const nombre = equipoDe(a).find((x) => x.id === t.agente)?.nombre || 'Agente';
    a.hacer('UPDATE tarea SET datos=? WHERE id=?', JSON.stringify({ ...JSON.parse(t.datos), informe: { titulo, texto } }), tarea);
    a.evento('avance', `${nombre} entregó: ${titulo}`, { agente: t.agente }); a.decir('directora', `${nombre} entregó «${titulo}».\n\n${texto}`);
  },
  dictaminar(a, { pieza, fallos = [] }) {
    const p = a.uno('SELECT * FROM pieza WHERE id=?', pieza);
    if (!p || p.estado !== 'en_revision') throw new ErrorRegla('Esa pieza ya no está en revisión.');
    const empresa = p.empresa_id && a.empresa(p.empresa_id), nombre = empresa ? empresa.nombre : p.asunto;
    // El código revisa por su cuenta: el agente puede añadir fallos, nunca quitarlos.
    const todos = [...fallos, ...(p.tipo === 'mensaje' ? revisarMensaje(p, { empresa, ajustes: a.ajustes }).map((f) => f.texto) : [])];
    const vueltas = a.uno("SELECT COUNT(*) n FROM tarea WHERE tipo='revisar' AND json_extract(datos,'$.pieza')=?", pieza).n;
    if (todos.length && vueltas < 4) {
      const nota = todos.join(' ');
      a.hacer("UPDATE pieza SET estado='devuelta', notas=? WHERE id=?", nota, pieza);
      a.evento('devuelta', `${nombre}: devuelto. ${nota}`, { agente: 'calidad', para: AGENTE[AUTOR[p.tipo]], empresa: p.empresa_id });
      encargar(a, AUTOR[p.tipo], `Corregir ${nombre}`, { empresa: p.empresa_id, datos: { pieza, numero: p.numero, nota }, de: 'calidad' });
    } else {
      a.hacer("UPDATE pieza SET estado='por_aprobar', notas=? WHERE id=?", todos.length ? todos.join(' ') : null, pieza);
      if (p.tipo === 'mensaje' && p.numero === 0) a.mover(p.empresa_id, 'por_aprobar');
      a.evento('por_aprobar', `${nombre}: espera tu aprobación`, { agente: 'calidad', empresa: p.empresa_id });
    }
  },
};

/** Única puerta de entrada de los agentes. */
function usar(almacen, agente, herramienta, args) {
  const ficha = equipoDe(almacen).find((x) => x.id === agente);
  if (!ficha || !ficha.herramientas.includes(herramienta) || !Object.hasOwn(ACCIONES, herramienta)) throw new ErrorRegla(`${agente} no tiene permiso para usar "${herramienta}".`, 403);
  return almacen.tx(() => ACCIONES[herramienta](almacen, args || {}));
}
module.exports = { usar, encargar, encargarPropio, AUTOR, FUERA, nombres: Object.keys(ACCIONES) };
