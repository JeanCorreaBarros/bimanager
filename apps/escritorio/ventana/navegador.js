'use strict';
// Mueve el navegador de los agentes. Vive dentro de la ventana de la app, con sesión propia: no ve tu Chrome ni tus claves guardadas.
const { WebContentsView, ipcMain, session } = require('electron'), path = require('node:path');
module.exports = function crear(ventana) {
  let vista = null, limite = null, grabando = false, n = 0; const espera = new Map(), yo = {};
  const mio = (e) => vista && e.sender === vista.webContents && e.senderFrame === vista.webContents.mainFrame;
  ipcMain.on('navegador:responde', (e, m) => { if (mio(e) && espera.has(m?.id)) espera.get(m.id)(m.r); }); ipcMain.on('navegador:paso', (e, m) => { if (mio(e) && grabando) yo.alPaso?.(m); });
  const web = (u) => /^https?:\/\//i.test(u), puede = (u) => web(u) && (!limite || limite(u));
  function abrirVista() {
    if (vista) return vista; const s = session.fromPartition('persist:navegador'); s.setUserAgent(s.getUserAgent().replace(/\s(?!Mozilla|AppleWebKit|Chrome|Safari)[\w-]+\/\S+/g, ''));
    s.setPermissionRequestHandler((_w, _p, r) => r(false)); s.setPermissionCheckHandler(() => false); s.on('will-download', (e) => { if (limite) e.preventDefault(); });
    // Mientras trabaja un agente, la página principal no puede salir de su enlace, ni siquiera por una redirección.
    s.webRequest.onBeforeRequest((d, r) => r({ cancel: d.resourceType === 'mainFrame' && !puede(d.url) }));
    vista = new WebContentsView({ webPreferences: { session: s, preload: path.join(__dirname, 'pagina.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } }); vista.setVisible(false); vista.setBorderRadius(16); vista.setBounds({ x: 0, y: 0, width: 1100, height: 760 }); ventana().contentView.addChildView(vista);
    const w = vista.webContents; w.setWindowOpenHandler(({ url }) => { if (puede(url)) w.loadURL(url).catch(() => {}); return { action: 'deny' }; }); for (const x of ['will-navigate', 'will-redirect']) w.on(x, (e, u) => { if (!puede(u)) e.preventDefault(); });
    for (const x of ['did-navigate', 'did-navigate-in-page']) w.on(x, () => yo.alCambiar?.()); w.on('dom-ready', () => { if (grabando) pedir('grabar', true).catch(() => {}); }); return vista;
  }
  const pedir = (que, d) => new Promise((ok, mal) => { const id = ++n, t = setTimeout(() => { espera.delete(id); mal(new Error('La página no respondió.')); }, 8000); espera.set(id, (r) => { clearTimeout(t); espera.delete(id); ok(r); }); abrirVista().webContents.send('navegador', { id, que, d }); });
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  async function quieta() { const w = vista.webContents; await pausa(500); for (let i = 0; i < 60 && w.isLoading(); i++) await pausa(250); await pausa(700); }
  return Object.assign(yo, {
    visible: () => !!vista?.getVisible(), url: () => vista?.webContents.getURL() || '',
    limitar(f) { limite = f; },
    async abrir(u) { try { await abrirVista().webContents.loadURL(u); } catch (e) { if (e.code !== 'ERR_ABORTED') throw new Error('No se pudo abrir esa página. Revisa la dirección y tu internet.'); } await quieta(); },
    async leer() { for (let i = 0; ; i++) try { const r = await pedir('leer'); if (r) return r; throw new Error('La página no se pudo leer.'); } catch (e) { if (i > 1) throw e; await quieta(); } },
    async hacer(d) { let r; try { r = await pedir('hacer', d); } catch { r = 'hecho'; } await quieta(); return r; }, // si el clic cambió de página, no alcanza a responder
    grabar(si) { grabando = si; if (vista) pedir('grabar', si).catch(() => {}); },
    async foto() { if (!vista?.getVisible()) return null; const i = await vista.webContents.capturePage(); if (i.isEmpty()) return null; return (i.getSize().width > 1400 ? i.resize({ width: 1400 }) : i).toJPEG(80).toString('base64'); },
    marco({ x, y, w, h, ver }) { if (!ver) return vista?.setVisible(false); const v = abrirVista(), z = ventana().webContents.getZoomFactor(); v.setBounds({ x: Math.round(x * z), y: Math.round(y * z), width: Math.max(1, Math.round(w * z)), height: Math.max(1, Math.round(h * z)) }); v.setVisible(true); },
    atras() { const h = vista?.webContents.navigationHistory; if (h?.canGoBack()) h.goBack(); }, recargar() { vista?.webContents.reload(); },
    cerrar() { limite = null; grabando = false; vista?.setVisible(false); },
  });
};
