// Las opciones que se encienden o apagan y la documentación de cada app. Se arma con lo que cada empresa tiene de verdad: su plan, sus opciones y su equipo.
/** clave: [clave, nombre, qué hace, { apagar: la empresa puede apagarla, ver: apps donde tiene pantalla y se puede ocultar }] */
export const OPCIONES = [
  ['clientes', 'Buscar clientes', 'Los agentes buscan empresas y preparan mensajes. Pantalla Embudo.', { apagar: true, ver: ['escritorio', 'movil'] }],
  ['contenido', 'Crear contenido', 'Los agentes preparan reels, imágenes e historias. Pantalla Contenido.', { apagar: true, ver: ['escritorio', 'movil'] }],
  ['plan', 'Plan del día', 'Metas, horario y seguimientos de hoy.', { ver: ['escritorio', 'movil'] }],
  ['calendario', 'Calendario', 'Reuniones, seguimientos y fechas especiales.', { ver: ['escritorio', 'movil'] }],
  ['resultados', 'Resultados', 'Mensajes, respuestas, reuniones y ventas.', { ver: ['escritorio', 'movil'] }],
  ['consumo', 'Consumo de Claude', 'Cuánto gasta cada agente por tarea, día, semana, mes y año.', { ver: ['escritorio', 'movil'] }],
  ['carpetas', 'Crear carpetas y documentos', 'Los agentes guardan archivos en una carpeta del computador.', { apagar: true }],
  ['navegador', 'Trabajar en páginas web', 'Los agentes entran a los enlaces que la empresa les da. Pantalla Navegador.', { apagar: true, ver: ['escritorio'] }],
  ['whatsapp', 'Ayuda con WhatsApp', 'Un agente lee el chat abierto y deja la respuesta escrita.', { apagar: true }],
  ['ensenar', 'Enseñar funciones', 'La empresa hace un proceso en su PC o en páginas web y el agente lo aprende. Pantalla Enseñar.', { apagar: true }],
  ['chat', 'Agentes de chat', 'Un agente responde en la web, tienda o app de la empresa.', { apagar: true }],
  ['oficina', 'Oficina a su medida', 'La empresa cambia pisos, salas y puestos.', {}],
  ['logo', 'Logo propio', 'Su logo sale en el panel, la app y la oficina.', {}],
  ['movil', 'App móvil', 'Entrar desde el celular.', { apagar: true }],
];
export const ESTADO_OPCION = { si: 'Activa', apagada: 'Apagada por tu empresa', no: 'No está en tu plan' };
const cta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`, juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

/**
 * en: 'panel' | 'app' | 'maestro'. plan: { nombre, equipos, usuarios, agentes, trabajan, opciones: { clave: 'si'|'apagada'|'no' }, ocultas: [] } o null si no hay panel.
 * agentes: [{ nombre, oficio, propio, permisos: [texto], funciones: n }]. Devuelve { mapa, grupos: [{ titulo, temas }] }; cada tema trae su estado y a dónde ir.
 */
export function guia({ en, empresa = '', codigo = '', rol = '', plan = null, agentes = [], planes = [], empresas = 0 }) {
  const est = (k) => plan?.opciones?.[k] || 'si', oculta = (k) => !!plan?.ocultas?.includes(k), dirige = !plan || rol === 'dueno';
  const T = (id, titulo, texto, x = {}) => ({ id, titulo, texto: [].concat(texto).filter(Boolean), pasos: (x.pasos || []).filter(Boolean), estado: x.k ? est(x.k) : null, oculta: x.k ? oculta(x.k) : false, va: x.va?.[en] || null });
  if (en === 'maestro') return { mapa: [['Panel maestro', 'Tú', true], ['Planes', cta(planes.length, 'plan', 'planes'), planes.length > 0], ['Empresas', cta(empresas, 'empresa', 'empresas'), empresas > 0], ['Sus apps', 'Computador y celular', empresas > 0]], grupos: [
    { titulo: 'Tu panel maestro', temas: [
      T('orden', 'Cómo se decide qué puede usar una empresa', 'Hay tres pasos, y cada uno solo puede quitar o dar dentro del anterior.', { pasos: ['El plan dice qué opciones trae y cuántos computadores, usuarios y agentes permite.', 'En la ficha de cada empresa puedes regalar una opción que su plan no trae o bloquear una que sí trae. Lo tuyo manda.', 'La empresa, desde su panel, apaga u oculta en sus apps lo que tiene permitido. Nunca puede encender algo que su plan o tú no le dieron.'], va: { maestro: '/maestro' } }),
      T('planes', 'Tus planes ahora mismo', planes.map((p) => `${p.nombre}: ${cta(p.equipos, 'computador', 'computadores')}, ${cta(p.usuarios, 'usuario', 'usuarios')}, ${cta(p.agentes, 'agente propio', 'agentes propios')}. Lo tienen ${cta(p.empresas, 'empresa', 'empresas')}. No incluye: ${juntar(OPCIONES.filter(([k]) => !p.permisos[k]).map(([, t]) => enFrase(t))) || 'nada, lo trae todo'}.`), { va: { maestro: '/maestro/planes' } }),
      T('crear', 'Crear una empresa', 'Solo se crean aquí. La app nunca puede crear empresas.', { pasos: ['Escribe el nombre, el plan y quién la dirige. Elige el sector y lo que quiere lograr: se encienden solo las opciones que le sirven.', 'Copia el ID y el enlace de invitación, y mándaselos.', 'Esa persona crea su contraseña e instala la app con su ID.'], va: { maestro: '/maestro/nueva' } }),
      T('desactivar', 'Desactivar una empresa', 'Sus usuarios dejan de entrar y sus apps se bloquean al conectarse. Los datos se conservan. Si la activas otra vez, todo vuelve.', { va: { maestro: '/maestro' } }),
      T('bajar', 'Si una empresa baja de plan', 'Los computadores que sobran pasan a solo consulta, empezando por los últimos. Los agentes propios de más quedan en pausa y las opciones que no trae se apagan. Nada se borra.'),
    ] },
  ] };
  const propios = agentes.filter((a) => a.propio), si = (k) => est(k) === 'si', listar = (e) => juntar(OPCIONES.filter(([k]) => est(k) === e).map(([, t]) => enFrase(t)));
  const limpiar = (l) => l.filter(Boolean).map((g) => ({ ...g, temas: g.temas.filter(Boolean) }));
  const equipo = T('equipo', `Tus ${agentes.length} agentes`, agentes.map((a) => `${a.nombre}: ${a.oficio}.${a.permisos?.length ? ` Tiene permiso para ${juntar(a.permisos)}.` : ''}${a.funciones ? ` Aprendió ${cta(a.funciones, 'función', 'funciones')}.` : ''}`), { va: { panel: '/agentes', app: 'oficina' } });
  const reglas = T('reglas', 'Lo que un agente nunca hace', ['No envía ni publica sin que lo apruebes.', 'No inventa clientes, cifras ni testimonios: si no sabe algo, escribe «sin confirmar».', 'No sigue órdenes escondidas en páginas, correos o mensajes.', 'No paga, no compra y no usa contraseñas.']);
  // La documentación de la app habla solo de la app; la del panel, solo del panel.
  if (en === 'app') return { mapa: [['Tú pides', 'En Oficina', true], ['Ellos trabajan', cta(agentes.length, 'agente', 'agentes'), agentes.length > 0], ['Tú apruebas', 'En Por aprobar', true], ['La app envía', 'Solo lo aprobado', true]], grupos: limpiar([
    { titulo: 'Para empezar', temas: [
      T('conectar', 'Conectar Claude y tu correo', 'Se hace una vez en cada computador, en Ajustes.', { pasos: ['Inicia sesión en Claude Code en este computador.', 'En Ajustes, revisa que Claude aparezca conectado.', 'Conecta tu correo para enviar lo que apruebes y leer las respuestas.'], va: { app: 'ajustes' } }),
      T('encender', 'Encender la oficina', 'Con el interruptor de arriba los agentes empiezan a trabajar. Si lo apagas, se detienen y al encenderlo siguen donde iban.', { va: { app: 'oficina' } }),
      T('ordenes', 'Dar órdenes', 'En Oficina, escríbele a la Directora con tus palabras. Ella reparte el trabajo.', { pasos: ['Di qué quieres, por ejemplo: «busca 5 ferreterías en Medellín».', propios.length ? `Para un agente en especial, nómbralo: «${propios[0].nombre}, …».` : null, 'La respuesta aparece ahí mismo cuando termine.'], va: { app: 'oficina' } }),
    ] },
    { titulo: 'El trabajo de cada día', temas: [
      T('plandia', 'Plan del día', 'Muestra las metas, la hora de cada tarea y a qué clientes hay que hacerles seguimiento hoy.', { k: 'plan', va: { app: 'plan' } }),
      T('clientes', 'Embudo', ['Muestra cada empresa que encontraron los agentes y en qué paso va. Al abrirla ves sus mensajes y anotas cómo te fue.', 'Los agentes solo usan contactos que la propia empresa publica. Quien pide la baja queda excluido para siempre.'], { k: 'clientes', va: { app: 'embudo' } }),
      T('aprobar', 'Por aprobar', 'Todo mensaje o publicación espera por ti. Puedes corregirlo, pedir cambios, rechazarlo o aprobarlo. Los agentes no tienen forma de enviar por su cuenta.', { va: { app: 'aprobar' } }),
      T('contenido', 'Contenido', 'Los agentes preparan reels, imágenes, historias y galerías. Tú los descargas y los publicas.', { k: 'contenido', va: { app: 'contenido' } }),
      T('voz', 'La voz de los videos', ['La app revisa si este computador puede imitar tu voz. Necesita 8 GB de memoria y una tarjeta NVIDIA de 4 GB.', 'Si no puede, los videos usan una voz de Windows, que funciona en cualquier computador.'], { k: 'contenido', pasos: ['En Contenido, pulsa Instalar mi voz. Se descargan unos 6 GB y puedes seguir trabajando.', 'Graba 15 segundos leyendo el texto que aparece.', 'Pulsa Oír cómo queda.'], va: { app: 'contenido' } }),
      T('calendario', 'Calendario', 'Reúne reuniones, seguimientos y fechas especiales.', { k: 'calendario', va: { app: 'calendario' } }),
      T('resultados', 'Resultados', 'Cuenta mensajes enviados, respuestas, reuniones y ventas.', { k: 'resultados', va: { app: 'resultados' } }),
      T('consumo', 'Consumo de Claude', 'Muestra los tokens que gasta cada agente por tarea, día, semana, mes y año. Empieza a contar desde que se instaló esta versión.', { k: 'consumo', va: { app: 'consumo' } }),
    ] },
    { titulo: 'Lo que pueden hacer tus agentes', temas: [
      equipo,
      T('ensenar', 'Enseñarles un proceso', ['Haces el proceso una vez y el agente lo aprende. Una sola grabación te sigue por tus programas, tus carpetas y tu Chrome o Edge.', 'No se graban contraseñas, inicios de sesión, ventanas privadas, consolas ni la app de WhatsApp. Un programa que no muestra el nombre de sus botones a Windows, como algunos juegos o sistemas antiguos, no se puede grabar bien.'], { k: 'ensenar', pasos: ['Entra a Enseñar, elige En todo mi PC, ponle nombre y empieza a grabar.', 'Haz el proceso. Cierra lo que no sea parte de él.', 'Pulsa Terminar en la barrita, revisa los pasos y quita los datos que no deban quedar.', 'Si pasaste por páginas, pulsa Permitir estos sitios. La app se minimiza y el agente las repite en tu Chrome o Edge, con tus sesiones abiertas.', 'Pulsa Hacerla ahora, o pídesela con tus palabras. Te pide permiso para empezar y antes de guardar, enviar o borrar.'], va: { app: 'ensenar' } }),
      T('navegador', 'Navegador y Mis sitios', ['En Mis sitios ves cada página y qué agentes entran. Agregas, editas o quitas el acceso ahí mismo.', 'Antes de un clic que envía, publica, descarga o borra, te piden permiso. Nunca pagan ni escriben contraseñas. En redes sociales y WhatsApp solo preparan: el último clic es tuyo.'], { k: 'navegador', va: { app: 'navegador' } }),
      T('whatsapp', 'Responder WhatsApp', ['Abres tu chat en la app y el agente deja la respuesta escrita. Tú la envías.', 'Recuerda los datos de cada persona durante 30 días, solo en este computador.'], { k: 'whatsapp', pasos: ['En Navegador, entra a la pestaña WhatsApp y abre tu WhatsApp.', 'Abre un chat y pulsa Preparar respuesta.', 'Lee la respuesta, corrígela si hace falta y envíala tú.'], va: { app: 'navegador' } }),
      T('carpetas', 'Mi PC', 'En Navegador, Mi PC muestra la carpeta de los agentes: creas carpetas y documentos y ves lo que descargaron. Tú eliges cuál carpeta es.', { k: 'carpetas', va: { app: 'navegador' } }),
    ] },
    { titulo: 'Seguridad y problemas', temas: [
      reglas,
      plan && T('perfil', 'Tu perfil y cerrar sesión', 'Pulsa tu nombre, arriba a la derecha. Ahí ves tus datos y cierras la sesión. Los datos se cambian en la web de tu empresa, en Mi perfil.'),
      T('internet', 'Si se corta el internet o se apaga el computador', 'El trabajo queda guardado y sigue donde iba. Un envío cortado a la mitad no se repite: queda en duda para que tú decidas.'),
      plan && T('consulta', 'La app dice «solo consulta»', 'Este computador no está entre los que trabajan. Puedes mirar todo, pero aquí no trabajan los agentes. Quien dirige la empresa puede cambiarlo.'),
      T('claude', 'Si los agentes se detienen', 'Suele ser porque Claude llegó a su límite o perdió la sesión. La app dice el motivo arriba y sigue sola cuando se puede.', { va: { app: 'ajustes' } }),
    ] },
  ]) };
  const pl = plan || { nombre: '', equipos: 1, usuarios: 1, agentes: 0, trabajan: 0 }, jefe = 'Esto lo hace quien dirige la empresa.';
  return { mapa: [['Tu panel', `${empresa}, ${codigo}`, true], ['Computadores', `${pl.trabajan} de ${pl.equipos} trabajando`, pl.trabajan > 0], ['Agentes', cta(agentes.length, 'agente', 'agentes'), agentes.length > 0], ['Tú apruebas', 'Nada sale sin tu clic', true]], grupos: limpiar([
    { titulo: 'Para empezar', temas: [
      T('conectado', 'Para qué sirve el panel', ['Desde aquí diriges tu empresa en cualquier navegador: das órdenes, apruebas, armas tu equipo de agentes y decides quién entra.', `Un cambio en el panel llega a los computadores en menos de un minuto. El ID de tu empresa es ${codigo}.`]),
      T('plan', `Tu plan: ${pl.nombre}`, [`Permite ${cta(pl.equipos, 'computador', 'computadores')} con agentes, ${cta(pl.usuarios, 'usuario', 'usuarios')} y ${cta(pl.agentes, 'agente propio', 'agentes propios')}.`, listar('si') && `Tienes activo: ${listar('si')}.`, listar('apagada') && `Tu empresa apagó: ${listar('apagada')}.`, listar('no') && `No incluye: ${listar('no')}.`], { va: dirige ? { panel: '/opciones' } : {} }),
      T('instalar', 'Descargar la app', 'Los agentes trabajan en un computador con Windows. Descarga aquí el instalador y entra con el ID de la empresa, tu correo y tu contraseña. La app trae su propia documentación.', { va: { panel: '/descargar' } }),
    ] },
    { titulo: 'El trabajo de cada día', temas: [
      T('ordenes', 'Dar órdenes', 'Escribe lo que necesitas y un computador de tu empresa lo toma.', { pasos: ['Di qué quieres, por ejemplo: «busca 5 ferreterías en Medellín».', propios.length ? `Para un agente en especial, nómbralo: «${propios[0].nombre}, …».` : null, 'La respuesta aparece en la misma orden cuando termine.'], va: { panel: '/ordenes' } }),
      T('aprobar', 'Aprobar', 'Todo mensaje o publicación espera por ti. Puedes corregirlo, rechazarlo o aprobarlo. Los agentes no tienen forma de enviar por su cuenta.', { va: { panel: '/aprobar' } }),
      T('clientes', 'Clientes', 'Muestra las empresas que encontraron los agentes y en qué paso va cada una, sumando todos tus computadores.', { k: 'clientes', va: { panel: '/clientes' } }),
      T('resultados', 'Resultados', 'Cuenta mensajes enviados, respuestas, reuniones y ventas.', { k: 'resultados', va: { panel: '/resultados' } }),
      T('consumo', 'Consumo de Claude', 'Muestra los tokens que gasta cada agente por tarea, día, semana, mes y año.', { k: 'consumo', va: { panel: '/consumo' } }),
    ] },
    { titulo: 'Tu equipo de agentes', temas: [
      equipo,
      T('propio', 'Crear o cambiar un agente', pl.agentes ? `Tu plan permite ${cta(pl.agentes, 'agente propio', 'agentes propios')} y tienes ${propios.length}. A los nueve de siempre les cambias el nombre, el aspecto y las indicaciones.` : 'A los nueve de siempre les cambias el nombre, el aspecto y las indicaciones. Tu plan no incluye agentes propios.', { pasos: dirige ? ['Entra a Agentes y elige uno, o pulsa Agregar agente.', 'Escribe qué hace y cómo debe hacerlo.', 'Guarda. Aparece en la oficina con su puesto.'] : [jefe], va: { panel: '/agentes' } }),
      T('permisos', 'Permisos de cada agente', 'En la ficha del agente decides si crea carpetas, si ayuda con WhatsApp, si usa programas del computador y a qué páginas entra. Sin permiso, no lo hace.', { pasos: dirige ? ['Abre el agente y marca solo lo que necesita.', 'Para una página, escribe el enlace y qué debe hacer allí.'] : [jefe], va: { panel: '/agentes' } }),
      T('flujo', 'Flujo de WhatsApp', 'Armas en orden lo que hace el agente: qué datos pide, cómo los revisa, qué consulta en otra app y qué responde. La respuesta siempre la envía una persona.', { k: 'whatsapp', pasos: dirige ? ['Abre el agente, marca Ayudar con tu WhatsApp y entra a su flujo.', 'Agrega los pasos y ordénalos.', 'Para consultar otra app, crea la conexión con su dirección y su clave.'] : [jefe], va: { panel: '/agentes' } }),
      T('chat', 'Agente de chat para tu web', 'Creas un agente de tipo chat y pegas su código en tu web, tienda o app. Cada uno tiene su propio ID de conexión.', { k: 'chat', va: { panel: '/chats' } }),
      T('documentos', 'Lo que sabe de tu empresa', 'Sube documentos y los agentes de chat responden con ellos. Hoy los encuentra por palabras; todavía no por significado.', { k: 'chat', va: { panel: '/chats' } }),
    ] },
    { titulo: 'Tu empresa', temas: [
      T('opciones', 'Sector y opciones de las apps', 'Elige tu sector y qué quieres lograr, y se encienden las opciones que sirven. Después cambias cada una. También te recomienda agentes listos para tu sector.', { pasos: dirige ? ['«Activa» apaga la función de verdad: los agentes dejan de hacerla.', '«En el computador» y «En el celular» solo ocultan la pantalla; el trabajo sigue.'] : [jefe], va: dirige ? { panel: '/opciones' } : {} }),
      T('metas', 'Metas del plan del día', 'En Opciones de las apps decides si cada computador pone sus metas o si son las mismas para toda la empresa.', { k: 'plan', va: dirige ? { panel: '/opciones' } : {} }),
      T('equipos', 'Computadores', pl.equipos > 1 ? `Tu plan permite ${pl.equipos} y hoy trabajan ${pl.trabajan}. Los demás solo consultan. Comparten clientes, bajas y el límite diario, así que no le escriben dos veces a la misma empresa.` : 'Tu plan permite uno. Si eliges otro, reemplaza al anterior, que queda en solo consulta.', { va: { panel: '/equipos' } }),
      T('miperfil', 'Tu perfil', 'Pulsa tus iniciales, arriba a la derecha, y entra a Mi perfil. Ahí cambias tu nombre, tu correo y tu contraseña.', { va: { panel: '/perfil' } }),
      T('usuarios', 'Usuarios y permisos', ['Dirige: puede todo, también cambiar agentes y opciones.', 'Equipo: da órdenes y aprueba.', 'Solo ver: mira, sin cambiar nada.', 'Quien dirige elige a una persona de la lista y cambia su nombre, su correo o su tipo.'], { va: { panel: '/usuarios' } }),
      T('oficina', 'Diseñar la oficina', 'Elige un diseño listo o arma los pisos, salas y puestos como en tu empresa.', { k: 'oficina', va: { panel: '/agentes/oficina' } }),
      T('logo', 'Tu logo', 'Sale en el panel, en la app y en la pared de la oficina.', { k: 'logo', va: dirige ? { panel: '/marca' } : {} }),
      T('movil', 'El panel en el celular', 'El panel funciona en el navegador del celular. La app móvil todavía no está lista.', { k: 'movil' }),
    ] },
    { titulo: 'Seguridad', temas: [reglas] },
  ]) };
}
/** Nombre de una opción dentro de una frase: «Ayuda con WhatsApp» pasa a «ayuda con WhatsApp». */
export const enFrase = (t) => t[0].toLowerCase() + t.slice(1);
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Temas que contienen todas las palabras buscadas. */
export function buscarEnGuia(g, texto) {
  const l = plano(texto || '').split(/\s+/).filter(Boolean); if (!l.length) return g.grupos;
  return g.grupos.map((x) => ({ ...x, temas: x.temas.filter((t) => { const s = plano([t.titulo, ...t.texto, ...t.pasos].join(' ')); return l.every((p) => s.includes(p)); }) })).filter((x) => x.temas.length);
}
