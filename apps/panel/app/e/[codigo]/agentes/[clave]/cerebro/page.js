import Link from 'next/link';
import { notFound } from 'next/navigation';
import { diseno, funciones } from '../../../../../../lib/diseno.js';
import { puede } from '../../../../../../lib/permisos.js';
import { incluye, planDe } from '../../../../../../lib/planes.js';
import { deEmpresa } from '../../../../../../lib/sesion.js';
import { CerebroAgente } from '../../../../../cerebro';
import { Cabecera } from '../../../../../ui';
export const metadata = { title: 'Cerebro del agente' };
// Lo que cada agente del equipo de siempre ya sabe hacer.
const BASE = { directora: ['Entender tus órdenes', 'Repartir la búsqueda', 'Resumir el día'], investigador: ['Buscar empresas', 'Guardar la fuente de cada dato'], analista: ['Detectar problemas comprobables', 'Puntuar de 0 a 100'], estratega: ['Elegir qué servicio ofrecer'], redactora: ['Escribir el primer mensaje', 'Escribir los seguimientos'], creador: ['Preparar publicaciones', 'Escribir guiones de video'], demos: ['Preparar muestras'], ventas: ['Preparar reuniones', 'Escribir propuestas'], calidad: ['Revisar datos y enlaces', 'Corregir la ortografía'] };
export default async function P({ params }) {
  const yo = await deEmpresa(params), { clave } = await params, [d, todas, plan] = await Promise.all([diseno(yo), funciones(yo), planDe(yo.empresa_id)]), a = d.equipo.find((x) => x.clave === clave); if (!a) notFound(); const b = `/e/${yo.codigo}/agentes`, dueno = puede(yo.rol, 'administrar');
  const l = todas.filter((f) => f.clave === clave).map((f) => ({ ...f, creada: new Date(f.creada).toISOString() }));
  return <><Cabecera titulo={`Cerebro de ${a.nombre}`} accion={<>{dueno && <Link className="boton-linea" href={`${b}/${clave}`}>Permisos y aspecto</Link>}<Link className="boton-linea" href={b}>Volver a los agentes</Link></>}>Cada función que aprende suma neuronas: una por cada paso.</Cabecera>
    <CerebroAgente clave={clave} nombre={a.nombre} base={a.propio ? [a.oficio] : BASE[clave] || [a.oficio]} funciones={l} enlaces={(a.enlaces || []).map((e) => e)} dueno={dueno && incluye(plan, 'ensenar')} falta={incluye(plan, 'ensenar') ? '' : plan.nombre} /></>;
}
