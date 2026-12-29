import { equipos } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { Refrescar, Tablero } from '../../../cliente';
import { DeEquipo, F_EQUIPO } from '../../../detalles';
import { Cabecera, Conexion, hace } from '../../../ui';
export const metadata = { title: 'Equipos y Claude' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await equipos(yo), manda = puede(yo.rol, 'administrar'), t = l.find((k) => k.trabaja);
  return <><Refrescar cada={20} /><Cabecera titulo="Equipos y Claude">Los agentes trabajan en un solo computador. Los demás equipos y los celulares muestran lo mismo.</Cabecera>
    <div className="grid gap-5 lg:grid-cols-2"><section className="caja"><h2>Conexiones de {t?.nombre || 'tu computador'}</h2><div className="flex gap-2">{[['claude', 'Claude'], ['correo', 'Correo'], ['voz', 'Voz']].map(([x, n]) => <Conexion key={x} titulo={n} estado={t?.estado?.[x]} />)}</div></section>
      <section className="caja"><h2>{yo.propia ? 'Trabaja con tu cuenta de Claude' : 'Trabaja con la clave de tu empresa'}</h2><p className="text-niebla">{yo.propia ? `Solo sirve para ${yo.empresa}, en tu computador. Las demás empresas usan su propia clave.` : 'Tu empresa paga lo que usa.'}</p><p className="text-niebla">Las claves de Claude y del correo se escriben en la app y quedan cifradas en ese computador. Este panel solo muestra si están conectadas.</p></section></div>
    <Tablero titulo="Equipos" pestanas={[['todos', 'Todos'], ['escritorio', 'Computadores'], ['movil', 'Celulares']]} vacio={{ todos: 'Ninguno ha entrado todavía. Descarga la app e inicia sesión con el ID de la empresa.', movil: 'Ningún celular ha entrado todavía.' }} filas={l.map((k) => ({ id: k.id, titulo: k.nombre, sub: `${k.usuario || 'Nadie'}, ${hace(k.visto).toLowerCase()}`, tab: ['todos', k.tipo], marca: F_EQUIPO(k) }))} detalles={Object.fromEntries(l.map((k) => [k.id, <DeEquipo key="d" k={k} manda={manda} />]))} /></>;
}
