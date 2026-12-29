'use strict';
const FACTORES = [['Necesidad comprobable', 40], ['Encaje con tus servicios', 25], ['Tamaño y actividad', 20], ['Facilidad de contacto', 15]];
function resumen(a) {
  const n = (sql) => a.uno(sql).n, cta = (s) => n(`SELECT COUNT(*) n FROM empresa WHERE estado='${s}'`), v = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
  return [`Resumen: ${v(n('SELECT COUNT(*) n FROM empresa'), 'empresa', 'empresas')} en el embudo.`, `${v(n("SELECT COUNT(*) n FROM pieza WHERE estado='por_aprobar'"), 'texto espera', 'textos esperan')} tu aprobación.`,
    `${v(n("SELECT COUNT(DISTINCT empresa_id) n FROM pieza WHERE tipo='mensaje' AND estado='enviada'"), 'empresa contactada', 'empresas contactadas')}, ${cta('reunion')} en reunión, ${cta('propuesta')} con propuesta, ${v(cta('ganada'), 'ganada', 'ganadas')}.`].join('\n');
}
/** Colegios solo si el servicio sigue en Ajustes. */
const ofreceEscolar = (a) => a.ajustes.servicios.some((s) => /escolar/i.test(s.nombre));
/** Qué se busca: variado, siguiendo donde quedó. 3 de cada 10 son colegios mientras se ofrezca la plataforma escolar. */
function reparto(a, cuantas, hay = a.uno('SELECT COUNT(*) n FROM empresa').n) {
  const partes = { industria: 0, comercio: 0, servicios: 0, operacion: 0, colegios: 0 }, orden = ofreceEscolar(a) ? ['industria', 'colegios', 'comercio', 'servicios', 'colegios', 'operacion', 'industria', 'colegios', 'comercio', 'servicios'] : ['industria', 'comercio', 'servicios', 'operacion', 'industria', 'comercio', 'servicios', 'operacion', 'industria', 'comercio'];
  for (let i = 0; i < cuantas; i++) partes[orden[(i + hay) % 10]]++;
  return Object.entries(partes).filter(([, n]) => n);
}
module.exports = { reparto, ofreceEscolar, FACTORES, resumen };
