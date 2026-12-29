import { equipos } from '../../../../lib/negocio.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { puede } from '../../../../lib/permisos.js';
import { desconectar, ponerATrabajar } from '../../../acciones';
import { Formulario, Refrescar } from '../../../cliente';
import { Cabecera, Marca, Tabla, hace } from '../../../ui';
export const metadata = { title: 'Equipos y Claude' };
const S = { conectado: ['Conectado', 'ok'], falta: ['Falta conectar', 'aviso'], error: ['Necesita atención', 'mal'] };
export default async function P({ params }) {
  const yo = await deEmpresa(params), l = await equipos(yo), manda = puede(yo.rol, 'administrar'), t = l.find((k) => k.trabaja);
  return <><Refrescar cada={20} /><Cabecera titulo="Equipos y Claude">Los agentes trabajan en un solo computador. En los demás se ven los mismos datos.</Cabecera>
    <Tabla vacio={!l.length && 'Ningún computador ha entrado todavía. Descarga la app e inicia sesión con el ID de la empresa.'} titulos={['Computador', 'Quién lo usa', 'Función', 'Conexión', ...(manda ? ['Acción'] : [])]}>{l.map((k) => <tr key={k.id}><th scope="row">{k.nombre}</th><td>{k.usuario || 'Nadie'}</td><td><Marca tono={k.trabaja ? 'ok' : 'neutro'}>{k.trabaja ? 'Trabaja' : k.conectado ? 'Solo consulta' : 'Sesión cerrada'}</Marca></td><td>{hace(k.visto)}</td>
      {manda && <td><div className="flex flex-wrap gap-2">{!k.trabaja && k.conectado && <Formulario accion={ponerATrabajar} boton="Que trabaje este" clase="boton-claro" className="flex flex-col gap-2"><input type="hidden" name="id" value={k.id} /></Formulario>}<Formulario accion={desconectar} boton="Desconectar" clase="boton-peligro" className="flex flex-col gap-2"><input type="hidden" name="id" value={k.id} /></Formulario></div></td>}</tr>)}</Tabla>
    <div className="grid items-start gap-6 lg:grid-cols-2"><section className="caja"><h2>Con qué Claude trabaja</h2>{yo.propia ? <><p className="font-extrabold">Tu cuenta de Claude</p><p className="text-gris">Solo sirve para {yo.empresa}, en tu computador. Las demás empresas usan su propia clave.</p></> : <><p className="font-extrabold">Clave propia de la empresa</p><p className="text-gris">Tu empresa paga lo que usa. La clave se escribe en la app, nunca en este panel.</p></>}</section>
      <section className="caja"><h2>Dónde quedan las claves</h2><p>La clave de Claude y la del correo se escriben en la app y quedan cifradas en ese computador. Este panel solo muestra si están conectadas.</p><ul className="flex flex-col gap-2">{[['claude', 'Claude'], ['correo', 'Correo de la empresa'], ['voz', 'Voz para los videos']].map(([k, n]) => { const [x, tono] = S[t?.estado?.[k]] || ['Sin datos', 'neutro']; return <li key={k} className="flex items-center justify-between gap-3"><span>{n}</span><Marca tono={tono}>{x}</Marca></li>; })}</ul></section></div></>;
}
