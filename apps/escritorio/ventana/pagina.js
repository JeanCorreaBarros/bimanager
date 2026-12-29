'use strict';
// Se carga en cada página del navegador de los agentes, aislado de ella. Describe lo que hay a la vista y hace un paso.
// Los campos secretos nunca se leen: ni al trabajar ni al grabar.
const { ipcRenderer } = require('electron');
let refs = [], grabando = false;
const limpio = (s, n = 110) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const sola = (s) => limpio(s, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const visible = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
/** El texto de una etiqueta sin lo que lleva dentro el propio campo (las opciones de una lista, por ejemplo). */
const rotulo = (l) => { const c = l.cloneNode(true); for (const x of c.querySelectorAll('select,textarea,input,button,script,style')) x.remove(); return c.textContent; };
const nombre = (e) => limpio(e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(/\s+/).map((i) => i && document.getElementById(i)?.innerText).filter(Boolean).join(' ') || [...(e.labels || [])].map(rotulo).join(' ') || (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) ? '' : e.innerText) || e.placeholder || e.getAttribute('data-placeholder') || e.title || e.querySelector?.('img[alt]')?.alt || (['submit', 'button', 'reset'].includes(e.type) ? e.value : '') || e.name);
const secreto = (e) => e.type === 'password' || /password|one-time-code|^cc-/.test(e.autocomplete || '') || /contrasen|password|passwd|\bclave\b|\bpin\b|cvv|cvc|codigo de (verificacion|seguridad)|\botp\b|tarjeta|card.?number|cuenta bancaria|\btoken\b|api.?key/.test(sola(`${e.name || ''} ${e.id || ''} ${nombre(e)}`).replace(/[_-]/g, ' '));
const tipo = (e) => {
  const t = e.tagName, r = e.getAttribute('role'); if (t === 'LABEL') return e.control?.type === 'file' ? 'archivo' : null; if (t === 'INPUT' && e.type === 'file') return 'archivo'; if (t === 'SELECT') return 'lista'; if (t === 'TEXTAREA' || e.isContentEditable || r === 'textbox') return 'campo';
  if (t === 'INPUT') return ['checkbox', 'radio'].includes(e.type) ? 'casilla' : ['submit', 'button', 'reset', 'image', 'file', 'hidden'].includes(e.type) ? (['file', 'hidden'].includes(e.type) ? null : 'boton') : 'campo';
  if (r === 'checkbox' || r === 'radio' || r === 'switch') return 'casilla'; if (t === 'A' && /^https?:/.test(e.href || '') && !r) return 'enlace'; return 'boton';
};
const valor = (e, k) => (k === 'casilla' ? (e.checked ?? e.getAttribute('aria-checked') === 'true' ? 'marcada' : 'sin marcar') : secreto(e) ? '' : limpio(k === 'lista' ? e.selectedOptions[0]?.text : e.value ?? e.innerText, 200));
const QUE = 'label,a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[role=radio],[role=switch],[role=textbox],[contenteditable=true]';
function leer(o) {
  refs = []; const elementos = [], anotar = (e) => { let i = viejos.get(e); if (!i) viejos.set(e, i = ++ultimo); refs[i] = new WeakRef(e); return i; };
  for (const e of document.querySelectorAll(QUE)) {
    if (elementos.length >= 160) break; const k = tipo(e); if (!k || e.disabled || !visible(e)) continue; const i = anotar(e);
    elementos.push({ ref: i, tipo: k, nombre: nombre(e), ...(['campo', 'lista', 'casilla'].includes(k) ? { valor: valor(e, k) } : {}), ...(k === 'lista' ? { opciones: [...e.options].slice(0, 40).map((o) => limpio(o.text, 80)) } : {}), ...(k === 'campo' && secreto(e) ? { secreto: true } : {}), enFormulario: !!e.closest('form'), abre: ['tab'].includes(e.getAttribute('role')) || e.hasAttribute('aria-expanded') || e.hasAttribute('aria-haspopup') || e.tagName === 'SUMMARY' });
  }
  if (o?.imagenes) { let n = 0; for (const e of document.images) { const c = e.getBoundingClientRect(); if (n >= 40) break; if (c.width < 40 || c.height < 40 || !visible(e) || !(e.currentSrc || e.src)) continue; n++; elementos.push({ ref: anotar(e), tipo: 'imagen', nombre: limpio(e.alt || e.title || e.closest('figure')?.innerText || 'Imagen sin nombre'), medida: `${e.naturalWidth}x${e.naturalHeight}` }); } }
  return { url: location.href, titulo: limpio(document.title, 160), texto: String(document.body?.innerText || '').replace(/\n{3,}/g, '\n\n').slice(0, 7000), elementos, pideClave: [...document.querySelectorAll('input[type=password]')].some(visible) };
}
const viejos = new WeakMap(); let ultimo = 0;
function poner(e, v) {
  e.focus(); if (e.isContentEditable) { document.getSelection().selectAllChildren(e); document.execCommand('insertText', false, v); return; }
  const base = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : e.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement; Object.getOwnPropertyDescriptor(base.prototype, 'value').set.call(e, v); for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true }));
}
/** Lo que pasa antes de un clic de verdad: hay páginas cuyos botones solo atienden esto. */
function tocar(e) { const c = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, button: 0, clientX: c.left + c.width / 2, clientY: c.top + c.height / 2 }; for (const [T, n] of [[PointerEvent, 'pointerdown'], [MouseEvent, 'mousedown'], [PointerEvent, 'pointerup'], [MouseEvent, 'mouseup']]) e.dispatchEvent(new T(n, { ...o, buttons: n.endsWith('down') ? 1 : 0 })); }
/** Marca un elemento un instante para que la app lo pulse. */
function marcar({ ref, marca }) { const e = refs[ref]?.deref(); if (!e?.isConnected) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); e.setAttribute(marca, ''); tocar(e); return 'hecho'; }
async function imagen(ref) { const e = refs[ref]?.deref(); if (!e?.isConnected || e.tagName !== 'IMG') return null; let src = e.currentSrc || e.src; if (src.startsWith('blob:')) src = await new Promise(async (ok) => { try { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(await (await fetch(src)).blob()); } catch { ok(null); } }); return { src, nombre: limpio(e.alt, 60) }; }
function hacer({ accion, ref, texto }) {
  if (accion === 'bajar') { scrollBy(0, innerHeight * 0.8); return 'hecho'; } const e = refs[ref]?.deref(); if (!e?.isConnected) return 'Ese elemento ya no está.';
  e.scrollIntoView({ block: 'center' }); if (accion === 'pulsar') { tocar(e); e.click(); return 'hecho'; } if (secreto(e)) return 'No permitido: ese dato lo escribe la persona.';
  if (e.tagName === 'SELECT') { const o = [...e.options].find((x) => sola(x.text) === sola(texto)); if (!o) return 'Esa opción no existe.'; poner(e, o.value); } else poner(e, texto); return 'hecho';
}
ipcRenderer.on('navegador', async (_e, { id, que, d }) => { let r; try { r = que === 'leer' ? leer(d) : que === 'marcar' ? marcar(d) : que === 'imagen' ? await imagen(d) : que === 'hacer' ? hacer(d) : null; if (que === 'grabar') { grabando = d; r = 'hecho'; } } catch { r = que === 'hacer' ? 'No se pudo.' : null; } ipcRenderer.send('navegador:responde', { id, r }); });
const paso = (e, k, texto) => ipcRenderer.send('navegador:paso', { tipo: k, nombre: nombre(e), texto, secreto: secreto(e), url: location.href });
// Hay buscadores que cambian de página al pulsar Enter sin avisar que el campo cambió: lo escrito se anota antes de que se pierda.
let escrito = null; const soltar = () => { const e = escrito; escrito = null; if (grabando && e && valor(e, 'campo')) paso(e, 'escribir', secreto(e) ? '' : valor(e, 'campo')); };
addEventListener('input', (ev) => { const e = ev.composedPath()[0]; if (grabando && ev.isTrusted && e?.tagName && tipo(e) === 'campo' && !e.isContentEditable) escrito = e; }, true);
addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.isTrusted && !ev.isComposing) soltar(); }, true); addEventListener('pagehide', soltar);
addEventListener('click', (ev) => { if (!grabando || !ev.isTrusted) return; const e = ev.composedPath().find((x) => x.matches?.(QUE)); const k = e && tipo(e); if (['boton', 'enlace', 'casilla', 'archivo'].includes(k)) paso(e, 'pulsar', ''); }, true);
addEventListener('change', (ev) => { if (!grabando || !ev.isTrusted) return; const e = ev.target, k = e.tagName && tipo(e); if (e === escrito) escrito = null; if (k === 'campo' || k === 'lista') paso(e, k === 'lista' ? 'elegir' : 'escribir', secreto(e) ? '' : valor(e, k)); }, true);
addEventListener('focusout', (ev) => { const e = ev.target; if (grabando && ev.isTrusted && e.isContentEditable && limpio(e.innerText)) paso(e, 'escribir', limpio(e.innerText, 200)); }, true);
