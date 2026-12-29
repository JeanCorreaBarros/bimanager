import { clientes } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Cabecera, ESTADOS, Marca, Tabla, hace } from '../../../ui';
export const metadata = { title: 'Clientes' };
const uno = (v) => (typeof v === 'string' ? v : '');
export default async function P({ params, searchParams }) {
  const yo = await deEmpresa(params), s = await searchParams, f = { buscar: uno(s.buscar), estado: uno(s.estado), ciudad: uno(s.ciudad) }, { filas, ciudades } = await clientes(yo, f), filtra = f.buscar || f.estado || f.ciudad;
  return <><Cabecera titulo="Clientes" accion={<a className="boton-claro" href={`/e/${yo.codigo}/clientes/csv`}>Descargar lista</a>}>Todas las empresas encontradas y en qué va cada una.</Cabecera>
    <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_200px_auto]"><label className="flex flex-col gap-1.5"><span className="font-extrabold">Buscar</span><input className="campo" type="search" name="buscar" defaultValue={f.buscar} /></label>
      <label className="flex flex-col gap-1.5"><span className="font-extrabold">Estado</span><select className="campo" name="estado" defaultValue={f.estado}><option value="">Todos</option>{Object.entries(ESTADOS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></label>
      <label className="flex flex-col gap-1.5"><span className="font-extrabold">Ciudad</span><select className="campo" name="ciudad" defaultValue={f.ciudad}><option value="">Todas</option>{ciudades.map((c) => <option key={c}>{c}</option>)}</select></label><button className="boton-claro">Filtrar</button></form>
    <Tabla ancho="min-w-[900px]" vacio={!filas.length && (filtra ? 'Ninguna empresa coincide con esos filtros.' : 'Aquí aparecerán las empresas que encuentren los agentes.')} titulos={['Empresa', 'Ciudad', 'Estado', 'Último contacto', 'Lo que sigue', 'Aprobó']}>{filas.map((c, i) => <tr key={i}><th scope="row">{c.nombre}</th><td>{c.ciudad}</td><td><Marca tono={ESTADOS[c.estado][1]}>{ESTADOS[c.estado][0]}</Marca></td><td>{c.ultimo_contacto ? hace(c.ultimo_contacto) : 'Ninguno'}</td><td>{c.sigue || 'Nada pendiente'}</td><td>{c.aprobo || 'Pendiente'}</td></tr>)}</Tabla>{filas.length === 300 && <p className="text-gris">Se muestran las 300 más recientes. Usa los filtros o descarga la lista completa.</p>}</>;
}
