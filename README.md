# bimanager

Bi-vooManager: un equipo de agentes que ayuda a conseguir reuniones y a crear contenido. Se dirige desde un panel web y trabaja en el computador de cada empresa. Nada se envía ni se publica sin la aprobación de una persona.

**[Descargar la app para Windows](https://github.com/JeanCorreaBarros/bimanager/releases/latest/download/Bi-vooManager-Instalador.exe)** (Windows 10 y 11 de 64 bits)

## Qué hay aquí

| Carpeta | Qué es | Estado |
|---|---|---|
| [`apps/panel`](apps/panel) | Panel web: empresas, usuarios, permisos, órdenes y aprobaciones. Next.js, Tailwind y PostgreSQL. | Funciona. Falta desplegarlo. |
| [`apps/escritorio`](apps/escritorio) | App de Windows donde trabajan los agentes. Electron. | Funciona. Se conecta al panel cuando se le pone su dirección. |
| [`apps/movil`](apps/movil) | App para el celular. | Por construir. |
| [`docs`](docs) | Cómo encajan las partes y cómo se conectan. | |

Cada app tiene sus propias dependencias, pruebas y versión. Se puede cambiar o subir una sin tocar las demás. Las apps solo se comunican por la conexión descrita en [`docs/conexion.md`](docs/conexion.md): ninguna usa archivos de otra.

## Trabajar en una app

Entra en su carpeta y usa sus comandos:

| | Escritorio | Panel |
|---|---|---|
| Preparar | `npm install` | `npm install` y `npm run build` |
| Abrir | `npm run app` | `npm run prueba` (datos ficticios) |
| Probar | `npm test` | `npm test` |
| Publicar | etiqueta `escritorio-v1.0.1` | [guía de EasyPanel](apps/panel/DESPLEGAR.md) |

GitHub prueba cada app en cada cambio. Las claves, los datos de clientes y el contenido creado nunca se suben.
