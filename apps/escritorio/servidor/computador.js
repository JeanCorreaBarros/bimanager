'use strict';
// Habla con pc-windows.ps1, que lee y usa los programas del computador. Se abre solo cuando hace falta.
const path = require('node:path'), { spawn } = require('node:child_process');
class Computador {
  constructor({ alPaso = () => {}, alAviso = () => {} } = {}) { Object.assign(this, { alPaso, alAviso, n: 0, espera: new Map() }); }
  encender() {
    if (this.listo) return this.listo; if (process.platform !== 'win32') return Promise.reject(new Error('Solo funciona en Windows.'));
    const p = this.p = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'pc-windows.ps1'), '-origen', String(process.pid), ...(this.solo ? ['-solo', String(this.solo)] : [])], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let mal = '', resto = ''; p.stderr.setEncoding('utf8').on('data', (d) => { mal = (mal + d).slice(-1500); }); p.stdin.on('error', () => {});
    this.listo = new Promise((ok, no) => {
      const reloj = setTimeout(() => { no(new Error('El ayudante no arrancó.')); p.kill(); }, 30000), fin = () => { clearTimeout(reloj); if (this.p === p) { this.p = this.listo = null; } no(new Error('El ayudante se cerró.')); for (const x of this.espera.values()) x.mal(new Error('El ayudante se cerró.')); this.espera.clear(); };
      p.on('error', fin); p.on('close', () => { if (mal) console.error('PC:', mal.trim()); fin(); });
      p.stdout.setEncoding('utf8').on('data', (d) => { const l = (resto + d).split('\n'); resto = l.pop(); for (const x of l) { let m; try { m = JSON.parse(x); } catch { continue; } if (m.listo) { clearTimeout(reloj); ok(); } else if (m.paso) this.alPaso(m.paso); else if (m.aviso) this.alAviso(m.aviso); else { const e = this.espera.get(m.id); this.espera.delete(m.id); if (m.error) e?.mal(new Error(m.error)); else e?.ok(m.r); } } });
    }); this.listo.catch(() => {}); return this.listo;
  }
  async pedir(que, d = {}) { await this.encender(); const id = ++this.n; return new Promise((ok, mal) => { const t = setTimeout(() => { this.espera.delete(id); mal(new Error('El programa no respondió.')); }, 25000); this.espera.set(id, { ok: (r) => { clearTimeout(t); ok(r); }, mal: (e) => { clearTimeout(t); mal(e); } }); this.p.stdin.write(`${JSON.stringify({ id, que, ...d })}\n`); }); }
  grabar(si) { return si || this.p ? this.pedir('grabar', { si }) : Promise.resolve(); }
  /** sitios: las páginas permitidas del navegador de la persona, por ejemplo «mail.google.com». */
  leer(apps, sitios = []) { return this.pedir('leer', { apps, sitios }); }
  ir(url, sitios) { return this.pedir('ir', { texto: url, sitios }); }
  contexto(ref) { return this.pedir('contexto', { ref }); }
  hacer(apps, accion, ref, texto = '') { return this.pedir('hacer', { apps, accion, ref, texto }); }
  programa(app, ruta) { return this.pedir('programa', { app, ruta }); }
  cerrar() { const p = this.p; this.p = this.listo = null; p?.stdin.end(); p?.kill(); }
}
module.exports = { Computador };
