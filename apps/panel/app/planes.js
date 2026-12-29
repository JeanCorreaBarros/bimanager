'use client';
import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { OPCIONES } from '../lib/opciones.js';
import { borrarPlan, guardarPlan } from './acciones';
import { Campo, Confirmar, Formulario } from './cliente';
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export function Planes({ l }) {
  const [abierto, abrir] = useState(null), cerrar = () => abrir(null);
  return <><div className="grid items-stretch gap-5 md:grid-cols-2 2xl:grid-cols-4">{l.map((p) => abierto === p.id ? <section key={p.id} aria-label={`Editar ${p.nombre}`} className="caja md:col-span-2 2xl:col-span-4"><h2>Editar {p.nombre}</h2><Form p={p} cerrar={cerrar} /></section> : <section key={p.id} className="caja"><div><h2 className="text-2xl break-words">{p.nombre}</h2><p className="mt-1 text-gris">{p.descripcion}</p></div>
    <dl className="grid grid-cols-3 gap-2 lg:grid-cols-3">{[['Computadores', p.equipos], ['Usuarios', p.usuarios], ['Agentes propios', p.agentes]].map(([t, n]) => <div key={t} className="flex min-w-0 flex-col-reverse justify-end"><dt className="text-sm text-gris">{t}</dt><dd className="text-3xl">{n}</dd></div>)}</dl>
    <ul className="flex flex-col gap-2">{OPCIONES.map(([k, t]) => { const si = p.permisos[k] === true; return <li key={k} className={`flex items-center gap-2.5 ${si ? '' : 'text-gris'}`}>{si ? <Check size={18} aria-hidden="true" className="shrink-0 text-marca" /> : <Minus size={18} aria-hidden="true" className="shrink-0" />}<span>{t}{!si && <span className="sr-only"> (no incluido)</span>}</span></li>; })}</ul>
    <div className="mt-auto flex flex-col gap-3 border-t border-linea pt-4"><p className="text-gris">{p.empresas ? cta(p.empresas, 'empresa lo tiene', 'empresas lo tienen') : 'Ninguna empresa lo tiene'}</p><div className="flex flex-wrap gap-2.5"><button type="button" className="boton-claro" onClick={() => abrir(p.id)}>Editar</button>{!p.empresas && l.length > 1 && <Confirmar boton="Quitar" titulo={`¿Quitar el plan ${p.nombre}?`} texto="Ninguna empresa lo está usando. No se puede recuperar." si="Quitar plan" accion={borrarPlan}><input type="hidden" name="id" value={p.id} /></Confirmar>}</div></div></section>)}</div>
    {abierto === 'nuevo' ? <section className="caja"><h2>Plan nuevo</h2><Form cerrar={cerrar} /></section> : <div><button type="button" className="boton" onClick={() => abrir('nuevo')}><Plus size={18} aria-hidden="true" />Crear otro plan</button></div>}</>;
}
function Form({ p, cerrar }) {
  return <Formulario accion={guardarPlan} boton="Guardar plan" className="flex max-w-[860px] flex-col gap-5" alListo={cerrar} junto={<button type="button" className="boton-linea" onClick={cerrar}>Cancelar</button>}>{p && <input type="hidden" name="id" value={p.id} />}
    <div className="grid gap-4 sm:grid-cols-2"><Campo etiqueta="Nombre" name="nombre" minLength={2} maxLength={40} defaultValue={p?.nombre} autoComplete="off" /><Campo etiqueta="Descripción (opcional)" name="descripcion" maxLength={160} required={false} defaultValue={p?.descripcion} autoComplete="off" /></div>
    <div className="grid gap-4 sm:grid-cols-3"><Campo etiqueta="Computadores con agentes" name="equipos" type="number" min={1} max={50} defaultValue={p?.equipos ?? 1} ayuda="Cuántos trabajan a la vez." /><Campo etiqueta="Usuarios" name="usuarios" type="number" min={1} max={500} defaultValue={p?.usuarios ?? 3} /><Campo etiqueta="Agentes propios" name="agentes" type="number" min={0} max={12} defaultValue={p?.agentes ?? 0} ayuda="Además de los nueve de siempre." /></div>
    <fieldset className="min-w-0"><legend className="mb-3 font-bold">Qué incluye</legend><div className="grid gap-4 sm:grid-cols-2">{OPCIONES.map(([k, t, x]) => <label key={k} className="flex items-start gap-3"><input type="checkbox" name={k} value="1" defaultChecked={p?.permisos[k] === true} className="mt-1 size-5 shrink-0 accent-marca" /><span><span className="font-bold">{t}</span><span className="block text-sm text-gris">{x}</span></span></label>)}</div></fieldset>
    {p?.empresas > 0 && <p className="ficha">{cta(p.empresas, 'empresa tiene', 'empresas tienen')} este plan. Si quitas algo, se apaga en {p.empresas === 1 ? 'su app' : 'sus apps'}, pero no se borra.</p>}</Formulario>;
}
