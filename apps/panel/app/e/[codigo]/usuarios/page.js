import { usuarios } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { PERMISOS, ROLES, puede } from '../../../../lib/permisos.js';
import { enlaceUsuario, invitar, quitarUsuario } from '../../../acciones';
import { Campo, Formulario } from '../../../cliente';
import { Cabecera, Marca, Tabla, hace } from '../../../ui';
export const metadata = { title: 'Usuarios' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await usuarios(yo), manda = puede(yo.rol, 'administrar');
  return <><Cabecera titulo="Usuarios">Quién puede entrar a los datos de esta empresa y qué puede hacer.</Cabecera>
    <Tabla titulos={['Persona', 'Correo', 'Tipo', 'Última entrada', 'Estado', ...(manda ? ['Acción'] : [])]}>{l.map((u) => <tr key={u.id}><th scope="row">{u.nombre}{u.id === yo.id && ' (tú)'}</th><td>{u.correo}</td><td>{ROLES[u.rol]}</td><td>{hace(u.ultima_entrada)}</td><td><Marca tono={u.activo ? 'ok' : 'aviso'}>{u.activo ? 'Activo' : 'Invitado'}</Marca></td>
      {manda && <td>{u.id === yo.id || u.maestro ? '' : <details><summary className="enlace">Cambiar acceso</summary><div className="mt-3 flex max-w-sm flex-col gap-3"><Formulario accion={enlaceUsuario} boton="Crear enlace para su contraseña" clase="boton-claro"><input type="hidden" name="id" value={u.id} /></Formulario><Formulario accion={quitarUsuario} boton="Quitar acceso" clase="boton-peligro"><input type="hidden" name="id" value={u.id} /></Formulario></div></details>}</td>}</tr>)}</Tabla>
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.4fr]">{manda && <section className="caja"><h2>Invitar usuario</h2><Formulario accion={invitar} boton="Invitar usuario"><Campo etiqueta="Nombre" name="nombre" maxLength={120} autoComplete="off" /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="off" /><label className="flex flex-col gap-1.5"><span className="font-extrabold">Tipo</span><select className="campo" name="rol" defaultValue="equipo">{Object.entries(ROLES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></Formulario></section>}
      <section className="flex min-w-0 flex-col gap-3"><h2>Qué puede hacer cada tipo</h2><Tabla ancho="min-w-[560px]" titulos={['Permiso', ...Object.values(ROLES)]}>{PERMISOS.map(([k, t, r]) => <tr key={k}><th scope="row">{t}</th>{Object.keys(ROLES).map((x) => <td key={x} className={r.includes(x) ? 'font-extrabold text-[#1d5c37]' : 'text-gris'}>{r.includes(x) ? 'Sí' : 'No'}</td>)}</tr>)}</Tabla></section></div></>;
}
