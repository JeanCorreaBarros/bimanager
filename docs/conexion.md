# Conexión con el panel

Todas las llamadas son `POST https://<panel>/api/app/<acción>` con JSON. Salvo `entrar`, llevan `Authorization: Bearer <llave>`. Los formatos exactos están en `apps/panel/app/api/app/[accion]/route.js`.

| Acción | Quién | Para qué |
|---|---|---|
| `entrar` | Cualquiera | ID de empresa, correo, contraseña, `marca` del aparato, nombre del equipo y `tipo` (`escritorio` o `movil`). Devuelve la `llave`, si le toca trabajar y `validoHasta`. |
| `latido` | Todos | Cada minuto. Informa si Claude, correo y voz están conectados. Devuelve si sigue activa, si trabaja, cuántas órdenes esperan, las metas de la empresa (`trabajo`) y quién entró (`persona`). |
| `tomar` | El que trabaja | Entrega una orden. Si se cortó, devuelve la misma. |
| `terminar` | El que trabaja | Resultado de la orden: `hecha` o `fallo`. |
| `sincronizar` | El que trabaja | Sube clientes, piezas por aprobar, el resumen del día, el estado de cada agente y la actividad. No cambia lo ya decidido. En `retiradas` van las piezas que ya no esperan a nadie. |
| `aprobadas` | El que trabaja | `piezas`: lo que una persona aprobó y falta por enviar. `rechazadas`: lo que se rechazó. `esperan`: lo que sigue sin decidir. |
| `enviada` | El que trabaja | Avisa que ya se envió algo aprobado. |
| `diseno` | Todos | La oficina virtual y el equipo que se armaron en el panel, con los permisos, funciones y flujo de WhatsApp de cada agente y las conexiones sin su clave. `latido` trae en `diseno` su versión: solo se pide si cambió. |
| `informes` | Todos | Lo que entregaron los agentes propios. |
| `oficina` | Todos | La oficina en vivo: agentes, qué hace cada uno, actividad y resumen del día. |
| `clientes`, `piezas`, `ordenes` | Todos | Las listas de la empresa. |
| `ordenar`, `cancelar` | Dueño y Equipo | Dar una orden o cancelar una que espera. |
| `decidir` | Dueño y Equipo | Aprobar o rechazar. Envía en `leido` el texto que vio la persona: si cambió, no se aprueba. |
| `aprender` | Dueño | Guarda una función enseñada. Sus pasos llevan `sitio`: un dominio, o `pc:<programa>`. |
| `sitio` | Dueño | Da, cambia o quita el acceso de los agentes a una página. |
| `claveia` | El que trabaja | La clave de Claude de la empresa, si se puso en el panel. |
| `conexiones` | El que trabaja | Las claves de las conexiones de WhatsApp. Se piden en el momento y no se guardan. |
| `salir` | Todos | Cierra la sesión y devuelve las órdenes a la fila. |

## El celular
Entra con `tipo: "movil"`. Ve lo mismo que el panel y puede ordenar y decidir según el tipo de usuario. Nunca trabaja: lo impide la base de datos.

Es solo para clientes con empresa. Aquí no hay, ni debe haber, acciones para ver o crear empresas: eso se hace únicamente en el panel maestro de la web. La llave de una app no abre la web.

## Respuestas que la app debe respetar
- **403 con `bloqueada: true`:** la empresa está desactivada. Detener los agentes y mostrar la pantalla de bloqueo. Al reactivarla, la misma llave vuelve a servir.
- **401:** la llave ya no vale. Pedir la contraseña otra vez.
- **403 sin `bloqueada`:** ese computador o usuario solo consulta.
- **429:** demasiados intentos. Esperar 15 minutos.
- **Sin internet:** se puede seguir hasta `validoHasta`. Después, bloquear hasta volver a confirmar.

## Cómo lo hace la app de escritorio
- La dirección del panel está en `panel`, dentro de `apps/escritorio/package.json`. Vacía, la app funciona sola. En desarrollo se puede usar `BIVOO_PANEL`.
- `servidor/puerta.js` decide si la oficina se abre. Sin permiso del panel no se abre ni la base de datos.
- `servidor/enlace.js` lleva el avance y trae órdenes y aprobaciones. Una aprobación se envía una sola vez, con el texto aprobado y los límites de la app.
- Cada número que sube lleva la marca de su base (`marca-12`): dos computadores de una empresa no se confunden.
- Un computador pertenece a una sola empresa. Los datos que ya tenía se copian al panel solo si la persona acepta.
- Las empresas que no son la del dueño del sistema no pueden usar su cuenta de Claude.

Para comprobar la conexión: `node pruebas/conexion.mjs`, dentro de `apps/panel`, con el panel de prueba abierto.
