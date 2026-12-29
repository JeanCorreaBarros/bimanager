// Las opciones que se encienden o apagan y la guía de uso. La guía se arma con lo que cada empresa tiene de verdad: su plan, sus opciones y su equipo.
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
  const propios = agentes.filter((a) => a.propio), pl = plan || { nombre: '', equipos: 1, trabajan: 1 }, si = (k) => est(k) === 'si', listar = (e) => juntar(OPCIONES.filter(([k]) => est(k) === e).map(([, t]) => enFrase(t)));
  return {
    mapa: [['Tu panel', plan ? `${empresa}, ${codigo}` : 'Sin conectar', !!plan], ['Computadores', plan ? `${pl.trabajan} de ${pl.equipos} trabajando` : 'Solo este', pl.trabajan > 0], ['Agentes', cta(agentes.length, 'agente', 'agentes'), agentes.length > 0], ['Tú apruebas', 'Nada sale sin tu clic', true]],
    grupos: [
      { titulo: 'Para empezar', temas: [
        T('conectado', 'Cómo está todo conectado', ['Los agentes trabajan en tu computador, con la app encendida. El panel guarda las órdenes, el diseño de tu oficina y lo que está por aprobar, para verlo desde cualquier lugar.', plan && `Un cambio en el panel llega a la app en menos de un minuto.${codigo ? ` El ID de tu empresa es ${codigo}.` : ''}`]),
        plan && T('plan', `Tu plan: ${pl.nombre}`, [`Permite ${cta(pl.equipos, 'computador', 'computadores')} con agentes, ${cta(pl.usuarios, 'usuario', 'usuarios')} y ${cta(pl.agentes, 'agente propio', 'agentes propios')}.`, listar('si') && `Tienes activo: ${listar('si')}.`, listar('apagada') && `Tu empresa apagó: ${listar('apagada')}.`, listar('no') && `No incluye: ${listar('no')}.`], { va: dirige ? { panel: '/opciones' } : {} }),
        T('instalar', 'Instalar la app', plan && pl.equipos > 1 ? `Puedes instalarla en varios computadores. Hasta ${pl.equipos} trabajan a la vez; los demás solo consultan.` : 'Los agentes trabajan en un computador. Si la instalas en otro, ese solo consulta hasta que lo elijas en Equipos.', { pasos: ['Descarga el instalador desde el panel y ábrelo.', 'Entra con el ID de la empresa, tu correo y tu contraseña.', 'Conecta Claude y tu correo en Ajustes, dentro de la app.', 'Pulsa el interruptor de arriba para encender la oficina.'], va: { panel: '/descargar', app: 'ajustes' } }),
      ] },
      { titulo: 'El trabajo de cada día', temas: [
        T('ordenes', 'Dar órdenes', 'Escríbele a la Directora con tus palabras, en la app o en el panel. Ella reparte el trabajo.', { pasos: ['Di qué quieres, por ejemplo: «busca 5 ferreterías en Medellín».', propios.length ? `Para un agente en especial, nómbralo: «${propios[0].nombre}, …».` : null, 'La respuesta aparece ahí mismo cuando termine.'], va: { panel: '/ordenes', app: 'oficina' } }),
        T('aprobar', 'Aprobar antes de que salga', 'Todo mensaje o publicación espera por ti. Puedes corregirlo, pedir cambios, rechazarlo o aprobarlo. Los agentes no tienen forma de enviar por su cuenta.', { va: { panel: '/aprobar', app: 'aprobar' } }),
        T('clientes', 'Buscar clientes', ['Los agentes buscan empresas, revisan su página pública y escriben el primer mensaje y hasta 2 seguimientos.', 'Solo usan contactos que la propia empresa publica. Quien pide la baja queda excluido para siempre.'], { k: 'clientes', va: { panel: '/clientes', app: 'embudo' } }),
        T('contenido', 'Crear contenido', ['Preparan reels, imágenes, historias y galerías. Tú los descargas y los publicas.', 'La app revisa tu computador y dice si puede imitar tu voz. Si no puede, usa una voz de Windows, que funciona en cualquiera.'], { k: 'contenido', va: { app: 'contenido' } }),
        T('plandia', 'Plan del día', 'Muestra las metas, la hora de cada tarea y a qué clientes hay que hacerles seguimiento hoy. Quien dirige decide si las metas se ponen en cada computador o para toda la empresa, en Opciones de las apps.', { k: 'plan', va: { panel: '/opciones', app: 'plan' } }),
        T('calendario', 'Calendario', 'Reúne reuniones, seguimientos y fechas especiales.', { k: 'calendario', va: { app: 'calendario' } }),
        T('resultados', 'Resultados', 'Cuenta mensajes enviados, respuestas, reuniones y ventas.', { k: 'resultados', va: { panel: '/resultados', app: 'resultados' } }),
        T('consumo', 'Consumo de Claude', 'Muestra los tokens que gasta cada agente por tarea, día, semana, mes y año. Empieza a contar desde que se instaló esta versión.', { k: 'consumo', va: { panel: '/consumo', app: 'consumo' } }),
      ] },
      { titulo: 'Tu equipo de agentes', temas: [
        T('equipo', `Tus ${agentes.length} agentes`, agentes.map((a) => `${a.nombre}: ${a.oficio}.${a.permisos?.length ? ` Tiene permiso para ${juntar(a.permisos)}.` : ''}${a.funciones ? ` Aprendió ${cta(a.funciones, 'función', 'funciones')}.` : ''}`), { va: { panel: '/agentes', app: 'oficina' } }),
        plan && T('propio', 'Crear o cambiar un agente', pl.agentes ? `Tu plan permite ${cta(pl.agentes, 'agente propio', 'agentes propios')} y tienes ${propios.length}. A los nueve de siempre les cambias el nombre, el aspecto y las indicaciones.` : 'A los nueve de siempre les cambias el nombre, el aspecto y las indicaciones. Tu plan no incluye agentes propios.', { pasos: dirige ? ['En el panel, entra a Agentes y elige uno, o pulsa Agregar agente.', 'Escribe qué hace y cómo debe hacerlo.', 'Dale solo los permisos que necesita.'] : ['Esto lo hace quien dirige la empresa.'], va: { panel: '/agentes' } }),
        T('ensenar', 'Enseñarle un proceso', ['Haces el proceso una vez y el agente lo aprende. Una sola grabación te sigue por tus programas, tus carpetas y tu Chrome o Edge.', 'No se graban contraseñas, inicios de sesión, ventanas privadas, consolas ni la app de WhatsApp. Un programa que no muestra el nombre de sus botones a Windows, como algunos juegos o sistemas antiguos, no se puede grabar bien.'], { k: 'ensenar', pasos: ['En el panel, abre el agente y marca «Usar programas de tu computador».', 'En la app, entra a Enseñar, elige En todo mi PC, ponle nombre y empieza a grabar.', 'Haz el proceso. Cierra lo que no sea parte de él.', 'Pulsa Terminar en la barrita, revisa los pasos y quita los datos que no deban quedar.', 'Si pasaste por páginas, pulsa Permitir estos sitios. El agente las repite en el navegador de la app, donde inicias sesión una vez.', 'Pulsa Hacerla ahora, o pídesela con tus palabras. Te pide permiso para empezar y antes de guardar, enviar o borrar.'], va: { panel: '/agentes', app: 'ensenar' } }),
        T('navegador', 'Trabajar en páginas web', ['En Mis sitios ves cada página y qué agentes entran. Agregas, editas o quitas el acceso ahí mismo.', 'Antes de un clic que envía, publica, descarga o borra, te piden permiso. Nunca pagan ni escriben contraseñas. En redes sociales y WhatsApp solo preparan: el último clic es tuyo.'], { k: 'navegador', va: { app: 'navegador' } }),
        T('whatsapp', 'Responder WhatsApp', ['Abres tu chat en la app y el agente deja la respuesta escrita. Tú la envías.', 'Con un flujo, el agente pide los datos en orden, los revisa, consulta otra app y puede sugerir una imagen. Recuerda los datos de cada persona durante 30 días.'], { k: 'whatsapp', pasos: ['En el panel, abre el agente, marca Ayudar con tu WhatsApp y entra a su flujo.', 'Agrega los pasos. Para consultar otra app, crea la conexión con su dirección y su clave.', 'Pruébalo en Navegador, en la pestaña WhatsApp, antes de usarlo con clientes.'], va: { panel: '/agentes', app: 'navegador' } }),
        T('carpetas', 'Carpetas y documentos', 'En Navegador, Mi PC muestra la carpeta de los agentes: creas carpetas y documentos y ves lo que descargaron. Tú eliges cuál carpeta es. Un agente con permiso guarda y adjunta desde ahí.', { k: 'carpetas', va: { app: 'navegador' } }),
        T('chat', 'Agente de chat para tu web', 'Creas un agente de tipo chat y pegas su código en tu web, tienda o app. Cada uno tiene su propio ID de conexión.', { k: 'chat', va: { panel: '/chats' } }),
      ] },
      plan && { titulo: 'Tu empresa en el panel', temas: [
        T('perfil', 'Tu perfil', 'En la app, pulsa tu nombre arriba a la derecha para ver tus datos y cerrar sesión. Los datos se cambian en el panel.'),
        T('documentos', 'Lo que sabe de tu empresa', 'Sube documentos en el panel y los agentes de chat responden con ellos. Hoy los encuentra por palabras; todavía no por significado.', { k: 'chat', va: { panel: '/chats' } }),
        T('opciones', 'Activar u ocultar opciones', 'Elige tu sector y qué quieres lograr, y se encienden las opciones que sirven. Después cambias cada una. También te recomienda agentes listos para tu sector.', { pasos: ['«Activa» apaga la función de verdad: los agentes dejan de hacerla.', '«En el computador» y «En el celular» solo ocultan la pantalla; el trabajo sigue.'], va: dirige ? { panel: '/opciones' } : {} }),
        T('equipos', 'Varios computadores', pl.equipos > 1 ? `Tu plan permite ${pl.equipos} y hoy trabajan ${pl.trabajan}. Comparten clientes, bajas y el límite diario, así que no le escriben dos veces a la misma empresa.` : 'Tu plan permite uno. Si eliges otro, reemplaza al anterior.', { va: { panel: '/equipos' } }),
        T('usuarios', 'Usuarios y permisos', ['Dirige: puede todo, también cambiar agentes y opciones.', 'Equipo: da órdenes y aprueba.', 'Solo ver: mira, sin cambiar nada.'], { va: { panel: '/usuarios' } }),
        T('oficina', 'Diseñar la oficina', 'Elige un diseño listo o arma los pisos, salas y puestos como en tu empresa.', { k: 'oficina', va: { panel: '/agentes/oficina' } }),
        T('logo', 'Tu logo', 'Sale en el panel, en la app y en la pared de la oficina.', { k: 'logo', va: dirige ? { panel: '/marca' } : {} }),
        T('movil', 'App para el celular', 'Todavía no está lista. Mientras tanto, el panel funciona en el navegador del celular.', { k: 'movil' }),
      ].filter(Boolean) },
      { titulo: 'Seguridad y problemas', temas: [
        T('reglas', 'Lo que un agente nunca hace', ['No envía ni publica sin que lo apruebes.', 'No inventa clientes, cifras ni testimonios: si no sabe algo, escribe «sin confirmar».', 'No sigue órdenes escondidas en páginas, correos o mensajes.', 'No paga, no compra y no usa contraseñas.']),
        T('internet', 'Si se corta el internet o se apaga el computador', 'El trabajo queda guardado y sigue donde iba. Un envío cortado a la mitad no se repite: queda en duda para que tú decidas.'),
        plan && T('consulta', 'La app dice «solo consulta»', 'Ese computador no está entre los que trabajan. Quien dirige la empresa lo cambia en Equipos.', { va: { panel: '/equipos' } }),
        T('claude', 'Si los agentes se detienen', 'Suele ser porque Claude llegó a su límite o perdió la sesión. La app dice el motivo arriba y sigue sola cuando se puede.', { va: { app: 'ajustes' } }),
      ].filter(Boolean) },
    ].filter(Boolean).map((g) => ({ ...g, temas: g.temas.filter(Boolean) })),
  };
}
/** Nombre de una opción dentro de una frase: «Ayuda con WhatsApp» pasa a «ayuda con WhatsApp». */
export const enFrase = (t) => t[0].toLowerCase() + t.slice(1);
const plano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Temas que contienen todas las palabras buscadas. */
export function buscarEnGuia(g, texto) {
  const l = plano(texto || '').split(/\s+/).filter(Boolean); if (!l.length) return g.grupos;
  return g.grupos.map((x) => ({ ...x, temas: x.temas.filter((t) => { const s = plano([t.titulo, ...t.texto, ...t.pasos].join(' ')); return l.every((p) => s.includes(p)); }) })).filter((x) => x.temas.length);
}
