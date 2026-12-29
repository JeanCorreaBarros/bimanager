// Hecho con pantallas reales y datos de prueba. Por app y tema, cada paso: [imagen, x, y, ancho, alto en %, texto].
export const RECORRIDOS = {
  app: {
    clientes: [
      ["embudo",15.2,8.3,84.8,91.7,"Cada columna es un paso, desde que la encuentran hasta la venta."],
    ],
    aprobar: [
      ["poraprobar",15.2,8.3,84.8,91.7,"Lee cada mensaje. Nada sale hasta que pulsas Aprobar."],
    ],
    conectar: [
      ["ajustes",15.2,8.3,84.8,91.7,"En Ajustes conectas Claude y tu correo."],
    ],
    consumo: [
      ["consumoapp",15.2,8.3,84.8,91.7,"Cuánto usa cada agente."],
    ],
    voz: [
      ["contenido",20.1,53.2,10.7,5.1,"Si tu computador aguanta, aquí instalas la voz que imita la tuya."],
    ],
    contenido: [
      ["contenido",15.2,8.3,84.8,91.7,"Aquí ves los reels, imágenes e historias, y los descargas."],
    ],
    ensenar: [
      ["ensenar1",17.3,23.3,30.1,14.7,"Entra a Enseñar y elige dónde haces el proceso."],
      ["ensenar2",19,86.6,57.9,5.1,"Elige el agente, ponle nombre y empieza a grabar. La app se minimiza."],
      ["ensenar3",75.6,88.6,8.4,5.4,"Haz el proceso en tus programas y páginas. Al final pulsa Terminar en la barrita."],
      ["ensenar1",18.6,65.7,23.4,5.1,"Desde ese momento, pídesela cuando quieras."],
    ],
    calendario: [
      ["calendario",15.2,8.3,84.8,91.7,"Cada día muestra sus reuniones, seguimientos y fechas."],
    ],
    resultados: [
      ["resultadosapp",15.2,8.3,84.8,91.7,"Mensajes, respuestas, reuniones y ventas."],
    ],
    encender: [
      ["oficina",72.8,1.8,10.9,4.5,"Pulsa el interruptor para que empiecen a trabajar."],
    ],
    ordenes: [
      ["oficina",72.7,93.1,19.6,5.3,"Escríbele a la Directora qué necesitas, con tus palabras."],
      ["oficina",72.8,1.8,10.9,4.5,"La oficina debe estar encendida para que los agentes trabajen."],
    ],
    plandia: [
      ["plan",15.2,8.3,84.8,91.7,"Las metas de hoy y a qué hora se hace cada cosa."],
    ],
    navegador: [
      ["sitios",45.7,10.3,7.5,5.1,"En Mis sitios están las páginas donde pueden entrar tus agentes."],
      ["sitios",41.1,32.1,9.7,5.1,"Agrega un sitio y elige qué agentes entran."],
      ["sitio",42.8,92.3,11.4,5.1,"Escribe la dirección y qué deben hacer allí. Siempre piden permiso antes de enviar o publicar."],
    ],
    carpetas: [
      ["mipc",54.3,22.7,10.8,5.1,"En Mi PC creas carpetas y documentos dentro de la carpeta de los agentes."],
      ["mipc",79.3,22.7,17.8,5.1,"Puedes elegir otra carpeta de tu computador."],
    ],
    whatsapp: [
      ["whatsapp",17.5,36.7,13.3,5.1,"Abre tu WhatsApp dentro de la app y entra a un chat."],
      ["whatsapp",17.5,66,19.5,8.8,"Antes de usarlo, prueba el flujo escribiendo como si fueras el cliente."],
    ],
  },
  panel: {
    chat: [
      ["chats",2.3,19.5,94.3,80.5,"Aquí están tus agentes de chat y sus conversaciones."],
    ],
    ordenes: [
      ["ordenes",4.2,36.2,90.4,21.1,"Escribe lo que necesitas y pulsa enviar."],
    ],
    permisos: [
      ["permisos",32.9,48.7,1.6,2.6,"Dale solo los permisos que necesita."],
    ],
    aprobar: [
      ["aprobar",2.3,19.5,94.3,80.5,"Lee cada mensaje. Nada sale hasta que pulsas Aprobar."],
    ],
    clientes: [
      ["clientes",2.3,19.5,94.3,80.5,"Cada empresa que encontraron, y en qué paso va."],
    ],
    flujo: [
      ["flujo",2.3,45.7,94.3,42.1,"Armas el orden: qué datos pide, qué consulta y qué responde."],
    ],
    propio: [
      ["agentes",84,22,12.5,5.8,"En Agentes, elige uno o agrega otro."],
      ["agente",31.6,56.4,63,6.1,"Escribe cómo se llama, qué hace y cómo debe hacerlo."],
    ],
    opciones: [
      ["opciones",4.2,53.3,90.4,5.8,"Elige el sector y lo que quieres lograr: se encienden las opciones que sirven."],
      ["opciones2",63.7,48.7,1.6,2.6,"Después enciendes, apagas u ocultas cada una."],
    ],
    equipos: [
      ["equipos",2.3,19.5,94.3,80.5,"Aquí eliges qué computadores trabajan."],
    ],
    usuarios: [
      ["usuarios",4.2,89.6,36.4,10.4,"Invita a cada persona con el permiso que le toca."],
    ],
    oficina: [
      ["oficina3d",2.3,43.6,94.3,56.4,"Mueve los puestos, las salas y los pisos."],
    ],
    logo: [
      ["marca",52.7,36.2,43.1,22.9,"Sube el logo de tu empresa."],
    ],
    instalar: [
      ["descargar",2.3,19.5,95.5,47.8,"Descarga el instalador y ábrelo."],
    ],
    resultados: [
      ["resultados",2.3,19.5,94.3,80.5,"Mensajes, respuestas, reuniones y ventas."],
    ],
    consumo: [
      ["consumo",2.3,19.5,94.3,80.5,"Cuánto usa cada agente."],
    ],
  },
  maestro: {
    planes: [
      ["planes",2.3,12.1,94.3,87.9,"Cada plan dice cuántos computadores, usuarios y agentes trae."],
    ],
    crear: [
      ["nueva",4.2,57.8,50.2,5.8,"Escribe el nombre y elige el plan y el sector."],
    ],
  },
};
