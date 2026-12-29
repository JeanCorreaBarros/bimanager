// La oficina en 3D. Solo muestra lo que le dicen: no inventa actividad. La usan el panel y la app.
import { AmbientLight, Box3, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap, Plane, PlaneGeometry, Raycaster, Scene, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer } from './three.js';
import { bordes, hoja, mapaDe, medidas, MUEBLES, PISOS, porqueNoCabe, recorrido, redondear, sitiosDe } from './modelo.js';
import { caja, malla, mat, mueble, personaje, pintarTablero, postura, soltar } from './escena.js';

const ALTO = 2.3, TALLA = 1.17, h = (t, c, ...x) => { const e = document.createElement(t); if (c) e.className = c; e.append(...x); return e; };
const luces = (e, r) => { e.add(new HemisphereLight('#ffffff', '#e6e0f0', 0.9), new AmbientLight('#ffffff', 1.05)); const s = new DirectionalLight('#fff3e4', 1.45); s.position.set(r * 0.2, r * 1.5, r * 0.75); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 5; e.add(s, s.target); return s; };
const motor = (o) => { const r = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', ...o }); r.outputColorSpace = SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; return r; };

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
    Object.assign(cam, { left: -lado, right: lado, top: lado, bottom: -lado }); const cy = entero ? alto / 2 : (alto + 0.36) / 2; cam.position.set(0, cy + 0.55, 5); cam.lookAt(0, cy, 0); cam.updateProjectionMatrix(); r.setSize(px, px, false); r.render(e, cam); x.drawImage(r.domElement, 0, 0); e.remove(g);
  } catch { x.fillStyle = a.color || '#7c5cf0'; x.beginPath(); x.arc(px / 2, px * 0.58, px * 0.36, 0, 7); x.fill(); x.fillStyle = '#1c1a24'; for (const s of [-1, 1]) { x.beginPath(); x.arc(px / 2 + s * px * 0.11, px * 0.52, px * 0.035, 0, 7); x.fill(); } }
  return c;
}

/* ---------- Oficina ---------- */
/**
 * caja: elemento vacío donde se dibuja.
 * Con varios pisos se ven todos, o uno a la vez. En modo editar llega un solo piso.
 * alElegir(clave|null): tocaron a un agente. alMueble(id|null) y alMover(id, x, y): solo en modo editar.
 */
export function crearOficina(donde, { alElegir = () => {}, alMueble = () => {}, alMover = () => {}, editar = false, logo: suLogo = null } = {}) {
  donde.classList.add('o3d'); const lienzo = h('canvas'), capa = h('div', 'o3d-nombres'), mando = h('div', 'o3d-mando'), niveles = h('div', 'o3d-pisos'); niveles.setAttribute('role', 'group'); niveles.setAttribute('aria-label', 'Piso que se ve'); donde.append(lienzo, capa, mando, niveles); lienzo.setAttribute('aria-hidden', 'true'); if (editar) donde.style.touchAction = 'none';
  let r; try { r = motor({ canvas: lienzo }); } catch { donde.replaceChildren(h('p', 'o3d-aviso', 'Este equipo no puede mostrar la oficina en 3D. Los agentes trabajan igual.')); const nada = () => {}; return { poner: nada, actualizar: nada, elegir: nada, cerrar: () => donde.replaceChildren(), inspeccionar: () => [] }; }
  const escena = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200), sol = luces(escena, 14), quieto = matchMedia('(prefers-reduced-motion: reduce)'), rayo = new Raycaster(), piso = new Plane(new Vector3(0, 1, 0), 0);
  const gente = new Group(); escena.add(gente); let pisos = [], ver = -1; // pisos: { g, sala, cosas, o, mapa, por, firma }; ver: el piso que se ve, o -1 para todos
  let todo = null, estado = { encendido: false, reunion: false, agentes: {} }, zoom = 1, panX = 0, panY = 0, elegido = null, sobre = null, marca = null, agarre = null, sucio = true, vivo = true, firmaGente = '', tablero = null;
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
  function amueblar({ o, cosas, por: mueblesPor }, agentes) {
    const hay = new Set(); for (const m of o.muebles) { const color = agentes.find((a) => a.clave === m.agente)?.color, k = m.tipo + color; hay.add(m.id); let g = mueblesPor.get(m.id); if (g && g.userData.k !== k) { cosas.remove(g); soltar(g); g = null; } if (!g) { g = mueble(m, color); g.userData.k = k; cosas.add(g); mueblesPor.set(m.id, g); } situar(g, m); }
    for (const [id, g] of mueblesPor) if (!hay.has(id)) { cosas.remove(g); soltar(g); mueblesPor.delete(id); }
  }
  const pizarras = () => { for (const p of pisos) for (const g of p.por.values()) if (g.userData.tablero) pintarTablero(g.userData.tablero, tablero); };
  function poner(oficina, agentes) {
    const talla = (e) => e?.pisos.map((p) => [p.ancho, p.fondo]).join('|'), cambio = talla(todo) !== talla(oficina), otros = todo?.pisos.length !== oficina.pisos.length; todo = oficina;
    while (pisos.length > todo.pisos.length) { const p = pisos.pop(); soltar(p.g); escena.remove(p.g); } while (pisos.length < todo.pisos.length) { const p = { g: new Group(), sala: new Group(), cosas: new Group(), por: new Map(), firma: '' }; p.g.add(p.sala, p.cosas); escena.add(p.g); pisos.push(p); }
    pisos.forEach((p, i) => { const o = todo.pisos[i], f = JSON.stringify([o.ancho, o.fondo, o.piso, o.muro, o.salas]); p.o = o; p.mapa = mapaDe(o); if (f !== p.firma) { construir(p, i === 0); p.firma = f; } amueblar(p, agentes); }); pizarras(); if (otros) ver = pisos.length > 1 ? -1 : 0; botones();
    const fg = JSON.stringify(agentes.map((a) => [a.clave, a.color, a.figura, a.accesorio, a.nombre]));
    if (fg !== firmaGente) { firmaGente = fg;
      for (const [k, a] of ag) if (!agentes.some((x) => x.clave === k)) { gente.remove(a.g); a.rotulo.remove(); ag.delete(k); }
      agentes.forEach((d, i) => { let a = ag.get(d.clave); const k = [d.color, d.figura, d.accesorio].join(); if (!a) { a = { clave: d.clave, ruta: [], visitas: [], libre: 9e9, t: i * 1.7, x: 0, y: 0, giro: 0, nuevo: true, rotulo: rotulo(d.clave) }; ag.set(d.clave, a); } a.i = i; a.nombre = d.nombre; a.color = d.color; if (a.k !== k) { if (a.g) gente.remove(a.g); a.g = personaje(d); a.g.scale.setScalar(TALLA); a.k = k; gente.add(a.g); } }); }
    repartir(); for (const a of ag.values()) if (a.nuevo || editar || cambio) { a.nuevo = false; a.meta = destino(a, 0); a.ruta = []; Object.assign(a, { x: a.meta.x, y: a.meta.y, piso: a.meta.piso, giro: a.meta.giro }); } else a.meta = null;
    marcar(); encuadrar(); sucio = true;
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
    a.t += ms / 1000; const m = destino(a, ms), va = a.meta; if (!va || va.x !== m.x || va.y !== m.y || va.piso !== m.piso) { a.ruta = quieto.matches ? [] : recorrido(todo, pisos.map((p) => p.mapa), a, m); if (quieto.matches) { a.x = m.x; a.y = m.y; a.piso = m.piso; } } a.meta = m;
    let q = (ms / 1000) * 1.9; while (a.ruta.length && q > 0) { const d = a.ruta[0]; if (d.piso != null) { a.sube = (a.sube || 0) + ms; if (a.sube < 900) break; a.sube = 0; Object.assign(a, { x: d.x, y: d.y, piso: d.piso }); a.ruta.shift(); continue; } const ex = d.x - a.x, ey = d.y - a.y, l = Math.hypot(ex, ey); if (l > 0.02) a.rumbo = Math.atan2(ex, ey); if (l <= q) { a.x = d.x; a.y = d.y; a.ruta.shift(); q -= l; } else { a.x += (ex / l) * q; a.y += (ey / l) * q; q = 0; } }
    const anda = a.ruta.length > 0, giro = anda ? a.rumbo : (m.giro * Math.PI) / 2; let d = (giro - a.g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; a.g.rotation.y += quieto.matches || editar ? d : d * Math.min(1, ms / 90);
    const sienta = !anda && m.sienta, alto = sienta ? { sofa: 0.21, puf: 0.11 }[m.tipo] ?? 0.24 : 0; a.alto = (a.alto || 0) + (alto - (a.alto || 0)) * (quieto.matches || editar ? 1 : Math.min(1, ms / 80)); const pl = pisos[a.piso]; a.g.position.set(a.x + pl.g.position.x, a.alto, a.y + pl.g.position.z); a.g.visible = pl.g.visible && !a.sube;
    postura(a.g, anda ? 'anda' : a.habla ? 'habla' : sienta ? (estado.agentes[a.clave]?.verbo && m === puesto.get(a.clave) ? 'trabaja' : 'sienta') : m.tipo === 'cafe' ? 'cafe' : 'pie', a.t, quieto.matches); return anda;
  }

  /* Nombres */
  function rotulo(clave) { const b = h('button', 'o3d-nombre'); b.type = 'button'; b.append(h('i'), h('span')); b.onclick = () => { if (editar) alMueble(pisos[0].o.muebles.find((m) => m.agente === clave)?.id || null); else alElegir(clave); }; b.onpointerenter = () => { sobre = clave; sucio = true; }; b.onpointerleave = () => { sobre = null; sucio = true; }; capa.append(b); return b; }
  const punto = new Vector3();
  function nombres() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight, puestos = [], angosto = W < 620 || (H / (cam.top - cam.bottom)) < 24;
    for (const a of [...ag.values()].sort((p, q) => p.x + p.y - q.x - q.y)) {
      const e = estado.agentes[a.clave], foco = a.clave === elegido || a.clave === sobre, texto = a.habla ? a.habla.texto : foco && e?.titulo ? e.titulo : e?.verbo && !a.ruta.length ? e.verbo : '', se = a.g.visible && (!angosto || foco || !!texto), b = a.rotulo;
      const f = `${a.nombre}|${texto}|${a.color}|${foco}|${!!e?.verbo}`; if (b.f !== f) { b.f = f; b.firstChild.style.background = a.color; b.lastChild.replaceChildren(h('b', '', a.nombre), ...(texto ? [h('small', '', texto)] : [])); b.classList.toggle('foco', foco); b.classList.toggle('activo', !!e?.verbo); b.w = b.offsetWidth; b.h = b.offsetHeight; }
      b.style.visibility = se ? '' : 'hidden'; if (!se) continue; if (!b.w) { b.w = b.offsetWidth; b.h = b.offsetHeight; }
      punto.set(a.g.position.x, (a.alto || 0) + 1.6, a.g.position.z).project(cam); let x = Math.max(b.w / 2 + 4, Math.min(W - b.w / 2 - 4, ((punto.x + 1) / 2) * W)), y = ((1 - punto.y) / 2) * H - b.h;
      for (let n = 0; n < 6; n++) { const c = puestos.find((p) => Math.abs(p.x - x) < (p.w + b.w) / 2 + 3 && y < p.y + p.h + 2 && p.y < y + b.h + 2); if (!c) break; y = c.y - b.h - 3; }
      y = Math.max(4, y); puestos.push({ x, y, w: b.w, h: b.h }); b.style.transform = `translate(${Math.round(x - b.w / 2)}px,${Math.round(y)}px)`;
    }
    pisos.forEach((p) => { if (!p.titulo) return; punto.set(p.g.position.x, ALTO + 0.5, p.g.position.z).project(cam); p.titulo.style.transform = `translate(calc(${Math.round(((punto.x + 1) / 2) * W)}px - 50%),${Math.max(4, Math.round(((1 - punto.y) / 2) * H) - 24)}px)`; });
  }

  /* Cámara */
  function encuadrar() {
    if (!todo) return; const W = donde.clientWidth, H = donde.clientHeight; if (!W || !H) return; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false);
    const A = Math.max(...pisos.map((p) => p.o.ancho)), F = Math.max(...pisos.map((p) => p.o.fondo)), n = pisos.length, c = new Vector3(A / 2, 0.6, F / 2); cam.position.set(c.x + 60, c.y + 51, c.z + 60); cam.lookAt(c); cam.updateMatrixWorld(); const inv = cam.matrixWorldInverse, cajaV = new Box3();
    // Todos los pisos: en fila o uno encima de otro, lo que deje verlos más grandes.
    const ancho1 = (A + F) * 0.72 + 1, alto1 = (A + F) * 0.37 + 3.2, columnas = ver >= 0 || n < 2 ? 1 : [1, 2, 3].filter((k) => k <= n).sort((a, b) => Math.max((ancho1 * a) / W, (alto1 * Math.ceil(n / a)) / H) - Math.max((ancho1 * b) / W, (alto1 * Math.ceil(n / b)) / H))[0], filas = Math.ceil(n / columnas), largo = new Box3();
    pisos.forEach((p, i) => { p.g.visible = ver < 0 || i === ver; const f = Math.floor(i / columnas), k = (i % columnas) + (columnas - Math.min(columnas, n - f * columnas)) / 2, e = ver >= 0 || n < 2 ? [0, 0] : [k * ancho1 * 0.7071 - f * alto1 * 1.39, -k * ancho1 * 0.7071 - f * alto1 * 1.39]; p.g.position.set(e[0], 0, e[1]); if (!p.g.visible) return; const { ancho, fondo } = p.o;
      for (const x of [-0.3, ancho + 0.45]) for (const z of [-0.3, fondo + 0.45]) for (const y of [-0.3, x < 1 || z < 1 ? ALTO + (n > 1 && ver < 0 ? 0.9 : 0) : 0.2]) { const v = new Vector3(x + e[0], y, z + e[1]); largo.expandByPoint(v); cajaV.expandByPoint(v.clone().applyMatrix4(inv)); } });
    for (const a of ag.values()) { const p = pisos[a.piso]; if (p) { a.g.position.x = a.x + p.g.position.x; a.g.position.z = a.y + p.g.position.z; a.g.visible = p.g.visible && !a.sube; } }
    { const m = Math.max(largo.max.x - largo.min.x, largo.max.z - largo.min.z), s = largo.getCenter(new Vector3()), k = filas * columnas > 1 ? 0.75 : 0.8; sol.position.set(s.x + m * 0.62, m * 1.35, s.z + m * 0.95); sol.target.position.set(s.x, 0, s.z); Object.assign(sol.shadow.camera, { left: -m * k, right: m * k, top: m * k, bottom: -m * k, near: 1, far: m * 4 }); sol.shadow.camera.updateProjectionMatrix(); }
    const t = cajaV.getSize(new Vector3()), m = cajaV.getCenter(new Vector3()), libre = n > 1 ? 54 / H : 0, alto = Math.max((t.y * 1.06) / (1 - libre), (t.x * 1.04 * H) / W) / zoom, an = (alto * W) / H; Object.assign(cam, { left: m.x - an / 2 - panX * alto, right: m.x + an / 2 - panX * alto, top: m.y + alto * (0.5 + libre / 2 + panY), bottom: m.y - alto * (0.5 - libre / 2 - panY) }); cam.updateProjectionMatrix(); sucio = true;
  }
  /** Botones para ver un piso o todos, y el nombre de cada piso cuando se ven juntos. */
  function botones() {
    const f = JSON.stringify([ver, todo.pisos.map((p) => p.nombre)]); if (niveles.f === f) return; niveles.f = f; niveles.hidden = pisos.length < 2; niveles.replaceChildren(...(pisos.length < 2 ? [] : [['Todos', -1], ...todo.pisos.map((p, i) => [p.nombre, i])].map(([t, i]) => { const b = h('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', String(ver === i)); b.onclick = () => irA(i); return b; })));
    for (const p of pisos) { p.titulo?.remove(); p.titulo = null; if (pisos.length > 1 && ver < 0) capa.prepend(p.titulo = h('span', 'o3d-piso', p.o.nombre)); }
  }
  function irA(i) { ver = i; zoom = 1; panX = panY = 0; botones(); encuadrar(); }
  const acercar = (k) => { zoom = Math.max(1, Math.min(4, zoom * k)); if (zoom === 1) panX = panY = 0; encuadrar(); };
  for (const [t, n, f] of [['+', 'Acercar', () => acercar(1.3)], ['−', 'Alejar', () => acercar(1 / 1.3)]]) { const b = h('button', '', t); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.onclick = f; mando.append(b); }
  const enRayo = (ev) => { const c = lienzo.getBoundingClientRect(); rayo.setFromCamera(new Vector2(((ev.clientX - c.left) / c.width) * 2 - 1, 1 - ((ev.clientY - c.top) / c.height) * 2), cam); };
  const enPiso = () => rayo.ray.intersectPlane(piso, new Vector3());
  const tocado = (ev, grupo) => { enRayo(ev); let n = rayo.intersectObjects(grupo.children.filter((x) => x.visible), true)[0]?.object; while (n && n.parent !== grupo) n = n.parent; return n; };
  function marcar(mal) { if (marca) { escena.remove(marca); marca.geometry.dispose(); marca = null; } const m = editar && pisos[0]?.o.muebles.find((x) => x.id === elegido); if (!m) return; const { w, h: d } = medidas(m); marca = new Mesh(new PlaneGeometry(w + 0.12, d + 0.12), new MeshBasicMaterial({ color: mal ? '#e5484d' : '#6d4df2', transparent: true, opacity: 0.4 })); marca.rotation.x = -Math.PI / 2; marca.position.set(m.x + w / 2, 0.035, m.y + d / 2); escena.add(marca); }
  lienzo.onpointerdown = (ev) => { lienzo.setPointerCapture(ev.pointerId); const base = { x: ev.clientX, y: ev.clientY, px: panX, py: panY }; if (editar) { const g = tocado(ev, pisos[0].cosas); if (g) { const m = pisos[0].o.muebles.find((x) => x.id === g.userData.id), p = enPiso(); agarre = { m, g, dx: p.x - m.x, dy: p.z - m.y, ...base }; elegido = m.id; alMueble(m.id); marcar(); sucio = true; return; } } agarre = base; };
  lienzo.onpointermove = (ev) => {
    if (!agarre) { if (ev.pointerType === 'mouse') { const g = tocado(ev, editar ? pisos[0].cosas : gente), s = !editar && g ? [...ag.values()].find((a) => a.g === g)?.clave : null; lienzo.style.cursor = g ? (editar ? 'grab' : 'pointer') : ''; if (s !== sobre) { sobre = s; sucio = true; } } return; }
    if (agarre.m) { if (!agarre.va && Math.hypot(ev.clientX - agarre.x, ev.clientY - agarre.y) < 5) return; agarre.va = true; enRayo(ev); const o = pisos[0].o, p = enPiso(), { w, h: d } = medidas(agarre.m), m = { ...agarre.m, x: Math.max(0, Math.min(o.ancho - w, redondear(p.x - agarre.dx))), y: Math.max(0, Math.min(o.fondo - d, redondear(p.z - agarre.dy))) }; agarre.a = m; agarre.mal = porqueNoCabe(o, m); situar(agarre.g, m); agarre.g.position.y += 0.08; pisos[0].o = { ...o, muebles: o.muebles.map((x) => (x.id === m.id ? m : x)) }; marcar(!!agarre.mal); pisos[0].o = o; sucio = true; return; }
    if (zoom > 1) { panX = agarre.px + (ev.clientX - agarre.x) / lienzo.clientHeight; panY = agarre.py + (ev.clientY - agarre.y) / lienzo.clientHeight; const l = (zoom - 1) / 1.4; panX = Math.max(-l * 1.5, Math.min(l * 1.5, panX)); panY = Math.max(-l, Math.min(l, panY)); encuadrar(); }
  };
  lienzo.onpointerup = lienzo.onpointercancel = (ev) => { const a = agarre; agarre = null; if (!a) return; if (a.m) { if (a.va && a.a) { situar(a.g, a.mal || ev.type === 'pointercancel' ? a.m : a.a); marcar(); sucio = true; if (ev.type === 'pointerup') alMover(a.m.id, a.a.x, a.a.y, a.mal); } return; } if (Math.hypot(ev.clientX - a.x, ev.clientY - a.y) > 6) return; if (editar) { elegido = null; alMueble(null); marcar(); } else { const g = tocado(ev, gente); alElegir([...ag.values()].find((x) => x.g === g)?.clave || null); } sucio = true; };
  lienzo.addEventListener('wheel', (ev) => { if (!ev.ctrlKey && !donde.contains(document.activeElement) && zoom === 1 && ev.deltaY > 0) return; if (ev.ctrlKey || zoom > 1 || editar) { ev.preventDefault(); acercar(ev.deltaY < 0 ? 1.12 : 1 / 1.12); } }, { passive: false });

  /* Marcha */
  let antes = 0, luz = 1, cuenta = 0;
  function cuadro(ya) {
    if (!vivo) return; requestAnimationFrame(cuadro); const ms = ya - antes; if (ms < 32) return; antes = ya; if (!todo) return; const d = Math.min(ms, 5000); let anda = false;
    if (!editar || sucio) for (let q = d; q > 0; q -= 100) for (const a of ag.values()) anda = mover(a, Math.min(q, 100)) || anda;
    if (!donde.offsetParent) return; const lleva = estado.encendido || editar ? 1 : 0.9; if (Math.abs(luz - lleva) > 0.004) { luz += (lleva - luz) * 0.15; sucio = true; for (const l of escena.children) if (l.isLight) { l.userData.i ??= l.intensity; l.intensity = l.userData.i * luz; } }
    if (!sucio && (quieto.matches || editar)) return; r.shadowMap.autoUpdate = sucio || anda || ++cuenta % 6 === 0; sucio = false; r.render(escena, cam); nombres();
  }
  const mide = new ResizeObserver(encuadrar); mide.observe(donde); requestAnimationFrame(cuadro);
  return {
    poner,
    /** Cambia el logo de la pared del primer piso. null: sin logo. */
    logo(u) { if (u === suLogo) return; suLogo = u; if (pisos[0]) { construir(pisos[0], true); sucio = true; } },
    /** estado: { encendido, reunion, agentes: { clave: { verbo, titulo } }, entregas: [{ de, para, texto }], tablero: [[titulo, n]] } */
    actualizar(e) { estado = { agentes: {}, ...e }; for (const v of e.entregas || []) { const a = ag.get(v.de); if (a && ag.has(v.para) && !estado.agentes[v.de]?.verbo && !a.visitas.length && !quieto.matches) a.visitas.push(v); } const t = JSON.stringify(e.tablero || null); if (t !== JSON.stringify(tablero)) { tablero = e.tablero || null; pizarras(); } sucio = true; },
    elegir(id) { elegido = id; const a = ag.get(id); if (a && !editar && ver >= 0 && a.piso !== ver) irA(a.piso); marcar(); sucio = true; },
    piso: irA,
    foto: () => { r.render(escena, cam); return lienzo.toDataURL('image/png'); },
    inspeccionar: () => [...ag.values()].map((a) => ({ clave: a.clave, x: a.x, y: a.y, piso: a.piso, camina: a.ruta.length > 0, meta: a.meta && { x: a.meta.x, y: a.meta.y }, habla: !!a.habla })),
    cerrar() { vivo = false; mide.disconnect(); for (const p of pisos) soltar(p.g); r.dispose(); donde.replaceChildren(); donde.classList.remove('o3d'); },
  };
}
