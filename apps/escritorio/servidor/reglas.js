'use strict';
// Reglas puras: no dependen de lo que diga ningún agente.
const MAX_SEGUIMIENTOS = 2;
const TOPE_DIARIO = 30;
const TAMANO_PILOTO = 10;
const LARGO = { correo: 900, whatsapp: 650, linkedin: 650, instagram: 650 };

const { PLATAFORMA } = require('./escolar');
const METAS = require('./ajustes-iniciales').metas; // para ajustes guardados antes de que hubiera metas

class ErrorRegla extends Error {
  constructor(mensaje, codigo = 409) { super(mensaje); this.codigo = codigo; }
}

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Forma única de un contacto, para que "+57 300 1" y "573001" sean el mismo. */
function claveContacto(valor) {
  const v = sinTildes(valor).trim();
  if (!v || v === 'sin confirmar') return '';
  if (/^[^\s@]+@[^\s@]+$/.test(v)) return v;
  const digitos = v.replace(/\D/g, '');
  if (digitos.length >= 7 && /^[+\d\s().-]+$/.test(v)) return digitos.slice(-10);
  return v.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
}

const tieneSalida = (t) => /\b(no|dejar de|dejemos de|dejes de) ((quiere|quieres|desea|deseas|prefiere|prefieres) )?(que )?(le |te |les )?(escrib|contactemos)|\brespond\w* ["“«]?baja|no recibir mas/.test(sinTildes(t));

/** Lista de fallos {texto, duro}. Los duros bloquean siempre; los demás solo los puede confirmar una persona. */
function revisarMensaje({ canal, asunto, cuerpo }, { empresa, ajustes }) {
  const fallos = [];
  const texto = sinTildes(cuerpo);
  if (!texto.trim()) return [{ texto: 'El mensaje está vacío.', duro: true }];
  const falla = (t, duro = false) => fallos.push({ texto: t, duro });
  if (!texto.includes(sinTildes(ajustes.empresa.nombre))) falla(`No dice quién escribe (falta "${ajustes.empresa.nombre}").`, true);
  if (!tieneSalida(cuerpo)) falla('No explica cómo pedir que no se le escriba más.', true);
  if (canal === 'correo' && !String(asunto || '').trim()) falla('El correo no tiene asunto.', true);
  if (cuerpo.length > (LARGO[canal] || 900)) falla(`Es muy largo: ${cuerpo.length} caracteres de ${LARGO[canal] || 900}.`);
  if (/garantiz|100 ?%|\b\d+ ?%|triplic|duplic(a|ar) (sus|tus) ventas|cientos de clientes/.test(texto)) falla('Incluye una cifra o promesa que no está comprobada.');
  if (/sin confirmar|\[[^\]]+\]|\{\{|undefined/.test(texto)) falla('Tiene un dato sin completar.');
  if (/ {2,}|\bqeu\b|\bhaver\b|\bnesecit/.test(texto)) falla('Tiene errores de escritura.');
  const permitidos = [ajustes.empresa.web, PLATAFORMA.web, empresa.web].map(claveContacto).filter(Boolean);
  for (const enlace of cuerpo.match(/https?:\/\/[^\s)]+/g) || []) {
    const limpio = claveContacto(enlace.replace(/[.,;]+$/, ''));
    if (!permitidos.some((p) => limpio === p || limpio.startsWith(p + '/'))) falla(`Enlace no reconocido: ${enlace}`);
  }
  return fallos;
}

const enteroEntre = (v, min, max, nombre) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErrorRegla(`${nombre} debe ser un número entre ${min} y ${max}.`, 400);
  return n;
};
const texto = (v, max = 500) => String(v ?? '').trim().slice(0, max);

function validarAjustes(a) {
  const metas = { ...METAS, ...a?.metas };
  const e = a?.empresa || {};
  const nombre = texto(e.nombre, 80);
  if (!nombre) throw new ErrorRegla('Escribe el nombre de tu empresa.', 400);
  const empresa = { nombre, firma: texto(e.firma, 80) };
  for (const k of ['web', 'whatsapp', 'correo', 'ciudad', 'pais', 'clientesIdeales', 'casos', 'meta']) empresa[k] = texto(e[k]) || 'sin confirmar';
  const servicios = (Array.isArray(a.servicios) ? a.servicios : []).slice(0, 20)
    .map((s) => ({ nombre: texto(s?.nombre, 100), precio: texto(s?.precio, 80) || 'sin confirmar' })).filter((s) => s.nombre);
  if (!servicios.length) throw new ErrorRegla('Deja al menos un servicio.', 400);
  return {
    empresa, servicios,
    tono: ['cercano', 'formal'].includes(a.tono) ? a.tono : 'cercano',
    limites: {
      contactosPorDia: enteroEntre(a.limites?.contactosPorDia, 1, TOPE_DIARIO, 'El límite diario'),
      diasEntreSeguimientos: enteroEntre(a.limites?.diasEntreSeguimientos, 2, 30, 'Los días entre seguimientos'),
      puntuacionMinima: enteroEntre(a.limites?.puntuacionMinima, 0, 100, 'La puntuación mínima'),
    },
    metas: {
      empresasPorDia: enteroEntre(metas.empresasPorDia, 0, 15, 'Los clientes nuevos por día'),
      mensajesPorDia: Math.min(enteroEntre(metas.mensajesPorDia, 0, TOPE_DIARIO, 'Los mensajes por día'), Number(a.limites?.contactosPorDia)) /* nunca más que el límite de Ajustes */,
      contenidosPorDia: enteroEntre(metas.contenidosPorDia, 0, 6, 'Los reels por día'),
      extrasPorDia: enteroEntre(metas.extrasPorDia, 0, 4, 'Las imágenes, historias y galerías por día'),
      reunionesPorSemana: enteroEntre(metas.reunionesPorSemana, 0, 50, 'Las reuniones por semana'),
      clientesPorMes: enteroEntre(metas.clientesPorMes, 0, 50, 'Los clientes ganados por mes'),
      inicio: enteroEntre(metas.inicio, 5, 13, 'La hora de inicio'),
      finDeSemana: metas.finDeSemana === true,
    },
  };
}

module.exports = { ErrorRegla, revisarMensaje, claveContacto, validarAjustes, sinTildes, MAX_SEGUIMIENTOS, TAMANO_PILOTO, TOPE_DIARIO };
