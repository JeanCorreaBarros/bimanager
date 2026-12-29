import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { olvide } from '../../acciones';
import { CampoEntrada, Formulario } from '../../cliente';
import { Tarjeta } from '../tarjeta';
export const metadata = { title: 'Olvidé mi contraseña' };
export default function P() { return <Tarjeta icono={KeyRound} titulo="Crear una contraseña nueva" texto="Te enviaremos un enlace a tu correo."><Formulario accion={olvide} boton="Enviar enlace" clase="boton min-h-12 w-full" className="flex flex-col gap-3"><CampoEntrada etiqueta="ID de la empresa" name="codigo" autoCapitalize="characters" spellCheck={false} /><CampoEntrada etiqueta="Correo" name="correo" type="email" autoComplete="username" /></Formulario><Link href="/entrar" className="enlace self-center">Volver</Link></Tarjeta>; }
