'use strict';
// Un buscador de imágenes y un correo inventados. Solo existen dentro de la prueba: nada sale a internet ni se envía.
const zlib = require('node:zlib'), fs = require('node:fs'), path = require('node:path');
const BUSCA = 'https://buscador.example.com/', CORREO = 'https://correo.example.com/', YO = 'yo@ejemplo.com';
/** Un PNG liso de verdad. */
function png(lado, [r, g, b]) { const t = (n, d) => { const c = Buffer.alloc(12 + d.length); c.writeUInt32BE(d.length); c.write(n, 4); d.copy(c, 8); c.writeUInt32BE(zlib.crc32(c.subarray(4, 8 + d.length)), 8 + d.length); return c; }, i = Buffer.alloc(13); i.writeUInt32BE(lado); i.writeUInt32BE(lado, 4); i[8] = 8; i[9] = 2; const f = Buffer.concat([Buffer.from([0]), ...Array(lado).fill(Buffer.from([r, g, b]))]); return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), t('IHDR', i), t('IDAT', zlib.deflateSync(Buffer.concat(Array(lado).fill(f)))), t('IEND', Buffer.alloc(0))]); }
const H = (t, c) => `<!doctype html><html lang="es"><meta charset="utf-8"><title>${t}</title><style>body{font:16px sans-serif;margin:24px}img{width:150px;height:150px}figure{display:inline-block;margin:10px}[role=button]{display:inline-block;padding:9px 18px;background:#ddd;margin:6px;cursor:pointer}input,textarea{display:block;margin:6px 0 14px;width:420px}</style><body>${c}`;
const FORMA = '<form action="/buscar"><input name="q" aria-label="Buscar" type="search"><button>Buscar</button></form>';
const enviados = [];
async function responder(q) {
  const u = new URL(q.url), html = (x) => new Response(x, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  if (u.host === 'buscador.example.com') {
    if (u.pathname.endsWith('.png')) return new Response(u.pathname.includes('logo') ? fs.readFileSync(path.join(__dirname, '../publico/logo.png')) : png(300, [200, 200, 200]), { headers: { 'content-type': 'image/png' } });
    if (u.pathname === '/manual.pdf') return new Response('%PDF-1.4 prueba', { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="manual de marca.pdf"' } });
    if (u.pathname === '/buscar') { const t = (u.searchParams.get('q') || '').replace(/[<>&"]/g, ''); return html(H('Imágenes', `${FORMA}<h1>Imágenes de ${t}</h1><figure><img src="/gato.png" alt="Gato gris"><figcaption>Gato gris</figcaption></figure><figure><img src="/logo.png" alt="Logo de Bi-voo"><figcaption>Logo de Bi-voo</figcaption></figure><p><a href="/manual.pdf">Descargar manual de marca</a>`)); }
    return html(H('Buscador', `<h1>Buscador</h1>${FORMA}`));
  }
  if (u.host === 'correo.example.com') {
    if (u.pathname === '/enviar') { const f = await q.formData(); enviados.push({ para: f.get('para'), asunto: f.get('asunto'), cuerpo: f.get('cuerpo'), archivos: await Promise.all(f.getAll('a').map(async (x) => ({ nombre: x.name, datos: Buffer.from(await x.arrayBuffer()) }))) }); return new Response('ok'); }
    return html(H('Recibidos', `<h1>Recibidos</h1><p>Cuenta: ${YO}</p><div role="button" tabindex="0" id="r">Redactar</div><div id="v"></div><script>
      r.onclick = () => { v.innerHTML = '<h2>Mensaje nuevo</h2><input aria-label="Para" id="para"><input aria-label="Asunto" id="asunto"><div contenteditable="true" role="textbox" aria-label="Cuerpo del mensaje" id="cuerpo" style="border:1px solid;min-height:60px;width:420px"></div><p id="l"></p><div role="button" tabindex="0" aria-label="Adjuntar archivos" id="ad">Adjuntar</div><div role="button" tabindex="0" aria-label="Enviar (Ctrl-Enter)" id="en">Enviar</div>'; const as = [];
        ad.onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.style.display = 'none'; i.onchange = () => { for (const x of i.files) as.push(x); l.textContent = 'Adjuntos: ' + as.map((x) => x.name).join(', '); }; i.click(); };
        en.onclick = async () => { const f = new FormData(); f.append('para', para.value); f.append('asunto', asunto.value); f.append('cuerpo', cuerpo.innerText); for (const x of as) f.append('a', x); await fetch('/enviar', { method: 'POST', body: f }); v.innerHTML = '<p>Mensaje enviado</p>'; }; };
    </script>`));
  }
  return new Response('fuera', { status: 404 });
}
module.exports = { BUSCA, CORREO, YO, responder, enviados };
