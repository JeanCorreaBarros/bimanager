// La oficina en 3D. Solo muestra lo que le dicen: no inventa actividad. La usan el panel y la app.
import { AmbientLight, Box3, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap, Plane, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer } from './three.js';
import { bordes, tiene, hoja, mapaDe, medidas, MUEBLES, PISOS, porqueNoCabe, recorrido, redondear, sitiosDe } from './modelo.js';
import { cabina, caja, fachada, malla, mat, mueble, personaje, terreno, tramos, tubo2, pintarTablero, postura, soltar } from './escena.js';

const ALTO = 2.3, TALLA = 1.17, h = (t, c, ...x) => { const e = document.createElement(t); if (c) e.className = c; e.append(...x); return e; };
const luces = (e, r) => { e.add(new HemisphereLight('#ffffff', '#e6e0f0', 0.9), new AmbientLight('#ffffff', 1.05)); const s = new DirectionalLight('#fff3e4', 1.45); s.position.set(r * 0.2, r * 1.5, r * 0.75); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 5; e.add(s, s.target); return s; };
const motor = (o) => { const r = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', ...o }); r.outputColorSpace = SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = PCFShadowMap; return r; };

/* ---------- Retratos ---------- */
const caras = new Map(); let foto;
/** Dibujo del personaje, de medio cuerpo o entero. Devuelve un canvas nuevo cada vez. */
export function retrato(a, { px = 256, entero = false } = {}) {
  const k = [a.color, a.figura, a.accesorio, px, entero].join(); if (!caras.has(k)) caras.set(k, tomar(a, px, entero));
  const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(caras.get(k), 0, 0); return c;
}
function tomar(a, px, entero) {
  const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d');
  try {
    if (!foto) { const e = new Scene(), r = motor({ preserveDrawingBuffer: true }), s = luces(e, 4); s.position.set(1.8, 3.4, 4); Object.assign(s.shadow.camera, { left: -1.5, right: 1.5, top: 1.8, bottom: -1.5 }); s.shadow.camera.updateProjectionMatrix(); foto = { e, r, c: new OrthographicCamera(-1, 1, 1, -1, 0.1, 20) }; }
    const { e, r, c: cam } = foto, g = personaje(a), alto = { gota: 1.5, orejas: 1.56, redonda: 1.4, alto: 1.42, rizos: 1.42, gato: 1.38, hongo: 1.42 }[a.figura] || 1.27, lado = entero ? (alto + 0.12) / 2 : (alto - 0.4) / 2; postura(g, 'pie', 0, true); g.rotation.y = -0.32; e.add(g);
    Object.assign(cam, { left: -lado, right: lado, top: lado, bottom: -lado }); const cy = entero ? alto / 2 : (alto + 0.36) / 2; cam.position.set(0, cy + 0.55, 5); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix(); r.setSize(px, px, false); r.shadowMap.needsUpdate = true; r.render(e, cam); x.drawImage(r.domElement, 0, 0); e.remove(g);
  } catch { x.fillStyle = a.color || '#7c5cf0'; x.beginPath(); x.arc(px / 2, px * 0.58, px * 0.36, 0, 7); x.fill(); x.fillStyle = '#1c1a24'; for (const s of [-1, 1]) { x.beginPath(); x.arc(px / 2 + s * px * 0.11, px * 0.52, px * 0.035, 0, 7); x.fill(); } }
  return c;
}

/* ---------- Oficina ---------- */
/**
 * caja: elemento vacío donde se dibuja.
 * Con varios pisos se ve el edificio entero, o un piso a la vez. En modo editar llega un solo piso.
 * alElegir(clave|null): tocaron a un agente. alMueble(id|null) y alMover(id, x, y): solo en modo editar.
 */
export function crearOficina(donde, { alElegir = () => {}, alMueble = () => {}, alMover = () => {}, editar = false, logo: suLogo = null } = {}) {
  donde.classList.add('o3d'); const lienzo = h('canvas'), capa = h('div', 'o3d-nombres'), mando = h('div', 'o3d-mando'), niveles = h('div', 'o3d-pisos'); niveles.setAttribute('role', 'group'); niveles.setAttribute('aria-label', 'Piso que se ve'); donde.append(lienzo, capa, mando, niveles); lienzo.setAttribute('aria-hidden', 'true'); if (editar) donde.style.touchAction = 'none';
  let r; try { r = motor({ canvas: lienzo }); } catch { donde.replaceChildren(h('p', 'o3d-aviso', 'Este equipo no puede mostrar la oficina en 3D. Los agentes trabajan igual.')); const nada = () => {}; return { poner: nada, actualizar: nada, elegir: nada, cerrar: () => donde.replaceChildren(), inspeccionar: () => [] }; }
  const escena = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 600), sol = luces(escena, 14), quieto = matchMedia('(prefers-reduced-motion: reduce)'), rayo = new Raycaster(), piso = new Plane(new Vector3(0, 1, 0), 0);
  const gente = new Group(); escena.add(gente); let pisos = [], ver = -1; // pisos: { g, sala, cosas, o, mapa, por, firma }; ver: el piso que se ve, o -1 para todos
  let todo = null, estado = { encendido: false, reunion: false, agentes: {} }, zoom = 1, panX = 0, panY = 0, base = null, vista = null, S = 6, paso = 0, firmaTorres = '', cab = null, elegido = null, sobre = null, marca = null, agarre = null, sucio = true, vivo = true, firmaGente = '', tablero = null;
  const ag = new Map();

  /* Espacio */
  function construir({ sala, o }, bajo) {
    for (const g of [...sala.children]) { sala.remove(g); soltar(g); }
    const P = 0.16, piso1 = PISOS[o.piso]?.[1] || PISOS.claro[1], W = o.ancho, D = o.fondo, muro = o.muro || '#f6f4f1';
    const base = caja(W + 0.7, 0.3, D + 0.7, '#fbfaf9', W / 2 + 0.1, -0.31, D / 2 + 0.1, 0.05); base.castShadow = false; sala.add(base);
    const suelo = malla(new PlaneGeometry(W, D), mat(piso1), W / 2, 0, D / 2, false); suelo.rotation.x = -Math.PI / 2; sala.add(suelo);
    if (o.piso === 'madera') for (let y = 0.25; y < D; y += 0.25) { const l = malla(new PlaneGeometry(W, 0.012), mat('#c49c74'), W / 2, 0.002, y, false); l.rotation.x = -Math.PI / 2; sala.add(l); }
    sala.add(caja(W + P * 2, ALTO, P, muro, W / 2, 0, -P / 2, 0.04), caja(P, ALTO, D + P, muro, -P / 2, 0, D / 2, 0.04), caja(W, 0.09, 0.03, '#ffffff', W / 2, 0, 0.012, 0.01), caja(0.03, 0.09, D, '#ffffff', 0.012, 0, D / 2, 0.01));
    const suyo = suLogo; if (suyo && bajo) new TextureLoader().load(suyo, (t) => { if (!vivo || suyo !== suLogo || pisos[0]?.sala !== sala) return t.dispose(); t.colorSpace = SRGBColorSpace; const r = t.image.width / t.image.height, w = Math.min(1.95, 0.85 * r), a = w / r, p = new Mesh(new PlaneGeometry(w, a), new MeshBasicMaterial({ map: t, transparent: true })); p.position.set(0.02, 1.75, Math.min(D - w / 2 - 0.4, D * 0.72)); p.rotation.y = Math.PI / 2; sala.add(p); sucio = true; });
    for (const s of o.salas) {
      const f = malla(new PlaneGeometry(s.ancho, s.fondo), mat(PISOS[s.piso]?.[1] || piso1), s.x + s.ancho / 2, 0.004, s.y + s.fondo / 2, false); f.rotation.x = -Math.PI / 2; sala.add(f); if (s.muros === 'abierta') continue;
      for (const [lado, x0, y0, n, dx] of bordes(s)) {
        if ((dx ? y0 : x0) === 0) continue; const [d, hj] = hoja(s, lado, n);
        for (const [a, b] of [[0, d], [hj, n]]) { const l = (b - a) / 2; if (l <= 0) continue; const m = (a + b) / 4, x = x0 / 2 + (dx ? m : 0), z = y0 / 2 + (dx ? 0 : m), c = (al, y, g, co) => caja(dx ? l : g, al, dx ? g : l, co, x, y, z, 0.015);
          if (s.muros === 'muro') { sala.add(c(1.1, 0, 0.1, muro)); continue; } const v = c(1.7, 0.08, 0.03, mat('#cfe4f2', { transparent: true, opacity: 0.32, roughness: 0.15, depthWrite: false })); v.castShadow = false; sala.add(c(0.08, 0, 0.07, '#ffffff'), v, c(0.05, 1.78, 0.06, '#ffffff')); }
      }
    }
    if (editar) { const l = mat('#b9b2cc', { transparent: true, opacity: 0.5 }); for (let x = 1; x < W; x++) { const g = malla(new PlaneGeometry(0.014, D), l, x, 0.006, D / 2, false); g.rotation.x = -Math.PI / 2; sala.add(g); } for (let y = 1; y < D; y++) { const g = malla(new PlaneGeometry(W, 0.014), l, W / 2, 0.006, y, false); g.rotation.x = -Math.PI / 2; sala.add(g); } }
  }
  const situar = (g, m) => { const { w, h: d } = medidas(m); g.position.set(m.x + w / 2, m.tipo === 'alfombra' ? 0.006 : 0, m.y + d / 2); g.rotation.y = (m.giro * Math.PI) / 2; };
  function amueblar({ o, cosas, por: mueblesPor }, agentes, fin) {
    const hay = new Set(); for (const m of o.muebles) { const color = agentes.find((a) => a.clave === m.agente)?.color, alto = m.tipo === 'escalera' && fin, k = m.tipo + color + alto; hay.add(m.id); let g = mueblesPor.get(m.id); if (g && g.userData.k !== k) { cosas.remove(g); soltar(g); g = null; } if (!g) { g = mueble(m, color, alto); g.userData.k = k; cosas.add(g); mueblesPor.set(m.id, g); } situar(g, m); }
    for (const [id, g] of mueblesPor) if (!hay.has(id)) { cosas.remove(g); soltar(g); mueblesPor.delete(id); }
  }
  /* Edificio: cada piso queda sobre el anterior y lo unen la fachada, las escaleras y el ascensor.
   * S: altura entre pisos. En pantalla un piso está S metros más arriba; por dentro se aleja además de la cámara, para que ninguno le haga sombra a otro. */
  const FONDO = 0.85;
  function levantar() {
    const n = pisos.length, menor = Math.min(...pisos.map((p) => Math.min(p.o.ancho, p.o.fondo))); S = n > 1 ? Math.max(5, menor * 0.76 + 1.2) : 0; paso = n > 1 ? Math.max(...pisos.map((p) => Math.min(p.o.ancho, p.o.fondo))) + 6.5 : 0;
    const f = JSON.stringify([S, paso, pisos.map((p) => [p.o.ancho, p.o.fondo, tiene(p.o, 'escalera'), tiene(p.o, 'ascensor')])]); if (f === firmaTorres) return; firmaTorres = f;
    for (const a of ag.values()) { a.via = null; a.E = 0; } if (cab) { escena.remove(cab.g); cab = null; }
    pisos.forEach((p, i) => { if (p.torre) p.g.remove(p.torre); p.torre = new Group(); p.g.add(p.torre); if (p.suelo) p.g.remove(p.suelo); p.suelo = null; if (n < 2) return; if (!i) p.g.add(p.suelo = terreno(p.o.ancho, p.o.fondo)); const q = pisos[i + 1]; if (!q) return;
      p.torre.add(fachada(Math.min(p.o.ancho, q.o.ancho), Math.min(p.o.fondo, q.o.fondo), ALTO, S)); const a = tiene(p.o, 'escalera'), b = tiene(q.o, 'escalera'); p.escalones = null;
      if (a && b) { const t = tramos(S); situar(t.g, a); p.torre.add(t.g); const c = t.g.position, g = t.g.rotation.y; p.escalones = t.puntos.map(([z, y]) => ({ x: c.x + Math.sin(g) * z, z: c.z + Math.cos(g) * z, y })); }
      const x = tiene(p.o, 'ascensor'); if (x && pisos.slice(i + 1).some((k) => tiene(k.o, 'ascensor'))) { const t = tubo2(S); situar(t, x); p.torre.add(t); } });
    const con = pisos.map((p, i) => [i, tiene(p.o, 'ascensor')]).filter(([, m]) => m); if (con.length > 1) { cab = { g: cabina(), con, E: con[0][0], fase: 'libre', t: 0, van: [] }; escena.add(cab.g); }
  }
  const ascensorEn = (E) => { const c = cab.con, k = Math.max(0, c.findLastIndex(([i]) => i <= E + 1e-6)), [i, a] = c[k], [j, b] = c[k + 1] || c[k], f = j > i ? (E - i) / (j - i) : 0, A = medidas(a), B = medidas(b); return { x: (a.x + A.w / 2) * (1 - f) + (b.x + B.w / 2) * f, z: (a.y + A.h / 2) * (1 - f) + (b.y + B.h / 2) * f, giro: (a.giro * Math.PI) / 2 }; };
  /** Coloca algo que está a E pisos de altura (1.5 = entre el segundo y el tercero). Devuelve en qué piso se dibuja. */
  function colgar(g, x, E, z, y = 0) { const k = Math.max(0, Math.min(pisos.length - 1, Math.floor(E + 1e-4))), p = pisos[k].g.position; g.position.set(x + p.x, p.y + (E - k) * S + y, z + p.z); g.userData.piso = k; g.userData.alto = (E - k) * S; return k; }
  const seVe = (g) => { const k = g.userData.piso; return pisos[k]?.g.visible && (ver < 0 || k < ver || (k === ver && g.userData.alto < 2.4)); };
  /** Una cabina para todos: recoge a los que esperan en un piso para ir al mismo, sube o baja, y los deja. */
  function moverCabina(ms) {
    if (!cab) return false; const c = cab, esperan = [...ag.values()].filter((a) => a.via?.tipo === 'ascensor' && !a.via.dentro);
    if (c.fase === 'libre') { if (!esperan.length) { puertas(null); return false; } c.pide = esperan[0].via; c.fase = 'viene'; }
    if (c.fase === 'viene') { if (ir(c.pide.de)) { c.fase = 'sube'; c.t = 0; c.van = esperan.filter((a) => a.via.de === c.pide.de && a.via.a === c.pide.a).slice(0, 4); if (!c.van.length) { c.fase = 'libre'; return false; } c.van.forEach((a, i) => { a.via.dentro = true; a.via.i = i; a.via.x0 = a.x; a.via.y0 = a.y; }); } }
    else if (c.fase === 'sube') { c.t += ms / 900; puertas(c.pide.de, Math.min(1, c.t * 3, (1.35 - c.t) * 4)); c.van.forEach((a) => meter(a, Math.min(1, Math.max(0, c.t - 0.15) * 1.3), a.via.x0, a.via.y0)); if (c.t >= 1.3) { c.fase = 'viaja'; puertas(null); } }
    else if (c.fase === 'viaja') { const ya = ir(c.pide.a); c.van.forEach((a) => meter(a, 1, 0, 0)); if (ya) { c.fase = 'baja'; c.t = 0; } }
    else { c.t += ms / 900; puertas(c.pide.a, Math.min(1, c.t * 3, (1.35 - c.t) * 4)); c.van.forEach((a) => { if (a.via) meter(a, 1 - Math.min(1, Math.max(0, c.t - 0.2) * 1.3), a.via.x, a.via.y); }); if (c.t >= 1.1) { for (const a of c.van) if (a.via) bajar(a); c.van = []; } if (c.t >= 1.35) { puertas(null); c.fase = 'libre'; } }
    return true;
    function ir(E) { const d = E - c.E, resta = Math.abs(d), q = (c.v = Math.min(1.15, (c.v || 0.1) + ms / 700, 0.16 + resta * 2.2)) * (ms / 1000); if (resta <= q || resta < 0.003) { c.E = E; c.v = 0; return true; } c.E += Math.sign(d) * q; return false; }
    function meter(a, f, x, y) { const p = ascensorEn(c.E), lado = [[-0.24, 0.1], [0.24, 0.1], [-0.24, -0.26], [0.24, -0.26]][a.via.i], s = Math.sin(p.giro), k = Math.cos(p.giro), dx = p.x + lado[0] * k + lado[1] * s, dz = p.z - lado[0] * s + lado[1] * k; a.sx = f < 1 ? x + (dx - x) * f : dx; a.sy = f < 1 ? y + (dz - y) * f : dz; a.E = c.E; a.quieto = f >= 1; if (f < 1) a.rumbo = Math.atan2(dx - x, dz - y) + (c.fase === 'baja' ? Math.PI : 0); else a.rumbo = p.giro; }
  }
  function puertas(piso, f = 0) { cab.con.forEach(([i, m]) => { const l = pisos[i].por.get(m.id)?.userData.puertas; for (const h of l || []) h.position.x = h.userData.x + h.userData.s * 0.36 * (i === piso ? Math.max(0, f) : 0); }); }
  function bajar(a) { const v = a.via; a.via = null; a.quieto = false; a.piso = v.a; a.E = v.a; a.x = a.sx = v.x; a.y = a.sy = v.y; }
  /** Empieza a cambiar de piso. */
  function cambiar(a, d) {
    a.ruta.shift(); const v = { de: a.piso, a: d.piso, x: d.x, y: d.y }; if (d.por?.[0].tipo === 'ascensor' && cab) { a.via = { ...v, tipo: 'ascensor' }; return; } const abajo = Math.min(a.piso, d.piso), e = Math.abs(a.piso - d.piso) === 1 && pisos[abajo].escalones; if (!e) { a.via = v; return bajar(a); }
    const l = e.map((p) => ({ x: p.x, z: p.z, E: abajo + p.y / S })), fin = { x: d.x, z: d.y, E: d.piso }; if (d.piso < a.piso) l.reverse(); a.via = { ...v, tipo: 'escalera', l: [...l, fin] };
  }
  function porEscalera(a, ms) { let q = (ms / 1000) * 2.5; const v = a.via; while (v.l.length && q > 0) { const d = v.l[0], ex = d.x - a.sx, ez = d.z - a.sy, ey = (d.E - a.E) * S, l = Math.hypot(ex, ez, ey); if (Math.hypot(ex, ez) > 0.02) a.rumbo = Math.atan2(ex, ez); const f = l <= q ? 1 : q / l; a.sx += ex * f; a.sy += ez * f; a.E += (d.E - a.E) * f; q -= l * f; if (f === 1) { a.E = d.E; v.l.shift(); } } if (!v.l.length) bajar(a); }
  const pizarras = () => { for (const p of pisos) for (const g of p.por.values()) if (g.userData.tablero) pintarTablero(g.userData.tablero, tablero); };
  function poner(oficina, agentes) {
    const talla = (e) => e?.pisos.map((p) => [p.ancho, p.fondo]).join('|'), cambio = talla(todo) !== talla(oficina), otros = todo?.pisos.length !== oficina.pisos.length; todo = oficina;
    while (pisos.length > todo.pisos.length) { const p = pisos.pop(); soltar(p.g); escena.remove(p.g); } while (pisos.length < todo.pisos.length) { const p = { alza: 0, g: new Group(), sala: new Group(), cosas: new Group(), por: new Map(), firma: '' }; p.g.add(p.sala, p.cosas); escena.add(p.g); pisos.push(p); }
    pisos.forEach((p, i) => { const o = todo.pisos[i], f = JSON.stringify([o.ancho, o.fondo, o.piso, o.muro, o.salas]); p.o = o; p.mapa = mapaDe(o); if (f !== p.firma) { construir(p, i === 0); p.firma = f; } amueblar(p, agentes, !editar && todo.pisos.length > 1 && !(todo.pisos[i + 1] && tiene(todo.pisos[i + 1], 'escalera'))); }); levantar(); pizarras(); if (otros) ver = pisos.length > 1 ? -1 : 0; botones();
    const fg = JSON.stringify(agentes.map((a) => [a.clave, a.color, a.figura, a.accesorio, a.nombre]));
    if (fg !== firmaGente) { firmaGente = fg;
      for (const [k, a] of ag) if (!agentes.some((x) => x.clave === k)) { gente.remove(a.g); a.rotulo.remove(); ag.delete(k); }
      agentes.forEach((d, i) => { let a = ag.get(d.clave); const k = [d.color, d.figura, d.accesorio].join(); if (!a) { a = { clave: d.clave, ruta: [], visitas: [], libre: 9e9, t: i * 1.7, x: 0, y: 0, giro: 0, nuevo: true, rotulo: rotulo(d.clave) }; ag.set(d.clave, a); } a.i = i; a.nombre = d.nombre; a.color = d.color; if (a.k !== k) { if (a.g) gente.remove(a.g); a.g = personaje(d); a.g.scale.setScalar(TALLA); a.k = k; gente.add(a.g); } }); }
    repartir(); for (const a of ag.values()) if (a.nuevo || editar || cambio) { a.nuevo = false; a.meta = destino(a, 0); a.ruta = []; a.via = null; Object.assign(a, { x: a.meta.x, y: a.meta.y, sx: a.meta.x, sy: a.meta.y, E: a.meta.piso, piso: a.meta.piso, giro: a.meta.giro }); a.g.rotation.y = (a.meta.giro * Math.PI) / 2; } else if (!a.via) { a.meta = null; a.sx = a.x; a.sy = a.y; a.E = a.piso; }
    marcar(); encuadrar(!cambio && !otros); sucio = true;
  }

  /* Dónde va cada uno */
  let puesto = new Map(), junta = new Map(), pausa = new Map();
  function repartir() {
    puesto = new Map(); junta = new Map(); pausa = new Map(); const l = [...ag.values()], cada = (cual) => pisos.flatMap((p, piso) => p.o.muebles.filter(cual).flatMap((m) => sitiosDe(m).sitios.map((s) => ({ ...s, tipo: m.tipo, piso })))), mesas = cada((m) => m.tipo === 'reunion'), sofas = cada((m) => MUEBLES[m.tipo].descanso);
    pisos.forEach((p, piso) => { for (const m of p.o.muebles) if (m.agente) { const s = sitiosDe(m); puesto.set(m.agente, { ...s.sitios[0], tipo: m.tipo, piso, visita: s.visita && { ...s.visita, piso } }); } });
    const pie = libres(l.length); const usados = new Set(), cerca = (piso) => { const s = sofas.find((x) => !usados.has(x) && x.piso === piso); if (s) usados.add(s); return s; }; l.forEach((a, i) => { const p = puesto.get(a.clave) || pie[i]; junta.set(a.clave, mesas[i] || p); pausa.set(a.clave, cerca(p.piso) || p); if (!puesto.has(a.clave)) puesto.set(a.clave, p); });
  }
  /** Sitios de pie para quien no tiene puesto. */
  function libres(n) { const { mapa, o } = pisos[0], r = []; for (let y = mapa.H - 2; y >= 0 && r.length < n; y -= 2) for (let x = 1; x < mapa.W && r.length < n; x += 2) if (mapa.libre(x, y)) r.push({ x: x / 2 + 0.25, y: y / 2 + 0.25, giro: 0, piso: 0 }); while (r.length < n) r.push({ x: o.ancho / 2, y: o.fondo / 2, giro: 0, piso: 0 }); return r; }
  function destino(a, ms) {
    if (editar) return puesto.get(a.clave); if (estado.reunion) { a.visitas = []; a.habla = null; return junta.get(a.clave); }
    if (estado.agentes[a.clave]?.verbo) { a.libre = 0; a.visitas = []; a.habla = null; return puesto.get(a.clave); }
    if (!estado.encendido) { a.visitas = []; a.habla = null; return pausa.get(a.clave); }
    if (a.habla) { if ((a.habla.t -= ms) > 0) return a.meta; a.habla = null; a.visitas.shift(); a.libre = 0; }
    const v = a.visitas[0]; if (v) { const s = puesto.get(v.para)?.visita; if (!s) { a.visitas.shift(); return a.meta; } if (!a.ruta.length && a.piso === s.piso && Math.hypot(a.x - s.x, a.y - s.y) < 0.05) a.habla = { t: 2400, texto: v.texto }; return s; }
    a.libre += ms; return a.libre > 3500 || !a.meta ? pausa.get(a.clave) : a.meta;
  }
  function mover(a, ms) {
    a.t += ms / 1000; const suave = !quieto.matches && !editar, k = suave ? Math.min(1, ms / 85) : 1, girar = (r, q) => { let d = (r - a.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; a.g.rotation.y += d * q; };
    if (a.via) { if (a.via.tipo === 'escalera') porEscalera(a, ms); const parado = a.quieto || (a.via && a.via.tipo === 'ascensor' && !a.via.dentro); a.alto = 0; colgar(a.g, a.sx, a.E, a.sy, a.via?.dentro ? 0.1 : 0); if (a.rumbo != null) girar(a.rumbo, k); postura(a.g, parado ? 'pie' : 'anda', a.t, quieto.matches, k); return true; }
    const m = destino(a, ms), va = a.meta; if (!va || va.x !== m.x || va.y !== m.y || va.piso !== m.piso) { a.ruta = quieto.matches ? [] : recorrido(todo, pisos.map((p) => p.mapa), a, m, a.i % 2 === 1); if (quieto.matches) Object.assign(a, { x: m.x, y: m.y, sx: m.x, sy: m.y, piso: m.piso, E: m.piso }); } a.meta = m;
    // Arranca y frena poco a poco. sx y sy siguen al camino con un pelo de retraso, y así las esquinas salen redondas.
    const resta = a.ruta.length > 2 ? 9 : a.ruta.reduce((n, d) => n + Math.hypot(d.x - a.x, d.y - a.y), 0); a.v = Math.min(2, (a.v || 0.3) + ms / 260, 0.55 + resta * 2.4); let q = (ms / 1000) * a.v;
    while (a.ruta.length && q > 0) { const d = a.ruta[0]; if (d.piso != null) { if (Math.hypot(a.x - a.sx, a.y - a.sy) > 0.12) break; cambiar(a, d); break; } const ex = d.x - a.x, ey = d.y - a.y, l = Math.hypot(ex, ey); if (l <= q) { a.x = d.x; a.y = d.y; a.ruta.shift(); q -= l; } else { a.x += (ex / l) * q; a.y += (ey / l) * q; q = 0; } }
    if (a.via) return true; const dx = a.x - a.sx, dy = a.y - a.sy, lejos = Math.hypot(dx, dy), anda = a.ruta.length > 0 || lejos > 0.06; if (!a.ruta.length && !anda) a.v = 0; const f = suave ? 1 - Math.exp(-ms / 105) : 1; a.sx += dx * f; a.sy += dy * f; if (lejos > 0.04) a.rumbo = Math.atan2(dx, dy); girar(anda ? a.rumbo ?? 0 : (m.giro * Math.PI) / 2, suave ? 1 - Math.exp(-ms / 110) : 1);
    const sienta = !anda && m.sienta, alto = sienta ? { sofa: 0.21, puf: 0.11 }[m.tipo] ?? 0.24 : 0; a.alto = (a.alto || 0) + (alto - (a.alto || 0)) * k; a.E = a.piso; colgar(a.g, a.sx, a.E, a.sy, a.alto); if (a.feliz > 0) a.feliz -= ms;
    postura(a.g, anda ? 'anda' : a.habla ? 'habla' : a.feliz > 0 ? 'alegre' : sienta ? (estado.agentes[a.clave]?.verbo && m === puesto.get(a.clave) ? 'trabaja' : 'sienta') : m.tipo === 'cafe' ? 'cafe' : 'pie', a.t, quieto.matches, k); return anda || a.feliz > 0;
  }

  /* Nombres */
  function rotulo(clave) { const b = h('button', 'o3d-nombre'); b.type = 'button'; b.append(h('i'), h('span')); b.onclick = () => { if (editar) alMueble(pisos[0].o.muebles.find((m) => m.agente === clave)?.id || null); else alElegir(clave); }; b.onpointerenter = () => { sobre = clave; sucio = true; }; b.onpointerleave = () => { sobre = null; sucio = true; }; capa.append(b); return b; }
  const punto = new Vector3();
  function nombres() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight, puestos = [], angosto = H / (cam.top - cam.bottom) < 24;
    for (const a of [...ag.values()].sort((p, q) => p.x + p.y - q.x - q.y)) {
      const e = estado.agentes[a.clave], foco = a.clave === elegido || a.clave === sobre, texto = a.habla ? a.habla.texto : foco && e?.titulo ? e.titulo : e?.verbo && !a.ruta.length ? e.verbo : '', se = seVe(a.g) && (ver < 0 || a.g.userData.piso === ver) && (!angosto || foco || !!texto), b = a.rotulo;
      const f = `${a.nombre}|${texto}|${a.color}|${foco}|${!!e?.verbo}`; if (b.f !== f) { b.f = f; b.firstChild.style.background = a.color; b.lastChild.replaceChildren(h('b', '', a.nombre), ...(texto ? [h('small', '', texto)] : [])); b.classList.toggle('foco', foco); b.classList.toggle('activo', !!e?.verbo); b.w = b.offsetWidth; b.h = b.offsetHeight; }
      b.style.visibility = se ? '' : 'hidden'; if (!se) continue; if (!b.w) { b.w = b.offsetWidth; b.h = b.offsetHeight; }
      punto.set(a.g.position.x, a.g.position.y + 1.6, a.g.position.z).project(cam); let x = Math.max(b.w / 2 + 4, Math.min(W - b.w / 2 - 4, ((punto.x + 1) / 2) * W)), y = ((1 - punto.y) / 2) * H - b.h;
      for (let n = 0; n < 6; n++) { const c = puestos.find((p) => Math.abs(p.x - x) < (p.w + b.w) / 2 + 3 && y < p.y + p.h + 2 && p.y < y + b.h + 2); if (!c) break; y = c.y - b.h - 3; }
      y = Math.max(4, y); puestos.push({ x, y, w: b.w, h: b.h }); b.style.transform = `translate(${(x - b.w / 2).toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    pisos.forEach((p) => { if (!p.titulo) return; punto.set(p.g.position.x - 0.4, p.g.position.y + 1.4, p.g.position.z + p.o.fondo + 0.3).project(cam); p.titulo.style.transform = `translate(max(4px, calc(${((punto.x + 1) / 2) * W}px - 100%)),${Math.max(4, ((1 - punto.y) / 2) * H)}px)`; });
  }

  /* Cámara */
  /** Calcula lo que hay que mostrar. La cámara llega sola, poco a poco, salvo la primera vez. */
  function encuadrar(suave = false) {
    if (!todo) return; const W = donde.clientWidth, H = donde.clientHeight; if (!W || !H) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, lento ? 1 : 2)); r.setSize(W, H, false); cam.position.set(120, 102, 120); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const n = pisos.length, inv = cam.matrixWorldInverse, cajaV = new Box3(), luzV = new Box3(), v = new Vector3(); if (!suave) for (const [i, p] of pisos.entries()) p.alza = ver >= 0 && i > ver ? ALZA : 0; situarPisos();
    pisos.forEach((p, i) => { if (ver >= 0 && i !== ver) return; const { ancho, fondo } = p.o, y0 = p.g.position.y - p.alza, solo = n > 1 && ver < 0 ? 0.9 : 0; for (const x of [-0.3 - solo, ancho + 0.45 + solo]) for (const z of [-0.3 - solo, fondo + 0.45 + solo]) for (const y of [-0.3, x < 1 || z < 1 ? ALTO : 0.2]) { v.set(x + p.g.position.x, y0 + y, z + p.g.position.z); luzV.expandByPoint(v); cajaV.expandByPoint(v.applyMatrix4(inv)); } });
    { const c = luzV.getCenter(new Vector3()), m = luzV.getSize(v).length() * 0.5 + 1; sol.position.set(c.x + m * 0.62, c.y + m * 1.35, c.z + m * 0.95); sol.target.position.copy(c); Object.assign(sol.shadow.camera, { left: -m, right: m, top: m, bottom: -m, near: 0.1, far: m * 4 }); sol.shadow.camera.updateProjectionMatrix(); const px = n > 2 && ver < 0 && !lento ? 4096 : 2048; if (sol.shadow.mapSize.x !== px) { sol.shadow.mapSize.set(px, px); sol.shadow.map?.dispose(); sol.shadow.map = null; } }
    const t = cajaV.getSize(new Vector3()), m = cajaV.getCenter(new Vector3()), libre = n > 1 ? 54 / H : 0, alto = Math.max((t.y * 1.06) / (1 - libre), (t.x * 1.04 * H) / W); base = { x: m.x, y: m.y + (alto * libre) / 2, alto, an: alto * (W / H) }; frenar(); if (!suave || quieto.matches || !vista) vista = hacia(); poneCamara(); sucio = true;
  }
  const ALZA = 12, hacia = () => ({ x: base.x + panX, y: base.y + panY, alto: base.alto / zoom });
  const frenar = () => { const l = (1 - 1 / zoom) / 2 + (zoom > 1 ? 0.12 : 0); panX = Math.max(-l * base.an, Math.min(l * base.an, panX)); panY = Math.max(-l * base.alto, Math.min(l * base.alto, panY)); if (!editar) donde.style.touchAction = zoom > 1 ? 'none' : 'pan-y'; };
  function poneCamara() { const an = vista.alto * (lienzo.clientWidth / lienzo.clientHeight); Object.assign(cam, { left: vista.x - an / 2, right: vista.x + an / 2, top: vista.y + vista.alto / 2, bottom: vista.y - vista.alto / 2 }); cam.updateProjectionMatrix(); }
  function situarPisos() { pisos.forEach((p, i) => { p.g.position.set(-i * paso, i * (S - paso * FONDO) + p.alza, -i * paso); p.g.visible = p.alza < ALZA - 0.4; if (p.torre) p.torre.visible = ver < 0 || i < ver; }); for (const a of ag.values()) if (a.E != null) colgar(a.g, a.sx, a.E, a.sy, a.alto || 0); }
  /** Un paso de cámara y de pisos que se apartan. true si todavía se mueve. */
  function moverCamara(ms) {
    if (!vista || !base) return false; const m = hacia(), f = 1 - Math.exp(-ms / (agarre ? 28 : 120)); let va = Math.abs(m.x - vista.x) + Math.abs(m.y - vista.y) > vista.alto * 0.0004 || Math.abs(m.alto / vista.alto - 1) > 0.0004; if (va && ms) { vista.x += (m.x - vista.x) * f; vista.y += (m.y - vista.y) * f; vista.alto *= (m.alto / vista.alto) ** f; } else if (ms) vista = m;
    let mueve = false; pisos.forEach((p, i) => { const d = (ver >= 0 && i > ver ? ALZA : 0) - p.alza; if (Math.abs(d) > 0.01) { mueve = true; if (ms) p.alza += d * (1 - Math.exp(-ms / 150)); } else p.alza += d; }); if (mueve) situarPisos(); if (va && ms) poneCamara(); return va || mueve;
  }
  /** Botones para ver un piso o todos, y el nombre de cada piso cuando se ven juntos. */
  function botones() {
    const f = JSON.stringify([ver, todo.pisos.map((p) => p.nombre)]); if (niveles.f === f) return; niveles.f = f; niveles.hidden = pisos.length < 2; niveles.replaceChildren(...(pisos.length < 2 ? [] : [['Todos', -1], ...todo.pisos.map((p, i) => [p.nombre, i])].map(([t, i]) => { const b = h('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', String(ver === i)); b.onclick = () => irA(i); return b; })));
    for (const p of pisos) { p.titulo?.remove(); p.titulo = null; if (pisos.length > 1 && ver < 0) capa.prepend(p.titulo = h('span', 'o3d-piso', p.o.nombre)); }
  }
  function irA(i) { ver = i; zoom = 1; panX = panY = 0; botones(); encuadrar(true); if (quieto.matches) for (const [k, p] of pisos.entries()) p.alza = ver >= 0 && k > ver ? ALZA : 0; situarPisos(); }
  /** Acerca o aleja sin mover lo que está bajo el cursor. */
  function acercar(k, ev) { if (!base) return; const z = Math.max(1, Math.min(7, zoom * k)), c = lienzo.getBoundingClientRect(), u = ev ? (ev.clientX - c.left) / c.width - 0.5 : 0, v = ev ? 0.5 - (ev.clientY - c.top) / c.height : 0, d = 1 / zoom - 1 / z; panX += u * base.an * d; panY += v * base.alto * d; zoom = z; if (zoom < 1.01) { zoom = 1; panX = panY = 0; } frenar(); sucio = true; }
  for (const [t, n, f] of [['+', 'Acercar', () => acercar(1.45)], ['−', 'Alejar', () => acercar(1 / 1.45)], ['⤢', 'Ver completo', () => irA(ver)]]) { const b = h('button', '', t); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.onclick = f; mando.append(b); }
  const enRayo = (ev) => { const c = lienzo.getBoundingClientRect(); rayo.setFromCamera(new Vector2(((ev.clientX - c.left) / c.width) * 2 - 1, 1 - ((ev.clientY - c.top) / c.height) * 2), cam); };
  const enPlano = () => rayo.ray.intersectPlane(piso, new Vector3());
  const ordenDe = (t, grupo) => { let n = t.object; while (n && n.parent !== grupo) n = n.parent; return n?.userData.piso || 0; };
  const tocado = (ev, grupo) => { enRayo(ev); let n = rayo.intersectObjects(grupo.children.filter((x) => x.visible), true).sort((p, q) => ordenDe(q, grupo) - ordenDe(p, grupo) || p.distance - q.distance)[0]?.object; while (n && n.parent !== grupo) n = n.parent; return n; };
  function marcar(mal) { if (marca) { escena.remove(marca); marca.geometry.dispose(); marca = null; } const m = editar && pisos[0]?.o.muebles.find((x) => x.id === elegido); if (!m) return; const { w, h: d } = medidas(m); marca = new Mesh(new PlaneGeometry(w + 0.12, d + 0.12), new MeshBasicMaterial({ color: mal ? '#e5484d' : '#6d4df2', transparent: true, opacity: 0.4 })); marca.rotation.x = -Math.PI / 2; marca.position.set(m.x + w / 2, 0.035, m.y + d / 2); escena.add(marca); }
  const dedos = new Map(); let pellizco = 0, dentro = false;
  lienzo.onpointerdown = (ev) => { lienzo.setPointerCapture(ev.pointerId); dentro = true; dedos.set(ev.pointerId, ev); if (dedos.size === 2 && !agarre?.m) { const [p, q] = [...dedos.values()]; pellizco = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); agarre = null; return; } const inicio = { x: ev.clientX, y: ev.clientY, px: panX, py: panY }; if (editar) { const g = tocado(ev, pisos[0].cosas); if (g) { const m = pisos[0].o.muebles.find((x) => x.id === g.userData.id), p = enPlano(); agarre = { m, g, dx: p.x - m.x, dy: p.z - m.y, ...inicio }; elegido = m.id; alMueble(m.id); marcar(); sucio = true; return; } } agarre = inicio; };
  lienzo.onpointermove = (ev) => {
    if (dedos.has(ev.pointerId)) dedos.set(ev.pointerId, ev); if (pellizco && dedos.size === 2) { const [p, q] = [...dedos.values()], l = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); acercar(l / pellizco, { clientX: (p.clientX + q.clientX) / 2, clientY: (p.clientY + q.clientY) / 2 }); pellizco = l; return; }
    if (!agarre) { if (ev.pointerType === 'mouse') { const g = tocado(ev, editar ? pisos[0].cosas : gente), s = !editar && g ? [...ag.values()].find((a) => a.g === g)?.clave : null; lienzo.style.cursor = g ? (editar ? 'grab' : 'pointer') : ''; if (s !== sobre) { sobre = s; sucio = true; } } return; }
    if (agarre.m) { if (!agarre.va && Math.hypot(ev.clientX - agarre.x, ev.clientY - agarre.y) < 5) return; agarre.va = true; enRayo(ev); const o = pisos[0].o, p = enPlano(), { w, h: d } = medidas(agarre.m), m = { ...agarre.m, x: Math.max(0, Math.min(o.ancho - w, redondear(p.x - agarre.dx))), y: Math.max(0, Math.min(o.fondo - d, redondear(p.z - agarre.dy))) }; agarre.a = m; agarre.mal = porqueNoCabe(o, m); situar(agarre.g, m); agarre.g.position.y += 0.08; pisos[0].o = { ...o, muebles: o.muebles.map((x) => (x.id === m.id ? m : x)) }; marcar(!!agarre.mal); pisos[0].o = o; sucio = true; return; }
    if (zoom > 1) { const e = base.alto / zoom / lienzo.clientHeight; panX = agarre.px - (ev.clientX - agarre.x) * e; panY = agarre.py + (ev.clientY - agarre.y) * e; frenar(); lienzo.style.cursor = 'grabbing'; sucio = true; }
  };
  lienzo.onpointerup = lienzo.onpointercancel = (ev) => { dedos.delete(ev.pointerId); lienzo.style.cursor = ''; if (pellizco) { if (!dedos.size) pellizco = 0; agarre = null; return; } const a = agarre; agarre = null; if (!a) return; if (a.m) { if (a.va && a.a) { situar(a.g, a.mal || ev.type === 'pointercancel' ? a.m : a.a); marcar(); sucio = true; if (ev.type === 'pointerup') alMover(a.m.id, a.a.x, a.a.y, a.mal); } return; } if (Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) return; if (editar) { elegido = null; alMueble(null); marcar(); } else { const g = tocado(ev, gente); alElegir([...ag.values()].find((x) => x.g === g)?.clave || null); } sucio = true; };
  lienzo.onpointerleave = () => { dentro = false; if (sobre) { sobre = null; sucio = true; } }; lienzo.ondblclick = (ev) => { if (!editar) acercar(zoom > 3 ? 1 / 8 : 2, ev); };
  // La rueda acerca si la página no tiene más que mostrar, si ya se tocó la oficina o con Ctrl. Si no, la página sigue bajando.
  lienzo.addEventListener('wheel', (ev) => { const d = document.scrollingElement; if (!ev.ctrlKey && zoom === 1 && (ev.deltaY > 0 || (!dentro && d.scrollHeight > d.clientHeight + 2))) return; ev.preventDefault(); acercar(Math.exp(-Math.max(-120, Math.min(120, ev.deltaMode ? ev.deltaY * 30 : ev.deltaY)) * (ev.ctrlKey && Math.abs(ev.deltaY) < 30 ? 0.012 : 0.0022)), ev); }, { passive: false });

  /* Marcha */
  let antes = 0, luz = 1, cuenta = 0, media = 16, lento = false, prisa = false;
  /** Dibuja piso por piso, de abajo hacia arriba: el de arriba tapa al de abajo, como en un edificio. */
  function dibujar(sombra) {
    const partes = pisos.filter((p) => p.g.visible); for (const a of ag.values()) a.g.visible = seVe(a.g); if (cab) { const p = ascensorEn(cab.E); colgar(cab.g, p.x, cab.E, p.z); cab.g.rotation.y = p.giro; cab.g.visible = seVe(cab.g); }
    if (partes.length < 2) { r.autoClear = true; r.shadowMap.needsUpdate = sombra; r.render(escena, cam); return; }
    r.autoClear = false; if (sombra) { r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.shadowMap.needsUpdate = true; r.render(escena, cam); r.setScissorTest(false); } r.clear();
    const sueltos = [...gente.children, ...(cab ? [cab.g] : [])].filter((g) => g.visible); for (const p of partes) { const i = pisos.indexOf(p); for (const q of partes) q.g.visible = q === p; for (const g of sueltos) g.visible = g.userData.piso === i; r.clearDepth(); r.render(escena, cam); } for (const p of partes) p.g.visible = true; for (const g of sueltos) g.visible = true;
  }
  /** A la velocidad de la pantalla mientras algo se mueve; más despacio cuando todos están en su sitio. Si el equipo no alcanza, baja la calidad. */
  function cuadro(ya) {
    if (!vivo) return; requestAnimationFrame(cuadro); const ms = ya - antes; if (!prisa && !sucio && ms < 30) return; antes = ya; if (!todo) return; const d = Math.min(ms, 5000); let anda = false;
    if (prisa && ms < 250) { media += (ms - media) * 0.04; if (!lento && media > 42 && ++cuenta > 90) { lento = true; encuadrar(true); } }
    if (!editar || sucio) for (let q = d; q > 0; q -= 100) { const e = Math.min(q, 100); for (const a of ag.values()) anda = mover(a, e) || anda; anda = moverCabina(e) || anda; }
    if (!donde.offsetParent || !vista) { prisa = false; return; } const camara = moverCamara(Math.min(ms, 60)), lleva = estado.encendido || editar ? 1 : 0.9; if (Math.abs(luz - lleva) > 0.004) { luz += (lleva - luz) * Math.min(1, ms / 220); sucio = true; for (const l of escena.children) if (l.isLight) { l.userData.i ??= l.intensity; l.intensity = l.userData.i * luz; } }
    const antesPrisa = prisa; prisa = anda || camara || !!agarre; if (!sucio && !prisa && !antesPrisa && (quieto.matches || editar)) return; const sombra = sucio || ++cuadros % (anda ? (lento ? 3 : 1) : 5) === 0; sucio = false; dibujar(sombra); nombres();
  }
  let cuadros = 0;
  const mide = new ResizeObserver(() => encuadrar()); mide.observe(donde); requestAnimationFrame(cuadro);
  return {
    poner,
    /** Cambia el logo de la pared del primer piso. null: sin logo. */
    logo(u) { if (u === suLogo) return; suLogo = u; if (pisos[0]) { construir(pisos[0], true); sucio = true; } },
    /** estado: { encendido, reunion, agentes: { clave: { verbo, titulo } }, entregas: [{ de, para, texto }], tablero: [[titulo, n]] } */
    actualizar(e) { const era = estado; if (e.encendido && !quieto.matches) for (const [k, a] of ag) if (era.agentes[k]?.verbo && !e.agentes?.[k]?.verbo) a.feliz = 1500; estado = { agentes: {}, ...e }; for (const v of e.entregas || []) { const a = ag.get(v.de); if (a && ag.has(v.para) && !estado.agentes[v.de]?.verbo && !a.visitas.length && !quieto.matches) a.visitas.push(v); } const t = JSON.stringify(e.tablero || null); if (t !== JSON.stringify(tablero)) { tablero = e.tablero || null; pizarras(); } sucio = true; },
    elegir(id) { elegido = id; const a = ag.get(id); if (a && !editar && ver >= 0 && a.piso !== ver) irA(a.piso); marcar(); sucio = true; },
    piso: irA,
    foto: () => { dibujar(true); return lienzo.toDataURL('image/png'); },
    inspeccionar: () => [...ag.values()].map((a) => ({ clave: a.clave, x: a.x, y: a.y, piso: a.piso, camina: a.ruta.length > 0, meta: a.meta && { x: a.meta.x, y: a.meta.y }, habla: !!a.habla, sube: a.via?.tipo || null, altura: a.E })),
    vista: () => ({ ver, zoom, quieta: !moverCamara(0), ritmo: Math.round(1000 / media) }),
    cerrar() { vivo = false; mide.disconnect(); for (const p of pisos) soltar(p.g); r.dispose(); donde.replaceChildren(); donde.classList.remove('o3d'); },
  };
}
