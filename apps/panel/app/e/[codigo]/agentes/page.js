import { oficina } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Marca, Refrescar, Tablero } from '../../../cliente';
import { DeAgente, E_AGENTE, Linea } from '../../../detalles';
import { Cabecera, encendido, hace } from '../../../ui';
export const metadata = { title: 'Agentes' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), o = await oficina(yo), on = encendido(o.equipo?.visto);
  return <><Refrescar cada={8} /><Cabecera titulo="Agentes" accion={<Marca tono={on ? 'ok' : 'neutro'}>{on ? 'En vivo' : `Última señal: ${hace(o.equipo?.visto).toLowerCase()}`}</Marca>}>Qué hace cada uno en el computador que trabaja.</Cabecera>
    <Tablero titulo="La oficina" pestanas={[['todos', 'Todos'], ['trabajando', 'Trabajando'], ['libre', 'Libres']]} vacio={{ todos: 'Los agentes aparecerán cuando la app de escritorio se conecte al panel.' }} filas={o.agentes.map((a) => ({ id: a.clave, titulo: a.nombre, sub: a.estado === 'trabajando' ? a.tarea : a.oficio, tab: ['todos', a.estado === 'trabajando' ? 'trabajando' : 'libre'], marca: E_AGENTE(a, on) }))} detalles={Object.fromEntries(o.agentes.map((a) => [a.clave, <DeAgente key="d" a={a} on={on} eventos={o.actividad.filter((e) => e.agente === a.nombre).slice(0, 8)} />]))} />
    <section className="caja"><h2>Actividad</h2>{o.actividad.length ? <Linea l={o.actividad.slice(0, 20)} quien /> : <p className="text-niebla">Todavía no hay actividad.</p>}</section></>;
}
