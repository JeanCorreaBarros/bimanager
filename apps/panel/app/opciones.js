'use client';
import { useState } from 'react';
import { OPCIONES } from '../lib/opciones.js';
import { guardarExtras, guardarOpciones } from './acciones';
import { Formulario } from './cliente';
const APPS = [['escritorio', 'En el computador'], ['movil', 'En el celular']];
/** Lo que decide la empresa: qué funciona y en qué app se ve. l: [{ k, incluida, activa, escritorio, movil }] */
export function Opciones({ l }) {
  const [v, poner] = useState(() => Object.fromEntries(l.map((o) => [o.k, o]))), de = Object.fromEntries(OPCIONES.map((o) => [o[0], o])), si = l.filter((o) => o.incluida), no = l.filter((o) => !o.incluida);
  const casilla = (k, c, t, off) => <label className={`flex min-h-11 items-center gap-2.5 ${off ? 'text-gris' : ''}`}><input type="checkbox" name={`${k}.${c}`} value="1" checked={v[k][c]} onChange={(e) => poner({ ...v, [k]: { ...v[k], [c]: e.target.checked } })} className="size-5 shrink-0 accent-marca" /><span>{t}</span></label>;
  return <><Formulario accion={guardarOpciones} boton="Guardar opciones" className="caja gap-5" conserva><h2>Lo que trae tu plan</h2>
      <ul className="flex flex-col divide-y divide-linea">{si.map(({ k }) => { const [, t, x, m] = de[k], on = v[k].activa; return <li key={k} className="grid gap-x-6 gap-y-1 py-4 first:pt-0 last:pb-0 md:grid-cols-[1fr_auto] md:items-center"><div className="min-w-0"><p className="font-bold">{t}</p><p className="max-w-[60ch] text-gris">{x}</p></div>
        <div role="group" aria-label={t} className="flex flex-wrap gap-x-5"><input type="hidden" name={`${k}.hay`} value="1" />{m.apagar ? casilla(k, 'activa', 'Activa') : <input type="hidden" name={`${k}.activa`} value="1" />}{APPS.map(([c, n]) => m.ver?.includes(c) ? <span key={c}>{casilla(k, c, n, !on)}</span> : <input key={c} type="hidden" name={`${k}.${c}`} value="1" />)}</div></li>; })}</ul>
      <p className="max-w-[75ch] text-gris">Si quitas «Activa», los agentes dejan de hacerlo. Si quitas el computador o el celular, solo se oculta la pantalla. Oficina, Por aprobar, Ajustes y Documentación siempre se ven.</p></Formulario>
    {no.length > 0 && <section className="caja"><h2>No está en tu plan</h2><ul className="grid gap-4 sm:grid-cols-2">{no.map(({ k }) => <li key={k}><p className="font-bold">{de[k][1]}</p><p className="text-gris">{de[k][2]}</p></li>)}</ul><p className="text-gris">Pide a quien administra Bi-vooManager un plan que lo incluya.</p></section>}</>;
}
/** Lo que decide el maestro para una sola empresa, por encima de su plan. */
export function Extras({ codigo, permisos, extras, opciones }) {
  const suyas = OPCIONES.filter(([k]) => opciones?.[k]?.activa === false).map(([, t]) => t.toLowerCase());
  return <details className="ficha mt-3"><summary className="cursor-pointer font-bold">Opciones de esta empresa{Object.keys(extras).length > 0 && `: ${Object.keys(extras).length} fuera del plan`}</summary><Formulario accion={guardarExtras} boton="Guardar opciones" clase="boton-claro" className="mt-4 flex flex-col gap-4" conserva><input type="hidden" name="codigo" value={codigo} />
    <p className="text-gris">Lo que elijas aquí manda sobre su plan y sobre lo que haga la empresa.</p><div className="grid gap-4 xl:grid-cols-2">{OPCIONES.map(([k, t]) => <label key={k} className="flex min-w-0 flex-col gap-1.5"><span className="font-bold">{t}</span><select name={k} className="campo" defaultValue={extras[k] === true ? 'si' : extras[k] === false ? 'no' : ''}><option value="">{permisos?.[k] ? 'Según su plan: incluida' : 'Según su plan: no incluida'}</option><option value="si">Permitir siempre</option><option value="no">Bloquear</option></select></label>)}</div>
    {suyas.length > 0 && <p className="text-gris">La empresa apagó por su cuenta: {suyas.join(', ')}.</p>}</Formulario></details>;
}
