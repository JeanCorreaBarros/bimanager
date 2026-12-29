import Link from 'next/link';
import { Navegacion } from './cliente';
const TONOS = { ok: 'bg-[#dff3e6] text-[#1d5c37]', mal: 'bg-[#ffe1d6] text-[#8f2f10]', aviso: 'bg-[#ffecc7] text-[#6b4300]', neutro: 'bg-[#e9e4f6] text-[#43336f]' };
export const Marca = ({ tono = 'neutro', children }) => <span className={`inline-block whitespace-nowrap rounded-md px-2.5 py-0.5 text-sm font-extrabold ${TONOS[tono]}`}>{children}</span>;
export const Logo = () => <img src="/logo.png" alt="Bi-voo" className="w-24 rounded-md bg-white px-2 py-1.5" />;
export const Codigo = ({ children }) => <span className="whitespace-nowrap font-extrabold tracking-wider">{children}</span>;
export const Cabecera = ({ titulo, children, accion }) => <div className="flex flex-wrap items-end justify-between gap-4"><div><h1>{titulo}</h1>{children && <p className="mt-1.5 max-w-[62ch] text-gris">{children}</p>}</div>{accion}</div>;
export const Tabla = ({ titulos, children, vacio, ancho = 'min-w-[820px]' }) => (vacio ? <p className="caja text-gris">{vacio}</p> : <div className="overflow-x-auto rounded-xl border border-linea bg-white" tabIndex={0} role="region" aria-label="Tabla"><table className={`tabla ${ancho}`}><thead><tr>{titulos.map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead><tbody>{children}</tbody></table></div>);
export function Marco({ grupo, nombre, codigo, enlaces, volver, persona, children }) {
  return <div className="flex min-h-screen flex-col md:flex-row">
    <aside className="flex shrink-0 flex-col gap-4 bg-noche px-3.5 py-5 text-white md:w-60 md:gap-5">
      <div className="pl-2"><Logo /></div>
      <div className="rounded-lg bg-noche2 px-3 py-2.5"><div className="text-sm text-lila">{grupo}</div><div className="font-extrabold break-words">{nombre}</div>{codigo && <div className="text-sm text-lila">{codigo}</div>}</div>
      <Navegacion enlaces={enlaces} />
      <div className="flex flex-wrap items-center gap-x-4 md:mt-auto md:flex-col md:items-stretch">
        {volver && <Link href={volver[1]} className="flex min-h-11 items-center px-3 font-bold text-lila underline underline-offset-2">{volver[0]}</Link>}
        <form action="/salir" method="post"><button className="min-h-11 px-3 text-left font-bold text-lila underline underline-offset-2">Cerrar sesión de {persona}</button></form>
      </div>
    </aside>
    <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-7 sm:px-8 lg:px-10">{children}</main>
  </div>;
}
const fmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });
export function hace(f) {
  if (!f) return 'Nunca'; const m = Math.floor((Date.now() - new Date(f)) / 60000); if (m < 2) return 'Ahora'; if (m < 60) return `Hace ${m} min`;
  const h = Math.floor(m / 60); if (h < 24) return `Hace ${h} ${h === 1 ? 'hora' : 'horas'}`; const d = Math.floor(h / 24); return d < 30 ? `Hace ${d} ${d === 1 ? 'día' : 'días'}` : fmt.format(new Date(f));
}
export const encendido = (f) => !!f && Date.now() - new Date(f) < 3 * 60000;
export const ESTADOS = { por_contactar: ['Por contactar', 'neutro'], contactada: ['Contactada', 'neutro'], respondio: ['Respondió', 'aviso'], con_reunion: ['Con reunión', 'ok'], ganada: ['Ganada', 'ok'], descartada: ['Descartada', 'neutro'], no_contactar: ['No contactar', 'mal'] };
export const INSTALADOR = () => process.env.INSTALADOR_URL || 'https://github.com/JeanCorreaBarros/bimanager/releases/latest/download/Bi-vooManager-Instalador.exe';
export function Descarga({ codigo }) {
  return <><Cabecera titulo="Descargar la app">Instálala en cada computador donde trabajará {codigo ? 'tu equipo' : 'una empresa'}.</Cabecera>
    <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section className="caja"><h2>Bi-vooManager para Windows</h2><p className="text-gris">Para Windows 10 y 11 de 64 bits. Pesa unos 256 MB.</p><div><a className="boton" href={INSTALADOR()}>Descargar instalador</a></div><p className="text-gris">Windows puede avisar que no conoce al editor, porque el instalador todavía no tiene firma digital.</p></section>
      <section className="caja"><h2>Cómo se instala</h2><ol className="flex list-decimal flex-col gap-2.5 pl-5"><li>Descarga el instalador y ábrelo.</li><li>Escribe el ID de la empresa{codigo ? <>: <b>{codigo}</b>.</> : '.'}</li><li>Entra con tu correo y tu contraseña.</li><li>Conecta Claude en el computador que hará el trabajo.</li></ol></section>
    </div></>;
}
