import { piezas } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { Refrescar, Tablero } from '../../../cliente';
import { DePieza } from '../../../detalles';
import { Cabecera, E_PIEZA, hace } from '../../../ui';
export const metadata = { title: 'Aprobar' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await piezas(yo), manda = puede(yo.rol, 'aprobar');
  return <><Refrescar /><Cabecera titulo="Aprobar">Nada sale sin que alguien con permiso lo apruebe. Queda anotado quién fue.</Cabecera>
    <Tablero titulo="Mensajes y contenido" buscar="Buscar" filtros={[{ id: 'tipo', texto: 'Todo', opciones: ['Mensajes', 'Contenido'] }]} pestanas={[['por_aprobar', 'Por aprobar'], ['aprobada', 'Aprobadas'], ['enviada', 'Enviadas'], ['rechazada', 'Rechazadas']]} vacio={{ por_aprobar: 'No hay nada por revisar.' }}
      filas={l.map((p) => ({ id: String(p.id), titulo: p.titulo, sub: p.decidida_por ? `${p.decidida_por}, ${hace(p.decidida_en).toLowerCase()}` : p.detalle, busca: `${p.asunto} ${p.cliente || ''}`, tab: [p.estado], f: { tipo: p.tipo === 'mensaje' ? 'Mensajes' : 'Contenido' }, marca: p.estado === 'por_aprobar' ? [p.tipo === 'mensaje' ? 'Mensaje' : 'Contenido', 'neutro'] : E_PIEZA[p.estado] }))} detalles={Object.fromEntries(l.map((p) => [String(p.id), <DePieza key="d" p={p} manda={manda} />]))} /></>;
}
