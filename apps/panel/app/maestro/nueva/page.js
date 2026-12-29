import { planes } from '../../../lib/planes.js';
import { maestro } from '../../../lib/sesion.js';
import { crearEmpresa } from '../../acciones';
import { Campo, Formulario } from '../../cliente';
import { CamposPerfil } from '../../perfil';
import { Cabecera } from '../../ui';
export const metadata = { title: 'Nueva empresa' };
export default async function P() {
  const lp = await planes(await maestro());
  return <><Cabecera titulo="Nueva empresa">Crea la empresa y a la persona que la va a dirigir. El ID se genera solo.</Cabecera><div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
    <section className="caja"><Formulario accion={crearEmpresa} boton="Crear empresa" className="flex flex-col gap-5"><div className="grid gap-4 sm:grid-cols-2"><Campo etiqueta="Nombre de la empresa" name="empresa" maxLength={120} autoComplete="off" /><Campo etiqueta="Ciudad" name="ciudad" maxLength={80} required={false} autoComplete="off" /></div><label className="flex flex-col gap-1.5"><span className="font-bold">Plan</span><select className="campo" name="plan">{lp.map((p) => <option key={p.id} value={p.id}>{p.nombre}: {p.equipos} {p.equipos === 1 ? 'computador' : 'computadores'}, {p.usuarios} {p.usuarios === 1 ? 'usuario' : 'usuarios'}</option>)}</select></label><CamposPerfil /><h2>Quién la dirige</h2><div className="grid gap-4 sm:grid-cols-2"><Campo etiqueta="Nombre" name="nombre" maxLength={120} autoComplete="off" /><Campo etiqueta="Correo" name="correo" type="email" autoComplete="off" ayuda="Con la invitación crea su propia contraseña." /></div></Formulario></section>
    <section className="caja"><h2>Lo que sigue</h2><ol className="flex list-decimal flex-col gap-3 pl-5"><li>La persona acepta la invitación.</li><li>Instala la app en su computador.</li><li>Entra con el ID, su correo y su contraseña.</li><li>Conecta en la app la clave de Claude de su empresa.</li></ol><p className="text-gris">Cada empresa paga su propio uso de Claude. Tu cuenta solo sirve para tu empresa.</p></section></div></>;
}
