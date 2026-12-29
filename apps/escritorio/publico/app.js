import { crearOficina, retrato } from '/oficina/oficina.js';
import { conPuestos, equipoCon, oficinaBase } from '/oficina/modelo.js';
import { ANCHO, ALTO, DIBUJOS, VOCES, MUSICAS, estiloDe, loQueDice, preparar, prepararGrabacion, conVoz, sonido, listo, dibujar, exportar, exportarImagenes, dibujarPagina, paginasDe, altoDe } from '/video.js';
import { verNavegador } from '/navegador.js';
import { verEnsenar } from '/ensenar.js';
import { verAyuda } from '/ayuda.js';
import { verConsumo } from '/consumo.js';
const $ = (s) => document.querySelector(s);
/** Crea elementos sin interpretar HTML: los textos de terceros siempre se muestran como texto. */
function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...hijos.flat(9).filter((x) => x != null && x !== false)); return e;
}
const ESTADO = { encontrada: 'Encontrada', analizada: 'Analizada', puntuada: 'Puntuada', con_oferta: 'Con oferta', en_revision: 'Escribiendo y revisando', por_aprobar: 'Por aprobar', lista: 'Lista para enviar', contactada: 'Contactada', seguimiento: 'En seguimiento', reunion: 'Reunión', propuesta: 'Propuesta', ganada: 'Ganada', perdida: 'Perdida', descartada: 'Descartada', excluida: 'No contactar' };
const PIEZA = { en_revision: 'En revisión', devuelta: 'Devuelto', por_aprobar: 'Por aprobar', aprobada: 'Aprobado', enviada: 'Enviado', rechazada: 'Rechazado' };
const CANAL = { correo: 'Correo', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', instagram: 'Instagram' };
const fecha = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + 'T12:00:00').toLocaleDateString('es-CO', o);
const hora = (f) => new Date(f).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
const real = () => S.modo === 'real';
const externo = (u, t = u) => h('a', { href: u, target: '_blank', rel: 'noreferrer' }, t);
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

let S = null, pantalla = 'oficina', oficina = null, vista = null, fichaId = null, fichaFirma = '';
function avisar(texto, mal) { const d = h('div', { class: mal && 'mal' }, texto); $('#avisos').append(d); setTimeout(() => d.remove(), mal ? 7000 : 3500); }
async function pedir(ruta, cuerpo, { callado } = {}) {
  let r, v;
  try { r = await fetch(ruta, cuerpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }); v = await r.json(); } catch { avisar('No hay conexión con la oficina. Vuelve a abrir la app.', true); return null; }
  if (!r.ok) { if (callado && v.confirmable) return v; avisar(v.error, true); return null; }
  return v;
}
/** Campo de contraseña con un ojo para verla u ocultarla. */
function campoClave(titulo, k) {
  k.id = 'clave-correo';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const trazo = (d) => { const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('d', d); svg.append(p); return p; };
  trazo('M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z'); trazo('M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'); const raya = trazo('M4 4l16 16');
  const ver = (si) => { k.type = si ? 'text' : 'password'; raya.style.display = si ? '' : 'none'; for (const a of ['aria-label', 'title']) ojo.setAttribute(a, si ? 'Ocultar contraseña' : 'Ver contraseña'); };
  const ojo = h('button', { type: 'button', class: 'ojo', onclick: () => { ver(k.type === 'password'); k.focus(); } }, svg); ver(false);
  return { nodo: h('div', {}, h('label', { for: k.id }, titulo), h('div', { class: 'clave' }, k, ojo)), ocultar: () => ver(false) };
}
const pedirVoz = async (b) => { const r = await fetch('/api/voz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }), v = await r.json(); if (!r.ok) throw new Error(v.error); return v.audios; };
/** Reproductor del guion: el mismo dibujo, la misma voz y la misma música que tendrá el archivo final. */
let altavoz = null;
function verGuion(leer, semilla) {
  const c = h('canvas', { width: ANCHO, height: ALTO, role: 'img', 'aria-label': 'Vista previa del video' }), x = c.getContext('2d', { alpha: false }), barra = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Avance del video' });
  let g = preparar(leer(), S.ajustes.empresa), t = 1.4, tocado = false, mezcla = null, fuente = null, inicio = 0, version = 0;
  const pintar = () => { dibujar(x, g, t); barra.value = (t / g.total) * 1000; };
  const parar = () => { if (fuente) { fuente.onended = null; fuente.stop(); fuente = null; } boton.textContent = 'Ver video'; };
  const paso = () => { if (!fuente) return; if (!c.isConnected) return parar(); t = Math.min(g.total, altavoz.currentTime - inicio); pintar(); requestAnimationFrame(paso); };
  const tocar = async () => {
    altavoz ??= new AudioContext(); altavoz.resume(); const n = version;
    if (!mezcla) {
      boton.disabled = true; boton.textContent = 'Preparando la voz…';
      try { const nuevo = await conVoz(structuredClone(leer()), S.ajustes.empresa, pedirVoz), m = await sonido(nuevo, semilla); if (n !== version) return parar(); g = nuevo; mezcla = m; } catch (e) { avisar(e.message, true); return parar(); } finally { boton.disabled = false; }
      if (!c.isConnected) return;
    }
    if (!tocado || t > g.total - 0.1) t = 0; tocado = true; fuente = altavoz.createBufferSource(); fuente.buffer = mezcla; fuente.connect(altavoz.destination); fuente.onended = () => { fuente = null; t = g.total; parar(); pintar(); }; inicio = altavoz.currentTime - t; fuente.start(0, t); boton.textContent = 'Pausar'; requestAnimationFrame(paso);
  };
  const boton = h('button', { type: 'button', onclick: () => (fuente ? parar() : tocar()) }, 'Ver video'); barra.addEventListener('input', () => { parar(); tocado = true; t = (barra.value / 1000) * g.total; pintar(); });
  listo().then(pintar);
  return { nodo: h('div', { class: 'guion-vista' }, c, h('div', { class: 'guion-mando' }, boton, barra)), ir: (n) => { if (fuente || !g.escenas[n]) return; t = g.escenas[n].desde + Math.min(2.4, g.escenas[n].dura - 0.1); tocado = false; pintar(); }, refrescar(n) { const v = leer(); if (!v.escenas.length) return; parar(); version++; mezcla = null; g = preparar(v, S.ajustes.empresa); t = Math.min(t, g.total); if (n != null) this.ir(n); else pintar(); } };
}
const FORMATOS = { reel: 'Reel', imagen: 'Imagen', historia: 'Historia', galeria: 'Galería' }, LISTO = { reel: 'Aprobado. El video se está creando.', imagen: 'Aprobada. La imagen se está creando.', historia: 'Aprobada. La historia se está creando.', galeria: 'Aprobada. La galería se está creando.' };
const formatoDe = (p) => JSON.parse(p.video).formato || 'reel', sinPrefijo = (t) => t.replace(/^(Video|Reel|Imagen|Historia|Galería):\s*/, '');
/** Cuándo publicar una pieza, si el plan le puso día. */
const cuando = (p) => { const v = JSON.parse(p.video); return v.para ? `${v.para === S.dia ? 'Para hoy' : `Para el ${fecha(v.para, { weekday: 'long', day: 'numeric', month: 'long' })}`}${v.hora ? `, hacia las ${v.hora}` : ''}${v.fecha?.nombre ? `. ${v.fecha.nombre}` : ''}` : ''; };
/** Vista de una imagen, historia o galería, con el mismo dibujo del archivo final. */
function verPaginas(leer, semilla) {
  const v0 = leer(), c = h('canvas', { width: ANCHO, height: altoDe(v0.formato), role: 'img', 'aria-label': 'Vista previa de la imagen' }), x = c.getContext('2d', { alpha: false }), cuenta = h('span'); let i = 0;
  const pintar = () => { const v = leer(); if (!v.escenas.length) return; const n = paginasDe(v, S.ajustes.empresa).length; i = Math.max(0, Math.min(i, n - 1)); dibujarPagina(x, v, S.ajustes.empresa, i, semilla); cuenta.textContent = `${i + 1} de ${n}`; mando.hidden = n < 2; atras.disabled = !i; sigue.disabled = i === n - 1; };
  const atras = h('button', { type: 'button', onclick: () => { i--; pintar(); } }, 'Anterior'), sigue = h('button', { type: 'button', onclick: () => { i++; pintar(); } }, 'Siguiente'), mando = h('div', { class: 'guion-mando paginas' }, atras, cuenta, sigue); listo().then(pintar);
  return { nodo: h('div', { class: 'guion-vista' }, c, mando), ir: (n) => { i = n; pintar(); }, refrescar: (n) => { if (n != null) i = n; pintar(); } };
}
/** ¿Se puede hablar con esa voz aquí? Mientras se revisa el computador, manda la grabación. */
const hayVoz = (voz) => voz === 'no' || (voz === 'rapida' || (S.voz && !S.voz.clonar) ? !!S.voz?.elegida : S.miVoz);
const faltaVoz = (v) => formatoDe(v) === 'reel' && !hayVoz(JSON.parse(v.video).voz);
/** Graba o carga la voz que imitan los videos. No sale de este computador. */
function tuVoz() {
  const TEXTO = 'Hola, ¿cómo estás? En Bi-voo ayudamos a las empresas a ahorrar tiempo. Creamos páginas web, aplicaciones y automatizaciones para que tu equipo se dedique a lo que de verdad importa.';
  const c = h('section', { class: 'tu-voz' }); let abierto = false, toma = null, grabadora = null, reloj = null, suena = null, visto;
  const callar = () => { suena?.stop(); suena = null; };
  const oir = async (b) => { callar(); altavoz ??= new AudioContext(); await altavoz.resume(); suena = altavoz.createBufferSource(); suena.buffer = await altavoz.decodeAudioData(b.slice(0)); suena.connect(altavoz.destination); suena.start(); };
  const recibir = async (b) => { try { const t = await prepararGrabacion(b); if (t.segundos < 6) throw new Error('Quedó muy corta. Lee el texto completo.'); toma = t; } catch (e) { avisar(e.message, true); } pintarVoz(); };
  const parar = () => { clearTimeout(reloj); if (grabadora?.state === 'recording') grabadora.stop(); };
  const grabar = async () => {
    callar(); let m; try { m = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch { return avisar('No se pudo usar el micrófono. Revisa que esté conectado y permitido en la configuración de Windows.', true); }
    const partes = []; grabadora = new MediaRecorder(m); grabadora.ondataavailable = (e) => partes.push(e.data); grabadora.onstop = async () => { for (const p of m.getTracks()) p.stop(); grabadora = null; if (c.isConnected) recibir(await new Blob(partes).arrayBuffer()); }; grabadora.start(); reloj = setTimeout(parar, 25000); toma = null; pintarVoz();
    const vigilar = () => { if (!grabadora) return; if (!c.isConnected) return parar(); setTimeout(vigilar, 500); }; vigilar();
  };
  const usar = async () => { const r = await fetch('/api/mi-voz', { method: 'POST', headers: { 'Content-Type': 'audio/wav', 'X-Permiso': 'si' }, body: toma.bytes }); if (!r.ok) return avisar((await r.json()).error, true); callar(); toma = null; abierto = false; S.miVoz = true; fallidos.clear(); avisar('Tu voz quedó guardada. Los videos la usarán.'); pintarVoz(); };
  const probar = async (ev, voz = 'latina') => { const b = ev.target; b.disabled = true; b.textContent = voz === 'rapida' ? 'Un momento…' : 'Preparando, tarda cerca de medio minuto…'; try { const [a] = await pedirVoz({ voz, textos: ['¿Alguna vez vendiste algo que ya no tenías en bodega?'] }); await oir(Uint8Array.from(atob(a), (x) => x.charCodeAt(0)).buffer); } catch (e) { avisar(e.message, true); } b.disabled = false; b.textContent = voz === 'rapida' ? 'Oír' : 'Oír cómo queda'; };
  function pintarVoz() {
    const acepto = h('input', { type: 'checkbox' }), archivo = h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange: async () => { if (archivo.files[0]) recibir(await archivo.files[0].arrayBuffer()); } }), grabando = grabadora?.state === 'recording';
    const w = S.voz, rapida = () => [w.voces.length ? h('div', { class: 'elige-voz' }, h('label', {}, 'Voz rápida', h('select', { onchange: (e) => pedir('/api/voz/elegir', { voz: e.target.value }) }, w.voces.map((v) => h('option', { value: v.nombre, selected: v.nombre === w.elegida }, `${v.nombre.replace('Microsoft ', '')} (${{ 'es-MX': 'México', 'es-ES': 'España', 'es-CO': 'Colombia', 'es-AR': 'Argentina', 'es-US': 'latina' }[v.idioma] || v.idioma})`)))), h('button', { type: 'button', onclick: (e) => probar(e, 'rapida') }, 'Oír')) : h('p', { class: 'alerta' }, 'Windows no tiene una voz en español. Agrégala en Configuración, Hora e idioma, Voz, y vuelve a abrir la app.')];
    const ins = w?.instalando, instalar = () => ins?.paso ? h('div', { class: 'instala' }, h('p', { role: 'status' }, `${ins.paso}. ${ins.avance} %`), h('progress', { max: 100, value: ins.avance }), h('p', { class: 'tenue' }, 'Puedes seguir trabajando. Si cierras la app, después continúa donde quedó.'), h('button', { type: 'button', onclick: () => pedir('/api/voz/cancelar', {}) }, 'Detener'))
      : h('div', { class: 'instala' }, h('p', {}, h('b', {}, 'Tu computador puede imitar tu voz.'), ' Instala el programa una vez, graba 15 segundos y los videos hablarán como tú.'), h('p', { class: 'tenue' }, 'Descarga unos 6 GB y ocupa cerca de 10. Es gratis y todo queda en tu computador. Viene de Resemble AI (en Hugging Face y GitHub), PyTorch, Python y Astral.'), ins?.error && h('p', { class: 'mal', role: 'alert' }, ins.error), h('button', { type: 'button', class: 'principal', onclick: () => pedir('/api/voz/instalar', {}) }, ins?.error ? 'Continuar' : 'Instalar mi voz'));
    if (w && !w.clonar) return c.replaceChildren(h('h3', {}, 'Voz de los videos'), w.falta.length ? h('p', {}, `Este computador no puede imitar tu voz: ${w.falta.join(' y ')}.`) : instalar(), h('h4', {}, w.falta.length ? 'Voz de Windows' : 'Mientras tanto'), h('p', {}, 'Los videos usan una voz de Windows: es menos natural, pero funciona en cualquier computador y tarda pocos segundos.'), ...rapida());
    c.replaceChildren(h('h3', {}, 'Tu voz'), ...(S.miVoz && !abierto ? [h('p', {}, 'Lista. Los videos hablan imitando tu grabación.'), h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: probar }, 'Oír cómo queda'), h('button', { type: 'button', onclick: () => { abierto = true; pintarVoz(); } }, 'Grabar otra'), seguro('Borrar grabación', '¿Borrar? Pulsa otra vez', async () => { await pedir('/api/mi-voz/borrar', {}); S.miVoz = false; pintarVoz(); }))] : [
      h('p', {}, S.miVoz ? 'Lee este texto con ánimo, en un lugar silencioso:' : 'Para que los videos hablen, graba una sola vez. Lee este texto con ánimo, en un lugar silencioso:'), h('blockquote', {}, TEXTO),
      h('div', { class: 'acciones' }, grabando ? h('button', { type: 'button', class: 'principal', onclick: parar }, 'Terminar grabación') : h('button', { type: 'button', class: toma ? null : 'principal', onclick: grabar }, toma ? 'Grabar de nuevo' : 'Grabar'), !grabando && h('button', { type: 'button', onclick: () => archivo.click() }, 'Usar un audio del celular'), archivo, S.miVoz && !grabando && h('button', { type: 'button', onclick: () => { abierto = false; toma = null; callar(); pintarVoz(); } }, 'Cancelar')),
      grabando && h('p', { class: 'grabando', role: 'status' }, 'Grabando. Lee el texto y pulsa Terminar grabación.'),
      toma && [h('label', { class: 'permiso' }, acepto, ' Es mi voz, o esa persona me dio permiso para usarla.'), h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: () => oir(toma.bytes) }, `Escuchar (${Math.round(toma.segundos)} s)`), h('button', { type: 'button', class: 'principal', onclick: () => (acepto.checked ? usar() : avisar('Marca la casilla del permiso.', true)) }, 'Usar esta voz'))],
      h('p', { class: 'tenue' }, 'La grabación se queda en este computador.')].flat().filter(Boolean)));
  }
  return { nodo: c, poner() { const f = JSON.stringify([S.miVoz, S.voz]); if (visto !== f) { visto = f; if (!grabadora && !toma) pintarVoz(); } } };
}
/** Crea, uno por uno, los archivos de los videos ya aprobados. Si la app se cierra, sigue al volver a abrir. */
let creando = null; const fallidos = new Set(), rehacer = new Set();
async function crearPendientes() {
  if (creando || !real()) return; const v = S.videos.find((x) => (!x.archivo || (rehacer.has(x.id) && !x.listo)) && !fallidos.has(x.id) && !faltaVoz(x)); if (!v) return;
  creando = { id: v.id, p: 0 }; const mostrar = () => { for (const b of document.querySelectorAll(`[data-creando="${v.id}"]`)) b.value = creando?.p ?? 0; }; if (pantalla === 'contenido') pintar();
  try {
    const guion = JSON.parse(v.video); guion.diseno ??= v.id; const mandar = async (ruta, tipo, body) => { const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': tipo }, body }); if (!r.ok) throw new Error((await r.json()).error); };
    if (formatoDe(v) !== 'reel') { const l = await exportarImagenes(guion, S.ajustes.empresa, v.id); for (const [i, b] of l.entries()) await mandar(`/api/video/${v.id}?pagina=${i}`, 'image/jpeg', b); avisar(`${FORMATOS[guion.formato]} lista en tu carpeta Contenido.`); } else {
    const bytes = await exportar(await conVoz(guion, S.ajustes.empresa, pedirVoz), { semilla: v.id, avance: (p) => { creando.p = p; mostrar(); } });
    await mandar(`/api/video/${v.id}`, 'video/mp4', bytes); avisar('Video listo en tu carpeta Contenido.'); }
  } catch (e) { fallidos.add(v.id); avisar(`No se pudo crear «${sinPrefijo(v.asunto)}». ${e.message}`, true); }
  rehacer.delete(v.id); creando = null; S = await (await fetch('/api/estado')).json(); pintar(); crearPendientes();
}
/** Selector de plantilla con la vista exacta del correo. leer() devuelve { asunto, cuerpo }. */
function vistaCorreo(leer, alElegir) {
  const c = S.correo, sel = h('select', { 'aria-label': 'Plantilla del correo' }, Object.entries(c.plantillas).map(([k, v]) => h('option', { value: k, selected: k === c.plantilla }, v)));
  const marco = h('iframe', { class: 'vista-correo', title: 'Vista previa del correo', sandbox: 'allow-same-origin' }); let turno = 0, reloj;
  const medir = () => { const d = marco.contentDocument; if (d?.body) { marco.style.height = '0'; marco.style.height = d.documentElement.scrollHeight + 4 + 'px'; } };
  marco.addEventListener('load', medir); new ResizeObserver(([x]) => { if (marco.ancho !== x.contentRect.width) { marco.ancho = x.contentRect.width; medir(); } }).observe(marco);
  const pintar = async () => { const n = ++turno, r = await pedir('/api/correo/vista', { ...leer(), plantilla: sel.value }); if (r && n === turno) marco.srcdoc = r.html; };
  sel.addEventListener('change', () => { pintar(); alElegir?.(sel.value); }); pintar();
  return { nodo: h('div', { class: 'ver-correo' }, h('label', {}, 'Plantilla', sel), marco), plantilla: () => sel.value, refrescar: () => { clearTimeout(reloj); reloj = setTimeout(pintar, 400); } };
}
/** Botón que pide un segundo clic para acciones sin vuelta atrás. */
function seguro(texto, pregunta, hacer) {
  let listo = false, reloj; const b = h('button', { type: 'button', class: 'peligro', onclick: () => { if (listo) { clearTimeout(reloj); listo = false; b.textContent = texto; return hacer(); } listo = true; b.textContent = pregunta; reloj = setTimeout(() => { listo = false; b.textContent = texto; }, 4000); } }, texto); return b;
}
/** Repinta un bloque solo si sus datos cambiaron, para no borrar lo que escribes. */
function bloque(nodo, pintar) { let f; return (datos) => { const n = JSON.stringify(datos); if (n !== f) { f = n; const foco = nodo.contains(document.activeElement) && document.activeElement.dataset.k; nodo.replaceChildren(...[pintar(datos)].flat(9).filter(Boolean)); if (foco) nodo.querySelector(`[data-k="${foco}"]`)?.focus(); } }; }
const cabeza = (t, p, ...extra) => h('div', { class: 'cabeza' }, h('div', {}, h('h2', {}, t), p && h('p', {}, p)), extra.length ? h('div', { class: 'acciones' }, extra) : null);
const abrir = (id) => h('button', { type: 'button', class: 'enlace', onclick: () => verFicha(id) }, S.empresas.find((e) => e.id === id)?.nombre || 'Ver empresa');

// ---------- Oficina ----------
/** Si una persona con acceso está activa ahora. No es un agente: no ocupa puesto. */
function senal(u) {
  if (u.invitada) return 'Invitación sin aceptar'; if (u.donde.length) return `Activo ahora, ${u.donde.map((d) => ({ panel: 'en el panel', escritorio: 'en la app del computador', movil: 'en el celular' })[d]).join(' y ')}`; if (!u.visto) return 'Inactivo, sin entrar todavía';
  const m = Math.max(1, Math.round((Date.now() - Date.parse(u.visto)) / 60000)); return `Inactivo, hace ${m < 60 ? cta(m, 'minuto', 'minutos') : m < 1440 ? cta(Math.round(m / 60), 'hora', 'horas') : cta(Math.round(m / 1440), 'día', 'días')}`;
}
const VERBO = { repartir: 'Repartiendo', resumir: 'Resumiendo', buscar: 'Buscando', analizar: 'Analizando', puntuar: 'Puntuando', ofertar: 'Eligiendo oferta', redactar: 'Escribiendo', revisar: 'Revisando', contenido: 'Creando contenido', demo: 'Preparando muestra', preparar: 'Preparando reunión', proponer: 'Haciendo propuesta', encargo: 'Trabajando' };
function verOficina(main) {
  main.className = 'oficina';
  const plano = h('div', { class: 'plano' }), invita = h('div'), espera = h('div'), escena = h('div', { class: 'escena' }, plano, invita, espera);
  const rollo = h('div', { class: 'rollo' }), entrada = h('input', { placeholder: 'Escribe a la Directora', 'aria-label': 'Mensaje para la Directora', maxlength: 1000 });
  const decir = h('form', { class: 'decir', onsubmit: async (e) => { e.preventDefault(); const t = entrada.value.trim(); if (t && await pedir('/api/chat', { texto: t })) entrada.value = ''; } }, entrada, h('button', { class: 'principal' }, 'Enviar'));
  let pes = 'chat', elegido = null;
  const elegir = (id) => { elegido = id; oficina.elegir(id); if (id) pes = 'equipo'; firma = null; poner(); };
  const tabs = h('div', { class: 'pestanas', role: 'tablist' }, [['chat', 'Directora'], ['equipo', 'Equipo'], ['registro', 'Actividad']].map(([k, t]) => h('button', { type: 'button', role: 'tab', 'data-p': k, onclick: () => { pes = k; firma = null; poner(); } }, t)));
  main.append(escena, h('aside', { class: 'lado', 'aria-label': 'Equipo' }, tabs, rollo, decir));
  const of = crearOficina(plano, { alElegir: (id) => elegir(id && id === elegido ? null : id), logo: S.logo }); let armada = '', visto = null;
  oficina = { elegir: of.elegir, inspeccionar: of.inspeccionar, actualizar() {
    of.logo?.(S.logo);
    const f = JSON.stringify([S.oficina, S.agentes]); if (f !== armada) { armada = f; const l = equipoCon(S.agentes); of.poner(conPuestos(S.oficina || oficinaBase(), l.map((a) => a.clave)), l); }
    const max = S.eventos.at(-1)?.id || 0, entregas = visto == null ? [] : S.eventos.filter((e) => e.id > visto && Date.now() - Date.parse(e.fecha) < 8000 && ['entrega', 'devuelta'].includes(e.tipo) && e.agente && e.para).map((e) => ({ de: e.agente, para: e.para, texto: e.tipo === 'devuelta' ? 'Hay que corregir esto' : 'Te paso este trabajo' })); visto = max;
    const en = (...e) => S.empresas.filter((x) => e.includes(x.estado)).length;
    of.actualizar({ encendido: S.encendido, reunion: S.encendido && S.tareas.some((t) => t.tipo === 'repartir'), entregas, agentes: Object.fromEntries(S.encendido ? S.tareas.filter((t) => t.estado === 'en_curso').map((t) => [t.agente, { verbo: VERBO[t.tipo] || 'Trabajando', titulo: t.titulo }]) : []), tablero: [['En estudio', en('encontrada', 'analizada', 'puntuada', 'con_oferta', 'en_revision')], ['Por aprobar', S.piezas.length], ['Contactadas', en('contactada', 'seguimiento')], ['Ganadas', en('ganada')]] });
  } }; window.__oficina = oficina;
  let firma = null;
  const pinInvita = bloque(invita, (v) => v && h('div', { class: 'invita' }, h('b', {}, v === 'nuevo' ? 'La oficina está lista' : 'Hay trabajo guardado'), h('p', {}, v === 'nuevo' ? real() ? `Al encenderla, cada día de trabajo buscará ${cta(S.ajustes.metas.empresasPorDia, 'empresa real', 'empresas reales')} en ${S.ajustes.empresa.pais} y preparará ${cta(S.ajustes.metas.contenidosPorDia + S.ajustes.metas.extrasPorDia, 'publicación', 'publicaciones')} para tus redes. Usa tu plan de Claude y no contacta a nadie.` : 'Enciéndela y el equipo buscará 10 empresas ficticias.' : 'Enciéndela para seguir donde quedó.'), h('button', { type: 'button', class: 'principal', onclick: () => pedir('/api/encender', { si: true }) }, 'Encender oficina')));
  const pinEspera = bloque(espera, (e) => e && h('div', { class: 'espera', role: 'status' }, `${e.motivo} `, e.hasta ? `Sigue solo a las ${hora(e.hasta)}.` : 'Apaga y enciende cuando esté resuelto.'));
  function poner() {
    pinEspera(S.encendido ? S.espera : null);
    oficina.actualizar(S);
    pinInvita(S.encendido ? null : !S.empresas.length ? 'nuevo' : S.tareas.length ? 'sigue' : null);
    for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.p === pes);
    decir.hidden = pes !== 'chat'; decir.style.display = pes === 'chat' ? '' : 'none';
    const datos = pes === 'chat' ? [S.modo, S.chat, S.hablando] : pes === 'equipo' ? [S.sesion?.personas?.map((u) => [u.nombre, senal(u)]), elegido, S.agentes, S.encendido, S.hechas, S.tareas.map((t) => [t.id, t.estado])] : S.eventos.at(-1)?.id, f = pes + JSON.stringify(datos);
    if (f === firma) return; const cambio = firma === null || pes === 'chat'; firma = f;
    if (pes === 'chat') rollo.replaceChildren(...(S.chat.length ? [...S.chat.map((c) => h('div', { class: `burbuja ${c.de}` }, c.texto)), ...(S.hablando ? [h('div', { class: 'burbuja' }, 'Escribiendo…')] : [])] : [h('p', { class: 'tenue' }, real() ? 'Dale órdenes con tus palabras. Por ejemplo: "busca fábricas en Medellín y Cali" o "¿cómo vamos?".' : 'Prueba con "empieza", "resumen", "pausa" o "prepara contenido".')]));
    if (pes === 'equipo') rollo.replaceChildren(...(S.uso ? [h('p', { class: 'tenue' }, `Plan de Claude usado: ${Object.entries(S.uso).map(([k, v]) => `${Math.round(v.uso * 100)} % ${k === 'five_hour' ? 'de estas 5 horas' : 'de la semana'}`).join(' y ')}. Incluye lo que uses tú.`)] : []), ...S.equipo.map((a) => { const mias = S.tareas.filter((t) => t.agente === a.id), t = mias.find((x) => x.estado === 'en_curso'), mira = equipoCon(S.agentes).find((x) => x.clave === a.id), cara = retrato(mira, { px: 160 }); cara.style.background = mira.color + '33'; const n = S.hechas[a.id] || 0;
      return h('button', { type: 'button', class: 'miembro', 'aria-pressed': elegido === a.id, onclick: () => elegir(elegido === a.id ? null : a.id) }, cara, h('span', {}, h('b', {}, a.nombre), h('small', {}, t && S.encendido ? t.titulo : S.encendido ? 'Sin tareas, descansando' : 'Oficina apagada'), elegido === a.id && [h('small', {}, a.oficio + '.'), h('small', {}, `${cta(n, 'tarea hecha', 'tareas hechas')}, ${mias.length} en cola.`), h('small', {}, `Permisos: ${a.herramientas.map((x) => x.replaceAll('_', ' ')).join(', ')}. No puede enviar.`)])); }), S.sesion && h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: () => pedir('/api/sesion/panel', {}) }, 'Editar oficina y equipo en el panel')), S.sesion?.personas?.length && h('section', { class: 'personas' }, h('h3', {}, 'Usuarios con acceso'), h('ul', {}, S.sesion.personas.map((u) => h('li', { class: u.donde.length && 'activa' }, h('i', { 'aria-hidden': 'true' }, u.nombre.trim()[0]?.toUpperCase() || ''), h('span', {}, h('b', {}, `${u.nombre}${u.yo ? ' (tú)' : ''}`), h('small', {}, senal(u))))))));
    if (pes === 'registro') rollo.replaceChildren(h('ul', { class: 'registro' }, S.eventos.filter((e) => e.tipo !== 'entrega').reverse().map((e) => h('li', {}, h('time', {}, `${fecha(e.dia, { day: 'numeric', month: 'short' })}, ${hora(e.fecha)}`), e.texto))));
    if (cambio) rollo.scrollTop = pes === 'chat' ? 1e6 : 0;
  }
  return poner;
}

// ---------- Plan del día ----------
const irAprobar = (clave) => { if (clave === 'publicar') piezaId = S.piezas.find((p) => p.video)?.id ?? piezaId; return 'aprobar'; };
const VA = { prevista: 'Previsto', cola: 'En cola', haciendo: 'Escribiendo y revisando', fallida: 'No se pudo preparar', aprobar: 'Te toca aprobar', creando: 'Creando el archivo', lista: 'Listo para publicar', publicada: 'Publicado' };
function verPlan(main) {
  const metas = h('div'), pasos = h('div'), semana = h('div'), hoy = h('div'), gente = h('div'), proximas = h('div'), m = structuredClone(S.ajustes.metas);
  const num = (k, t, min, max) => h('label', {}, t, h('input', { type: 'number', min, max, required: true, value: m[k], oninput: (e) => { m[k] = Number(e.target.value); } }));
  const inicio = h('select', { onchange: (e) => { m.inicio = Number(e.target.value); } }, Array.from({ length: 9 }, (_, i) => h('option', { value: i + 5, selected: i + 5 === m.inicio }, `${i + 5}:00`)));
  const finde = h('input', { type: 'checkbox', class: 'casilla-si', checked: m.finDeSemana, onchange: (e) => { m.finDeSemana = e.target.checked; } });
  // Si la empresa define el plan en el panel, aquí solo se mira.
  const forma = h('form', { class: 'form hoja', onsubmit: async (e) => { e.preventDefault(); if (await pedir('/api/metas', m)) avisar('Metas guardadas.'); } }), dePanel = h('section', { class: 'hoja' }, h('h3', {}, 'Lo define tu empresa'), h('p', {}, 'Las metas y el horario se cambian en el panel, en Opciones de las apps. Este computador las recibe solo.'), h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: () => pedir('/api/sesion/panel', {}) }, 'Abrir el panel')));
  main.append(cabeza('Plan del día', 'La Directora reparte el trabajo con estas metas. Tú revisas, envías y publicas.'), metas, h('section', {}, h('h3', {}, 'Clientes: nuevos y seguimiento'), gente), h('section', {}, h('h3', {}, 'Contenido para publicar hoy'), h('p', { class: 'tenue' }, 'Las horas son una sugerencia.'), hoy), h('section', {}, h('h3', {}, 'Cronograma de hoy'), pasos), h('section', {}, h('h3', {}, 'Próximos días'), semana), proximas,
    dePanel, forma);
  forma.append(...[ h('h3', {}, 'Cambiar metas'), h('p', { class: 'tenue' }, 'Son objetivos para medir el avance, no una promesa de ventas. Si la búsqueda de hoy ya empezó, el cambio cuenta desde el próximo día de trabajo.'), h('br'),
      h('div', { class: 'campos' }, num('empresasPorDia', 'Clientes nuevos por día (máximo 15)', 0, 15), num('mensajesPorDia', `Mensajes por día (tu límite es ${S.ajustes.limites.contactosPorDia})`, 0, S.ajustes.limites.contactosPorDia), num('contenidosPorDia', 'Reels por día (máximo 6)', 0, 6), num('extrasPorDia', 'Imágenes, historias o galerías por día (máximo 4)', 0, 4), num('reunionesPorSemana', 'Reuniones por semana', 0, 50), num('clientesPorMes', 'Clientes ganados por mes', 0, 50), h('label', {}, 'Hora de inicio', inicio)),
      h('label', { class: 'recordar' }, finde, 'Buscar empresas también sábados y domingos'), h('br'), h('button', { class: 'principal' }, 'Guardar metas')]);
  const pinMetas = bloque(metas, (l) => h('div', { class: 'cifras' }, l.map((x) => h('div', {}, h('strong', {}, x.llevas, h('small', {}, ` de ${x.meta}`)), x.texto, h('progress', { max: Math.max(1, x.meta), value: Math.min(x.llevas, x.meta), 'aria-label': x.texto })))));
  const situacion = (p, plan, on, ahora) => {
    const falta = p.meta && p.llevas < p.meta;
    if (p.listo) return falta ? ['corto', `Terminó con ${p.llevas} de ${p.meta}`] : ['listo', 'Hecho'];
    if (!plan.laborable && !p.siempre) return ['', 'Hoy no toca']; if (p.quien === 'tu' && p.hay) return ['toca', p.llevas ? `Te toca. Llevas ${p.llevas} de ${p.meta}` : `Te toca. Hay ${p.hay}`];
    if (!on) return ['', 'Espera a que enciendas la oficina']; if (p.activo) return ['activo', 'Trabajando']; return ['', p.hora > ahora ? 'Más tarde' : p.quien === 'tu' ? 'Esperando al equipo' : 'En cola'];
  };
  const pinPasos = bloque(pasos, ({ plan, on, ahora }) => h('ol', { class: 'cronograma' }, plan.pasos.map((p) => { const [clase, t] = situacion(p, plan, on, ahora); return h('li', { class: `${clase} ${p.quien === 'tu' ? 'mio' : ''}` }, h('time', {}, p.hora), h('span', {}, h('b', {}, p.texto), h('small', {}, p.quien === 'tu' ? 'Tú' : p.quien)), h('em', {}, t), clase === 'toca' && h('button', { type: 'button', class: 'principal', 'data-k': p.clave, onclick: () => ir(p.clave === 'publicar' && !S.piezas.some((x) => x.tipo === 'contenido') ? 'contenido' : irAprobar(p.clave)) }, 'Ir')); })));
  const pinGente = bloque(gente, ({ l, paso, plan, on, ahora, esperan, dias }) => { const [clase, t] = paso ? situacion(paso, plan, on, ahora) : []; return [h('ol', { class: 'cronograma' },
      paso && h('li', { class: clase }, h('time', {}, paso.hora), h('span', {}, h('b', {}, paso.texto), h('small', {}, paso.listo ? 'Investigador' : `Investigador. ${paso.detalle}`)), h('em', {}, t)),
      l.map((x) => h('li', { class: x.va ? 'toca mio' : 'activo' }, h('time', {}, x.hora || '–'), h('span', {}, h('b', {}, x.nombre), h('small', {}, x.texto)), h('em', {}, x.va ? 'Te toca' : 'Trabajando'), x.va && h('button', { type: 'button', class: 'principal', 'data-k': `g${x.empresa}`, onclick: () => { if (x.va === 'ficha') return verFicha(x.empresa); piezaId = x.pieza; ir('aprobar'); } }, x.va === 'ficha' ? 'Ver ficha' : 'Abrir')))),
    h('p', { class: 'tenue pie' }, esperan ? `${cta(esperan, 'empresa ya tiene tu mensaje y no ha contestado', 'empresas ya tienen tu mensaje y no han contestado')}. A los ${dias} días el equipo escribe un seguimiento, dos como máximo.` : `Los seguimientos empiezan cuando envías el primer mensaje: a los ${dias} días sin respuesta, el equipo escribe otro.`)]; });
  const pinHoy = bloque(hoy, (l) => l.length ? h('ol', { class: 'cronograma' }, l.map((x) => h('li', { class: { aprobar: 'toca mio', lista: 'toca mio', haciendo: 'activo', publicada: 'listo', fallida: 'corto' }[x.estado] || '' }, h('time', {}, x.hora || '–'), h('span', {}, h('b', {}, x.texto.replace(/^./, (k) => k.toUpperCase())), h('small', {}, [x.formato, x.fecha].filter(Boolean).join(', '))), h('em', {}, VA[x.estado]), ['aprobar', 'lista'].includes(x.estado) && h('button', { type: 'button', class: 'principal', 'data-k': `h${x.id}`, onclick: () => { if (x.estado === 'aprobar') piezaId = x.id; ir(x.estado === 'aprobar' ? 'aprobar' : 'contenido'); } }, x.estado === 'aprobar' ? 'Revisar' : 'Abrir')))) : h('p', { class: 'tenue' }, 'No queda contenido por repartir hoy. Lo de mañana está en Próximos días.'));
  const pinSemana = bloque(semana, (l) => h('div', { class: 'dias' }, l.slice(1).map((d) => h('details', {}, h('summary', {}, h('b', {}, fecha(d.dia, { weekday: 'long', day: 'numeric', month: 'short' })), d.fechas.length > 0 && h('mark', {}, d.fechas.join(', ')), h('span', {}, [d.piezas.length && cta(d.piezas.length, 'publicación', 'publicaciones'), d.empresas && cta(d.empresas, 'cliente nuevo', 'clientes nuevos'), d.mensajes && cta(d.mensajes, 'mensaje', 'mensajes'), d.seguimientos && cta(d.seguimientos, 'seguimiento', 'seguimientos'), d.reuniones && cta(d.reuniones, 'reunión', 'reuniones')].filter(Boolean).join(', '))), h('ul', {}, d.busca && h('li', {}, h('time', {}, S.plan.pasos.find((p) => p.clave === 'empresas')?.hora), h('b', {}, 'Clientes'), `Buscar ${cta(d.empresas, 'cliente nuevo', 'clientes nuevos')}: ${d.busca}`), d.citas.map((x) => h('li', {}, h('time', {}, x.hora), h('b', {}, x.tipo === 'reunion' ? 'Reunión' : 'Seguimiento'), h('span', {}, h('button', { type: 'button', class: 'enlace', onclick: () => verFicha(x.empresa) }, x.texto)))), !d.mensajes && h('li', {}, h('time', {}), h('b', {}, 'Mensajes'), 'Domingo o festivo: no se envían. Quedan listos para el siguiente día.'), d.piezas.map((x) => h('li', {}, h('time', {}, x.hora), h('b', {}, x.formato), x.fecha && x.fecha !== x.tema ? `${x.tema.replace(/^./, (k) => k.toUpperCase())} (por ${x.fecha})` : x.fecha ? `Saludo por ${x.fecha}` : x.tema.replace(/^./, (k) => k.toUpperCase()))))))));
  const pinProximas = bloque(proximas, (l) => l.length > 0 && h('section', {}, h('h3', {}, 'Fechas que vienen'), h('ul', { class: 'fechas' }, l.map((x) => h('li', {}, h('b', {}, fecha(x.dia, { day: 'numeric', month: 'long' })), ` ${x.nombre}`, x.festivo && h('small', {}, ' festivo'))))));
  const poner = () => { const d = new Date(), ahora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; forma.hidden = S.metasPanel; dePanel.hidden = !S.metasPanel; pinMetas(S.plan.metas); pinHoy(S.plan.agenda); pinGente({ l: S.plan.clientes, paso: S.plan.pasos.find((p) => p.clave === 'empresas') || null, plan: { laborable: S.plan.laborable }, on: S.encendido, ahora, esperan: S.plan.esperanRespuesta, dias: S.ajustes.limites.diasEntreSeguimientos }); pinProximas(S.plan.proximas); pinPasos({ plan: { pasos: S.plan.pasos, laborable: S.plan.laborable }, on: S.encendido, ahora: S.plan.pasos.filter((p) => p.hora <= ahora).at(-1)?.hora || '00:00' }); pinSemana(S.plan.semana); };
  return poner;
}

// ---------- Embudo ----------
const COLUMNAS = [['Buscar y analizar', 'encontrada', 'analizada', 'puntuada'], ['Elegir oferta', 'con_oferta'], ['Redactar y revisar', 'en_revision'], ['Por aprobar y enviar', 'por_aprobar', 'lista'], ['Contactada', 'contactada'], ['Seguimiento', 'seguimiento'], ['Reunión', 'reunion'], ['Propuesta', 'propuesta'], ['Ganada', 'ganada'], ['Perdida o fuera', 'perdida', 'descartada', 'excluida']];
function verEmbudo(main) {
  const t = h('div', { class: 'tablero' }), mas = h('div'); main.append(cabeza('Embudo', 'Toca una empresa para ver sus fuentes, su puntuación y sus mensajes.', mas), t);
  const pinMas = bloque(mas, (v) => v && seguro('Buscar 10 empresas más', '¿Seguro? Usa tu plan. Pulsa otra vez', () => pedir('/api/ampliar', {})));
  const pintar = bloque(t, (es) => COLUMNAS.map(([titulo, ...ests]) => { const l = es.filter((e) => ests.includes(e.estado)); return h('div', { class: 'columna' }, h('h3', {}, titulo, h('span', {}, l.length)), l.map((e) => h('button', { type: 'button', class: 'tarjeta', 'data-k': e.id, onclick: () => verFicha(e.id) }, h('b', {}, e.nombre), e.puntuacion != null && h('span', { class: 'punt' }, `${e.puntuacion}/100 `), h('small', {}, ests.length > 1 ? ESTADO[e.estado] : `${e.sector}, ${CANAL[e.canal]}`), real() && e.web && h('small', { class: 'sitio' }, e.web.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))))); }));
  return () => { pintar(S.empresas); pinMas(real() && S.empresas.length > 0 && !S.tareas.some((x) => x.tipo === 'buscar' || x.tipo === 'repartir')); };
}

// ---------- Ficha ----------
async function verFicha(id) { fichaId = id; fichaFirma = ''; await pintarFicha(); if (!$('#ficha').open) $('#ficha').showModal(); $('#ficha').scrollTop = 0; }
async function pintarFicha() {
  const e = await pedir(`/api/empresa/${fichaId}`); if (!e || e.id !== fichaId) return;
  const f = JSON.stringify(e); if (f === fichaFirma) return; fichaFirma = f;
  const d = $('#ficha'), borrador = d.querySelector('#nota')?.value || '', arriba = d.scrollTop, fin = ['ganada', 'perdida', 'descartada', 'excluida'].includes(e.estado);
  const nota = h('textarea', { id: 'nota', rows: 2, 'aria-label': 'Nota nueva', placeholder: 'Escribe una nota', value: borrador });
  const guarda = d.querySelector('#seguir'), seguir = guarda && guarda.dataset.e === e.id + e.estado ? guarda : h('div', { id: 'seguir', 'data-e': e.id + e.estado }, panelSeguir(e));
  d.replaceChildren(
    h('div', { class: 'cabeza' }, h('div', {}, h('h2', {}, e.nombre), h('p', {}, `${ESTADO[e.estado]}${e.motivo ? `. ${e.motivo}` : ''}`)), h('button', { type: 'button', onclick: () => d.close() }, 'Cerrar')),
    seguir,
    h('section', {}, h('h3', {}, 'Datos y fuentes'), h('table', {}, h('tbody', {}, e.datos.map((x) => h('tr', {}, h('th', {}, x.campo), h('td', {}, x.valor, x.fuente && h('div', { class: 'fuente' }, 'Fuente: ', real() && /^https?:/.test(x.fuente) ? externo(x.fuente) : `${x.fuente} (ficticia)`))))))),
    h('section', {}, h('h3', {}, 'Problemas comprobables'), e.problemas.length ? e.problemas.map((p) => h('div', { class: 'mensaje' }, h('b', {}, p.texto), h('div', {}, `Prueba: ${p.prueba}`), h('div', { class: 'fuente' }, real() && /^https?:/.test(p.fuente) ? externo(p.fuente) : p.fuente))) : h('p', { class: 'tenue' }, 'El Analista aún no la revisa.')),
    h('section', {}, h('h3', {}, e.puntuacion == null ? 'Puntuación' : `Puntuación: ${e.puntuacion} de 100`), e.razones.length ? e.razones.map((r) => { const i = h('i'); i.style.width = `${(r.puntos / r.max) * 100}%`; return h('div', { class: 'razon' }, h('b', {}, r.factor), h('span', {}, `${r.puntos} de ${r.max}`), h('div', { class: 'barra' }, i), h('small', {}, r.porque)); }) : h('p', { class: 'tenue' }, 'Sin puntuar todavía.')),
    e.oferta ? h('section', {}, h('h3', {}, 'Qué ofrecer'), h('p', {}, h('b', {}, e.oferta.servicio)), h('p', {}, `Beneficio: ${e.oferta.beneficio}.`)) : '',
    e.preparacion ? h('section', {}, h('h3', {}, 'Preparación de la reunión'), h('p', {}, e.preparacion.objetivo + '.'), h('ul', {}, e.preparacion.preguntas.map((x) => h('li', {}, x))), e.preparacion.objeciones.map(([a, b]) => h('p', {}, h('b', {}, a + ' '), b))) : '',
    h('section', {}, h('h3', {}, 'Mensajes y textos'), e.piezas.length ? e.piezas.map((p) => h('div', { class: 'mensaje' }, h('b', {}, `${nombrePieza(p)}: ${PIEZA[p.estado]}`), p.asunto && h('div', {}, p.asunto), h('div', {}, p.cuerpo), p.notas && h('div', { class: 'fuente' }, `Corrección pedida: ${p.notas}`))) : h('p', { class: 'tenue' }, 'Aún no hay textos.')),
    h('section', {}, h('h3', {}, 'Notas'), e.notas.map((n) => h('div', { class: 'mensaje' }, n.texto)), nota, h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: async () => { if (await pedir('/api/empresa/nota', { id: e.id, texto: nota.value })) { nota.value = ''; pintarFicha(); } } }, 'Guardar nota'))),
    h('section', {}, h('h3', {}, 'Historial'), h('ul', { class: 'registro' }, e.eventos.map((x) => h('li', {}, h('time', {}, fecha(x.dia)), x.texto)))),
    h('div', { class: 'acciones' }, !fin && [h('button', { type: 'button', onclick: () => pedir('/api/empresa/cerrar', { id: e.id, estado: 'ganada' }) }, 'Marcar como ganada'), seguro('Marcar como perdida', '¿Seguro? Pulsa otra vez', () => pedir('/api/empresa/cerrar', { id: e.id, estado: 'perdida' }))], e.estado !== 'excluida' && seguro('No contactar más', 'Es permanente. Pulsa otra vez', () => pedir('/api/empresa/excluir', { id: e.id }))),
  );
  d.scrollTop = arriba;
}
/** Qué pasó fuera de la app: respuesta de la empresa o resultado de la reunión. */
function panelSeguir(e) {
  if (!real()) return [];
  if (['contactada', 'seguimiento'].includes(e.estado)) {
    const texto = h('textarea', { rows: 2, placeholder: 'Pega aquí lo que respondieron (opcional)', 'aria-label': 'Respuesta de la empresa' }), dia = h('input', { type: 'date', min: S.dia, 'aria-label': 'Fecha de la reunión' }), hr = h('input', { type: 'time', value: '10:00', 'aria-label': 'Hora de la reunión' });
    const mandar = (que) => pedir('/api/empresa/respuesta', { id: e.id, que, texto: texto.value, dia: dia.value, hora: hr.value });
    return h('section', { class: 'hoja' }, h('h3', {}, '¿Respondieron?'), texto, h('div', { class: 'campos' }, h('label', {}, 'Fecha', dia), h('label', {}, 'Hora', hr)), h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: () => mandar('reunion') }, 'Aceptan reunión'), seguro('No les interesa', '¿Seguro? Pulsa otra vez', () => mandar('no')), seguro('Pidieron la baja', 'Es permanente. Pulsa otra vez', () => mandar('baja'))));
  }
  if (e.estado === 'reunion' && !e.piezas.some((p) => p.tipo === 'propuesta' && p.estado !== 'rechazada')) {
    const notas = h('textarea', { rows: 4, placeholder: 'Qué necesitan, quién decide, fechas, presupuesto', 'aria-label': 'Notas de la reunión' });
    return h('section', { class: 'hoja' }, h('h3', {}, 'Cuando termine la reunión'), h('p', {}, 'Cuenta qué hablaron y Ventas escribirá la propuesta.'), notas, h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: () => pedir('/api/empresa/reunion-hecha', { id: e.id, notas: notas.value }) }, 'Pedir propuesta')));
  }
  return [];
}
/** Abre tu correo o la red con el texto. Tú decides si lo mandas. */
function enlaceEnvio(p) {
  if (p.canal === 'correo') return `mailto:${encodeURIComponent(p.contacto)}?subject=${encodeURIComponent(p.asunto || '')}&body=${encodeURIComponent(p.cuerpo.replace(/\n/g, '\r\n'))}`;
  if (p.canal === 'whatsapp') return `https://wa.me/${p.contacto.replace(/\D/g, '')}?text=${encodeURIComponent(p.cuerpo)}`;
  return p.contacto.startsWith('https://') ? p.contacto : `https://${p.contacto}`;
}
const nombrePieza = (p) => ({ mensaje: p.numero ? `Seguimiento ${p.numero}` : 'Primer mensaje', propuesta: 'Propuesta', demo: 'Muestra', contenido: p.video ? (typeof p.video === 'string' ? FORMATOS[formatoDe(p)] : FORMATOS[p.formato]) : 'Contenido' })[p.tipo];

// ---------- Por aprobar ----------
const borradores = new Map(); let piezaId = null, tandaViva = false;
function verAprobar(main) {
  const lista = h('div'), hoja = h('div'), cuerpo = h('div', { class: 'aprobar' }, lista, hoja), sub = h('p');
  const tanda = h('div'); main.append(h('div', { class: 'cabeza' }, h('div', {}, h('h2', {}, 'Por aprobar'), sub), tanda), cuerpo);
  const pinTanda = bloque(tanda, (n) => n > 1 && seguro(`Aprobar los ${n} mensajes revisados`, '¿Ya los leíste? Pulsa otra vez', async () => {
    if (tandaViva) return; tandaViva = true; let hechos = 0;
    for (const p of S.piezas.filter((x) => x.tipo === 'mensaje' && !x.fallos.length && !x.notas && !borradores.has(x.id))) { if (!(await pedir('/api/pieza/aprobar', { id: p.id }))) break; hechos++; }
    tandaViva = false; avisar(`${cta(hechos, 'mensaje aprobado', 'mensajes aprobados')}.`);
  }));
  const pinLista = bloque(lista, ({ ps, ls, sel }) => [ls.length > 0 && [h('h3', { class: 'grupo' }, 'Listos para que los envíes'), ls.map((p) => h('button', { type: 'button', class: 'tarjeta elegir', 'data-k': p.id, 'aria-pressed': p.id === sel, onclick: () => { piezaId = p.id; poner(); } }, h('b', {}, p.empresa), h('small', {}, `${nombrePieza(p)}, ${CANAL[p.canal]}`)))], ls.length > 0 && ps.length > 0 && h('h3', { class: 'grupo' }, 'Esperan tu aprobación'), ps.map((p) => h('button', { type: 'button', class: 'tarjeta elegir', 'data-k': p.id, 'aria-pressed': p.id === sel, onclick: () => { piezaId = p.id; poner(); } }, h('b', {}, p.empresa || sinPrefijo(p.asunto)), h('small', {}, `${nombrePieza(p)}${p.canal ? ', ' + CANAL[p.canal] : ''}`)))]);
  const pinHoja = bloque(hoja, (p) => {
    if (!p) return h('div', { class: 'vacio' }, h('h3', {}, 'No hay nada por aprobar'), h('p', {}, S.empresas.length ? 'Cuando Control de calidad termine una revisión, el texto aparecerá aquí.' : 'Enciende la oficina para que el equipo empiece.'));
    const porCorreo = real() && p.canal === 'correo' && S.correo?.conectado;
    let vista = null;
    const enviarCorreo = async (id) => { const r = await pedir('/api/pieza/enviar', { id, plantilla: vista?.plantilla() }); if (r) { piezaId = null; avisar('Correo enviado.'); } return r; };
    const ocupado = async (ev, hacer) => { const b = ev.currentTarget; b.disabled = true; try { await hacer(); } finally { b.disabled = false; } };
    if (p.estado === 'enviando') return h('div', { class: 'hoja' }, h('h3', {}, `${nombrePieza(p)} para ${p.empresa}`), p.notas !== 'dudoso' ? h('p', {}, 'Enviando…') : [h('div', { class: 'alerta' }, 'La conexión se cortó y no se sabe si este correo salió. Mira tu carpeta de enviados o pregunta antes de repetirlo.'), h('div', { class: 'mensaje' }, p.cuerpo), h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: () => pedir('/api/pieza/enviada', { id: p.id }) }, 'Sí salió'), h('button', { type: 'button', onclick: () => pedir('/api/pieza/desaprobar', { id: p.id }) }, 'No salió, volver a editar'))]);
    if (p.estado === 'aprobada' && porCorreo) vista = vistaCorreo(() => ({ asunto: p.asunto || `Propuesta para ${p.empresa}`, cuerpo: p.cuerpo }));
    if (p.estado === 'aprobada') return h('div', { class: 'hoja' }, h('div', {}, h('h3', {}, `${nombrePieza(p)} para ${p.empresa}`), h('p', { class: 'tenue' }, `${CANAL[p.canal]}: ${p.contacto}. `, h('button', { type: 'button', class: 'enlace', onclick: () => verFicha(p.empresa_id) }, 'Ver ficha y fuentes'))), p.asunto && h('b', {}, p.asunto), vista ? vista.nodo : h('div', { class: 'mensaje' }, p.cuerpo),
      porCorreo && h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: (ev) => ocupado(ev, () => enviarCorreo(p.id)) }, `Enviar desde ${S.correo.usuario}`)),
      h('p', {}, porCorreo ? 'O envíalo tú por otro medio y márcalo aquí.' : 'Ábrelo, envíalo desde tu cuenta y vuelve para marcarlo. Así se programan los seguimientos.'),
      h('div', { class: 'acciones' }, h('a', { class: 'boton', href: enlaceEnvio(p), target: '_blank', rel: 'noreferrer' }, `Abrir ${CANAL[p.canal]}`), h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(p.cuerpo); avisar('Texto copiado.'); } catch { avisar('No se pudo copiar. Selecciona el texto y usa Ctrl+C.', true); } } }, 'Copiar texto'), h('button', { type: 'button', class: porCorreo ? null : 'principal', onclick: async () => { if (await pedir('/api/pieza/enviada', { id: p.id })) avisar('Anotado como enviado.'); } }, 'Ya lo envié'), h('button', { type: 'button', onclick: () => pedir('/api/pieza/desaprobar', { id: p.id }) }, 'Volver a editar')));
    const b = borradores.get(p.id) || {}, sale = p.tipo === 'mensaje' || p.tipo === 'propuesta';
    const anotar = () => { borradores.set(p.id, { ...borradores.get(p.id), asunto: asunto?.value, cuerpo: texto.value }); vista?.refrescar(); };
    const asunto = p.asunto != null && h('input', { value: b.asunto ?? p.asunto, oninput: anotar, maxlength: 200 }), texto = h('textarea', { rows: Math.min(18, Math.max(6, p.cuerpo.split('\n').length + 5)), value: b.cuerpo ?? p.cuerpo, oninput: anotar });
    if (sale && porCorreo) vista = vistaCorreo(() => ({ asunto: asunto ? asunto.value : `Propuesta para ${p.empresa}`, cuerpo: texto.value }));
    const guion = p.video && (b.video || JSON.parse(p.video)); let peli = null, escenas = null; if (guion) guion.voz ??= 'latina';
    if (guion) {
      peli = (guion.formato && guion.formato !== 'reel' ? verPaginas : verGuion)(() => ({ diseno: guion.diseno ?? p.id, formato: guion.formato, musica: guion.musica, voz: guion.voz, escenas: guion.escenas.filter((e) => e.titular.trim()) }), p.id);
      const cambio = (i) => { borradores.set(p.id, { ...borradores.get(p.id), asunto: asunto?.value, cuerpo: texto.value, video: guion }); peli.refrescar(i); };
      const reel = (guion.formato || 'reel') === 'reel';
      escenas = h('div', { class: 'escenas' }, h('button', { type: 'button', onclick: async () => { const r = await pedir('/api/contenido/diseno', { id: p.id, video: guion }); if (r?.video) { borradores.set(p.id, { ...borradores.get(p.id), asunto: asunto?.value, cuerpo: texto.value, video: r.video }); poner(); } } }, 'Otro diseño y otras figuras'), reel && h('label', {}, 'Voz', h('select', { onchange: (ev) => { guion.voz = ev.target.value; cambio(); } }, Object.entries(VOCES).map(([k, n]) => h('option', { value: k, selected: k === guion.voz }, n)))), reel && h('label', {}, 'Música', h('select', { onchange: (ev) => { guion.musica = ev.target.value; cambio(); } }, Object.entries(MUSICAS).map(([k, n]) => h('option', { value: k, selected: k === estiloDe(guion) }, n)))), guion.escenas.map((e, i) => h('fieldset', {}, h('legend', {}, guion.escenas.length > 1 || reel ? `${reel ? 'Escena' : 'Imagen'} ${i + 1}` : 'Imagen'), h('input', { value: e.titular, maxlength: 80, 'aria-label': 'Texto grande', oninput: (ev) => { e.titular = ev.target.value; cambio(i); }, onfocus: () => peli.ir(i) }), h('input', { value: e.apoyo, maxlength: 130, 'aria-label': 'Texto pequeño', oninput: (ev) => { e.apoyo = ev.target.value; cambio(i); }, onfocus: () => peli.ir(i) }), h('select', { 'aria-label': 'Dibujo', onchange: (ev) => { e.dibujo = ev.target.value; cambio(i); } }, Object.entries(DIBUJOS).map(([k, n]) => h('option', { value: k, selected: k === e.dibujo }, n))), reel && h('label', { class: 'dice' }, 'Lo que dice la voz', h('textarea', { rows: 2, maxlength: 240, value: loQueDice(e), oninput: (ev) => { e.dice = ev.target.value; cambio(i); } })))));
    }
    const datos = () => ({ id: p.id, video: guion || undefined, asunto: asunto ? asunto.value : undefined, cuerpo: texto.value }), hecho = (t) => { borradores.delete(p.id); piezaId = null; avisar(t); };
    const alerta = h('div'), nota = h('textarea', { rows: 2, placeholder: 'Ejemplo: más corto y sin mencionar el teléfono' });
    const aprobar = async (confirmo, enviar) => { const r = await pedir('/api/pieza/aprobar', { ...datos(), confirmo }, { callado: true }); if (r?.confirmable) alerta.replaceChildren(h('div', { class: 'alerta' }, h('p', {}, r.error), h('button', { type: 'button', onclick: () => aprobar(true, enviar) }, 'Lo comprobé, aprobar igual'))); else if (r && enviar) { borradores.delete(p.id); await enviarCorreo(p.id); } else if (r) { hecho(guion && guion.formato && guion.formato !== 'reel' ? LISTO[guion.formato] : guion ? hayVoz(guion.voz) ? 'Aprobado. El video se está creando.' : 'Aprobado. Graba tu voz para crear el video.' : !sale ? 'Aprobado.' : real() ? 'Aprobado. Está en Listos para que los envíes.' : 'Aprobado. Envío simulado: no salió nada.'); if (guion) ir('contenido'); } };
    const cambios = h('div', { hidden: true }, h('label', {}, 'Qué quieres cambiar', nota), !real() && h('p', { class: 'tenue' }, 'En la demo la nueva versión es simulada: suele ser más corta.'), h('button', { type: 'button', onclick: async () => { if (await pedir('/api/pieza/cambios', { id: p.id, nota: nota.value })) hecho('Devuelto al equipo con tu nota.'); } }, 'Enviar al equipo'));
    return h('div', { class: 'hoja' }, h('div', {}, h('h3', {}, p.empresa ? `${nombrePieza(p)} para ${p.empresa}` : nombrePieza(p)), guion && cuando(p) && h('p', { class: 'tenue' }, `${cuando(p)}.`), p.empresa_id && h('p', { class: 'tenue' }, sale ? `${CANAL[p.canal]}: ${p.contacto}. ` : '', h('button', { type: 'button', class: 'enlace', onclick: () => verFicha(p.empresa_id) }, 'Ver ficha y fuentes'))),
      asunto && h('label', {}, p.canal === 'correo' && p.tipo === 'mensaje' ? 'Asunto' : 'Título', asunto), p.notas && h('div', { class: 'alerta' }, `Control de calidad avisa: ${p.notas}`), guion && h('div', { class: 'guion' }, peli.nodo, escenas), h('label', {}, guion ? 'Texto para acompañar la publicación' : 'Texto', texto), alerta,
      sale && porCorreo && h('p', { class: 'tenue' }, `Se enviará desde ${S.correo.usuario} tal como lo ves aquí.`), vista?.nodo,
      h('div', { class: 'acciones' }, sale && porCorreo && h('button', { type: 'button', class: 'principal', onclick: (ev) => ocupado(ev, () => aprobar(false, true)) }, 'Aprobar y enviar'), h('button', { type: 'button', class: sale && porCorreo ? null : 'principal', onclick: () => aprobar(false) }, sale && !real() ? 'Aprobar y enviar (simulado)' : sale && porCorreo ? 'Solo aprobar' : guion ? `Aprobar y crear ${FORMATOS[guion.formato || 'reel'].toLowerCase()}` : 'Aprobar'), h('button', { type: 'button', onclick: async () => { const r = await pedir('/api/pieza/guardar', datos()); if (r) { borradores.delete(p.id); avisar(r.fallos.length ? 'Guardado, pero revisa: ' + r.fallos.map((f) => f.texto).join(' ') : 'Cambios guardados.', r.fallos.length > 0); } } }, 'Guardar edición'), h('button', { type: 'button', onclick: () => { cambios.hidden = !cambios.hidden; if (!cambios.hidden) nota.focus(); } }, 'Pedir cambios'), seguro('Rechazar', '¿Rechazar? Pulsa otra vez', async () => { if (await pedir('/api/pieza/rechazar', { id: p.id })) hecho('Rechazado.'); })), cambios);
  });
  function poner() {
    const todas = [...S.listas, ...S.piezas]; if (!todas.some((p) => p.id === piezaId)) piezaId = (S.piezas[0] || S.listas[0])?.id ?? null;
    pinTanda(S.piezas.filter((x) => x.tipo === 'mensaje' && !x.fallos.length && !x.notas).length);
    sub.textContent = `Nada sale sin tu clic. Hoy llevas ${S.enviadosHoy} de ${S.ajustes.limites.contactosPorDia} contactos.`;
    const corta = ({ id, empresa, asunto, tipo, numero, canal, video }) => ({ id, empresa, asunto, tipo, numero, canal, video: !!video, ...(video ? { formato: formatoDe({ video }) } : {}) });
    pinLista({ ps: S.piezas.map(corta), ls: S.listas.map(corta), sel: piezaId }); const actual = todas.find((p) => p.id === piezaId); pinHoja(actual ? { ...actual, _c: S.correo?.conectado, _d: borradores.get(actual.id)?.video?.diseno } : null);
  }
  return poner;
}

// ---------- Contenido ----------
function verContenido(main) {
  const c = h('div'), voz = tuVoz(), que = h('select', { 'aria-label': 'Qué crear' }, Object.entries(FORMATOS).map(([k, n]) => h('option', { value: k }, n))), tema = h('input', { maxlength: 200, placeholder: 'Tema, si quieres uno en particular', 'aria-label': 'Tema' });
  main.append(cabeza('Contenido', 'Reels, imágenes, historias y galerías para tus redes. El plan los prepara cada día y los publicas tú.', h('button', { type: 'button', onclick: () => ir('plan') }, 'Ver plan'), h('button', { type: 'button', onclick: () => pedir('/api/contenido/abrir', {}) }, 'Abrir carpeta')),
    h('form', { class: 'pedir-pieza', onsubmit: async (e) => { e.preventDefault(); if (await pedir('/api/contenido/crear', { formato: que.value, tema: tema.value })) { tema.value = ''; avisar('El equipo ya la prepara. Llegará a Por aprobar.'); } } }, h('b', {}, 'Pedir algo más'), que, tema, h('button', { class: 'principal' }, 'Crear')), voz.nodo, c);
  const pin = bloque(c, ({ vs, n, haciendo, cual, malos, sinVoz }) => {
    const tarjeta = (v) => {
      const f = formatoDe(v), reel = f === 'reel', foto = (k, x = '') => `/api/video/${v.id}?pagina=${k}${x}`;
      return h('article', { class: `video ${f}` },
        v.listo ? reel ? h('video', { src: `/api/video/${v.id}#t=0.5`, controls: true, preload: 'metadata', playsinline: true }) : h('div', { class: 'pasar', tabindex: v.paginas > 1 && '0', role: 'group', 'aria-label': `${FORMATOS[f]} de ${cta(v.paginas, 'imagen', 'imágenes')}` }, Array.from({ length: v.paginas }, (_, k) => h('img', { src: foto(k), alt: `Imagen ${k + 1} de ${v.paginas}`, loading: 'lazy' })))
          : h('div', { class: 'video-espera' }, sinVoz.includes(v.id) && !v.archivo ? [h('p', {}, 'Falta grabar tu voz, aquí arriba.')] : malos.includes(v.id) || (v.archivo && cual !== v.id) ? [h('p', {}, v.archivo ? 'El archivo ya no está en la carpeta.' : 'No se pudo crear.')] : [h('p', {}, cual === v.id ? 'Creándose. Deja la app abierta.' : 'En espera'), h('progress', { max: 1, 'data-creando': v.id })]),
        h('h3', {}, sinPrefijo(v.asunto)), h('p', { class: 'tenue' }, `${FORMATOS[f]}${v.paginas > 1 ? ` de ${v.paginas} imágenes` : ''}. ${v.estado === 'enviada' ? 'Publicado.' : v.listo ? `Listo para publicar. ${cuando(v)}` : 'Todavía no está listo.'}`),
        h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(v.cuerpo); avisar('Texto copiado. Pégalo en la publicación.'); } catch { avisar('No se pudo copiar. El texto también está en la carpeta.', true); } } }, 'Copiar texto'),
          v.listo && (v.paginas > 1 ? h('button', { type: 'button', class: 'principal', onclick: async (ev) => { const b = ev.target; b.disabled = true; for (let k = 0; k < v.paginas; k++) { h('a', { href: foto(k, '&descargar=1'), download: v.nombres[k] }).click(); await new Promise((r) => setTimeout(r, 500)); } b.disabled = false; avisar(`${v.paginas} imágenes en tu carpeta Descargas.`); } }, `Descargar las ${v.paginas}`) : h('a', { class: 'boton', href: `/api/video/${v.id}?descargar=1`, download: v.nombres[0] }, 'Descargar')),
          reel && v.listo && v.estado !== 'enviada' && cual == null && (() => { const m = h('select', { 'aria-label': 'Música' }, Object.entries(MUSICAS).map(([k, x]) => h('option', { value: k, selected: k === estiloDe(JSON.parse(v.video)) }, `Música: ${x.toLowerCase()}`))); const otro = h('select', { 'aria-label': 'Diseño' }, h('option', { value: 'si' }, 'Diseño nuevo'), h('option', { value: '' }, 'Mismo diseño')); return h('div', { class: 'rehacer' }, m, otro, seguro('Crear de nuevo', 'Reemplaza este video. Pulsa otra vez', async () => { if (await pedir('/api/contenido/rehacer', { id: v.id, musica: m.value, otro: !!otro.value })) avisar('Se está creando de nuevo.'); })); })(),
          v.listo && v.estado !== 'enviada' && h('button', { type: 'button', onclick: () => pedir('/api/contenido/publicado', { id: v.id }) }, 'Ya lo publiqué'), !v.listo && cual !== v.id && (v.archivo || malos.includes(v.id)) && h('button', { type: 'button', onclick: () => { fallidos.delete(v.id); rehacer.add(v.id); crearPendientes(); } }, 'Crear de nuevo')));
    };
    const faltan = vs.filter((v) => v.estado !== 'enviada'), fuera = vs.filter((v) => v.estado === 'enviada');
    return [haciendo > 0 && h('p', { class: 'aviso-video' }, `El equipo está preparando ${cta(haciendo, 'pieza', 'piezas')}.`),
      n > 0 && h('p', { class: 'aviso-video' }, `${cta(n, 'pieza espera', 'piezas esperan')} tu aprobación. `, h('button', { type: 'button', class: 'enlace', onclick: () => { piezaId = S.piezas.find((p) => p.video)?.id ?? null; ir('aprobar'); } }, 'Revisar ahora')),
      faltan.length > 0 && [h('h3', {}, 'Por publicar'), h('div', { class: 'videos' }, faltan.map(tarjeta))], fuera.length > 0 && [h('h3', {}, 'Publicado'), h('div', { class: 'videos' }, fuera.map(tarjeta))],
      !vs.length && !n && !haciendo && h('div', { class: 'vacio' }, h('h3', {}, 'Aún no hay contenido'), h('p', {}, 'Enciende la oficina y el equipo preparará lo que toca hoy en el plan.')),
      h('p', { class: 'tenue' }, `Carpeta: ${S.carpetaContenido}`)];
  });
  return () => { voz.poner(); pin({ sinVoz: S.videos.filter(faltaVoz).map((v) => v.id), vs: S.videos, n: S.piezas.filter((p) => p.video).length, haciendo: S.tareas.filter((t) => t.tipo === 'contenido').length, cual: creando?.id ?? null, malos: [...fallidos] }); };
}

// ---------- Calendario ----------
function verCalendario(main) {
  let mes = null; const c = h('div'); main.append(c);
  const pintar = bloque(c, ({ citas, dia, m, fechas }) => {
    const [a, n] = m.split('-').map(Number), hueco = (new Date(a, n - 1, 1).getDay() + 6) % 7, dias = new Date(a, n, 0).getDate(), ir = (k) => () => { const d = new Date(a, n - 1 + k, 1); mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; poner(); };
    return [cabeza('Calendario', 'Festivos y fechas especiales, seguimientos, reuniones y contenido aprobado.', h('button', { type: 'button', 'data-k': 'a', onclick: ir(-1) }, 'Anterior'), h('b', {}, fecha(`${m}-01`, { month: 'long', year: 'numeric' })), h('button', { type: 'button', 'data-k': 's', onclick: ir(1) }, 'Siguiente')),
      h('div', { class: 'mes' }, ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((x) => h('b', {}, x)), Array.from({ length: hueco }, () => h('span')), Array.from({ length: dias }, (_, i) => { const f = `${m}-${String(i + 1).padStart(2, '0')}`; const esp = fechas.filter((x) => x.dia === f); return h('div', { class: `casilla ${f === dia ? 'hoy' : ''} ${esp.some((x) => x.festivo) ? 'festivo' : ''}` }, h('b', {}, i + 1), f === dia && h('small', {}, ' hoy'), esp.map((x) => h('small', { class: 'especial' }, x.nombre)), citas.filter((x) => x.dia === f).map((x) => h(x.empresa_id ? 'button' : 'div', { class: `cita ${x.tipo} ${x.estado}`, type: x.empresa_id && 'button', onclick: x.empresa_id && (() => verFicha(x.empresa_id)) }, x.hora ? `${x.hora} ` : '', x.titulo))); }))];
  });
  const poner = () => pintar({ citas: S.citas, fechas: S.fechas, dia: S.dia, m: mes || S.dia.slice(0, 7) }); return poner;
}

// ---------- Resultados ----------
function verResultados(main) {
  const c = h('div'); main.append(cabeza('Resultados', real() ? 'Se cuenta lo que marcas como enviado y las respuestas que anotas.' : 'Cifras de la demo, con respuestas simuladas.'), c);
  const pintar = bloque(c, (r) => [h('div', { class: 'cifras' }, [['Contactadas', r.contactadas], ['Respuestas', r.respuestas], ['Reuniones', r.reuniones], ['Propuestas', r.propuestas], ['Ventas', r.ventas]].map(([t, n]) => h('div', {}, h('strong', {}, n), t))),
    h('section', {}, h('h3', {}, 'Qué mensaje funciona mejor'), r.variantes.length ? [h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Estilo'), ['Empresas', 'Respuestas', 'Reuniones', 'Reuniones por empresa'].map((x) => h('th', { class: 'n' }, x)))), h('tbody', {}, r.variantes.map((v) => h('tr', {}, h('td', {}, v.variante), h('td', { class: 'n' }, v.enviados), h('td', { class: 'n' }, v.respuestas), h('td', { class: 'n' }, v.reuniones), h('td', { class: 'n' }, `${Math.round((v.reuniones / v.enviados) * 100)} %`))))), h('p', { class: 'tenue' }, 'Con tan pocas empresas todavía no se puede declarar un ganador.')] : h('p', { class: 'tenue' }, 'Aprueba algún mensaje para empezar a comparar.'))]);
  return () => pintar(S.resultados);
}

// ---------- Ajustes ----------
function verAjustes(main) {
  const a = structuredClone(S.ajustes), campo = (o, k, t, ancho, tipo = 'input', extra = {}) => h('label', { class: ancho && 'ancho' }, t, h(tipo, { value: o[k], oninput: (e) => { o[k] = e.target.value; }, ...extra })), num = (k, t, min, max) => h('label', {}, t, h('input', { type: 'number', min, max, required: true, value: a.limites[k], oninput: (e) => { a.limites[k] = Number(e.target.value); } }));
  const servicios = h('div'), pinServ = () => servicios.replaceChildren(...a.servicios.map((s, i) => h('div', { class: 'servicio' }, h('input', { 'aria-label': 'Servicio', value: s.nombre, oninput: (e) => { s.nombre = e.target.value; } }), h('input', { 'aria-label': `Precio desde de ${s.nombre}`, value: s.precio, oninput: (e) => { s.precio = e.target.value; } }), h('button', { type: 'button', onclick: () => { a.servicios.splice(i, 1); pinServ(); } }, 'Quitar'))), h('button', { type: 'button', onclick: () => { a.servicios.push({ nombre: '', precio: 'sin confirmar' }); pinServ(); servicios.querySelector('.servicio:last-of-type input').focus(); } }, 'Añadir servicio'));
  pinServ();
  const tono = h('select', { onchange: (e) => { a.tono = e.target.value; } }, h('option', { value: 'cercano' }, 'Cercano'), h('option', { value: 'formal' }, 'Formal')); tono.value = a.tono;
  const ia = h('section', { class: 'hoja entera' }), excl = h('div'), correo = h('div'), copia = h('p', { class: 'tenue' }, `Se guardan en ${S.carpeta || 'memoria'}. Hay una copia automática al día.`);
  main.append(cabeza('Ajustes', 'Los datos iniciales vienen de bi-voo.com. Completa lo que diga "sin confirmar".'), h('form', { class: 'ajustes', onsubmit: async (e) => { e.preventDefault(); if (await pedir('/api/ajustes', a)) avisar('Ajustes guardados.'); } },
    h('section', { class: 'hoja' }, h('h3', {}, 'Tu empresa'), h('div', { class: 'campos' }, campo(a.empresa, 'nombre', 'Nombre', false, 'input', { required: true }), campo(a.empresa, 'firma', 'Quién firma los mensajes', false, 'input', { placeholder: 'Tu nombre y cargo' }), campo(a.empresa, 'web', 'Web'), campo(a.empresa, 'whatsapp', 'WhatsApp'), campo(a.empresa, 'correo', 'Correo'), campo(a.empresa, 'ciudad', 'Ciudad'), campo(a.empresa, 'pais', 'País'), campo(a.empresa, 'meta', 'Meta'), campo(a.empresa, 'clientesIdeales', 'Clientes ideales', true), campo(a.empresa, 'casos', 'Casos reales o portafolio', true, 'textarea', { rows: 2 }))),
    h('section', { class: 'hoja' }, h('h3', {}, 'Servicios y precio desde'), servicios),
    h('section', { class: 'hoja entera' }, h('h3', {}, 'Tono y límites'), h('div', { class: 'campos' }, h('label', {}, 'Tono', tono), num('contactosPorDia', 'Contactos por día (máximo 30)', 1, 30), num('diasEntreSeguimientos', 'Días entre seguimientos', 2, 30), num('puntuacionMinima', 'Puntuación mínima', 0, 100))), h('div', { class: 'acciones entera' }, h('button', { class: 'principal' }, 'Guardar ajustes'))), h('div', { class: 'ajustes' },
  real() && S.correo && h('section', { class: 'hoja entera', id: 'correo' }, h('h3', {}, 'Correo de la empresa'), correo),
  ia, h('section', { class: 'hoja' }, h('h3', {}, 'Lista de exclusión permanente'), excl),
  h('section', { class: 'hoja' }, h('h3', {}, 'Tus datos'), copia, h('div', { class: 'acciones' }, h('button', { type: 'button', onclick: async () => { const r = await pedir('/api/copia', {}); if (r) avisar(`Copia guardada en ${r.ruta}`); } }, 'Hacer copia ahora'), h('button', { type: 'button', onclick: () => { const l = h('a', { href: '/api/csv', download: '' }); document.body.append(l); l.click(); l.remove(); } }, 'Exportar a CSV'), !real() && seguro('Reiniciar demo', '¿Borrar la demo? Pulsa otra vez', async () => { if (await pedir('/api/reiniciar', {})) { borradores.clear(); avisar('Demo reiniciada. Se guardó una copia antes.'); } })))));
  const pinIa = bloque(ia, ({ modo, hay }) => { ia.hidden = modo === 'cuenta'; if (modo === 'cuenta') return [];
    if (modo === 'panel') return [h('h3', {}, 'Clave de IA'), h('p', {}, hay ? 'Usa la clave que tu empresa puso en el panel.' : 'Tu empresa todavía no ha puesto la clave en el panel. Se escribe en Equipos y Claude.')];
    if (hay) return [h('h3', {}, 'Clave de IA'), h('p', {}, h('b', {}, 'Conectada'), '. Está cifrada en este computador y solo sirve para tus agentes.'), h('div', { class: 'acciones' }, seguro('Quitar clave', '¿Quitarla? Pulsa otra vez', () => pedir('/api/ia/quitar', {})))];
    const k = h('input', { type: 'password', required: true, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', maxlength: 400, placeholder: 'sk-ant-…' }), campoK = campoClave('Clave de la API de Claude', k);
    return [h('h3', {}, 'Clave de IA'), h('p', { class: 'tenue' }, 'Tu empresa eligió que cada computador use su propia clave. Se crea en platform.claude.com y se paga por uso.'), h('form', { class: 'hoja-junta', onsubmit: async (e) => { e.preventDefault(); const b = e.target.querySelector('button.principal'); b.disabled = true; b.textContent = 'Comprobando…'; campoK.ocultar(); const ok = await pedir('/api/ia/clave', { clave: k.value }); k.value = ''; b.disabled = false; b.textContent = 'Conectar clave'; if (ok) avisar('Clave conectada.'); } }, h('div', { class: 'campos' }, campoK.nodo), h('div', { class: 'acciones' }, h('button', { class: 'principal' }, 'Conectar clave')))]; });
  const pinExcl = bloque(excl, (l) => l.length ? h('table', {}, h('tbody', {}, l.map((x) => h('tr', {}, h('th', {}, x.nombre), h('td', {}, x.motivo), h('td', {}, fecha(x.fecha, { day: 'numeric', month: 'short' })))))) : h('p', { class: 'tenue' }, 'Nadie ha pedido la baja.'));
  const pinCorreo = bloque(correo, (c) => {
    if (!c) return [];
    const para = h('input', { type: 'email', value: c.prueba, placeholder: 'tu correo personal' }), vista = vistaCorreo(() => c.muestra, (plantilla) => pedir('/api/correo/plantilla', { plantilla }));
    if (c.conectado) return [h('p', {}, h('b', {}, `Conectado: ${c.usuario}`), c.recordada ? '. La contraseña está cifrada en este computador.' : '. La contraseña se olvida al cerrar la app.'), c.error && h('div', { class: 'alerta' }, c.error), h('p', { class: 'tenue' }, 'Cada 3 minutos se buscan respuestas de las empresas a las que ya escribiste. Tu buzón no se modifica.'), h('br'),
      h('h3', {}, 'Diseño de tus correos'), h('p', { class: 'tenue' }, 'La que elijas aquí será la habitual. En cada correo puedes escoger otra.'), h('br'), vista.nodo, h('br'), h('div', { class: 'campos' }, h('label', {}, 'Enviar una prueba a', para)), h('br'), h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'principal', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; if (await pedir('/api/correo/prueba', { para: para.value, plantilla: vista.plantilla() })) avisar('Prueba enviada. Revisa tu bandeja y también spam.'); b.disabled = false; } }, 'Enviar prueba'), seguro('Desconectar', '¿Desconectar? Pulsa otra vez', () => pedir('/api/correo/desconectar', {})))];
    const u = h('input', { type: 'email', value: c.usuario, required: true }), k = h('input', { type: 'password', required: true, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', maxlength: 500 }), s = h('input', { value: c.smtp, required: true }), i = h('input', { value: c.imap, required: true }), r = h('input', { type: 'checkbox', class: 'casilla-si' }), clave = campoClave('Contraseña del correo', k);
    return h('form', { onsubmit: async (e) => { e.preventDefault(); const b = e.target.querySelector('button.principal'); b.disabled = true; b.textContent = 'Conectando…'; clave.ocultar(); const ok = await pedir('/api/correo/conectar', { usuario: u.value, clave: k.value, smtp: s.value, imap: i.value, recordar: r.checked }); k.value = ''; b.disabled = false; b.textContent = 'Conectar correo'; if (ok) avisar('Correo conectado.'); } }, c.error && h('div', { class: 'alerta' }, c.error),
      h('div', { class: 'campos' }, h('label', {}, 'Usuario', u), clave.nodo, h('label', {}, 'Servidor de envío (puerto 465)', s), h('label', {}, 'Servidor de entrada (puerto 993)', i)), c.puedeRecordar && h('label', { class: 'recordar' }, r, 'Recordar en este computador, cifrada por Windows'), h('p', { class: 'tenue' }, 'La contraseña solo se usa para hablar con tu servidor. Los agentes no la ven.'), h('br'), h('button', { class: 'principal' }, 'Conectar correo'));
  });
  return () => { pinIa(S.claude); pinExcl(S.exclusion); pinCorreo(S.correo && real() ? (({ firma, plantilla, ...c }) => c)(S.correo) : null); };
}

// ---------- Marco ----------
const PANTALLAS = { oficina: ['Oficina', verOficina], plan: ['Plan del día', verPlan], embudo: ['Embudo', verEmbudo], aprobar: ['Por aprobar', verAprobar], contenido: ['Contenido', verContenido], calendario: ['Calendario', verCalendario], resultados: ['Resultados', verResultados], consumo: ['Consumo', (m) => verConsumo(m, { h, estado: () => S, fecha, hora })], navegador: ['Navegador', (m) => verNavegador(m, { h, pedir, avisar, bloque, estado: () => S })], ensenar: ['Enseñar', (m) => verEnsenar(m, { h, pedir, avisar, bloque, estado: () => S, ir })], ajustes: ['Ajustes', verAjustes], ayuda: ['Documentación', (m) => verAyuda(m, { h, estado: () => S, ir })] };
/** Qué opción del panel enciende cada pantalla. Las que no están aquí se ven siempre. */
const DEPENDE = { plan: ['plan'], embudo: ['clientes'], contenido: ['contenido'], calendario: ['calendario'], resultados: ['resultados'], consumo: ['consumo'], navegador: ['navegador', 'whatsapp', 'carpetas'], ensenar: ['ensenar'] };
const seVe = (p) => { const k = DEPENDE[p], o = S.sesion?.plan; if ((p === 'navegador' || p === 'ensenar') && !S.navegador) return false; return !k || !o?.opciones || (k.some((x) => (o.opciones[x] || 'si') === 'si') && !o.ocultas?.includes(k[0])); };
const fijos = {}; // cada pantalla se crea una vez; así la oficina no se reinicia al cambiar
function ir(p) {
  if (!seVe(p)) { avisar(`${PANTALLAS[p][0]} está oculta o apagada en tu empresa.`); p = pantalla !== p && seVe(pantalla) ? pantalla : 'oficina'; }
  if (pantalla === 'navegador' && p !== 'navegador') pedir('/api/navegador/marco', { ver: false }); document.body.classList.toggle('navegando', p === 'navegador');
  if (p !== 'oficina') delete fijos[p];
  pantalla = p; const main = $('#pantalla');
  main.replaceChildren(); main.className = '';
  if (!fijos[p]) { const poner = PANTALLAS[p][1](main); fijos[p] = { poner, nodos: [...main.childNodes], clase: main.className }; }
  else { main.append(...fijos[p].nodos); main.className = fijos[p].clase; }
  vista = fijos[p].poner; main.scrollTop = 0; pintar();
}
const botones = Object.fromEntries(Object.entries(PANTALLAS).map(([k, [t]]) => [k, h('button', { type: 'button', onclick: () => ir(k) }, t)])); $('#menu').append(...Object.values(botones));
ir.puede = (p) => !!PANTALLAS[p] && seVe(p);
function pintar() {
  if (!seVe(pantalla)) return ir('oficina');
  for (const [k, b] of Object.entries(botones)) { if (k === pantalla) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); b.querySelector('b')?.remove(); b.hidden = !seVe(k); const n = S.piezas.length + S.listas.length; if (k === 'aprobar' && n) b.append(h('b', {}, n)); if (k === 'navegador') { if (S.navegador?.pide) b.append(h('b', {}, 1)); } }
  { const p = S.navegador?.pide, c = $('#pide'); c.hidden = !p || pantalla === 'navegador'; if (p) { c.firstChild.textContent = p.texto; } }
  { const n = S.sesion?.chats || 0, c = $('#chats'); c.hidden = !n; c.firstChild.textContent = `${cta(n, 'persona espera', 'personas esperan')} tu respuesta en el chat.`; }
  $('#aviso-modo').textContent = real() ? 'Nada se envía sin ti' : 'Empresas ficticias, nada se envía'; $('#pasar-dia').hidden = real();
  const cl = $('#claude'), k = S.encendido && (S.claude.conexion || (S.espera?.conexion ? 'falla' : null)); cl.hidden = !real() || !k; cl.className = k || ''; cl.textContent = { conectando: 'Conectando con tu Claude…', lista: 'Claude conectado', falla: 'Sin conexión con Claude' }[k] || '';
  const s = S.sesion; $('#sesion').hidden = !s; if (s) {
    const falla = s.sinRed ? 'Sin conexión con el panel' : s.aviso, x = $('#enlace-panel'), rol = { dueno: 'Dirige la empresa', equipo: 'Equipo', ver: 'Solo ver' }[s.rol] || s.rol; x.hidden = !falla; x.textContent = falla || ''; $('#mi-perfil i').textContent = (s.usuario || '?').trim()[0].toUpperCase(); $('#mi-perfil span').textContent = s.usuario; $('#perfil h2').textContent = s.usuario;
    const filas = [['Correo', s.correo], ['Permiso', rol], ['Empresa', s.empresa], ['ID de la empresa', s.codigo], ['Plan', s.plan?.nombre], ['Este computador', s.equipo]].filter(([, v]) => v), f = JSON.stringify(filas); if ($('#perfil dl').dataset.f !== f) { $('#perfil dl').dataset.f = f; $('#perfil dl').replaceChildren(...filas.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))); }
    $('#perfil .tenue').textContent = `Tus datos se cambian en el panel de la empresa.${s.copiar === false ? ' No se copian datos de clientes al panel.' : ''}`; }
  { const i = $('header h1 img'), t = $('header h1 span'), suyo = S.logo !== '/logo.png'; i.hidden = !S.logo; if (S.logo && i.getAttribute('src') !== S.logo) { i.src = S.logo; i.removeAttribute('width'); i.removeAttribute('height'); } i.alt = suyo ? S.sesion?.empresa || '' : 'Bi-voo'; const propio = !!S.logo && !suyo; t.className = propio ? 'producto' : ''; if (!propio) t.textContent = S.logo ? '' : S.sesion?.empresa || ''; else if (!t.querySelector('small')) t.replaceChildren('Manager', h('small', {}, 'Desktop')); }
  $('#dia').textContent = fecha(S.dia); $('#pasar-dia').disabled = !S.empresas.length || S.tareas.length > 0; $('#pasar-dia').title = S.tareas.length ? 'Espera a que el equipo termine' : 'Llegan respuestas simuladas y vencen los seguimientos';
  $('#encender').setAttribute('aria-checked', S.encendido); $('#encender span').textContent = S.encendido ? 'Encendida' : 'Apagada';
  oficina?.actualizar(S); vista(); if ($('#ficha').open) pintarFicha();
}
$('#pide').append(h('span'), h('button', { type: 'button', class: 'principal', onclick: () => ir('navegador') }, 'Ver y decidir'));
$('#chats').append(h('span'), h('button', { type: 'button', class: 'principal', onclick: () => pedir('/api/sesion/panel', { chats: true }) }, 'Responder en el panel'));
$('#encender').setAttribute('aria-label', 'Oficina');
$('#encender').onclick = () => pedir('/api/encender', { si: !S.encendido });
const verPerfil = (si) => { const p = $('#perfil'); if (p.hidden === !si) return; p.hidden = !si; $('#mi-perfil').setAttribute('aria-expanded', String(si)); dispatchEvent(new CustomEvent('tapar', { detail: si })); };
$('#mi-perfil').onclick = () => verPerfil($('#perfil').hidden); addEventListener('pointerdown', (e) => { if (!$('#sesion').contains(e.target)) verPerfil(false); }); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#perfil').hidden) { verPerfil(false); $('#mi-perfil').focus(); } });
$('#abrir-panel').onclick = () => { verPerfil(false); pedir('/api/sesion/panel', {}); };
{ const b = $('#salir'); let t; b.onclick = () => { if (!t) { b.textContent = '¿Cerrar? Pulsa otra vez'; t = setTimeout(() => { t = null; b.textContent = 'Cerrar sesión'; }, 4000); } else pedir('/api/sesion/salir', {}); }; }
$('#pasar-dia').onclick = () => pedir('/api/dia', {});
$('#ficha').addEventListener('click', (e) => { if (e.target === $('#ficha')) $('#ficha').close(); });
let corte = null; const vivo = new EventSource('/api/vivo');
vivo.onmessage = (e) => { corte?.remove(); corte = null; const antes = S?.modo; S = JSON.parse(e.data); if (!antes) ir('oficina'); else pintar(); crearPendientes(); };
vivo.onerror = () => { if (!corte) document.body.append(corte = h('div', { class: 'corte' }, 'Se cortó la conexión con la oficina. Reintentando. Tu trabajo está guardado.')); };
