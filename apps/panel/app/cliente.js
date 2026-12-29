'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BookOpen, Bot, Building2, Eye, EyeOff, Lock, Mail, ChartNoAxesColumn, ChevronLeft, CircleCheck, Download, Gauge, House, Layers, ImageIcon, ListTodo, LogOut, MessageCircle, Monitor, Plus, Search, SlidersHorizontal, Users } from 'lucide-react';
const ICONOS = { inicio: House, agentes: Bot, aprobar: CircleCheck, ordenes: ListTodo, clientes: Building2, resultados: ChartNoAxesColumn, usuarios: Users, equipos: Monitor, marca: ImageIcon, opciones: SlidersHorizontal, ayuda: BookOpen, consumo: Gauge, chats: MessageCircle, descargar: Download, nueva: Plus, planes: Layers };
const TONOS = { ok: 'bg-[#cff3dc] text-[#0b5328]', mal: 'bg-[#ffd3c9] text-[#7c1d05]', aviso: 'bg-[#ffe7ad] text-[#5c3d00]', neutro: 'bg-lila2 text-noche' };
export const Marca = ({ tono = 'neutro', children }) => <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap ${TONOS[tono]}`}>{children}</span>;
export const Iniciales = ({ de, grande }) => <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#d0bcff] font-bold text-noche ${grande ? 'size-14 text-lg' : 'size-10 text-sm'}`}>{String(de).split(/\s+/).filter((p) => /^[\p{L}\d]/u.test(p) && !/^(a|al|de|del|la|el)$/i.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join('')}</span>;

/** Barra de arriba: secciones en la píldora blanca y el resto en botones redondos. En el celular, las secciones van abajo. */
export function Barra({ enlaces, logo, empresa, extras, avisos, persona, detalle, otros }) {
  const aqui = usePathname(), menu = useRef(null); useEffect(() => { if (menu.current) menu.current.open = false; }, [aqui]);
  const uno = ([t, h, i], movil) => { const si = aqui === h || (h !== enlaces[0][1] && aqui.startsWith(`${h}/`)), I = ICONOS[i]; return <Link key={h} href={h} aria-current={si ? 'page' : undefined} className={movil ? `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${si ? 'bg-marca text-white' : 'text-gris'}` : `inline-flex min-h-10 items-center gap-2 rounded-full px-4 font-bold whitespace-nowrap transition-colors ${si ? 'bg-marca text-white' : 'text-gris hover:text-noche'}`}>{movil && <I size={20} aria-hidden="true" />}{t}</Link>; };
  return <header className="flex flex-wrap items-center gap-3">
    <Link href={enlaces[0][1]} aria-label="Inicio" className={`mr-auto flex min-h-11 min-w-0 items-center rounded-full bg-white px-4 py-2 xl:mr-4 ${enlaces[0][1] === '/maestro' ? 'shrink-0' : 'max-w-[45vw] sm:max-w-60'}`}>{logo ? <><img src={logo} alt={empresa} className="max-h-7 max-w-full object-contain" />{enlaces[0][1] === '/maestro' && <span className="ml-2 text-[22px] leading-7 font-medium">Manager</span>}</> : <b className="truncate text-lg">{empresa}</b>}</Link>
    <nav aria-label="Secciones" className="hidden items-center gap-1 rounded-full bg-white p-1 lg:flex">{enlaces.map((e) => uno(e))}</nav>
    <nav aria-label="Secciones" className="fixed inset-x-3 bottom-3 z-20 flex gap-1 rounded-3xl bg-white p-1.5 shadow-[0_8px_30px_rgb(94_52_190/.22)] lg:hidden">{enlaces.map((e) => uno(e, true))}</nav>
    <div className="flex items-center gap-2 lg:ml-auto">
      <nav aria-label="Más opciones" className="hidden gap-2 md:flex">{extras.map(([t, h, i, n]) => { const I = ICONOS[i]; return <Link key={h} href={h} title={t} aria-label={t} aria-current={aqui === h ? 'page' : undefined} className={`redondo ${aqui === h ? 'border-marca! bg-marca text-white!' : ''}`}><I size={19} aria-hidden="true" />{n > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-5 rounded-full bg-marca px-1 text-center text-xs leading-5 font-extrabold text-white">{n}</span>}</Link>; })}</nav>
      {avisos && <Link href={avisos[1]} aria-label={avisos[0] ? `${avisos[0]} por aprobar` : 'Nada por aprobar'} title="Por aprobar" className="redondo"><Bell size={19} aria-hidden="true" />{avisos[0] > 0 && <span className="absolute -top-1 -right-1 min-w-5 rounded-full bg-marca px-1 text-center text-xs leading-5 font-extrabold text-white">{avisos[0]}</span>}</Link>}
      <details ref={menu} className="relative"><summary aria-label={`Cuenta de ${persona}`} className="rounded-full"><Iniciales de={persona} /></summary>
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-3xl bg-white p-3 text-noche shadow-[0_12px_40px_rgb(94_52_190/.22)]"><div className="px-3 pt-1 pb-3"><p className="font-bold break-words">{persona}</p><p className="text-sm break-words text-gris">{detalle}</p></div>
          {extras.map(([t, h]) => <Link key={h} href={h} className="flex min-h-11 items-center rounded-full px-3 font-bold hover:bg-papel md:hidden">{t}</Link>)}{otros.map(([t, h]) => <Link key={h} href={h} className="flex min-h-11 items-center rounded-full px-3 font-bold hover:bg-papel">{t}</Link>)}
          <form action="/salir" method="post"><button className="flex min-h-11 w-full items-center gap-2 rounded-full px-3 font-bold hover:bg-papel"><LogOut size={18} aria-hidden="true" />Cerrar sesión</button></form></div></details>
    </div></header>;
}

/** Panel blanco: pestañas arriba, lista a la izquierda y ficha oscura a la derecha. Cambia al instante, sin recargar. */
export function Tablero({ titulo, pestanas, filas, detalles, filtros = [], buscar, inicial, vacio, accion }) {
  const [tab, ponerTab] = useState(() => (inicial && filas.find((f) => f.id === inicial)?.tab.find((t) => pestanas.some(([p]) => p === t))) || pestanas[0][0]);
  const [elegida, elegir] = useState(inicial || null), [abierta, abrir] = useState(!!inicial), [texto, escribir] = useState(''), [f, filtrar] = useState({}), ficha = useRef(null);
  const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pasan = useMemo(() => { const b = plano(texto.trim()); return filas.filter((x) => (!b || plano(`${x.titulo} ${x.sub || ''} ${x.busca || ''}`).includes(b)) && filtros.every(({ id }) => !f[id] || x.f?.[id] === f[id])); }, [filas, filtros, texto, f]);
  const lista = pasan.filter((x) => x.tab.includes(tab)), actual = lista.find((x) => x.id === elegida) || lista[0], enMovil = abierta && lista.some((x) => x.id === elegida), activos = Object.values(f).filter(Boolean).length + (texto.trim() ? 1 : 0);
  const abrirFicha = (id) => { elegir(id); abrir(true); if (matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => ficha.current?.focus()); };
  return <div className="flex min-w-0 flex-col gap-4">
    {(buscar || filtros.length > 0) && <div className="flex flex-wrap items-center gap-2.5"><p className="mr-2 font-bold">Filtros activos <span className="ml-1 inline-flex size-6 items-center justify-center rounded-full bg-white text-sm text-noche">{activos}</span></p>
      {filtros.map(({ id, texto: t, opciones }) => <select key={id} aria-label={t} value={f[id] || ''} onChange={(e) => filtrar({ ...f, [id]: e.target.value })} className="campo w-auto! max-w-full flex-1 sm:flex-none"><option value="">{t}</option>{opciones.map((o) => <option key={o}>{o}</option>)}</select>)}
      {buscar && <label className="relative min-w-52 flex-1"><span className="sr-only">{buscar}</span><input type="search" value={texto} onChange={(e) => escribir(e.target.value)} placeholder={buscar} className="campo rounded-full! pr-11" /><Search size={18} aria-hidden="true" className="pointer-events-none absolute top-3.5 right-4 text-gris" /></label>}</div>}
    <section aria-label={titulo} className="min-w-0 rounded-[30px] bg-white text-noche">
      <div className="mx-auto w-fit max-w-full px-4"><div role="group" aria-label="Ver" className="flex max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] rounded-b-[26px] bg-[#f1eaff] px-2.5 pb-2.5">{pestanas.map(([id, t]) => { const si = tab === id; return <button key={id} type="button" aria-pressed={si} onClick={() => { ponerTab(id); abrir(false); }} className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 font-bold transition-colors ${si ? 'bg-marca text-white' : 'bg-white text-noche hover:bg-lila2'}`}>{t}<span className={`min-w-6 rounded-full px-1.5 text-sm leading-6 ${si ? 'bg-white/25' : 'bg-lila2'}`}>{pasan.filter((x) => x.tab.includes(id)).length}</span></button>; })}</div></div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 sm:px-7"><h2>{titulo}</h2>{accion}</div>
      <div className="grid min-w-0 gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(300px,5fr)_8fr]">
        {lista.length ? <ul className={`max-h-[620px] min-w-0 flex-col gap-1 overflow-y-auto p-1 ${enMovil ? 'hidden lg:flex' : 'flex'}`}>{lista.map((x) => { const si = x === actual; return <li key={x.id}><button type="button" aria-current={si ? 'true' : undefined} onClick={() => abrirFicha(x.id)} className={`flex w-full items-center gap-3 rounded-[28px] p-2 pr-4 text-left transition-colors ${si ? 'lg:bg-lila' : 'hover:bg-papel'}`}><Iniciales de={x.ini || x.titulo} /><span className="min-w-0 flex-1"><span className="line-clamp-2 leading-snug font-bold break-words">{x.titulo}</span>{x.sub && <span className={`block truncate text-sm text-gris ${si ? 'lg:text-noche' : ''}`}>{x.sub}</span>}</span>{x.marca && <Marca tono={x.marca[1]}>{x.marca[0]}</Marca>}</button></li>; })}</ul>
          : <p className="px-3 py-8 text-gris lg:col-span-2">{activos ? 'Nada coincide con esos filtros.' : vacio?.[tab] || 'Aquí no hay nada todavía.'}</p>}
        {actual && <div ref={ficha} tabIndex={-1} className={`min-w-0 rounded-[26px] bg-papel p-4 outline-none sm:p-6 ${enMovil ? 'block' : 'hidden lg:block'}`}><button type="button" onClick={() => abrir(false)} className="boton-linea mb-4 lg:hidden"><ChevronLeft size={18} aria-hidden="true" />Volver a la lista</button><div key={actual.id} className="entra">{detalles[actual.id]}</div></div>}
      </div></section></div>;
}

/** Formulario con aviso de error o de éxito. La acción siempre corre en el servidor. */
export function Formulario({ accion, boton, clase = 'boton', className = 'flex flex-col gap-4', children, esperando = 'Un momento…', alListo, junto, conserva }) {
  const [r, enviar, ocupado] = useActionState(accion, null), form = useRef(null), listo = useRef(alListo); listo.current = alListo;
  // Si hay un error se conserva lo escrito; el formulario se limpia solo cuando sale bien.
  useEffect(() => { if (r && !r.error) { if (!conserva) form.current?.reset(); listo.current?.(r); } }, [r]);
  const alEnviar = (e) => { e.preventDefault(); if (ocupado) return; const d = new FormData(e.currentTarget); startTransition(() => enviar(d)); };
  return <form ref={form} action={enviar} onSubmit={alEnviar} className={className}>{children}
    <div className="flex flex-wrap gap-2.5"><button className={clase} disabled={ocupado}>{ocupado ? esperando : boton}</button>{junto}</div>
    <div aria-live="polite" className={r?.error || r?.ok ? 'contents' : 'hidden'}>{r?.error && <p role="alert" className="rounded-[18px] bg-[#ffd3c9] px-4 py-3 font-bold text-[#7c1d05]">{r.error}</p>}{r?.ok && <Hecho r={r} />}</div>
  </form>;
}
export function Copiar({ texto, children = 'Copiar', clase = 'boton-linea' }) { const [ya, poner] = useState(false); return <button type="button" className={clase} onClick={async () => { try { await navigator.clipboard.writeText(texto); poner(true); setTimeout(() => poner(false), 2000); } catch { poner(false); } }}>{ya ? 'Copiado' : children}</button>; }
function Hecho({ r }) {
  return <div className="entra flex flex-col gap-3 rounded-[22px] bg-marca p-5 text-white"><p className="font-bold">{r.ok}</p>{r.codigo && <p className="text-4xl font-medium break-words">{r.codigo}</p>}{r.nota && <p>{r.nota}</p>}
    {r.enlace && <><label className="flex flex-col gap-1 text-sm font-bold">Enlace de invitación<input readOnly value={r.enlace} onFocus={(e) => e.target.select()} className="min-h-11 w-full rounded-[14px] bg-white px-4 text-base font-medium" /></label><div><Copiar texto={r.enlace} clase="boton-claro">Copiar enlace</Copiar></div></>}</div>;
}
export const Campo = ({ etiqueta, ayuda, ...p }) => <label className="flex flex-col gap-1.5"><span className="font-bold">{etiqueta}</span><input className="campo" required {...p} />{ayuda && <span className="text-sm text-gris">{ayuda}</span>}</label>;
export function CampoClave({ etiqueta = 'Contraseña', name = 'clave', ayuda, autoComplete = 'current-password', required = true }) {
  const [ver, poner] = useState(false), id = `c-${name}`;
  return <div className="flex flex-col gap-1.5"><label htmlFor={id} className="font-bold">{etiqueta}</label><div className="relative"><input id={id} name={name} type={ver ? 'text' : 'password'} required={required} autoComplete={autoComplete} className="campo pr-13" /><button type="button" aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} onClick={() => poner(!ver)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-[14px] text-gris hover:text-marca2">{ver ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button></div>{ayuda && <span className="text-sm text-gris">{ayuda}</span>}</div>;
}
const DENTRO = { codigo: Building2, correo: Mail, clave: Lock };
/** Campo de las pantallas de entrada: icono y nombre adentro. El de contraseña lleva un ojo para verla. */
export function CampoEntrada({ etiqueta, name, icono = name, ayuda, ...mas }) {
  const [ver, poner] = useState(false), I = DENTRO[icono], clave = icono === 'clave', Ojo = ver ? EyeOff : Eye;
  return <div className="flex flex-col gap-1.5"><div className="relative"><I size={19} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gris" />
    <input name={name} required aria-label={etiqueta} placeholder={etiqueta} maxLength={200} {...mas} type={clave ? (ver ? 'text' : 'password') : mas.type || 'text'} className={`campo-entrada ${clave ? 'pr-13' : 'pr-4'}`} />
    {clave && <button type="button" aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'} onClick={() => poner(!ver)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-[14px] text-gris hover:text-marca2"><Ojo size={20} aria-hidden="true" /></button>}</div>{ayuda && <span className="px-1 text-sm text-gris">{ayuda}</span>}</div>;
}
/** Botón que pide confirmar antes de hacer algo delicado. */
export function Confirmar({ boton, clase = 'boton-linea', titulo, texto, si, no = 'Cancelar', accion, children }) {
  const d = useRef(null), cerrar = () => d.current?.close();
  return <><button type="button" className={clase} onClick={() => d.current?.showModal()}>{boton}</button><dialog ref={d} aria-label={titulo} className="m-auto w-[min(92vw,30rem)] rounded-[28px] bg-white p-6 text-noche"><h2 className="text-2xl">{titulo}</h2><p className="mt-2 mb-5 text-gris">{texto}</p><Formulario accion={accion} boton={si} clase="boton-peligro" alListo={cerrar} junto={<button type="button" className="boton-linea" onClick={cerrar}>{no}</button>}>{children}</Formulario></dialog></>;
}
/** Trae los cambios que mandan los agentes, solo con la página a la vista. */
/** Dice que la persona sigue aquí, solo con la página a la vista. Si su acceso terminó, sale. */
export function Presencia() {
  useEffect(() => { let fin = false; const f = async () => { if (document.hidden || fin) return; const r = await fetch('/api/presencia', { method: 'POST' }).catch(() => null); if (r?.status === 401 && !fin) location.reload(); }; f(); const t = setInterval(f, 45000); document.addEventListener('visibilitychange', f); return () => { fin = true; clearInterval(t); document.removeEventListener('visibilitychange', f); }; }, []);
  return null;
}
export function Refrescar({ cada = 15 }) {
  const r = useRouter(); useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, cada * 1000); return () => clearInterval(t); }, [r, cada]); return null;
}
