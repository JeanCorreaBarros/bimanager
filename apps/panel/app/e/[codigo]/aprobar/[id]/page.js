import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pieza } from '../../../../../lib/negocio.js';
import { deEmpresa } from '../../../../../lib/sesion.js';
import { huella } from '../../../../../lib/seguridad.js';
import { puede } from '../../../../../lib/permisos.js';
import { decidir } from '../../../../acciones';
import { Formulario } from '../../../../cliente';
import { Cabecera, Marca, hace } from '../../../../ui';
export const metadata = { title: 'Revisar' };
const E = { por_aprobar: ['Por aprobar', 'aviso'], aprobada: ['Aprobada', 'ok'], rechazada: ['Rechazada', 'mal'], enviada: ['Enviada', 'ok'] };
export default async function P({ params }) {
  const yo = await deEmpresa(params), p = await pieza(yo, (await params).id).catch((e) => (e.codigo === 404 ? notFound() : Promise.reject(e))), abierta = p.estado === 'por_aprobar' && puede(yo.rol, 'aprobar'), baja = p.cliente_estado === 'no_contactar';
  return <><Cabecera titulo={p.titulo} accion={<Marca tono={E[p.estado][1]}>{E[p.estado][0]}</Marca>}>{p.detalle}</Cabecera>
    <section className="caja max-w-3xl">{abierta && !baja ? <Formulario accion={decidir} boton={p.tipo === 'mensaje' ? 'Aprobar para enviar' : 'Aprobar'}><input type="hidden" name="id" value={String(p.id)} /><input type="hidden" name="que" value="aprobar" /><input type="hidden" name="antes" value={huella(p.asunto + '\n' + p.cuerpo)} />
      {p.tipo === 'mensaje' && <label className="flex flex-col gap-1.5"><span className="font-extrabold">Asunto</span><input className="campo" name="asunto" maxLength={200} defaultValue={p.asunto} /></label>}<label className="flex flex-col gap-1.5"><span className="font-extrabold">Texto</span><textarea className="campo" name="cuerpo" required maxLength={5000} rows={14} defaultValue={p.cuerpo} /></label><p className="text-gris">{p.tipo === 'mensaje' ? 'Al aprobar, el computador que trabaja puede enviarlo.' : 'Al aprobar, el computador que trabaja puede prepararlo. Lo publicas tú.'}</p></Formulario>
      : <>{p.asunto && <p><b>Asunto:</b> {p.asunto}</p>}<p className="break-words whitespace-pre-wrap">{p.cuerpo}</p>{baja && <p className="font-bold text-[#8f2f10]">Esta empresa pidió que no se le escriba más.</p>}{p.decidida_por && <p className="text-gris">{p.estado === 'rechazada' ? 'Rechazó' : 'Aprobó'} {p.decidida_por}, {hace(p.decidida_en).toLowerCase()}.</p>}</>}
      {abierta && <Formulario accion={decidir} boton="Rechazar" clase="boton-peligro"><input type="hidden" name="id" value={String(p.id)} /><input type="hidden" name="que" value="rechazar" /></Formulario>}</section>
    <Link className="enlace" href={`/e/${yo.codigo}`}>Volver al inicio</Link></>;
}
