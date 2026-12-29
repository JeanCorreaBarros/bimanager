import Link from 'next/link';
import { inicio } from '../../../lib/negocio.js';
import { deEmpresa } from '../../../lib/sesion.js';
import { puede } from '../../../lib/permisos.js';
import { cancelarOrden, ordenar } from '../../acciones';
import { Formulario, Refrescar } from '../../cliente';
import { Cabecera, Marca, encendido, hace } from '../../ui';
export const metadata = { title: 'Inicio' };
const E = { en_espera: ['En espera', 'aviso'], trabajando: ['Trabajando', 'neutro'], hecha: ['Hecha', 'ok'], fallo: ['No se pudo', 'mal'] };
const M = [['nuevas', 'Empresas nuevas'], ['mensajes', 'Mensajes enviados'], ['reels', 'Reels publicados'], ['reuniones', 'Reuniones esta semana']];
export default async function P({ params }) {
  const yo = await deEmpresa(params), { resumen: r, ordenes, piezas, equipo } = await inicio(yo), manda = puede(yo.rol, 'ordenar'), on = encendido(equipo?.visto);
  return <><Refrescar /><Cabecera titulo={`Hoy en ${yo.empresa}`} accion={<Marca tono={on ? 'ok' : 'neutro'}>{!equipo ? 'Falta instalar la app' : on ? `${equipo.nombre} encendido` : `${equipo.nombre} apagado`}</Marca>}>Desde aquí das las órdenes. Tu computador hace el trabajo y el resultado vuelve a esta pantalla.</Cabecera>
    <section aria-label="Avance" className="caja"><dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">{M.map(([k, t]) => <div key={k} className="flex flex-col-reverse justify-end"><dt className="text-gris">{t}</dt><dd className="text-[28px] leading-tight font-black">{r?.datos?.[k] ? `${r.datos[k][0]} de ${r.datos[k][1]}` : 'Sin datos'}</dd></div>)}</dl>{r && <p className="text-sm text-gris">Actualizado: {hace(r.actualizado).toLowerCase()}</p>}</section>
    <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section className="caja"><h2>{manda ? 'Dar una orden' : 'Órdenes'}</h2>{manda && <Formulario accion={ordenar} boton="Enviar al equipo"><label className="flex flex-col gap-1.5"><span className="font-extrabold">Qué necesitas que hagan los agentes</span><textarea name="texto" required minLength={3} maxLength={1000} rows={3} placeholder="Por ejemplo: busca 5 ferreterías en Medellín" className="campo placeholder:text-gris" /></label></Formulario>}
        {!on && manda && <p className="text-gris">{equipo ? 'El computador está apagado. Las órdenes esperan hasta que lo enciendas.' : 'Las órdenes esperan hasta que instales la app y entres.'}</p>}
        {ordenes.length ? <ul>{ordenes.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#ebe7f4] py-3 last:border-0"><div className="min-w-0 flex-1 basis-52"><p className="break-words">{o.texto}</p>{o.resultado && <p className="text-sm break-words text-gris">{o.resultado}</p>}<p className="text-sm text-gris">{o.pedida_por}, {hace(o.creada).toLowerCase()}</p></div><div className="flex items-center gap-2"><Marca tono={E[o.estado][1]}>{E[o.estado][0]}</Marca>{manda && o.estado === 'en_espera' && <Formulario accion={cancelarOrden} boton="Cancelar" clase="boton-claro" className="flex flex-col gap-2"><input type="hidden" name="id" value={String(o.id)} /></Formulario>}</div></li>)}</ul> : <p className="text-gris">Todavía no hay órdenes.</p>}</section>
      <section className="caja"><h2>Espera tu aprobación</h2>{piezas.length ? <ul className="flex flex-col gap-4">{piezas.map((p) => <li key={p.id} className="flex items-center justify-between gap-4"><div className="min-w-0"><p className="font-extrabold break-words">{p.titulo}</p><p className="text-sm text-gris">{p.detalle}</p></div><Link className="boton-claro" href={`/e/${yo.codigo}/aprobar/${p.id}`}>{puede(yo.rol, 'aprobar') ? 'Revisar' : 'Ver'}</Link></li>)}</ul> : <p>No hay nada por revisar.</p>}<p className="border-t border-[#ebe7f4] pt-4 text-gris">Nada sale sin que alguien con permiso lo apruebe. Queda anotado quién fue.</p></section>
    </div></>;
}
