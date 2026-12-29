'use strict';
// A qué páginas puede entrar un agente. Lo decide la empresa en el panel, enlace por enlace.
// Sitios que no permiten automatizar desde el navegador: allí el agente prepara y la persona hace el clic.
const ASISTIDOS = { 'whatsapp.com': 'WhatsApp', 'wa.me': 'WhatsApp', 'instagram.com': 'Instagram', 'facebook.com': 'Facebook', 'fb.com': 'Facebook', 'messenger.com': 'Messenger', 'threads.net': 'Threads', 'threads.com': 'Threads', 'tiktok.com': 'TikTok', 'linkedin.com': 'LinkedIn', 'x.com': 'X', 'twitter.com': 'X', 'youtube.com': 'YouTube' };
const leer = (u) => { try { return new URL(u); } catch { return null; } };
const anfitrion = (u) => (leer(u)?.hostname || '').replace(/^www\./, '');
const dentro = (host, base) => host === base || host.endsWith(`.${base}`);
const asistido = (u) => { const h = anfitrion(u); for (const [d, n] of Object.entries(ASISTIDOS)) if (dentro(h, d)) return n; return null; };
/** Una dirección pública y segura: ni redes internas ni archivos del computador. */
const publica = (u) => { const x = leer(u); return !!x && x.protocol === 'https:' && !x.username && !x.password && /\.[a-z]{2,}$/i.test(x.hostname) && !/\.(local|localhost|internal|lan|home)$/i.test(x.hostname); };
/** El agente solo se mueve dentro del sitio que le dieron. */
const permitido = (u, enlace) => publica(u) && !asistido(u) && !!anfitrion(enlace) && dentro(anfitrion(u), anfitrion(enlace));
module.exports = { ASISTIDOS, anfitrion, asistido, publica, permitido };
