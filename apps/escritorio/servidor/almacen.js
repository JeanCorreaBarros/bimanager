'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { ErrorRegla, claveContacto, validarAjustes, TAMANO_PILOTO } = require('./reglas');
const iniciales = require('./ajustes-iniciales');

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS ajuste(clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS empresa(
  id INTEGER PRIMARY KEY, clave TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL, sector TEXT, web TEXT,
  estado TEXT NOT NULL DEFAULT 'encontrada', canal TEXT, contacto TEXT, contacto_clave TEXT,
  datos TEXT NOT NULL DEFAULT '[]', problemas TEXT NOT NULL DEFAULT '[]', puntuacion INTEGER, razones TEXT NOT NULL DEFAULT '[]',
  oferta TEXT, preparacion TEXT, motivo TEXT, creada TEXT NOT NULL, actualizada TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS empresa_contacto ON empresa(contacto_clave) WHERE contacto_clave <> '';
CREATE TABLE IF NOT EXISTS tarea(
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, agente TEXT NOT NULL, empresa_id INTEGER REFERENCES empresa(id), datos TEXT NOT NULL DEFAULT '{}',
  titulo TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'pendiente', avance INTEGER NOT NULL DEFAULT 0, duracion INTEGER NOT NULL,
  intentos INTEGER NOT NULL DEFAULT 0, creada TEXT NOT NULL, terminada TEXT);
CREATE INDEX IF NOT EXISTS tarea_cola ON tarea(estado, agente, id);
CREATE TABLE IF NOT EXISTS pieza(
  id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, empresa_id INTEGER REFERENCES empresa(id), numero INTEGER NOT NULL DEFAULT 0, canal TEXT,
  asunto TEXT, cuerpo TEXT NOT NULL, variante TEXT, estado TEXT NOT NULL DEFAULT 'en_revision', notas TEXT,
  creada TEXT NOT NULL, aprobada_en TEXT, salida_en TEXT, dia_salida TEXT, respuesta TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS pieza_unica ON pieza(empresa_id, tipo, numero) WHERE estado <> 'rechazada' AND empresa_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS evento(id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL, agente TEXT, para TEXT, empresa_id INTEGER, texto TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS evento_empresa ON evento(empresa_id, id);
CREATE TABLE IF NOT EXISTS nota(id INTEGER PRIMARY KEY, empresa_id INTEGER NOT NULL REFERENCES empresa(id), fecha TEXT NOT NULL, texto TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS exclusion(clave TEXT PRIMARY KEY, nombre TEXT, motivo TEXT NOT NULL, fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cita(id INTEGER PRIMARY KEY, tipo TEXT NOT NULL, dia TEXT NOT NULL, hora TEXT, titulo TEXT NOT NULL, empresa_id INTEGER, estado TEXT NOT NULL DEFAULT 'pendiente');
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, de TEXT NOT NULL, texto TEXT NOT NULL, fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS consumo(id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, dia TEXT NOT NULL, agente TEXT NOT NULL, tarea INTEGER, titulo TEXT NOT NULL, entrada INTEGER NOT NULL, salida INTEGER NOT NULL, memoria INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS consumo_dia ON consumo(dia, agente);
CREATE INDEX IF NOT EXISTS consumo_tarea ON consumo(tarea);

-- Cinturones de seguridad: se cumplen aunque falle el resto del código.
CREATE TRIGGER IF NOT EXISTS exclusion_permanente BEFORE DELETE ON exclusion BEGIN SELECT RAISE(ABORT, 'La lista de exclusión es permanente'); END;
CREATE TRIGGER IF NOT EXISTS exclusion_fija BEFORE UPDATE ON exclusion BEGIN SELECT RAISE(ABORT, 'La lista de exclusión es permanente'); END;
CREATE TRIGGER IF NOT EXISTS sin_aprobar_no_sale BEFORE UPDATE OF estado, salida_en ON pieza
  WHEN (NEW.estado = 'enviada' OR NEW.salida_en IS NOT NULL) AND NEW.aprobada_en IS NULL
  BEGIN SELECT RAISE(ABORT, 'Falta la aprobación'); END;
CREATE TRIGGER IF NOT EXISTS nace_sin_aprobar BEFORE INSERT ON pieza
  WHEN NEW.aprobada_en IS NOT NULL OR NEW.salida_en IS NOT NULL OR NEW.estado <> 'en_revision'
  BEGIN SELECT RAISE(ABORT, 'Una pieza nueva siempre pasa por revisión'); END;
DROP TRIGGER IF EXISTS tope_piloto;
CREATE TRIGGER tope_piloto BEFORE INSERT ON empresa WHEN (SELECT COUNT(*) FROM empresa) >= COALESCE((SELECT CAST(valor AS INTEGER) FROM ajuste WHERE clave='tope'), ${TAMANO_PILOTO})
  BEGIN SELECT RAISE(ABORT, 'Ya se llegó al máximo de empresas'); END;
`;

const sumarDias = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const hoyReal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

class Almacen {
  /** carpeta = null crea una base en memoria (pruebas). */
  constructor(carpeta, nombre = 'demo') {
    this.carpeta = carpeta; this.nombre = nombre;
    if (carpeta) fs.mkdirSync(path.join(carpeta, 'copias'), { recursive: true });
    this.ruta = carpeta ? path.join(carpeta, `${nombre}.sqlite`) : ':memory:';
    this.abrir();
  }
  abrir() {
    this.db = new DatabaseSync(this.ruta);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;' + ESQUEMA);
    const columnas = this.db.prepare('PRAGMA table_info(pieza)').all().map((x) => x.name);
    for (const c of ['video', 'archivo']) if (!columnas.includes(c)) this.db.exec(`ALTER TABLE pieza ADD COLUMN ${c} TEXT`);
    this.cache = new Map(); this.nivel = 0;
    if (!this.leer('dia')) this.guardar('dia', hoyReal());
  }
  cerrar() { this.db.close(); }
  q(sql) { let s = this.cache.get(sql); if (!s) this.cache.set(sql, s = this.db.prepare(sql)); return s; }
  uno(sql, ...p) { return this.q(sql).get(...p); }
  todos(sql, ...p) { return this.q(sql).all(...p); }
  hacer(sql, ...p) { return this.q(sql).run(...p); }
  /** Todo o nada: si algo falla a mitad, no queda nada a medias. */
  tx(fn) {
    if (this.nivel) return fn();
    this.db.exec('BEGIN IMMEDIATE'); this.nivel = 1;
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; } finally { this.nivel = 0; }
  }
  leer(clave) { const f = this.uno('SELECT valor FROM ajuste WHERE clave=?', clave); return f && JSON.parse(f.valor); }
  guardar(clave, valor) { this.hacer('INSERT INTO ajuste VALUES(?,?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor', clave, JSON.stringify(valor)); }
  /** Máximo de empresas. Sube con el botón de la persona (aprobacion.js) o con la meta diaria que ella puso (plan.js). */
  get tope() { return this.leer('tope') || TAMANO_PILOTO; }
  get dia() { return this.leer('dia'); }

  rutaAjustes() { return path.join(this.carpeta, 'ajustes.json'); }
  get ajustes() {
    if (!this._ajustes) {
      this._ajustes = structuredClone(iniciales);
      if (this.carpeta && fs.existsSync(this.rutaAjustes())) this._ajustes = validarAjustes(JSON.parse(fs.readFileSync(this.rutaAjustes(), 'utf8')));
    }
    return this._ajustes;
  }
  guardarAjustes(nuevos) {
    const a = validarAjustes(nuevos);
    if (this.carpeta) {
      const tmp = this.rutaAjustes() + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(a, null, 2)); fs.renameSync(tmp, this.rutaAjustes());
    }
    return (this._ajustes = a);
  }

  evento(tipo, texto, { agente = null, para = null, empresa = null } = {}) {
    this.hacer('INSERT INTO evento(fecha,dia,tipo,agente,para,empresa_id,texto) VALUES(?,?,?,?,?,?,?)', new Date().toISOString(), this.dia, tipo, agente, para, empresa, texto);
  }
  decir(de, texto) { this.hacer('INSERT INTO chat(de,texto,fecha) VALUES(?,?,?)', de, texto, new Date().toISOString()); }
  empresa(id) {
    const e = this.uno('SELECT * FROM empresa WHERE id=?', id);
    if (!e) throw new ErrorRegla('Esa empresa no existe.', 404);
    for (const k of ['datos', 'problemas', 'razones', 'oferta', 'preparacion']) e[k] = e[k] ? JSON.parse(e[k]) : null;
    return e;
  }
  mover(id, estado, motivo = null) { this.hacer('UPDATE empresa SET estado=?, motivo=COALESCE(?,motivo), actualizada=? WHERE id=?', estado, motivo, new Date().toISOString(), id); }
  cita(tipo, dia, titulo, empresa = null, hora = null) { this.hacer('INSERT INTO cita(tipo,dia,hora,titulo,empresa_id) VALUES(?,?,?,?,?)', tipo, dia, hora, titulo, empresa); }

  /** Lo que sabe el panel de los otros computadores de la empresa. Llega como huellas: aquí no hay datos de contacto ajenos. */
  huella(clave) { return crypto.createHash('sha256').update(`${this.leer('panel:codigo') || ''}:${clave}`).digest('hex'); }
  ajeno(...claves) { const m = this.leer('panel:ajenos'); if (!m) return null; let r = null; for (const c of claves) if (c) { const v = m[this.huella(c)]; if (v === 1) return 'baja'; if (v === 0) r = 'otro'; } return r; }
  estaExcluido(e) { return !!this.uno('SELECT 1 x FROM exclusion WHERE clave IN (?,?)', e.contacto_clave || '-', claveContacto(e.web) || '-') || this.ajeno(e.contacto_clave, claveContacto(e.web)) === 'baja'; }
  excluir(id, motivo) {
    const e = this.empresa(id);
    for (const clave of new Set([e.contacto_clave, claveContacto(e.web)])) if (clave) this.hacer('INSERT OR IGNORE INTO exclusion VALUES(?,?,?,?)', clave, e.nombre, motivo, this.dia);
    this.cancelarTrabajo(id);
    this.mover(id, 'excluida', motivo);
    this.evento('exclusion', `${e.nombre} pasa a la lista de exclusión: ${motivo}`, { empresa: id });
  }
  /** Nada pendiente sobrevive cuando una empresa sale del embudo. */
  cancelarTrabajo(id) {
    this.hacer("UPDATE tarea SET estado='cancelada' WHERE empresa_id=? AND estado IN ('pendiente','en_curso')", id);
    this.hacer("UPDATE pieza SET estado='rechazada' WHERE empresa_id=? AND (estado IN ('en_revision','devuelta','por_aprobar') OR (estado IN ('aprobada','enviando') AND tipo IN ('mensaje','propuesta')))", id);
    this.hacer("UPDATE cita SET estado='cancelada' WHERE empresa_id=? AND estado='pendiente'", id);
  }

  copiaDeSeguridad() {
    if (!this.carpeta) return null;
    const carpeta = path.join(this.carpeta, 'copias');
    const sello = new Date().toISOString().replace(/[:.]/g, '-');
    const destino = path.join(carpeta, `${this.nombre}-${sello}.sqlite`);
    this.db.prepare('VACUUM INTO ?').run(destino);
    fs.writeFileSync(path.join(carpeta, `ajustes-${sello}.json`), JSON.stringify(this.ajustes, null, 2));
    for (const pref of [this.nombre + '-', 'ajustes-']) fs.readdirSync(carpeta).filter((f) => f.startsWith(pref)).sort().slice(0, -14).forEach((f) => fs.unlinkSync(path.join(carpeta, f)));
    return destino;
  }
  copiaDiaria() {
    if (!this.carpeta) return;
    if (!fs.readdirSync(path.join(this.carpeta, 'copias')).some((f) => f.startsWith(`${this.nombre}-${new Date().toISOString().slice(0, 10)}`))) this.copiaDeSeguridad();
  }
  csv() {
    const celda = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const filas = this.todos('SELECT id FROM empresa ORDER BY id').map(({ id }) => {
      const e = this.empresa(id);
      return [e.nombre, e.sector, e.web, e.estado, e.puntuacion ?? 'sin confirmar', e.canal, e.contacto, e.problemas.map((p) => p.texto).join(' | '), e.oferta?.servicio, e.datos.map((d) => `${d.campo}: ${d.fuente}`).join(' | '), e.motivo, e.actualizada];
    });
    return '\ufeff' + [['Empresa', 'Sector', 'Web', 'Estado', 'Puntuación', 'Canal', 'Contacto', 'Problemas', 'Servicio', 'Fuentes', 'Motivo', 'Actualizada'], ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
  }
  /** Solo existe para la base demo: la real no se puede borrar desde la app. */
  reiniciarDemo() {
    if (this.nombre !== 'demo') throw new ErrorRegla('Solo se puede reiniciar el modo demo.');
    this.cerrar();
    if (this.carpeta) for (const s of ['', '-wal', '-shm']) fs.rmSync(this.ruta + s, { force: true });
    this.abrir();
  }
}
module.exports = { Almacen, sumarDias, hoyReal };
