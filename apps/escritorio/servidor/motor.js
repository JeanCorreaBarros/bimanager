'use strict';
// Lleva la cola de tareas. Todo su estado está en la base, así que un corte no pierde trabajo.
const EQUIPO = require('./agentes');
const { usar, encargar } = require('./herramientas');
const demo = require('./demo');
const GUARDAR_CADA = 1500, MAX_INTENTOS = 3;

class Motor {
  constructor(almacen, { alCambiar = () => {}, pensar = demo.pensar } = {}) {
    this.a = almacen; this.alCambiar = alCambiar; this.pensar = pensar; this.avances = new Map(); this.sinGuardar = 0;
    this.recuperar();
  }
  recuperar() {
    this.avances.clear();
    const n = this.a.todos("SELECT id,avance FROM tarea WHERE estado='en_curso'");
    for (const t of n) this.avances.set(t.id, t.avance);
    if (n.length) this.a.evento('sistema', `Se retoman ${n.length === 1 ? '1 tarea' : n.length + ' tareas'} donde quedaron`);
  }
  encender(si) {
    const { a } = this;
    a.tx(() => {
      if (!!a.leer('encendido') === si) return;
      a.guardar('encendido', si);
      a.evento('sistema', si ? 'Oficina encendida' : 'Oficina apagada. El trabajo queda guardado');
      if (si && !a.leer('repartido')) { a.guardar('repartido', true); encargar(a, 'repartir', 'Repartir el piloto de 10 empresas'); }
    });
    if (!si) this.guardarAvances();
    this.alCambiar();
  }
  guardarAvances() {
    this.sinGuardar = 0;
    if (this.avances.size) this.a.tx(() => { for (const [id, v] of this.avances) this.a.hacer("UPDATE tarea SET avance=? WHERE id=? AND estado='en_curso'", Math.round(v), id); });
  }
  paso(ms) {
    const { a } = this;
    if (!a.leer('encendido')) return;
    let cambio = false;
    for (const { id: agente } of EQUIPO) {
      const t = a.uno("SELECT * FROM tarea WHERE agente=? AND estado IN ('en_curso','pendiente') ORDER BY estado='pendiente', id LIMIT 1", agente);
      if (!t) continue;
      if (t.estado === 'pendiente') { a.hacer("UPDATE tarea SET estado='en_curso' WHERE id=?", t.id); this.avances.set(t.id, t.avance); cambio = true; continue; }
      const v = (this.avances.get(t.id) ?? t.avance) + ms;
      this.avances.set(t.id, v);
      if (v >= t.duracion) { this.terminar(t); cambio = true; }
    }
    if ((this.sinGuardar += ms) >= GUARDAR_CADA) this.guardarAvances();
    if (cambio) this.alCambiar();
  }
  terminar(t) {
    const { a } = this;
    this.avances.delete(t.id);
    try {
      a.tx(() => { // el resultado y el "hecha" se guardan juntos: nunca se repite ni se pierde
        const [herramienta, args] = this.pensar(a, t);
        usar(a, t.agente, herramienta, args);
        a.hacer("UPDATE tarea SET estado='hecha', avance=duracion, terminada=? WHERE id=? AND estado='en_curso'", new Date().toISOString(), t.id);
      });
    } catch (e) {
      const agotada = t.intentos + 1 >= MAX_INTENTOS;
      a.hacer('UPDATE tarea SET estado=?, intentos=intentos+1, avance=0 WHERE id=?', agotada ? 'fallida' : 'pendiente', t.id);
      a.evento('fallo', `${t.titulo}: ${e.message}${agotada ? ' Se deja de intentar.' : ' Se intentará otra vez.'}`, { agente: t.agente, empresa: t.empresa_id });
    }
  }
  iniciar() {
    let antes = Date.now();
    this.reloj = setInterval(() => { const ya = Date.now(); const ms = Math.min(ya - antes, 1000); antes = ya; try { this.paso(ms); } catch (e) { console.error('Error del motor:', e); } }, 250);
  }
  parar() { clearInterval(this.reloj); this.guardarAvances(); }
}
module.exports = { Motor };
