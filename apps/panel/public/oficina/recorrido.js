// Recorridos de la guía: una pantalla real, un cursor que va a donde hay que pulsar y una frase por paso.
import { RECORRIDOS } from './recorridos.js';
const e = (t, c, ...h) => { const n = document.createElement(t); if (c) n.className = c; n.append(...h); return n; };
export const tieneRecorrido = (en, id) => !!RECORRIDOS[en]?.[id];
/** Pinta el recorrido en la caja. en: app, panel o maestro. Devuelve una función que lo detiene. base: carpeta de las imágenes. */
export function montarRecorrido(caja, en, id, base = '/oficina/guia/') {
  const l = RECORRIDOS[en]?.[id]; if (!l) return () => {}; const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; let i = 0, reloj = null, anda = !quieto && l.length > 1, seVe = false;
  const img = e('img'), aro = e('i', 'rec-aro'), cursor = e('i', 'rec-cursor'), pantalla = e('div', 'rec-pantalla', img, aro, cursor), texto = e('p', 'rec-texto'), puntos = e('div', 'rec-puntos'), pausa = e('button', '', 'Pausar'), pie = e('div', 'rec-pie', texto);
  img.width = 1240; img.height = 760; img.loading = 'lazy'; img.decoding = 'async'; pausa.type = 'button'; pantalla.setAttribute('aria-hidden', 'true');
  const botones = l.map((_, k) => { const b = e('button'); b.type = 'button'; b.setAttribute('aria-label', `Paso ${k + 1} de ${l.length}`); b.onclick = () => { parar(); ver(k); }; return b; }); puntos.append(...botones); if (l.length > 1) { if (!quieto) puntos.append(pausa); pie.append(puntos); }
  const seguir = () => { clearTimeout(reloj); if (anda && seVe) reloj = setTimeout(() => ver((i + 1) % l.length), 4200); }, parar = () => { anda = false; clearTimeout(reloj); pausa.textContent = 'Seguir'; };
  pausa.onclick = () => { if (anda) parar(); else { anda = true; pausa.textContent = 'Pausar'; ver((i + 1) % l.length); } };
  function ver(k) {
    i = k; const [archivo, x, y, w, h, t] = l[k], u = `${base}${archivo}.webp`; if (img.getAttribute('src') !== u) img.src = u; texto.textContent = l.length > 1 ? `${k + 1}. ${t}` : t; const grande = w > 60 || h > 60; aro.hidden = cursor.hidden = grande || !w;
    Object.assign(aro.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }); Object.assign(cursor.style, { left: `${x + Math.min(w * 0.7, 12)}%`, top: `${y + Math.min(h * 0.6, 8)}%` }); cursor.classList.remove('pulsa'); void cursor.offsetWidth; cursor.classList.add('pulsa');
    botones.forEach((b, n) => (n === k ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); seguir();
  }
  caja.classList.add('recorrido'); caja.replaceChildren(pantalla, pie); ver(0);
  const ojo = new IntersectionObserver(([x]) => { seVe = x.isIntersecting; seguir(); }, { threshold: 0.4 }); ojo.observe(caja); return () => { clearTimeout(reloj); ojo.disconnect(); caja.replaceChildren(); };
}
