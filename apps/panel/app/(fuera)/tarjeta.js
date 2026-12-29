/** La tarjeta de las pantallas de entrada: icono, título, una frase y el formulario. */
export function Tarjeta({ icono: I, titulo, texto, children }) {
  return <section className="flex w-full max-w-[420px] flex-col gap-5 rounded-[32px] border border-white bg-[linear-gradient(180deg,#e7dcff_0,#fbf9ff_38%,#fff_100%)] px-6 py-8 shadow-[0_24px_60px_rgb(84_46_178/.18)] sm:px-9 sm:py-9">
    <span className="mx-auto flex size-15 items-center justify-center rounded-[19px] bg-white text-marca shadow-[0_8px_20px_rgb(94_52_190/.18)]"><I size={26} aria-hidden="true" /></span>
    <div className="flex flex-col gap-1.5 text-center"><h1 className="text-[28px] leading-tight font-semibold sm:text-[28px]">{titulo}</h1>{texto && <p className="mx-auto max-w-[34ch] text-balance text-gris">{texto}</p>}</div>
    {children}</section>;
}
