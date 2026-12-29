'use client';
import { useState } from 'react';
import { guardarLogo } from './acciones';
import { Confirmar, Formulario } from './cliente';
const MAX = 640, ALTO = 320;
/** Pasa cualquier imagen a un PNG pequeño, sin márgenes vacíos ni datos ocultos del archivo. */
async function preparar(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const i = new Image(); i.src = url; await i.decode(); let w = i.naturalWidth || 600, h = i.naturalHeight || 300; const k = Math.min(1, 1600 / Math.max(w, h)); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = -1, f = -1; for (let q = 0; q < h; q++) for (let p = 0; p < w; p++) if (d[(q * w + p) * 4 + 3] > 8) { if (p < a) a = p; if (p > e) e = p; if (q < b) b = q; if (q > f) f = q; }
    if (e < 0) throw new Error('vacía'); const an = e - a + 1, al = f - b + 1, s = Math.min(1, MAX / an, ALTO / al), r = document.createElement('canvas'); r.width = Math.max(1, Math.round(an * s)); r.height = Math.max(1, Math.round(al * s));
    const z = r.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(c, a, b, an, al, 0, 0, r.width, r.height); return r.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}
export function FormLogo({ actual, suyo }) {
  const [nuevo, poner] = useState(''), [mal, avisar] = useState(''), ver = nuevo || actual;
  const elegir = async (e) => { const f = e.target.files[0]; avisar(''); poner(''); if (!f) return; if (f.size > 10e6) return avisar('El archivo pesa más de 10 MB. Prueba con uno más liviano.'); try { poner(await preparar(f)); } catch { avisar('Esa imagen no se pudo leer. Prueba con una PNG o JPG.'); } };
  return <div className="grid items-start gap-5 lg:grid-cols-2"><section aria-label="Así se ve" className="caja min-h-56 items-center justify-center">{ver ? <img src={ver} alt="Logo de la empresa" className="max-h-40 max-w-full" /> : <p className="text-gris">Todavía no hay logo.</p>}</section>
    <section className="caja"><Formulario accion={guardarLogo} boton="Guardar logo" className="flex flex-col gap-5" alListo={() => poner('')}><input type="hidden" name="elegir" value="1" /><input type="hidden" name="imagen" value={nuevo} /><label className="flex flex-col gap-1.5"><span className="font-bold">Imagen del logo</span><input type="file" required accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={elegir} className="campo file:mr-3 file:min-h-8 file:rounded-full file:border-0 file:bg-lila2 file:px-4 file:font-bold" /><span className="text-sm text-gris">PNG, JPG, WebP o SVG. Se ve mejor con fondo transparente.</span></label>{mal && <p role="alert" className="rounded-[18px] bg-[#ffd3c9] px-4 py-3 font-bold text-[#7c1d05]">{mal}</p>}</Formulario>
      {suyo && <div><Confirmar boton="Quitar logo" titulo="¿Quitar el logo?" texto="Deja de verse en el panel, en la app y en la oficina." si="Quitar logo" accion={guardarLogo}><input type="hidden" name="imagen" value="" /></Confirmar></div>}</section></div>;
}
