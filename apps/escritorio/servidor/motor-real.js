'use strict';
// Motor del modo real: mismas tareas, pero piensa Claude. Como máximo dos agentes a la vez para cuidar el plan.
const { Motor } = require('./motor');
const { usar, encargar, encargarPropio } = require('./herramientas');
const { vencer } = require('./flujo');
const { hoyReal } = require('./almacen');
const { planificar } = require('./plan');
const { encargarUna } = require('./contenido');
const { puede, opcionDe } = require('./opciones');
const { Pausa } = require('./claude');
const { reparto } = require('./comun');
// Se atiende primero a quien está más cerca de terminar una empresa.
const { equipoDe } = require('./agentes');
const turnos = (a) => { const l = equipoDe(a); return [...l.filter((x) => !x.propio).reverse(), ...l.filter((x) => x.propio)]; };
const horaReal = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const A_LA_VEZ = 2, INTENTOS = 3, DESCANSO = 20000, REINTENTO = 60000;

class MotorReal extends Motor {
  constructor(almacen, { alCambiar, cerebro, descanso = DESCANSO, hora = horaReal }) { super(almacen, { alCambiar }); this.cerebro = cerebro; this.descanso = descanso; this.hora = hora; this.vivas = new Map(); this.luego = new Map(); }
  recuperar() {
    this.avances.clear(); this.vivas = new Map();
    const n = this.a.hacer("UPDATE tarea SET estado='pendiente' WHERE estado='en_curso'").changes;
    if (n) this.a.evento('sistema', `Se ${n === 1 ? 'retoma 1 tarea' : `retoman ${n} tareas`} donde quedaron`);
  }
  /** Al encender (o al abrir la app encendida) primero se conecta con Claude; sin conexión no empieza ninguna tarea. */
  async conectar() {
    const { a } = this, c = this.cerebro.c, ac = this.enlace = new AbortController(); this.conexion = 'conectando'; this.alCambiar(); let error;
    try { await c.conectar?.(ac.signal); } catch (e) { error = e; }
    if (this.enlace !== ac || ac.signal.aborted || this.cerrado) return;
    this.conexion = error ? null : 'lista';
    const m = error && (error instanceof Pausa ? error.message : 'No se pudo conectar con Claude. Revisa tu internet.');
    if (m) a.guardar('espera', { motivo: m, hasta: Date.now() + REINTENTO, conexion: true });
    if (m !== this.avisado) a.evento('sistema', m || 'Conectado con tu Claude. El equipo empieza a trabajar'); this.avisado = m;
    this.alCambiar();
  }
  desconectar() { this.enlace?.abort(); this.enlace = null; this.conexion = null; this.avisado = null; }
  repartir(cuantas) { encargar(this.a, 'repartir', `Repartir la búsqueda de ${cuantas} empresas`, { datos: { grupos: reparto(this.a, cuantas) } }); }
  encender(si) {
    const { a } = this;
    a.tx(() => {
      if (!!a.leer('encendido') === si) return;
      a.guardar('encendido', si); a.guardar('espera', null);
      a.evento('sistema', si ? 'Oficina encendida' : 'Oficina apagada. El trabajo queda guardado');
      if (si) a.hacer("UPDATE tarea SET estado='pendiente', intentos=0 WHERE estado='fallida'");
    });
    this.desconectar(); if (!si) this.detener();
    this.luego.clear(); this.alCambiar();
  }
  detener() {
    for (const { ac } of this.vivas.values()) ac.abort();
    this.vivas.clear(); this.a.hacer("UPDATE tarea SET estado='pendiente' WHERE estado='en_curso'");
  }
  guardarAvances() {}
  paso() {
    const { a } = this, hoy = hoyReal();
    if (a.dia < hoy) { a.tx(() => { a.guardar('dia', hoy); vencer(a); }); this.alCambiar(); }
    if (!a.leer('encendido')) return;
    const espera = a.leer('espera');
    if (espera) { if (!espera.hasta || espera.hasta > Date.now()) return; a.guardar('espera', null); if (!espera.conexion) a.evento('sistema', 'El equipo vuelve al trabajo'); this.alCambiar(); }
    if (this.conexion !== 'lista') { if (!this.conexion) this.conectar(); return; }
    while (planificar(a, this, this.hora())) this.alCambiar();
    for (const { id: agente } of turnos(a)) {
      if (this.vivas.size >= A_LA_VEZ) break;
      if (this.vivas.has(agente)) continue;
      const t = a.todos("SELECT * FROM tarea WHERE agente=? AND estado='pendiente' ORDER BY id", agente).find((x) => (this.luego.get(x.id) || 0) < Date.now() && (!opcionDe(x) || puede(a, opcionDe(x))));
      if (!t) continue;
      a.hacer("UPDATE tarea SET estado='en_curso' WHERE id=?", t.id);
      const ac = new AbortController(); this.vivas.set(agente, { ac }); this.trabajar(t, agente, ac); this.alCambiar();
    }
  }
  async trabajar(t, agente, ac) {
    const { a } = this; let r, error;
    try { r = await this.cerebro.pensar(a, t, ac.signal); } catch (e) { error = e; }
    if (ac.signal.aborted || this.cerrado) return; // apagada: la tarea ya volvió a la cola
    this.vivas.delete(agente);
    try {
      if (error) throw error;
      a.tx(() => {
        // Si mientras tanto se canceló (por ejemplo, por una baja), el resultado se descarta.
        if (a.uno('SELECT estado FROM tarea WHERE id=?', t.id).estado !== 'en_curso') return;
        usar(a, agente, ...r);
        a.hacer("UPDATE tarea SET estado='hecha', terminada=? WHERE id=?", new Date().toISOString(), t.id);
      });
    } catch (e) {
      if (e instanceof Pausa) {
        a.hacer("UPDATE tarea SET estado='pendiente' WHERE id=? AND estado='en_curso'", t.id);
        if (!a.leer('espera')) { a.guardar('espera', { motivo: e.message, hasta: e.hasta || null }); a.evento('sistema', e.message); }
      } else {
        const agotada = t.intentos + 1 >= INTENTOS; this.luego.set(t.id, Date.now() + this.descanso);
        a.hacer("UPDATE tarea SET estado=?, intentos=intentos+1 WHERE id=? AND estado='en_curso'", agotada ? 'fallida' : 'pendiente', t.id);
        a.evento('fallo', `${t.titulo}: ${e.message}${agotada ? ' Se deja de intentar; al apagar y encender se prueba otra vez.' : ' Se intentará otra vez.'}`, { agente, empresa: t.empresa_id });
      }
    }
    this.alCambiar();
  }
  /** alGuardar(respuesta) se guarda junto con lo que hizo la Directora: una orden del panel nunca se hace dos veces. */
  async conversar(texto, { alGuardar } = {}) {
    const { a } = this; texto = String(texto || '').trim().slice(0, 1000);
    if (!texto || this.hablando) return { esperar: true };
    if (!alGuardar || this.repite !== texto) a.decir('tu', texto); this.repite = null; this.hablando = true; this.alCambiar();
    try {
      const r = await this.cerebro.conversar(a, texto); if (this.cerrado) return;
      a.tx(() => {
        if (r.accion === 'contenido' && !puede(a, 'contenido')) r.respuesta = 'Crear contenido está apagado en tu empresa o no está en tu plan.'; else if (r.accion === 'contenido') encargarUna(a, r.formato, r.tema, 'directora');
        if (r.accion === 'encargo' && !encargarPropio(a, r.agente, r.encargo, 'directora')) r.respuesta = 'No encuentro a ese agente. Dime su nombre como aparece en Equipo.';
        if (r.accion === 'enfoque') { a.guardar('enfoque', r.enfoque.slice(0, 200) || null); a.evento('orden', `Nuevo enfoque de búsqueda: ${r.enfoque || 'sin preferencia'}`, { agente: 'directora' }); }
        a.decir('directora', r.respuesta); alGuardar?.(r.respuesta);
      });
      if (r.accion === 'encender') this.encender(true); if (r.accion === 'apagar') this.encender(false);
    } catch (e) {
      if (this.cerrado) return;
      if (alGuardar && e instanceof Pausa) { this.repite = texto; return { esperar: true }; } // la orden se intenta más tarde
      a.decir('directora', `Ahora no puedo responder. ${e.message}`); return { error: e.message };
    } finally { this.hablando = false; if (!this.cerrado) this.alCambiar(); }
  }
  iniciar() { this.cerrado = false; super.iniciar(); }
  parar(cerrar) { clearInterval(this.reloj); this.desconectar(); this.detener(); if (cerrar) this.cerrado = true; }
}
module.exports = { MotorReal };
