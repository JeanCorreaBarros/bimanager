// Lo que se ve antes de abrir la oficina: inicio de sesión, permiso para copiar datos y bloqueo.
const caja = document.querySelector('#contenido');
function h(tag, props = {}, ...hijos) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...hijos.flat(9).filter((x) => x != null && x !== false)); return e; }
const TRAZOS = {
  entrar: ['M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4', 'M10 17l5-5-5-5', 'M15 12H3'], codigo: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4M10 10h4M10 14h4M10 18h4'],
  correo: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M22 7l-9 5.7a2 2 0 0 1-2 0L2 7'], clave: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z', 'M7 11V7a5 5 0 0 1 10 0v4'],
  ojo: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'], raya: ['M3 3l18 18'],
};
function icono(...n) { const u = 'http://www.w3.org/2000/svg', s = document.createElementNS(u, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); for (const d of n.flatMap((x) => TRAZOS[x])) { const p = document.createElementNS(u, 'path'); p.setAttribute('d', d); s.append(p); } return s; }
const campo = (nombre, dibujo, entrada, extra) => { entrada.setAttribute('aria-label', nombre); entrada.setAttribute('placeholder', nombre); return h('div', { class: 'campo' }, icono(dibujo), entrada, extra); };
let E = null, firma = '';
async function pedir(ruta, cuerpo) { try { const r = await fetch(ruta, cuerpo && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }); return await r.json(); } catch { return null; } }
/** Un botón que avisa mientras trabaja y muestra el error si algo falla. */
function hacer(boton, ruta, cuerpo, texto = 'Un momento…') { return async () => { const antes = boton.textContent; boton.disabled = true; boton.textContent = texto; const r = await pedir(ruta, cuerpo()); boton.disabled = false; boton.textContent = antes; if (!r) return; if (r.error) { alerta(r.error); return; } poner(r, true); }; }
function alerta(t) { caja.querySelector('.alerta')?.remove(); if (t) caja.querySelector('h2').after(h('div', { class: 'alerta', role: 'alert' }, t)); }
const boton = (texto, ruta, cuerpo = {}, clase, espera) => { const b = h('button', { type: 'button', class: clase }, texto); b.onclick = hacer(b, ruta, () => cuerpo, espera); return b; };
const acciones = (...b) => h('div', { class: 'acciones' }, b);
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const VISTAS = {
  entrar() {
    const codigo = h('input', { value: E.codigo, required: true, maxlength: 20, autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' }), correo = h('input', { type: 'email', required: true, maxlength: 200, autocomplete: 'username' }), clave = h('input', { type: 'password', id: 'clave', required: true, maxlength: 200, autocomplete: 'current-password' });
    const ver = h('button', { type: 'button', class: 'ojo' }), pintar = () => { const si = clave.type === 'text'; ver.setAttribute('aria-label', si ? 'Ocultar contraseña' : 'Ver contraseña'); ver.replaceChildren(icono('ojo', ...(si ? ['raya'] : []))); }; ver.onclick = () => { clave.type = clave.type === 'password' ? 'text' : 'password'; pintar(); clave.focus(); }; pintar();
    const entrar = h('button', { class: 'principal' }, 'Entrar'), enviar = hacer(entrar, '/api/entrar', () => ({ codigo: codigo.value, correo: correo.value, clave: clave.value }), 'Entrando…');
    setTimeout(() => (E.codigo ? correo : codigo).focus());
    return [h('span', { class: 'sello' }, icono('entrar')), h('h2', {}, 'Iniciar sesión'), h('p', {}, 'Entra con los datos que te dio tu empresa.'), h('form', { onsubmit: (e) => { e.preventDefault(); if (!entrar.disabled) enviar(); } }, campo('ID de la empresa', 'codigo', codigo), campo('Correo', 'correo', correo), campo('Contraseña', 'clave', clave, ver), boton('¿Olvidaste tu contraseña?', '/api/panel', {}, 'enlace'), entrar)];
  },
  permiso: () => [h('h2', {}, `Copiar tus datos al panel de ${E.empresa}`), h('p', {}, `Este computador ya tiene ${cta(E.hay.empresas, 'empresa', 'empresas')} y ${cta(E.hay.piezas, 'texto', 'textos')}. Si aceptas, el panel y el celular también los mostrarán.`),
    h('p', {}, h('b', {}, 'Se copia:')), h('ul', {}, ['nombre, ciudad, sector y estado de cada empresa', 'los mensajes y el contenido por aprobar', 'lo que hacen los agentes y el avance del día'].map((t) => h('li', {}, t))), h('p', {}, h('b', {}, 'Nunca se copia:'), ' tus contraseñas, tu voz, tus videos, las direcciones de contacto ni las respuestas que recibes.'),
    acciones(boton('Aceptar y copiar', '/api/permiso', { si: true }, 'principal', 'Abriendo…'), boton('Abrir sin copiar', '/api/permiso', { si: false }, null, 'Abriendo…')), h('p', { class: 'tenue' }, E.varios ? 'Tu empresa tiene varios computadores con agentes. Para trabajar aquí hace falta copiar: así no le escriben dos veces a la misma empresa.' : 'Sin copiar, el panel solo verá si este computador está encendido y le enviará órdenes. Te preguntaremos otra vez si cierras sesión y vuelves a entrar.')],
  bloqueada: () => [h('h2', {}, 'Acceso desactivado'), h('p', {}, `El acceso de ${E.empresa} está desactivado. Los agentes se detuvieron y tus datos siguen guardados en este computador.`), h('p', {}, 'Para volver a usar la app, habla con tu proveedor. Cuando lo active, esta ventana se abrirá sola.'), acciones(boton('Comprobar ahora', '/api/comprobar', {}, 'principal', 'Comprobando…'), boton('Cerrar sesión', '/api/salir'))],
  sin_red: () => [h('h2', {}, 'Falta confirmar tu acceso'), h('p', {}, 'La app lleva demasiado tiempo sin conectarse con el panel. Los agentes están detenidos y tus datos siguen guardados.'), h('p', {}, 'Revisa tu internet y que la fecha de este computador sea correcta. Se abrirá sola al conectarse.'), acciones(boton('Intentar ahora', '/api/comprobar', {}, 'principal', 'Conectando…'), boton('Cerrar sesión', '/api/salir'))],
  consulta: () => [h('h2', {}, 'Este computador solo consulta'), h('p', {}, E.rol === 'ver' ? 'Tu usuario es de tipo Solo ver, así que los agentes no trabajan aquí. Mira todo lo que hacen en el panel.' : 'Los agentes de tu empresa trabajan en otro computador. Mira lo que hacen, da órdenes y aprueba en el panel.'), E.rol !== 'ver' && h('p', {}, 'Para que trabajen aquí, quien dirige la empresa lo elige en el panel, en Equipos y Claude.'), acciones(boton('Abrir el panel', '/api/panel', {}, 'principal'), boton('Cerrar sesión', '/api/salir'))],
  abierta: () => [h('h2', {}, 'Abriendo la oficina…')],
};
function poner(e, forzar) {
  if (!e?.estado) return; if (e.url) { E = e; location.replace(e.url); return; }
  const f = JSON.stringify([e.estado, e.empresa, e.rol, e.hay]); E = e; if (f !== firma) { firma = f; document.body.classList.toggle('login', e.estado === 'entrar'); caja.replaceChildren(...VISTAS[e.estado]().filter(Boolean)); alerta(e.aviso); } else if (forzar) alerta(e.aviso || { bloqueada: 'Sigue desactivado.', sin_red: 'Todavía no hay conexión con el panel.' }[e.estado]);
}
const mirar = async () => { if (!document.querySelector('button:disabled')) poner(await pedir('/api/entrada')); };
mirar(); setInterval(mirar, 3000);
