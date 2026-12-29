'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import * as n from '../lib/negocio.js';
import * as d from '../lib/diseno.js';
import * as pl from '../lib/planes.js';
import * as ch from '../lib/chat.js';
import * as doc from '../lib/documentos.js';
import * as fl from '../lib/flujo.js';
import * as tr from '../lib/trabajo.js';
import { OPCIONES } from '../lib/opciones.js';
import { guardarSesion, intentar, ip, llaveWeb, quien } from '../lib/sesion.js';
import { enviarEnlace, hayCorreo, resultado } from '../lib/correo.js';
import { Aviso } from '../lib/seguridad.js';
const v = (f, k) => { const x = f.get(k); return typeof x === 'string' ? x : ''; };
const yo = async () => (await quien()) || redirect('/entrar');
const mismas = (f) => { if (v(f, 'clave') !== v(f, 'clave2')) throw new Aviso('Las dos contraseñas no son iguales.'); };

export const entrar = async (_, f) => intentar(async () => {
  const r = await n.entrarWeb({ codigo: v(f, 'codigo'), correo: v(f, 'correo'), clave: v(f, 'clave'), ip: await ip() });
  await guardarSesion(r.llave, r.dias); redirect(r.maestro ? '/maestro' : `/e/${r.codigo}`);
});
export const configurar = async (_, f) => intentar(async () => {
  mismas(f); const c = await n.configurar({ codigoInicial: v(f, 'inicial'), empresa: v(f, 'empresa'), ciudad: v(f, 'ciudad'), nombre: v(f, 'nombre'), correo: v(f, 'correo'), clave: v(f, 'clave'), ip: await ip() });
  return { ok: 'Panel configurado. Este es tu ID:', codigo: c, nota: 'Anótalo. Lo necesitas para entrar al panel y a la app.' };
});
export const crearClave = async (_, f) => intentar(async () => { mismas(f); const c = await n.crearClave(v(f, 'llave'), v(f, 'clave')); return { ok: 'Contraseña creada. El ID de tu empresa es:', codigo: c, nota: 'Ya puedes entrar al panel y a la app.' }; });
export const olvide = async (_, f) => intentar(async () => {
  if (!hayCorreo()) return { error: 'El panel todavía no envía correos. Pide un enlace nuevo a quien dirige tu empresa.' };
  const d = await n.olvide({ codigo: v(f, 'codigo'), correo: v(f, 'correo'), ip: await ip() }); if (d) enviarEnlace(d, 'olvide'); // sin esperar: la respuesta tarda igual exista o no
  return { ok: 'Si los datos coinciden, te llegará un correo.' };
});

export const crearEmpresa = async (_, f) => intentar(async () => {
  const d = await n.crearEmpresa(await yo(), { empresa: v(f, 'empresa'), ciudad: v(f, 'ciudad'), nombre: v(f, 'nombre'), correo: v(f, 'correo'), plan: v(f, 'plan'), sector: v(f, 'sector'), objetivos: f.getAll('objetivos').map(String) });
  return resultado(d, { ok: 'Empresa creada. Este es su ID:', codigo: d.codigo });
});
export const estadoEmpresa = async (_, f) => intentar(async () => { await n.cambiarEstado(await yo(), v(f, 'codigo'), v(f, 'activa') === '1'); revalidatePath('/maestro', 'layout'); return { listo: true }; });
export const reinvitar = async (_, f) => intentar(async () => resultado(await n.reinvitarDueno(await yo(), v(f, 'codigo')), { ok: 'Enlace nuevo creado.' }));

const enMaestro = (fn) => async (_, f) => intentar(async () => { await fn(await yo(), f); revalidatePath('/maestro', 'layout'); return { listo: true }; });
export const guardarPlan = async (a, f) => enMaestro((u, f) => pl.guardarPlan(u, v(f, 'id') || null, { ...Object.fromEntries(['nombre', 'descripcion', 'equipos', 'usuarios', 'agentes'].map((k) => [k, v(f, k)])), permisos: Object.fromEntries(OPCIONES.map(([k]) => [k, v(f, k) === '1'])) }))(a, f);
export const borrarPlan = async (a, f) => enMaestro((u, f) => pl.borrarPlan(u, v(f, 'id')))(a, f);
export const ponerPlan = async (a, f) => enMaestro((u, f) => pl.ponerPlan(u, v(f, 'codigo'), v(f, 'plan')))(a, f);
export const guardarExtras = async (a, f) => enMaestro((u, f) => pl.guardarExtras(u, v(f, 'codigo'), Object.fromEntries(OPCIONES.map(([k]) => [k, v(f, k)]))))(a, f);

const enEmpresa = (fn) => async (_, f) => intentar(async () => { const u = await yo(), r = await fn(u, f); revalidatePath(`/e/${u.codigo}`, 'layout'); return r ?? { listo: true }; });
export const ordenar = async (a, f) => enEmpresa(async (u, f) => { await n.ordenar(u, (v(f, 'para') ? `Para ${v(f, 'para')}: ` : '') + v(f, 'texto')); })(a, f);
export const cancelarOrden = async (a, f) => enEmpresa((u, f) => n.cancelarOrden(u, v(f, 'id')))(a, f);
export const decidir = async (a, f) => enEmpresa(async (u, f) => { await n.decidir(u, v(f, 'id'), v(f, 'que') === 'aprobar', { asunto: v(f, 'asunto'), cuerpo: v(f, 'cuerpo').replace(/\r\n/g, '\n'), antes: v(f, 'antes') }); })(a, f);
export const guardarOficina = async (a, f) => enEmpresa(async (u, f) => { let o; try { o = JSON.parse(v(f, 'oficina')); } catch { throw new Aviso('La oficina no es válida.'); } const r = await d.guardarOficina(u, o, v(f, 'version')); return { listo: true, version: r.version }; })(a, f);
const lista = (s) => { try { const l = JSON.parse(s || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
export const guardarFuncion = async (a, f) => enEmpresa(async (u, f) => { await d.guardarFuncion(u, v(f, 'clave'), { nombre: v(f, 'nombre'), para: v(f, 'para'), pasos: lista(v(f, 'pasos')) }, v(f, 'id') || null); return { listo: true }; })(a, f);
export const olvidarFuncion = async (a, f) => enEmpresa((u, f) => d.olvidarFuncion(u, v(f, 'id')).then(() => undefined))(a, f);
export const guardarLogo = async (a, f) => enEmpresa(async (u, f) => { if (!v(f, 'imagen') && f.has('elegir')) throw new Aviso('Elige una imagen.'); await d.guardarLogo(u, v(f, 'imagen')); return { ok: v(f, 'imagen') ? 'Logo guardado. La app lo recibe en menos de un minuto.' : 'Logo quitado.' }; })(a, f);
export const guardarAgente = async (a, f) => enEmpresa(async (u, f) => { const r = await d.guardarAgente(u, v(f, 'clave') || null, { tipo: v(f, 'tipo') || undefined, ...Object.fromEntries(['nombre', 'oficio', 'instrucciones', 'color', 'figura', 'accesorio', 'diario'].map((k) => [k, v(f, k).replace(/\r\n/g, '\n')])), web: v(f, 'web') === '1', carpeta: v(f, 'carpeta') === '1', whatsapp: v(f, 'whatsapp') === '1', pc: v(f, 'pc') === '1', enlaces: lista(v(f, 'enlaces')) }); return { listo: true, clave: r.clave, chat: v(f, 'tipo') === 'chat' }; })(a, f);
export const guardarFlujo = async (a, f) => enEmpresa(async (u, f) => { await fl.guardarFlujo(u, v(f, 'clave'), lista(v(f, 'pasos'))); return { ok: 'Flujo guardado. La app lo recibe en menos de un minuto.' }; })(a, f);
export const guardarConexion = async (a, f) => enEmpresa(async (u, f) => { await fl.guardarConexion(u, v(f, 'id') || null, { ...Object.fromEntries(['nombre', 'que', 'url', 'encabezado', 'clave'].map((k) => [k, v(f, k)])), sinClave: v(f, 'sinClave') === '1' }); })(a, f);
export const quitarConexion = async (a, f) => enEmpresa((u, f) => fl.quitarConexion(u, v(f, 'id')).then(() => undefined))(a, f);
export const guardarChat = async (a, f) => enEmpresa(async (u, f) => { await ch.guardarChat(u, v(f, 'clave'), { ...Object.fromEntries(['titulo', 'saludo', 'color', 'lado', 'sabe'].map((k) => [k, v(f, k).replace(/\r\n/g, '\n')])), pedirNombre: v(f, 'pedirNombre') === '1', sitios: v(f, 'sitios').split(/[\n,]/), rapidas: lista(v(f, 'rapidas')) }, v(f, 'activo') === '1'); return { ok: 'Chat guardado. Los cambios ya se ven donde lo instalaste.' }; })(a, f);
export const guardarDocumento = async (a, f) => enEmpresa(async (u, f) => { const x = f.get('archivo'); if (!x || typeof x === 'string' || !x.size) throw new Aviso('Elige un documento.'); if (x.size > 5e6) throw new Aviso('El documento puede pesar hasta 5 MB.'); const r = await doc.guardarDocumento(u, v(f, 'clave'), x.name, Buffer.from(await x.arrayBuffer())); return { ok: r.cambio ? 'Documento actualizado.' : 'Documento guardado. El agente ya lo puede consultar.' }; })(a, f);
export const quitarDocumento = async (a, f) => enEmpresa((u, f) => doc.quitarDocumento(u, v(f, 'id')))(a, f);
export const renovarId = async (a, f) => enEmpresa((u, f) => ch.renovarId(u, v(f, 'clave')))(a, f);
export const responderChat = async (a, f) => enEmpresa((u, f) => ch.responderChat(u, v(f, 'id'), v(f, 'texto'), v(f, 'hasta')))(a, f);
export const cerrarChat = async (a, f) => enEmpresa((u, f) => ch.cerrarChat(u, v(f, 'id')))(a, f);
export const borrarConversacion = async (a, f) => enEmpresa((u, f) => ch.borrarConversacion(u, v(f, 'id')))(a, f);
export const quitarAgente = async (a, f) => enEmpresa(async (u, f) => { await d.quitarAgente(u, v(f, 'clave')); revalidatePath(`/e/${u.codigo}`, 'layout'); redirect(`/e/${u.codigo}/agentes`); })(a, f);
export const invitar = async (a, f) => enEmpresa(async (u, f) => resultado(await n.invitarUsuario(u, { nombre: v(f, 'nombre'), correo: v(f, 'correo'), rol: v(f, 'rol') }), { ok: 'Usuario creado.' }))(a, f);
export const enlaceUsuario = async (a, f) => enEmpresa(async (u, f) => resultado(await n.enlaceUsuario(u, v(f, 'id')), { ok: 'Enlace nuevo creado.' }))(a, f);
export const editarUsuario = async (a, f) => enEmpresa(async (u, f) => { await n.editarUsuario(u, v(f, 'id'), { nombre: v(f, 'nombre'), correo: v(f, 'correo'), rol: v(f, 'rol') }); return { ok: 'Cambios guardados.' }; })(a, f);
export const guardarMiPerfil = async (a, f) => enEmpresa(async (u, f) => { await n.guardarMiPerfil(u, { nombre: v(f, 'nombre'), correo: v(f, 'correo'), actual: v(f, 'actual') }); return { ok: 'Tus datos quedaron guardados.' }; })(a, f);
export const cambiarClave = async (_, f) => intentar(async () => { mismas(f); await n.cambiarClave(await yo(), v(f, 'actual2'), v(f, 'clave'), await llaveWeb()); return { ok: 'Contraseña cambiada.' }; });
export const quitarUsuario = async (a, f) => enEmpresa((u, f) => n.quitarUsuario(u, v(f, 'id')))(a, f);
export const ponerATrabajar = async (a, f) => enEmpresa((u, f) => n.ponerATrabajar(u, v(f, 'id')))(a, f);
export const ponerEnConsulta = async (a, f) => enEmpresa((u, f) => n.ponerEnConsulta(u, v(f, 'id')))(a, f);
export const guardarMetas = async (a, f) => enEmpresa(async (u, f) => { const plan = v(f, 'plan'); await tr.guardarMetas(u, { plan, metas: { ...Object.fromEntries(['empresasPorDia', 'mensajesPorDia', 'contenidosPorDia', 'extrasPorDia', 'reunionesPorSemana', 'clientesPorMes', 'inicio'].map((k) => [k, v(f, k)])), finDeSemana: v(f, 'finDeSemana') === '1' } }); return { ok: 'Guardado. Las apps lo reciben en menos de un minuto.' }; })(a, f);
export const guardarIa = async (a, f) => enEmpresa(async (u, f) => { await tr.guardarIa(u, { ia: v(f, 'ia'), clave: v(f, 'clave') }); return { ok: 'Guardado. Los computadores lo reciben en menos de un minuto.' }; })(a, f);
export const guardarPerfil = async (a, f) => enEmpresa(async (u, f) => { await pl.guardarPerfil(u, { sector: v(f, 'sector'), objetivos: f.getAll('objetivos').map(String) }); return { ok: 'Listo. Las opciones recomendadas ya están encendidas.' }; })(a, f);
export const guardarOpciones = async (a, f) => enEmpresa(async (u, f) => { await pl.guardarOpciones(u, Object.fromEntries(OPCIONES.filter(([k]) => v(f, `${k}.hay`)).map(([k]) => [k, Object.fromEntries(['activa', 'escritorio', 'movil'].map((c) => [c, v(f, `${k}.${c}`) === '1']))]))); return { ok: 'Guardado. Las apps lo reciben en menos de un minuto.' }; })(a, f);
export const desconectar = async (a, f) => enEmpresa((u, f) => n.desconectar(u, v(f, 'id')))(a, f);
