'use strict';
// La barrita que queda a la vista mientras se graba o mientras un agente usa el computador. No quita el foco al programa en uso.
const path = require('node:path'), { BrowserWindow, screen } = require('electron');
module.exports = (ventana) => {
  let b = null, datos = null, lista = null;
  const pintar = () => lista?.then(() => { if (!datos || !b || b.isDestroyed()) return; const { alPulsar, ...d } = datos, alto = d.detalle?.length ? 250 : 156, a = screen.getPrimaryDisplay().workArea; b.setBounds({ x: a.x + a.width - 436, y: a.y + a.height - alto - 14, width: 420, height: alto });
    b.showInactive(); return b.webContents.executeJavaScript(`(()=>{const d=${JSON.stringify(d).replace(/[\u2028\u2029]/g, ' ')},q=(s)=>document.querySelector(s);q('#b').textContent=d.titulo;q('#b').className=d.grabando?'g':'';q('#t p').textContent=d.texto;q('#t ul').replaceChildren(...(d.detalle||[]).map((x)=>{const l=document.createElement('li');l.textContent=x;return l}));q('nav').replaceChildren(...d.botones.map(([k,t])=>{const e=document.createElement('a');e.href='bivoo://'+k;e.textContent=t;return e}))})()`); }).catch(() => {});
  return {
    minimizar: () => ventana()?.minimize(), restaurar: () => { const v = ventana(); if (v && !v.isDestroyed()) { if (v.isMinimized()) v.restore(); v.show(); v.focus(); } },
    barra: (d) => {
      datos = d; if (!d) { const x = b; b = lista = null; if (x && !x.isDestroyed()) x.destroy(); return; }
      if (!b || b.isDestroyed()) {
        b = new BrowserWindow({ width: 420, height: 156, show: false, frame: false, resizable: false, minimizable: false, maximizable: false, skipTaskbar: true, focusable: false, alwaysOnTop: true, title: 'Bi-vooManager', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'barra' } }); b.setAlwaysOnTop(true, 'screen-saver');
        b.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); b.webContents.on('will-navigate', (e, u) => { e.preventDefault(); const k = u.replace(/^bivoo:\/\//, '').replace(/\/$/, ''); if (datos?.botones.some(([x]) => x === k)) datos.alPulsar(k); else if (!datos) b?.destroy(); }); lista = b.loadFile(path.join(__dirname, 'barra.html'));
      } pintar();
    },
  };
};
