import { ROLES } from '../../../../lib/permisos.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { cambiarClave, guardarMiPerfil } from '../../../acciones';
import { Campo, CampoClave, Formulario } from '../../../cliente';
import { Cabecera, Dato } from '../../../ui';
export const metadata = { title: 'Mi perfil' };
export default async function P({ params }) {
  const yo = await deEmpresa(params);
  return <><Cabecera titulo="Mi perfil">Tus datos para entrar al panel y a la app de {yo.empresa}.</Cabecera>
    <div className="grid items-start gap-5 lg:grid-cols-2"><section className="caja"><h2>Tus datos</h2><Formulario key={yo.nombre + yo.correo} accion={guardarMiPerfil} boton="Guardar cambios" conserva><Campo etiqueta="Nombre" name="nombre" maxLength={120} autoComplete="name" defaultValue={yo.nombre} /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="email" defaultValue={yo.correo} /><CampoClave etiqueta="Contraseña actual" name="actual" required={false} ayuda="Solo si cambias el correo." /></Formulario><dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="Tipo">{ROLES[yo.rol]}</Dato><Dato titulo="ID de la empresa">{yo.codigo}</Dato></dl></section>
      <section className="caja"><h2>Cambiar contraseña</h2><Formulario accion={cambiarClave} boton="Cambiar contraseña"><CampoClave etiqueta="Contraseña que usas hoy" name="actual2" /><CampoClave etiqueta="Contraseña nueva" autoComplete="new-password" ayuda="Al menos 10 caracteres." /><CampoClave etiqueta="Repite la nueva" name="clave2" autoComplete="new-password" /></Formulario><p className="text-gris">Al cambiarla se cierran tus otras sesiones. En la app tendrás que entrar otra vez.</p></section></div></>;
}
