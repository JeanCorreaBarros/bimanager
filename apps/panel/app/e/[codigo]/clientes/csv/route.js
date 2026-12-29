import { clientes } from '../../../../../lib/negocio.js';
import { quien } from '../../../../../lib/sesion.js';
import { ESTADOS } from '../../../../ui';
// Las celdas que empiezan como fórmula se neutralizan para que Excel no las ejecute.
const celda = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export async function GET(_, { params }) {
  const yo = await quien(); if (!yo || (await params).codigo !== yo.codigo) return new Response('No encontrado', { status: 404 });
  const { filas } = await clientes(yo, {}, true), dia = (f) => (f ? new Date(f).toISOString().slice(0, 10) : '');
  const t = '\ufeff' + [['Empresa', 'Sector', 'Ciudad', 'Estado', 'Último contacto', 'Lo que sigue', 'Aprobó'], ...filas.map((c) => [c.nombre, c.sector, c.ciudad, ESTADOS[c.estado][0], dia(c.ultimo_contacto), c.sigue, c.aprobo])].map((f) => f.map(celda).join(';')).join('\r\n');
  return new Response(t, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="clientes-${yo.codigo}.csv"`, 'Cache-Control': 'no-store' } });
}
