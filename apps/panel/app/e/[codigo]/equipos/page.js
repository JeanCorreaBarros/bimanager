import { equipos } from '../../../../lib/negocio.js';
import { planDe } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { Refrescar, Tablero } from '../../../cliente';
import { trabajo } from '../../../../lib/trabajo.js';
import { ClaveIa } from '../../../trabajo';
import { DeEquipo, F_EQUIPO } from '../../../detalles';
import { Cabecera, Conexion, hace } from '../../../ui';
export const metadata = { title: 'Equipos y Claude' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), [l, plan] = await Promise.all([equipos(yo), planDe(yo.empresa_id)]), manda = puede(yo.rol, 'administrar'), van = l.filter((k) => k.trabaja), t = van[0], ia = manda && !yo.propia ? await trabajo(yo) : null, libres = plan.equipos - van.length;
  return <><Refrescar cada={20} /><Cabecera titulo="Equipos y Claude">Elige en qué computadores trabajan los agentes. Los demás solo consultan.</Cabecera>
    <section className="caja"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-gris">{yo.propia ? 'Tu empresa no tiene límites de plan' : `Plan ${plan.nombre}`}</p><p className="text-3xl">{van.length} de {plan.equipos} <span className="text-lg text-gris">{plan.equipos === 1 ? 'computador con agentes' : 'computadores con agentes'}</span></p></div><p className="max-w-[52ch] text-gris">{libres > 0 ? 'Instala la app en otro computador, inicia sesión y empieza a trabajar.' : plan.equipos === 1 ? 'Para usar varios a la vez, pide un plan con más computadores.' : 'Llegaste al máximo de tu plan. Para usar otro, deja uno en consulta.'} Entre todos comparten clientes, bajas y el límite diario de mensajes.</p></div></section>
    <div className="grid gap-5 lg:grid-cols-2"><section className="caja"><h2>Conexiones de {t?.nombre || 'tu computador'}</h2><div className="flex gap-2">{[['claude', 'Claude'], ['correo', 'Correo'], ['voz', 'Voz']].map(([x, n]) => <Conexion key={x} titulo={n} estado={t?.estado?.[x]} />)}</div></section>
      <section className="caja"><h2>{yo.propia ? 'Trabaja con tu cuenta de Claude' : 'Trabaja con la clave de tu empresa'}</h2><p className="text-gris">{yo.propia ? `Solo sirve para ${yo.empresa}, en tus computadores. Las demás empresas usan su propia clave.` : 'Tu empresa paga lo que usa.'}</p><p className="text-gris">La clave del correo se escribe en la app y queda cifrada en ese computador. Este panel solo muestra si están conectadas.</p></section></div>{ia && <ClaveIa t={ia} />}
    <Tablero titulo="Equipos" pestanas={[['todos', 'Todos'], ['escritorio', 'Computadores'], ['movil', 'Celulares']]} vacio={{ todos: 'Ninguno ha entrado todavía. Descarga la app e inicia sesión con el ID de la empresa.', movil: 'Ningún celular ha entrado todavía.' }} filas={l.map((k) => ({ id: k.id, titulo: k.nombre, sub: `${k.usuario || 'Nadie'}, ${hace(k.visto).toLowerCase()}`, tab: ['todos', k.tipo], marca: F_EQUIPO(k) }))} detalles={Object.fromEntries(l.map((k) => [k.id, <DeEquipo key="d" k={k} manda={manda} reemplaza={plan.equipos === 1 && van.length === 1} />]))} /></>;
}
