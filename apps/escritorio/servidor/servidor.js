'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { equipoDe } = require('./agentes'), { encargarPropio } = require('./herramientas');
const { ErrorRegla } = require('./reglas'), { exigir } = require('./opciones');
const { Almacen, sumarDias } = require('./almacen');
const { Motor } = require('./motor');
const { MotorReal } = require('./motor-real');
const { Claude } = require('./claude');
const { Cerebro } = require('./cerebro');
const { Correo } = require('./correo');
const demo = require('./demo');
const { estadoPlan } = require('./plan');
const { fechasEntre } = require('./contenido');
const ap = require('./aprobacion');
const videos = require('./videos');
const { Navegador, WHATSAPP } = require('./navegar'), { anfitrion, asistido, permitido, publica, soloPersona } = require('./enlaces'), { lugar, revisarBase } = require('./carpetas'), { conFlujo } = require('./flujo-chat'), { Procesos, esPc, sitiosDe } = require('./procesos'), { quien } = require('./cerebro');
const { anotarConsumo, resumenConsumo } = require('./consumo');
const { CARPETA: CARPETA_VOZ, narrar, miVoz, revisarEquipo, MAX_GRABACION } = require('./voz'), { InstalarVoz } = require('./instalar-voz');
// Qué voz aguanta este computador. Se mira una vez, al abrir.
let equipoVoz = null, instalarVoz = null; const vozElegida = (a) => { const l = equipoVoz?.voces || []; return (l.find((v) => v.nombre === a.leer('voz:windows')) || l[0])?.nombre || ''; };

const PUBLICO = path.join(__dirname, '..', 'publico');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const SEGURIDAD = { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };

function estado(a, motor, claude, correo, contenido, sesion, nav, base, proc) {
  const tareas = a.todos("SELECT id,tipo,agente,empresa_id,titulo,estado,avance,duracion FROM tarea WHERE estado IN ('pendiente','en_curso') ORDER BY id");
  for (const t of tareas) t.avance = motor.avances.get(t.id) ?? t.avance;
  const piezas = a.todos("SELECT p.*, e.nombre empresa, e.contacto FROM pieza p LEFT JOIN empresa e ON e.id=p.empresa_id WHERE p.estado='por_aprobar' ORDER BY p.tipo<>'mensaje', p.id");
  for (const p of piezas) p.fallos = ap.fallosDe(a, p);
  const n = (sql) => a.uno(sql).n;
  return {
    procesos: proc ? proc.estado() : null,
    navegador: nav ? { ...nav.estado(), carpeta: base?.() || null, agentes: equipoDe(a).map((x) => ({ id: x.id, nombre: x.nombre, encargos: !!x.encargos, whatsapp: x.whatsapp, pasos: x.flujo.length, carpeta: x.carpeta, pc: x.pc, enlaces: x.enlaces.map((e) => ({ ...e, asistido: asistido(e.url) })), funciones: x.funciones.map((f) => ({ id: f.id, nombre: f.nombre, para: f.para, pc: esPc(f), pasos: f.pasos.length, sitios: sitiosDe(f), faltan: sitiosDe(f).filter((s) => { const u = `https://${s}`; return publica(u) && !asistido(u) && !soloPersona(u) && !x.enlaces.some((e) => permitido(u, e.url)); }) })) })) } : null,
    sesion: sesion?.ver() || null, logo: a.leer('logo') ? `/logo-empresa.png?v=${a.leer('diseno')}` : !sesion || sesion.propia?.() ? '/logo.png' : null, fechas: fechasEntre(sumarDias(a.dia, -31), sumarDias(a.dia, 400)).map(({ dia, nombre, festivo }) => ({ dia, nombre, festivo })), modo: a.nombre, tope: a.tope, plan: estadoPlan(a), claude: { conexion: motor.conexion || null, plan: claude?.plan || null, modo: !claude || claude.conCuenta ? 'cuenta' : a.leer('panel:ia') === 'panel' ? 'panel' : 'app', hay: !!claude?.clave }, metasPanel: !!a.leer('panel:metas'), miVoz: miVoz.existe(), voz: equipoVoz && { ...equipoVoz, elegida: vozElegida(a), instalando: instalarVoz?.estado() || null }, espera: a.leer('espera') || null, enfoque: a.leer('enfoque') || null, hablando: !!motor.hablando, uso: claude?.uso?.ventanas || null, correo: correo ? { ...correo.estado, firma: correo.firma(a) } : null,
    listas: a.todos("SELECT p.*, e.nombre empresa, e.contacto, e.canal FROM pieza p JOIN empresa e ON e.id=p.empresa_id WHERE p.estado IN ('aprobada','enviando') AND p.tipo IN ('mensaje','propuesta') ORDER BY p.id"), encendido: !!a.leer('encendido'), videos: contenido ? videos.lista(a, contenido) : [], carpetaContenido: contenido, dia: a.dia, carpeta: a.carpeta, ajustes: a.ajustes, enviadosHoy: ap.enviadosHoy(a), equipo: equipoDe(a), agentes: a.leer('agentes') || [], oficina: a.leer('oficina') || null, tareas, piezas,
    consumo: resumenConsumo(a),
    hechas: Object.fromEntries(a.todos("SELECT agente, COUNT(*) n FROM tarea WHERE estado='hecha' GROUP BY agente").map((x) => [x.agente, x.n])),
    empresas: a.todos('SELECT id,nombre,sector,web,estado,puntuacion,canal,motivo FROM empresa ORDER BY id'),
    eventos: a.todos('SELECT * FROM (SELECT * FROM evento ORDER BY id DESC LIMIT 80) ORDER BY id'), chat: a.todos('SELECT * FROM (SELECT * FROM chat ORDER BY id DESC LIMIT 80) ORDER BY id'),
    citas: a.todos("SELECT * FROM cita WHERE estado<>'cancelada' ORDER BY dia, hora"), exclusion: a.todos('SELECT nombre, MIN(motivo) motivo, MIN(fecha) fecha FROM exclusion GROUP BY nombre'),
    resultados: {
      contactadas: n("SELECT COUNT(DISTINCT empresa_id) n FROM pieza WHERE tipo='mensaje' AND estado='enviada'"), mensajes: n("SELECT COUNT(*) n FROM pieza WHERE tipo='mensaje' AND estado='enviada'"),
      respuestas: n("SELECT COUNT(DISTINCT empresa_id) n FROM pieza WHERE tipo='mensaje' AND respuesta IS NOT NULL"), reuniones: n("SELECT COUNT(DISTINCT empresa_id) n FROM pieza WHERE tipo='mensaje' AND respuesta='reunion'"),
      propuestas: n("SELECT COUNT(*) n FROM pieza WHERE tipo='propuesta' AND estado='enviada'"), ventas: n("SELECT COUNT(*) n FROM empresa WHERE estado='ganada'"),
      variantes: a.todos("SELECT variante, COUNT(DISTINCT empresa_id) enviados, COUNT(DISTINCT CASE WHEN respuesta IS NOT NULL THEN empresa_id END) respuestas, COUNT(DISTINCT CASE WHEN respuesta='reunion' THEN empresa_id END) reuniones FROM pieza WHERE tipo='mensaje' AND estado='enviada' GROUP BY variante ORDER BY reuniones*1.0/COUNT(DISTINCT empresa_id) DESC"),
    },
  };
}

/** almacenes: { real } en la app; { demo } solo en las pruebas. */
function crearServidor({ almacenes, cerebro, modo = 'demo', boveda, contenido = almacenes.real?.carpeta ? path.join(almacenes.real.carpeta, 'Contenido') : null, abrirCarpeta = null, navegador = null, carpetaAgentes = null, elegirCarpeta = null, pc = null, redCorreo, sesion = null, conCuenta = true, bovedaIa = null, redIa, token = crypto.randomBytes(24).toString('hex') }) {
  const oyentes = new Set(); let aviso = null, puerto = 0, relojCorreo = null, cerrado = false;
  const avisar = () => { if (cerrado) return; aviso ??= setTimeout(() => { aviso = null; const m = `data: ${JSON.stringify(estado(a, motor, claude, correo, contenido, sesion, nav, base, proc))}\n\n`; for (const r of oyentes) r.write(m); }, 60); };
  const claude = almacenes.real?.carpeta ? new Claude(almacenes.real.carpeta, { conCuenta, ...(redIa ? { red: redIa } : {}) }) : null;
  if (claude) claude.alGastar = (de, u) => { if (!cerrado) anotarConsumo(almacenes.real, de, u); };
  const correo = almacenes.real?.carpeta ? new Correo(almacenes.real.carpeta, { boveda, red: redCorreo }) : null;
  // Un envío cortado a mitad no se repite: queda en duda para que decida la persona.
  almacenes.real?.hacer("UPDATE pieza SET notas='dudoso' WHERE estado='enviando'");
  const leerCorreo = async () => { if (!correo) return; await correo.leer(almacenes.real, ap.recibirCorreo); avisar(); };
  const conCorreo = () => { soloReal(); if (!correo) throw new ErrorRegla('El correo no está disponible.'); return correo; };
  const motores = {}; if (almacenes.demo) motores.demo = new Motor(almacenes.demo, { alCambiar: avisar });
  if (almacenes.real) motores.real = new MotorReal(almacenes.real, { alCambiar: avisar, cerebro: cerebro || new Cerebro(claude) });
  if (!motores[modo]) modo = Object.keys(motores)[0];
  const a = almacenes[modo], motor = motores[modo];
  /** Cambia la clave y vuelve a conectar, sin esperar al siguiente intento. */
  const usarClave = (k) => { if (!claude?.ponerClave(k)) return; motor.desconectar?.(); if (a.leer('espera')?.conexion || !a.leer('espera')?.hasta) a.guardar('espera', null); avisar(); }, claveDeAqui = () => { try { return bovedaIa?.leer() || null; } catch { return null; } };
  if (claude && !claude.conCuenta && a.leer('panel:ia') !== 'panel') claude.ponerClave(claveDeAqui());
  // El navegador y la carpeta se manejan con los permisos del panel: sin panel no existen.
  const base = carpetaAgentes && (() => a.leer('carpetaAgentes') || carpetaAgentes), nav = navegador && sesion && a.nombre === 'real' ? new Navegador({ driver: navegador, avisar, base }) : null;
  if (motores.real?.cerebro) { motores.real.cerebro.nav = nav; motores.real.cerebro.carpeta = base; }
  // Los programas del computador: solo con la ventana de la app y conectada al panel.
  const proc = pc && nav ? new Procesos({ ...pc, avisar, rutas: () => a.leer('programas') || {} }) : null, conProc = () => { if (!proc) throw new ErrorRegla('Para usar los programas de tu computador, abre la app de escritorio.'); return proc; };
  if (motores.real?.cerebro) motores.real.cerebro.pc = proc;
  const guardarFuncion = async (g, b) => { const s = (v, n) => String(v || '').trim().slice(0, n), pasos = (Array.isArray(b.pasos) ? b.pasos : []).map((p) => g.pasos[p.i] && { ...g.pasos[p.i], ejemplo: p.sinEjemplo ? '' : g.pasos[p.i].ejemplo, nota: s(p.nota, 200) }).filter(Boolean); if (!pasos.length) throw new ErrorRegla('Deja al menos un paso.'); await sesion.aprender({ clave: g.agente, nombre: s(b.nombre, 80) || g.nombre, para: s(b.para, 300), pasos }); a.evento('tuyo', `Enseñaste a ${deEquipo(g.agente).nombre}: ${s(b.nombre, 80) || g.nombre}`); return pasos; };
  const conPc = () => { conNav().libre(); if (nav.grabando) dirige(); };
  const conWhatsapp = (x) => { const yo = deEquipo(x); if (!yo.whatsapp) throw new ErrorRegla(`${yo.nombre} no tiene permiso para ver tu WhatsApp. Dáselo desde el panel.`, 403); return { ...yo, instrucciones: [yo.instrucciones, ...yo.funciones.map((f) => `${f.nombre}: ${f.pasos.map((p) => p.nota).filter(Boolean).join('. ')}`)].filter(Boolean).join('\n') }; };
  const pensarWa = (yo) => (o) => motor.cerebro.c.consultar({ ...o, de: { agente: yo.id, titulo: 'Respuesta de WhatsApp' }, datos: { ...o.datos, indicacionesDeLaEmpresa: yo.instrucciones } });
  const memoriaWa = { leer: (k) => a.leer(k), guardar: (k, v) => a.guardar(k, v), limpiar: (desde) => { for (const f of a.todos("SELECT clave,valor FROM ajuste WHERE clave LIKE 'wa:%'")) if (!(JSON.parse(f.valor)?.fecha > desde)) a.hacer('DELETE FROM ajuste WHERE clave=?', f.clave); } };
  // Las claves de las conexiones se piden al panel en el momento y no se guardan aquí.
  const paraFlujo = async (yo) => ({ pasos: yo.flujo, conexiones: a.leer('conexiones') || [], secretos: yo.flujo.some((p) => p.tipo === 'consultar') ? await sesion.claves() : {}, memoria: memoriaWa });
  const conNav = () => { if (!nav) throw new ErrorRegla('El navegador de los agentes necesita la app conectada al panel.'); return nav; }, deEquipo = (x) => { const e = equipoDe(a).find((y) => y.id === x); if (!e) throw new ErrorRegla('Ese agente no existe.'); return e; }, dirige = () => { if (sesion.ver().rol !== 'dueno') throw new ErrorRegla('Solo quien dirige la empresa puede enseñar funciones.', 403); if (a.leer('panel:plan')?.ensenar === false) throw new ErrorRegla('Enseñar funciones está apagado en tu empresa o no está en tu plan.', 403); };
  const soloReal = () => { if (a.nombre !== 'real') throw new ErrorRegla('Solo está en modo real.'); };
  const id = (v) => { const n = Number(v); if (!Number.isSafeInteger(n)) throw new ErrorRegla('Dato no válido.', 400); return n; };

  const RUTAS = {
    ...(sesion ? { 'POST /api/sesion/salir': () => sesion.salir(), 'POST /api/sesion/panel': (b) => sesion.panel(b.chats === true) } : {}),
    'POST /api/navegador/marco': (b) => { const n = (v) => Math.min(9999, Math.max(0, Number(v) || 0)); conNav().d.marco({ x: n(b.x), y: n(b.y), w: n(b.w), h: n(b.h), ver: b.ver === true }); return { bien: true, callado: true }; },
    'POST /api/navegador/abrir': (b) => conNav().abrir(b.whatsapp ? WHATSAPP : String(b.url || '')),
    'POST /api/navegador/atras': () => { conNav().libre(); nav.d.atras(); }, 'POST /api/navegador/recargar': () => { conNav().libre(); nav.d.recargar(); },
    'POST /api/navegador/responder': (b) => conNav().responder(id(b.id), b.si, b.valor), 'POST /api/navegador/detener': () => conNav().detener(),
    'POST /api/navegador/ensenar': (b) => { conNav(); dirige(); const x = deEquipo(b.agente); if (b.url && !x.enlaces.some((e) => e.url === b.url)) throw new ErrorRegla('Primero dale ese enlace al agente desde el panel.'); return nav.ensenar({ ...b, agente: x.id, conCarpeta: x.carpeta }); }, 
    // Mi PC: la persona se mueve por la carpeta de los agentes. Si está enseñando, cada cosa que hace es un paso.
    'POST /api/navegador/pc': (b) => { conPc(); return { pc: { ...nav.verCarpeta(String(b.ruta || '')), base: base() } }; },
    'POST /api/navegador/crear-carpeta': (b) => { conPc(); return { creada: nav.crearCarpeta(b.nombre, b.dentro) }; },
    'POST /api/navegador/crear-documento': (b) => { conPc(); return { creado: nav.crearDocumento({ nombre: b.nombre, texto: String(b.texto || ''), dentro: b.dentro }) }; },
    'POST /api/navegador/abrir-documento': async (b) => { conPc(); if (!abrirCarpeta) throw new ErrorRegla('Aquí no se puede abrir.'); await abrirCarpeta(nav.abrirDocumento(String(b.ruta || ''))); },
    // Los permisos viven en el panel: la app solo los pide allí, con la sesión de quien dirige la empresa.
    'POST /api/navegador/sitio': async (b) => {
      conNav(); if (sesion.ver().rol !== 'dueno') throw new ErrorRegla('Solo quien dirige la empresa puede dar acceso a un sitio.', 403); const s = (v, n) => String(v || '').trim().slice(0, n), url = s(b.url, 300), que = s(b.que, 300), claves = [...new Set((Array.isArray(b.agentes) ? b.agentes : []).map((x) => deEquipo(x).id))];
      if (!publica(url)) throw new ErrorRegla('Escribe una dirección que empiece por https://'); if (que.length < 3) throw new ErrorRegla('Cuenta qué debe hacer el agente en ese sitio.'); if (!claves.length && !b.antes) throw new ErrorRegla('Elige al menos un agente.');
      await sesion.sitio({ url, que, claves, antes: b.antes ? { url: s(b.antes.url, 300), que: s(b.antes.que, 300) } : null }); a.evento('tuyo', claves.length ? `Diste acceso a ${new URL(url).hostname}` : `Quitaste el acceso a ${new URL(url).hostname}`);
    },
    'POST /api/navegador/terminar': () => conNav().terminarGrabacion(), 'POST /api/navegador/olvidar': () => conNav().olvidarGrabacion(),
    'POST /api/navegador/aprender': async (b) => { conNav(); dirige(); const g = nav.grabando; if (!g?.lista) throw new ErrorRegla('Termina primero la grabación.'); const pasos = await guardarFuncion(g, b); nav.olvidarGrabacion(); const x = deEquipo(g.agente), faltan = [...new Set(pasos.map((p) => (p.sitio?.startsWith('pc:') ? '' : p.tipo === 'ir' ? p.nombre : p.sitio && `https://${p.sitio}`)).filter((u) => u && !asistido(u) && !soloPersona(u) && !x.enlaces.some((e) => permitido(u, e.url))).map(anfitrion))]; return { faltan }; },
    'POST /api/pc/ensenar': async (b) => { conProc(); dirige(); const x = deEquipo(b.agente); if (!x.pc) throw new ErrorRegla(`${x.nombre} no tiene permiso para usar programas de tu computador. Dáselo en el panel, en su ficha.`, 403); if (nav.grabando) throw new ErrorRegla('Ya hay una grabación en el navegador. Termínala o descártala.'); await proc.ensenar({ agente: x.id, nombre: b.nombre, para: b.para }); },
    'POST /api/pc/terminar': () => conProc().terminar(), 'POST /api/pc/olvidar': () => conProc().olvidar(), 'POST /api/pc/detener': () => conProc().detener(),
    'POST /api/pc/aprender': async (b) => { conProc(); dirige(); const g = proc.grabando; if (!g?.lista) throw new ErrorRegla('Termina primero la grabación.'); const usa = new Set((await guardarFuncion(g, b)).map((p) => p.sitio.slice(3))); a.guardar('programas', { ...(a.leer('programas') || {}), ...Object.fromEntries(Object.entries(g.rutas).filter(([k]) => usa.has(k))) }); // solo los programas de los pasos que se dejaron
      await proc.olvidar(); },
    // Con flujo, sigue los pasos que armó la empresa. Los datos de cada persona se quedan en este computador.
    'POST /api/navegador/whatsapp': async (b) => { conNav(); const yo = conWhatsapp(b.agente); return { borrador: await nav.responderChat({ yo, empresa: quien(a), servicios: a.ajustes.servicios, nota: b.nota, pensar: pensarWa(yo), flujo: yo.flujo.length ? await paraFlujo(yo) : null }) }; },
    'POST /api/navegador/whatsapp-probar': async (b) => { conNav(); const yo = conWhatsapp(b.agente); if (!yo.flujo.length) throw new ErrorRegla('Ese agente todavía no tiene un flujo. Ármalo en el panel, en su ficha.'); const chat = (Array.isArray(b.chat) ? b.chat : []).slice(-12).map((m) => ({ de: m?.de === 'empresa' ? 'empresa' : 'cliente', texto: String(m?.texto || '').slice(0, 600) })); if (chat.at(-1)?.de !== 'cliente' || !chat.at(-1).texto.trim()) throw new ErrorRegla('Escribe un mensaje como si fueras el cliente.'); return { prueba: await conFlujo({ ...(await paraFlujo(yo)), yo, prueba: chat, nota: '', pensar: pensarWa(yo), comun: { empresa: quien(a), servicios: a.ajustes.servicios } }) }; },
    'POST /api/navegador/whatsapp-olvidar': () => { conNav(); const k = nav.borrador?.clave; if (k?.startsWith('wa:')) a.hacer('DELETE FROM ajuste WHERE clave=?', k); nav.borrador = null; },
    'POST /api/navegador/copiar-imagen': () => { conNav(); const f = nav.borrador?.imagen; if (!f) throw new ErrorRegla('Esa respuesta no lleva imagen.'); const d = lugar(base(), f); if (!fs.existsSync(d) || fs.lstatSync(d).isSymbolicLink()) throw new ErrorRegla(`No está «${f}» en la carpeta de los agentes.`); if (!nav.d.copiarImagen(d)) throw new ErrorRegla('Esa imagen no se pudo leer.'); },
    'POST /api/navegador/encargar': (b) => { conNav(); const x = encargarPropio(a, deEquipo(b.agente).id, b.texto); if (!x) throw new ErrorRegla('Escribe qué debe hacer.'); },
    'POST /api/navegador/carpeta': async () => { if (!elegirCarpeta || !base) throw new ErrorRegla('Aquí no se puede elegir.'); const c = await elegirCarpeta(base()); if (!c) return; a.guardar('carpetaAgentes', revisarBase(c)); a.evento('tuyo', 'Cambiaste la carpeta de los agentes'); },
    'POST /api/navegador/ver-carpeta': async () => { if (!abrirCarpeta || !base) throw new ErrorRegla('Aquí no se puede abrir.'); fs.mkdirSync(base(), { recursive: true }); await abrirCarpeta(base()); },
    'POST /api/encender': (b) => motor.encender(b.si === true),
    'POST /api/chat': (b) => { if (a.nombre === 'demo') demo.conversar(a, motor, b.texto); else motor.conversar(b.texto); },
    'POST /api/voz': (b) => narrar(b, undefined, { equipo: equipoVoz || undefined, voz: vozElegida(a) }),
    // Lo pulsa la persona, con el tamaño y el origen a la vista.
    'POST /api/voz/instalar': () => { soloReal(); if (!equipoVoz?.aguanta) throw new ErrorRegla('Este computador no puede imitar tu voz.'); if (equipoVoz.instalada) throw new ErrorRegla('La voz ya está instalada.'); instalarVoz ??= new InstalarVoz({ carpeta: CARPETA_VOZ, avisar, alTerminar: async () => { equipoVoz = await revisarEquipo(); a.evento('tuyo', 'Instalaste la voz que imita la tuya'); } }); instalarVoz.empezar(); },
    'POST /api/voz/cancelar': () => instalarVoz?.cancelar(),
    'POST /api/voz/elegir': (b) => { if (!equipoVoz?.voces.some((v) => v.nombre === b.voz)) throw new ErrorRegla('Esa voz no está en Windows.'); a.guardar('voz:windows', b.voz); },
    'POST /api/mi-voz/borrar': () => { soloReal(); miVoz.borrar(); a.evento('tuyo', 'Borraste la grabación de tu voz'); },
    'POST /api/contenido/crear': (b) => { soloReal(); exigir(a, 'contenido'); ap.crearContenido(a, motor, b); },
    'POST /api/contenido/rehacer': (b) => { soloReal(); ap.rehacerVideo(a, id(b.id), b.musica, b.otro === true); },
    'POST /api/contenido/diseno': (b) => { soloReal(); return { video: ap.probarDiseno(a, id(b.id), b.video) }; },
    'POST /api/contenido/publicado': (b) => { soloReal(); ap.videoPublicado(a, id(b.id)); },
    'POST /api/contenido/abrir': async () => { soloReal(); if (!abrirCarpeta) throw new ErrorRegla(`Tus videos están en ${contenido}`); fs.mkdirSync(contenido, { recursive: true }); await abrirCarpeta(contenido); },
    'POST /api/ampliar': () => { exigir(a, 'clientes'); return ap.ampliar(a, motor); },
    'POST /api/pieza/enviada': (b) => { soloReal(); ap.marcarEnviada(a, id(b.id)); },
    'POST /api/correo/conectar': async (b) => { await conCorreo().conectar(b); leerCorreo(); },
    'POST /api/correo/desconectar': () => conCorreo().desconectar(),
    'POST /api/correo/prueba': (b) => conCorreo().probar(a, b.para, b.plantilla),
    'POST /api/correo/plantilla': (b) => conCorreo().elegir(b.plantilla),
    'POST /api/correo/vista': (b) => conCorreo().vista(a, b),
    'POST /api/pieza/enviar': async (b) => { conCorreo(); await sesion?.salida?.(id(b.id)); return conCorreo().enviar(a, id(b.id), ap.registrarSalida, b.plantilla); },
    'POST /api/pieza/desaprobar': (b) => { soloReal(); ap.desaprobar(a, id(b.id)); },
    'POST /api/empresa/respuesta': (b) => { soloReal(); ap.anotarRespuesta(a, id(b.id), b); },
    'POST /api/empresa/reunion-hecha': (b) => { soloReal(); ap.reunionHecha(a, id(b.id), b.notas); },
    'POST /api/dia': () => { if (a.nombre !== 'demo') throw new ErrorRegla('Solo está en la demo.'); demo.avanzarDia(a); motor.encender(true); },
    'POST /api/reiniciar': () => { if (a.nombre !== 'demo') throw new ErrorRegla('Solo se puede reiniciar la demo.'); a.copiaDeSeguridad(); a.reiniciarDemo(); motor.recuperar(); },
    // Ajustes y metas se guardan por separado: ninguno pisa al otro.
    'POST /api/ajustes': (b) => { a.guardarAjustes({ ...b, metas: a.leer('panel:metas') || a.ajustes.metas }); a.evento('tuyo', 'Cambiaste los ajustes'); },
    'POST /api/metas': (b) => { if (a.leer('panel:metas')) throw new ErrorRegla('Tu empresa define el plan del día en el panel.', 403); a.guardarAjustes({ ...a.ajustes, metas: b }); a.evento('tuyo', 'Cambiaste tus metas'); },
    // La clave de IA propia de este computador: se comprueba, se cifra con Windows y nunca vuelve a la pantalla ni a los agentes.
    'POST /api/ia/clave': async (b) => {
      if (!claude || claude.conCuenta) throw new ErrorRegla('Esta empresa trabaja con su cuenta de Claude, sin claves.'); if (a.leer('panel:ia') === 'panel') throw new ErrorRegla('Tu empresa puso la clave en el panel. Aquí no hace falta otra.', 403); const k = String(b.clave || '').trim(); if (!/^sk-ant-[\w-]{20,300}$/.test(k)) throw new ErrorRegla('Esa clave no parece de Claude. Empieza por sk-ant-.');
      if (!bovedaIa?.disponible()) throw new ErrorRegla('Windows no permite cifrar la clave en este computador.'); try { await claude.probarClave(k); } catch (e) { throw new ErrorRegla(e.message); } bovedaIa.guardar(k); usarClave(k); a.evento('tuyo', 'Conectaste la clave de IA de este computador');
    },
    'POST /api/ia/quitar': () => { if (!claude || claude.conCuenta || a.leer('panel:ia') === 'panel') throw new ErrorRegla('Aquí no hay una clave para quitar.'); bovedaIa?.borrar(); usarClave(null); a.evento('tuyo', 'Quitaste la clave de IA de este computador'); },
    'POST /api/copia': () => ({ ruta: a.copiaDeSeguridad() }),
    'POST /api/pieza/guardar': (b) => ap.guardar(a, id(b.id), b),
    'POST /api/pieza/aprobar': async (b) => { await sesion?.salida?.(id(b.id)); return ap.aprobar(a, id(b.id), b, { confirmo: b.confirmo === true, entregar: () => {} }); }, // nunca sale nada desde aquí
    'POST /api/pieza/rechazar': (b) => ap.rechazar(a, id(b.id)),
    'POST /api/pieza/cambios': (b) => ap.pedirCambios(a, id(b.id), b.nota),
    'POST /api/empresa/nota': (b) => { const t = String(b.texto || '').trim().slice(0, 2000); if (!t) throw new ErrorRegla('Escribe la nota.', 400); a.empresa(id(b.id)); a.hacer('INSERT INTO nota(empresa_id,fecha,texto) VALUES(?,?,?)', b.id, new Date().toISOString(), t); },
    'POST /api/empresa/excluir': (b) => a.tx(() => a.excluir(id(b.id), 'Decisión tuya')),
    'POST /api/empresa/cerrar': (b) => ap.cerrar(a, id(b.id), b.estado, b.motivo),
  };
  const leerCuerpo = (req) => new Promise((ok, mal) => {
    let t = ''; req.setEncoding('utf8');
    req.on('data', (c) => { t += c; if (t.length > 100000) { mal(new ErrorRegla('Demasiado texto.', 413)); req.destroy(); } });
    req.on('end', () => { try { const v = JSON.parse(t || '{}'); if (!v || typeof v !== 'object') throw 0; ok(v); } catch { mal(new ErrorRegla('Petición no válida.', 400)); } });
    req.on('error', mal);
  });

  const http_ = http.createServer(async (req, res) => {
    const json = (codigo, v) => { res.writeHead(codigo, { ...SEGURIDAD, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(v)); };
    try {
      const local = [`127.0.0.1:${puerto}`, `localhost:${puerto}`];
      if (!local.includes(req.headers.host)) return json(403, { error: 'Solo acceso local.' });
      if (req.headers.origin && !local.some((h) => req.headers.origin === `http://${h}`)) return json(403, { error: 'Origen no permitido.' });
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname === '/' && url.searchParams.get('llave') === token) { res.writeHead(303, { ...SEGURIDAD, Location: '/', 'Set-Cookie': `llave=${token}; HttpOnly; SameSite=Strict; Path=/` }); return res.end(); }
      const galleta = /(?:^|; )llave=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '';
      if (galleta.length !== token.length || !crypto.timingSafeEqual(Buffer.from(galleta), Buffer.from(token))) { res.writeHead(401, { ...SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Abre Bi-vooManager desde su icono.'); }

      if (req.method === 'GET') {
        if (url.pathname === '/api/vivo') {
          res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'text/event-stream' });
          res.write(`data: ${JSON.stringify(estado(a, motor, claude, correo, contenido, sesion, nav, base, proc))}\n\n`); oyentes.add(res); req.on('close', () => oyentes.delete(res)); return;
        }
        if (url.pathname === '/api/estado') return json(200, estado(a, motor, claude, correo, contenido, sesion, nav, base, proc));
        const m = /^\/api\/empresa\/(\d+)$/.exec(url.pathname);
        if (m) {
          const e = a.empresa(id(m[1]));
          return json(200, { ...e, piezas: a.todos('SELECT * FROM pieza WHERE empresa_id=? ORDER BY id', e.id), notas: a.todos('SELECT * FROM nota WHERE empresa_id=? ORDER BY id DESC', e.id), eventos: a.todos("SELECT * FROM evento WHERE empresa_id=? AND tipo<>'entrega' ORDER BY id DESC", e.id) });
        }
        const vid = /^\/api\/video\/(\d+)$/.exec(url.pathname); if (vid) return videos.servir(a, contenido, id(vid[1]), req, res, SEGURIDAD, url.searchParams.has('descargar'), Number(url.searchParams.get('pagina')) || 0);
        if (url.pathname === '/api/csv') { res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="bi-voomanager-${a.nombre}-${a.dia}.csv"` }); return res.end(a.csv()); }
        if (url.pathname === '/logo-empresa.png') { const l = a.leer('logo'); if (!l) return json(404, { error: 'No existe.' }); res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'image/png' }); return res.end(Buffer.from(l, 'base64')); }
        const archivo = path.normalize(path.join(PUBLICO, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
        if (!archivo.startsWith(PUBLICO + path.sep) || !fs.existsSync(archivo) || !fs.statSync(archivo).isFile()) return json(404, { error: 'No existe.' });
        res.writeHead(200, { ...SEGURIDAD, 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream' }); return fs.createReadStream(archivo).pipe(res);
      }
      const v = /^\/api\/video\/(\d+)$/.exec(url.pathname);
      if (v && req.method === 'POST') {
        soloReal(); const foto = req.headers['content-type'] === 'image/jpeg'; if (!foto && req.headers['content-type'] !== 'video/mp4') return json(415, { error: 'Formato no válido.' });
        const partes = []; let n = 0; for await (const c of req) { n += c.length; if (n > videos.MAX_BYTES) throw new ErrorRegla('El video es demasiado grande.', 413); partes.push(c); }
        if (foto) videos.guardarImagen(a, contenido, id(v[1]), Number(url.searchParams.get('pagina')) || 0, Buffer.concat(partes)); else videos.guardarVideo(a, contenido, id(v[1]), Buffer.concat(partes)); avisar(); return json(200, { bien: true });
      }
      if (url.pathname === '/api/mi-voz' && req.method === 'POST') {
        soloReal(); if (req.headers['content-type'] !== 'audio/wav') return json(415, { error: 'Formato no válido.' });
        const partes = []; let n = 0; for await (const c of req) { n += c.length; if (n > MAX_GRABACION) throw new ErrorRegla('La grabación es demasiado grande.', 413); partes.push(c); }
        miVoz.guardar(Buffer.concat(partes), req.headers['x-permiso'] === 'si'); a.evento('tuyo', 'Grabaste la voz de los videos'); avisar(); return json(200, { bien: true });
      }
      const ruta = RUTAS[`${req.method} ${url.pathname}`];
      if (!ruta) return json(404, { error: 'No existe.' });
      if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(415, { error: 'Formato no válido.' });
      let r; try { r = await ruta(await leerCuerpo(req)); } finally { if (!r?.callado) avisar(); } json(200, r || { bien: true });
    } catch (e) {
      if (res.headersSent) return res.end();
      if (e instanceof ErrorRegla) return json(e.codigo, { error: e.message, confirmable: !!e.confirmable });
      console.error(e); json(500, { error: 'Algo falló. Tu trabajo sigue guardado.' });
    }
  });
  return {
    get motor() { return motor; }, token, almacen: a, avisar, ia: claude && !claude.conCuenta ? (k) => usarClave(k === undefined ? claveDeAqui() : k) : null,
    // Para el enlace con el panel: enviar solo lo que una persona ya aprobó allí, y decir qué está conectado.
    puedeEnviar: () => a.nombre === 'real' && !!correo?.estado.conectado,
    enviarAprobada: async (n) => { try { await conCorreo().enviar(a, id(n), ap.registrarSalida); } finally { avisar(); } },
    senales: () => ({ claude: motor.conexion === 'lista' || (claude?.plan && !a.leer('espera')?.conexion) ? 'conectado' : a.leer('espera')?.conexion ? 'error' : 'falta', correo: correo?.estado.conectado ? 'conectado' : correo?.estado.error ? 'error' : 'falta', voz: (equipoVoz && !equipoVoz.clonar ? vozElegida(a) : miVoz.existe()) ? 'conectado' : 'falta' }),
    escuchar: (p = 0) => new Promise((ok, mal) => { http_.once('error', mal); http_.listen(p, '127.0.0.1', () => { puerto = http_.address().port; motor.iniciar(); if (a.nombre === 'real' && !equipoVoz && process.env.BIVOO_SIN_VOZ !== '1') revisarEquipo().then((e) => { equipoVoz = e; avisar(); }).catch((e) => console.error('Voz:', e.message)); correo?.recuperar().then(leerCorreo).catch(() => {}); relojCorreo = setInterval(() => leerCorreo().catch(() => {}), 3 * 60000); ok(`http://127.0.0.1:${puerto}/?llave=${token}`); }); }),
    cerrar: () => new Promise((ok) => { cerrado = true; nav?.cerrar(); proc?.cerrar(); instalarVoz?.cancelar(); motor.parar(true); clearInterval(relojCorreo); clearTimeout(aviso); for (const r of oyentes) r.end(); http_.close(() => { for (const x of Object.values(almacenes)) x.cerrar(); ok(); }); http_.closeAllConnections(); }),
  };
}
module.exports = { crearServidor };
