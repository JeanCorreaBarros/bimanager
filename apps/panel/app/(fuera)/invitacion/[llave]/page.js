import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { verInvitacion } from '../../../../lib/negocio.js';
import { crearClave } from '../../../acciones';
import { CampoEntrada, Formulario } from '../../../cliente';
import { Tarjeta } from '../../tarjeta';
export const metadata = { title: 'Crea tu contraseña', referrer: 'no-referrer' };
export default async function P({ params }) {
  const { llave } = await params, i = await verInvitacion(llave);
  // Tras crearla, el enlace deja de valer pero el formulario conserva en pantalla el ID y el siguiente paso.
  return <Tarjeta icono={KeyRound} titulo="Crea tu contraseña" texto={i ? <>Hola, {i.nombre}. Vas a entrar a <b>{i.empresa}</b> con {i.correo}.</> : 'Si este enlace ya se usó o venció, pide uno nuevo a quien dirige tu empresa.'}>
    <Formulario accion={crearClave} boton="Crear contraseña" clase="boton min-h-12 w-full" className="flex flex-col gap-3"><input type="hidden" name="llave" value={llave} /><CampoEntrada etiqueta="Contraseña nueva" name="clave" autoComplete="new-password" ayuda="Al menos 10 caracteres." /><CampoEntrada etiqueta="Repite la contraseña" name="clave2" icono="clave" autoComplete="new-password" /></Formulario><Link href="/entrar" className="enlace self-center">Ir a iniciar sesión</Link></Tarjeta>;
}
