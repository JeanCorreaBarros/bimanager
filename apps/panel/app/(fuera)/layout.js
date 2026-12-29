/** Pantallas para quien todavía no ha entrado: una tarjeta sobre un cielo suave. */
export default function L({ children }) {
  return <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#ddd0ff] bg-[url(/cielo.webp)] bg-cover bg-bottom px-4 pb-10 sm:px-8">
    <svg aria-hidden="true" viewBox="0 0 1200 600" className="absolute bottom-0 left-1/2 -z-10 w-[1200px] max-w-none -translate-x-1/2" fill="none" stroke="#fff"><circle cx="600" cy="600" r="560" strokeOpacity=".75" /><circle cx="600" cy="600" r="450" strokeOpacity=".5" /><circle cx="600" cy="600" r="345" strokeOpacity=".35" /></svg>
    <header className="flex py-5 sm:py-7"><span className="flex items-center gap-2.5 rounded-full bg-white px-5 py-3"><img src="/logo.png" alt="Bi-voo" className="h-7 w-auto" /><span className="text-[25px] leading-7 font-medium">Manager</span></span></header>
    <main className="flex flex-1 items-center justify-center sm:pb-16">{children}</main></div>;
}
