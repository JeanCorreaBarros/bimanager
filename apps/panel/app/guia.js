'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { buscarEnGuia, ESTADO_OPCION, guia } from '../public/oficina/guia.js';
import { Marca } from './cliente';
import { montarRecorrido, tieneRecorrido } from '../public/oficina/recorrido.js';
function Recorrido({ en, id }) { const r = useRef(null); useEffect(() => montarRecorrido(r.current, en, id), [en, id]); return <div ref={r} />; }
/** La guía se arma con los datos de la empresa: cambia sola cuando cambian el plan, las opciones o los agentes. */
export function Guia({ datos, base = '' }) {
  const [t, poner] = useState(''), g = guia(datos), grupos = buscarEnGuia(g, t);
  return <><section aria-label="Cómo está conectado" className="caja"><ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{g.mapa.map(([a, b, on], i) => <li key={a} className="relative flex items-center gap-3 rounded-[20px] bg-papel p-4"><span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${on ? 'bg-marca' : 'bg-lila2'}`} /><span className="min-w-0 flex-1"><b className="block">{a}</b><span className="block break-words text-gris">{b}</span></span>{i < g.mapa.length - 1 && <ArrowRight size={18} aria-hidden="true" className="hidden shrink-0 text-marca xl:block" />}</li>)}</ol></section>
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[260px_1fr]">
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-5"><label className="relative"><span className="sr-only">Buscar en la documentación</span><input type="search" value={t} onChange={(e) => poner(e.target.value)} placeholder="Buscar un tema" className="campo rounded-full! pr-11" /><Search size={18} aria-hidden="true" className="pointer-events-none absolute top-3.5 right-4 text-gris" /></label>
        <nav aria-label="Temas" className="hidden max-h-[70vh] flex-col gap-4 overflow-y-auto lg:flex">{grupos.map((x) => <div key={x.titulo}><p className="mb-1 font-bold">{x.titulo}</p><ul>{x.temas.map((y) => <li key={y.id}><a href={`#${y.id}`} className="block rounded-full px-3 py-1.5 hover:bg-white">{y.titulo}</a></li>)}</ul></div>)}</nav></div>
      <div className="flex min-w-0 flex-col gap-5">{!grupos.length && <p className="caja">Nada coincide con «{t}».</p>}{grupos.map((x) => <section key={x.titulo} className="caja"><h2 className="text-2xl">{x.titulo}</h2><div className="flex flex-col divide-y divide-linea">{x.temas.map((y) => <article key={y.id} id={y.id} className="flex scroll-mt-5 flex-col items-start gap-2.5 py-5 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center gap-2.5"><h3 className="text-lg font-bold">{y.titulo}</h3>{y.estado && <Marca tono={{ si: 'ok', apagada: 'aviso', no: 'neutro' }[y.estado]}>{ESTADO_OPCION[y.estado]}</Marca>}</div>
        {y.texto.length > 3 ? <ul className="flex max-w-[75ch] list-disc flex-col gap-1.5 pl-5">{y.texto.map((p, i) => <li key={i}>{p}</li>)}</ul> : y.texto.map((p, i) => <p key={i} className="max-w-[75ch]">{p}</p>)}
        {tieneRecorrido(datos.en, y.id) && <Recorrido en={datos.en} id={y.id} />}{y.pasos.length > 0 && <ol className="flex max-w-[75ch] list-decimal flex-col gap-1.5 pl-5">{y.pasos.map((p, i) => <li key={i}>{p}</li>)}</ol>}{y.va && y.estado !== 'no' && <Link className="boton-claro mt-1" href={base + y.va}>Ir a esta parte</Link>}</article>)}</div></section>)}</div></div></>;
}
