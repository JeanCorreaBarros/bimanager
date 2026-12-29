// Consumo de Claude por agente. Una sola serie: un color, con la cifra escrita al lado de cada barra.
const nf = new Intl.NumberFormat('es-CO'), num = (n) => nf.format(n);
const PERIODOS = [['hoy', 'Hoy'], ['semana', 'Esta semana'], ['mes', 'Este mes'], ['ano', 'Este año']];
export function verConsumo(main, { h, estado, fecha, hora }) {
  let per = 'hoy', firma = ''; const c = h('div'); main.append(h('div', { class: 'cabeza' }, h('div', {}, h('h2', {}, 'Consumo de Claude'), h('p', {}, 'Tokens que gasta cada agente, según lo que informa Claude en cada respuesta.'))), c);
  return function poner() {
    const r = estado().consumo, f = per + JSON.stringify(r); if (f === firma) return; firma = f;
    const l = r.agentes.filter((a) => a[per]).sort((x, y) => y[per] - x[per]), max = l[0]?.[per] || 1, total = (k) => r.agentes.reduce((n, a) => n + a[k], 0), alto = Math.max(1, ...r.dias.map((d) => d.n));
    c.replaceChildren(h('div', { class: 'cifras' }, PERIODOS.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(per === k), onclick: () => { per = k; firma = ''; poner(); c.querySelector('[aria-pressed=true]').focus(); } }, h('strong', {}, num(total(k))), t))),
      ...(!r.desde ? [h('p', { class: 'tenue' }, 'Todavía no hay consumo anotado. Empieza a contar con la próxima tarea.')] : [
        h('section', {}, h('h3', {}, 'Por agente'), l.length ? h('ul', { class: 'barras' }, l.map((a) => h('li', {}, h('b', {}, a.nombre), h('span', { class: 'pista', 'aria-hidden': 'true' }, h('i', { style: `width:${(a[per] / max) * 100}%` })), h('span', { class: 'n' }, num(a[per]))))) : h('p', { class: 'tenue' }, 'Nadie ha gastado en este período.')),
        h('section', {}, h('h3', {}, 'Últimos 30 días'), h('div', { class: 'columnas', role: 'img', 'aria-label': `Consumo diario. El día más alto llegó a ${num(alto)} tokens.` }, r.dias.map((d) => h('span', { title: `${fecha(d.dia)}: ${num(d.n)} tokens` }, h('i', { style: `height:${d.n ? Math.max(2, (d.n / alto) * 100) : 0}%` })))), h('p', { class: 'eje' }, h('span', {}, fecha(r.dias[0].dia, { day: 'numeric', month: 'short' })), h('span', {}, `Más alto: ${num(alto === 1 ? 0 : alto)}`), h('span', {}, 'Hoy'))),
        h('section', {}, h('h3', {}, 'Por tarea'), h('div', { class: 'desliza' }, h('table', {}, h('thead', {}, h('tr', {}, ['Tarea', 'Agente'].map((x) => h('th', {}, x)), ['Lee', 'Escribe', 'Ya leído', 'Total'].map((x) => h('th', { class: 'n' }, x)))), h('tbody', {}, r.tareas.map((t) => h('tr', {}, h('td', {}, t.titulo, h('small', {}, `${fecha(t.fecha.slice(0, 10), { day: 'numeric', month: 'short' })}, ${hora(t.fecha)}`)), h('td', {}, t.nombre), [t.entrada, t.salida, t.memoria, t.entrada + t.salida + t.memoria].map((n) => h('td', { class: 'n' }, num(n))))))))),
        h('p', { class: 'tenue' }, `Cuenta desde el ${fecha(r.desde)}. «Ya leído» es texto repetido que Claude guarda por un rato y pesa menos en tu plan. Son tokens, no dinero.`)]));
  };
}
