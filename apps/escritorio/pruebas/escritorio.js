'use strict';
// Prueba de la app real: abre, enciende, la mata de golpe y comprueba que sigue. Usa una carpeta temporal.
const { spawn, execFileSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bivoo-app-')), raiz = path.join(__dirname, '..'), foto = process.argv[2];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function abrir(puerto) {
  const env = { ...process.env, BIVOO_DATOS: dir, BIVOO_DEMO: '1' }; delete env.ELECTRON_RUN_AS_NODE;
  const exe = process.env.BIVOO_EXE, p = spawn(exe || require('electron'), [`--remote-debugging-port=${puerto}`, ...(exe ? [] : [raiz])], { env, stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (d) => (err += d));
  let pag; for (let i = 0; i < 60 && !pag; i++) { await dormir(300); try { pag = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((x) => x.type === 'page' && x.title === 'Bi-vooManager' && x.url.startsWith('http')); } catch {} }
  if (!pag) { p.kill(); throw new Error('La ventana no abrió: ' + err); }
  const ws = new WebSocket(pag.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0; const esp = new Map(); ws.onmessage = (m) => { const v = JSON.parse(m.data); esp.get(v.id)?.(v.result); };
  const cdp = (method, params = {}) => new Promise((r) => { esp.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (e) => { const r = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await dormir(1200); return { p, js, cdp, ws };
}
const EST = "fetch('/api/estado').then(r=>r.json()).then(s=>({on:s.encendido,emp:s.empresas.length,nombres:new Set(s.empresas.map(e=>e.nombre)).size,ev:s.eventos.map(e=>e.texto).filter(t=>/retoma/.test(t)),av:s.tareas.filter(t=>t.estado==='en_curso').length}))";
(async () => {
  try {
    let a = await abrir(9391); console.log('inicio', await a.js(EST), 'node en la ventana:', await a.js('typeof require'));
    await a.js("document.querySelector('#encender').click()"); await dormir(17000);
    const x = await a.js(EST); console.log('antes del corte', x);
    if (foto) fs.writeFileSync(foto, Buffer.from((await a.cdp('Page.captureScreenshot')).data, 'base64'));
    execFileSync('taskkill', ['/PID', String(a.p.pid), '/T', '/F'], { stdio: 'ignore' }); await dormir(1000);
    a = await abrir(9392); await dormir(4000); const y = await a.js(EST); console.log('tras el corte', y);
    if (!y.on || y.emp < x.emp || y.nombres !== y.emp || !y.ev.length) throw new Error('No continuó bien');
    const fin = new Promise((r) => a.p.once('exit', r)); a.cdp('Browser.close'); console.log('cierre normal, código', await Promise.race([fin, dormir(8000).then(() => 'NO CERRÓ')]));
    console.log('archivos', fs.readdirSync(dir).join(', '), '| copias', fs.readdirSync(path.join(dir, 'copias')).length);
  } catch (e) { console.error('FALLO', e); process.exitCode = 1; }
  await dormir(500); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} process.exit();
})();
