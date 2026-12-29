'use client';
import { useState } from 'react';
import { Bot, Building2, Check, Minus, Monitor, Plus, Users } from 'lucide-react';
import { OPCIONES } from '../lib/opciones.js';
import { borrarPlan, guardarPlan } from './acciones';
import { Campo, Confirmar, Formulario } from './cliente';
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const LIMITES = [['equipos', 'computador', 'computadores', Monitor], ['usuarios', 'usuario', 'usuarios', Users], ['agentes', 'agente propio', 'agentes propios', Bot]];
const trae = (p, k) => p.permisos[k] === true, usan = (n) => (n ? cta(n, 'empresa lo tiene', 'empresas lo tienen') : 'Ninguna empresa lo tiene');
/** Qué contar de un plan: solo lo que suma, si el anterior cabe entero dentro de él. */
function suma(p, antes) {
  const suyas = OPCIONES.filter(([k]) => trae(p, k)); if (!antes || OPCIONES.some(([k]) => trae(antes, k) && !trae(p, k))) return { titulo: 'Incluye', lista: suyas };
  const lista = suyas.filter(([k]) => !trae(antes, k)); return { titulo: lista.length ? `Todo lo de ${antes.nombre}, y además` : `Las mismas opciones de ${antes.nombre}`, lista };
}
export function Planes({ l }) {
  const [abierto, abrir] = useState(null), cerrar = () => abrir(null), editado = l.find((p) => p.id === abierto);
  if (editado || abierto === 'nuevo') return <section className="caja"><h2>{editado ? `Editar ${editado.nombre}` : 'Plan nuevo'}</h2><Form key={abierto} p={editado} cerrar={cerrar} /></section>;
  return <><div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">{l.map((p, i) => <Plan key={p.id} p={p} antes={l[i - 1]} mayor={l.length > 1 && i === l.length - 1} unico={l.length === 1} editar={() => abrir(p.id)} />)}</div>
    <div><button type="button" className="boton" onClick={() => abrir('nuevo')}><Plus size={18} aria-hidden="true" />Crear otro plan</button></div><Comparar l={l} /></>;
}
function Plan({ p, antes, mayor, unico, editar }) {
  const { titulo, lista } = suma(p, antes), suave = mayor ? 'text-[#efe6ff]' : 'text-gris';
  return <section className="flex min-w-0 flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_6px_26px_rgb(94_52_190/.08)]">
    <div className={`m-2 flex flex-col gap-5 rounded-[20px] p-4 sm:p-5 ${mayor ? 'bg-marca text-white' : 'bg-lila'}`}><div className="md:min-h-[6.5rem]"><h2 className="text-3xl break-words">{p.nombre}</h2><p className={`mt-1.5 ${suave}`}>{p.descripcion}</p></div>
      <ul className="flex flex-col gap-2.5">{LIMITES.map(([k, uno, varios, Icono]) => <li key={k} className="flex min-h-8 items-center gap-3"><Icono size={20} aria-hidden="true" className={`shrink-0 ${mayor ? 'text-white' : 'text-marca'}`} />{p[k] ? <span><b className="text-xl">{p[k]}</b> {p[k] === 1 ? uno : varios}</span> : <span className={suave}>Sin {varios}</span>}</li>)}</ul></div>
    <div className="flex flex-1 flex-col gap-3 px-6 pt-3 pb-6 sm:px-7"><h3 className="font-bold">{titulo}</h3>
      {lista.length > 0 ? <ul className="flex flex-col gap-2">{lista.map(([k, t]) => <li key={k} className="flex items-start gap-2.5"><Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-marca" />{t}</li>)}</ul> : <p className="text-gris">Cambia la capacidad: computadores, usuarios y agentes.</p>}
      <div className="mt-auto flex flex-col gap-3 pt-4"><p className="flex items-center gap-2 text-gris"><Building2 size={18} aria-hidden="true" className="shrink-0" />{usan(p.empresas)}</p><div className="flex flex-wrap gap-2.5"><button type="button" className="boton-claro" aria-label={`Editar ${p.nombre}`} onClick={editar}>Editar</button>{!p.empresas && !unico && <Confirmar boton="Quitar" titulo={`¿Quitar el plan ${p.nombre}?`} texto="Ninguna empresa lo está usando. No se puede recuperar." si="Quitar plan" accion={borrarPlan}><input type="hidden" name="id" value={p.id} /></Confirmar>}</div></div></div></section>;
}
/** Todas las opciones de todos los planes, una junto a otra. */
function Comparar({ l }) {
  const celda = 'px-3 py-3 text-center', fijo = 'sticky left-0 z-1 bg-white py-3 pr-4 text-left';
  return <section className="caja" aria-labelledby="comparar"><h2 id="comparar">Comparar planes</h2><div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="comparar"><table className="w-full min-w-[640px] border-collapse">
    <thead><tr className="border-b border-linea"><th scope="col" className={fijo}><span className="sr-only">Opción</span></th>{l.map((p) => <th key={p.id} scope="col" className={`${celda} font-bold`}>{p.nombre}</th>)}</tr></thead>
    <tbody>{LIMITES.map(([k, , t]) => <tr key={k} className="border-b border-linea"><th scope="row" className={`${fijo} font-normal first-letter:uppercase`}>{t}</th>{l.map((p) => <td key={p.id} className={`${celda} text-lg font-bold`}>{p[k]}</td>)}</tr>)}
      {OPCIONES.map(([k, t]) => <tr key={k} className="border-b border-linea last:border-0"><th scope="row" className={`${fijo} font-normal`}>{t}</th>{l.map((p) => <td key={p.id} className={celda}>{trae(p, k) ? <Check size={20} role="img" aria-label="Incluido" className="mx-auto text-marca" /> : <Minus size={20} role="img" aria-label="No incluido" className="mx-auto text-[#b6abcf]" />}</td>)}</tr>)}</tbody></table></div></section>;
}
function Form({ p, cerrar }) {
  return <Formulario accion={guardarPlan} boton="Guardar plan" className="flex max-w-[860px] flex-col gap-5" alListo={cerrar} junto={<button type="button" className="boton-linea" onClick={cerrar}>Cancelar</button>}>{p && <input type="hidden" name="id" value={p.id} />}
    <div className="grid gap-4 sm:grid-cols-2"><Campo etiqueta="Nombre" name="nombre" minLength={2} maxLength={40} defaultValue={p?.nombre} autoComplete="off" /><Campo etiqueta="Descripción (opcional)" name="descripcion" maxLength={160} required={false} defaultValue={p?.descripcion} autoComplete="off" /></div>
    <div className="grid gap-4 sm:grid-cols-3"><Campo etiqueta="Computadores con agentes" name="equipos" type="number" min={1} max={50} defaultValue={p?.equipos ?? 1} ayuda="Cuántos trabajan a la vez." /><Campo etiqueta="Usuarios" name="usuarios" type="number" min={1} max={500} defaultValue={p?.usuarios ?? 3} /><Campo etiqueta="Agentes propios" name="agentes" type="number" min={0} max={12} defaultValue={p?.agentes ?? 0} ayuda="Además de los nueve de siempre." /></div>
    <fieldset className="min-w-0"><legend className="mb-3 font-bold">Qué incluye</legend><div className="grid gap-4 sm:grid-cols-2">{OPCIONES.map(([k, t, x]) => <label key={k} className="flex items-start gap-3"><input type="checkbox" name={k} value="1" defaultChecked={p?.permisos[k] === true} className="mt-1 size-5 shrink-0 accent-marca" /><span><span className="font-bold">{t}</span><span className="block text-sm text-gris">{x}</span></span></label>)}</div></fieldset>
    {p?.empresas > 0 && <p className="ficha">{cta(p.empresas, 'empresa tiene', 'empresas tienen')} este plan. Si quitas algo, se apaga en {p.empresas === 1 ? 'su app' : 'sus apps'}, pero no se borra.</p>}</Formulario>;
}
