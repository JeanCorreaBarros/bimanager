import { INSTALADOR, versionInstalador } from '../lib/instalador.js';
import { Barra, Marca, Presencia } from './cliente';
export function Marco({ children, ...barra }) { return <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-4 pt-5 pb-28 sm:px-7 lg:pb-10"><Presencia /><Barra {...barra} /><main className="flex min-w-0 flex-col gap-5">{children}</main></div>; }
export const Cabecera = ({ titulo, children, accion }) => <div className="flex flex-wrap items-center justify-between gap-4"><div className="min-w-0"><h1>{titulo}</h1>{children && <p className="mt-1 max-w-[65ch] text-gris">{children}</p>}</div>{accion && <div className="flex flex-wrap items-center gap-2.5">{accion}</div>}</div>;
/** Cifra grande con su barra. Sin meta, solo la cifra. */
export const Cifra = ({ titulo, valor, meta }) => <div className="flex min-w-0 flex-col gap-1"><p className="text-gris">{titulo}</p><p className="text-3xl font-normal sm:text-[34px]">{valor ?? 'Sin datos'}{meta != null && valor != null && <span className="text-lg text-gris"> de {meta}</span>}</p>{meta != null && valor != null && <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-lila2"><div className="rayas h-full rounded-full" style={{ width: `${meta ? Math.min(100, (valor / meta) * 100) : 0}%` }} /></div>}</div>;
export const Dato = ({ titulo, children }) => <div className="ficha min-w-0"><dt className="text-sm text-gris">{titulo}</dt><dd className="mt-1 text-lg leading-snug break-words">{children}</dd></div>;
/** Tarjeta vertical: verde lima cuando está conectado. */
export const Conexion = ({ titulo, estado }) => { const on = estado === 'conectado'; return <div className={`flex min-h-28 min-w-0 flex-1 flex-col justify-between rounded-[20px] p-4 ${on ? 'bg-marca text-white' : 'bg-lila'}`}><p className="font-bold">{titulo}</p><p className={`text-sm ${on ? '' : 'text-gris'}`}>{{ conectado: 'Conectado', falta: 'Falta conectar', error: 'Necesita atención' }[estado] || 'Sin datos'}</p></div>; };
const fmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });
export function hace(f) {
  if (!f) return 'Nunca'; const m = Math.floor((Date.now() - new Date(f)) / 60000); if (m < 2) return 'Ahora'; if (m < 60) return `Hace ${m} min`;
  const h = Math.floor(m / 60); if (h < 24) return `Hace ${h} ${h === 1 ? 'hora' : 'horas'}`; const d = Math.floor(h / 24); return d < 30 ? `Hace ${d} ${d === 1 ? 'día' : 'días'}` : fmt.format(new Date(f));
}
export const encendido = (f) => !!f && Date.now() - new Date(f) < 3 * 60000;
export const ESTADOS = { por_contactar: ['Por contactar', 'neutro'], contactada: ['Contactada', 'neutro'], respondio: ['Respondió', 'aviso'], con_reunion: ['Con reunión', 'ok'], ganada: ['Ganada', 'ok'], descartada: ['Descartada', 'neutro'], no_contactar: ['No contactar', 'mal'] };
export const E_ORDEN = { en_espera: ['En espera', 'aviso'], trabajando: ['Trabajando', 'ok'], hecha: ['Hecha', 'neutro'], fallo: ['No se pudo', 'mal'] };
export const E_PIEZA = { por_aprobar: ['Por aprobar', 'aviso'], aprobada: ['Aprobada', 'ok'], rechazada: ['Rechazada', 'mal'], enviada: ['Enviada', 'neutro'] };
export async function Descarga({ codigo }) {
  const version = await versionInstalador();
  return <><Cabecera titulo="Descargar la app">Instálala en el computador donde trabajarán los agentes.</Cabecera>
    <div className="grid items-start gap-5 lg:grid-cols-[1.2fr_1fr]"><section className="caja gap-5"><div className="flex flex-wrap items-center gap-3"><h2 className="text-3xl font-normal">Bi-vooManager para Windows</h2>{version && <Marca>Versión {version}</Marca>}</div><p className="text-gris">Windows 10 y 11 de 64 bits. Pesa unos 256 MB.</p><div><a className="boton" href={INSTALADOR()}>Descargar {version ? `versión ${version}` : 'instalador'}</a></div><p className="text-gris">Windows puede avisar que no conoce al editor, porque el instalador todavía no tiene firma digital.</p>{version && <p className="text-gris">¿Ya la tienes? En Windows, abre Configuración, Aplicaciones y busca Bi-vooManager. Si el número es menor que {version}, instala esta encima. Tus datos no se borran.</p>}</section>
      <section className="caja"><h2>Cómo se instala</h2><ol className="flex list-decimal flex-col gap-3 pl-5"><li>Descarga el instalador y ábrelo.</li><li>Escribe el ID de la empresa{codigo ? <>: <b className="text-marca2">{codigo}</b>.</> : '.'}</li><li>Entra con tu correo y tu contraseña.</li><li>Conecta Claude en el computador que hará el trabajo.</li></ol></section></div></>;
}

/** Aviso de algo que el plan de la empresa no trae. */
export const FueraDelPlan = ({ plan, children }) => <section className="caja"><h2>No está en tu plan {plan.nombre}</h2><p className="max-w-[65ch] text-gris">{children} Pide a quien administra Bi-vooManager un plan que lo incluya.</p></section>;
