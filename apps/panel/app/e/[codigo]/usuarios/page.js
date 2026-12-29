import { usuarios } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { PERMISOS, ROLES, puede } from '../../../../lib/permisos.js';
import { invitar } from '../../../acciones';
import { Campo, Formulario, Refrescar, Tablero } from '../../../cliente';
import { DeUsuario, F_USUARIO } from '../../../detalles';
import { Cabecera } from '../../../ui';
export const metadata = { title: 'Usuarios' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await usuarios(yo), manda = puede(yo.rol, 'administrar');
  return <><Refrescar cada={15} /><Cabecera titulo="Usuarios">Quién puede entrar a los datos de {yo.empresa} y qué puede hacer.</Cabecera>
    <Tablero titulo="Personas" pestanas={[['todas', 'Todas'], ['activo', 'Activas ahora'], ['inactivo', 'Inactivas'], ['invitado', 'Invitadas']]} vacio={{ activo: 'Nadie está activo ahora.', inactivo: 'No hay personas inactivas.', invitado: 'No hay invitaciones pendientes.' }} filas={l.map((u) => ({ id: u.id, titulo: u.id === yo.id ? `${u.nombre} (tú)` : u.nombre, sub: `${ROLES[u.rol]}, ${u.correo}`, tab: ['todas', !u.activo ? 'invitado' : u.donde.length ? 'activo' : 'inactivo'], marca: F_USUARIO(u) }))} detalles={Object.fromEntries(l.map((u) => [u.id, <DeUsuario key="d" u={u} yo={yo} manda={manda} rol={ROLES[u.rol]} />]))} />
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.3fr]">{manda && <section className="caja"><h2>Invitar a alguien</h2><Formulario accion={invitar} boton="Invitar"><Campo etiqueta="Nombre" name="nombre" maxLength={120} autoComplete="off" /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="off" /><label className="flex flex-col gap-1.5"><span className="font-bold">Tipo</span><select className="campo" name="rol" defaultValue="equipo">{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></Formulario></section>}
      <section className="caja"><h2>Qué puede hacer cada tipo</h2><table className="w-full text-left"><thead><tr className="text-sm text-niebla"><th scope="col" className="pb-2 font-medium">Permiso</th>{Object.values(ROLES).map((t) => <th key={t} scope="col" className="pb-2 pl-3 font-medium">{t}</th>)}</tr></thead><tbody>{PERMISOS.map(([k, t, r]) => <tr key={k} className="border-t border-white/15"><th scope="row" className="py-3.5 font-medium">{t}</th>{Object.keys(ROLES).map((x) => <td key={x} className={`py-3.5 pl-3 ${r.includes(x) ? 'font-bold text-lima' : 'text-niebla'}`}>{r.includes(x) ? 'Sí' : 'No'}</td>)}</tr>)}</tbody></table></section></div></>;
}
