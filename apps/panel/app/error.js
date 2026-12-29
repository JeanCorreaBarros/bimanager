'use client';
export default function P({ reset }) { return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6"><h1>Algo falló</h1><p className="text-niebla">Tus datos siguen guardados. Prueba otra vez.</p><div><button className="boton" onClick={reset}>Reintentar</button></div></main>; }
