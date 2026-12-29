import Link from 'next/link';
import { olvide } from '../../acciones';
import { Campo, Formulario } from '../../cliente';
export const metadata = { title: 'Olvidé mi contraseña' };
export default function P() { return <><h1>Crear una contraseña nueva</h1><p className="text-gris">Te enviaremos un enlace a tu correo.</p><Formulario accion={olvide} boton="Enviar enlace" clase="boton w-full"><Campo etiqueta="ID de la empresa" name="codigo" autoCapitalize="characters" spellCheck={false} /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="username" /></Formulario><Link href="/entrar" className="enlace">Volver</Link></>; }
