'use strict';
// Un trabajo encargado a un agente: usa lo que le enseñaron y solo los permisos que tiene en el panel.
const { asistido } = require('./enlaces'), carpetas = require('./carpetas');
const T = (d, max) => ({ type: 'string', description: d, maxLength: max }), O = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false }), L = (items, maxItems) => ({ type: 'array', items, maxItems });
async function hacer({ yo, trabajo, datos, pedir, consultar, nav, base, senal }) {
  const guiados = nav ? yo.enlaces.filter((e) => !asistido(e.url)) : [], redes = yo.enlaces.filter((e) => asistido(e.url)), conCarpeta = !!(yo.carpeta && base), hay = conCarpeta ? carpetas.mirar(base, trabajo) : null;
  const sistema = `Eres ${yo.nombre}, parte del equipo de una empresa. Tu función: ${yo.oficio}. Haz el trabajo que te piden y entrégalo listo para leer, con párrafos cortos y sin formato Markdown. Usa solo los datos dados${yo.web ? ' y lo que encuentres en páginas públicas, con la dirección de cada fuente' : ''}. No puedes enviar mensajes, publicar, comprar ni cambiar nada por tu cuenta. No recojas datos personales privados. Si falta información, dilo.${redes.length ? ' Para los sitios de "redes" solo preparas el texto o los pasos: la persona los usa y publica.' : ''}${conCarpeta ? ' Tienes una carpeta en el computador: usa "carpetas" y "archivos" solo si el trabajo pide crear carpetas o documentos; no puedes borrar ni reemplazar.' : ''}`;
  const comun = { trabajo, ...datos, ...(yo.funciones.length ? { funcionesAprendidas: yo.funciones.map((f) => ({ id: f.id, nombre: f.nombre, para: f.para })) } : {}), ...(redes.length ? { redes: redes.map((e) => ({ sitio: asistido(e.url), url: e.url, que: e.que })) } : {}), ...(hay ? { tuCarpeta: hay.lista, documentosLeidos: hay.leidos } : {}) };
  const informe = { titulo: T('Título corto del resultado', 120), texto: T('Resultado completo', 5000), ...(conCarpeta ? { carpetas: L(T('Carpeta nueva, por ejemplo Clientes/Medellín', 200), 20), archivos: L(O({ nombre: T('Nombre con .txt, .md o .csv, y su carpeta si va dentro de una', 200), texto: T('Contenido', 15000) }), 10) } : {}) };
  const con = { herramientas: yo.web ? ['WebSearch'] : [], vueltas: yo.web ? 8 : 4 };
  let r = await pedir({ sistema: sistema + (guiados.length ? ' Si para cumplir hay que entrar a uno de tus "enlaces", pon "navegar.usar" en true, di allí el objetivo con todos los datos necesarios y, si una función aprendida sirve, su id; el informe lo escribirás después.' : ''), datos: { ...comun, ...(guiados.length ? { enlaces: guiados } : {}) }, ...con, esquema: O({ ...informe, ...(guiados.length ? { navegar: O({ usar: { type: 'boolean' }, enlace: { type: 'string', enum: guiados.map((e) => e.url) }, funcion: { type: 'string', enum: ['', ...yo.funciones.map((f) => f.id)] }, objetivo: T('Qué hay que lograr en la página, con los datos', 1000) }) } : {}) }) });
  if (r.navegar?.usar) {
    const { enlace, funcion, objetivo } = r.navegar, e = guiados.find((x) => x.url === enlace); if (!e) throw new Error('Ese enlace no está permitido.');
    const v = await nav.trabajar({ agente: yo.id, nombre: yo.nombre, enlace: e.url, objetivo: `${objetivo || trabajo}${e.que ? `\nEn este sitio solo puedes: ${e.que}` : ''}`, funcion: yo.funciones.find((f) => f.id === funcion), pensar: consultar, senal });
    r = await pedir({ sistema: `${sistema} Ya usaste el navegador: cuenta con honestidad lo que se logró y lo que no, según "resultadoDelNavegador".`, datos: { ...comun, resultadoDelNavegador: v }, ...con, esquema: O(informe) });
  }
  let texto = r.texto; if (conCarpeta && (r.carpetas?.length || r.archivos?.length)) { const l = carpetas.guardar(base, r); if (l.length) texto = `${texto.slice(0, 5000)}\n\nCreado en la carpeta de los agentes:\n${l.join('\n')}`; }
  return { titulo: r.titulo, texto };
}
module.exports = { hacer };
