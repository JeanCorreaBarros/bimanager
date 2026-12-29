import { Logo } from '../ui';
export default function L({ children }) {
  return <div className="flex min-h-screen flex-col bg-noche md:flex-row"><div className="flex flex-col justify-between gap-6 px-6 py-7 text-white md:w-[44%] md:px-14 md:py-16"><Logo /><div><p className="max-w-[14ch] text-3xl leading-tight font-black text-balance md:text-[46px]">Tu equipo de agentes, bajo tu control</p><p className="mt-3 max-w-[40ch] text-lila">Da órdenes, revisa los resultados y aprueba lo que sale.</p></div><span /></div>
    <main className="flex flex-1 flex-col justify-center rounded-t-3xl bg-white px-6 py-10 md:rounded-l-3xl md:rounded-tr-none md:px-16"><div className="flex w-full max-w-md flex-col gap-6">{children}</div></main></div>;
}
