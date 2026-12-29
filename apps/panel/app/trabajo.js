'use client';
import { useState } from 'react';
import { guardarIa, guardarMetas } from './acciones';
import { Campo, Formulario } from './cliente';
const Elegir = ({ nombre, v, poner, l }) => <div className="grid gap-3 md:grid-cols-2">{l.map(([k, t, x]) => <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-[20px] border-2 p-4 ${v === k ? 'border-marca bg-lila' : 'border-linea'}`}><input type="radio" name={nombre} value={k} checked={v === k} onChange={() => poner(k)} className="mt-1 size-5 shrink-0 accent-marca" /><span><b className="block">{t}</b><span className="text-gris">{x}</span></span></label>)}</div>;
/** Quién define el plan del día: la empresa, para todos, o cada computador. */
export function PlanDelDia({ t }) {
  const [plan, poner] = useState(t.plan), m = t.metas, N = (e, k, max, ayuda) => <Campo etiqueta={e} name={k} type="number" min={0} max={max} defaultValue={m[k]} ayuda={ayuda} />;
  return <Formulario accion={guardarMetas} boton="Guardar plan del día" className="caja gap-5" conserva><div><h2>Plan del día</h2><p className="mt-1 text-gris">Metas y horario de los agentes.</p></div>
    <Elegir nombre="plan" v={plan} poner={poner} l={[['app', 'Lo decide cada computador', 'Cada app cambia sus metas en Plan del día.'], ['panel', 'Lo decide la empresa', 'Todas las apps usan estas metas y no pueden cambiarlas.']]} />
    {plan === 'panel' && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{N('Clientes nuevos por día', 'empresasPorDia', 15, 'Los busca cada computador que trabaja.')}{N('Mensajes por día', 'mensajesPorDia', 30, 'Nunca pasa del límite de contactos de cada app.')}{N('Reels por día', 'contenidosPorDia', 6, 'Los prepara un solo computador.')}{N('Imágenes, historias o galerías por día', 'extrasPorDia', 4)}{N('Reuniones por semana', 'reunionesPorSemana', 50)}{N('Clientes ganados por mes', 'clientesPorMes', 50)}<label className="flex flex-col gap-1.5"><span className="font-bold">Hora de inicio</span><select name="inicio" className="campo" defaultValue={m.inicio}>{Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 5}>{i + 5}:00</option>)}</select></label></div>
      <label className="flex items-center gap-3"><input type="checkbox" name="finDeSemana" value="1" defaultChecked={m.finDeSemana} className="size-5 shrink-0 accent-marca" /><span className="font-bold">Buscar empresas también sábados y domingos</span></label></>}
    {plan === 'app' && t.plan === 'panel' && <p className="ficha">Al guardar, cada computador vuelve a las metas que tenía antes.</p>}</Formulario>;
}
/** Qué clave de IA usan los agentes. La clave guardada nunca se muestra otra vez. */
export function ClaveIa({ t }) {
  const [ia, poner] = useState(t.ia);
  return <Formulario key={`${t.ia}${t.pista}`} accion={guardarIa} boton="Guardar" className="caja gap-5" conserva><div><h2>Clave de IA</h2><p className="mt-1 text-gris">Con ella trabajan los agentes. Se crea en platform.claude.com y se paga por uso.</p></div>
    <Elegir nombre="ia" v={ia} poner={poner} l={[['app', 'Cada computador usa la suya', 'Se escribe en Ajustes de cada app y queda cifrada en ese computador.'], ['panel', 'Una sola para todos', 'La escribes aquí. Llega solo a los computadores que trabajan.']]} />
    {ia === 'panel' && (t.cifra ? <Campo etiqueta={t.hay ? 'Cambiar la clave (opcional)' : 'Clave de la API de Claude'} name="clave" type="password" required={!t.hay} maxLength={320} autoComplete="off" ayuda={t.hay ? `Hay una guardada que termina en ${t.pista}. Déjalo vacío para conservarla.` : 'Empieza por sk-ant-. Se guarda cifrada y no se vuelve a mostrar.'} /> : <p className="ficha">Este panel todavía no puede guardar claves. Quien lo administra debe poner CLAVE_SECRETA en el servidor.</p>)}
    {ia === 'app' && t.hay && <p className="ficha">Al guardar, la clave del panel se borra.</p>}</Formulario>;
}
