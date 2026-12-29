// El espacio de la oficina, solo con datos: medidas en metros, salas, muebles y puestos. Lo usan el panel, su servidor y la app.
export const PASO = 0.5, LIMITES = { min: 4, max: 30, pisos: 5, salas: 12, muebles: 140, total: 260, agentes: 21 };
/** w y h: medidas en metros mirando al frente. plano: se puede caminar encima. sitios: dónde se queda un agente, desde el centro del mueble. */
export const MUEBLES = {
  escritorio: { nombre: 'Puesto de trabajo', w: 1.5, h: 1.5, sitios: [{ x: 0, y: -0.36, giro: 0, sienta: 1 }], visita: { x: -1.05, y: 0.2, giro: 1 } },
  reunion: { nombre: 'Mesa de reuniones', w: 3.5, h: 2.5, sitios: [...[-1, 0, 1].map((x) => ({ x, y: -0.92, giro: 0, sienta: 1 })), ...[-1, 0, 1].map((x) => ({ x, y: 0.92, giro: 2, sienta: 1 }))] },
  recepcion: { nombre: 'Recepción', w: 2, h: 1, sitios: [] },
  mesa: { nombre: 'Mesa baja', w: 1, h: 1, sitios: [] },
  sofa: { nombre: 'Sofá', w: 2, h: 1, descanso: 1, sitios: [{ x: -0.45, y: 0.05, giro: 0, sienta: 1 }, { x: 0.45, y: 0.05, giro: 0, sienta: 1 }] },
  puf: { nombre: 'Puf', w: 1, h: 1, descanso: 1, sitios: [{ x: 0, y: 0, giro: 0, sienta: 1 }] },
  cafe: { nombre: 'Barra de café', w: 2, h: 0.5, descanso: 1, sitios: [{ x: -0.45, y: 0.65, giro: 0 }, { x: 0.45, y: 0.65, giro: 0 }] },
  estante: { nombre: 'Biblioteca', w: 1.5, h: 0.5, sitios: [] },
  pizarra: { nombre: 'Pizarra', w: 2, h: 0.5, sitios: [] },
  tablero: { nombre: 'Tablero de tareas', w: 2.5, h: 0.5, sitios: [] },
  pantalla: { nombre: 'Pantalla grande', w: 2, h: 0.5, sitios: [] },
  caja: { nombre: 'Caja fuerte', w: 1, h: 1, sitios: [] },
  escalera: { nombre: 'Escalera', grupo: 'pisos', w: 1.5, h: 3.5, sitios: [{ x: 0, y: 2, giro: 2 }] },
  ascensor: { nombre: 'Ascensor', grupo: 'pisos', w: 1.5, h: 1.5, sitios: [{ x: 0, y: 1, giro: 2 }] },
  inodoro: { nombre: 'Inodoro', grupo: 'servicios', w: 0.5, h: 1, sitios: [] },
  lavamanos: { nombre: 'Lavamanos', grupo: 'servicios', w: 1, h: 0.5, sitios: [] },
  ducha: { nombre: 'Ducha', grupo: 'servicios', w: 1, h: 1, sitios: [] },
  cocina: { nombre: 'Mesón de cocina', grupo: 'servicios', w: 2.5, h: 0.5, sitios: [] },
  nevera: { nombre: 'Nevera', grupo: 'servicios', w: 1, h: 0.5, sitios: [] },
  comedor: { nombre: 'Mesa de comedor', grupo: 'servicios', w: 2, h: 2, descanso: 1, sitios: [{ x: 0, y: -0.72, giro: 0, sienta: 1 }, { x: 0, y: 0.72, giro: 2, sienta: 1 }, { x: -0.72, y: 0, giro: 1, sienta: 1 }, { x: 0.72, y: 0, giro: 3, sienta: 1 }] },
  espera: { nombre: 'Sillas de espera', w: 2, h: 1, descanso: 1, sitios: [-0.6, 0, 0.6].map((x) => ({ x, y: 0, giro: 0, sienta: 1 })) },
  archivador: { nombre: 'Archivador', w: 1, h: 0.5, sitios: [] },
  impresora: { nombre: 'Impresora', w: 1, h: 0.5, sitios: [] },
  casilleros: { nombre: 'Casilleros', w: 1.5, h: 0.5, sitios: [] },
  vitrina: { nombre: 'Vitrina', grupo: 'negocio', w: 2, h: 0.5, sitios: [] },
  bodega: { nombre: 'Estantería de bodega', grupo: 'negocio', w: 2.5, h: 1, sitios: [] },
  pupitre: { nombre: 'Pupitre', grupo: 'negocio', w: 1, h: 1, sitios: [] },
  camilla: { nombre: 'Camilla', grupo: 'negocio', w: 1, h: 2, sitios: [] },
  planta: { nombre: 'Planta', w: 0.5, h: 0.5, sitios: [] },
  alfombra: { nombre: 'Alfombra', w: 3, h: 2, plano: 1, sitios: [] },
};
export const GRUPOS = { oficina: 'Oficina', pisos: 'Para subir y bajar', servicios: 'Baño y cocina', negocio: 'Tienda, bodega, colegio y consultorio' };
export const MUROS = { cristal: 'Cristal', muro: 'Pared', abierta: 'Sin paredes' };
export const LADOS = { derecha: 'Derecha', abajo: 'Frente', izquierda: 'Izquierda', arriba: 'Fondo' };
export const PISOS = { claro: ['Claro', '#efece7'], madera: ['Madera', '#d9b48c'], gris: ['Cemento', '#cfd2d6'], lila: ['Lila', '#ddd6f3'], menta: ['Menta', '#cfe6dc'], baldosa: ['Baldosa', '#dfe8ec'] };
export const FIGURAS = { redonda: 'Redonda con moño', hongo: 'Cabeza ancha', gota: 'Gota', orejas: 'Orejas largas', alto: 'Alta', suave: 'Clásica', gato: 'Orejas cortas', rizos: 'Rizos' };
export const ACCESORIOS = { nada: 'Ninguno', gafas: 'Gafas', audifonos: 'Audífonos', corbata: 'Corbata', gorra: 'Gorra', bufanda: 'Bufanda' };
export const COLORES = ['#7c5cf0', '#2f7df6', '#1fa39a', '#5fa845', '#e5a823', '#ee7a3b', '#d9534a', '#e0699b', '#c9b8f5', '#a9c79a', '#efe6d8', '#4b5568'];

/** Los nueve de siempre. Su función en el trabajo es fija; el nombre, el aspecto y las indicaciones se cambian en el panel. */
export const EQUIPO = [
  ['directora', 'Directora', 'Recibe tus órdenes, reparte el trabajo y resume el día', '#7c5cf0', 'redonda', 'nada'],
  ['investigador', 'Investigador', 'Busca empresas y guarda la fuente de cada dato', '#2f7df6', 'alto', 'gafas'],
  ['analista', 'Analista', 'Detecta problemas comprobables y puntúa de 0 a 100', '#1fa39a', 'rizos', 'nada'],
  ['estratega', 'Estratega', 'Elige qué servicio ofrecer y qué beneficio tendría', '#e5a823', 'orejas', 'nada'],
  ['redactora', 'Redactora', 'Escribe mensajes cortos y hasta 2 seguimientos', '#e0699b', 'gota', 'nada'],
  ['creador', 'Creador de contenido', 'Prepara publicaciones y guiones de video', '#ee7a3b', 'hongo', 'audifonos'],
  ['demos', 'Demos', 'Prepara muestras para los mejores prospectos', '#c9b8f5', 'gato', 'gafas'],
  ['ventas', 'Ventas', 'Prepara reuniones, objeciones y propuestas', '#d9534a', 'suave', 'corbata'],
  ['calidad', 'Control de calidad', 'Comprueba datos, enlaces y ortografía', '#a9c79a', 'alto', 'gorra'],
].map(([clave, nombre, oficio, color, figura, accesorio]) => ({ clave, nombre, oficio, color, figura, accesorio, instrucciones: '', propio: false, web: false, diario: '' }));
/** Une los nueve de siempre con lo que se cambió y con los agentes propios. */
export function equipoCon(cambios) {
  const l = Array.isArray(cambios) ? cambios : [], de = new Map(l.map((x) => [x.clave, x]));
  return [...EQUIPO.map((b) => ({ ...b, ...de.get(b.clave), clave: b.clave, propio: false, web: false, diario: '' })), ...l.filter((x) => !EQUIPO.some((b) => b.clave === x.clave)).map((x) => ({ instrucciones: '', diario: '', web: false, ...x, propio: true }))].slice(0, LIMITES.agentes);
}

/* ---------- Medidas ---------- */
export const redondear = (n) => Math.round(n / PASO) * PASO;
export const medidas = (m) => { const { w, h } = MUEBLES[m.tipo]; return m.giro % 2 ? { w: h, h: w } : { w, h }; };
const toca = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
const dentro = (a, b) => a.x >= b.x - 0.01 && a.y >= b.y - 0.01 && a.x + a.w <= b.x + b.w + 0.01 && a.y + a.h <= b.y + b.h + 0.01;
const lugar = (m) => ({ x: m.x, y: m.y, ...medidas(m) }), sala = (s) => ({ x: s.x, y: s.y, w: s.ancho, h: s.fondo });
/* Una oficina es { pisos: [piso, …] }. Cada piso tiene sus medidas, salas y muebles; las funciones con «o» trabajan sobre un piso. */
/** Por qué no cabe un mueble, o cadena vacía si cabe. */
export function porqueNoCabe(o, m) {
  const a = lugar(m); if (!dentro(a, { x: 0, y: 0, w: o.ancho, h: o.fondo })) return 'Se sale de la oficina.';
  if (o.salas.some((s) => s.muros !== 'abierta' && toca(a, sala(s)) && !dentro(a, sala(s)))) return 'Atraviesa la pared de una sala.';
  const plano = !!MUEBLES[m.tipo].plano; const otro = o.muebles.find((x) => x.id !== m.id && !!MUEBLES[x.tipo].plano === plano && toca(a, lugar(x))); return otro ? `Choca con: ${MUEBLES[otro.tipo].nombre.toLowerCase()}.` : '';
}
export function porqueNoCabeSala(o, s) {
  const a = sala(s); if (!dentro(a, { x: 0, y: 0, w: o.ancho, h: o.fondo })) return 'La sala se sale de la oficina.';
  const otra = o.salas.find((x) => x.id !== s.id && toca(a, sala(x))); if (otra) return `Se cruza con ${otra.nombre}.`;
  return s.muros !== 'abierta' && o.muebles.some((m) => toca(lugar(m), a) && !dentro(lugar(m), a)) ? 'Una pared quedaría encima de un mueble.' : '';
}
/** Primer hueco libre para un mueble, con paso alrededor si se puede. */
export function hueco(o, tipo) {
  const m = { id: '', tipo, x: 0, y: 0, giro: 0 }, { w, h } = MUEBLES[tipo];
  for (const aire of [0.5, 0]) for (let y = 0; y + h <= o.fondo; y += PASO) for (let x = 0; x + w <= o.ancho; x += PASO) {
    const p = { ...m, x, y }; if (porqueNoCabe(o, p) || (SUBE(p) && !frente(o, p))) continue;
    if (aire && o.muebles.some((k) => !MUEBLES[k.tipo].plano && toca({ x: x - aire, y: y - aire, w: w + 2 * aire, h: h + 2 * aire }, lugar(k)))) continue; return { x, y };
  }
  return null;
}
const nuevoId = (o) => { let n = 1; const hay = new Set([...o.muebles, ...o.salas].map((x) => x.id)); while (hay.has(`n${n}`)) n++; return `n${n}`; };
export function agregar(o, tipo, extra = {}) { const p = o.muebles.length < LIMITES.muebles && hueco(o, tipo); return p ? { ...o, muebles: [...o.muebles, { id: nuevoId(o), tipo, giro: 0, ...p, ...extra }] } : null; }
/** Salas listas: nombre, medidas, paredes, piso y lo que traen dentro. */
export const SALAS = {
  oficina: ['Oficina', 4, 3.5, 'cristal', 'lila', [['escritorio', 1, 1], ['archivador', 3, 0], ['planta', 0, 0]]],
  reuniones: ['Sala de reuniones', 4.5, 3.5, 'cristal', 'lila', [['reunion', 0.5, 0.5]]],
  bano: ['Baño', 2.5, 2, 'muro', 'baldosa', [['lavamanos', 0, 0], ['inodoro', 2, 0]]],
  cocina: ['Cocina', 4.5, 3.5, 'muro', 'baldosa', [['cocina', 0, 0], ['nevera', 3, 0], ['comedor', 1, 1]]],
  bodega: ['Bodega', 5, 3, 'muro', 'gris', [['bodega', 0, 0], ['bodega', 2.5, 0]]],
  espera: ['Sala de espera', 4, 3, 'abierta', 'claro', [['espera', 0, 0], ['espera', 2, 0], ['mesa', 1.5, 1.5]]],
  vacia: ['Sala vacía', 4, 3, 'cristal', 'claro', []],
};
/** Agrega una sala en el primer sitio sin muebles. La vacía puede ser más pequeña o rodear muebles que ya están. */
export function agregarSala(o, tipo = 'vacia') {
  if (o.salas.length >= LIMITES.salas) return null; const [titulo, a0, f0, muros, suelo, dentroDe] = SALAS[tipo], n = o.salas.filter((s) => s.nombre.startsWith(tipo === 'vacia' ? 'Sala ' : titulo)).length, nombre = tipo === 'vacia' ? `Sala ${o.salas.length + 1}` : n ? `${titulo} ${n + 1}` : titulo;
  for (const vacia of tipo === 'vacia' ? [true, false] : [true]) for (const [ancho, fondo] of tipo === 'vacia' ? [[a0, f0], [3, 3], [2, 2]] : [[a0, f0]]) for (let y = 0; y + fondo <= o.fondo; y += PASO) for (let x = 0; x + ancho <= o.ancho; x += PASO) {
    const s = { id: nuevoId(o), nombre, x, y, ancho, fondo, muros, puerta: y + fondo < o.fondo ? 'abajo' : x + ancho < o.ancho ? 'derecha' : 'izquierda', piso: suelo }; if (porqueNoCabeSala(o, s) || (vacia && o.muebles.some((m) => toca(lugar(m), sala(s))))) continue;
    let r = { ...o, salas: [...o.salas, s] }; if (r.muebles.length + dentroDe.length > LIMITES.muebles) return null; for (const [t, mx, my] of dentroDe) r = { ...r, muebles: [...r.muebles, { id: nuevoId(r), tipo: t, x: x + mx, y: y + my, giro: 0 }] }; return r;
  }
  return null;
}
/** Agrega un piso encima, con las medidas del último y la escalera o el ascensor en el mismo sitio. */
export function agregarPiso(e) {
  if (e.pisos.length >= LIMITES.pisos) return null; let ult = e.pisos.at(-1); if (!ult.muebles.some((m) => SUBE(m))) { const c = agregar(ult, 'escalera') || agregar(ult, 'ascensor'); if (!c) return null; ult = c; }
  const nuevo = { nombre: `Piso ${e.pisos.length + 1}`, ancho: ult.ancho, fondo: ult.fondo, piso: ult.piso, muro: ult.muro, salas: [], muebles: ult.muebles.filter(SUBE).map((m, i) => ({ ...m, id: `n${i + 1}` })) };
  return { ...e, pisos: [...e.pisos.slice(0, -1), ult, nuevo] };
}
/** Si se puede llegar al frente de una escalera o un ascensor. */
const frente = (o, m) => { const s = sitiosDe(m).sitios[0]; return mapaDe({ ...o, muebles: [...o.muebles, m] }).libre(Math.floor(s.x * 2), Math.floor(s.y * 2)); };
const SUBE = (m) => m.tipo === 'escalera' || m.tipo === 'ascensor';
/** Pone a un agente en un puesto. Quien estaba ahí toma el puesto que el otro deja. */
export function sentar(e, piso, id, clave) {
  const era = e.pisos[piso].muebles.find((m) => m.id === id)?.agente;
  return { ...e, pisos: e.pisos.map((o, i) => ({ ...o, muebles: o.muebles.map((m) => { const es = i === piso && m.id === id; if (!es && (!clave || m.agente !== clave)) return m; const { agente, ...r } = m, quien = es ? clave : era; return quien ? { ...r, agente: quien } : r; }) })) };
}
/** Deja un puesto para cada agente y quita los puestos de quienes ya no están. */
export function conPuestos(e, claves) {
  const vistos = new Set(); const pisos = e.pisos.map((o) => ({ ...o, muebles: o.muebles.map((m) => { if (!m.agente) return m; if (m.tipo !== 'escritorio' || !claves.includes(m.agente) || vistos.has(m.agente)) { const { agente, ...sin } = m; return sin; } vistos.add(m.agente); return m; }) }));
  for (const c of claves) { if (vistos.has(c)) continue; let listo = false;
    for (let i = 0; i < pisos.length && !listo; i++) { const k = pisos[i].muebles.findIndex((m) => m.tipo === 'escritorio' && !m.agente); if (k >= 0) { pisos[i].muebles[k] = { ...pisos[i].muebles[k], agente: c }; listo = true; } }
    for (let i = 0; i < pisos.length && !listo; i++) { const r = agregar(pisos[i], 'escritorio', { agente: c }); if (r) { pisos[i] = r; listo = true; } } }
  return { ...e, pisos };
}
function revisarPiso(o) {
  const ids = [...o.salas, ...o.muebles].map((x) => x.id); if (new Set(ids).size !== ids.length) return 'Hay elementos repetidos.';
  const medido = (n) => Math.abs(n - redondear(n)) < 0.001; if (![o.ancho, o.fondo, ...o.salas.flatMap((s) => [s.x, s.y, s.ancho, s.fondo]), ...o.muebles.flatMap((m) => [m.x, m.y])].every(medido)) return 'Las medidas van de medio en medio metro.';
  for (const s of o.salas) { const e = porqueNoCabeSala(o, s); if (e) return `${s.nombre}: ${e}`; }
  for (const m of o.muebles) { const e = porqueNoCabe(o, m); if (e) return `${MUEBLES[m.tipo].nombre}: ${e}`; }
  return '';
}
/** Errores de una oficina completa. El servidor no guarda ninguna con errores. */
export function revisarOficina(e) {
  if (!e.pisos.length) return 'La oficina necesita al menos un piso.';
  for (const o of e.pisos) { const mal = revisarPiso(o); if (mal) return e.pisos.length > 1 ? `${o.nombre}. ${mal}` : mal; }
  const todos = e.pisos.flatMap((o) => o.muebles); if (todos.length > LIMITES.total) return `La oficina puede tener hasta ${LIMITES.total} muebles entre todos los pisos.`;
  const con = todos.filter((m) => m.agente).map((m) => m.agente); return new Set(con).size === con.length ? '' : 'Un agente tiene dos puestos.';
}
export const tiene = (o, tipo) => o.muebles.find((m) => m.tipo === tipo);
/** Por dónde se pasa de un piso a otro: el ascensor llega a todos los que lo tienen; la escalera, al de al lado. */
const pasoEntre = (e, a, b, andando) => { for (const t of andando ? ['escalera', 'ascensor'] : ['ascensor', 'escalera']) { const x = tiene(e.pisos[a], t), y = tiene(e.pisos[b], t); if (x && y && (t === 'ascensor' || Math.abs(a - b) === 1)) return [x, y]; } return null; };
function ruta(e, a, b) { const de = new Map([[a, null]]), cola = [a]; for (const n of cola) { if (n === b) break; for (let k = 0; k < e.pisos.length; k++) if (!de.has(k) && pasoEntre(e, n, k)) { de.set(k, n); cola.push(k); } } if (!de.has(b)) return null; const r = []; for (let n = b; n != null; n = de.get(n)) r.unshift(n); return r; }
/** Pisos a los que no se puede llegar desde el primero. */
export const sinPaso = (e) => e.pisos.filter((o, i) => i && !ruta(e, 0, i)).map((o) => o.nombre);
/** Camino entre dos puntos { x, y, piso }. Un paso con «piso» es la llegada a otro piso; «por» trae la escalera o el ascensor de cada lado. andando: prefiere la escalera si el piso está al lado. */
export function recorrido(e, mapas, a, b, andando = false) {
  const anda = (piso, de, hasta) => camino(mapas[piso], de, hasta).map(({ x, y }) => ({ x, y })); if (a.piso === b.piso) return anda(a.piso, a, b); const r = ruta(e, a.piso, b.piso); if (!r) return [{ x: b.x, y: b.y, piso: b.piso }]; let p = a; const pasos = [];
  for (let i = 1; i < r.length; i++) { const por = pasoEntre(e, r[i - 1], r[i], andando), [x, y] = por.map((m) => sitiosDe(m).sitios[0]); pasos.push(...anda(r[i - 1], p, x), { x: y.x, y: y.y, piso: r[i], por }); p = y; }
  return [...pasos, ...anda(b.piso, p, b)];
}

/* ---------- Oficinas para empezar ---------- */
const armar = (nombre, ancho, fondo, piso, salas, muebles) => ({ nombre, ancho, fondo, piso, muro: '#f6f4f1', salas: salas.map(([n, x, y, a, f, muros, puerta, p], i) => ({ id: `s${i + 1}`, nombre: n, x, y, ancho: a, fondo: f, muros, puerta, piso: p })), muebles: muebles.map(([tipo, x, y, giro = 0, agente], i) => ({ id: `m${i + 1}`, tipo, x, y, giro, ...(agente ? { agente } : {}) })) });
const E = EQUIPO.map((x) => x.clave), puestos = (xs, ys) => ys.flatMap((y, j) => xs.map((x, i) => [x, y, E[j * xs.length + i]])).filter((p) => p[2]).map(([x, y, a]) => ['escritorio', x, y, 0, a]), poner = (tipo, xs, ys) => ys.flatMap((y) => xs.map((x) => [tipo, x, y])), bano = (x, y, nombre = 'Baño', puerta = 'izquierda') => [nombre, x, y, 2.5, 2, 'muro', puerta, 'baldosa'], sanitario = (x, y) => [['lavamanos', x, y], ['inodoro', x + 2, y]];
/** clave: [nombre, qué trae, cómo se arma]. */
export const PLANTILLAS = {
  abierta: ['Oficina abierta', 'Sala de reuniones y zona de descanso', () => [armar('Piso 1', 14, 10, 'claro', [['Sala de reuniones', 0, 0, 4.5, 3.5, 'cristal', 'derecha', 'lila']], [['reunion', 0.5, 0.5], ...puestos([6, 8.5, 11], [1, 3.5, 6]), ['pizarra', 6, 0], ['tablero', 8.5, 0], ['estante', 12, 0], ['planta', 13.5, 0], ['cafe', 0, 5, 1], ['sofa', 1.5, 4.5], ['alfombra', 1, 6], ['mesa', 2, 6.5], ['puf', 1, 8], ['puf', 3, 8], ['planta', 0, 9.5], ['planta', 5, 9.5], ['caja', 13, 8.5]])]],
  salas: ['Oficina con salas', 'Dirección, reuniones y salas por área', () => [armar('Piso 1', 16, 11, 'madera', [['Dirección', 0, 0, 3.5, 3.5, 'muro', 'abajo', 'claro'], ['Sala de reuniones', 4, 0, 4.5, 3.5, 'cristal', 'abajo', 'lila'], ['Contenido', 11.5, 0, 4.5, 4.5, 'cristal', 'izquierda', 'menta']], [['escritorio', 1, 1, 0, 'directora'], ['planta', 0, 0], ['reunion', 4.5, 0.5], ['escritorio', 12.5, 0.5, 0, 'creador'], ['escritorio', 12.5, 2.5, 0, 'demos'], ['pantalla', 15.5, 0.5, 3], ...[['investigador', 6, 5], ['analista', 8.5, 5], ['estratega', 11, 5.5], ['redactora', 6, 7.5], ['ventas', 8.5, 7.5], ['calidad', 11, 7.5]].map(([a, x, y]) => ['escritorio', x, y, 0, a]), ['cafe', 9, 0], ['sofa', 1.5, 5], ['alfombra', 1, 6.5], ['mesa', 2, 7], ['puf', 1.5, 9], ['puf', 3, 9], ['planta', 0, 10.5], ['planta', 15.5, 10.5], ['estante', 0, 5, 1], ['caja', 14.5, 6]])]],
  pequena: ['Estudio pequeño', 'Un solo ambiente', () => [armar('Piso 1', 9, 8, 'claro', [], [...puestos([1, 3.5, 6], [1, 3, 5]), ['pizarra', 1, 0], ['tablero', 3.5, 0], ['estante', 6.5, 0], ['planta', 8.5, 0], ['sofa', 1, 7], ['puf', 4, 7], ['cafe', 8.5, 4.5, 3], ['planta', 0, 7.5]])]],
  completa: ['Oficina completa', 'Dirección, reuniones, cocina y 2 baños', () => [armar('Piso 1', 15, 11, 'claro', [['Sala de reuniones', 0, 0, 4.5, 3.5, 'cristal', 'abajo', 'lila'], ['Cocina', 0, 7.5, 4.5, 3.5, 'muro', 'derecha', 'baldosa'], bano(12.5, 0, 'Baño 1'), bano(12.5, 2, 'Baño 2'), ['Dirección', 11, 7.5, 4, 3.5, 'cristal', 'izquierda', 'madera']],
    [['reunion', 0.5, 0.5], ['cocina', 0.5, 7.5], ['nevera', 3, 7.5], ['comedor', 1, 8.5], ...sanitario(12.5, 0), ...sanitario(12.5, 2), ['escritorio', 12.5, 8.5, 0, 'directora'], ['archivador', 12, 7.5], ['planta', 14.5, 7.5], ...poner('escritorio', [5.5, 8, 10.5], [1.5, 4]), ...poner('escritorio', [5.5, 8], [6.5]), ['pizarra', 6, 0], ['tablero', 8.5, 0], ['sofa', 6, 9.5], ['planta', 0, 5], ['impresora', 0, 4]])]],
  consultorio: ['Consultorio', 'Recepción, sala de espera, 2 consultorios y baño', () => [armar('Piso 1', 14, 9, 'claro', [bano(0, 0, 'Baño', 'derecha'), ['Consultorio 1', 6, 0, 4, 3.5, 'muro', 'abajo', 'menta'], ['Consultorio 2', 10, 0, 4, 3.5, 'muro', 'abajo', 'menta'], ['Administración', 8, 5, 6, 4, 'cristal', 'izquierda', 'lila']],
    [['lavamanos', 0, 0], ['inodoro', 1.5, 0], ['escritorio', 6.5, 1], ['camilla', 9, 0.5], ['escritorio', 10.5, 1], ['camilla', 13, 0.5], ...poner('escritorio', [9, 11.5], [5.5, 7.5]), ...poner('escritorio', [0.5, 3, 5.5], [7]), ['recepcion', 3, 1.5], ['espera', 0, 3.5, 1], ['espera', 2.5, 4.5], ['planta', 5.5, 0], ['cafe', 3, 0]])]],
  local: ['Tienda o local', 'Vitrinas, caja, bodega, administración y baño', () => [armar('Piso 1', 12, 10, 'madera', [['Bodega', 0, 0, 5, 3, 'muro', 'abajo', 'gris'], ['Administración', 5, 0, 4.5, 3, 'cristal', 'abajo', 'claro'], bano(9.5, 0, 'Baño', 'abajo')],
    [['bodega', 0, 0], ['bodega', 2.5, 0], ...poner('escritorio', [5.5, 7.5], [0.5]), ...sanitario(9.5, 0), ...poner('vitrina', [0.5, 3], [4.5, 6]), ['recepcion', 9, 3.5], ...poner('escritorio', [8, 10.5], [5.5]), ...poner('escritorio', [0.5, 3, 5.5, 8, 10.5], [8]), ['caja', 11, 3], ['planta', 6.5, 4.5]])]],
  bodega: ['Bodega o taller con oficinas', 'Estanterías, oficinas, comedor y 2 baños', () => [armar('Piso 1', 22, 14, 'gris', [['Oficinas', 13, 0, 9, 6.5, 'cristal', 'izquierda', 'claro'], bano(13, 9, 'Baño 1', 'abajo'), bano(15.5, 9, 'Baño 2', 'abajo'), ['Comedor', 18, 9, 4, 5, 'muro', 'izquierda', 'baldosa']],
    [...poner('bodega', [1, 4.5, 8], [1, 4, 7]), ...poner('escritorio', [14, 16.5, 19], [1, 4]), ...sanitario(13, 9), ...sanitario(15.5, 9), ['cocina', 18.5, 9], ['nevera', 21, 9], ['comedor', 19.5, 10.5], ...poner('escritorio', [2, 5, 8], [11.5]), ['casilleros', 13, 7], ['pizarra', 11, 0], ['planta', 21.5, 0]])]],
  dospisos: ['Dos pisos con escalera', 'Recepción, cocina, dirección, reuniones y 2 baños', () => [armar('Piso 1', 12, 9, 'claro', [['Cocina', 0, 0, 4.5, 3.5, 'muro', 'abajo', 'baldosa'], bano(9.5, 0)],
    [['cocina', 0.5, 0], ['nevera', 3, 0], ['comedor', 1, 1], ...sanitario(9.5, 0), ['escalera', 5.5, 0], ...poner('escritorio', [8, 10.5], [3, 6.5]), ['recepcion', 4, 6], ['sofa', 0, 5, 1], ['mesa', 1.5, 5.5], ['planta', 0, 8.5]]),
  armar('Piso 2', 12, 9, 'madera', [['Sala de reuniones', 0, 0, 4.5, 3.5, 'cristal', 'abajo', 'lila'], ['Dirección', 8, 0, 4, 3.5, 'muro', 'abajo', 'claro'], bano(9.5, 7)],
    [['reunion', 0.5, 0.5], ['escritorio', 9, 0.5, 0, 'directora'], ['escalera', 5.5, 0], ...poner('escritorio', [1, 3.5, 6, 8.5], [5]), ...sanitario(9.5, 7), ['cafe', 1, 8.5, 2], ['planta', 11.5, 0], ['tablero', 4, 8.5, 2]])]],
  colegio: ['Colegio de dos pisos', 'Aulas, secretaría, cafetería, biblioteca y rectoría', () => [armar('Piso 1', 18, 12, 'claro', [['Aula 1', 0, 0, 6, 5, 'muro', 'abajo', 'madera'], ['Aula 2', 6, 0, 6, 5, 'muro', 'abajo', 'madera'], bano(15.5, 0, 'Baño 1'), bano(15.5, 2, 'Baño 2'), ['Secretaría', 0, 7.5, 6, 4.5, 'cristal', 'derecha', 'lila'], ['Cafetería', 12, 7, 6, 5, 'cristal', 'izquierda', 'baldosa']],
    [['pizarra', 2, 0], ...poner('pupitre', [0.5, 2, 3.5, 5], [1.5, 3]), ['pizarra', 8, 0], ...poner('pupitre', [6.5, 8, 9.5, 11], [1.5, 3]), ...sanitario(15.5, 0), ...sanitario(15.5, 2), ...poner('escritorio', [1, 3.5], [8, 10]), ['escalera', 13, 0], ['cocina', 13, 7], ['nevera', 15.5, 7], ...poner('comedor', [13, 15.5], [8.5]), ['recepcion', 8, 8]]),
  armar('Piso 2', 18, 12, 'claro', [['Rectoría', 0, 0, 4, 4, 'muro', 'abajo', 'madera'], ['Sala de profesores', 4, 0, 8.5, 5, 'cristal', 'abajo', 'menta'], ['Biblioteca', 0, 6.5, 8, 5.5, 'cristal', 'derecha', 'lila'], ['Aula 3', 10, 7, 8, 5, 'muro', 'izquierda', 'madera']],
    [['escritorio', 1, 1, 0, 'directora'], ...poner('escritorio', [5, 7.5, 10], [0.5, 3]), ['escalera', 13, 0], ...poner('estante', [0.5, 2, 3.5], [6.5]), ['reunion', 1, 8.5], ['pizarra', 13, 7], ...poner('pupitre', [12, 13.5, 15, 16.5], [8.5, 10]), ['planta', 17.5, 0]])]],
  trespisos: ['Edificio de tres pisos', 'Ascensor, escalera, recepción, cocina, juntas y baños', () => [armar('Piso 1', 14, 10, 'claro', [bano(11.5, 0, 'Baño 1'), bano(11.5, 2, 'Baño 2')],
    [...sanitario(11.5, 0), ...sanitario(11.5, 2), ['escalera', 6, 0], ['ascensor', 8.5, 0], ['recepcion', 2, 2], ['espera', 0, 4, 1], ['mesa', 1.5, 4.5], ...poner('escritorio', [5, 7.5, 10], [6.5]), ['planta', 0, 0], ['planta', 13.5, 9.5], ['sofa', 1, 8]]),
  armar('Piso 2', 14, 10, 'madera', [bano(11.5, 0, 'Baño 1'), bano(11.5, 2, 'Baño 2'), ['Cocina', 8, 6, 6, 4, 'cristal', 'izquierda', 'baldosa']],
    [...sanitario(11.5, 0), ...sanitario(11.5, 2), ['escalera', 6, 0], ['ascensor', 8.5, 0], ...poner('escritorio', [1, 3.5], [1, 5]), ['cocina', 9, 6], ['nevera', 11.5, 6], ...poner('comedor', [9, 11.5], [7.5]), ['tablero', 1.5, 0], ['impresora', 6, 9.5, 2]]),
  armar('Piso 3', 14, 10, 'claro', [['Dirección', 0, 0, 4.5, 4, 'muro', 'abajo', 'madera'], ['Sala de juntas', 0, 5.5, 5.5, 4.5, 'cristal', 'derecha', 'lila'], bano(11.5, 0), ['Administración', 8.5, 6, 5.5, 4, 'cristal', 'izquierda', 'menta']],
    [['escritorio', 1.5, 1, 0, 'directora'], ['estante', 0, 0], ['reunion', 1, 6.5], ...sanitario(11.5, 0), ['escalera', 6, 0], ['ascensor', 8.5, 0], ...poner('escritorio', [9.5, 12], [7]), ['planta', 13.5, 9.5]])]],
  vacia: ['Espacio vacío', 'Para armarlo desde cero', () => [armar('Piso 1', 10, 8, 'claro', [], [])]],
};
export const plantilla = (k) => ({ pisos: PLANTILLAS[k][2]() });
export const oficinaBase = () => plantilla('abierta');

/* ---------- Caminos ---------- */
/** Casillas de medio metro por las que se puede caminar. */
export function mapaDe(o) {
  const W = Math.round(o.ancho / PASO), H = Math.round(o.fondo / PASO), ocupa = new Uint8Array(W * H), corte = new Set();
  for (const m of o.muebles) if (!MUEBLES[m.tipo].plano) { const a = lugar(m); for (let y = Math.round(a.y * 2); y < (a.y + a.h) * 2; y++) for (let x = Math.round(a.x * 2); x < (a.x + a.w) * 2; x++) if (x >= 0 && y >= 0 && x < W && y < H) ocupa[y * W + x] = 1; }
  for (const s of o.salas) if (s.muros !== 'abierta') for (const [lado, x0, y0, n, dx, dy] of bordes(s)) { const [d, h] = hoja(s, lado, n); for (let i = 0; i < n; i++) if (i < d || i >= h) { const x = x0 + dx * i, y = y0 + dy * i; corte.add(dx ? `${x},${y - 1}|${x},${y}` : `${x - 1},${y}|${x},${y}`); } }
  const libre = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !ocupa[y * W + x], pasa = (a, b, c, d) => libre(c, d) && !corte.has(a + b < c + d ? `${a},${b}|${c},${d}` : `${c},${d}|${a},${b}`);
  return { W, H, libre, pasa };
}
export const bordes = (s) => { const x = Math.round(s.x * 2), y = Math.round(s.y * 2), w = Math.round(s.ancho * 2), h = Math.round(s.fondo * 2); return [['arriba', x, y, w, 1, 0], ['abajo', x, y + h, w, 1, 0], ['izquierda', x, y, h, 0, 1], ['derecha', x + w, y, h, 0, 1]]; };
/** Tramo de la puerta dentro de un lado, en medios metros. */
export const hoja = (s, lado, n) => { if (s.puerta !== lado) return [n, n]; const c = Math.max(0, Math.floor(n / 2) - 1); return [c, Math.min(n, c + 2)]; };
/** Camino entre dos puntos en metros. Si no hay paso, va directo. */
export function camino(mapa, a, b) {
  const { W, H, libre, pasa } = mapa, cerca = (p) => { let r = null, d = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (libre(x, y)) { const q = (x / 2 + 0.25 - p.x) ** 2 + (y / 2 + 0.25 - p.y) ** 2; if (q < d) { d = q; r = [x, y]; } } return r; };
  const i = cerca(a), f = cerca(b); if (!i || !f) return [b]; const k = (x, y) => y * W + x, de = new Map([[k(...i), null]]), cola = [i];
  for (let n = 0; n < cola.length; n++) { const [x, y] = cola[n]; if (x === f[0] && y === f[1]) { const r = []; for (let q = [x, y]; q; q = de.get(k(...q))) r.unshift({ x: q[0] / 2 + 0.25, y: q[1] / 2 + 0.25 }); return [...r, b]; } for (const [c, d] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]) if (pasa(x, y, c, d) && !de.has(k(c, d))) { de.set(k(c, d), [x, y]); cola.push([c, d]); } }
  return [b];
}
/** Los sitios de un mueble, en metros de la oficina. */
export function sitiosDe(m) {
  const { w, h } = medidas(m), cx = m.x + w / 2, cy = m.y + h / 2, girar = (s) => { let { x, y } = s; for (let i = 0; i < m.giro; i++) [x, y] = [y, -x]; return { x: cx + x, y: cy + y, giro: (s.giro + m.giro) % 4, sienta: !!s.sienta }; };
  const d = MUEBLES[m.tipo]; return { sitios: d.sitios.map(girar), visita: d.visita ? girar(d.visita) : null };
}
