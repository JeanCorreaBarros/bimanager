// Fichas oscuras que se abren a la derecha de cada lista.
import { huella } from '../lib/seguridad.js';
import { cancelarOrden, decidir, desconectar, enlaceUsuario, ponerATrabajar, quitarUsuario } from './acciones';
import { Confirmar, Formulario, Iniciales, Marca } from './cliente';
import { Dato, E_ORDEN, E_PIEZA, ESTADOS, hace } from './ui';
const Titulo = ({ t, sub, marca, de }) => <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-4">{de && <Iniciales de={de} grande />}<div className="min-w-0"><h3 className="text-2xl leading-tight font-normal break-words sm:text-[28px]">{t}</h3>{sub && <p className="mt-1 text-niebla">{sub}</p>}</div></div>{marca && <Marca tono={marca[1]}>{marca[0]}</Marca>}</div>;
export function DePieza({ p, manda }) {
  const abierta = p.estado === 'por_aprobar' && manda && !p.baja, msg = p.tipo === 'mensaje', id = <input type="hidden" name="id" value={String(p.id)} />, h = huella(p.asunto + '\n' + p.cuerpo);
  return <><Titulo t={p.titulo} sub={p.detalle} marca={E_PIEZA[p.estado]} />
    {abierta ? <div className="flex flex-col gap-3"><Formulario key={h} accion={decidir} boton={msg ? 'Aprobar para enviar' : 'Aprobar'}>{id}<input type="hidden" name="que" value="aprobar" /><input type="hidden" name="antes" value={h} />
      {msg && <label className="flex flex-col gap-1.5"><span className="font-bold">Asunto</span><input className="campo" name="asunto" maxLength={200} defaultValue={p.asunto} /></label>}<label className="flex flex-col gap-1.5"><span className="font-bold">Texto</span><textarea className="campo" name="cuerpo" required maxLength={5000} rows={11} defaultValue={p.cuerpo} /></label><p className="text-niebla">{msg ? 'Al aprobar, el computador que trabaja puede enviarlo.' : 'Al aprobar, el computador que trabaja puede prepararlo. Lo publicas tú.'}</p></Formulario>
      <div><Confirmar boton="Rechazar" titulo="¿Rechazar esto?" texto="No se enviará ni se publicará, y no se puede deshacer." si="Rechazar" accion={decidir}>{id}<input type="hidden" name="que" value="rechazar" /></Confirmar></div></div>
      : <>{p.asunto && <p className="mb-3 text-lg">{p.asunto}</p>}<p className="ficha break-words whitespace-pre-wrap">{p.cuerpo}</p>{p.baja && <p className="mt-4 font-bold text-[#ffb3a3]">Esta empresa pidió que no se le escriba más.</p>}{p.decidida_por && <p className="mt-4 text-niebla">{p.estado === 'rechazada' ? 'Rechazó' : 'Aprobó'} {p.decidida_por}, {hace(p.decidida_en).toLowerCase()}.{p.enviada_en && ` Enviado ${hace(p.enviada_en).toLowerCase()}.`}</p>}</>}</>;
}
export function DeOrden({ o, manda }) {
  return <><Titulo t={o.texto} marca={E_ORDEN[o.estado]} /><dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="La pidió">{o.pedida_por}</Dato><Dato titulo="Cuándo">{hace(o.creada)}</Dato><Dato titulo="Computador">{o.equipo || 'Todavía ninguno'}</Dato><Dato titulo="Último cambio">{hace(o.actualizada)}</Dato></dl>
    {o.resultado && <div className="ficha mt-3"><p className="text-sm text-niebla">Resultado</p><p className="mt-1 break-words whitespace-pre-wrap">{o.resultado}</p></div>}{manda && o.estado === 'en_espera' && <div className="mt-5"><Formulario accion={cancelarOrden} boton="Cancelar orden" clase="boton-linea"><input type="hidden" name="id" value={String(o.id)} /></Formulario></div>}</>;
}
export function DeCliente({ c, piezas = [] }) {
  return <><Titulo de={c.nombre} t={c.nombre} sub={c.sector === 'Sin confirmar' ? 'Sector sin confirmar' : c.sector} marca={ESTADOS[c.estado]} /><dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="Ciudad">{c.ciudad}</Dato><Dato titulo="Último contacto">{c.ultimo_contacto ? hace(c.ultimo_contacto) : 'Ninguno'}</Dato><Dato titulo="Lo que sigue">{c.sigue || 'Nada pendiente'}</Dato><Dato titulo="Aprobó el último envío">{c.aprobo || 'Nadie todavía'}</Dato></dl>
    <h4 className="mt-6 mb-2 text-lg">Mensajes</h4>{piezas.length ? <ul className="flex flex-col gap-2">{piezas.map((p) => <li key={p.id} className="ficha"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{p.asunto || p.titulo}</p><Marca tono={E_PIEZA[p.estado][1]}>{E_PIEZA[p.estado][0]}</Marca></div><p className="mt-2 line-clamp-3 break-words whitespace-pre-wrap text-niebla">{p.cuerpo}</p></li>)}</ul> : <p className="text-niebla">Todavía no hay mensajes para esta empresa.</p>}</>;
}
export function DeAgente({ a, eventos, on }) {
  return <><Titulo de={a.nombre} t={a.nombre} sub={a.oficio} marca={E_AGENTE(a, on)} />{a.estado === 'trabajando' && a.tarea && <div className="ficha"><p className="text-sm text-niebla">{on ? 'Ahora' : 'Se quedó en'}</p><p className="mt-1 text-xl">{a.tarea}</p>{a.avance != null && <><div role="progressbar" aria-label="Avance" aria-valuenow={a.avance} aria-valuemin={0} aria-valuemax={100} className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15"><div className="rayas h-full rounded-full" style={{ width: `${a.avance}%` }} /></div><p className="mt-2 text-sm text-niebla">{a.avance} %</p></>}</div>}
    <h4 className="mt-6 mb-2 text-lg">Lo último que hizo</h4>{eventos.length ? <Linea l={eventos} /> : <p className="text-niebla">Sin actividad reciente.</p>}</>;
}
export const E_AGENTE = (a, on) => (!on ? ['Sin conexión', 'neutro'] : { trabajando: ['Trabajando', 'ok'], libre: ['Libre', 'neutro'], pausa: ['En pausa', 'aviso'] }[a.estado]);
export const Linea = ({ l, quien }) => <ol className="flex flex-col">{l.map((e) => <li key={e.id} className="relative border-l border-white/20 pb-4 pl-5 last:pb-0"><span aria-hidden="true" className="absolute top-2 -left-[5px] size-2.5 rounded-full bg-lima" /><p className="break-words">{e.texto || e.accion}</p><p className="text-sm text-niebla">{quien && (e.agente || e.quien) ? `${e.agente || e.quien}, ${hace(e.fecha).toLowerCase()}` : hace(e.fecha)}</p></li>)}</ol>;
export function DeUsuario({ u, yo, manda, rol }) {
  const id = <input type="hidden" name="id" value={u.id} />;
  return <><Titulo de={u.nombre} t={u.nombre} sub={u.correo} marca={u.activo ? ['Activo', 'ok'] : ['Invitado', 'aviso']} /><dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="Tipo">{rol}</Dato><Dato titulo="Última entrada">{hace(u.ultima_entrada)}</Dato></dl>
    {manda && u.id !== yo.id && !u.maestro && <div className="mt-5 flex flex-col gap-3"><Formulario accion={enlaceUsuario} boton="Crear enlace para su contraseña" clase="boton-claro">{id}</Formulario><div><Confirmar boton="Quitar acceso" titulo={`¿Quitar a ${u.nombre}?`} texto="Se cierra su sesión en el panel y en la app. Lo que hizo queda anotado." si="Quitar acceso" accion={quitarUsuario}>{id}</Confirmar></div></div>}</>;
}
export function DeEquipo({ k, manda }) {
  const id = <input type="hidden" name="id" value={k.id} />;
  return <><Titulo t={k.nombre} sub={k.tipo === 'movil' ? 'Celular' : 'Computador'} marca={F_EQUIPO(k)} /><dl className="grid gap-3 sm:grid-cols-2"><Dato titulo="Quién lo usa">{k.usuario || 'Nadie'}</Dato><Dato titulo="Conexión">{hace(k.visto)}</Dato></dl>
    {manda && <div className="mt-5 flex flex-wrap items-start gap-2.5">{!k.trabaja && k.conectado && k.tipo === 'escritorio' && <Formulario accion={ponerATrabajar} boton="Que trabaje este">{id}</Formulario>}<Confirmar boton="Desconectar" titulo={`¿Desconectar ${k.nombre}?`} texto="Tendrá que iniciar sesión otra vez. Si estaba trabajando, sus órdenes vuelven a la fila." si="Desconectar" accion={desconectar}>{id}</Confirmar></div>}</>;
}
export const F_EQUIPO = (k) => (k.trabaja ? ['Trabaja', 'ok'] : k.conectado ? ['Solo consulta', 'neutro'] : ['Sesión cerrada', 'aviso']);
