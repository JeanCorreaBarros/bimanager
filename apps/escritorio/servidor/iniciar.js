'use strict';
// Arranque sin ventana, para desarrollo. La app normal usa ventana/principal.js.
const os = require('node:os');
const path = require('node:path');
const datos = process.env.BIVOO_DATOS || path.join(os.homedir(), 'Bi-vooManager-datos'), preparar = require('./preparar'), panel = process.env.BIVOO_PANEL || require('../package.json').panel;
const s = panel ? new (require('./puerta').Puerta)({ datos, panel, abrir: (extra) => preparar(datos, extra), alCambiar: (u) => console.log('Ahora en ' + u), abrirEnlace: (u) => console.log('Abre ' + u) }) : preparar(datos);
s.escuchar(Number(process.env.PORT) || 0).then((u) => console.log('Bi-vooManager en ' + u));
for (const k of ['SIGINT', 'SIGTERM']) process.on(k, () => s.cerrar().then(() => process.exit(0)));
