import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { quien } from '../../../lib/sesion.js';
import { entrarMaestro } from '../../acciones';
import { CampoEntrada, Formulario } from '../../cliente';
import { Tarjeta } from '../tarjeta';
export const metadata = { title: 'Panel maestro' };
/** Entrada de quien administra Bi-vooManager y crea las empresas. No se enlaza desde la entrada de las empresas. */
export default async function P() {
  if ((await quien())?.maestro) redirect('/maestro');
  return <Tarjeta icono={ShieldCheck} titulo="Panel maestro" texto="Solo para quien administra Bi-vooManager.">
    <Formulario accion={entrarMaestro} boton="Entrar" clase="boton min-h-12 w-full" className="flex flex-col gap-3"><CampoEntrada etiqueta="Correo" name="correo" type="email" autoComplete="username" /><CampoEntrada etiqueta="Contraseña" name="clave" autoComplete="current-password" /></Formulario></Tarjeta>;
}
