'use strict';
// Lo que ofrece Bi-voo Learning según https://learning.bi-voo.com/ (consultada el 28 de diciembre de 2026).
// Quedan fuera a propósito cifras, casos y testimonios de esa web: son de ejemplo, según confirmó el dueño.
const PLATAFORMA = {
  nombre: 'Bi-voo Learning', web: 'https://learning.bi-voo.com/',
  idea: 'Plataforma modular ya hecha: cada colegio elige los módulos que necesita y se pueden desarrollar ajustes a su medida.',
  modulos: {
    Académico: 'estudiantes, docentes, notas, asistencia, observador del alumno y boletines',
    Facturación: 'facturación electrónica, recibos de caja y pagos por PSE',
    Cartera: 'mora, estados de cuenta por familia y proyección de recaudo',
    Inventario: 'activos, papelería, existencias y mantenimiento',
    Nómina: 'liquidación de sueldos y prestaciones, y certificados laborales',
  },
  planes: { Inicial: 'lo académico básico', Avanzado: 'lo inicial más facturación electrónica, cartera, inventario y nómina', Enterprise: 'lo avanzado más varias sedes e integraciones' },
  precio: 'sin confirmar', acceso: 'desde el navegador del celular o del computador, para familias, docentes y estudiantes', puestaEnMarcha: 'su web indica de 2 a 4 semanas, según el tamaño; se confirma con cada colegio', demostracion: 'se puede agendar una personalizada',
};
const REGLA = ' "plataformaEscolar" describe nuestro producto: usa solo las funciones que aparecen ahí. Lo que el colegio necesite y no esté en la lista se ofrece como ajuste a la medida por conversar, nunca como algo que ya existe. No digas cuántos colegios la usan, ni cites casos, testimonios, precios o plazos.';
const COLEGIO = /colegio|escolar|jard[ií]n infantil|preescolar|gimnasio (campestre|moderno|pedag)|liceo|educaci[oó]n/i;
const esColegio = (e) => !!e && (COLEGIO.test(`${e.nombre} ${e.sector}`) || /escolar/i.test(e.oferta?.servicio || ''));
module.exports = { PLATAFORMA, REGLA, esColegio };
