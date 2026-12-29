'use strict';
// Correo de la empresa. Solo lo usan los botones de la persona: ningún agente ni el motor importan este archivo.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { ErrorRegla, sinTildes, claveContacto } = require('./reglas');
const { PLANTILLAS, INICIAL: DISENO, LOGO, vestir, vistaPrevia } = require('./plantillas');
const INICIAL = { plantilla: DISENO, usuario: 'info@bi-voo.com', smtp: 'server.ibaguenet.com', smtpPuerto: 465, imap: 'webmail.bi-voo.com', imapPuerto: 993, prueba: '' };
const DIRECCION = /^[^\s@<>,;:"'()]+@[^\s@<>,;:"'()]+\.[a-z]{2,}$/i, SERVIDOR = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

/** Explica el fallo sin mostrar datos internos. */
function explicar(e) {
  const t = `${e.code || ''} ${e.responseCode || ''} ${e.authenticationFailed ? 'EAUTH' : ''} ${e.message || ''}`;
  if (/EAUTH|\b535\b|AUTHENTICATIONFAILED/i.test(t)) return 'El servidor no aceptó el usuario o la contraseña.';
  if (/CERT|altname|certificate/i.test(t)) return 'El nombre del servidor no coincide con su certificado de seguridad. Revisa la dirección.';
  if (/ENOTFOUND|EDNS|EAI_AGAIN/i.test(t)) return 'No existe ese servidor. Revisa la dirección.';
  if (/ETIMEDOUT|ECONN|ESOCKET|timeout/i.test(t)) return 'El servidor no responde. Revisa tu conexión.';
  if (e.responseCode >= 500) return 'El servidor rechazó el correo.';
  return 'No se pudo completar la conexión de correo.';
}
/** ¿Pide que no se le escriba? Solo mira lo que escribió la persona, no nuestro mensaje citado. */
function propio(texto) {
  const lineas = [];
  for (const l of String(texto || '').split(/\r?\n/)) { if (/^\s*>|^\s*(El|On|Le) .{5,120}(escribió|wrote|a écrit)\s*:?\s*$|^-{2,}\s*(Mensaje original|Original Message|Forwarded)|^_{10,}$|^(De|From):\s.+@/i.test(l)) break; lineas.push(l); }
  return lineas.join('\n').trim().slice(0, 3000);
}
const pideBaja = (t, asunto = '') => { const x = sinTildes(t).replace(/["“”'.!]/g, ' ').trim(); return /^(baja|dar de baja|darme de baja|unsubscribe)\b/.test(x) || /^baja$/.test(sinTildes(asunto).trim()) || /\b(no (me |nos )?(escriban|escriba|contacten|contacte|envien|manden)( mas)?|(quiero|solicito|pido|deseo) (la |darme de |darnos de )?baja|retir\w+ de (su|la) (lista|base)|dejen de (escribir|contactar))\b/.test(x); };

const PRUEBA = { asunto: 'Así se verán tus correos', cuerpo: 'Hola:\n\nEste es un correo de prueba de Bi-vooManager. Tus mensajes a las empresas saldrán con este mismo diseño.\n\nMíralo también en el celular y revisa que no haya llegado a spam. Ninguna empresa recibió este mensaje.\n\nSi prefiere que no le escribamos más, responda "baja" y no volveremos a contactarle.' };

class Correo {
  /** boveda: cifrado de Windows que pone la app de escritorio. Sin ella, la contraseña nunca se guarda. */
  constructor(carpeta, { boveda = null, red = null } = {}) {
    this.archivo = path.join(carpeta, 'correo.json'); this.boveda = boveda; this.red = red || { smtp: (o) => require('nodemailer').createTransport(o), imap: (o) => new (require('imapflow').ImapFlow)(o) };
    this.datos = { ...INICIAL, ...(fs.existsSync(this.archivo) ? JSON.parse(fs.readFileSync(this.archivo, 'utf8')) : {}) }; this.clave = null; this.error = null; this.pruebas = 0;
  }
  get estado() { return { ...this.datos, plantilla: this.diseno(), plantillas: PLANTILLAS, muestra: PRUEBA, conectado: !!this.clave, recordada: !!this.boveda?.existe(), puedeRecordar: !!this.boveda?.disponible(), error: this.error }; }
  tls(host, port) { return { host, port, secure: true, tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' }, auth: { user: this.datos.usuario, pass: this.clave } }; }
  smtp() { if (!this.clave) throw new ErrorRegla('Primero conecta tu correo en Ajustes.'); return this.red.smtp({ ...this.tls(this.datos.smtp, this.datos.smtpPuerto), connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000, disableFileAccess: true, disableUrlAccess: true, logger: false }); }
  async conectar(b, { silencioso } = {}) {
    const d = { ...this.datos };
    for (const k of ['usuario', 'smtp', 'imap', 'prueba']) if (typeof b[k] === 'string') d[k] = b[k].trim().toLowerCase();
    if (!DIRECCION.test(d.usuario) || (d.prueba && !DIRECCION.test(d.prueba))) throw new ErrorRegla('Revisa las direcciones de correo.', 400);
    if (!SERVIDOR.test(d.smtp) || !SERVIDOR.test(d.imap)) throw new ErrorRegla('Revisa los servidores.', 400);
    if (typeof b.clave !== 'string' || !b.clave || b.clave.length > 500) throw new ErrorRegla('Escribe la contraseña de tu correo.', 400);
    const antes = [this.datos, this.clave]; this.datos = d; this.clave = b.clave;
    const t = this.smtp();
    try { await t.verify(); this.error = null; } catch (e) { [this.datos, this.clave] = antes; this.error = explicar(e); if (silencioso) return; throw new ErrorRegla(this.error); } finally { t.close(); }
    fs.writeFileSync(this.archivo, JSON.stringify(d, null, 2)); // sin contraseña
    if (b.recordar === true && this.boveda?.disponible()) this.boveda.guardar(b.clave); else if (!silencioso) this.boveda?.borrar();
  }
  async recuperar() { try { const c = this.boveda?.leer(); if (c) await this.conectar({ clave: c }, { silencioso: true }); } catch { this.error = 'Vuelve a escribir la contraseña de tu correo.'; } }
  desconectar() { this.clave = null; this.error = null; this.boveda?.borrar(); }
  firma(a) { const e = a.ajustes.empresa, v = (x) => x && x !== 'sin confirmar'; return [e.firma, e.nombre, [e.web, e.whatsapp].filter(v).join(' · '), [e.ciudad, e.pais].filter(v).join(', ')].filter(v).join('\n'); }
  diseno(p) { if (p == null) return Object.hasOwn(PLANTILLAS, this.datos.plantilla) ? this.datos.plantilla : DISENO; if (typeof p !== 'string' || !Object.hasOwn(PLANTILLAS, p)) throw new ErrorRegla('Esa plantilla no existe.', 400); return p; }
  elegir(p) { if (typeof p !== 'string') p = ''; this.datos.plantilla = this.diseno(p); fs.writeFileSync(this.archivo, JSON.stringify(this.datos, null, 2)); }
  vista(a, b) { return { html: vistaPrevia({ plantilla: this.diseno(b.plantilla), asunto: String(b.asunto ?? '').slice(0, 300), cuerpo: String(b.cuerpo ?? '').slice(0, 20000), empresa: a.ajustes.empresa }) }; }
  async mandar({ para, asunto, cuerpo, id, responde, plantilla }, a) {
    const t = this.smtp();
    try {
      const r = await t.sendMail({ from: { name: a.ajustes.empresa.nombre, address: this.datos.usuario }, to: { name: '', address: para }, subject: String(asunto).replace(/[\r\n]+/g, ' '), text: `${cuerpo}\n\n--\n${this.firma(a)}`, html: vestir({ plantilla: this.diseno(plantilla), asunto, cuerpo, empresa: a.ajustes.empresa }), attachments: [{ filename: 'bi-voo.png', content: LOGO, cid: 'logo-bivoo', contentType: 'image/png', contentDisposition: 'inline' }], messageId: id, ...(responde ? { inReplyTo: responde, references: [responde] } : {}), headers: { 'List-Unsubscribe': `<mailto:${this.datos.usuario}?subject=baja>` } });
      if (!r.accepted?.length) throw Object.assign(new Error('rechazado'), { responseCode: 550 });
    } finally { t.close(); }
  }
  async probar(a, para, plantilla) {
    plantilla = this.diseno(plantilla);
    para = String(para || '').trim().toLowerCase(); if (!DIRECCION.test(para)) throw new ErrorRegla('Escribe a qué correo mando la prueba.', 400);
    if (a.uno("SELECT 1 x FROM empresa WHERE contacto_clave=?", claveContacto(para))) throw new ErrorRegla('Esa dirección es de una empresa. Usa un correo tuyo.');
    if (this.pruebas >= 5) throw new ErrorRegla('Ya hiciste 5 pruebas. Reinicia la app para hacer más.');
    this.pruebas++;
    try { await this.mandar({ para, plantilla, asunto: PRUEBA.asunto, cuerpo: PRUEBA.cuerpo, id: `<prueba-${crypto.randomUUID()}@${this.datos.usuario.split('@')[1]}>` }, a); } catch (e) { if (e instanceof ErrorRegla) throw e; throw new ErrorRegla(explicar(e)); }
    this.datos.prueba = para; fs.writeFileSync(this.archivo, JSON.stringify(this.datos, null, 2)); a.evento('tuyo', 'Enviaste un correo de prueba');
  }

  /** Envía un texto ya aprobado. Antes de salir se marca "enviando": si algo se corta, nunca se repite solo. */
  async enviar(a, id, registrar, plantilla) {
    plantilla = this.diseno(plantilla);
    this.smtp().close();
    const [p, e] = a.tx(() => {
      const x = a.uno("SELECT * FROM pieza WHERE id=? AND estado='aprobada' AND aprobada_en IS NOT NULL AND tipo IN ('mensaje','propuesta')", id);
      if (!x) throw new ErrorRegla('Este texto no está listo para enviar.');
      const y = a.empresa(x.empresa_id);
      if (y.canal !== 'correo' || !DIRECCION.test(y.contacto)) throw new ErrorRegla('Esta empresa no se contacta por correo.');
      if (a.estaExcluido(y)) throw new ErrorRegla(`${y.nombre} pidió no ser contactada.`);
      if (x.tipo === 'mensaje' && a.uno("SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND dia_salida=? AND id<>?", a.dia, id).n >= a.ajustes.limites.contactosPorDia) throw new ErrorRegla('Llegaste al límite de contactos de hoy.');
      a.hacer("UPDATE pieza SET estado='enviando', dia_salida=? WHERE id=?", a.dia, id); return [x, y];
    });
    const correoId = `<${crypto.randomUUID()}@${this.datos.usuario.split('@')[1]}>`, previo = a.leer(`hilo:${e.id}`);
    try { await this.mandar({ para: e.contacto, asunto: p.asunto || `Propuesta para ${e.nombre}`, cuerpo: p.cuerpo, plantilla, id: correoId, responde: previo }, a); } catch (err) {
      // Rechazo claro: no salió. Un corte a mitad deja la duda y lo decide la persona.
      const claro = err.responseCode >= 400 || ['EAUTH', 'EDNS', 'EENVELOPE', 'ETLS'].includes(err.code) || ['CONN', 'EHLO', 'MAIL FROM', 'RCPT TO'].includes(err.command) || /^AUTH/.test(err.command || '');
      if (claro) a.hacer("UPDATE pieza SET estado='aprobada' WHERE id=? AND estado='enviando'", id); else a.hacer("UPDATE pieza SET notas='dudoso' WHERE id=?", id);
      a.evento('fallo', `Correo a ${e.nombre}: ${explicar(err)}`, { empresa: e.id });
      throw new ErrorRegla(claro ? `No salió. ${explicar(err)}` : 'La conexión se cortó y no se sabe si salió. Mira tu carpeta de enviados antes de decidir.');
    }
    a.tx(() => { registrar(a, p, e); if (!previo) a.guardar(`hilo:${e.id}`, correoId); a.evento('tuyo', `Correo enviado a ${e.nombre}`, { empresa: e.id }); });
  }

  /** Lee solo respuestas de empresas a las que ya se escribió. No marca, mueve ni borra nada en el buzón. */
  async leer(a, alLlegar) {
    if (!this.clave || this.leyendo) return;
    const esperadas = a.todos("SELECT e.id, e.nombre, e.contacto, e.estado, MIN(p.salida_en) desde FROM empresa e JOIN pieza p ON p.empresa_id=e.id AND p.estado='enviada' WHERE e.canal='correo' AND e.estado<>'excluida' GROUP BY e.id");
    if (!esperadas.length) return;
    this.leyendo = true; const c = this.red.imap({ ...this.tls(this.datos.imap, this.datos.imapPuerto), logger: false, connectionTimeout: 15000, socketTimeout: 60000 }); c.on?.('error', () => {});
    try {
      await c.connect(); await c.mailboxOpen('INBOX', { readOnly: true });
      const { simpleParser } = require('mailparser'), vistos = new Set(a.leer('leidos') || []);
      for (const e of esperadas) {
        for (const uid of (await c.search({ from: e.contacto, since: new Date(e.desde) }, { uid: true })) || []) {
          const k = `${c.mailbox?.uidValidity || 0}:${uid}`; if (vistos.has(k)) continue;
          const m = await c.fetchOne(String(uid), { source: { maxLength: 200000 }, internalDate: true }, { uid: true }); if (!m) continue;
          const x = await simpleParser(m.source), de = x.from?.value?.[0]?.address?.toLowerCase(); vistos.add(k);
          if (de === e.contacto.toLowerCase() && new Date(m.internalDate) >= new Date(e.desde)) a.tx(() => alLlegar(a, e.id, { texto: propio(x.text), asunto: x.subject || '', automatica: /auto-(replied|generated)/i.test(x.headers.get('auto-submitted') || ''), baja: pideBaja(propio(x.text), x.subject) }));
        }
      }
      a.guardar('leidos', [...vistos].slice(-1000)); this.error = null;
    } catch (e) { this.error = `No pude leer respuestas. ${explicar(e)}`; } finally { this.leyendo = false; try { await c.logout(); } catch { c.close?.(); } }
  }
}
module.exports = { Correo, propio, pideBaja, explicar };
