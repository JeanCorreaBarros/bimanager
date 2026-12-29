'use strict';
// El plan de la Directora: metas, horario y qué toca hoy. La persona pone las cantidades y enciende la oficina; nada de esto envía ni publica.
const { sumarDias } = require('./almacen');
const { FORMATOS, encargarPlan, planDelDia, memoriaEditorial, fechasEntre, titulo } = require('./contenido');

const { puede } = require('./opciones'), { reparto } = require('./comun'), { equipoDe } = require('./agentes'), { encargarPropio } = require('./herramientas');

const HORAS = { abrir: 0, empresas: 0, mensajes: 1, contenido: 0, enviar: 3, publicar: 3, cierre: 9 }; // horas después del inicio
/** Con varios computadores en la empresa, solo el principal prepara el contenido y las tareas diarias. Así no salen repetidas. */
const metas = (a) => ({ ...a.ajustes.metas, ...(a.leer('secundario') || !puede(a, 'contenido') ? { contenidosPorDia: 0, extrasPorDia: 0 } : {}), ...(puede(a, 'clientes') ? {} : { empresasPorDia: 0, mensajesPorDia: 0, reunionesPorSemana: 0, clientesPorMes: 0 }) });
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const desde = (dia) => new Date(`${dia}T00:00:00`).toISOString();
const hora = (a, k) => `${String(metas(a).inicio + HORAS[k]).padStart(2, '0')}:00`;
const laborable = (a, dia = a.dia) => metas(a).finDeSemana || ![0, 6].includes(new Date(`${dia}T12:00:00Z`).getUTCDay());
/** Domingos y festivos se busca y se escribe, pero no se le escribe a nadie: los mensajes esperan al siguiente día. */
const seEnvia = (dia) => new Date(`${dia}T12:00:00Z`).getUTCDay() !== 0 && !fechasEntre(dia, dia).some((f) => f.festivo);
const envios = (a, dia = a.dia) => (seEnvia(dia) ? metas(a).mensajesPorDia : 0);
const GRUPO = { industria: ['de industria', 'de industria'], comercio: ['comercio', 'comercios'], servicios: ['de servicios o salud', 'de servicios o salud'], operacion: ['de logística, construcción o inmobiliaria', 'de logística, construcción o inmobiliaria'], colegios: ['colegio', 'colegios'] };
const busca = (a, cuantas, hay) => `${reparto(a, cuantas, hay).map(([g, k]) => cta(k, ...GRUPO[g])).join(', ')}${a.leer('enfoque') ? `. Enfoque: ${a.leer('enfoque')}` : ''}`;
const lunes = (dia) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
const hechosHoy = (a) => { const p = a.leer('plan'); return p?.dia === a.dia ? p.hechos : []; };
const n = (a, sql, ...p) => a.uno(sql, ...p).n;

const ES_REEL = "COALESCE(json_extract(video,'$.formato'),'reel')='reel'", TAREA_REEL = "COALESCE(json_extract(datos,'$.formato'),'reel')='reel'";
const contenidos = (a, reel) => {
  const f = `tipo='contenido' AND ${reel ? '' : 'NOT '}(${ES_REEL})`;
  return {
    hechos: n(a, `SELECT COUNT(*) n FROM pieza WHERE ${f} AND creada>=?`, desde(a.dia)), publicados: n(a, `SELECT COUNT(*) n FROM pieza WHERE ${f} AND estado='enviada' AND dia_salida=?`, a.dia),
    esperan: n(a, `SELECT COUNT(*) n FROM pieza WHERE ${f} AND estado IN ('en_revision','devuelta','por_aprobar','aprobada')`), encola: n(a, `SELECT COUNT(*) n FROM tarea WHERE tipo='contenido' AND estado IN ('pendiente','en_curso') AND json_extract(datos,'$.pieza') IS NULL AND ${reel ? '' : 'NOT '}(${TAREA_REEL})`),
  };
};
const cuentas = (a) => ({
  reels: contenidos(a, true), extras: contenidos(a, false),
  empresas: n(a, 'SELECT COUNT(*) n FROM empresa WHERE creada>=?', desde(a.dia)),
  escritos: n(a, "SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND creada>=?", desde(a.dia)),
  enviados: n(a, "SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND estado='enviada' AND dia_salida=?", a.dia),
  reuniones: n(a, "SELECT COUNT(DISTINCT empresa_id) n FROM evento WHERE tipo='respuesta' AND texto LIKE '%acepta una reunión' AND dia>=?", lunes(a.dia)),
  clientes: n(a, "SELECT COUNT(*) n FROM empresa WHERE estado='ganada' AND actualizada>=?", desde(a.dia.slice(0, 8) + '01')),
  mensajesEsperan: n(a, "SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND estado IN ('por_aprobar','aprobada')"),
  contenidoEspera: n(a, "SELECT COUNT(*) n FROM pieza WHERE tipo='contenido' AND estado IN ('en_revision','devuelta','por_aprobar','aprobada')"),
});
const enMarcha = (a, donde) => n(a, `SELECT COUNT(*) n FROM tarea WHERE estado IN ('pendiente','en_curso') AND (${donde})`);
const BUSCANDO = "tipo IN ('buscar','repartir')";
/** Si se acumulan tres días de trabajo sin revisar, no se prepara más: gastaría tu plan en textos que nadie lee. */
const cupo = (meta, esperan) => Math.max(0, Math.min(meta, meta * 3 - esperan));

const deRedes = (m) => [m.contenidosPorDia && cta(m.contenidosPorDia, 'reel', 'reels'), m.extrasPorDia && cta(m.extrasPorDia, 'pieza más', 'piezas más')].filter(Boolean).join(' y ');
/** Si la meta de contenido sube con el día ya repartido, encarga solo lo que falta. Una vez por cada subida. */
function completar(a, ahora) {
  const p = a.leer('plan'), m = metas(a), c = cuentas(a), pedido = p.pedido || { reels: c.reels.hechos + c.reels.encola, extras: c.extras.hechos + c.extras.encola };
  const quiere = { reels: Math.max(0, m.contenidosPorDia - pedido.reels), extras: Math.max(0, m.extrasPorDia - pedido.extras) }; if (!quiere.reels && !quiere.extras) return false;
  return a.tx(() => {
    a.guardar('plan', { ...p, pedido: { reels: Math.max(pedido.reels, m.contenidosPorDia), extras: Math.max(pedido.extras, m.extrasPorDia) } });
    const reels = Math.min(quiere.reels, cupo(m.contenidosPorDia, c.reels.esperan + c.reels.encola)), extras = Math.min(quiere.extras, cupo(m.extrasPorDia, c.extras.esperan + c.extras.encola)), l = reels || extras ? encargarPlan(a, { reels, extras }, { ahora }) : [];
    if (l.length) a.decir('directora', `Completo el contenido de hoy: ${l.map(titulo).join('; ')}. Te llegará a Por aprobar.`);
    return true;
  });
}
/** Encarga lo que ya toca según la hora. Cada paso se marca junto con sus tareas: un corte no lo repite. */
function planificar(a, motor, ahora) {
  const hechos = hechosHoy(a), toca = (k) => !hechos.includes(k) && ahora >= hora(a, k), m = metas(a);
  const paso = (laborable(a) ? ['abrir', 'contenido', 'empresas', 'cierre'] : ['contenido']).find( // el contenido sale todos los días; la búsqueda de empresas, solo los de trabajo
    (k) => toca(k) && !(k === 'empresas' && enMarcha(a, BUSCANDO)) && !(k === 'cierre' && (!hechos.includes('empresas') || enMarcha(a, '1'))));
  if (!paso) return hechos.includes('contenido') && completar(a, ahora);
  a.tx(() => {
    const c = cuentas(a); a.guardar('plan', { ...(hechos.length ? a.leer('plan') : {}), dia: a.dia, hechos: [...hechos, paso], ...(paso === 'contenido' ? { pedido: { reels: m.contenidosPorDia, extras: m.extrasPorDia } } : {}) });
    if (paso === 'abrir') {
      const suyos = clientes(a).filter((x) => x.sigue).length;
      a.decir('directora', `Metas de hoy: ${cta(m.empresasPorDia, 'cliente nuevo', 'clientes nuevos')}, ${envios(a) ? cta(envios(a), 'mensaje enviado', 'mensajes enviados') : 'sin envíos por ser domingo o festivo'} y, para tus redes, ${deRedes(m) || 'nada nuevo'}.${c.mensajesEsperan ? ` Tienes ${cta(c.mensajesEsperan, 'mensaje', 'mensajes')} por revisar o enviar.` : ''}${suyos ? ` Hoy ${suyos === 1 ? 'toca 1 seguimiento' : `tocan ${suyos} seguimientos`}.` : ''} El horario está en Plan del día.`);
      a.evento('orden', 'La Directora abre el día con sus metas', { agente: 'directora' });
      if (!a.leer('secundario')) for (const x of equipoDe(a)) if (x.diario && !n(a, "SELECT COUNT(*) n FROM tarea WHERE tipo='encargo' AND agente=? AND estado IN ('pendiente','en_curso')", x.id)) encargarPropio(a, x.id, x.diario, 'directora');
    }
    if (paso === 'empresas') {
      const k = cupo(m.empresasPorDia, c.mensajesEsperan);
      if (k) { a.guardar('tope', n(a, 'SELECT COUNT(*) n FROM empresa') + k); motor.repartir(k); } else if (m.empresasPorDia) a.decir('directora', `Hoy no busco más empresas: hay ${c.mensajesEsperan} mensajes esperándote. Revísalos y mañana seguimos.`);
    }
    if (paso === 'contenido') {
      const reels = cupo(m.contenidosPorDia, c.reels.esperan + c.reels.encola), extras = cupo(m.extrasPorDia, c.extras.esperan + c.extras.encola), l = reels || extras ? encargarPlan(a, { reels, extras }) : [];
      const hay = l.find((p) => p.fecha), pide = m.contenidosPorDia + m.extrasPorDia;
      if (l.length) a.decir('directora', `Contenido de hoy: ${l.map(titulo).join('; ')}.${hay ? ` Ya tuve en cuenta ${hay.fecha.nombre}.` : ''} Te llegará a Por aprobar.`);
      if (pide && l.length < pide) a.decir('directora', `Preparo menos contenido porque hay ${cta(c.contenidoEspera, 'pieza', 'piezas')} sin publicar. Publícalas o recházalas y sigo.`);
    }
    if (paso === 'cierre') {
      const espera = c.mensajesEsperan + c.contenidoEspera;
      a.decir('directora', `Cierre del día. Clientes nuevos: ${c.empresas} de ${m.empresasPorDia}. Mensajes enviados: ${c.enviados}${envios(a) ? ` de ${envios(a)}` : ''}. Reels publicados: ${c.reels.publicados} de ${m.contenidosPorDia}. Otras piezas: ${c.extras.publicados} de ${m.extrasPorDia}.${espera ? ` ${cta(espera, 'pieza espera', 'piezas esperan')} por ti.` : ''}`);
      a.evento('resumen', 'La Directora cierra el día', { agente: 'directora' });
    }
  });
  return true;
}

/** Lo que hay que mover hoy con cada cliente, de más a menos urgente. sigue: es seguimiento de algo anterior. */
function clientes(a) {
  const l = [], ve = (sql, fn, ...p) => { for (const x of a.todos(sql, ...p)) if (!l.some((y) => y.empresa === x.empresa_id)) l.push({ empresa: x.empresa_id, nombre: x.nombre, sigue: true, hora: '', ...fn(x) }); };
  const atras = (x) => { const d = Math.round((Date.parse(a.dia) - Date.parse(x)) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
  ve("SELECT c.empresa_id, e.nombre, c.hora FROM cita c JOIN empresa e ON e.id=c.empresa_id WHERE c.tipo='reunion' AND c.estado='pendiente' AND c.dia=? AND e.estado='reunion' ORDER BY c.hora", (x) => ({ texto: 'Tienes reunión hoy. Mira la preparación en su ficha', hora: x.hora || '', va: 'ficha' }), a.dia);
  ve("SELECT e.id empresa_id, e.nombre FROM empresa e WHERE e.estado IN ('contactada','seguimiento') AND EXISTS (SELECT 1 FROM ajuste WHERE clave='respondio:'||e.id)", () => ({ texto: 'Respondió. Lee su correo y anota qué dijo', va: 'ficha' }));
  ve("SELECT e.id empresa_id, e.nombre FROM empresa e WHERE e.estado='reunion' AND NOT EXISTS (SELECT 1 FROM cita WHERE empresa_id=e.id AND tipo='reunion' AND estado='pendiente' AND dia>=?) AND NOT EXISTS (SELECT 1 FROM pieza WHERE empresa_id=e.id AND tipo='propuesta' AND estado<>'rechazada') AND NOT EXISTS (SELECT 1 FROM tarea WHERE empresa_id=e.id AND tipo='proponer' AND estado IN ('pendiente','en_curso'))", () => ({ texto: 'Ya pasó la reunión. Cuenta cómo te fue y se escribe la propuesta', va: 'ficha' }), a.dia);
  ve("SELECT p.id, p.empresa_id, e.nombre, p.estado, p.numero, p.tipo, p.aprobada_en FROM pieza p JOIN empresa e ON e.id=p.empresa_id WHERE p.tipo IN ('mensaje','propuesta') AND p.estado IN ('por_aprobar','aprobada') ORDER BY p.tipo='propuesta' DESC, p.numero DESC, p.estado='aprobada' DESC, p.id", (x) => {
    const que = x.tipo === 'propuesta' ? 'La propuesta' : x.numero ? `El seguimiento ${x.numero}` : 'El primer mensaje', o = x.tipo === 'propuesta' ? 'a' : 'o';
    return { sigue: x.numero > 0 || x.tipo === 'propuesta' || x.estado === 'aprobada', pieza: x.id, va: 'aprobar', hora: hora(a, 'enviar'), texto: x.estado === 'aprobada' ? `${que} está aprobad${o} pero no se ha enviado` : `${que} espera tu revisión` };
  });
  ve("SELECT t.empresa_id, e.nombre FROM tarea t JOIN empresa e ON e.id=t.empresa_id WHERE t.tipo='redactar' AND t.estado IN ('pendiente','en_curso') AND json_extract(t.datos,'$.numero')>0", () => ({ texto: 'El equipo escribe su seguimiento', hora: hora(a, 'mensajes') }));
  ve("SELECT p.empresa_id, e.nombre, p.dia_salida FROM pieza p JOIN empresa e ON e.id=p.empresa_id WHERE e.estado='propuesta' AND p.tipo='propuesta' AND p.estado='enviada' AND p.dia_salida<=? ORDER BY p.dia_salida", (x) => ({ texto: `Tiene tu propuesta desde ${atras(x.dia_salida)}. Pregunta si la leyeron`, va: 'ficha' }), sumarDias(a.dia, -a.ajustes.limites.diasEntreSeguimientos));
  return l;
}
/** Las piezas de hoy, con su hora y cómo va cada una. Antes de encargarlas muestra lo previsto. */
function agenda(a, previstas) {
  const l = a.todos("SELECT id,asunto,estado,archivo,video FROM pieza WHERE tipo='contenido' AND video IS NOT NULL AND estado<>'rechazada' AND (json_extract(video,'$.para')=? OR dia_salida=?)", a.dia, a.dia).map((p) => { const v = JSON.parse(p.video); return { id: p.id, formato: v.formato || 'reel', hora: v.hora || '', texto: p.asunto.replace(/^[^:]+:\s*/, ''), fecha: v.fecha?.nombre || '', estado: p.estado === 'enviada' ? 'publicada' : p.estado === 'aprobada' ? (p.archivo ? 'lista' : 'creando') : p.estado === 'por_aprobar' ? 'aprobar' : 'haciendo' }; });
  for (const t of a.todos("SELECT datos,estado FROM tarea WHERE tipo='contenido' AND estado IN ('pendiente','en_curso','fallida') AND json_extract(datos,'$.pieza') IS NULL")) { const d = JSON.parse(t.datos); if (d.para === a.dia) l.push({ formato: d.formato, hora: d.hora, texto: d.tema, fecha: d.fecha?.nombre || '', estado: t.estado === 'fallida' ? 'fallida' : t.estado === 'en_curso' ? 'haciendo' : 'cola' }); }
  for (const p of previstas) if (p.para === a.dia) l.push({ formato: p.formato, hora: p.hora, texto: p.tema, fecha: p.fecha?.nombre || '', estado: 'prevista' });
  return l.map((x) => ({ ...x, formato: FORMATOS[x.formato] })).sort((x, y) => ((x.hora || '99') < (y.hora || '99') ? -1 : 1));
}
/** Lo que muestra la pantalla Plan del día. */
function estadoPlan(a) {
  const m = metas(a), c = cuentas(a), hechos = hechosHoy(a), citas = a.todos("SELECT c.tipo,c.dia,c.hora,c.titulo,c.empresa_id empresa FROM cita c WHERE c.estado='pendiente' AND c.tipo IN ('seguimiento','reunion') ORDER BY c.dia,c.hora"), hayEmpresas = n(a, 'SELECT COUNT(*) n FROM empresa');
  const buscando = enMarcha(a, BUSCANDO) > 0, escribiendo = enMarcha(a, "tipo IN ('analizar','puntuar','ofertar','redactar') OR (tipo='revisar' AND empresa_id IS NOT NULL)") > 0, grabando = enMarcha(a, "tipo='contenido' OR (tipo='revisar' AND empresa_id IS NULL)") > 0;
  const memoria = memoriaEditorial(a); memoria.uso = { ...memoria.uso }; // copia: mirar los días que vienen no gasta temas
  const cantidades = { reels: m.contenidosPorDia, extras: m.extrasPorDia }, dias = Array.from({ length: 7 }, (_, i) => (i || !hechos.includes('contenido') ? planDelDia(a, sumarDias(a.dia, i), cantidades, memoria) : [])), todas = dias.flat();
  const P = (clave, quien, texto, x) => ({ clave, hora: hora(a, clave), quien, texto, ...x });
  return {
    laborable: laborable(a), clientes: clientes(a), esperanRespuesta: n(a, "SELECT COUNT(*) n FROM empresa e WHERE e.estado IN ('contactada','seguimiento') AND NOT EXISTS (SELECT 1 FROM ajuste WHERE clave='respondio:'||e.id)"),
    metas: [['Clientes nuevos hoy', c.empresas, m.empresasPorDia], ['Mensajes enviados hoy', c.enviados, envios(a)], ['Reels publicados hoy', c.reels.publicados, m.contenidosPorDia], ['Imágenes, historias y galerías hoy', c.extras.publicados, m.extrasPorDia], ['Reuniones esta semana', c.reuniones, m.reunionesPorSemana], ['Clientes ganados este mes', c.clientes, m.clientesPorMes]].filter((_, i) => puede(a, i === 2 || i === 3 ? 'contenido' : 'clientes')).map(([texto, llevas, meta]) => ({ texto, llevas, meta })),
    agenda: agenda(a, dias[0]), proximas: fechasEntre(a.dia, sumarDias(a.dia, 45)).map(({ dia, nombre, festivo }) => ({ dia, nombre, festivo })),
    pasos: [
      P('abrir', 'Directora', 'Abrir el día y repartir las metas', { listo: hechos.includes('abrir') }),
      deRedes(m) && P('contenido', 'Creador de contenido', `Preparar ${deRedes(m)} para tus redes`, { llevas: c.reels.hechos + c.extras.hechos, meta: m.contenidosPorDia + m.extrasPorDia, listo: hechos.includes('contenido') && !grabando, activo: grabando, siempre: true }),
      m.empresasPorDia && P('empresas', 'Investigador', `Buscar ${cta(m.empresasPorDia, 'cliente nuevo', 'clientes nuevos')}`, { detalle: busca(a, m.empresasPorDia, hechos.includes('empresas') ? Math.max(0, hayEmpresas - c.empresas) : hayEmpresas), llevas: c.empresas, meta: m.empresasPorDia, listo: hechos.includes('empresas') && !buscando, activo: buscando }),
      puede(a, 'clientes') && P('mensajes', 'Analista, Estratega y Redactora', 'Analizar las empresas y escribir mensajes y seguimientos', { llevas: c.escritos, listo: hechos.includes('empresas') && !buscando && !escribiendo, activo: escribiendo }),
      envios(a) > 0 && P('enviar', 'tu', `Revisar y enviar ${cta(envios(a), 'mensaje', 'mensajes')}, primero los seguimientos`, { llevas: c.enviados, meta: envios(a), listo: c.enviados >= envios(a), hay: c.mensajesEsperan }),
      deRedes(m) && P('publicar', 'tu', 'Publicar el contenido de hoy, cada pieza a su hora', { llevas: c.reels.publicados + c.extras.publicados, meta: m.contenidosPorDia + m.extrasPorDia, listo: c.reels.publicados + c.extras.publicados >= m.contenidosPorDia + m.extrasPorDia, hay: c.contenidoEspera, siempre: true }),
      P('cierre', 'Directora', 'Comparar el día con las metas', { listo: hechos.includes('cierre') }),
    ].filter(Boolean),
    semana: Array.from({ length: 7 }, (_, i) => { const dia = sumarDias(a.dia, i), si = laborable(a, dia), de = (t) => citas.filter((x) => x.tipo === t && (x.dia === dia || (!i && t === 'seguimiento' && x.dia < dia))), cuantas = (t) => de(t).length;
      return { dia, laborable: si, empresas: si ? m.empresasPorDia : 0, busca: si && m.empresasPorDia ? busca(a, m.empresasPorDia, hayEmpresas + m.empresasPorDia * (i - (hechos.includes('empresas') ? 1 : 0))) : '', citas: [...de('reunion'), ...de('seguimiento')].map(({ tipo, hora: h, titulo: texto, empresa }) => ({ tipo, hora: h || '', texto, empresa })), mensajes: envios(a, dia), fechas: fechasEntre(dia, dia).map((f) => f.nombre), piezas: (i ? todas.filter((p) => p.para === dia).sort((x, y) => (x.hora < y.hora ? -1 : 1)) : []).map((p) => ({ formato: FORMATOS[p.formato], hora: p.hora, tema: p.tema, fecha: p.fecha?.nombre || '' })), seguimientos: cuantas('seguimiento'), reuniones: cuantas('reunion') }; }),
  };
}
module.exports = { planificar, estadoPlan };
