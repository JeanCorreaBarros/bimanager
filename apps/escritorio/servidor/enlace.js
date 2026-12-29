'use strict';
// Lleva al panel lo que pasa en la oficina y trae lo que las personas decidieron allí.
// No aprueba nada por su cuenta: solo cumple la decisión de una persona, con el texto exacto que aprobó.
const crypto = require('node:crypto'), { ErrorRegla } = require('./reglas'), { estadoPlan } = require('./plan'), { equipoDe } = require('./agentes'), ap = require('./aprobacion');
const { Pausa } = require('./claude'), { consumoNuevo } = require('./consumo');
const { claveContacto } = require('./reglas'), { FORMATOS } = require('./contenido'), { FUERA } = require('./herramientas');
const corto = (v, n) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, n).trim(), MAX_TEXTO = 5000, REINTENTO = 5 * 60000;
const ESTADO = { contactada: 'contactada', seguimiento: 'contactada', reunion: 'con_reunion', propuesta: 'con_reunion', ganada: 'ganada', perdida: 'descartada', descartada: 'descartada', excluida: 'no_contactar' };
const TITULO = { mensaje: 'Mensaje a', propuesta: 'Propuesta para', demo: 'Muestra para' };

class Enlace {
  constructor({ panel, oficina, copiar }) { Object.assign(this, { panel, copiar, o: oficina, a: oficina.almacen }); this.vistos = new Map(); this.aviso = ''; this.luego = 0;
    // Los números de esta base llevan su propia marca: dos computadores de la misma empresa nunca se confunden.
    this.base = this.a.leer('panel:base'); if (!this.base) this.a.guardar('panel:base', this.base = crypto.randomBytes(6).toString('hex'));
  }
  num(id) { return `${this.base}-${id}`; }
  parar() { this.cerrado = true; }
  async ciclo(latido) {
    if (this.a.leer('secundario') !== (latido.principal === false)) this.a.guardar('secundario', latido.principal === false); if (latido.plan && JSON.stringify(this.a.leer('panel:plan')) !== JSON.stringify(latido.plan)) { this.a.guardar('panel:plan', latido.plan); this.o.avisar(); } this.varios = !!latido.varios;
    const gente = JSON.stringify(latido.personas || []); if (gente !== this.gente) { this.gente = gente; this.personas = latido.personas || []; this.o.avisar(); }
    if (latido.ordenes || !this.revisada) this.orden(); if (latido.chats?.espera) this.chat(); if (this.chats !== (latido.chats?.aprobar || 0)) { this.chats = latido.chats?.aprobar || 0; this.o.avisar(); }
    this.mandar(latido.trabajo); try { await this.llaveIa(latido.trabajo); } catch (e) { if (this.cerrado) return; if (e.bloqueada || e.vencida || e.sinRed) throw e; console.error('Clave de IA:', e.message); }
    try { await this.vestir(latido.diseno); } catch (e) { if (this.cerrado) return; if (e.bloqueada || e.vencida || e.sinRed) throw e; console.error('Oficina:', e.message); }
    if (!this.copiar || this.cerrado) return;
    try { await this.repartir(); if (this.cerrado) return; await this.traer(); if (!this.cerrado) await this.llevar(); this.aviso = ''; } catch (e) {
      if (this.cerrado) return; if (e.bloqueada || e.vencida || e.sinRed) throw e; // de eso se ocupa el portero
      console.error('Panel:', e.message); this.aviso = 'El panel no recibió los últimos cambios.';
    }
  }

  /** Si la empresa define el plan del día en el panel, estas son las metas. Las de este computador se guardan y vuelven cuando deje de mandarlas. */
  mandar(t) {
    if (!t || this.cerrado) return; const { a } = this, de = t.plan === 'panel' ? t.metas : null, tiene = a.leer('panel:metas'); if (JSON.stringify(de || null) === JSON.stringify(tiene || null)) return;
    if (de) { if (!tiene) a.guardar('metas:propias', a.ajustes.metas); a.guardarAjustes({ ...a.ajustes, metas: de }); a.guardar('panel:metas', de); a.evento('sistema', 'La empresa cambió el plan del día desde el panel'); }
    else { a.guardarAjustes({ ...a.ajustes, metas: a.leer('metas:propias') || a.ajustes.metas }); a.guardar('panel:metas', null); a.evento('sistema', 'Este computador vuelve a decidir su plan del día'); }
    this.o.avisar();
  }
  /** La clave de IA de la empresa llega solo a los computadores que trabajan y se queda en memoria: al cerrar la app, desaparece. */
  async llaveIa(t) {
    if (!t || !this.o.ia || this.cerrado) return; const { a } = this, m = t.ia === 'panel' ? t.marca || 'sin' : null; if (m === this.marcaIa && a.leer('panel:ia') === t.ia) return;
    const k = m && m !== 'sin' ? (await this.panel.pedir('claveia')).clave : null; if (this.cerrado) return; a.guardar('panel:ia', t.ia); this.marcaIa = m; this.o.ia(m ? k : undefined);
  }

  /** Trae la oficina y el equipo que se armaron en el panel, solo cuando cambian. */
  async vestir(version) {
    if (version == null || version === this.a.leer('diseno')) return; const d = await this.panel.pedir('diseno'); if (this.cerrado) return;
    this.a.tx(() => { this.a.guardar('oficina', d.oficina); this.a.guardar('agentes', d.agentes); this.a.guardar('logo', d.logo || null); this.a.guardar('funciones', d.funciones || []); this.a.guardar('conexiones', d.conexiones || []); this.a.guardar('diseno', d.version); const hay = new Set(equipoDe(this.a).map((x) => x.id)); for (const t of this.a.todos("SELECT id,agente FROM tarea WHERE tipo='encargo' AND estado IN ('pendiente','en_curso')")) if (!hay.has(t.agente)) this.a.hacer("UPDATE tarea SET estado='cancelada' WHERE id=?", t.id); });
    this.o.avisar();
  }

  // ---------- Órdenes ----------
  /** Hace una orden del panel igual que si se escribiera en el chat de la Directora. Si se corta, no se repite lo ya hecho. */
  async orden() {
    if (this.ordenando || this.cerrado || Date.now() < this.luego) return; this.ordenando = true;
    try {
      const { orden } = await this.panel.pedir('tomar'); this.revisada = true; if (!orden || this.cerrado) return;
      const k = `orden:${orden.id}`; let hecho = this.a.leer(k);
      if (!hecho) {
        const r = await this.o.motor.conversar(orden.texto, { alGuardar: (respuesta) => this.a.guardar(k, { respuesta }) }); if (this.cerrado) return;
        if (r?.esperar) { this.luego = Date.now() + REINTENTO; this.revisada = false; return; }
        hecho = this.a.leer(k) || { fallo: r?.error || 'No se pudo hacer.' };
      }
      await this.panel.pedir('terminar', { id: orden.id, estado: hecho.fallo ? 'fallo' : 'hecha', resultado: corto(hecho.fallo || hecho.respuesta, 2000) });
      if (!this.cerrado) this.a.hacer('DELETE FROM ajuste WHERE clave=?', k); this.revisada = false;
    } catch (e) { this.revisada = false; if (!e.sinRed && !this.cerrado) console.error('Orden:', e.message); } finally { this.ordenando = false; }
  }

  // ---------- Chats de la web ----------
  /** Con la oficina encendida, redacta lo que preguntan los visitantes. El borrador espera en el panel a que una persona lo envíe. */
  async chat() {
    const { a } = this, m = this.o.motor; if (this.chateando || this.cerrado || !a.leer('encendido') || a.leer('espera') || m.conexion !== 'lista') return; this.chateando = true;
    try {
      for (let i = 0; i < 5 && !this.cerrado && a.leer('encendido'); i++) {
        const { chat } = await this.panel.pedir('tomarchat'); if (!chat) break; const yo = equipoDe(a).find((x) => x.id === chat.clave && x.chat); let r;
        try { if (!yo) throw new Error('Ese agente todavía no llega a este computador.'); r = await m.cerebro.chatear(a, yo, chat); } catch (e) { if (!this.cerrado) await this.panel.pedir('soltarchat', { id: chat.id }); if (e instanceof Pausa && !a.leer('espera')) { a.guardar('espera', { motivo: e.message, hasta: e.hasta || null }); a.evento('sistema', e.message); } console.error('Chat:', e.message); break; }
        if (this.cerrado) return; try { await this.panel.pedir('borradorchat', { id: chat.id, texto: corto(r.texto, 2000), falta: corto(r.falta, 500) }); a.evento('entrega', `${yo.nombre} dejó lista una respuesta de chat`, { agente: yo.id }); a.evento('sistema', `${yo.nombre} preparó una respuesta de chat. Revísala en el panel, en Chats`, { agente: yo.id }); } catch (e) { if (e.codigo !== 409) throw e; }
      }
    } catch (e) { if (!e.sinRed && !this.cerrado) console.error('Chat:', e.message); } finally { this.chateando = false; }
  }

  // ---------- Decisiones ----------
  // Cada pieza lleva un número de versión. Si vuelve a escribirse después de decidida, sube como una pieza nueva que hay que aprobar.
  meta(id) { return this.a.leer(`panel:${id}`) || { v: 0, hecho: false }; }
  poner(id, m) { this.a.guardar(`panel:${id}`, m); }
  externo(id) { const { v } = this.meta(id); return this.num(v ? `${id}.${v}` : id); }
  mia(externo) { return String(externo).startsWith(`${this.base}-`); }
  local(externo) { if (!this.mia(externo)) return {}; const [id, v = 0] = String(externo).slice(this.base.length + 1).split('.').map(Number), p = Number.isSafeInteger(id) && this.a.uno('SELECT * FROM pieza WHERE id=?', id), m = p && this.meta(id); return p && m.v === v ? { p, m } : {}; }
  huellas(e) { return [...new Set([e.contacto_clave, claveContacto(e.web), e.clave])].filter(Boolean).map((c) => this.a.huella(c)); }
  /** Avisa qué empresas atiende este computador y trae las que atienden los otros o pidieron la baja. */
  async repartir() {
    const { a } = this, todas = a.todos('SELECT id,nombre,estado,clave,contacto_clave,web FROM empresa ORDER BY id'), lista = [], hay = (this.dichas ||= new Map());
    for (const e of todas) for (const huella of this.huellas(e)) { const baja = e.estado === 'excluida'; if (hay.get(huella) !== baja) lista.push({ huella, baja }); }
    let ajenos = null; for (let i = 0; !i || i < lista.length; i += 500) { const l = lista.slice(i, i + 500); ({ ajenos } = await this.panel.pedir('contactos', { base: this.base, lista: l })); if (this.cerrado) return; for (const x of l) hay.set(x.huella, x.baja); }
    const m = Object.fromEntries((ajenos || []).map(([k, baja]) => [k, baja ? 1 : 0])); if (JSON.stringify(m) !== JSON.stringify(a.leer('panel:ajenos') || {})) a.guardar('panel:ajenos', m);
    for (const e of todas) {
      if (FUERA.includes(e.estado) && e.estado !== 'descartada' && e.estado !== 'perdida') continue; const v = this.huellas(e).map((k) => m[k]);
      if (v.includes(1)) a.tx(() => a.excluir(e.id, 'Pidió que no se le escriba más'));
      else if (v.includes(0) && !FUERA.includes(e.estado) && !a.uno("SELECT 1 x FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND estado IN ('enviada','enviando')", e.id)) a.tx(() => { a.cancelarTrabajo(e.id); a.mover(e.id, 'descartada', 'La atiende otro computador de la empresa'); a.evento('sistema', `${e.nombre} ya la atiende otro computador`, { empresa: e.id }); });
    }
  }
  /** Antes de aprobar o enviar un mensaje, el panel confirma que ningún otro computador ya le escribió y que queda cupo hoy. */
  async salida(id) {
    if (!this.copiar) return; const { a } = this, p = a.uno('SELECT * FROM pieza WHERE id=?', id); if (!p?.empresa_id || !['mensaje', 'propuesta'].includes(p.tipo)) return;
    try { await this.panel.pedir('salida', { base: this.base, externo: this.num(p.id), huellas: this.huellas(a.empresa(p.empresa_id)), dia: a.dia, limite: a.ajustes.limites.contactosPorDia, cuenta: p.tipo === 'mensaje' }); } catch (e) {
      if (e.sinRed && !this.varios) return; // trabaja solo: valen los límites de este computador
      const r = new ErrorRegla(e.sinRed ? 'Sin conexión con el panel no se puede comprobar si otro computador ya le escribió. Inténtalo en un momento.' : e.message, e.codigo || 409); r.luego = !!e.sinRed || e.codigo === 429 || !!e.bloqueada || !!e.vencida; throw r;
    }
  }
  async traer() {
    const { a } = this, r = await this.panel.pedir('aprobadas'); if (this.cerrado) return; this.retirar = [];
    for (const x of r.piezas) {
      const { p, m } = this.local(x.externo); if (!p || (x.clienteExterno ?? null) !== (p.empresa_id ? this.num(p.empresa_id) : null)) continue;
      if (p.estado === 'enviada') { await this.panel.pedir('enviada', { externo: x.externo }).catch((e) => { if (e.codigo !== 409) throw e; }); if (this.cerrado) return; }
      else if (p.estado === 'por_aprobar' && !m.hecho) await this.aplicar(p, m, x);
      // Se devolvió o se cambió después de aprobar: hay que aprobarla otra vez.
      else if (['por_aprobar', 'devuelta', 'en_revision'].includes(p.estado)) this.poner(p.id, { v: m.v + 1, hecho: false });
      if (this.cerrado) return;
    }
    for (const externo of r.rechazadas || []) { const { p, m } = this.local(externo); if (p?.estado === 'por_aprobar' && !m.hecho) a.tx(() => { ap.rechazar(a, p.id); this.poner(p.id, { v: m.v, hecho: true }); }); else if (['por_aprobar', 'devuelta', 'en_revision'].includes(p?.estado)) this.poner(p.id, { v: m.v + 1, hecho: false }); }
    // Lo que ya se decidió aquí deja de esperar en el panel.
    for (const x of r.esperan || []) {
      if (!this.mia(x.externo)) continue; const { p, m } = this.local(x.externo); if (p?.estado === 'por_aprobar') continue;
      if (!p || !['aprobada', 'enviando', 'enviada'].includes(p.estado)) { this.retirar.push(x.externo); continue; }
      try { await this.panel.pedir('decidir', { id: String(x.id), aprobar: true, asunto: corto(p.asunto, 200), cuerpo: corto(p.cuerpo, MAX_TEXTO), leido: { asunto: x.asunto, cuerpo: x.cuerpo } }); if (this.cerrado) return; this.poner(p.id, { v: m.v, hecho: true }); } catch (e) { if (![400, 409].includes(e.codigo)) throw e; }
    }
    this.o.avisar();
  }
  /** Cumple una aprobación del panel con las mismas reglas y límites que el botón de la app. */
  async aplicar(p, m, x) {
    const { a } = this, e = p.empresa_id && a.empresa(p.empresa_id);
    if (p.tipo === 'mensaje' && (ap.enviadosHoy(a) >= a.ajustes.limites.contactosPorDia || a.uno("SELECT 1 x FROM pieza WHERE empresa_id=? AND tipo='mensaje' AND dia_salida=?", p.empresa_id, a.dia))) return; // sigue mañana
    try { if (e) await this.salida(p.id); if (this.cerrado) return; a.tx(() => { ap.aprobar(a, p.id, { asunto: p.asunto == null ? undefined : x.asunto, cuerpo: x.cuerpo }, { entregar: () => {} }); this.poner(p.id, { v: m.v, hecho: true }); a.evento('tuyo', `${corto(x.aprobadaPor, 80) || 'Alguien'} lo aprobó desde el panel`, { empresa: p.empresa_id }); }); } catch (err) {
      if (!(err instanceof ErrorRegla)) throw err; if (err.luego) return; // se intenta más tarde
      a.tx(() => { this.poner(p.id, { v: m.v + 1, hecho: false }); a.evento('fallo', `No se aplicó una aprobación del panel: ${err.message}`, { empresa: p.empresa_id }); a.decir('directora', `Aprobaron en el panel ${e ? `el texto para ${e.nombre}` : p.asunto}, pero no salió. ${err.message} Revísalo en Por aprobar.`); }); return;
    }
    // Un solo intento de envío. Si falla, queda en «Listos para que los envíes».
    if (e?.canal === 'correo' && ['mensaje', 'propuesta'].includes(p.tipo) && this.o.puedeEnviar()) try { await this.o.enviarAprobada(p.id); } catch (err) { if (!(err instanceof ErrorRegla)) throw err; }
  }

  // ---------- Avance ----------
  async llevar() {
    const { a } = this, equipo = equipoDe(this.a), nuevos = (tipo, l) => l.filter((x) => { const k = `${tipo}:${x.externo ?? x.clave}`, h = JSON.stringify(x); if (this.vistos.get(k) === h) return false; x._ = [k, h]; return true; });
    const clientes = nuevos('c', a.todos('SELECT id FROM empresa ORDER BY id').map(({ id }) => this.cliente(a.empresa(id)))), piezas = nuevos('p', a.todos("SELECT * FROM pieza WHERE estado='por_aprobar' ORDER BY id").filter((p) => corto(p.cuerpo, 1) && p.cuerpo.trim().length <= MAX_TEXTO).map((p) => this.pieza(p)));
    const desde = a.leer('panel:evento') ?? Math.max(0, (a.uno('SELECT MAX(id) n FROM evento').n || 0) - 200), eventos = a.todos("SELECT id,fecha,agente,texto FROM evento WHERE id>? ORDER BY id LIMIT 200", desde);
    const actividad = eventos.filter((e) => corto(e.texto, 1)).map((e) => ({ externo: this.num(e.id), agente: equipo.find((x) => x.id === e.agente)?.nombre || '', texto: corto(e.texto, 500), fecha: e.fecha }));
    const informes = nuevos('i', a.todos("SELECT id,agente,datos,terminada FROM tarea WHERE tipo='encargo' AND estado='hecha' ORDER BY id DESC LIMIT 40").map((t) => { const { informe: i } = JSON.parse(t.datos); return i && { externo: this.num(t.id), clave: t.agente, titulo: corto(i.titulo, 200) || 'Informe', texto: corto(i.texto, 6000), fecha: t.terminada }; }).filter(Boolean));
    const agentes = this.agentes(), plan = estadoPlan(a).metas, meta = (i) => [plan[i].llevas, plan[i].meta].map((n) => Math.min(9999, Math.max(0, Math.round(n)))), resumen = { nuevas: meta(0), mensajes: meta(1), reels: meta(2), reuniones: meta(4) };
    const gasto = consumoNuevo(a), fijo = JSON.stringify([agentes, resumen]), retiradas = this.retirar || [];
    if (!clientes.length && !piezas.length && !eventos.length && !informes.length && !retiradas.length && !gasto && fijo === this.fijo) return;
    const sin = (l) => l.map(({ _, ...x }) => x);
    for (let c = 0, p = 0, primero = true; primero || c < clientes.length || p < piezas.length; primero = false) {
      // Primero las empresas y después sus mensajes.
      const lc = clientes.slice(c, c + 200), lp = c + lc.length >= clientes.length ? piezas.slice(p, p + 50) : []; c += lc.length; p += lp.length;
      await this.panel.pedir('sincronizar', { clientes: sin(lc), piezas: sin(lp), ...(primero ? { agentes, actividad, resumen, retiradas, informes: sin(informes), ...(gasto ? { consumo: { base: this.base, dias: gasto.dias, tareas: gasto.tareas.map((x) => ({ ...x, titulo: corto(x.titulo, 200) || 'Tarea' })) } } : {}) } : {}) }); if (this.cerrado) return;
      for (const x of [...lc, ...lp, ...(primero ? informes : [])]) this.vistos.set(...x._);
      if (primero) { this.fijo = fijo; if (eventos.length) a.guardar('panel:evento', eventos.at(-1).id); if (gasto) a.guardar('panel:consumo', gasto.hasta); }
    }
  }
  cliente(e) {
    const { a } = this, ciudad = e.datos?.find((d) => d.campo === 'Ciudad')?.valor, cita = a.uno("SELECT titulo,dia,hora FROM cita WHERE empresa_id=? AND estado='pendiente' ORDER BY dia,hora LIMIT 1", e.id), estado = ESTADO[e.estado] || 'por_contactar';
    return { externo: this.num(e.id), nombre: corto(e.nombre, 200) || 'Sin nombre', ciudad: corto(ciudad, 80) || 'Sin confirmar', sector: corto(e.sector, 120) || 'Sin confirmar', estado: estado === 'contactada' && a.leer(`respondio:${e.id}`) ? 'respondio' : estado, ultimoContacto: a.uno("SELECT MAX(salida_en) f FROM pieza WHERE empresa_id=? AND estado='enviada'", e.id).f || null, sigue: FUERA.includes(e.estado) ? corto(e.motivo, 200) : cita ? corto(`${cita.titulo}, ${cita.dia}${cita.hora ? ` ${cita.hora}` : ''}`, 200) : e.estado === 'por_aprobar' ? 'Aprobar el mensaje' : '' };
  }
  pieza(p) {
    const e = p.empresa_id && this.a.empresa(p.empresa_id), v = p.video && JSON.parse(p.video), fallos = [p.notas, ...ap.fallosDe(this.a, p).map((f) => f.texto)].filter(Boolean).join(' ');
    const detalle = fallos ? `Revisar: ${fallos}` : v ? `${FORMATOS[v.formato || 'reel']}${v.para ? ` para el ${v.para}${v.hora ? ` a las ${v.hora}` : ''}` : ''}. Aquí ves el texto; el diseño completo está en la app.` : p.tipo === 'mensaje' ? `${{ correo: 'Correo', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', instagram: 'Instagram' }[p.canal] || 'Mensaje'}, ${p.numero ? `seguimiento ${p.numero}` : 'primer contacto'}` : '';
    return { externo: this.externo(p.id), clienteExterno: e ? this.num(e.id) : null, tipo: ['mensaje', 'propuesta'].includes(p.tipo) ? 'mensaje' : 'contenido', titulo: corto(e ? `${TITULO[p.tipo] || 'Texto para'} ${e.nombre}` : p.asunto, 200) || 'Contenido', detalle: corto(detalle, 200), asunto: corto(p.asunto, 200), cuerpo: corto(p.cuerpo, MAX_TEXTO) };
  }
  agentes() {
    const { a } = this, activos = new Map(a.todos("SELECT agente,titulo FROM tarea WHERE estado='en_curso' ORDER BY id DESC").map((t) => [t.agente, t.titulo])), pausa = !a.leer('encendido') || !!a.leer('espera');
    return equipoDe(a).map((x) => { const t = !pausa && activos.get(x.id); return { clave: x.id, nombre: x.nombre, oficio: x.oficio, estado: pausa ? 'pausa' : t ? 'trabajando' : 'libre', tarea: corto(t || '', 300), avance: null }; });
  }
}
module.exports = { Enlace };
