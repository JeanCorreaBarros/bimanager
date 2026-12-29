'use strict';
// Servidor de prueba con datos temporales en memoria. Nunca toca los datos reales.
const { Almacen } = require('../servidor/almacen');
const { crearServidor } = require('../servidor/servidor');
crearServidor({ almacenes: { demo: new Almacen(null) } }).escuchar(4173).then((u) => console.log('Prueba en ' + u));
