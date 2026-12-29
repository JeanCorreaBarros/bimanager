'use strict';
// Modo real en una carpeta de prueba (BIVOO_DATOS o temporal). No toca los datos de la app y su correo es simulado: nunca envía.
const os = require('node:os'), path = require('node:path');
// La grabación de la voz también va aparte: no toca la de la app.
process.env.BIVOO_VOZ ??= path.join(os.tmpdir(), 'bivoo-piloto-voz');
const redCorreo = { smtp: () => ({ close() {}, async verify() {}, async sendMail(m) { console.log('Correo simulado para', m.to.address); return { accepted: [m.to.address] }; } }), imap: () => { throw new Error('buzón simulado'); } };
require('../servidor/preparar')(process.env.BIVOO_DATOS || path.join(os.tmpdir(), 'bivoo-piloto'), { redCorreo }).escuchar(4174).then((u) => console.log('Piloto en ' + u));
