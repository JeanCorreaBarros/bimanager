# Bi-vooManager

Abre la app con el icono **Bi-vooManager** del escritorio. El interruptor de arriba enciende y apaga al equipo.
El equipo trabaja con la app abierta y el computador encendido. Si algo se corta, al volver a abrir sigue donde quedó.

## Cómo se usa
1. Enciende la oficina. Se conecta con tu Claude (lo ves arriba) y el equipo sigue el **Plan del día**.
2. En **Por aprobar** lee, edita y aprueba. Nada se envía solo.
3. En "Listos para que los envíes", abre el correo o WhatsApp, manda el mensaje tú y pulsa **Ya lo envié**. Así se programan los seguimientos.
4. Cuando respondan, abre la ficha y anota si aceptan reunión, no les interesa o piden la baja.
5. Después de la reunión, cuenta en la ficha qué hablaron y Ventas escribe la propuesta.
6. Si un día quieres más, pulsa **Buscar 10 empresas más** en el Embudo.

## Plan del día
La Directora reparte el trabajo según tus metas: clientes nuevos, mensajes, reels y otras piezas por día, reuniones por semana y clientes ganados por mes. Se cambian en esa misma pantalla y no tocan los Ajustes.
- Con inicio a las 8:00: a las 8 prepara el contenido y busca empresas, escribe mensajes desde las 9, tú envías desde las 11 y publicas cada pieza a su hora sugerida, y cierra el día a las 17.
- El contenido sale todos los días: 3 reels y 2 piezas más (imagen, historia o galería). También busca clientes nuevos todos los días; se puede quitar en «Cambiar metas». Domingos y festivos no se envían mensajes: quedan listos para el siguiente día.
- **Clientes: nuevos y seguimiento** muestra qué hacer con cada empresa: enviar, revisar un seguimiento, contestar, contar cómo fue la reunión o preguntar por la propuesta. Los seguimientos empiezan al enviar el primer mensaje.
- Cada pieza del día trata un tema distinto, de los servicios que tienes en Ajustes. Al volver sobre un tema cambia el enfoque.
- Conoce los 19 festivos de Colombia y otras fechas (Madre, Padre, Amor y Amistad, Velitas, Black Friday, Carnaval). Prepara el saludo la víspera y, unos días antes, un reel para prepararse. Lista y temas: `servidor/contenido.js`.
- Si abres la app más tarde, se pone al día. Trabaja de lunes a viernes, salvo que marques el fin de semana.
- Si se acumulan tres días de mensajes o videos sin revisar, no prepara más hasta que los revises.
- 3 de cada 10 empresas son colegios privados y parte del contenido les habla a ellos. Si quitas «Plataforma escolar» de los servicios en Ajustes, deja de buscarlos.
- Las metas miden el avance. No aseguran ventas.

Usa tu plan de Claude (la sesión de Claude Code de este computador), nunca claves de pago. Se detiene solo al 85 % de tu límite de 5 horas o al 90 % del semanal y sigue cuando se renueva.

## Tu correo
En **Ajustes > Correo de la empresa** escribe la contraseña de tu correo y pulsa **Conectar correo**. Luego usa **Enviar prueba**.
- La contraseña se olvida al cerrar la app, salvo que marques recordarla. En ese caso Windows la guarda cifrada en este computador.
- Con el correo conectado, en Por aprobar aparece **Aprobar y enviar**. Cada correo sale solo con tu clic.
- Cada 3 minutos, con la app abierta, busca respuestas de las empresas a las que ya escribiste. No cambia nada en tu buzón.
- Si alguien pide la baja, queda excluido para siempre. Si responde otra cosa, se detienen los seguimientos.
- Si la conexión se corta a mitad de un envío, la app no lo repite: te pregunta si salió.
- Hay tres plantillas: **Marca**, **Noche** y **Carta**. La habitual se elige en Ajustes y puedes cambiarla en cada correo, con vista previa.
- WhatsApp e Instagram los envías tú a mano.

## Contenido para redes
1. El plan prepara el contenido cada día. Para algo más, usa **Pedir algo más** en **Contenido**: reel, imagen, historia o galería, con el tema que quieras.
2. En **Por aprobar** ves cada pieza, cambias textos o dibujos y lo apruebas.
3. La app crea el archivo en la carpeta `Contenido`, junto a un `.txt` con el texto de la publicación. Tarda cerca de 2 minutos y la app debe estar abierta.
4. Pulsa **Descargar** para guardarlo donde quieras. Los publicas tú. Luego pulsa **Ya lo publiqué** para llevar la cuenta.

Los videos son verticales (1080 x 1920), con voz en español y música propia. Hay tres músicas (animada, tranquila y moderna) y los cambios de escena siguen su pulso. Los textos y dibujos van en el cuadrado del centro, para que se vean completos aunque la red recorte. En Contenido, **Crear de nuevo** rehace un video con otra música o con tu voz nueva. La voz imita una grabación tuya: grábala una vez en Contenido, en «Tu voz». Lo que dice se cambia en Por aprobar. Se crean en este computador sin pagar servicios.

## Navegador, WhatsApp y procesos enseñados
Los permisos de cada agente se dan en el panel, en su ficha: carpeta, WhatsApp y enlaces. Sin permiso, no entra.
- **Navegador** es aparte de tu Chrome: inicias sesión una vez en cada sitio y la app no guarda esas claves.
- **Preparar respuesta** mira solo el chat de WhatsApp abierto y deja un texto. La lista con tus otros chats no se envía a Claude. Tú pegas y envías.
- **Enseñar** es una pantalla aparte. «En todo mi PC» minimiza la app y graba en una sola función lo que haces en tus programas, carpetas y Chrome o Edge. «Solo en el navegador de la app» graba dentro de ella.
- No se graban contraseñas, inicios de sesión, ventanas privadas, consolas ni la app de WhatsApp. Se lee con la accesibilidad de Windows, sin registrar teclas: un programa que no muestra el nombre de sus botones no se graba bien.
- Al repetir, los programas se usan en tu computador, solo los del proceso, y las páginas en tu navegador predeterminado (Chrome o Edge), con tus sesiones abiertas y la app minimizada. Solo se leen las páginas de los sitios permitidos y nunca las ventanas privadas; si hay que iniciar sesión, lo haces tú. Pide permiso para empezar y antes de guardar, enviar, publicar o borrar.
- **WhatsApp por pasos**: el flujo se arma en el panel. Pide y valida datos, consulta otra app y sugiere una imagen. «Probar el flujo» no toca tu WhatsApp.
- La app no garantiza que un sitio deje iniciar sesión en este navegador: eso lo decide cada sitio.

## Consumo de Claude
**Consumo** muestra los tokens de cada agente por tarea, día, semana, mes y año. Son tokens, no dinero.

## Tus datos
Están en `C:\Users\<usuario>\Bi-vooManager-datos`, fuera de OneDrive y de este código, con una copia al día.

## Para desarrollo
- `npm install` y `node node_modules/electron/install.js`: prepara la app.
- `npm test`: reglas, límites, permisos y cortes, sin gastar plan.
- `node pruebas/escritorio.js`: abre la app con datos temporales, la corta y comprueba que continúa.

- `npm run instalador`: crea `instalador/Bi-vooManager-Instalador.exe`.
- Versión nueva en GitHub: cambia `version` en `package.json`, guarda el cambio y sube la etiqueta `escritorio-v` con ese número (`escritorio-v1.0.1`). GitHub pasa las pruebas, crea el instalador y lo deja en Releases.
- Estos comandos se usan dentro de `apps/escritorio`.

## Instalar en otro computador
Abre el instalador y listo: crea el icono en el escritorio. Los agentes necesitan que inicies sesión en Claude Code en ese computador. Cada computador guarda sus propios datos: todavía no se comparten entre equipos. La voz que imita la tuya se instala desde Contenido, si el computador aguanta (8 GB de memoria y tarjeta NVIDIA de 4 GB). Si no, se usa una voz de Windows.

## Dónde está cada límite
- `servidor/claude.js`: solo acepta el plan de la persona. Los agentes no tienen herramientas; el Investigador solo tiene el buscador.
- `servidor/visitar.js`: el código lee páginas públicas, respeta robots.txt y no entra a redes internas.
- `servidor/herramientas.js`: qué puede guardar cada agente. Ninguna herramienta envía.
- `servidor/plan.js`: metas, horario y topes diarios.
- `servidor/escolar.js`: módulos y planes de Bi-voo Learning que pueden mencionar los agentes. Cámbialo si cambia tu web.
- `servidor/aprobacion.js`: lo que solo hacen tus botones.
- `servidor/correo.js`: envía solo textos aprobados y lee respuestas. Ningún agente lo usa.
- `servidor/plantillas.js`: diseño de los correos. No cambia el texto que apruebas.
- `servidor/videos.js` y `publico/video.js`: guion, dibujo y archivo de los videos. Nada se publica solo.
- `publico/musica.js`: música propia, pulso y volumen.
- `servidor/voz.js` y `servidor/chatterbox.py`: narración con Chatterbox latino (Resemble AI, licencia MIT), en `Bi-vooManager-datos\voz`, sin internet. Solo imita `mi-voz.wav`, guardada con tu permiso.
- `servidor/instalar-voz.js`: descarga la voz de sus sitios oficiales y comprueba la huella de los modelos.
- `servidor/procesos.js`, `servidor/computador.js` y `servidor/pc-windows.ps1`: grabar y repetir procesos del computador, y qué programas están prohibidos.
- `servidor/almacen.js`: la base impide enviar sin aprobar, borrar exclusiones o pasar del tope de empresas.

## Historias y diseños

- Cada reel cuenta una historia de ejemplo: gancho, problema que crece, giro, lo que hace Bi-voo y resultado. Hay 9 maneras de contarla y rotan. La publicación termina con «Historia de ejemplo.» porque no son casos reales.
- Hay 31 figuras animadas más 6 festivas. Las usadas en las últimas piezas descansan y ninguna se repite dentro de una misma pieza.
- Colores, fondo, entrada de las palabras, composición y transiciones cambian de una pieza a otra. «Otro diseño y otras figuras», en Por aprobar, los cambia sin tocar el texto.
