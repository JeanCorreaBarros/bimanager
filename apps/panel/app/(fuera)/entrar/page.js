import Link from 'next/link';
import { LogIn } from 'lucide-react';
import { entrar } from '../../acciones';
import { CampoEntrada, Formulario } from '../../cliente';
import { Tarjeta } from '../tarjeta';
export const metadata = { title: 'Entrar' };
export default async function P() {
  const prueba = process.env.PANEL_SEMILLA === '1' && process.env.PANEL_PRUEBA === '1' && !process.env.DATABASE_URL ? (await import('../../../lib/semilla.js')).CLAVE_PRUEBA : null;
  return <Tarjeta icono={LogIn} titulo="Iniciar sesión" texto="Entra con los datos que te dio tu empresa.">
    {prueba && <p className="rounded-[14px] bg-[#ffe7ad] px-4 py-3 text-sm text-[#5c3d00]"><b>Modo de prueba, con datos ficticios.</b><br />ID: BIVOO-PRUE<br />Correo: dueno@ejemplo.com<br />Contraseña: {prueba}</p>}
    <Formulario accion={entrar} boton="Entrar" clase="boton min-h-12 w-full" className="flex flex-col gap-3"><CampoEntrada etiqueta="ID de la empresa" name="codigo" autoComplete="organization" autoCapitalize="characters" spellCheck={false} /><CampoEntrada etiqueta="Correo" name="correo" type="email" autoComplete="username" /><CampoEntrada etiqueta="Contraseña" name="clave" autoComplete="current-password" />
      <Link href="/olvide" className="mb-1 self-end py-1 text-sm font-bold text-noche underline-offset-4 hover:underline">¿Olvidaste tu contraseña?</Link></Formulario></Tarjeta>;
}
