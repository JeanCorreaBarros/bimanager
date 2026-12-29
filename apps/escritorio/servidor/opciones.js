'use strict';
// Qué opciones puede usar esta empresa. Lo decide el panel: plan, maestro y la propia empresa. Sin panel, todas.
const { ErrorRegla } = require('./reglas');
const NOMBRE = { clientes: 'Buscar clientes', contenido: 'Crear contenido' };
const puede = (a, k) => { const o = a.leer('panel:plan')?.opciones?.[k]; return !o || o === 'si'; };
const exigir = (a, k) => { if (!puede(a, k)) throw new ErrorRegla(`${NOMBRE[k] || k} está apagado en tu empresa o no está en tu plan.`, 403); };
/** De qué opción depende una tarea. Las que quedan apagadas esperan en la cola y siguen si se enciende otra vez. */
const opcionDe = (t) => (t.tipo === 'encargo' ? null : t.tipo === 'contenido' || (t.tipo === 'revisar' && !t.empresa_id) ? 'contenido' : 'clientes');
module.exports = { puede, exigir, opcionDe };
