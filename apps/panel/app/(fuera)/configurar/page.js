import Link from 'next/link';
import { hayMaestro } from '../../../lib/negocio.js';
import { configurar } from '../../acciones';
import { Campo, CampoClave, Formulario } from '../../cliente';
export const metadata = { title: 'Configurar el panel' };
export default async function P() {
  const ya = await hayMaestro();
  return <><h1>Configurar el panel</h1><p className="text-niebla">{ya ? 'El panel ya está configurado.' : 'Se hace una sola vez. Crea tu empresa y tu usuario maestro.'}</p>
    <Formulario accion={configurar} boton="Configurar"><Campo etiqueta="Código inicial" name="inicial" type="password" autoComplete="off" ayuda="El que escribiste en EasyPanel como CODIGO_INICIAL." /><Campo etiqueta="Nombre de tu empresa" name="empresa" autoComplete="organization" /><Campo etiqueta="Ciudad" name="ciudad" required={false} /><Campo etiqueta="Tu nombre" name="nombre" autoComplete="name" /><Campo etiqueta="Tu correo" name="correo" type="email" autoComplete="username" /><CampoClave autoComplete="new-password" ayuda="Al menos 10 caracteres." /><CampoClave etiqueta="Repite la contraseña" name="clave2" autoComplete="new-password" /></Formulario><Link href="/entrar" className="enlace">Ir a iniciar sesión</Link></>;
}
