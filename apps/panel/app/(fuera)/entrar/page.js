import Link from 'next/link';
import { entrar } from '../../acciones';
import { Campo, CampoClave, Formulario } from '../../cliente';
export const metadata = { title: 'Entrar' };
export default async function P() {
  const prueba = process.env.PANEL_SEMILLA === '1' && process.env.PANEL_PRUEBA === '1' && !process.env.DATABASE_URL ? (await import('../../../lib/semilla.js')).CLAVE_PRUEBA : null;
  return <><div className="flex flex-col gap-2"><h1>Iniciar sesión</h1><p className="text-gris">Entra con los datos que te dio tu empresa.</p></div>{prueba && <p className="rounded-[18px] bg-[#ffe7ad] px-4 py-3 text-[#5c3d00]"><b>Modo de prueba, con datos ficticios.</b><br />ID: BIVOO-PRUE<br />Correo: dueno@ejemplo.com<br />Contraseña: {prueba}</p>}
    <Formulario accion={entrar} boton="Entrar" clase="boton w-full"><Campo etiqueta="ID de la empresa" name="codigo" autoComplete="organization" autoCapitalize="characters" spellCheck={false} /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" /><CampoClave /></Formulario>
    <Link href="/olvide" className="enlace">Olvidé mi contraseña</Link></>;
}
