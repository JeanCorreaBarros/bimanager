'use strict';
// Datos publicados por la propia empresa en https://bi-voo.com/ (consultados en diciembre de 2026).
// Clientes ideales y asesoría en IT: indicados por el dueño. Lo que no se sabe queda "sin confirmar".
module.exports = {
  empresa: {
    nombre: 'Bi-voo',
    firma: '',
    web: 'https://bi-voo.com/',
    whatsapp: '+57 300 771 5934',
    correo: 'hola@bi-voo.com',
    ciudad: 'Barranquilla',
    pais: 'Colombia',
    clientesIdeales: 'Pymes y empresas industriales de cualquier sector, y colegios privados',
    casos: 'Clientes que muestra bi-voo.com: Tu Embalaje, Recitol, PlasticosLC, MOM Colombia, Funprocafut, Oh Wow! Colombia',
    meta: 'sin confirmar',
  },
  servicios: [
    { nombre: 'Automatización con agentes de IA', precio: 'sin confirmar' },
    { nombre: 'Desarrollo de software a la medida', precio: 'sin confirmar' },
    { nombre: 'Páginas web y tiendas en línea', precio: 'sin confirmar' },
    { nombre: 'Aplicaciones', precio: 'sin confirmar' },
    { nombre: 'Asesoría en IT', precio: 'sin confirmar' },
    { nombre: 'Plataforma escolar', precio: 'sin confirmar' }, // pedida por el dueño para el mercado de colegios
  ],
  tono: 'cercano',
  limites: { contactosPorDia: 10, diasEntreSeguimientos: 3, puntuacionMinima: 50 },
  // Punto de partida prudente, no una promesa: se cambia en Plan del día.
  metas: { empresasPorDia: 5, mensajesPorDia: 5, contenidosPorDia: 3, extrasPorDia: 2, reunionesPorSemana: 2, clientesPorMes: 1, inicio: 8, finDeSemana: true },
};
