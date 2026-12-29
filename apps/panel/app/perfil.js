'use client';
// Sector y objetivos de una empresa: se preguntan al crearla y se cambian en su panel.
import Link from 'next/link';
import { useState } from 'react';
import { OPCIONES } from '../lib/opciones.js';
import { MODELOS, OBJETIVOS, recomendadas, SECTORES } from '../lib/sectores.js';
import { guardarPerfil } from './acciones';
import { Formulario } from './cliente';
const nombres = (s) => OPCIONES.filter(([k, , , m]) => m.apagar && k !== 'movil' && s.has(k)).map(([, t]) => t);
export function CamposPerfil({ perfil }) {
  const [sector, poner] = useState(perfil?.sector || ''), [obj, elegir] = useState(perfil?.objetivos || []), si = nombres(recomendadas(obj));
  return <><label className="flex flex-col gap-1.5"><span className="font-bold">Sector</span><select className="campo" name="sector" required value={sector} onChange={(e) => { poner(e.target.value); elegir(SECTORES[e.target.value]?.[1] || []); }}><option value="">Elige el sector</option>{Object.entries(SECTORES).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></label>
    {sector && <fieldset className="min-w-0"><legend className="mb-2 font-bold">Qué quiere lograr</legend><div className="grid gap-2 sm:grid-cols-2">{Object.entries(OBJETIVOS).map(([k, [t]]) => <label key={k} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-[16px] border-2 px-4 py-2 ${obj.includes(k) ? 'border-marca bg-lila' : 'border-linea'}`}><input type="checkbox" name="objetivos" value={k} checked={obj.includes(k)} onChange={(e) => elegir(e.target.checked ? [...obj, k] : obj.filter((x) => x !== k))} className="size-5 shrink-0 accent-marca" /><span>{t}</span></label>)}</div></fieldset>}
    {sector && <p className="ficha">{si.length ? <><b>Se enciende: </b>{si.join(', ')}. Lo demás queda apagado y se activa cuando haga falta.</> : 'Elige al menos un objetivo.'}</p>}</>;
}
/** En el panel de la empresa: cambia el perfil y, si quiere, aplica lo recomendado. l: opciones incluidas en su plan. */
export function PerfilEmpresa({ perfil, codigo, agentes, incluidas }) {
  const modelos = (SECTORES[perfil?.sector]?.[2] || []).filter((k) => !agentes.includes(MODELOS[k].nombre));
  return <><Formulario accion={guardarPerfil} boton="Guardar y aplicar" className="caja gap-5" conserva><div><h2>Tu empresa</h2><p className="mt-1 text-gris">Con esto se encienden las opciones que te sirven. Después puedes cambiar cada una abajo.</p></div><CamposPerfil perfil={perfil} /></Formulario>
    {incluidas && modelos.length > 0 && <section className="caja"><h2>Agentes recomendados para tu sector</h2><ul className="grid gap-4 md:grid-cols-3">{modelos.map((k) => <li key={k} className="ficha flex flex-col items-start gap-2"><b>{MODELOS[k].nombre}</b><p className="flex-1 text-gris">{MODELOS[k].oficio}.</p><Link className="boton-claro" href={`/e/${codigo}/agentes/nuevo?modelo=${k}`}>Agregar</Link></li>)}</ul></section>}</>;
}
