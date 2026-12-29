'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
export function Navegacion({ enlaces }) {
  const aqui = usePathname();
  return <nav aria-label="Secciones" className="grid grid-cols-2 gap-1 md:grid-cols-1">{enlaces.map(([t, h]) => { const si = aqui === h; return <Link key={h} href={h} aria-current={si ? 'page' : undefined} className={`flex min-h-11 items-center rounded-lg px-3 font-bold no-underline ${si ? 'bg-white text-noche' : 'text-[#e9e2fb] hover:bg-noche2'}`}>{t}</Link>; })}</nav>;
}
/** Formulario con aviso de error o de éxito. La acción siempre corre en el servidor. */
export function Formulario({ accion, boton, clase = 'boton', className = 'flex flex-col gap-4', children, esperando = 'Un momento…' }) {
  const [r, enviar, ocupado] = useActionState(accion, null), form = useRef(null);
  // Si hay un error se conserva lo escrito; el formulario se limpia solo cuando sale bien.
  useEffect(() => { if (r && !r.error) form.current?.reset(); }, [r]);
  const alEnviar = (e) => { e.preventDefault(); if (ocupado) return; const d = new FormData(e.currentTarget); startTransition(() => enviar(d)); };
  return <form ref={form} action={enviar} onSubmit={alEnviar} className={className}>{children}
    <div><button className={clase} disabled={ocupado}>{ocupado ? esperando : boton}</button></div>
    <div aria-live="polite" className={r ? 'contents' : 'hidden'}>{r?.error && <p role="alert" className="rounded-lg bg-[#ffe1d6] px-4 py-3 font-bold text-[#8f2f10]">{r.error}</p>}{r?.ok && <Hecho r={r} />}</div>
  </form>;
}
function Hecho({ r }) {
  const [copiado, copiar] = useState(false);
  return <div className="flex flex-col gap-3 rounded-xl bg-noche p-5 text-white"><p className="font-extrabold">{r.ok}</p>{r.codigo && <p className="text-3xl font-black tracking-wider break-words">{r.codigo}</p>}{r.nota && <p className="text-lila">{r.nota}</p>}
    {r.enlace && <><label className="flex flex-col gap-1 text-sm text-lila">Enlace de invitación<input readOnly value={r.enlace} onFocus={(e) => e.target.select()} className="campo" /></label><div><button type="button" className="boton-claro" onClick={async () => { try { await navigator.clipboard.writeText(r.enlace); copiar(true); } catch { copiar(false); } }}>{copiado ? 'Copiado' : 'Copiar enlace'}</button></div></>}</div>;
}
export const Campo = ({ etiqueta, ayuda, ...p }) => <label className="flex flex-col gap-1.5"><span className="font-extrabold">{etiqueta}</span><input className="campo" required {...p} />{ayuda && <span className="text-sm text-gris">{ayuda}</span>}</label>;
export function CampoClave({ etiqueta = 'Contraseña', name = 'clave', ayuda, autoComplete = 'current-password' }) {
  const [ver, poner] = useState(false), id = `c-${name}`;
  return <div className="flex flex-col gap-1.5"><label htmlFor={id} className="font-extrabold">{etiqueta}</label><div className="relative"><input id={id} name={name} type={ver ? 'text' : 'password'} required autoComplete={autoComplete} className="campo pr-20" /><button type="button" aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} onClick={() => poner(!ver)} className="absolute inset-y-0 right-0 px-3 font-bold text-violeta2">{ver ? 'Ocultar' : 'Ver'}</button></div>{ayuda && <span className="text-sm text-gris">{ayuda}</span>}</div>;
}
/** Trae los cambios que mandan los agentes, solo con la página a la vista. */
export function Refrescar({ cada = 15 }) {
  const r = useRouter(); useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, cada * 1000); return () => clearInterval(t); }, [r, cada]); return null;
}
