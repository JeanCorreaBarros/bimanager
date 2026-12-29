'use strict';
// Visita una web como cualquier persona: solo páginas públicas, sin iniciar sesión ni enviar formularios.
const http = require('node:http'), https = require('node:https'), dns = require('node:dns'), net = require('node:net');
const MAX = 1500000, ESPERA = 12000, SALTOS = 4, AGENTE = 'Mozilla/5.0 (compatible; RevisionWeb/1.0)';

const lista = new net.BlockList();
for (const [ip, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) lista.addSubnet(ip, n, 'ipv4');
/** Solo direcciones públicas: nunca la red de casa ni este computador. */
function ipPublica(ip) {
  if (net.isIPv4(ip)) return !lista.check(ip, 'ipv4');
  return /^[23]/i.test(ip) && !/^(2001:0?db8|2002)/i.test(ip);
}
function urlSegura(texto) {
  let u; try { u = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`); } catch { throw new Error('Dirección no válida'); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) throw new Error('Dirección no permitida');
  if (net.isIP(u.hostname.replace(/[[\]]/g, '')) || !u.hostname.includes('.') || /\.(local|localhost|internal|lan|home|test|example)$/i.test(u.hostname)) throw new Error('Dirección no permitida');
  u.hash = ''; return u;
}
const buscarIp = (host, o, cb) => dns.lookup(host, { all: true }, (e, ds) => {
  if (e) return cb(e);
  if (!ds.length || ds.some((d) => !ipPublica(d.address))) return cb(new Error('Dirección no permitida'));
  o.all ? cb(null, ds) : cb(null, ds[0].address, ds[0].family);
});
function pedirUna(u) {
  return new Promise((ok, mal) => {
    const t0 = Date.now(), r = (u.protocol === 'https:' ? https : http).get(u, { lookup: buscarIp, headers: { 'User-Agent': AGENTE, Accept: 'text/html,text/plain;q=0.8', 'Accept-Language': 'es-CO,es;q=0.9', 'Accept-Encoding': 'identity' } }, (res) => {
      const primera = Date.now() - t0, partes = []; let n = 0;
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.destroy(); return ok({ salto: res.headers.location }); }
      const fin = () => { const b = Buffer.concat(partes), cs = /charset=["']?(iso-8859-1|windows-1252)/i.test((res.headers['content-type'] || '') + b.subarray(0, 2000).toString('latin1')); ok({ estado: res.statusCode, tipo: res.headers['content-type'] || '', cuerpo: b.toString(cs ? 'latin1' : 'utf8'), bytes: n, primera, total: Date.now() - t0 }); };
      res.on('data', (c) => { n += c.length; partes.push(c); if (n > MAX) { res.destroy(); fin(); } }); res.on('end', fin); res.on('error', mal);
    });
    const reloj = setTimeout(() => r.destroy(new Error('La web tardó demasiado')), ESPERA); r.on('close', () => clearTimeout(reloj)); r.on('error', mal);
  });
}
async function traer(texto) {
  let u = urlSegura(texto);
  for (let i = 0; i <= SALTOS; i++) { const r = await pedirUna(u); if (!r.salto) return { ...r, url: u.href }; u = urlSegura(new URL(r.salto, u).href); }
  throw new Error('Demasiadas redirecciones');
}
/** robots.txt: si la web pide que no entren lectores automáticos, no se entra. */
function permitido(robots, ruta) {
  let aplica = false, previa = false, mejor = ['', true];
  for (const l of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(l); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { aplica = (previa && aplica) || v === '*'; previa = true; continue; }
    previa = false; const p = v.split('*')[0].replace(/\$$/, '');
    if (aplica && v && p && ruta.startsWith(p) && p.length >= mejor[0].length) mejor = [p, k === 'allow'];
  }
  return mejor[1];
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', copy: '©' };
const letra = (n) => (n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '');
const limpiar = (s) => s.replace(/&#(\d+);/g, (_, n) => letra(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => letra(parseInt(n, 16))).replace(/&(\w+);/g, (m, k) => ENT[k] ?? m);
const aTexto = (h) => limpiar(h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// Solo buzones de empresa. Un correo con nombre de persona no se usa.
const BUZON = /^(info|informacion|contacto|contactenos|contact|ventas|comercial|hola|gerencia|administracion|admin|servicioalcliente|servicio|atencion|atencionalcliente|atencionalusuario|citas|reservas|recepcion|mercadeo|marketing|pedidos|cotizaciones|proyectos|oficina|secretaria|admisiones|admision|matriculas|rectoria|direccion|coordinacion|colegio|clientes|sac|pqrs?)\d{0,2}([._-][a-z]+)?$/;

function leer(html, base) {
  const u = new URL(base), dominio = u.hostname.replace(/^www\./, ''), texto = aTexto(html);
  const enlaces = [...html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["']/gi)].map((m) => { try { return new URL(limpiar(m[1]), base); } catch { return null; } }).filter(Boolean);
  const correos = new Set([...enlaces.filter((e) => e.protocol === 'mailto:').map((e) => { try { return decodeURIComponent(e.pathname); } catch { return ''; } }), ...(texto.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || [])].map((c) => c.toLowerCase().replace(/\.$/, '')).filter((c) => BUZON.test(c.split('@')[0]) || c.split('@')[0] === dominio.split('.')[0]));
  const wa = new Set(enlaces.map((e) => (/(^|\.)wa\.me$/.test(e.hostname) ? e.pathname : /(^|\.)whatsapp\.com$/.test(e.hostname) ? e.searchParams.get('phone') || '' : '').replace(/\D/g, '')).filter((n) => /^573\d{9}$/.test(n)));
  const red = (r) => [...new Set(enlaces.filter((e) => r.test(e.hostname + e.pathname)).map((e) => `https://${e.hostname.replace(/^www\./, '')}${e.pathname.replace(/\/+$/, '')}`))][0] || null;
  const contacto = enlaces.find((e) => e.hostname.replace(/^www\./, '') === dominio && /contact/i.test(e.pathname) && /^https?:$/.test(e.protocol));
  return {
    texto, correos: [...correos], whatsapp: [...wa], linkedin: red(/(^|\.)linkedin\.com\/company\/[^/]+/), instagram: red(/(^|\.)instagram\.com\/(?!p\/|reel|explore|share)[\w.]+\/?$/), paginaContacto: contacto?.href || null,
    titulo: aTexto(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').slice(0, 200), adaptaCelular: /<meta[^>]+name=["']?viewport/i.test(html), formularios: (html.match(/<form\b/gi) || []).length,
    anio: Math.max(0, ...[...texto.matchAll(/(?:©|copyright|derechos reservados)[^.]{0,40}?(20\d\d)/gi)].map((m) => +m[1])) || null,
    enlinea: /agendar? (tu |su |una )?cita|reserv(a|ar|e) (en l[ií]nea|ahora|aqu[ií]|tu|su)|carrito|a[ñn]adir al carrito|agregar al carrito|comprar ahora|checkout|calendly/i.test(texto + ' ' + enlaces.map((e) => e.href).join(' ')),
  };
}
/** Devuelve lo que ve un visitante en la portada y en la página de contacto. */
const sencillo = (e) => (/ENOTFOUND|EAI_AGAIN/.test(e.message) ? 'su dirección web no existe' : /CERT|certificate|SSL|TLS|EPROTO/i.test(e.code + e.message) ? 'su web tiene un problema con el certificado' : /ECONN|EHOST|ENET|socket|ETIMEDOUT|Parse/i.test(e.code + e.message) ? 'su web no abre' : e.message);
async function visitar(web) { try { return await recorrer(web); } catch (e) { throw new Error(sencillo(e)); } }
async function recorrer(web) {
  const inicio = urlSegura(web); let robots = '';
  try { const r = await traer(inicio.origin + '/robots.txt'); if (r.estado === 200 && !/html/i.test(r.tipo)) robots = r.cuerpo; } catch { /* sin robots */ }
  if (!permitido(robots, inicio.pathname)) throw new Error('La web pide no ser leída por programas');
  const p = await traer(inicio.href);
  if (p.estado !== 200 || !/html/i.test(p.tipo)) throw new Error(`La web respondió ${p.estado}`);
  const uno = leer(p.cuerpo, p.url), paginas = [{ url: p.url, texto: uno.texto.slice(0, 7000) }]; let dos = null;
  if (uno.paginaContacto && uno.paginaContacto !== p.url && permitido(robots, new URL(uno.paginaContacto).pathname)) {
    try { const c = await traer(uno.paginaContacto); if (c.estado === 200 && /html/i.test(c.tipo)) { dos = leer(c.cuerpo, c.url); paginas.push({ url: c.url, texto: dos.texto.slice(0, 3000) }); } } catch { /* opcional */ }
  }
  const de = (k) => [...uno[k].map((v) => [v, p.url]), ...(dos ? dos[k].map((v) => [v, paginas[1].url]) : [])];
  const contactos = [];
  const [correo] = de('correos'), [w] = de('whatsapp');
  if (correo) contactos.push({ canal: 'correo', valor: correo[0], fuente: correo[1] });
  if (w) contactos.push({ canal: 'whatsapp', valor: `+${w[0]}`, fuente: w[1] });
  for (const c of ['linkedin', 'instagram']) { const v = uno[c] || dos?.[c]; if (v) contactos.push({ canal: c, valor: v, fuente: uno[c] ? p.url : paginas[1].url }); }
  return { url: p.url, paginas, contactos, senales: {
    titulo: uno.titulo, tiempo_respuesta_ms: p.primera, peso_html_kb: Math.round(p.bytes / 1024), usa_https: p.url.startsWith('https:'), adaptada_a_celular: uno.adaptaCelular,
    formularios: uno.formularios + (dos?.formularios || 0), reserva_o_compra_en_linea: uno.enlinea || !!dos?.enlinea, anio_del_pie: uno.anio, tiene_whatsapp: !!w, lectura_incompleta: uno.texto.length < 400 } };
}
module.exports = { visitar, urlSegura, ipPublica, permitido, leer };
