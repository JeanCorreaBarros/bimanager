'use strict';
// Prueba el navegador de los agentes en una ventana real, con un sitio inventado que solo existe aquí dentro. Uso: electron pruebas/navegador-real.js
const { app, BrowserWindow, session } = require('electron'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-navegador-')));
const { Navegador } = require('../servidor/navegar'), T = (ms) => new Promise((r) => setTimeout(r, ms)), E = 'https://tienda.example.com/';
const PAGINAS = {
  '/': '<title>Entrar</title><form action="/panel"><label>Usuario <input name="u"></label><label>Clave <input type="password" name="p"></label><button>Entrar</button></form>',
  '/panel': '<title>Productos</title><h1>Productos</h1><label>Nombre <input id="n"></label><label>Tipo <select><option>Mesa</option><option>Silla</option></select></label><label>Token de acceso <input id="t" value="secreto-123"></label><button onclick="this.textContent=\'Pagado\'">Pagar</button><button id="b" onclick="document.title=\'Publicado \'+n.value;document.body.append(\' listo\')">Publicar</button><a href="https://otra.example.org/">Fuera</a><a href="/salto">Salto</a>',
};
app.whenReady().then(async () => {
  let fuera = 0; try {
    session.fromPartition('persist:navegador').protocol.handle('https', (q) => { const u = new URL(q.url); if (u.host !== 'tienda.example.com') { fuera++; return new Response('fuera', { headers: { 'content-type': 'text/html' } }); } if (u.pathname === '/salto') return new Response(null, { status: 302, headers: { location: 'https://otra.example.org/' } }); return new Response(`<!doctype html><meta charset="utf-8">${PAGINAS[u.pathname] || 'nada'}`, { headers: { 'content-type': 'text/html' } }); });
    const w = new BrowserWindow({ width: 1100, height: 760, show: true }); await w.loadURL('data:text/html,<p>app</p>'); const d = require('../ventana/navegador')(() => w), n = new Navegador({ driver: d }), vistos = []; d.marco({ x: 0, y: 0, w: 1000, h: 700, ver: false });
    const wc = () => w.contentView.children.at(-1).webContents, guion = [(p) => ({ accion: 'escribir', ref: r(p, 'Nombre'), texto: 'Mesa ñandú' }), (p) => ({ accion: 'elegir', ref: r(p, 'Tipo'), texto: 'silla' }), (p) => ({ accion: 'escribir', ref: r(p, 'Token de acceso'), texto: 'x' }), (p) => ({ accion: 'pulsar', ref: r(p, 'Pagar') }), (p) => ({ accion: 'pulsar', ref: r(p, 'Fuera') }), (p) => ({ accion: 'pulsar', ref: r(p, 'Salto') }), (p) => ({ accion: 'pulsar', ref: r(p, 'Publicar') })], r = (p, x) => p.elementos.find((e) => e.nombre === x)?.ref;
    const fin = n.trabajar({ agente: 'p', nombre: 'Ana', enlace: E, objetivo: 'publicar', pensar: async (o) => { vistos.push(o.datos); const f = guion.shift(); return { ref: 0, texto: '', motivo: 'm', ...(f ? f(o.datos.pagina) : { accion: 'terminar', texto: 'ok' }) }; } });
    const pide = async (tipo) => { for (let i = 0; i < 100 && n.pide?.tipo !== tipo; i++) await T(200); assert.equal(n.pide?.tipo, tipo); return n.pide; };
    const a = await pide('entrar'); assert.equal(vistos.length, 0, 'antes de entrar no se consulta a Claude'); await wc().loadURL(`${E}panel`); n.responder(a.id, true);
    const b = await pide('pulsar'); assert.match(b.texto, /«Publicar»/); assert.equal(wc().getTitle(), 'Productos'); n.responder(b.id, true); const f = await fin; assert.equal(f.logrado, true); assert.equal(wc().getTitle(), 'Publicado Mesa ñandú');
    const s = JSON.stringify(vistos); assert.doesNotMatch(s, /secreto-123/, 'lo secreto no llega a Claude'); assert.match(s, /"valor":"Silla"/); assert.doesNotMatch(s, /Pagado/); assert.equal(fuera, 0, 'no salió de su enlace');
    // Enseñar: clics y teclas de verdad.
    await n.ensenar({ agente: 'p', nombre: 'Crear', url: `${E}panel` }); d.marco({ x: 0, y: 0, w: 1000, h: 700, ver: true }); await T(400); const donde = (q) => wc().executeJavaScript(`(()=>{const r=document.querySelector('${q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2].map(Math.round)})()`);
    const clic = async (q) => { const [x, y] = await donde(q); for (const type of ['mouseDown', 'mouseUp']) wc().sendInputEvent({ type, x, y, button: 'left', clickCount: 1 }); await T(200); }, teclas = async (t) => { for (const c of t) { wc().sendInputEvent({ type: 'keyDown', keyCode: c }); wc().sendInputEvent({ type: 'char', keyCode: c }); wc().sendInputEvent({ type: 'keyUp', keyCode: c }); } await T(200); };
    w.focus(); wc().focus(); await clic('#n'); await teclas('Hola'); await clic('#t'); await teclas('zzz'); await clic('#b'); await T(400); n.terminarGrabacion(); const l = n.estado().grabando.pasos; assert.deepEqual(l.map((x) => [x.tipo, x.nombre, x.ejemplo]), [['ir', `${E}panel`, ''], ['escribir', 'Nombre', 'Hola'], ['escribir', 'Token de acceso', ''], ['pulsar', 'Publicar', '']]); assert.doesNotMatch(JSON.stringify(l), /zzz|secreto/);
    const foto = await d.foto(); assert.ok(foto.length > 2000); console.log('Bien: el navegador respeta permisos, secretos y límites.'); app.exit(0);
  } catch (e) { console.error(e); app.exit(1); }
});
