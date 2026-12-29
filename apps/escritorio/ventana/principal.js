'use strict';
const { app, BrowserWindow, dialog, safeStorage, session, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const preparar = require('../servidor/preparar'), { Puerta } = require('../servidor/puerta'), crearNavegador = require('./navegador'), crearBarra = require('./barra'), { Computador } = require('../servidor/computador');
// Dirección del panel web. Vacía: la app funciona sola. En la app instalada solo cuenta la de package.json.
const PANEL = (!app.isPackaged && process.env.BIVOO_PANEL) || require('../package.json').panel || '';

const DATOS = process.env.BIVOO_DATOS || path.join(os.homedir(), 'Bi-vooManager-datos');
// La contraseña del correo solo se guarda si la persona lo marca, y cifrada por su cuenta de Windows.
const cifrado = (archivo) => ({
  disponible: () => safeStorage.isEncryptionAvailable(), existe: () => fs.existsSync(archivo), borrar: () => fs.rmSync(archivo, { force: true }),
  guardar: (c) => fs.writeFileSync(archivo, safeStorage.encryptString(c)), leer: () => (fs.existsSync(archivo) ? safeStorage.decryptString(fs.readFileSync(archivo)) : null),
});
const boveda = cifrado(path.join(DATOS, 'correo.clave')), cofre = cifrado(path.join(DATOS, 'panel.clave')), bovedaIa = cifrado(path.join(DATOS, 'ia.clave')); // la sesión del panel, nunca la contraseña
/** Dónde se guarda el contenido. La app instalada sigue usando la carpeta de siempre si ya había una; si no, usa Documentos. */
function carpetaContenido() {
  if (process.env.BIVOO_DATOS) return undefined;
  const marca = path.join(DATOS, 'carpeta-contenido.txt');
  if (!app.isPackaged) { const c = path.join(__dirname, '..', '..', '..', 'Contenido'); fs.mkdirSync(DATOS, { recursive: true }); fs.writeFileSync(marca, c); return c; }
  try { const c = fs.readFileSync(marca, 'utf8').trim(); if (path.isAbsolute(c) && fs.existsSync(c)) return c; } catch {}
  return path.join(app.getPath('documents'), 'Bi-vooManager', 'Contenido');
}
let ventana, servidor, cerrando = false;
app.setPath('userData', path.join(DATOS, 'ventana'));
app.setAppUserModelId('com.bi-voo.manager');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (ventana) { if (ventana.isMinimized()) ventana.restore(); ventana.focus(); } });
  app.whenReady().then(async () => {
    try {
      const barra = crearBarra(() => ventana), navegador = crearNavegador(() => ventana), carpetaAgentes = process.env.BIVOO_DATOS ? path.join(DATOS, 'Agentes') : path.join(app.getPath('documents'), 'Bi-vooManager', 'Agentes');
      const elegirCarpeta = async (de) => { fs.mkdirSync(de, { recursive: true }); const r = await dialog.showOpenDialog(ventana, { title: 'Carpeta de los agentes', defaultPath: de, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; };
      const abrir = (extra) => preparar(DATOS, { navegador, carpetaAgentes, elegirCarpeta, pc: { ayudante: new Computador(), ventana: barra }, boveda, bovedaIa, contenido: carpetaContenido(), abrirCarpeta: (c) => shell.openPath(c), ...extra }); let origen;
      const ir = (u) => { origen = new URL(u).origin; return ventana?.loadURL(u); };
      servidor = PANEL ? new Puerta({ datos: DATOS, panel: PANEL, cofre, abrir, abrirEnlace: (u) => shell.openExternal(u), alCambiar: (u) => { if (!ventana?.isDestroyed()) ir(u)?.catch(() => {}); } }) : abrir();
      const url = await servidor.escuchar(); origen = new URL(url).origin;
      // Solo el micrófono, y solo para esta app: se usa al pulsar «Grabar».
      session.defaultSession.setPermissionRequestHandler((_w, permiso, responder, d) => responder(permiso === 'media' && d.mediaTypes?.length === 1 && d.mediaTypes[0] === 'audio' && new URL(d.requestingUrl).origin === origen));
      // Las galerías tienen varias imágenes: van directo a Descargas, sin una ventana por cada una.
      session.defaultSession.on('will-download', (_e, item) => {
        const u = new URL(item.getURL()); if (u.origin !== origen || !/^\/api\/video\/\d+$/.test(u.pathname) || !u.searchParams.has('pagina')) return;
        const dir = process.env.BIVOO_DATOS ? path.join(DATOS, 'descargas') : app.getPath('downloads'), { name, ext } = path.parse(path.basename(item.getFilename())); fs.mkdirSync(dir, { recursive: true });
        let destino = path.join(dir, name + ext); for (let k = 2; fs.existsSync(destino); k++) destino = path.join(dir, `${name} (${k})${ext}`); item.setSavePath(destino);
      });
      ventana = new BrowserWindow({ width: 1400, height: 880, minWidth: 900, minHeight: 620, backgroundColor: '#0b2c3a', title: 'Bi-vooManager', icon: path.join(__dirname, 'icono.ico'), autoHideMenuBar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
      ventana.removeMenu();
      ventana.webContents.setWindowOpenHandler(({ url: u }) => { if (/^(https?:\/\/|mailto:)/i.test(u)) shell.openExternal(u); return { action: 'deny' }; }); // los enlaces se abren en tu navegador o correo
      ventana.webContents.on('will-navigate', (e, destino) => { if (new URL(destino).origin !== origen) e.preventDefault(); });
      await ir(servidor.url || url);
    } catch (e) { dialog.showErrorBox('Bi-vooManager no pudo abrir', `${e.message}\n\nTus datos siguen en ${DATOS}`); app.quit(); }
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => { if (servidor && !cerrando) { e.preventDefault(); cerrando = true; servidor.cerrar().finally(() => app.quit()); } });
}
