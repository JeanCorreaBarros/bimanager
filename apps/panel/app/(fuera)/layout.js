/** Pantallas para quien todavía no ha entrado: el equipo a un lado y el formulario al otro. */
export default function L({ children }) {
  return <div className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
    <aside className="relative flex flex-col overflow-hidden bg-[#e9deff] px-6 pt-6 sm:px-10 lg:m-4 lg:rounded-[36px] lg:px-12 lg:pt-12">
      <img src="/logo.png" alt="Bi-voo" className="h-7 w-auto self-start lg:h-8" />
      <p className="mt-6 max-w-[15ch] text-[32px] leading-[1.06] text-balance sm:text-[40px] lg:mt-[7vh] lg:text-[clamp(44px,4.4vw,68px)]">Tu equipo de agentes, bajo tu control</p>
      <p className="mt-5 hidden max-w-[36ch] text-lg text-balance text-[#4a4163] lg:block">Da órdenes, mira qué hacen y aprueba lo que sale.</p>
      <img src="/equipo.webp" alt="" width="1500" height="820" className="mx-auto mt-4 -mb-[13%] h-auto w-full max-w-[420px] lg:mt-auto lg:-mb-[7%] lg:max-w-none" />
    </aside>
    <main className="flex w-full flex-col justify-center gap-6 px-5 py-9 sm:px-10 lg:px-14"><div className="mx-auto flex w-full max-w-[420px] flex-col gap-6">{children}</div></main></div>;
}
