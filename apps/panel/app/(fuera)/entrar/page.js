import Link from 'next/link';
import { entrar } from '../../acciones';
import { Campo, CampoClave, Formulario } from '../../cliente';
export const metadata = { title: 'Entrar' };
export default async function P() {
  const prueba = process.env.PANEL_SEMILLA === '1' && process.env.PANEL_PRUEBA === '1' && !process.env.DATABASE_URL ? (await import('../../../lib/semilla.js')).CLAVE_PRUEBA : null;
  return <><h1>Iniciar sesión</h1>{prueba && <p className="rounded-[18px] bg-[#ffe7ad] px-4 py-3 text-[#5c3d00]"><b>Modo de prueba, con datos ficticios.</b><br />ID: BIVOO-PRUE<br />Correo: dueno@ejemplo.com<br />Contraseña: {prueba}</p>}
    <Formulario accion={entrar} boton="Entrar"><Campo etiqueta="ID de la empresa" name="codigo" autoComplete="organization" autoCapitalize="characters" spellCheck={false} /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" /><CampoClave /></Formulario>
    <Link href="/olvide" className="enlace">Olvidé mi contraseña</Link></>;
}
