# Conexión con el panel

Todas las llamadas son `POST https://<panel>/api/app/<acción>` con JSON. Salvo `entrar`, llevan `Authorization: Bearer <llave>`. Los formatos exactos están en `apps/panel/app/api/app/[accion]/route.js`.

| Acción | Quién | Para qué |
|---|---|---|
| `entrar` | Cualquiera | ID de empresa, correo, contraseña, `marca` del aparato, nombre del equipo y `tipo` (`escritorio` o `movil`). Devuelve la `llave`, si le toca trabajar y `validoHasta`. |
| `latido` | Todos | Cada minuto. Informa si Claude, correo y voz están conectados. Devuelve si sigue activa, si trabaja y cuántas órdenes esperan. |
| `tomar` | El que trabaja | Entrega una orden. Si se cortó, devuelve la misma. |
| `terminar` | El que trabaja | Resultado de la orden: `hecha` o `fallo`. |
| `sincronizar` | El que trabaja | Sube clientes, piezas por aprobar, el resumen del día, el estado de cada agente y la actividad. No cambia lo ya decidido. |
| `aprobadas` | El que trabaja | Lo que una persona aprobó y falta por enviar. |
| `enviada` | El que trabaja | Avisa que ya se envió algo aprobado. |
| `oficina` | Todos | La oficina en vivo: agentes, qué hace cada uno, actividad y resumen del día. |
| `clientes`, `piezas`, `ordenes` | Todos | Las listas de la empresa. |
| `ordenar`, `cancelar` | Dueño y Equipo | Dar una orden o cancelar una que espera. |
| `decidir` | Dueño y Equipo | Aprobar o rechazar. Envía en `leido` el texto que vio la persona: si cambió, no se aprueba. |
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

Para comprobar la conexión: `node pruebas/conexion.mjs`, dentro de `apps/panel`, con el panel de prueba abierto.
