'use strict';
// Mueve el navegador de los agentes. Vive dentro de la ventana de la app, con sesión propia: no ve tu Chrome ni tus claves guardadas.
const { clipboard, Menu, WebContentsView, ipcMain, nativeImage, session } = require('electron'), path = require('node:path');
module.exports = function crear(ventana) {
  let vista = null, limite = null, grabando = false, n = 0; const espera = new Map(), yo = {};
  const mio = (e) => vista && e.sender === vista.webContents && e.senderFrame === vista.webContents.mainFrame;
  ipcMain.on('navegador:responde', (e, m) => { if (mio(e) && espera.has(m?.id)) espera.get(m.id)(m.r); }); ipcMain.on('navegador:paso', (e, m) => { if (mio(e) && grabando) yo.alPaso?.(m); });
  const web = (u) => /^https?:\/\//i.test(u), puede = (u) => web(u) && (!limite || limite(u));
  /** Con destino, lo que se descarga va a la carpeta de los agentes. Mientras trabaja uno sin carpeta, no se descarga nada. */
  function bajar(e, x) {
    if (!yo.destino) { if (limite) e.preventDefault(); return; } let r; try { if (x.getTotalBytes() > 50 * 1024 * 1024) throw new Error('Ese archivo pasa de 50 MB.'); r = yo.destino(x.getFilename()); } catch (err) { e.preventDefault(); yo.alBajar?.(null, err.message); return; }
    x.setSavePath(r); x.once('done', (_e, como) => yo.alBajar?.(como === 'completed' ? r : null, como === 'completed' ? '' : 'La descarga no terminó.'));
  }
  /* Elegir archivos: la ventana de Windows no se abre; se elige dentro de la carpeta de los agentes. */
  let alElegir = null; const cdp = (m, p) => vista.webContents.debugger.sendCommand(m, p);
  async function vigilar(si) {
    const g = abrirVista().webContents.debugger; if (si) { if (!g.isAttached()) { g.attach('1.3'); g.removeAllListeners('message'); g.on('message', (_e, m, p) => { if (m === 'Page.fileChooserOpened') alElegir?.(p.backendNodeId); }); } await cdp('Page.enable'); await cdp('Page.setInterceptFileChooserDialog', { enabled: true }); } else if (g.isAttached()) { alElegir = null; try { await cdp('Page.setInterceptFileChooserDialog', { enabled: false }); } catch { /* la página ya cambió */ } g.detach(); }
  }
  async function traer(src) {
    if (/^data:/i.test(src)) { const m = /^data:(image\/[\w.+-]+)?[^,]*?(;base64)?,(.*)$/is.exec(src); if (!m) throw new Error('Esa imagen no se puede guardar.'); return { tipo: m[1] || '', datos: m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3])) }; }
    if (!/^https:/i.test(src)) throw new Error('Esa imagen no se puede guardar.'); const r = await vista.webContents.session.fetch(src, { signal: AbortSignal.timeout(30000), headers: { Accept: 'image/png,image/jpeg,image/svg+xml,image/webp,image/*;q=0.8' } }); if (!r.ok) throw new Error('La página no entregó esa imagen.'); if (Number(r.headers.get('content-length')) > 50 * 1024 * 1024) throw new Error('Esa imagen es demasiado grande.'); return { tipo: (r.headers.get('content-type') || '').split(';')[0], datos: Buffer.from(await r.arrayBuffer()) };
  }
  const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/svg+xml': '.svg' };
  function abrirVista() {
    if (vista) return vista; const s = session.fromPartition('persist:navegador'); s.setUserAgent(s.getUserAgent().replace(/\s(?!Mozilla|AppleWebKit|Chrome|Safari)[\w-]+\/\S+/g, ''));
    s.setPermissionRequestHandler((_w, _p, r) => r(false)); s.setPermissionCheckHandler(() => false); s.on('will-download', bajar);
    // Mientras trabaja un agente, la página principal no puede salir de su enlace, ni siquiera por una redirección.
    s.webRequest.onBeforeRequest((d, r) => r({ cancel: d.resourceType === 'mainFrame' && !puede(d.url) }));
    vista = new WebContentsView({ webPreferences: { session: s, preload: path.join(__dirname, 'pagina.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); vista.setVisible(false); vista.setBorderRadius(16); vista.setBounds({ x: 0, y: 0, width: 1100, height: 760 }); ventana().contentView.addChildView(vista);
    const w = vista.webContents; w.setWindowOpenHandler(({ url }) => { if (puede(url)) w.loadURL(url).catch(() => {}); return { action: 'deny' }; }); for (const x of ['will-navigate', 'will-redirect']) w.on(x, (e, u) => { if (!puede(u)) e.preventDefault(); });
    for (const x of ['did-navigate', 'did-navigate-in-page']) w.on(x, () => yo.alCambiar?.()); w.on('dom-ready', () => { if (grabando) pedir('grabar', true).catch(() => {}); }); w.on('context-menu', (_e, p) => { const l = []; if (p.mediaType === 'image' && p.srcURL && yo.alImagen) l.push({ label: 'Guardar imagen en la carpeta de los agentes', click: () => yo.alImagen({ src: p.srcURL, nombre: p.altText || p.titleText }) }); if (p.isEditable) l.push({ role: 'cut', label: 'Cortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Pegar' }); else if (p.selectionText) l.push({ role: 'copy', label: 'Copiar' }); if (l.length) Menu.buildFromTemplate(l).popup({ window: ventana() }); }); return vista;
  }
  const pedir = (que, d) => new Promise((ok, mal) => { const id = ++n, t = setTimeout(() => { espera.delete(id); mal(new Error('La página no respondió.')); }, 8000); espera.set(id, (r) => { clearTimeout(t); espera.delete(id); ok(r); }); abrirVista().webContents.send('navegador', { id, que, d }); });
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  async function quieta() { const w = vista.webContents; await pausa(500); for (let i = 0; i < 60 && w.isLoading(); i++) await pausa(250); await pausa(700); }
  return Object.assign(yo, {
    visible: () => !!vista?.getVisible(), url: () => vista?.webContents.getURL() || '',
    limitar(f) { limite = f; },
    async abrir(u) { try { await abrirVista().webContents.loadURL(u); } catch (e) { if (e.code !== 'ERR_ABORTED') throw new Error('No se pudo abrir esa página. Revisa la dirección y tu internet.'); } await quieta(); },
    /** Baja una imagen: por su número en la página o por su dirección. */
    async imagen(ref, src) { let nombre = ''; if (ref) { const r = await pedir('imagen', ref); if (!r?.src) throw new Error('Esa imagen ya no está.'); ({ src, nombre } = r); } const { tipo, datos } = await traer(src), ext = EXT[tipo]; if (!ext) throw new Error('Eso no es una imagen que se pueda guardar.'); let i = nativeImage.createFromBuffer(datos); const { width, height } = i.isEmpty() ? { width: 0, height: 0 } : i.getSize(); if (Math.max(width, height) > 700) i = i.resize(width > height ? { width: 700 } : { height: 700 }); return { nombre, ext, datos, vista: width ? i.toJPEG(80).toString('base64') : null }; },
    vigilar, alElegir(f) { alElegir = f; }, async adjuntar(nodo, archivo) { await cdp('DOM.setFileInputFiles', { files: [archivo], backendNodeId: nodo }); await quieta(); },
    /** Pulsa el botón de adjuntar como una persona y entrega el archivo cuando la página lo pide. */
    async subir(ref, archivo) {
      await vigilar(true); try { const marca = `data-b${Math.random().toString(36).slice(2)}`, pedido = new Promise((ok) => { const t = setTimeout(() => ok(null), 4000); alElegir = (n) => { clearTimeout(t); ok(n); }; });
        if (!(await pedir('marcar', { ref, marca }))) return 'Ese elemento ya no está.'; // un campo de archivo solo se abre con un gesto de la persona: aquí es el permiso que acaba de dar
        await cdp('Runtime.evaluate', { expression: `(()=>{const e=document.querySelector('[${marca}]');if(e){e.removeAttribute('${marca}');e.click()}})()`, userGesture: true }); const nodo = await pedido; if (!nodo) return 'Ese botón no pidió un archivo.'; await yo.adjuntar(nodo, archivo); return 'hecho'; } finally { await vigilar(false); }
    },
    async leer(o) { for (let i = 0; ; i++) try { const r = await pedir('leer', o); if (r) return r; throw new Error('La página no se pudo leer.'); } catch (e) { if (i > 1) throw e; await quieta(); } },
    async hacer(d) { let r; try { r = await pedir('hacer', d); } catch { r = 'hecho'; } await quieta(); return r; }, // si el clic cambió de página, no alcanza a responder
    copiarImagen(ruta) { const i = nativeImage.createFromPath(ruta); if (i.isEmpty()) return false; clipboard.writeImage(i); return true; },
    grabar(si) { grabando = si; if (vista) pedir('grabar', si).catch(() => {}); },
    /** Con un selector, solo esa parte de la página. Si no está a la vista devuelve 'falta': nunca se toma la pantalla entera en su lugar. */
    async foto(parte) {
      if (!vista?.getVisible()) return null; let i = null, r;
      if (parte) { r = await vista.webContents.executeJavaScriptInIsolatedWorld(7, [{ code: `(()=>{const e=document.querySelector(${JSON.stringify(parte)});if(!e)return null;const r=e.getBoundingClientRect(),x=Math.max(0,Math.ceil(r.left)),y=Math.max(0,Math.ceil(r.top));return{x,y,width:Math.floor(Math.min(innerWidth,r.right))-x,height:Math.floor(Math.min(innerHeight,r.bottom))-y}})()` }]); if (!r || r.width < 80 || r.height < 80) return 'falta'; }
      for (let k = 0; k < 3 && !i; k++) try { const x = await vista.webContents.capturePage(r); if (!x.isEmpty()) i = x; } catch { await pausa(300); } if (!i) return null; return (i.getSize().width > 1400 ? i.resize({ width: 1400 }) : i).toJPEG(80).toString('base64');
    },
    marco({ x, y, w, h, ver }) { if (!ver) return vista?.setVisible(false); const v = abrirVista(), z = ventana().webContents.getZoomFactor(); v.setBounds({ x: Math.round(x * z), y: Math.round(y * z), width: Math.max(1, Math.round(w * z)), height: Math.max(1, Math.round(h * z)) }); v.setVisible(true); },
    atras() { const h = vista?.webContents.navigationHistory; if (h?.canGoBack()) h.goBack(); }, recargar() { vista?.webContents.reload(); },
    cerrar() { limite = null; grabando = false; yo.destino = null; vista?.setVisible(false); },
  });
};
