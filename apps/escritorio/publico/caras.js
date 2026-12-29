// Los personajes del equipo, para las listas y los videos.
import { EQUIPO } from '/oficina/modelo.js';
import { retrato as dibujar } from '/oficina/oficina.js';
const base = new Map(EQUIPO.map((a) => [a.clave, a])), caras = new Map();
/** Retrato de uno de los nueve, para los videos. Se dibuja una sola vez. */
export function retrato(clave) { if (!caras.has(clave)) caras.set(clave, dibujar(base.get(clave), { px: 512 })); return caras.get(clave); }
