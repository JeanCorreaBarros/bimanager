import Link from 'next/link';
import { oficina, ordenes, piezas } from '../../../lib/negocio.js';
import { deEmpresa } from '../../../lib/sesion.js';
import { puede } from '../../../lib/permisos.js';
import { ordenar } from '../../acciones';
import { Formulario, Marca, Refrescar, Tablero } from '../../cliente';
import { DeAgente, DeOrden, DePieza, E_AGENTE } from '../../detalles';
import { Cabecera, Cifra, Conexion, E_ORDEN, encendido, hace } from '../../ui';
export const metadata = { title: 'Inicio' };
const M = [['nuevas', 'Empresas nuevas'], ['mensajes', 'Mensajes enviados'], ['reels', 'Reels publicados'], ['reuniones', 'Reuniones de la semana']];
export default async function P({ params }) {
  const yo = await deEmpresa(params), [o, lo, lp] = await Promise.all([oficina(yo), ordenes(yo), piezas(yo)]), manda = puede(yo.rol, 'ordenar'), k = o.equipo, on = encendido(k?.visto), r = o.resumen;
  const pend = lp.filter((p) => p.estado === 'por_aprobar'), vivas = lo.filter((x) => ['en_espera', 'trabajando'].includes(x.estado)), ocupados = o.agentes.filter((a) => a.estado === 'trabajando');
  const filas = [...pend.map((p) => ({ id: `p${p.id}`, titulo: p.titulo, sub: p.detalle, tab: ['aprobar'], marca: p.tipo === 'mensaje' ? ['Mensaje', 'neutro'] : ['Contenido', 'neutro'] })), ...vivas.map((x) => ({ id: `o${x.id}`, titulo: x.texto, sub: `${x.pedida_por}, ${hace(x.creada).toLowerCase()}`, tab: ['ordenes'], marca: E_ORDEN[x.estado] })), ...ocupados.map((a) => ({ id: `a${a.clave}`, titulo: a.nombre, sub: a.tarea, tab: ['agentes'], marca: E_AGENTE(a, on) }))];
  const detalles = Object.fromEntries([...pend.map((p) => [`p${p.id}`, <DePieza key="d" p={p} manda={puede(yo.rol, 'aprobar')} />]), ...vivas.map((x) => [`o${x.id}`, <DeOrden key="d" o={x} manda={manda} />]), ...ocupados.map((a) => [`a${a.clave}`, <DeAgente key="d" a={a} on={on} eventos={o.actividad.filter((e) => e.agente === a.nombre).slice(0, 6)} />])]);
  return <><Refrescar /><Cabecera titulo={`Hoy en ${yo.empresa}`} accion={<Marca tono={on ? 'ok' : 'neutro'}>{!k ? 'Falta instalar la app' : on ? (o.trabajan.length > 1 ? `${o.trabajan.filter((x) => encendido(x.visto)).length} de ${o.trabajan.length} computadores encendidos` : `${k.nombre}: encendido`) : `${k.nombre}: apagado`}</Marca>} />
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]"><section aria-label="Avance del día" className="caja justify-between gap-6"><div className="grid grid-cols-2 items-end gap-6 md:grid-cols-4">{M.map(([m, t]) => <Cifra key={m} titulo={t} valor={r?.datos?.[m]?.[0]} meta={r?.datos?.[m]?.[1]} />)}</div>
        {manda && <Formulario accion={ordenar} boton="Enviar orden" className="flex flex-col gap-3 border-t border-linea pt-5"><label className="flex flex-col gap-1.5"><span className="font-bold">¿Qué necesitas que hagan los agentes?</span><textarea name="texto" required minLength={3} maxLength={1000} rows={2} placeholder="Por ejemplo: busca 5 ferreterías en Medellín" className="campo" /></label>{!on && <p className="text-gris">{k ? 'El computador está apagado. Las órdenes esperan hasta que lo enciendas.' : 'Las órdenes esperan hasta que instales la app y entres.'}</p>}</Formulario>}</section>
      <section aria-label="Agentes" className="caja justify-between"><div className="flex items-start justify-between gap-3"><div><p className="text-gris">Agentes trabajando</p><p className="text-[40px] leading-tight font-normal">{on ? ocupados.length : 0}<span className="text-lg text-gris"> de {o.agentes.length}</span></p></div><Link className="boton-claro" href={`/e/${yo.codigo}/agentes`}>Ver la oficina</Link></div><div className="flex gap-2">{[['claude', 'Claude'], ['correo', 'Correo'], ['voz', 'Voz']].map(([x, t]) => <Conexion key={x} titulo={t} estado={k?.estado?.[x]} />)}</div></section></div>
    <Tablero titulo="Lo que está pasando" pestanas={[['aprobar', 'Por aprobar'], ['ordenes', 'Órdenes'], ['agentes', 'Agentes']]} filas={filas} detalles={detalles} vacio={{ aprobar: 'No hay nada por revisar.', ordenes: 'No hay órdenes en la fila.', agentes: 'Ningún agente está trabajando ahora.' }} /></>;
}
