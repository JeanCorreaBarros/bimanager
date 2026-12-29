import { redirect } from 'next/navigation';
import { quien } from '../../../lib/sesion.js';
import { entrarMaestro } from '../../acciones';
import { Campo, CampoClave, Formulario } from '../../cliente';
export const metadata = { title: 'Panel maestro' };
/** Entrada de quien administra Bi-vooManager y crea las empresas. No se enlaza desde la entrada de las empresas. */
export default async function P() {
  if ((await quien())?.maestro) redirect('/maestro');
  return <><div className="flex flex-col gap-2"><h1>Panel maestro</h1><p className="text-gris">Solo para quien administra Bi-vooManager.</p></div>
    <Formulario accion={entrarMaestro} boton="Entrar" clase="boton w-full"><Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" /><CampoClave /></Formulario></>;
}
