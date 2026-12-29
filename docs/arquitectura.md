# Cómo encajan las partes

```
  Panel web (EasyPanel) ── PostgreSQL
        │  decide quién entra y guarda órdenes, clientes y aprobaciones
        │
        ├── App de escritorio   los agentes trabajan aquí, con el Claude de cada empresa
        └── App móvil           por construir
```

## Quién hace qué
- **El panel manda.** Guarda empresas, usuarios, permisos, órdenes y aprobaciones. Es el único que habla con la base de datos.
- **La app de escritorio trabaja.** Pide órdenes, las hace y devuelve el resultado. En cada empresa trabaja un solo computador; los demás consultan.
- **La oficina en 3D** es una sola, en `compartido/oficina`. Se edita solo ahí y `node compartido/copiar.mjs` la copia al panel y a la app. Una oficina es `{ pisos: [...] }`: cada piso tiene medidas, salas y muebles, y se une a los demás con escalera o ascensor.
- **El panel es el dueño del diseño y del equipo.** La app los recibe. Los nueve agentes de siempre conservan su función; los propios solo entregan informes.
- **Usuarios activos:** cada sesión avisa mientras está a la vista. Sin señal en 2 minutos, el usuario figura inactivo.
- **La app móvil** mostrará la misma oficina en vivo y permitirá ordenar y aprobar. No ejecuta agentes: muestra lo que la app de escritorio envía al panel.

## Reglas que se cumplen en todas las partes
- Nada sale sin aprobación. En el panel lo impide la propia base de datos, además del código.
- Quien pide la baja queda excluido para siempre.
- Una empresa nunca ve datos de otra. El usuario maestro ve el estado de cada empresa, no sus clientes ni mensajes.
- Las claves de Claude y del correo quedan cifradas en el computador donde se escriben. El panel solo sabe si están conectadas.
- La cuenta de Claude del dueño del sistema solo sirve para su propia empresa. Las demás usan su propia clave.

## Planes, opciones y guía
- Una opción pasa por tres pasos: el plan y los extras del maestro la permiten, la empresa la enciende y luego elige en qué app se ve. Cada paso solo puede quitar, nunca dar algo que el anterior no permite. La lista está en `compartido/oficina/guia.js`.
- La documentación sale de ese mismo archivo y de los datos de la empresa: cambia sola con el plan, las opciones y los agentes. La app documenta solo la app, y el panel solo el panel. Las fotos y los recorridos están en `recorridos.js`, separados igual.
- El consumo de Claude se anota en cada computador y el panel suma los totales.

## Agentes de chat
Cada uno tiene un ID `ch_…`, un enlace y un código para la web. El manual por tipo de sitio está en el panel, en Chats. Solo aparece en los sitios autorizados.
- Las preguntas rápidas se contestan al instante con el texto que escribió la empresa.
- Lo demás lo redacta el agente en un computador encendido y espera a que una persona pulse Enviar. La base de datos no acepta una respuesta enviada sin esa persona.
- Las conversaciones se borran a los 90 días.

## Para crecer
- **App nueva:** su carpeta en `apps/`, con sus dependencias y pruebas, conectada como dice `conexion.md`. Se agrega su trabajo a `.github/workflows/pruebas.yml`.
- **Código compartido:** solo cuando dos apps lo necesiten de verdad, en `paquetes/`.
- **Cambios en la conexión:** agregar campos opcionales no rompe las apps ya instaladas. Quitar o renombrar uno sí: primero se actualizan las apps.
- **Más tráfico:** el panel guarda las sesiones en la base, así que se pueden abrir varias copias en EasyPanel.
