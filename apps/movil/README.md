# App móvil

Por construir. Será como la de escritorio, pero para el celular:

- **La oficina en vivo:** los mismos agentes, con lo que hace cada uno y su actividad.
- **El mismo acceso:** ID de la empresa, correo y contraseña. Se conecta al panel de la empresa y respeta los permisos de cada usuario.
- **Decidir desde el celular:** dar órdenes, aprobar o rechazar, y ver clientes y resultados.
- **El mismo bloqueo:** si la empresa se desactiva, deja de funcionar.

## Regla fija: solo para clientes con empresa
- Entra únicamente quien ya tiene un usuario en una empresa activa. La app no tiene registro ni botón para crear empresas.
- Desde la app no se llega al panel maestro, ni siquiera con el usuario maestro: ese usuario solo ve su propia empresa.
- Las empresas se crean únicamente en el panel maestro de la web.

El servidor lo impide y las pruebas lo revisan; no depende de esconder botones en la app.

## De dónde salen los datos
Los agentes trabajan en el computador. La app de escritorio envía su actividad al panel y la móvil la muestra. Las llamadas están en [`docs/conexion.md`](../../docs/conexion.md).
