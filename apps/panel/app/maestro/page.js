import Link from 'next/link';
import { empresas, horasSinInternet } from '../../lib/negocio.js';
import { maestro } from '../../lib/sesion.js';
import { estadoEmpresa, reinvitar } from '../acciones';
import { Confirmar, Copiar, Formulario, Iniciales, Marca, Refrescar, Tablero } from '../cliente';
import { Cabecera, Cifra, Dato, encendido, hace } from '../ui';
export const metadata = { title: 'Empresas' };
const app = (e) => (!e.equipos ? 'Sin instalar' : !e.activa ? (e.bloqueo_visto >= e.desactivada_en ? 'Bloqueada' : 'Se bloquea al conectarse') : encendido(e.visto) ? 'Encendida' : 'Apagada');
export default async function P() {
  const yo = await maestro(), l = await empresas(yo), h = horasSinInternet(), activas = l.filter((e) => e.activa);
  const ficha = (e) => { const c = <input type="hidden" name="codigo" value={e.codigo} />; return <><div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-4"><Iniciales de={e.nombre} grande /><div className="min-w-0"><h3 className="text-2xl leading-tight font-normal break-words sm:text-[28px]">{e.nombre}</h3><p className="mt-1 text-niebla">{e.ciudad || 'Ciudad sin confirmar'}</p></div></div><Marca tono={e.activa ? 'ok' : 'mal'}>{e.activa ? 'Activa' : 'Desactivada'}</Marca></div>
    <div className="ficha mb-3 flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-niebla">ID para entrar al panel y a la app</p><p className="mt-1 text-3xl break-words">{e.codigo}</p></div><Copiar texto={e.codigo}>Copiar ID</Copiar></div>
    <dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="Su app">{app(e)}</Dato><Dato titulo="Última conexión">{hace(e.visto)}</Dato><Dato titulo="Usuarios">{e.usuarios}</Dato><Dato titulo="Claude">{e.claude === 'cuenta' ? 'Tu cuenta' : 'Su propia clave'}</Dato></dl>
    <div className="mt-5 flex flex-col items-start gap-3">{e.propia ? <Link className="boton" href={`/e/${e.codigo}`}>Entrar a {e.nombre}</Link> : <>{e.activa && !e.aceptada && <div className="w-full"><p className="mb-3 text-niebla">Quien la dirige todavía no crea su contraseña.</p><Formulario accion={reinvitar} boton="Crear enlace nuevo" clase="boton-claro">{c}</Formulario></div>}
      {e.activa ? <Confirmar boton="Desactivar empresa" titulo={`¿Desactivar ${e.nombre}?`} texto={`${e.usuarios === 1 ? 'Su usuario no podrá' : `Sus ${e.usuarios} usuarios no podrán`} entrar al panel ni a la app. Los agentes se detienen y la app se bloquea en sus computadores. Sus datos se conservan.`} si="Desactivar empresa" no="Dejarla activa" accion={estadoEmpresa}>{c}<input type="hidden" name="activa" value="0" /></Confirmar> : <Formulario accion={estadoEmpresa} boton="Activar empresa">{c}<input type="hidden" name="activa" value="1" /></Formulario>}
      <p className="text-sm text-niebla">Sin internet, la app se bloquea cuando pasa {h === 1 ? '1 hora' : `${h} horas`} sin confirmar su permiso.</p></>}</div></>; };
  return <><Refrescar cada={20} /><Cabecera titulo="Empresas" accion={<Link className="boton" href="/maestro/nueva">Crear empresa</Link>}>Tu panel maestro. Solo tú ves esta pantalla.</Cabecera>
    <section aria-label="Resumen" className="caja grid! grid-cols-2 gap-6! lg:grid-cols-4"><Cifra titulo="Empresas activas" valor={activas.length} meta={l.length} /><Cifra titulo="Apps encendidas" valor={activas.filter((e) => encendido(e.visto)).length} meta={activas.length} /><Cifra titulo="Usuarios" valor={l.reduce((n, e) => n + e.usuarios, 0)} /><Cifra titulo="Invitaciones sin aceptar" valor={activas.filter((e) => !e.aceptada).length} /></section>
    <Tablero titulo="Tus empresas" buscar="Buscar por nombre o ID" pestanas={[['todas', 'Todas'], ['activas', 'Activas'], ['no', 'Desactivadas']]} vacio={{ no: 'Ninguna empresa está desactivada.' }}
      filas={l.map((e) => ({ id: e.id, titulo: e.nombre, sub: e.codigo, tab: ['todas', e.activa ? 'activas' : 'no'], marca: e.activa ? [app(e), encendido(e.visto) ? 'ok' : 'neutro'] : ['Desactivada', 'mal'] }))} detalles={Object.fromEntries(l.map((e) => [e.id, ficha(e)]))} /></>;
}
