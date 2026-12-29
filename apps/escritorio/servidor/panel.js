'use strict';
// Conversación con el panel web de la empresa. Los formatos están en docs/conexion.md.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
class FalloPanel extends Error { constructor(m, x = {}) { super(m); Object.assign(this, x); } }
/** Dirección del panel, siempre cifrada (https). Sin dirección, la app funciona sola, como antes. */
function direccion(v) {
  if (!v) return null; let u; try { u = new URL(v); } catch { throw new Error('La dirección del panel no es válida.'); }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOCAL.test(u.hostname))) throw new Error('El panel necesita una dirección segura (https).');
  return u.origin;
}
class Panel {
  constructor(url) { this.url = direccion(url); this.llave = null; }
  /** sinRed: no se pudo hablar con el panel. bloqueada: la empresa está desactivada. vencida: hay que entrar otra vez. */
  async pedir(accion, datos = {}) {
    let r, v;
    try {
      r = await fetch(`${this.url}/api/app/${accion}`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', ...(this.llave ? { Authorization: `Bearer ${this.llave}` } : {}) }, body: JSON.stringify(datos) });
      v = await r.json(); if (!v || typeof v !== 'object') throw 0;
    } catch { throw new FalloPanel('No hay conexión con el panel. Revisa tu internet.', { sinRed: true }); }
    if (r.status >= 500) throw new FalloPanel('El panel no está disponible en este momento.', { sinRed: true });
    if (!r.ok) throw new FalloPanel(String(v.error || 'El panel no aceptó el pedido.').slice(0, 300), { codigo: r.status, bloqueada: r.status === 403 && v.bloqueada === true, vencida: r.status === 401 && accion !== 'entrar' });
    // El plazo sin internet se cuenta con el reloj de este computador, aunque esté adelantado o atrasado.
    if (v.validoHasta) { const alli = Date.parse(r.headers.get('date')) || Date.now(); v.plazo = Date.now() + Math.max(0, Date.parse(v.validoHasta) - alli); }
    return v;
  }
}
module.exports = { Panel, FalloPanel, direccion };
