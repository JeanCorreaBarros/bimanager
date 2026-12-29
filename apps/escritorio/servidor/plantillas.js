'use strict';
// Diseño de los correos. Solo cambia la presentación: el texto es exactamente el que aprobó la persona.
const fs = require('node:fs'), path = require('node:path');
const LOGO = fs.readFileSync(path.join(__dirname, 'logo-correo.png'));
const PLANTILLAS = { marca: 'Marca', noche: 'Noche', carta: 'Carta' };
const INICIAL = 'marca';
const TINTA = '#1c1238', VIOLETA = '#6a3df0', SUAVE = '#625a7a', LETRA = "font-family:'Segoe UI',Helvetica,Arial,sans-serif;";
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hay = (x) => x && x !== 'sin confirmar';
const VINETA = /^\s*[-•*]\s+/;

/** Texto plano a párrafos, listas y títulos cortos. Nunca interpreta HTML del texto. */
function parrafos(texto) {
  return texto.split(/\n\s*\n/).filter((p) => p.trim()).map((p) => {
    const salida = []; let lista = [], normal = [];
    const cerrar = () => {
      if (normal.length) salida.push(`<p style="margin:0 0 16px">${normal.join('<br>')}</p>`);
      if (lista.length) salida.push(`<ul style="margin:0 0 16px;padding:0 0 0 22px">${lista.map((l) => `<li style="margin:0 0 6px">${l}</li>`).join('')}</ul>`);
      normal = []; lista = [];
    };
    for (const l of p.trim().split('\n')) {
      if (VINETA.test(l)) { if (normal.length) cerrar(); lista.push(esc(l.replace(VINETA, ''))); continue; }
      if (lista.length) cerrar();
      if (/^\s*#{1,4}\s+/.test(l)) { cerrar(); salida.push(`<p style="margin:8px 0 8px;font-size:18px;font-weight:700;color:${TINTA}">${esc(l.replace(/^\s*#+\s+/, ''))}</p>`); } else normal.push(esc(l.trim()));
    }
    cerrar(); return salida.join('');
  }).join('');
}
/** La frase para pedir la baja va siempre, al pie y legible. */
function separar(cuerpo) {
  const ps = String(cuerpo).replace(/\r/g, '').trim().split(/\n\s*\n/), i = ps.findLastIndex((p) => /\bbaja\b/i.test(p));
  return i > 0 && i === ps.length - 1 ? [ps.slice(0, i).join('\n\n'), ps[i]] : [ps.join('\n\n'), ''];
}
const celda = (estilo, dentro) => `<tr><td style="${estilo}">${dentro}</td></tr>`;
const tabla = (estilo, dentro) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="${estilo}">${dentro}</table>`;

function vestir({ plantilla, asunto, cuerpo, empresa: e }, logo = 'cid:logo-bivoo') {
  const tipo = Object.hasOwn(PLANTILLAS, plantilla) ? plantilla : INICIAL, [texto, baja] = separar(cuerpo);
  const numero = hay(e.whatsapp) ? String(e.whatsapp).replace(/\D/g, '') : '', web = hay(e.web) && /^https?:\/\//i.test(e.web) ? e.web : '';
  const imagen = (ancho) => `<img src="${logo}" width="${ancho}" height="${Math.round(ancho * 80 / 368)}" alt="${esc(e.nombre)}" style="display:block;border:0">`;
  const boton = numero ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 26px"><tr><td bgcolor="${VIOLETA}" style="border-radius:6px"><a href="https://wa.me/${numero}" target="_blank" style="display:inline-block;padding:13px 24px;${LETRA}font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">Hablar por WhatsApp</a></td></tr></table>` : '';
  const firma = (color, enlace, nombre = true) => `${hay(e.firma) ? `<b>${esc(e.firma)}</b><br>` : ''}${nombre ? `<b>${esc(e.nombre)}</b><br>` : ''}${[web && `<a href="${esc(web)}" target="_blank" style="color:${enlace}">${esc(web.replace(/^https?:\/\/|\/$/g, ''))}</a>`, hay(e.whatsapp) && esc(e.whatsapp)].filter(Boolean).join(' &nbsp;|&nbsp; ')}<br><span style="color:${color}">${esc([e.ciudad, e.pais].filter(hay).join(', '))}</span>`;
  const pie = baja ? esc(baja).replace(/\n/g, '<br>') : '', base = `${LETRA}font-size:16px;line-height:1.6;color:${TINTA};`;
  let fondo = '#ffffff', filas;
  if (tipo === 'carta') {
    filas = celda(`${base}padding:28px 28px 8px`, parrafos(texto))
      + celda(`padding:0 28px`, tabla('border-top:1px solid #ddd5f3', `<tr><td style="padding:20px 0 6px">${imagen(120)}</td></tr><tr><td style="${LETRA}font-size:14px;line-height:1.6;color:${TINTA};padding:0 0 20px">${firma(SUAVE, VIOLETA, false)}</td></tr>`))
      + (pie && celda(`${LETRA}font-size:13px;line-height:1.5;color:${SUAVE};padding:0 28px 28px`, pie));
  } else {
    fondo = tipo === 'marca' ? '#efe9fd' : '#e9e6f0';
    const cabeza = tipo === 'marca'
      ? celda('padding:30px 36px 22px;background:#ffffff', imagen(166))
      : celda('padding:24px 36px;background:#ffffff', imagen(138)) + celda(`${LETRA}background:${TINTA};padding:34px 36px;font-size:26px;line-height:1.25;font-weight:700;color:#ffffff`, esc(asunto));
    const titulo = tipo === 'marca' ? celda(`${LETRA}background:#ffffff;padding:0 36px 18px;font-size:24px;line-height:1.25;font-weight:700;color:${VIOLETA}`, esc(asunto)) : '';
    filas = cabeza + titulo + celda(`${base}background:#ffffff;padding:${tipo === 'marca' ? 0 : 30}px 36px 4px`, parrafos(texto) + boton)
      + (tipo === 'marca' ? celda(`${LETRA}background:${VIOLETA};padding:24px 36px;font-size:14px;line-height:1.7;color:#ffffff`, firma('#ffffff', '#ffffff')) : celda(`${LETRA}background:#f6f3fd;padding:24px 36px;font-size:14px;line-height:1.7;color:${TINTA}`, firma(SUAVE, VIOLETA)))
      + (pie && celda(`${LETRA}background:${fondo};padding:18px 36px 4px;font-size:13px;line-height:1.5;color:#544c6b`, pie));
  }
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(asunto)}</title></head><body style="margin:0;padding:0;background:${fondo}">${tabla(`background:${fondo}`, `<tr><td align="center" style="padding:${tipo === 'carta' ? 0 : '28px 12px'}">${tabla('max-width:600px;text-align:left;border-collapse:separate', filas)}</td></tr>`)}</body></html>`;
}
const vistaPrevia = (d) => vestir(d, `data:image/png;base64,${LOGO.toString('base64')}`);
module.exports = { PLANTILLAS, INICIAL, LOGO, vestir, vistaPrevia };
