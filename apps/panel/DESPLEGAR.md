# Subir el panel a EasyPanel (Hostinger)

Necesitas tu EasyPanel, una dirección para el panel (por ejemplo `panel.bi-voo.com`) y este código en GitHub.

## 1. La dirección
En el lugar donde administras tu dominio, crea un registro **A** con el nombre `panel` que apunte a la IP de tu servidor de Hostinger.

## 2. La base de datos
1. En EasyPanel crea un proyecto, por ejemplo `bivoo`.
2. **New Service > Postgres**, con el nombre `base`.
3. En **Credentials** copia la dirección interna (*internal connection URL*). No uses **Expose**: la base debe quedar privada.

## 3. El panel
1. En el mismo proyecto: **New Service > App**, con el nombre `panel`.
2. **Source > GitHub**: repositorio `JeanCorreaBarros/bimanager`, rama `main`, **Build Path** `/apps/panel`.
3. **Build**: elige **Dockerfile** y deja la ruta `Dockerfile`.
4. **Environment**: escribe estos valores. Están explicados en `.env.ejemplo`.

   ```
   DATABASE_URL=la dirección interna del paso 2
   PANEL_URL=https://panel.bi-voo.com
   CODIGO_INICIAL=un texto secreto tuyo de 16 caracteres o más
   CLAVE_SECRETA=otro texto secreto tuyo, de 32 caracteres o más. Cifra las claves de IA de las empresas; no lo cambies después
   HORAS_SIN_INTERNET=24
   ```

5. **Domains**: agrega `panel.bi-voo.com`, con HTTPS y puerto **3000**. Márcalo como principal.
6. Pulsa **Deploy** y espera a que termine.

Escribe las contraseñas solo en EasyPanel, nunca en GitHub ni por chat.

## 4. La primera entrada
1. Abre `https://panel.bi-voo.com`. La primera vez aparece **Configurar el panel**. Hazlo apenas termine el despliegue.
2. Escribe el código inicial y crea tu empresa y tu usuario maestro.
3. Anota el ID que aparece: se usa para entrar al panel y a la app. Esa pantalla no vuelve a funcionar.

## 5. Correos de invitación (opcional)
Agrega en **Environment** los datos `SMTP_...` de un correo de tu empresa y pulsa **Deploy**. Sin esto, el panel te muestra un enlace para que tú se lo mandes a cada persona, y nadie puede recuperar su contraseña por su cuenta.

## 6. Copias de seguridad
En el servicio `base`, abre **Backups** y programa una copia diaria. Antes hay que agregar un lugar de almacenamiento en los ajustes del servidor. Haz una copia a mano y prueba a restaurarla en una base aparte antes de confiar en ella.

## Actualizar
Sube el código nuevo a GitHub y pulsa **Deploy**. Las tablas que falten se crean solas y los datos se conservan.

## Si algo falla
- **La página no abre:** revisa que el puerto del dominio sea 3000 y que la dirección ya apunte a tu servidor.
- **`/api/salud` responde `ok: false`:** el panel no llega a la base. Revisa `DATABASE_URL`.
- **«Primero escribe CODIGO_INICIAL»:** falta ese valor o tiene menos de 16 caracteres.

## Probar en tu computador
- `npm run prueba`: abre `http://localhost:4180` con datos ficticios. Antes, `npm install` y `npm run build`.
- `docker compose up -d --build`: la misma versión que irá a EasyPanel, en `http://localhost:4181`.
- `npm test`: reglas y permisos. `node pruebas/conexion.mjs`: simula la app de escritorio.
