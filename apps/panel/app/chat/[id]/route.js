// La ventana del chat. Se abre sola con el enlace directo o dentro de los sitios autorizados.
import { chatPublico } from '../../../lib/chat.js';
import { Aviso } from '../../../lib/seguridad.js';
const x = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pagina = (cuerpo, titulo, sitios, estado = 200) => new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${x(titulo)}</title><link rel="stylesheet" href="/chat-ventana.css"></head><body>${cuerpo}</body></html>`, { status: estado, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors ${["'self'", ...sitios].join(' ')}` } });
export async function GET(_, { params }) {
  try { const c = await chatPublico((await params).id); return pagina(`<main id="chat" data-id="${x(c.id)}" data-config="${x(JSON.stringify(c.ver))}"></main><script src="/chat-ventana.js"></script>`, c.ver.titulo, c.config.sitios); }
  catch (e) { if (!(e instanceof Aviso)) console.error(e); return pagina('<p class="nada">Este chat no está disponible.</p>', 'Chat', [], e instanceof Aviso ? 404 : 500); }
}
