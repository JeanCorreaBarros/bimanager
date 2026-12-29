import Link from 'next/link';
import { empresas, horasSinInternet } from '../../lib/negocio.js';
import { maestro } from '../../lib/sesion.js';
import { estadoEmpresa, reinvitar } from '../acciones';
import { Formulario, Refrescar } from '../cliente';
import { Cabecera, Codigo, Marca, Tabla, encendido, hace } from '../ui';
export const metadata = { title: 'Empresas' };
const app = (e) => (!e.equipos ? ['Sin instalar', 'aviso'] : !e.activa ? (e.bloqueo_visto >= e.desactivada_en ? ['Bloqueada', 'mal'] : ['Se bloquea al conectarse', 'aviso']) : encendido(e.visto) ? ['Encendida', 'ok'] : ['Apagada', 'neutro']);
export default async function P({ searchParams }) {
  const yo = await maestro(), lista = await empresas(yo), pedida = (await searchParams).desactivar, d = lista.find((e) => e.codigo === pedida && e.activa && !e.propia), h = horasSinInternet();
  return <><Refrescar cada={20} /><Cabecera titulo="Empresas" accion={<Link className="boton" href="/maestro/nueva">Crear empresa</Link>}>Todas las empresas que usan tu sistema. Solo tú ves esta pantalla.</Cabecera>
    {d && <section aria-labelledby="tq" className="flex flex-col gap-3 rounded-xl border-2 border-peligro bg-white p-5"><h2 id="tq">¿Desactivar {d.nombre}?</h2><p className="max-w-[66ch]">{d.usuarios === 1 ? 'Su usuario no podrá' : `Sus ${d.usuarios} usuarios no podrán`} entrar al panel ni a la app. Los agentes se detienen y la app se bloquea en sus computadores. Sus datos se conservan.</p>
      <div className="flex flex-wrap items-start gap-2.5"><Formulario accion={estadoEmpresa} boton="Desactivar empresa" clase="boton bg-peligro hover:bg-[#8f2f10]"><input type="hidden" name="codigo" value={d.codigo} /><input type="hidden" name="activa" value="0" /></Formulario><Link className="boton-claro" href="/maestro">Dejarla activa</Link></div></section>}
    <Tabla ancho="min-w-[1000px]" titulos={['Empresa', 'ID para la app', 'Usuarios', 'Su app', 'Última conexión', 'Estado', 'Acción']}>{lista.map((e) => { const [t, tono] = app(e); return <tr key={e.id}><th scope="row">{e.propia ? <Link className="enlace" href={`/e/${e.codigo}`}>{e.nombre}</Link> : e.nombre}</th><td><Codigo>{e.codigo}</Codigo></td><td>{e.usuarios}</td><td><Marca tono={tono}>{t}</Marca></td><td>{hace(e.visto)}</td><td><Marca tono={e.activa ? 'ok' : 'mal'}>{e.activa ? 'Activa' : 'Desactivada'}</Marca></td>
      <td>{e.propia ? 'Es la tuya' : e.activa ? <Link className="boton-peligro" href={`/maestro?desactivar=${e.codigo}`} scroll={true}>Desactivar</Link> : <Formulario accion={estadoEmpresa} boton="Activar" clase="boton-claro"><input type="hidden" name="codigo" value={e.codigo} /><input type="hidden" name="activa" value="1" /></Formulario>}</td></tr>; })}</Tabla>
    <p className="max-w-[72ch] text-gris">Si el computador no tiene internet, la app se bloquea cuando pasa {h === 1 ? '1 hora' : `${h} horas`} sin confirmar su permiso.</p>
    {lista.some((e) => e.activa && !e.aceptada) && <section className="caja"><h2>Invitaciones sin aceptar</h2>{lista.filter((e) => e.activa && !e.aceptada).map((e) => <div key={e.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-[#ebe7f4] pb-4 last:border-0 last:pb-0"><div><b>{e.nombre}</b><p className="text-gris">Quien la dirige todavía no crea su contraseña.</p></div><Formulario accion={reinvitar} boton="Crear enlace nuevo" clase="boton-claro" className="flex max-w-md flex-col gap-3"><input type="hidden" name="codigo" value={e.codigo} /></Formulario></div>)}</section>}</>;
}
