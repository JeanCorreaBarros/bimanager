'use strict';
// Portero de la app. Con un panel configurado, la oficina solo se abre si el panel confirma a la persona y a su empresa.
// Si la empresa se desactiva, la oficina se cierra de verdad: los agentes paran y sus datos dejan de servirse, pero no se borran.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), os = require('node:os');
const { Panel } = require('./panel'), { Enlace } = require('./enlace');
const PUBLICO = path.join(__dirname, '..', 'publico'), CADA = 20000, MARGEN_RELOJ = 10 * 60000;
const ARCHIVOS = { '/': ['entrada.html', 'text/html; charset=utf-8'], '/entrada.js': ['entrada.js', 'text/javascript; charset=utf-8'], '/estilo.css': ['estilo.css', 'text/css; charset=utf-8'], '/logo.png': ['logo.png', 'image/png'], '/cielo.webp': ['cielo.webp', 'image/webp'] };
const SEGURIDAD = { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };

/** Cuántos datos hay ya en este computador, sin cambiarlos. */
function guardado(datos) {
  const f = path.join(datos, 'real.sqlite'); if (!fs.existsSync(f)) return { empresas: 0, piezas: 0 };
  const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(f, { readOnly: true }), n = (t) => { try { return db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n; } catch { return 0; } };
  try { return { empresas: n('empresa'), piezas: n('pieza') }; } finally { db.close(); }
}

const plano = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
class Puerta {
  /** cofre: cifrado de Windows para recordar la sesión. abrir(extra): prepara la oficina. alCambiar(url): qué debe mostrar la ventana. */
  constructor({ datos, panel, cofre = null, abrir, alCambiar = () => {}, abrirEnlace = () => {}, equipo = os.hostname(), cada = CADA }) {
    Object.assign(this, { datos, cofre, abrir, alCambiar, abrirEnlace, equipo, cada }); this.panel = new Panel(panel); this.archivo = path.join(datos, 'panel.json');
    fs.mkdirSync(datos, { recursive: true });
    this.ficha = fs.existsSync(this.archivo) ? JSON.parse(fs.readFileSync(this.archivo, 'utf8')) : {}; // a qué empresa pertenece este computador
    if (!this.ficha.marca) this.anotar({ marca: crypto.randomBytes(24).toString('hex') });
    this.s = null; this.estado = 'entrar'; this.aviso = ''; this.sinRed = false; this.token = crypto.randomBytes(24).toString('hex'); this.turno = Promise.resolve();
  }
  anotar(x) { Object.assign(this.ficha, x); const t = this.archivo + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.ficha, null, 2)); fs.renameSync(t, this.archivo); }
  recordar() { try { if (this.s && this.cofre?.disponible()) this.cofre.guardar(JSON.stringify(this.s)); } catch (e) { console.error('No se pudo recordar la sesión:', e.message); } }
  olvidar() { this.s = null; this.panel.llave = null; this.cofre?.borrar(); }
  /** Un paso a la vez: entrar, salir y comprobar nunca se cruzan. */
  enFila(fn) { const r = this.turno.then(fn); this.turno = r.catch(() => {}); return r; }

  async escuchar(puerto = 0) {
    this.http = http.createServer((q, r) => this.atender(q, r)); await new Promise((ok, mal) => { this.http.once('error', mal); this.http.listen(puerto, '127.0.0.1', ok); }); this.puerto = this.http.address().port;
    try { const c = this.cofre?.leer(); if (c) { this.s = JSON.parse(c); this.panel.llave = this.s.llave; } } catch { this.olvidar(); }
    if (this.s) await this.enFila(() => this.comprobar());
    this.reloj = setInterval(() => { if (this.s && !this.enCurso) { this.enCurso = true; this.enFila(() => this.comprobar()).catch((e) => console.error('Panel:', e.message)).finally(() => { this.enCurso = false; }); } }, this.cada);
    return this.url;
  }
  get url() { return this.oficina ? this.urlOficina : `http://127.0.0.1:${this.puerto}/?llave=${this.token}`; }
  async mostrar(estado, aviso = '') { this.aviso = aviso; if (this.estado === estado && !this.oficina) return; this.estado = estado; if (await this.cerrarOficina()) this.alCambiar(this.url); }
  async cerrarOficina() { const o = this.oficina; if (!o) return false; this.oficina = null; this.enlace?.parar(); this.enlace = null; await o.cerrar(); return true; }

  async entrar({ codigo, correo, clave }) {
    const limpio = String(codigo || '').trim().toUpperCase();
    if (this.ficha.codigo && plano(this.ficha.codigo) !== plano(limpio)) throw new Error(`Este computador pertenece a ${this.ficha.empresa} (${this.ficha.codigo}). Para no mezclar datos, entra con ese ID.`);
    this.panel.llave = null; let r;
    try { r = await this.panel.pedir('entrar', { codigo: limpio, correo: String(correo || '').trim(), clave: String(clave || ''), marca: this.ficha.marca, equipo: this.equipo.slice(0, 80), tipo: 'escritorio' }); } catch (e) { if (this.s) this.panel.llave = this.s.llave; if (e.bloqueada && this.s) { await this.bloquear(); return; } throw e; }
    this.panel.llave = r.llave; const hay = guardado(this.datos);
    if (!this.ficha.codigo && (hay.empresas || hay.piezas) && r.empresa.claude !== 'cuenta') { await this.panel.pedir('salir').catch(() => {}); this.olvidar(); throw new Error('Este computador ya tiene datos de otra empresa. Instala la app en otro computador.'); }
    this.anotar({ codigo: r.empresa.codigo, empresa: r.empresa.nombre, ...(this.ficha.copiar === undefined && !hay.empresas && !hay.piezas ? { copiar: true } : {}) });
    this.s = { llave: r.llave, usuario: r.usuario, trabaja: r.trabaja, claude: r.empresa.claude, plazo: r.plazo || 0, visto: Date.now(), bloqueada: false }; this.sinRed = false; this.recordar(); await this.pasar();
  }
  async salir() { if (this.s) await this.panel.pedir('salir').catch(() => {}); this.olvidar(); if (this.ficha.copiar === false) { delete this.ficha.copiar; this.anotar({}); } await this.mostrar('entrar'); }
  async permitir(si) { if (this.estado !== 'permiso') return; this.anotar({ copiar: si === true }); await this.pasar(); }
  async bloquear() { Object.assign(this.s, { bloqueada: true, plazo: 0 }); this.recordar(); await this.mostrar('bloqueada'); }

  /** Pregunta al panel si se puede seguir. Se repite cada pocos segundos mientras la app está abierta. */
  async comprobar() {
    if (!this.s) return;
    try {
      const r = await this.panel.pedir('latido', { ...this.oficina?.senales(), copia: this.ficha.copiar === true });
      Object.assign(this.s, { varios: !!r.varios, plan: r.plan || null, trabaja: r.trabaja, claude: r.claude, plazo: r.plazo || 0, visto: Date.now(), bloqueada: false, usuario: { ...this.s.usuario, rol: r.rol, ...(r.persona || {}) } }); this.sinRed = false; this.recordar();
      await this.pasar(); if (this.enlace) await this.enlace.ciclo(r);
    } catch (e) { await this.fallo(e); }
  }
  async fallo(e) {
    if (e.bloqueada) return this.bloquear();
    if (e.vencida) { this.olvidar(); return this.mostrar('entrar', 'Tu sesión se cerró. Entra otra vez.'); }
    if (!e.sinRed && !e.codigo) throw e; // fallo de esta app, no del panel
    this.sinRed = true; const ya = Date.now();
    if (this.s.bloqueada) return this.mostrar('bloqueada');
    // Atrasar el reloj no alarga el plazo.
    if (ya >= this.s.plazo || ya < this.s.visto - MARGEN_RELOJ) return this.mostrar('sin_red');
    this.s.visto = Math.max(this.s.visto, ya); this.recordar(); await this.pasar();
  }
  async pasar() {
    if (this.cerrada) return;
    if (!this.s.trabaja || this.s.usuario.rol === 'ver') return this.mostrar('consulta');
    // Con varios computadores trabajando, compartir los clientes con el panel es lo que evita escribirles dos veces.
    if (this.ficha.copiar === undefined || (this.s.varios && !this.ficha.copiar)) return this.mostrar('permiso');
    if (this.oficina) { this.oficina.avisar(); return; }
    const puerta = this, o = this.abrir({
      conCuenta: this.s.claude === 'cuenta',
      sesion: { salir: () => { setTimeout(() => puerta.enFila(() => puerta.salir()), 50); }, panel: (chats) => puerta.abrirEnlace(`${puerta.panel.url}/e/${encodeURIComponent(puerta.ficha.codigo)}${chats ? '/chats' : ''}`), propia: () => puerta.s?.claude === 'cuenta', salida: async (id) => { await puerta.enlace?.salida(id); }, claves: async () => (await puerta.panel.pedir('conexiones')).claves || {}, aprender: async (f) => { await puerta.panel.pedir('aprender', f); puerta.enFila(() => puerta.comprobar()).catch(() => {}); }, sitio: async (d) => { await puerta.panel.pedir('sitio', d); await puerta.enFila(() => puerta.comprobar()).catch(() => {}); }, ver: () => ({ plan: puerta.s?.plan || null, rol: puerta.s?.usuario.rol, empresa: puerta.ficha.empresa, codigo: puerta.ficha.codigo, usuario: puerta.s?.usuario.nombre, correo: puerta.s?.usuario.correo || '', equipo: puerta.equipo, sinRed: puerta.sinRed, copiar: puerta.ficha.copiar, chats: puerta.enlace?.chats || 0, aviso: puerta.enlace?.aviso || '', personas: puerta.enlace?.personas || [] }) },
    });
    this.urlOficina = await o.escuchar(); this.oficina = o; o.almacen.guardar('panel:codigo', this.ficha.codigo); o.almacen.guardar('panel:empresa', this.ficha.empresa); this.enlace = new Enlace({ panel: this.panel, oficina: o, copiar: this.ficha.copiar }); this.enlace.varios = !!this.s.varios; this.estado = 'abierta'; this.alCambiar(this.url);
  }
  ver() { const hay = this.estado === 'permiso' ? guardado(this.datos) : null; return { estado: this.estado, varios: !!this.s?.varios, aviso: this.aviso, empresa: this.ficha.empresa || '', codigo: this.ficha.codigo || '', usuario: this.s?.usuario.nombre || '', rol: this.s?.usuario.rol || '', panel: this.panel.url, hay, url: this.oficina ? this.urlOficina : null }; }

  async atender(req, res) {
    const json = (c, v) => { res.writeHead(c, { ...SEGURIDAD, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(v)); };
    try {
      const local = [`127.0.0.1:${this.puerto}`, `localhost:${this.puerto}`]; if (!local.includes(req.headers.host) || (req.headers.origin && !local.some((h) => req.headers.origin === `http://${h}`))) return json(403, { error: 'Solo acceso local.' });
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === '/' && u.searchParams.get('llave') === this.token) { res.writeHead(303, { ...SEGURIDAD, Location: '/', 'Set-Cookie': `entrada=${this.token}; HttpOnly; SameSite=Strict; Path=/` }); return res.end(); }
      const g = /(?:^|; )entrada=([^;]+)/.exec(req.headers.cookie || '')?.[1] || ''; if (g.length !== this.token.length || !crypto.timingSafeEqual(Buffer.from(g), Buffer.from(this.token))) { res.writeHead(401, { ...SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Abre Bi-vooManager desde su icono.'); }
      if (req.method === 'GET') {
        if (u.pathname === '/api/entrada') return json(200, this.ver());
        const [f, tipo] = ARCHIVOS[u.pathname] || (/^\/fuentes\/[\w-]+\.woff2$/.test(u.pathname) ? [u.pathname.slice(1), 'font/woff2'] : []); if (!f || !fs.existsSync(path.join(PUBLICO, f))) return json(404, { error: 'No existe.' });
        res.writeHead(200, { ...SEGURIDAD, 'Content-Type': tipo }); return fs.createReadStream(path.join(PUBLICO, f)).pipe(res);
      }
      if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] || '')) return json(415, { error: 'Formato no válido.' });
      let t = ''; for await (const c of req) { t += c; if (t.length > 5000) return json(413, { error: 'Demasiado texto.' }); }
      let b; try { b = JSON.parse(t || '{}'); } catch { return json(400, { error: 'Petición no válida.' }); }
      const hacer = { '/api/entrar': () => this.entrar(b), '/api/salir': () => this.salir(), '/api/permiso': () => this.permitir(b.si), '/api/comprobar': () => this.comprobar(), '/api/panel': () => this.abrirEnlace(this.panel.url) }[u.pathname]; if (!hacer) return json(404, { error: 'No existe.' });
      try { await this.enFila(hacer); } catch (e) { return json(400, { error: e.message }); }
      json(200, this.ver());
    } catch (e) { console.error(e); if (!res.headersSent) json(500, { error: 'Algo falló. Tus datos siguen guardados.' }); }
  }
  async cerrar() { this.cerrada = true; clearInterval(this.reloj); await this.cerrarOficina(); await new Promise((ok) => { this.http.close(ok); this.http.closeAllConnections(); }); }
}
module.exports = { Puerta, guardado };
