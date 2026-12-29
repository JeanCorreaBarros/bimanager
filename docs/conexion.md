# Conexión con el panel

Todas las llamadas son `POST https://<panel>/api/app/<acción>` con JSON. Salvo `entrar`, llevan `Authorization: Bearer <llave>`. Los formatos exactos están en `apps/panel/app/api/app/[accion]/route.js`.

| Acción | Quién | Para qué |
|---|---|---|
| `entrar` | Cualquiera | ID de empresa, correo, contraseña, `marca` del computador y nombre del equipo. Devuelve la `llave`, si le toca trabajar y `validoHasta`. |
| `latido` | Todos | Cada minuto. Informa si Claude, correo y voz están conectados. Devuelve si sigue activa, si trabaja y cuántas órdenes esperan. |
| `tomar` | El que trabaja | Entrega una orden. Si se cortó, devuelve la misma. |
| `terminar` | El que trabaja | Resultado de la orden: `hecha` o `fallo`. |
| `sincronizar` | El que trabaja | Sube clientes, piezas por aprobar y el resumen del día. No cambia lo ya decidido. |
| `aprobadas` | El que trabaja | Lo que una persona aprobó y falta por enviar. |
| `enviada` | El que trabaja | Avisa que ya se envió algo aprobado. |
| `salir` | Todos | Cierra la sesión y devuelve las órdenes a la fila. |

## Respuestas que la app debe respetar
- **403 con `bloqueada: true`:** la empresa está desactivada. Detener los agentes y mostrar la pantalla de bloqueo. Al reactivarla, la misma llave vuelve a servir.
- **401:** la llave ya no vale. Pedir la contraseña otra vez.
- **403 sin `bloqueada`:** ese computador o usuario solo consulta.
- **429:** demasiados intentos. Esperar 15 minutos.
- **Sin internet:** se puede seguir hasta `validoHasta`. Después, bloquear hasta volver a confirmar.

Para comprobar la conexión: `node pruebas/conexion.mjs`, dentro de `apps/panel`, con el panel de prueba abierto.
