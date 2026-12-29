'use strict';
// Modo demo: empresas inventadas y respuestas con guion. No llama a Claude ni a internet.
const { ErrorRegla, sinTildes } = require('./reglas');
const { encargar } = require('./herramientas');
const { FACTORES, resumen } = require('./comun');
const { vencer } = require('./flujo');
const { sumarDias } = require('./almacen');

const IA = 0, SOFT = 1, WEB = 2, APP = 3; // posición del servicio en Ajustes
// guion: en qué mensaje responde, qué dice y cómo termina. error: fallo que la Redactora comete la primera vez.
const E = (nombre, sector, slug, canal, puntos, servicio, problemas, beneficio, pasos, guion, error) => ({ nombre, sector, slug, canal, puntos, servicio, problemas, beneficio, pasos, guion, error });
const EMPRESAS = [
  E('Clínica Dental Sonrisa Coral', 'Clínica', 'sonrisacoral', 'correo', [36, 23, 14, 14], IA, [['Las citas solo se piden por teléfono', 'La página de contacto muestra un número y un horario, sin formulario ni agenda']], 'recibir citas a cualquier hora sin sumar llamadas a recepción', ['Paciente escribe', 'Agente ofrece horarios', 'Cita reservada', 'Recordatorio automático'], { en: 0, que: 'reunion', final: 'ganada' }),
  E('Inmobiliaria Puerto Azul', 'Inmobiliaria', 'puertoazul', 'whatsapp', [34, 22, 16, 13], SOFT, [['Los inmuebles publicados no tienen filtros', 'El listado muestra todo en una sola página, sin buscar por zona ni precio'], ['No hay forma de agendar visitas', 'Cada ficha solo dice "llámenos"']], 'que cada interesado encuentre su inmueble y agende la visita solo', ['Cliente filtra inmuebles', 'Elige una visita', 'Asesor recibe el aviso', 'Seguimiento automático'], { en: 1, que: 'reunion', final: 'perdida' }, 'sin_salida'),
  E('Restaurante La Totuma Dorada', 'Restaurante', 'totumadorada', 'instagram', [28, 20, 12, 12], WEB, [['El menú es una foto que no se lee bien en el celular', 'El enlace del perfil abre una imagen vertical con letra pequeña']], 'mostrar el menú claro en el celular y recibir reservas', ['Cliente abre el menú', 'Elige fecha', 'Reserva confirmada'], { en: 0, que: 'baja' }),
  E('Ferretería El Tornillo Feliz', 'Tienda', 'tornillofeliz', 'correo', [30, 21, 13, 12], SOFT, [['No se puede consultar si hay existencias', 'El catálogo dice "pregunte disponibilidad" en cada producto']], 'que el cliente vea si hay existencias antes de llamar', ['Venta en caja', 'Inventario actualizado', 'Catálogo al día'], { en: 9 }, 'cifra'),
  E('Papelería Hoja Nueva', 'Tienda', 'hojanueva', 'correo', [12, 14, 8, 8], WEB, [['El pie de página tiene un año antiguo', 'El pie dice 2021']], 'mantener la página al día', ['Revisión', 'Actualización'], {}),
  E('Centro Médico Brisa Norte', 'Clínica', 'brisanorte', 'correo', [37, 24, 16, 12], IA, [['Pide enviar documentos por correo para sacar cita', 'La página de citas lista 4 documentos y una dirección de correo'], ['No hay respuesta fuera de horario', 'La web indica atención de 8 a 12 y de 2 a 5']], 'ordenar las solicitudes de cita y responder también fuera de horario', ['Paciente pide cita', 'Agente reúne los datos', 'Recepción confirma', 'Recordatorio automático'], { en: 0, que: 'reunion', final: 'ganada' }),
  E('Gimnasio Fuerza Caribe', 'Gimnasio', 'fuerzacaribe', 'instagram', [27, 19, 13, 11], APP, [['Las clases se reservan por mensaje', 'La publicación fijada pide escribir para separar cupo']], 'que los afiliados reserven su clase sin esperar respuesta', ['Afiliado elige clase', 'Cupo reservado', 'Aviso si se cancela'], { en: 1, que: 'no' }),
  E('Hotel Patio de las Mercedes', 'Hotel', 'patiomercedes', 'linkedin', [31, 20, 17, 11], WEB, [['No se puede reservar desde la web', 'El botón "Reservar" abre un correo en blanco']], 'recibir reservas directas desde su propia página', ['Huésped elige fechas', 'Ve disponibilidad', 'Reserva registrada'], { en: 9 }),
  E('Taller Motor Sereno', 'Taller', 'motorsereno', 'whatsapp', [14, 15, 9, 9], IA, [['No publica su horario', 'La página de contacto no menciona días ni horas']], 'responder las preguntas frecuentes', ['Cliente pregunta', 'Agente responde'], {}),
  E('Colegio Semillas del Río', 'Colegio', 'semillasdelrio', 'correo', [33, 24, 15, 13], SOFT, [['La matrícula se hace con formularios impresos', 'La página de admisiones pide descargar, imprimir y entregar 3 formularios']], 'recibir matrículas en línea y saber en qué va cada una', ['Familia llena el formulario', 'Colegio revisa', 'Matrícula lista'], { en: 0, que: 'reunion', final: 'ganada' }),
];
const ficha = (nombre) => EMPRESAS.find((x) => x.nombre === nombre);
const web = (e) => `https://${e.slug}.example`;
const contacto = (e, i) => ({ correo: `hola@${e.slug}.example`, whatsapp: `+57 000 000 00${10 + i}`, instagram: `instagram.example/${e.slug}`, linkedin: `linkedin.example/${e.slug}` }[e.canal]);

function escribir(a, e, numero, { nota, corrige }) {
  const s = a.ajustes, yo = s.empresa.firma ? `Soy ${s.empresa.firma}, de ${s.empresa.nombre}` : `Le escribimos de ${s.empresa.nombre}`;
  const hola = s.tono === 'formal' ? `Buenos días, equipo de ${e.nombre}.` : `Hola, equipo de ${e.nombre}.`;
  const salida = 'Si prefiere que no le escribamos más, responda "baja" y no volveremos a contactarle.';
  const problema = e.problemas[0][0].charAt(0).toLowerCase() + e.problemas[0][0].slice(1), servicio = a.empresa(a.uno('SELECT id FROM empresa WHERE nombre=?', e.nombre).id).oferta.servicio.replace(/^./, (l) => l.toLowerCase());
  const variante = EMPRESAS.indexOf(e) % 2 ? 'Observación' : 'Pregunta';
  let medio;
  if (numero === 1) medio = `Retomo mi mensaje anterior. Preparé una idea corta para ${e.beneficio}. ¿Se la muestro esta semana en 15 minutos?`;
  else if (numero === 2) medio = `Este es mi último mensaje. Si más adelante quiere ${e.beneficio}, con gusto le mostramos cómo funcionaría.`;
  else if (variante === 'Pregunta') medio = `Vi en su página que ${problema}. ¿Le serviría ${e.beneficio}? Trabajamos en ${servicio} y puedo mostrarle un ejemplo en 15 minutos.`;
  else medio = `Al visitar su página noté que ${problema}. Con ${servicio} se podría ${e.beneficio}. ¿Le muestro un ejemplo en 15 minutos?`;
  if (nota && !corrige) medio = medio.replace(/^[^.]+\. /, ''); // versión más corta cuando la persona pide cambios
  if (!nota && numero === 0 && e.error === 'cifra') medio += ' Así aumentará sus ventas un 40%.';
  const partes = [hola, `${yo}. ${medio}`];
  if (nota || numero !== 0 || e.error !== 'sin_salida') partes.push(salida);
  return { asunto: e.canal === 'correo' ? (numero ? `Seguimiento: una idea para ${e.nombre}` : `Una idea para ${e.nombre}`) : null, cuerpo: partes.join('\n\n'), variante };
}

const CONTENIDO = [
  ['Publicación: 3 tareas que un agente de IA puede hacer por su recepción', 'Idea principal: mostrar tareas concretas, sin promesas.\n\n1. Responder preguntas que se repiten.\n2. Proponer horarios libres.\n3. Recordar la cita.\n\nCierre: ¿Cuál le quita más tiempo a su equipo?'],
  ['Guion de video: de "llámenos" a "reserve aquí"', 'Duración: 30 segundos.\n\nEscena 1: una persona llama y nadie contesta.\nEscena 2: abre la página y elige una hora.\nEscena 3: recibe la confirmación.\n\nTexto final: Automatice sus citas con Bi-voo.'],
  ['Publicación: cómo saber si su página pierde clientes', 'Haga esta prueba desde su celular:\n\n1. ¿Se lee sin ampliar?\n2. ¿Se puede reservar o comprar?\n3. ¿Alguien responde fuera de horario?\n\nCierre: cuéntenos en cuál falló.'],
];

/** Hace de "cerebro" de cada agente en la demo: recibe la tarea y dice qué herramienta usar. */
function pensar(a, t) {
  const d = JSON.parse(t.datos), emp = t.empresa_id && a.empresa(t.empresa_id), e = emp && ficha(emp.nombre);
  switch (t.tipo) {
    case 'repartir': return ['repartir_trabajo', {}];
    case 'resumir': return ['escribir_resumen', { texto: resumen(a) }];
    case 'buscar': {
      const i = a.uno('SELECT COUNT(*) n FROM empresa').n, x = EMPRESAS[i], w = web(x);
      return ['guardar_empresa', { nombre: x.nombre, sector: x.sector, web: w, canal: x.canal, contacto: contacto(x, i), datos: [
        { campo: 'Sector', valor: x.sector, fuente: w }, { campo: 'Ciudad', valor: 'Ciudad de ejemplo', fuente: `${w}/contacto` },
        { campo: 'Contacto', valor: contacto(x, i), fuente: `${w}/contacto` }, { campo: 'Persona encargada', valor: 'sin confirmar', fuente: '' }] }];
    }
    case 'analizar': return ['guardar_problemas', { empresa: emp.id, problemas: e.problemas.map(([texto, prueba]) => ({ texto, prueba, fuente: web(e) })) }];
    case 'puntuar': {
      const porque = [`${e.problemas.length} ${e.problemas.length > 1 ? 'problemas visibles' : 'problema visible'}: ${e.problemas[0][0].toLowerCase()}`, e.puntos[1] >= 19 ? 'Se resuelve con un servicio que ya ofreces' : 'Encaja solo en parte con tus servicios', e.puntos[2] >= 12 ? 'Publica con frecuencia y tiene actividad visible' : 'Poca actividad visible', 'Publica un contacto de empresa'];
      return ['guardar_puntuacion', { empresa: emp.id, razones: FACTORES.map(([factor, max], i) => ({ factor, max, puntos: e.puntos[i], porque: porque[i] })) }];
    }
    case 'ofertar': return ['guardar_oferta', { empresa: emp.id, servicio: (a.ajustes.servicios[e.servicio] || a.ajustes.servicios[0]).nombre, beneficio: e.beneficio, porque: e.problemas[0][0] }];
    case 'redactar': return ['guardar_borrador', { empresa: emp.id, numero: d.numero, pieza: d.pieza, ...escribir(a, e, d.numero, { nota: d.nota, corrige: /No explica|promesa/.test(d.nota || '') }) }];
    case 'contenido': {
      if (d.pieza) { const p = a.uno('SELECT * FROM pieza WHERE id=?', d.pieza); return ['guardar_contenido', { pieza: p.id, asunto: p.asunto, cuerpo: p.cuerpo.split('\n\n').slice(-2).join('\n\n') }]; }
      const [asunto, cuerpo] = CONTENIDO[a.uno("SELECT COUNT(*) n FROM pieza WHERE tipo='contenido'").n % CONTENIDO.length];
      return ['guardar_contenido', { asunto, cuerpo }];
    }
    case 'demo': return ['guardar_demo', { empresa: emp.id, pieza: d.pieza, asunto: `Muestra para ${e.nombre}`, cuerpo: (d.nota ? e.pasos.slice(0, 3) : e.pasos).join('\n→ ') }];
    case 'revisar': return ['dictaminar', { pieza: d.pieza }];
    case 'preparar': return ['guardar_preparacion', { empresa: emp.id, preparacion: { objetivo: `Confirmar si quieren ${e.beneficio}`, preguntas: ['¿Cómo lo hacen hoy?', '¿Quién se encarga y cuánto tiempo le toma?', '¿Qué han probado antes?'], objeciones: [['"Es caro"', 'Empezar por una sola tarea y decidir después de verla funcionar.'], ['"No tenemos tiempo"', 'Mostrar qué haría Bi-voo y qué se necesita de su equipo.']] } }];
    case 'proponer': { const s = a.ajustes.servicios.find((x) => x.nombre === emp.oferta.servicio); return ['guardar_propuesta', { empresa: emp.id, pieza: d.pieza, asunto: `Propuesta para ${e.nombre}`, cuerpo: `Necesidad\n${e.problemas.map((p) => p[0]).join('. ')}.\n\nQué haremos\n${emp.oferta.servicio}: ${e.pasos.join(', ').toLowerCase()}.\n\nBeneficio esperado\n${e.beneficio.charAt(0).toUpperCase() + e.beneficio.slice(1)}.\n\nPrecio\n${!s || s.precio === 'sin confirmar' ? 'Sin confirmar: define el precio en Ajustes o escríbelo aquí.' : `Desde ${s.precio}`}` }]; }
  }
  throw new Error('Tarea desconocida: ' + t.tipo);
}

/** Pasa al día siguiente: llegan respuestas simuladas y vencen los seguimientos. */
function avanzarDia(a) {
  a.tx(() => {
    if (a.uno("SELECT 1 x FROM tarea WHERE estado IN ('pendiente','en_curso')")) throw new ErrorRegla('El equipo aún está trabajando. Espera a que termine para pasar de día.');
    if (!a.uno('SELECT 1 x FROM empresa')) throw new ErrorRegla('Primero enciende la oficina.');
    a.guardar('dia', sumarDias(a.dia, 1));
    a.evento('dia', 'Empieza un nuevo día');
    for (const p of a.todos("SELECT * FROM pieza WHERE estado='enviada' AND respuesta IS NULL AND dia_salida<?", a.dia)) {
      const emp = a.empresa(p.empresa_id), g = ficha(emp.nombre).guion;
      if (p.tipo === 'propuesta') {
        if (emp.estado !== 'propuesta') continue;
        a.hacer('UPDATE pieza SET respuesta=? WHERE id=?', g.final, p.id);
        a.mover(emp.id, g.final, g.final === 'ganada' ? 'Aceptó la propuesta' : 'Eligió otra opción');
        a.evento('respuesta', g.final === 'ganada' ? `${emp.nombre} acepta la propuesta` : `${emp.nombre} no acepta la propuesta`, { empresa: emp.id });
        continue;
      }
      if (p.numero !== g.en || !['contactada', 'seguimiento'].includes(emp.estado)) continue;
      a.hacer('UPDATE pieza SET respuesta=? WHERE id=?', g.que, p.id);
      if (g.que === 'baja') { a.evento('respuesta', `${emp.nombre} responde "baja"`, { empresa: emp.id }); a.excluir(emp.id, 'Pidió que no se le escriba más'); continue; }
      a.cancelarTrabajo(emp.id);
      if (g.que === 'no') { a.evento('respuesta', `${emp.nombre} responde que no le interesa`, { empresa: emp.id }); a.mover(emp.id, 'perdida', 'No le interesa por ahora'); continue; }
      a.evento('respuesta', `${emp.nombre} acepta una reunión`, { empresa: emp.id });
      a.mover(emp.id, 'reunion'); a.cita('reunion', sumarDias(a.dia, 1), `Reunión con ${emp.nombre}`, emp.id, '10:00');
      encargar(a, 'preparar', `Preparar reunión con ${emp.nombre}`, { empresa: emp.id, de: 'directora' });
    }
    vencer(a);
    encargar(a, 'resumir', 'Resumir el día');
  });
}

/** Chat de la demo: entiende órdenes sencillas por palabras. */
function conversar(a, motor, texto) {
  texto = String(texto || '').trim().slice(0, 1000);
  if (!texto) throw new ErrorRegla('Escribe un mensaje.', 400);
  a.decir('tu', texto);
  const t = sinTildes(texto), hay = (r) => r.test(t);
  const emp = a.todos('SELECT id,nombre,estado,puntuacion FROM empresa').find((e) => t.includes(sinTildes(e.nombre)) || sinTildes(e.nombre).split(' ').some((p) => p.length > 5 && t.includes(p)));
  let r;
  if (hay(/\b(envia|enviar|publica|aprueba|aprobar)\b/)) r = 'Yo no puedo enviar ni aprobar. Eso solo lo haces tú con el botón Aprobar.';
  else if (hay(/\b(pausa|para|parar|apaga|deten|descans)/)) { motor.encender(false); r = 'Listo. El equipo para y guarda por dónde iba.'; }
  else if (emp) r = `${emp.nombre}: ${emp.estado.replaceAll('_', ' ')}${emp.puntuacion == null ? '' : `, ${emp.puntuacion} de 100`}. Abre su ficha en el Embudo para ver las fuentes.`;
  else if (hay(/\b(resum|como va|que tal|informe|avance)/)) r = resumen(a);
  else if (hay(/\b(contenido|publicacion|video|guion)/)) {
    if (a.uno("SELECT 1 x FROM tarea WHERE tipo='contenido' AND estado IN ('pendiente','en_curso')")) r = 'El Creador de contenido ya está con una pieza.';
    else { encargar(a, 'contenido', 'Preparar una publicación', { de: 'directora' }); r = `Se lo encargué al Creador de contenido.${a.leer('encendido') ? '' : ' Enciende la oficina para que empiece.'}`; }
  } else if (hay(/\b(busca|mas empresas)/) && a.uno('SELECT COUNT(*) n FROM empresa').n >= 10) r = 'El piloto ya tiene sus 10 empresas. No buscamos más hasta que lo apruebes en la fase 2.';
  else if (hay(/\b(empieza|empezar|enciende|sigue|continua|arranca|busca|trabaj)/)) { motor.encender(true); r = 'En marcha.'; }
  else r = 'En la demo entiendo órdenes sencillas: "empieza", "pausa", "resumen", "prepara contenido" o el nombre de una empresa. En la fase 2 podrás hablarme con libertad.';
  a.decir('directora', r);
}
module.exports = { pensar, avanzarDia, conversar, EMPRESAS };
