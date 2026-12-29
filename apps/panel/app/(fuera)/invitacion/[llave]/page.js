import Link from 'next/link';
import { verInvitacion } from '../../../../lib/negocio.js';
import { crearClave } from '../../../acciones';
import { CampoClave, Formulario } from '../../../cliente';
export const metadata = { title: 'Crea tu contraseña', referrer: 'no-referrer' };
export default async function P({ params }) {
  const { llave } = await params, i = await verInvitacion(llave);
  // Tras crearla, el enlace deja de valer pero el formulario conserva en pantalla el ID y el siguiente paso.
  return <><h1>Crea tu contraseña</h1><p className="text-gris">{i ? <>Hola, {i.nombre}. Vas a entrar a <b>{i.empresa}</b> con {i.correo}.</> : 'Si este enlace ya se usó o venció, pide uno nuevo a quien dirige tu empresa.'}</p>
    <Formulario accion={crearClave} boton="Crear contraseña" clase="boton w-full"><input type="hidden" name="llave" value={llave} /><CampoClave autoComplete="new-password" ayuda="Al menos 10 caracteres." /><CampoClave etiqueta="Repite la contraseña" name="clave2" autoComplete="new-password" /></Formulario><Link href="/entrar" className="enlace">Ir a iniciar sesión</Link></>;
}
