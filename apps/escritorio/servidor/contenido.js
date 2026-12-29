'use strict';
// Plan editorial: qué se publica cada día, sobre qué tema y para qué fecha. Aquí no se escribe ni se publica nada.
const { encargar } = require('./herramientas');
const { sumarDias } = require('./almacen');

const FORMATOS = { reel: 'Reel', imagen: 'Imagen', historia: 'Historia', galeria: 'Galería' };
/** Horas sugeridas, contadas desde el inicio del día. Son un orden para trabajar, no una promesa de alcance. */
const HORAS = { reel: [3, 6, 8, 9, 10, 11], historia: [4, 7, 9], imagen: [5, 7, 9], galeria: [7, 5, 9] };

// ---------- Fechas de Colombia ----------
const dos = (n) => String(n).padStart(2, '0'), semana = (d) => new Date(`${d}T12:00:00Z`).getUTCDay();
const lunesSiguiente = (d) => sumarDias(d, (8 - semana(d)) % 7); // Ley Emiliani: si no cae lunes, pasa al siguiente
/** El n-ésimo día de la semana de un mes; n = -1 es el último. */
const enesimo = (a, m, dia, n) => { if (n > 0) { const p = `${a}-${dos(m)}-01`; return sumarDias(p, ((dia - semana(p) + 7) % 7) + (n - 1) * 7); } const u = sumarDias(m === 12 ? `${a + 1}-01-01` : `${a}-${dos(m + 1)}-01`, -1); return sumarDias(u, -((semana(u) - dia + 7) % 7)); };
function pascua(a) { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j, m = 3 + Math.floor((l + 40) / 44); return `${a}-${dos(m)}-${dos(l + 28 - 31 * Math.floor(m / 4))}`; }
const memoria = new Map();
/** saludo: qué decir ese día. prepara: tema útil para los días anteriores. Sin ninguno, solo se ve en el calendario. */
function fechasDelAno(a) {
  if (memoria.has(a)) return memoria.get(a);
  const p = pascua(a), f = (dia, nombre, x = {}) => ({ dia, nombre, festivo: false, ...x }), F = (dia, nombre, x = {}) => f(dia, nombre, { festivo: true, ...x }), md = (m, d) => `${a}-${dos(m)}-${dos(d)}`;
  const puente = (dia, nombre) => F(lunesSiguiente(dia), nombre, { formato: 'historia', saludo: 'Es lunes festivo en Colombia. Desea un buen puente, sin explicar el motivo religioso, y deja una idea breve para volver el martes con el trabajo en orden.' });
  const l = [
    F(md(1, 1), 'Año Nuevo', { saludo: 'Feliz año a clientes y equipos, con ánimo y sin prometer resultados.', prepara: 'cómo empezar el año con los procesos de la empresa en orden' }), puente(md(1, 6), 'Reyes Magos'),
    f(sumarDias(p, -50), 'Carnaval de Barranquilla', { saludo: 'Es sábado de Carnaval y somos de Barranquilla. Saluda con alegría y respeto por la tradición.', prepara: 'cómo atender pedidos y mensajes en los días de Carnaval, cuando el equipo es más pequeño' }),
    f(md(3, 8), 'Día de la Mujer', { saludo: 'Reconoce con respeto el trabajo de las mujeres en las empresas. Sin flores, sin frases de cajón y sin vender.' }), puente(md(3, 19), 'San José'),
    f(md(3, 31), 'Plazo para renovar la matrícula mercantil', { prepara: 'cómo tener a mano los datos de la empresa antes de renovar la matrícula mercantil, cuyo plazo vence el 31 de marzo' }),
    F(sumarDias(p, -3), 'Jueves Santo'), F(sumarDias(p, -2), 'Viernes Santo', { formato: 'historia', saludo: 'Es Semana Santa. Mensaje sobrio y respetuoso de descanso y reflexión. No vendas nada.' }),
    f(enesimo(a, 4, 6, -1), 'Día del Niño', { saludo: 'Celebra la curiosidad con la que se aprende de niño y anima a no perderla en el trabajo. No muestres ni menciones a menores concretos.' }),
    F(md(5, 1), 'Día del Trabajo', { saludo: 'Agradece a quienes trabajan cada día en las empresas de Colombia. Sin vender.' }), f(enesimo(a, 5, 0, 2), 'Día de la Madre', { saludo: 'Felicita a las mamás, en especial a las que también sacan adelante una empresa.', prepara: 'cómo organizar los pedidos y entregas de la temporada del Día de la Madre' }),
    f(md(5, 15), 'Día del Maestro', { escolar: true, saludo: 'Agradece a maestras y maestros por su dedicación. Sin vender.' }), f(md(5, 17), 'Día de Internet', { prepara: 'qué debería encontrar un cliente cuando busca tu empresa en internet' }),
    puente(sumarDias(p, 43), 'Ascensión del Señor'), puente(sumarDias(p, 64), 'Corpus Christi'), puente(sumarDias(p, 71), 'Sagrado Corazón'), f(enesimo(a, 6, 0, 3), 'Día del Padre', { saludo: 'Felicita a los papás, en especial a los que también sacan adelante una empresa.', prepara: 'cómo organizar los pedidos y entregas de la temporada del Día del Padre' }),
    f(md(6, 27), 'Día de las Mipymes', { saludo: 'Reconoce el esfuerzo de las micro, pequeñas y medianas empresas de Colombia. Sin cifras.' }), puente(md(6, 29), 'San Pedro y San Pablo'), puente(md(7, 9), 'Virgen de Chiquinquirá'), // Ley 2578 de 2026
    F(md(7, 20), 'Día de la Independencia', { dibujo: 'bandera', saludo: 'Celebra el 20 de julio y a la gente que construye empresa en Colombia. Sin política.' }), F(md(8, 7), 'Batalla de Boyacá', { dibujo: 'bandera', formato: 'historia', saludo: 'Saludo breve por el 7 de agosto. Sin política.' }), puente(md(8, 15), 'Asunción de la Virgen'),
    f(enesimo(a, 9, 6, 3), 'Amor y Amistad', { saludo: 'Agradece la confianza y la amistad entre clientes, equipos y proveedores.', prepara: 'cómo organizar los pedidos de la temporada de Amor y Amistad' }), puente(md(10, 12), 'Día de la Diversidad Étnica y Cultural'), f(md(10, 31), 'Halloween', { saludo: 'Con humor sano: lo que de verdad asusta en una empresa, como un pedido perdido o una hoja que nadie encuentra.' }),
    puente(md(11, 1), 'Todos los Santos'), puente(md(11, 11), 'Independencia de Cartagena'), f(sumarDias(enesimo(a, 11, 4, 4), 1), 'Black Friday', { prepara: 'cómo preparar inventario, web y respuestas a clientes antes de Black Friday' }),
    f(md(12, 7), 'Noche de Velitas', { dibujo: 'velas', saludo: 'Saludo cálido por el Día de las Velitas y el comienzo de la Navidad en Colombia.' }), F(md(12, 8), 'Inmaculada Concepción'), f(md(12, 24), 'Nochebuena', { dibujo: 'regalo', saludo: 'Feliz Navidad a clientes y equipos, con calidez y sin vender.', prepara: 'cómo atender los pedidos de diciembre sin que se pierda ninguno' }), F(md(12, 25), 'Navidad'),
    f(md(12, 31), 'Fin de año', { saludo: 'Agradece el año a clientes y equipos y despide el año con ánimo. Sin cifras.', prepara: 'qué revisar en la empresa antes de cerrar el año' }),
  ].map((x) => ({ dibujo: x.formato === 'historia' ? 'sol' : /Padre|Madre|Mujer|Amistad|Maestro/.test(x.nombre) ? 'corazon' : 'fiesta', formato: 'imagen', ...x })).sort((x, y) => (x.dia < y.dia ? -1 : 1));
  memoria.set(a, l); return l;
}
const fechasEntre = (de, a) => { const l = []; for (let y = +de.slice(0, 4); y <= +a.slice(0, 4); y++) l.push(...fechasDelAno(y).filter((f) => f.dia >= de && f.dia <= a)); return l; };

// ---------- Temas: problemas reales en los que Bi-voo puede ayudar ----------
const SERVICIOS = { ia: /agente|automatiza|inteligencia/i, software: /software|medida|sistema/i, web: /web|tienda/i, apps: /aplicaci|\bapps?\b/i, asesoria: /asesor|consultor/i, escolar: /escolar|colegio/i };
const LISTA = {
  ia: ['responder siempre las mismas preguntas por WhatsApp', 'cotizaciones que se quedan sin seguimiento', 'copiar datos del correo o del chat a una hoja', 'mensajes que llegan fuera del horario', 'agendar citas sin idas y vueltas', 'clasificar y repartir las solicitudes que llegan al equipo', 'recordar pagos con amabilidad y a tiempo'],
  software: ['inventario que no coincide con la bodega', 'seguimiento de pedidos en hojas de cálculo distintas', 'órdenes de producción o de servicio en papel', 'información que solo conoce una persona del equipo', 'reportes que se arman a mano cada mes', 'compras y proveedores sin un registro claro', 'mantenimiento de equipos que se olvida'],
  web: ['una página web que no dice con claridad qué hace la empresa', 'clientes que no encuentran cómo contactarte', 'un catálogo que solo existe en PDF', 'vender en línea sin enredar la bodega', 'una web que no se lee bien en el celular', 'las preguntas que tu web debería responder antes de la llamada'],
  apps: ['vendedores en la calle que toman pedidos en papel', 'técnicos que reportan su visita desde el celular', 'entregas sin una constancia clara', 'clientes que preguntan a cada rato por el estado de su pedido', 'encuestas o inspecciones que se llenan a mano', 'cuándo sí y cuándo no hace falta una aplicación'],
  asesoria: ['por dónde empezar a digitalizar una empresa', 'pagar varios programas que hacen lo mismo', 'copias de seguridad de la información de la empresa', 'claves compartidas entre todo el equipo', 'cómo elegir un software sin arrepentirse', 'qué ordenar antes de usar inteligencia artificial', 'cómo lograr que el equipo sí use la herramienta nueva'],
  escolar: ['matrícula con filas y formularios impresos', 'circulares que no llegan a todas las familias', 'pagos del colegio que se confirman a mano', 'certificados que toman varios días', 'citas con docentes que se cruzan', 'notas y boletines que se arman a última hora'],
};
const TEMAS = Object.entries(LISTA).flatMap(([servicio, l]) => l.map((tema, i) => ({ id: `${servicio}-${i}`, servicio, tema })));
/** Al volver sobre un tema se cuenta de otra manera. */
const ENFOQUES = ['una situación cotidiana y cómo resolverla', 'un error común y cómo evitarlo', 'una lista corta de pasos para hacer hoy', 'un antes y un después del proceso, sin inventar casos', 'una creencia equivocada y la explicación', 'preguntas para saber si a tu empresa le pasa'];
/** Maneras de contar la historia de un reel. Rotan: no se repite una hasta pasar por las demás. */
const RELATOS = {
  misterio: 'Un misterio: algo se pierde o falla y nadie sabe por qué. Cada escena da una pista y la causa se descubre al final.',
  contrarreloj: 'Contrarreloj: hay una hora límite y cada escena acerca el desastre, que casi ocurre. Después se repite la misma hora de otro día, ya con la solución de Bi-voo funcionando.',
  objeto: 'La cuenta un objeto en primera persona, como el cuaderno de pedidos, la hoja de cálculo o el teléfono de la empresa. Con humor.',
  reves: 'Empieza por el final, con la calma del resultado, y retrocede para contar el caos que había antes.',
  dialogo: 'Una conversación con pocas palabras entre dos personas de la empresa, que discuten hasta dar con la solución.',
  dilema: 'Un dilema: la persona debe elegir entre dos salidas malas, hasta que aparece una tercera que no veía.',
  error: 'Un error pequeño que crece como bola de nieve durante el día, hasta que alguien decide cambiar la forma de trabajar.',
  paralelo: 'Dos negocios iguales reciben el mismo pedido el mismo día. Se alternan: uno se enreda y el otro no. Al final se ve qué los diferenciaba.',
  secreto: 'Alguien del equipo guarda un secreto: todo depende de su memoria. Un día falta y se descubre.',
};
const relatoPara = (a, menos = 0) => { const ya = a.todos("SELECT json_extract(video,'$.relato') r FROM pieza WHERE tipo='contenido' AND video IS NOT NULL AND id<>? ORDER BY id DESC LIMIT 60", menos).map((x) => x.r), hace = (k) => (ya.includes(k) ? ya.indexOf(k) : 999); return Object.keys(RELATOS).sort((x, y) => hace(y) - hace(x))[0]; };
const vigentes = (a) => { const hay = Object.keys(SERVICIOS).filter((k) => a.ajustes.servicios.some((s) => SERVICIOS[k].test(s.nombre))); return TEMAS.filter((t) => !hay.length || hay.includes(t.servicio)); };

const memoriaEditorial = (a) => ({ uso: {}, fechas: [], ...a.leer('editorial') });
/** El tema menos usado, de un servicio que no se haya tocado ese día. Cambia `m`. */
function elegir(a, m, vistos) {
  const libres = vigentes(a).filter((t) => !vistos.temas.has(t.id)), nunca = (s) => vistos.servicios.filter((x) => x === s).length, veces = (s) => libres.filter((t) => t.servicio === s).reduce((n, t) => n + (m.uso[t.id] || 0), 0);
  const t = [...libres].sort((x, y) => nunca(x.servicio) - nunca(y.servicio) || (m.uso[x.id] || 0) - (m.uso[y.id] || 0) || veces(x.servicio) - veces(y.servicio) || TEMAS.indexOf(x) - TEMAS.indexOf(y))[0];
  const n = m.uso[t.id] || 0; m.uso[t.id] = n + 1; vistos.temas.add(t.id); vistos.servicios.push(t.servicio); return { tema: t.tema, servicio: t.servicio, enfoque: ENFOQUES[(n + TEMAS.indexOf(t)) % ENFOQUES.length] };
}
const numero = (dia) => Math.round(Date.parse(`${dia}T12:00:00Z`) / 864e5);
/** Todo lo que toca publicar un día. No guarda nada: sirve también para mostrar los días que vienen. */
function planDelDia(a, dia, { reels, extras }, m) {
  const vistos = { temas: new Set(), servicios: [] }, piezas = [], usadas = {}, nueva = (formato, x, para = dia) => { const k = `${para}${formato}`, i = usadas[k] = (usadas[k] ?? -1) + 1, h = a.ajustes.metas.inicio + (HORAS[formato][i] ?? 11); piezas.push({ formato, para, hora: `${dos(Math.min(21, h))}:00`, ...x }); };
  const marcar = (f, que) => { const k = `${f.dia} ${f.nombre} ${que}`; if (m.fechas.includes(k)) return false; m.fechas = [...m.fechas, k].slice(-80); return true; }, escolar = vigentes(a).some((t) => t.servicio === 'escolar');
  // Los saludos se preparan la víspera, para que tengas tiempo de aprobarlos.
  for (const f of fechasEntre(dia, sumarDias(dia, 1))) if (extras > 0 && f.saludo && (!f.escolar || escolar) && marcar(f, 'saludo')) { nueva(f.formato, { tema: f.nombre, fecha: { nombre: f.nombre, dia: f.dia, guia: f.saludo, dibujo: f.dibujo }, hora: `${dos(a.ajustes.metas.inicio + 1)}:00` }, f.dia); extras--; }
  // Un reel ayuda a prepararse para la próxima fecha importante, con días de sobra.
  const cerca = reels > 1 && fechasEntre(sumarDias(dia, 2), sumarDias(dia, 12)).find((f) => f.prepara && marcar(f, 'preparar'));
  if (cerca) { nueva('reel', { tema: cerca.prepara, fecha: { nombre: cerca.nombre, dia: cerca.dia, antes: true } }); reels--; }
  for (let i = 0; i < reels; i++) nueva('reel', elegir(a, m, vistos));
  const turno = numero(dia) % 2 ? ['historia', 'galeria', 'imagen', 'historia'] : ['historia', 'imagen', 'galeria', 'historia'];
  for (let i = 0; i < extras; i++) nueva(turno[i % 4], elegir(a, m, vistos));
  return piezas.sort((x, y) => (x.para + x.hora < y.para + y.hora ? -1 : 1));
}
const titulo = (p) => `${FORMATOS[p.formato]}: ${p.tema}`;
function encargarPlan(a, cantidades, { de = 'directora', ahora = '' } = {}) {
  const m = memoriaEditorial(a), l = planDelDia(a, a.dia, cantidades, m); a.guardar('editorial', m);
  for (const p of l) if (p.para === a.dia && p.hora < ahora) p.hora = ''; // esa hora ya pasó: se publica cuando esté lista
  for (const p of l) encargar(a, 'contenido', titulo(p), { datos: p, de });
  return l;
}
/** Una pieza suelta, pedida por la persona. Con tema propio no gasta los del plan. */
function encargarUna(a, formato = 'reel', tema = '', de = null) {
  const m = memoriaEditorial(a), f = Object.hasOwn(FORMATOS, formato) ? formato : 'reel', hoy = a.todos("SELECT datos FROM tarea WHERE tipo='contenido' AND estado IN ('pendiente','en_curso')").map((t) => JSON.parse(t.datos)), t = String(tema || '').trim().slice(0, 200);
  const p = { formato: f, para: a.dia, hora: '', ...(t ? { tema: t } : elegir(a, m, { temas: new Set(), servicios: hoy.map((d) => d.servicio).filter(Boolean) })) };
  a.guardar('editorial', m); encargar(a, 'contenido', titulo(p), { datos: p, de }); return p;
}
module.exports = { RELATOS, relatoPara, FORMATOS, SERVICIOS, TEMAS, fechasEntre, fechasDelAno, planDelDia, encargarPlan, encargarUna, memoriaEditorial, titulo };
