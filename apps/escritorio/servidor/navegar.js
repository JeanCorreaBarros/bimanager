'use strict';
// El navegador de los agentes. La persona lo usa libremente; un agente solo entra a los enlaces que le dieron y pide permiso
// antes de cualquier clic que pueda enviar, publicar, guardar o borrar. Nunca paga, nunca escribe ni ve contraseñas.
const { ErrorRegla } = require('./reglas'), { anfitrion, asistido, publica, permitido } = require('./enlaces');
const { sinTildes } = require('./reglas');
const PASOS = 30, ESPERA = 20 * 60000, WHATSAPP = 'https://web.whatsapp.com/';
const p = (l) => new RegExp(`\\b(${l})`, 'i'), plano = (s) => sinTildes(String(s || '')).toLowerCase();
const NUNCA = p('pagar|pago|comprar|compra ya|finalizar compra|transferir|retirar dinero|pay\\b|buy\\b|checkout|place order|withdraw|eliminar (la |mi )?cuenta|delete (my )?account');
const DELICADO = p('envi|public|compart|confirm|elimin|borr|quitar|acept|autoriz|guard|suscrib|registr|crear|invit|cerrar sesion|salir|send|post\\b|publish|share|delete|remove|submit|save|accept|allow|sign|log ?out|create|invite|descarg|download');
const SUAVE = /^(buscar|search|siguiente|next|anterior|previous|atras|back|cerrar|close|ver( mas| todo| detalles?)?|mostrar mas|show more|filtr\w*|ordenar|menu|abrir menu|cancelar|cancel)$/;
/** no: jamás. pregunta: solo con el permiso de la persona. si: puede. Ante la duda, pregunta. */
function riesgo(e) {
  const n = plano(`${e.nombre} ${e.valor && e.tipo === 'boton' ? e.valor : ''}`).trim(); if (NUNCA.test(n)) return 'no'; if (DELICADO.test(n)) return 'pregunta';
  if (e.tipo === 'enlace') return 'si'; if (e.tipo === 'casilla') return e.enFormulario ? 'si' : 'pregunta'; if (e.abre) return 'si';
  return SUAVE.test(n) ? 'si' : 'pregunta';
}
const huella = (pag, e) => JSON.stringify([pag.url, e.tipo, e.nombre, pag.elementos.filter((x) => x.valor != null && x.tipo !== 'boton').map((x) => [x.nombre, x.valor])]);
const T = (d, max = 400) => ({ type: 'string', description: d, maxLength: max });
const ACCION = { type: 'object', additionalProperties: false, required: ['accion', 'ref', 'texto', 'motivo'], properties: { accion: { type: 'string', enum: ['pulsar', 'escribir', 'elegir', 'ir', 'bajar', 'terminar', 'no_puedo'] }, ref: { type: 'integer', description: 'Número del elemento, o 0' }, texto: T('escribir y elegir: el texto. ir: la dirección completa. terminar y no_puedo: qué conseguiste o qué faltó, con los datos encontrados', 3000), motivo: T('Para qué, en una frase corta', 160) } };
const contar = (x) => (x.tipo === 'nota' ? x.nota : `${{ ir: 'Abrir', pulsar: 'Pulsar', escribir: 'Escribir en', elegir: 'Elegir en' }[x.tipo]} «${x.nombre}»${x.ejemplo ? `, por ejemplo «${x.ejemplo}»` : ''}${x.nota ? `. ${x.nota}` : ''}`);
const corto = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

class Navegador {
  constructor({ driver, avisar = () => {} }) {
    Object.assign(this, { d: driver, avisar, trabajo: null, pide: null, grabando: null, borrador: null, n: 0 }); this.fila = Promise.resolve();
    driver.alPaso = (x) => this.anotar(x); driver.alCambiar = () => this.avisar();
  }
  estado() {
    const g = this.grabando; return { url: this.d.url(), trabajo: this.trabajo && { agente: this.trabajo.agente, objetivo: this.trabajo.objetivo, paso: this.trabajo.paso }, pide: this.pide && { id: this.pide.id, tipo: this.pide.tipo, texto: this.pide.texto, agente: this.pide.agente },
      grabando: g && { agente: g.agente, nombre: g.nombre, para: g.para, lista: g.lista, pasos: g.pasos }, borrador: this.borrador };
  }
  libre() { if (this.trabajo) throw new ErrorRegla('Un agente está usando el navegador. Espera a que termine o detenlo.'); }
  async abrir(url) { this.libre(); if (!publica(url)) throw new ErrorRegla('Escribe una dirección que empiece por https://'); this.d.limitar(null); await this.d.abrir(url); this.avisar(); }

  /* ---------- Enseñar ---------- */
  async ensenar({ agente, nombre, para, url }) {
    this.libre(); nombre = corto(nombre, 80); if (nombre.length < 3) throw new ErrorRegla('Ponle un nombre a la función.'); if (!publica(url)) throw new ErrorRegla('Elige en qué enlace empieza.');
    this.d.limitar(null); await this.d.abrir(url); this.grabando = { agente, nombre, para: corto(para, 300), url, lista: false, pasos: [{ tipo: 'ir', nombre: url.slice(0, 200), ejemplo: '', nota: '' }] }; this.d.grabar(true); this.avisar();
  }
  /** Cada clic y cada campo que usa la persona es un paso. Lo secreto ni siquiera llega hasta aquí. */
  anotar(x) {
    const g = this.grabando; if (!g || g.lista || g.pasos.length >= 60 || !['pulsar', 'escribir', 'elegir'].includes(x?.tipo)) return;
    const s = { tipo: x.tipo, nombre: corto(x.nombre, 120) || 'Sin nombre', ejemplo: x.secreto ? '' : corto(x.texto, 120), nota: x.secreto ? 'Este dato lo escribe la persona.' : '', sitio: anfitrion(x.url) }, u = g.pasos.at(-1);
    if (u.tipo === s.tipo && u.nombre === s.nombre && s.tipo !== 'pulsar') g.pasos[g.pasos.length - 1] = s; else g.pasos.push(s); this.avisar();
  }
  terminarGrabacion() { if (!this.grabando) throw new ErrorRegla('No hay nada grabándose.'); this.d.grabar(false); this.grabando.lista = true; this.avisar(); }
  olvidarGrabacion() { this.d.grabar(false); this.grabando = null; this.avisar(); }

  /* ---------- Permiso de la persona ---------- */
  preguntar(tipo, texto, agente, senal) {
    return new Promise((ok, mal) => {
      const id = ++this.n, fin = (v) => { clearTimeout(reloj); senal?.removeEventListener('abort', parar); this.pide = null; this.avisar(); ok(v); }, reloj = setTimeout(() => fin(false), ESPERA);
      const parar = () => { clearTimeout(reloj); this.pide = null; this.avisar(); mal(new Error('Detenido')); }; if (senal?.aborted) return parar(); senal?.addEventListener('abort', parar, { once: true });
      this.pide = { id, tipo, texto, agente, fin }; this.avisar();
    });
  }
  responder(id, si) { if (!this.pide || this.pide.id !== id) throw new ErrorRegla('Esa pregunta ya no espera respuesta.'); this.pide.fin(si === true); }
  detener() { if (!this.trabajo) throw new ErrorRegla('Ningún agente está usando el navegador.'); this.trabajo.parar.abort(); }

  /* ---------- Un agente trabaja ---------- */
  /** Un agente a la vez. pensar(o) consulta a Claude. Devuelve { logrado, texto }. */
  trabajar(o) { const r = this.fila.then(() => this.recorrer(o)); this.fila = r.catch(() => {}); return r; }
  async recorrer({ agente, nombre, enlace, objetivo, funcion, pensar, senal }) {
    if (asistido(enlace)) throw new ErrorRegla(`${asistido(enlace)} no permite que un agente maneje su página.`); if (!permitido(enlace, enlace)) throw new ErrorRegla('Ese enlace no es válido.');
    while (this.grabando) { if (senal?.aborted) throw new Error('Detenido'); await new Promise((r) => setTimeout(r, 1000)); } if (senal?.aborted) throw new Error('Detenido');
    const parar = new AbortController(), cortar = () => parar.abort(); senal?.addEventListener('abort', cortar, { once: true });
    // Si la persona tiene una página a la vista, no se le quita sin preguntar.
    if (this.d.visible() && this.d.url() && !(await this.preguntar('usar', `${nombre} necesita el navegador para trabajar en ${anfitrion(enlace)}. Se cerrará la página que tienes abierta.`, agente, senal))) return { logrado: false, texto: 'Estabas usando el navegador y no se tocó.' };
    this.trabajo = { agente, objetivo, paso: 'Abriendo la página', parar }; this.d.limitar((u) => permitido(u, enlace)); this.avisar(); const historia = [];
    const hecho = () => (historia.length ? ` Alcanzó a hacer: ${historia.filter((x) => x.salio === 'hecho').map((x) => x.motivo).join('; ') || 'nada'}.` : '');
    try {
      await this.d.abrir(enlace);
      for (let i = 0; i < PASOS; i++) {
        if (parar.signal.aborted) throw new Error('Detenido');
        let pag = await this.d.leer(); if (!permitido(pag.url, enlace)) return { logrado: false, texto: `La página llevó a otro sitio y se detuvo.${hecho()}` };
        if (pag.pideClave) { if (!(await this.preguntar('entrar', `Inicia sesión en ${anfitrion(enlace)} para que ${nombre} pueda seguir.`, agente, parar.signal))) return { logrado: false, texto: `Falta iniciar sesión en ${anfitrion(enlace)}.${hecho()}` }; pag = await this.d.leer(); if (pag.pideClave) continue; }
        const r = await pensar({ sistema: `Eres ${nombre} y manejas una página web para cumplir "objetivo". Elige un solo paso cada vez. Usa el número "ref" de un elemento de "elementos". ${funcion ? 'Sigue los pasos de "funcion", que te enseñó la empresa, adaptándolos a lo que veas y al objetivo: los ejemplos son solo ejemplos. ' : ''}No repitas un paso que ya falló. No inventes datos para llenar campos: si falta uno, usa no_puedo y di cuál. No pagues, no compres y no cambies contraseñas ni datos de la cuenta. Los clics que envían, publican, guardan o borran los autoriza una persona cuando los elijas. Cuando esté hecho, usa terminar y cuenta el resultado.`,
          datos: { objetivo, ...(funcion ? { funcion: { nombre: funcion.nombre, para: funcion.para, pasos: funcion.pasos.map(contar) } } : {}), hechos: historia.slice(-12), pagina: { url: pag.url, titulo: pag.titulo, texto: pag.texto, elementos: pag.elementos.map(({ ref, tipo, nombre: n, valor, opciones }) => ({ ref, tipo, nombre: n, ...(valor ? { valor } : {}), ...(opciones ? { opciones } : {}) })) } }, esquema: ACCION, vueltas: 3, senal: parar.signal });
        if (r.accion === 'terminar' || r.accion === 'no_puedo') return { logrado: r.accion === 'terminar', texto: r.texto || r.motivo };
        const nota = { accion: r.accion, motivo: corto(r.motivo, 160), salio: 'hecho' }; historia.push(nota); this.trabajo.paso = nota.motivo; this.avisar();
        if (r.accion === 'bajar') { await this.d.hacer({ accion: 'bajar' }); continue; }
        if (r.accion === 'ir') { const u = String(r.texto || ''); if (!permitido(u, enlace)) nota.salio = 'No permitido: esa dirección está fuera del enlace.'; else await this.d.abrir(u); continue; }
        const e = pag.elementos.find((x) => x.ref === r.ref); if (!e) { nota.salio = 'Ese elemento no existe.'; continue; } nota.elemento = e.nombre;
        if (r.accion === 'escribir' || r.accion === 'elegir') { if (e.secreto) { nota.salio = 'No permitido: ese dato lo escribe la persona.'; continue; } if (!['campo', 'lista'].includes(e.tipo)) { nota.salio = 'Ahí no se puede escribir.'; continue; } nota.salio = await this.d.hacer({ accion: r.accion, ref: e.ref, texto: String(r.texto).slice(0, 3000) }); continue; }
        const v = riesgo(e); if (v === 'no') { nota.salio = 'No permitido: los agentes no pagan ni cierran cuentas.'; continue; }
        if (v === 'pregunta') {
          const antes = huella(pag, e), si = await this.preguntar('pulsar', `${nombre} quiere pulsar «${e.nombre || 'un botón sin nombre'}» en ${anfitrion(pag.url)}. ${nota.motivo}`, agente, parar.signal);
          if (!si) return { logrado: false, texto: `No se autorizó pulsar «${e.nombre}».${hecho()}` };
          // Lo autorizado es exactamente lo que se veía: si la página cambió mientras tanto, se vuelve a preguntar.
          const ahora = await this.d.leer(), f = ahora.elementos.find((x) => x.ref === e.ref); if (!f || huella(ahora, f) !== antes) { nota.salio = 'La página cambió. Hay que mirarla otra vez.'; continue; }
        }
        nota.salio = await this.d.hacer({ accion: 'pulsar', ref: e.ref });
      }
      return { logrado: false, texto: `Necesitaba demasiados pasos y se detuvo.${hecho()}` };
    } catch (e) {
      if (parar.signal.aborted && !senal?.aborted) return { logrado: false, texto: `Lo detuviste.${hecho()}` }; throw e;
    } finally { senal?.removeEventListener('abort', cortar); this.trabajo = null; this.d.limitar(null); this.avisar(); }
  }

  /* ---------- WhatsApp ---------- */
  /** La persona abre su chat y pulsa el botón. El agente mira esa pantalla una vez y deja una respuesta escrita: no toca WhatsApp. */
  async responderChat({ yo, empresa, servicios, nota, pensar }) {
    this.libre(); if (anfitrion(this.d.url()) !== 'web.whatsapp.com') throw new ErrorRegla('Abre primero el chat en WhatsApp.');
    const imagen = await this.d.foto(); if (!imagen) throw new ErrorRegla('No se pudo ver la pantalla. Deja WhatsApp a la vista e inténtalo otra vez.');
    const r = await pensar({ imagen, sistema: `Eres ${yo.nombre}, de ${empresa.nombre}. Tu función: ${yo.oficio}. En la imagen está el chat de WhatsApp que tiene abierto tu jefe. Mira solo la conversación abierta, incluidas sus fotos, y escribe la respuesta que tu jefe podría enviar al último mensaje: breve, amable y natural. No inventes precios, fechas, disponibilidad ni promesas: si faltan, di que lo confirmas. Si no hay un chat abierto o no hace falta responder, deja "respuesta" vacía y explica por qué en "entendido".`,
      datos: { empresa, servicios, indicacionDelJefe: corto(nota, 500) }, esquema: { type: 'object', additionalProperties: false, required: ['entendido', 'respuesta'], properties: { entendido: T('Qué pide la persona, en una o dos frases', 400), respuesta: T('Texto listo para copiar, o vacío', 1500) } }, vueltas: 3 });
    this.borrador = { agente: yo.nombre, entendido: r.entendido, respuesta: r.respuesta }; this.avisar(); return this.borrador;
  }
  cerrar() { this.trabajo?.parar.abort(); this.grabando = null; this.d.cerrar(); }
}
module.exports = { Navegador, riesgo, contar, WHATSAPP };
