import { ordenes } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { ordenar } from '../../../acciones';
import { Formulario, Refrescar, Tablero } from '../../../cliente';
import { DeOrden } from '../../../detalles';
import { Cabecera, E_ORDEN, hace } from '../../../ui';
export const metadata = { title: 'Órdenes' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await ordenes(yo), manda = puede(yo.rol, 'ordenar');
  return <><Refrescar /><Cabecera titulo="Órdenes">Los agentes las hacen una por una, en el orden en que llegan.</Cabecera>
    {manda && <section className="caja"><Formulario accion={ordenar} boton="Enviar orden"><label className="flex flex-col gap-1.5"><span className="font-bold">Nueva orden</span><textarea name="texto" required minLength={3} maxLength={1000} rows={2} placeholder="Por ejemplo: prepara un reel sobre facturación" className="campo" /></label></Formulario></section>}
    <Tablero titulo="Historial" buscar="Buscar una orden" pestanas={[['todas', 'Todas'], ['vivas', 'En la fila'], ['listas', 'Terminadas']]} vacio={{ todas: 'Todavía no hay órdenes.', vivas: 'No hay órdenes en la fila.' }} filas={l.map((o) => ({ id: String(o.id), ini: o.pedida_por, titulo: o.texto, sub: `${o.pedida_por}, ${hace(o.creada).toLowerCase()}`, tab: ['todas', ['hecha', 'fallo'].includes(o.estado) ? 'listas' : 'vivas'], marca: E_ORDEN[o.estado] }))} detalles={Object.fromEntries(l.map((o) => [String(o.id), <DeOrden key="d" o={o} manda={manda} />]))} /></>;
}
