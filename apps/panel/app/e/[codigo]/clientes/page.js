import { clientes, piezas } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Tablero } from '../../../cliente';
import { DeCliente } from '../../../detalles';
import { Cabecera, ESTADOS, hace } from '../../../ui';
export const metadata = { title: 'Clientes' };
const GRUPO = { por_contactar: 'nuevas', contactada: 'proceso', respondio: 'proceso', con_reunion: 'reunion', ganada: 'reunion' };
export default async function P({ params, searchParams }) {
  const yo = await deEmpresa(params), b = (await searchParams).buscar, buscar = typeof b === 'string' ? b : '', [l, lp] = await Promise.all([clientes(yo, { buscar }), piezas(yo)]), unicos = (k) => [...new Set(l.map((c) => c[k]))].sort((a, z) => a.localeCompare(z, 'es'));
  return <><Cabecera titulo="Clientes" accion={<a className="boton-claro" href={`/e/${yo.codigo}/clientes/csv`}>Descargar lista</a>}>Todas las empresas encontradas y en qué va cada una.</Cabecera>
    <Tablero titulo="Empresas" buscar="Buscar empresa" filtros={[{ id: 'ciudad', texto: 'Todas las ciudades', opciones: unicos('ciudad') }, { id: 'estado', texto: 'Todos los estados', opciones: [...new Set(l.map((c) => ESTADOS[c.estado][0]))] }]} pestanas={[['todas', 'Todas'], ['nuevas', 'Por contactar'], ['proceso', 'En proceso'], ['reunion', 'Reunión o ganada']]} vacio={{ todas: 'Aquí aparecerán las empresas que encuentren los agentes.' }}
      filas={l.map((c) => ({ id: String(c.id), titulo: c.nombre, sub: `${c.ciudad}${c.ultimo_contacto ? `, ${hace(c.ultimo_contacto).toLowerCase()}` : ''}`, busca: `${c.sector} ${c.sigue}`, tab: ['todas', GRUPO[c.estado]].filter(Boolean), f: { ciudad: c.ciudad, estado: ESTADOS[c.estado][0] }, marca: ESTADOS[c.estado] }))} detalles={Object.fromEntries(l.map((c) => [String(c.id), <DeCliente key="d" c={c} piezas={lp.filter((p) => p.cliente_externo === c.externo)} />]))} />
    {(l.length === 500 || buscar) && <form className="caja sm:flex-row sm:items-end"><label className="flex flex-1 flex-col gap-1.5"><span className="font-bold">Buscar entre todas</span><input className="campo" name="buscar" defaultValue={buscar} /><span className="text-sm text-niebla">Arriba se ven las 500 más recientes.</span></label><button className="boton">Buscar</button></form>}</>;
}
