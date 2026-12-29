import { resultados } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { Linea } from '../../../detalles';
import { Cabecera, Cifra } from '../../../ui';
export const metadata = { title: 'Resultados' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), { estados: e, mes, bitacora } = await resultados(yo), s = (...k) => k.reduce((n, x) => n + (e[x] || 0), 0), total = Object.values(e).reduce((a, b) => a + b, 0);
  // Cada paso cuenta también a quienes ya llegaron más lejos.
  const pasos = [['Encontradas', total], ['Contactadas', s('contactada', 'respondio', 'con_reunion', 'ganada')], ['Respondieron', s('respondio', 'con_reunion', 'ganada')], ['Con reunión', s('con_reunion', 'ganada')], ['Ganadas', s('ganada')]];
  return <><Cabecera titulo="Resultados">Cuentas hechas con lo que hay hoy en el panel.</Cabecera>
    <section aria-label="Últimos 30 días" className="caja"><h2>Últimos 30 días</h2><div className="grid grid-cols-2 gap-6 md:grid-cols-3"><Cifra titulo="Mensajes enviados" valor={mes.mensajes} /><Cifra titulo="Contenido aprobado" valor={mes.contenido} /><Cifra titulo="Órdenes hechas" valor={mes.ordenes} /></div></section>
    <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]"><section className="claro rounded-[30px] bg-white p-5 text-noche sm:p-7"><h2>De la búsqueda a la venta</h2>{total ? <ol className="mt-5 flex flex-col gap-4">{pasos.map(([t, n]) => <li key={t} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3"><span className="font-bold">{t}</span><span aria-hidden="true" className="h-9 overflow-hidden rounded-full bg-papel"><span className="rayas block h-full rounded-full" style={{ width: `${(n / total) * 100}%` }} /></span><span className="text-right text-xl">{n}</span></li>)}</ol> : <p className="mt-3 text-gris">Todavía no hay empresas.</p>}{(s('no_contactar') > 0 || s('descartada') > 0) && <p className="mt-5 text-gris">Pidieron la baja: {s('no_contactar')}. Descartadas: {s('descartada')}.</p>}</section>
      {puede(yo.rol, 'administrar') && <section className="caja"><h2>Quién hizo qué</h2>{bitacora.length ? <Linea l={bitacora.slice(0, 15)} quien /> : <p className="text-niebla">Todavía no hay nada anotado.</p>}</section>}</div></>;
}
