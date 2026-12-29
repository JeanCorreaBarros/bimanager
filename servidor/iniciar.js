'use strict';
// Arranque sin ventana, para desarrollo. La app normal usa escritorio/principal.js.
const os = require('node:os');
const path = require('node:path');
const s = require('./preparar')(process.env.BIVOO_DATOS || path.join(os.homedir(), 'Bi-vooManager-datos'));
s.escuchar(Number(process.env.PORT) || 0).then((u) => console.log('Bi-vooManager en ' + u));
for (const k of ['SIGINT', 'SIGTERM']) process.on(k, () => s.cerrar().then(() => process.exit(0)));
