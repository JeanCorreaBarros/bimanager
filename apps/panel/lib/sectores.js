// A qué se dedica la empresa y qué busca. Con eso se recomiendan opciones y agentes. Sin datos de servidor: lo usan las pantallas y el panel.
/** clave: [objetivo, qué enciende]. Lo que ningún objetivo pide queda apagado al empezar y la empresa lo enciende cuando quiera. */
export const OBJETIVOS = {
  clientes: ['Conseguir clientes nuevos', ['clientes']], redes: ['Publicar en redes sociales', ['contenido']], atender: ['Responder clientes por WhatsApp o en la web', ['whatsapp', 'chat']],
  repetir: ['Automatizar tareas repetidas en páginas y programas', ['navegador', 'ensenar', 'carpetas']], documentos: ['Ordenar documentos e informes', ['carpetas']],
};
/** clave: [nombre, objetivos que suelen servirle, agentes recomendados] */
export const SECTORES = {
  comercio: ['Comercio y tiendas', ['atender', 'redes', 'repetir'], ['pedidos', 'inventario', 'resenas']], restaurante: ['Restaurantes y comida', ['atender', 'redes'], ['reservas', 'resenas', 'inventario']], salud: ['Salud y bienestar', ['atender', 'documentos'], ['citas', 'resenas', 'informes']],
  educacion: ['Educación', ['atender', 'documentos', 'clientes'], ['citas', 'cobros', 'informes']], servicios: ['Servicios profesionales', ['clientes', 'atender', 'documentos'], ['cotizaciones', 'citas', 'informes']], inmobiliaria: ['Inmobiliaria y construcción', ['clientes', 'redes', 'atender'], ['cotizaciones', 'citas', 'informes']],
  industria: ['Industria y fábricas', ['clientes', 'repetir', 'documentos'], ['cotizaciones', 'inventario', 'informes']], transporte: ['Transporte y logística', ['clientes', 'atender', 'repetir'], ['pedidos', 'cotizaciones', 'informes']], tecnologia: ['Tecnología', ['clientes', 'redes', 'repetir'], ['soporte', 'cotizaciones', 'informes']],
  belleza: ['Belleza y cuidado personal', ['atender', 'redes'], ['citas', 'resenas', 'inventario']], finanzas: ['Contabilidad y finanzas', ['documentos', 'repetir', 'atender'], ['cobros', 'informes', 'citas']], otro: ['Otro', ['clientes', 'atender', 'repetir'], ['cotizaciones', 'informes', 'soporte']],
};
const A = (nombre, oficio, instrucciones, x = {}) => ({ nombre, oficio, instrucciones, ...x });
/** Agentes listos para agregar. Solo preparan: enviar, cobrar o publicar sigue siendo de una persona. */
export const MODELOS = {
  pedidos: A('Asistente de pedidos', 'Responde en qué va un pedido y prepara el aviso al cliente', 'Pide el número de pedido antes de responder. Si la consulta no lo encuentra, dilo y pasa el caso a una persona. No prometas fechas que no estén en la consulta.', { whatsapp: true }),
  inventario: A('Asistente de inventario', 'Revisa las tablas de inventario y avisa qué falta reponer', 'Lee solo las tablas .csv que se nombran en el trabajo. Entrega una lista con producto, cantidad y lo que falta. Si un número no se entiende, márcalo «sin confirmar».', { carpeta: true }),
  resenas: A('Asistente de reseñas', 'Prepara respuestas a reseñas y comentarios', 'Agradece, responde lo que se pregunta y ofrece ayuda. Nunca discutas, no ofrezcas compensaciones y no inventes lo que pasó.'),
  reservas: A('Asistente de reservas', 'Reúne los datos de una reserva y prepara la respuesta', 'Pide nombre, fecha, hora y número de personas. No confirmes la mesa: di que se confirma en un momento.', { whatsapp: true }),
  citas: A('Asistente de citas', 'Reúne los datos de una cita y prepara la respuesta', 'Pide nombre, servicio y día que prefiere. No pidas datos de salud ni confirmes la hora: la confirma una persona.', { whatsapp: true }),
  cobros: A('Asistente de cobros', 'Prepara recordatorios de pago amables', 'Usa solo los valores y fechas que te den. Escribe con respeto, sin amenazas ni presión, e incluye cómo resolver dudas. No pidas datos de tarjetas ni cuentas.', { carpeta: true }),
  cotizaciones: A('Asistente de cotizaciones', 'Arma el borrador de una cotización con los datos del cliente', 'Resume lo que pide, separa cada servicio y deja en blanco los precios que no te den, con la nota «por confirmar».', { carpeta: true }),
  informes: A('Asistente de informes', 'Resume documentos y tablas en un informe corto', 'Empieza por lo más importante. Cita de qué documento sale cada dato. No completes cifras que falten.', { carpeta: true }),
  soporte: A('Asistente de soporte', 'Prepara la respuesta a dudas de uso de los clientes', 'Pide el detalle del problema, da pasos cortos y numerados, y pasa a una persona si hay cobros, seguridad o un cliente molesto.', { whatsapp: true }),
};
/** Opciones que conviene tener encendidas para esos objetivos. */
export const recomendadas = (objetivos) => new Set(objetivos.flatMap((o) => OBJETIVOS[o]?.[1] || []));
