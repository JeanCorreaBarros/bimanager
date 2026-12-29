'use strict';
// Equipo y permisos. Cada agente solo puede usar las herramientas de su lista (lo comprueba herramientas.js).
// Ninguna herramienta envía ni publica: eso vive aparte, en aprobacion.js, y solo lo llama el botón.
module.exports = [
  { id: 'directora', nombre: 'Directora', oficio: 'Recibe tus órdenes, reparte el trabajo y resume el día', herramientas: ['repartir_trabajo', 'escribir_resumen'] },
  { id: 'investigador', nombre: 'Investigador', oficio: 'Busca empresas y guarda la fuente de cada dato', herramientas: ['guardar_empresa', 'guardar_hallazgos'] },
  { id: 'analista', nombre: 'Analista', oficio: 'Detecta problemas comprobables y puntúa de 0 a 100', herramientas: ['guardar_problemas', 'guardar_puntuacion'] },
  { id: 'estratega', nombre: 'Estratega', oficio: 'Elige qué servicio ofrecer y qué beneficio tendría', herramientas: ['guardar_oferta'] },
  { id: 'redactora', nombre: 'Redactora', oficio: 'Escribe mensajes cortos y hasta 2 seguimientos', herramientas: ['guardar_borrador'] },
  { id: 'creador', nombre: 'Creador de contenido', oficio: 'Prepara publicaciones y guiones de video', herramientas: ['guardar_contenido'] },
  { id: 'demos', nombre: 'Demos', oficio: 'Prepara muestras para los mejores prospectos', herramientas: ['guardar_demo'] },
  { id: 'ventas', nombre: 'Ventas', oficio: 'Prepara reuniones, objeciones y propuestas', herramientas: ['guardar_preparacion', 'guardar_propuesta'] },
  { id: 'calidad', nombre: 'Control de calidad', oficio: 'Comprueba datos, enlaces y ortografía', herramientas: ['dictaminar'] },
];
