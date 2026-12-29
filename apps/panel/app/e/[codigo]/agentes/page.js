import Link from 'next/link';
import { oficina, usuarios } from '../../../../lib/negocio.js';
import { diseno, funciones, informes, verLogo } from '../../../../lib/diseno.js';
import { puede, ROLES } from '../../../../lib/permisos.js';
import { incluye, planDe } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { ordenar } from '../../../acciones';
import { Formulario, Marca, Refrescar } from '../../../cliente';
import { DeAgente, E_AGENTE, Linea, Personas } from '../../../detalles';
import { OficinaViva } from '../../../oficina3d';
import { Cabecera, encendido, hace } from '../../../ui';
export const metadata = { title: 'Agentes' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), [o, d, inf, gente, fun, plan] = await Promise.all([oficina(yo), diseno(yo), informes(yo), usuarios(yo), funciones(yo), planDe(yo.empresa_id)]), propios = d.equipo.filter((a) => a.propio).length, enseñados = new Set(fun.map((f) => f.clave)), activos = gente.filter((u) => u.donde.length).length, on = encendido(o.equipo?.visto), b = `/e/${yo.codigo}/agentes`, dueno = puede(yo.rol, 'administrar'), manda = puede(yo.rol, 'ordenar');
  const de = new Map(o.agentes.map((a) => [a.clave, a])), r = o.resumen?.datos, tablero = r ? [['Empresas', r.nuevas?.[0]], ['Mensajes', r.mensajes?.[0]], ['Reels', r.reels?.[0]], ['Reuniones', r.reuniones?.[0]]] : null, vivo = { encendido: on && o.agentes.some((a) => a.estado !== 'pausa'), agentes: Object.fromEntries(on ? o.agentes.filter((a) => a.estado === 'trabajando').map((a) => [a.clave, { verbo: 'Trabajando', titulo: a.tarea }]) : []) };
  const fichas = Object.fromEntries(d.equipo.map((a) => { const v = { ...de.get(a.clave), nombre: a.nombre, oficio: a.oficio }, suyos = inf.filter((x) => x.clave === a.clave).slice(0, 5), [t, tono] = E_AGENTE(v, on); return [a.clave, <div key={a.clave} className="mt-4 flex flex-col gap-4"><div><h2 className="text-[28px] leading-tight font-normal break-words">{a.nombre}</h2><p className="mt-1 mb-3 text-gris">{a.oficio}</p><Marca tono={tono}>{t}</Marca></div>
    <div className="flex flex-wrap gap-2.5"><Link className="boton-claro" href={`${b}/${a.clave}/cerebro`}>Ver su cerebro</Link>{dueno && <Link className="boton-linea" href={`${b}/${a.clave}`}>Configurar</Link>}</div>
    {(a.propio || a.enlaces?.length || a.carpeta || enseñados.has(a.clave)) && manda && <Formulario accion={ordenar} boton="Darle este trabajo" clase="boton-linea" className="flex flex-col gap-3"><input type="hidden" name="para" value={a.nombre} /><label className="flex flex-col gap-1.5"><span className="font-bold">Trabajo para {a.nombre}</span><textarea name="texto" required minLength={3} maxLength={900} rows={3} className="campo" /></label></Formulario>}
    {suyos.length > 0 && <div><h3 className="mb-2 text-lg">Trabajos entregados</h3><div className="flex flex-col gap-2">{suyos.map((x) => <Informe key={x.id} x={x} />)}</div></div>}
    <div><DeAgente sinTitulo a={v} on={on} eventos={o.actividad.filter((e) => e.agente === a.nombre || e.agente === de.get(a.clave)?.nombre).slice(0, 8)} /></div></div>]; }));
  return <><Refrescar cada={8} /><Cabecera titulo="Agentes" accion={<><Marca tono={on ? 'ok' : 'neutro'}>{on ? 'En vivo' : `Última señal: ${hace(o.equipo?.visto).toLowerCase()}`}</Marca>{dueno && <>{incluye(plan, 'oficina') && <Link className="boton-linea" href={`${b}/oficina`}>Editar oficina</Link>}{plan.agentes > 0 && <Link className="boton" href={`${b}/nuevo`}>Agregar agente</Link>}</>}</>}>Toca a un agente para ver qué hace o cambiarlo.</Cabecera>
    {propios > plan.agentes && <p className="ficha">Tu plan {plan.nombre} incluye {plan.agentes} agentes propios y tienes {propios}. Trabajan los más antiguos; los demás están en pausa.</p>}
    <OficinaViva logo={verLogo(yo, d)} oficina={d.oficina} equipo={d.equipo} vivo={vivo} tablero={tablero} fichas={fichas} />
    <section className="caja"><div className="flex flex-wrap items-center justify-between gap-3"><h2>Usuarios con acceso</h2><Marca tono={activos ? 'ok' : 'neutro'}>{activos === 1 ? '1 activo ahora' : `${activos} activos ahora`}</Marca></div><Personas l={gente} yo={yo} roles={ROLES} /></section>
    <div className="grid items-start gap-5 lg:grid-cols-2"><section className="caja"><h2>Actividad</h2>{o.actividad.length ? <Linea l={o.actividad.slice(0, 12)} quien /> : <p className="text-gris">Todavía no hay actividad.</p>}</section>
      <section className="caja"><h2>Trabajos entregados</h2>{inf.length ? <div className="flex flex-col gap-2">{inf.slice(0, 12).map((x) => <Informe key={x.id} x={x} de={d.equipo.find((a) => a.clave === x.clave)?.nombre || 'Agente retirado'} />)}</div> : <p className="text-gris">Aquí llega lo que entreguen los agentes que agregues.</p>}</section></div></>;
}
const Informe = ({ x, de }) => <details className="ficha"><summary className="font-bold break-words">{x.titulo}<span className="block text-sm font-medium text-gris">{de ? `${de}, ${hace(x.fecha).toLowerCase()}` : hace(x.fecha)}</span></summary><p className="mt-3 break-words whitespace-pre-wrap">{x.texto}</p></details>;
