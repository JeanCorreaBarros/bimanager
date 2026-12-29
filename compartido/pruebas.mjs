import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DESTINOS, archivos } from './copiar.mjs';
import { OPCIONES, guia } from './oficina/guia.js';
import { RECORRIDOS } from './oficina/recorridos.js';
import { agregar, agregarPiso, agregarSala, camino, conPuestos, EQUIPO, equipoCon, mapaDe, medidas, MUEBLES, oficinaBase, plantilla, PLANTILLAS, recorrido, revisarOficina, SALAS, sentar, sinPaso, sitiosDe } from './oficina/modelo.js';

const claves = EQUIPO.map((a) => a.clave), limpio = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

test('las copias de cada app son iguales a la oficina compartida', () => {
  for (const d of DESTINOS) {
    assert.deepEqual(fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(d, path.join(x.parentPath, x.name)).replace(/\\/g, '/')).sort(), archivos(), `Falta: node compartido/copiar.mjs (${d})`);
    for (const f of archivos()) if (f.endsWith('.webp')) assert.ok(fs.readFileSync(path.join(d, f)).equals(fs.readFileSync(path.join(import.meta.dirname, 'oficina', f))), f); else assert.equal(limpio(path.join(d, f)), limpio(path.join(import.meta.dirname, 'oficina', f)), `${f}: ejecuta node compartido/copiar.mjs`);
  }
});

test('cada recorrido de la guía existe, tiene su imagen y sus zonas caben en la pantalla', () => {
  const usadas = new Set(), plan = { nombre: 'X', equipos: 1, usuarios: 1, agentes: 1, trabajan: 1 };
  for (const en of ['maestro', 'panel', 'app']) { const g = guia({ en, plan, rol: 'dueno' }), ids = g.grupos.flatMap((x) => x.temas.map((t) => t.id)); assert.equal(new Set(ids).size, ids.length);
  if (en === 'app') { assert.doesNotMatch(JSON.stringify(g), /[Ee]l panel/, 'la app solo documenta la app'); assert.ok(!ids.some((x) => ['logo', 'usuarios', 'equipos', 'oficina', 'opciones', 'instalar', 'flujo'].includes(x))); } if (en === 'panel') { assert.doesNotMatch(JSON.stringify(g), /Mis sitios|Mi PC|barrita/, 'el panel solo documenta el panel'); assert.ok(!ids.some((x) => ['ensenar', 'contenido', 'voz', 'carpetas', 'navegador'].includes(x))); }
  for (const [id, l] of Object.entries(RECORRIDOS[en])) { assert.ok(ids.includes(id), id); for (const [img, x, y, w, h, texto] of l) { usadas.add(`guia/${img}.webp`); assert.ok(archivos().includes(`guia/${img}.webp`), img); assert.ok(w >= 0 && h >= 0 && x + w <= 101 && y + h <= 101, `${id}: ${img}`); assert.ok(texto.length > 10 && texto.length < 140); } } }
  assert.deepEqual(archivos().filter((f) => f.startsWith('guia/')).sort(), [...usadas].sort()); assert.ok(OPCIONES.length > 5);
});

test('cada plantilla cabe, da un puesto a los nueve agentes y une sus pisos', () => {
  for (const clave of Object.keys(PLANTILLAS)) {
    const o = conPuestos(plantilla(clave), claves); assert.equal(revisarOficina(o), '', clave); assert.deepEqual(sinPaso(o), [], clave);
    for (const c of claves) assert.equal(o.pisos.flatMap((p) => p.muebles).filter((m) => m.agente === c).length, 1, `${clave}: ${c}`);
  }
});

test('en cada plantilla se llega caminando a todos los puestos, baños y salas', () => {
  for (const clave of Object.keys(PLANTILLAS)) {
    const o = conPuestos(plantilla(clave), claves), mapas = o.pisos.map(mapaDe);
    o.pisos.forEach((p, piso) => {
      const metas = [...p.muebles.filter((m) => m.tipo !== 'reunion').flatMap((m) => sitiosDe(m).sitios.map((s) => [m.tipo, s])), ...p.salas.map((s) => [s.nombre, { x: s.x + s.ancho / 2, y: s.y + s.fondo - 0.25 }])]; if (!metas.length) return;
      for (const [quien, s] of metas.slice(1)) { const r = camino(mapas[piso], metas[0][1], s), corto = Math.hypot(metas[0][1].x - s.x, metas[0][1].y - s.y) < 1.2; assert.ok(corto || r.length > 1, `${clave}, ${p.nombre}: no hay paso hasta ${quien} (${s.x}, ${s.y})`); }
    });
  }
});

test('se cambia de piso por el ascensor o piso a piso por la escalera', () => {
  const saltos = (o, b) => recorrido(o, o.pisos.map(mapaDe), { x: 1, y: 9, piso: 0 }, { x: 10, y: 5, piso: b }).filter((p) => p.piso != null).map((p) => p.piso), t = plantilla('trespisos');
  assert.deepEqual(saltos(t, 2), [2]); const sin = { pisos: t.pisos.map((p) => ({ ...p, muebles: p.muebles.filter((m) => m.tipo !== 'ascensor') })) }; assert.deepEqual(saltos(sin, 2), [1, 2]);
  const roto = { pisos: sin.pisos.map((p, i) => (i === 1 ? { ...p, muebles: p.muebles.filter((m) => m.tipo !== 'escalera') } : p)) }; assert.deepEqual(sinPaso(roto), ['Piso 2', 'Piso 3']);
  let e = oficinaBase(); for (const n of [2, 3, 4, 5]) { e = agregarPiso(e); assert.equal(e.pisos.length, n); assert.equal(revisarOficina(e), ''); assert.deepEqual(sinPaso(e), []); } assert.equal(agregarPiso(e), null);
});

test('un agente nuevo recibe puesto, quien sale lo deja libre y dos pueden cambiarse entre pisos', () => {
  const quienes = (e) => e.pisos.flatMap((p) => p.muebles.map((m) => m.agente).filter(Boolean)), o = conPuestos(plantilla('trespisos'), [...claves, 'pnuevo']); assert.equal(quienes(o).filter((c) => c === 'pnuevo').length, 1);
  assert.equal(quienes(conPuestos(o, claves)).includes('pnuevo'), false);
  const m = o.pisos[2].muebles.find((x) => x.agente === 'directora'), otro = o.pisos[0].muebles.find((x) => x.agente), s = sentar(o, 2, m.id, otro.agente);
  assert.equal(s.pisos[2].muebles.find((x) => x.id === m.id).agente, otro.agente); assert.equal(s.pisos[0].muebles.find((x) => x.id === otro.id).agente, 'directora'); assert.equal(revisarOficina(s), '');
  assert.equal(equipoCon([{ clave: 'pnuevo', nombre: 'Nuevo', oficio: 'x', color: '#5fa845', figura: 'gato', accesorio: 'nada', propio: true }]).length, 10);
});

test('cada sala lista se agrega amueblada en un sitio sin muebles', () => {
  for (const tipo of Object.keys(SALAS)) {
    const antes = { ...oficinaBase().pisos[0], ancho: 22 }, o = agregarSala(antes, tipo), n = o.salas.at(-1); assert.equal(revisarOficina({ pisos: [o] }), '', tipo); assert.equal(o.muebles.length, antes.muebles.length + SALAS[tipo][5].length);
    assert.equal(antes.muebles.some((m) => m.x < n.x + n.ancho && n.x < m.x + medidas(m).w && m.y < n.y + n.fondo && n.y < m.y + medidas(m).h), false, tipo);
  }
});

test('no se guarda una oficina con muebles encimados, fuera o atravesando una pared', () => {
  const o = oficinaBase().pisos[0], con = (m) => ({ pisos: [{ ...o, muebles: [...o.muebles, { id: 'z', giro: 0, ...m }] }] }), e = o.muebles.find((m) => m.tipo === 'escritorio');
  assert.match(revisarOficina(con({ tipo: 'escritorio', x: e.x, y: e.y })), /Choca/); assert.match(revisarOficina(con({ tipo: 'planta', x: o.ancho, y: 0 })), /se sale/i); assert.match(revisarOficina(con({ tipo: 'alfombra', x: 3.5, y: 0 })), /pared/);
  assert.equal(revisarOficina({ pisos: [agregar(o, 'planta')] }), ''); assert.notEqual(revisarOficina({ pisos: [] }), ''); assert.ok(Object.values(MUEBLES).every((m) => m.nombre));
});
test('cada cambio de piso dice por dónde: ascensor, o escalera para quien prefiere andar', () => {
  const t = plantilla('trespisos'), por = (b, andando) => recorrido(t, t.pisos.map(mapaDe), { x: 1, y: 9, piso: 0 }, { x: 10, y: 5, piso: b }, andando).filter((p) => p.piso != null).map((p) => p.por.map((m) => m.tipo).join());
  assert.deepEqual(por(1), ['ascensor,ascensor']); assert.deepEqual(por(1, true), ['escalera,escalera']); assert.deepEqual(por(2, true), ['ascensor,ascensor']);
});
