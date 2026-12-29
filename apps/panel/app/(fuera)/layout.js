export default function L({ children }) {
  return <div className="mx-auto grid min-h-screen w-full max-w-[1200px] items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[1fr_minmax(420px,520px)] lg:gap-16"><div className="flex flex-col items-start gap-6 lg:gap-10"><span className="rounded-full bg-white px-5 py-3.5"><img src="/logo.png" alt="Bi-voo" className="h-6 w-auto" /></span><p className="max-w-[13ch] text-4xl leading-[1.08] text-balance lg:text-[68px]">Tu equipo de agentes, bajo tu <span className="rounded-full bg-lima px-[.28em] text-noche">control</span></p><p className="hidden max-w-[38ch] text-lg text-niebla lg:block">Da órdenes, mira qué hacen y aprueba lo que sale.</p></div>
    <main className="caja gap-6 rounded-[32px]! sm:p-9!">{children}</main></div>;
}
