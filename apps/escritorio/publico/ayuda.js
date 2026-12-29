// La guía de uso dentro de la app. Se arma con lo que esta empresa tiene hoy, igual que la del panel.
import { equipoCon } from '/oficina/modelo.js';
import { buscarEnGuia, ESTADO_OPCION, guia } from '/oficina/guia.js';
export function verAyuda(main, { h, estado, ir }) {
  main.className = 'pagina'; let texto = '', firma = '';
  const mapa = h('ol', { class: 'mapa' }), lista = h('div', { class: 'guia' }), busca = h('input', { type: 'search', placeholder: 'Buscar en la guía', 'aria-label': 'Buscar en la guía', oninput: (e) => { texto = e.target.value; firma = ''; poner(); } });
  main.append(h('h2', {}, 'Guía de uso'), h('p', { class: 'tenue' }, 'Explica cómo funciona tu app hoy. Cambia sola con tu plan, tus opciones y tus agentes.'), mapa, busca, lista);
  function poner() {
    const S = estado(), s = S.sesion, si = (k) => { const o = s?.plan?.opciones?.[k]; return !o || o === 'si'; };
    const datos = { en: 'app', empresa: s?.empresa, codigo: s?.codigo, rol: s?.rol, plan: s?.plan || null, agentes: equipoCon(S.agentes).map((a) => { const n = S.navegador?.agentes.find((x) => x.id === a.clave); return { nombre: a.nombre, oficio: a.oficio, propio: a.propio, funciones: n?.funciones.length || 0, permisos: [n?.carpeta && si('carpetas') && 'crear carpetas', n?.whatsapp && si('whatsapp') && 'ayudar con WhatsApp', n?.enlaces.length && si('navegador') && `entrar a ${n.enlaces.length} ${n.enlaces.length === 1 ? 'página' : 'páginas'}`].filter(Boolean) }; }) };
    const f = JSON.stringify(datos) + texto; if (f === firma) return; firma = f; const g = guia(datos), l = buscarEnGuia(g, texto);
    mapa.replaceChildren(...g.mapa.map(([a, b, on]) => h('li', { class: on && 'si' }, h('b', {}, a), h('span', {}, b))));
    lista.replaceChildren(...(l.length ? l.map((x) => h('section', {}, h('h3', {}, x.titulo), x.temas.map((t) => h('details', { open: !!texto || t.id === 'conectado' }, h('summary', {}, h('span', {}, t.titulo), t.estado && t.estado !== 'si' && h('small', {}, ESTADO_OPCION[t.estado])), t.texto.length > 3 ? h('ul', {}, t.texto.map((p) => h('li', {}, p))) : t.texto.map((p) => h('p', {}, p)), t.pasos.length > 0 && h('ol', {}, t.pasos.map((p) => h('li', {}, p))), t.va && ir.puede(t.va) && h('button', { type: 'button', onclick: () => ir(t.va) }, 'Ir a esta parte'))))) : [h('p', { class: 'tenue' }, `Nada coincide con «${texto}».`)]));
  }
  return poner;
}
