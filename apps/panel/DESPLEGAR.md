# Subir el panel a EasyPanel (Hostinger)

Necesitas tu EasyPanel, una dirección para el panel (por ejemplo `panel.bi-voo.com`) y este código en GitHub.

## 1. Construir el panel en GitHub
Así el servidor no gasta memoria construyendo: solo descarga el panel listo.
1. En GitHub abre el repositorio y entra a **Actions > Publicar panel > Run workflow**. Tarda unos minutos.
2. La primera vez, en tu perfil de GitHub abre **Packages > bimanager-panel > Package settings > Change visibility** y elige **Public**. Contiene el mismo código del repositorio, sin claves ni datos.

## 2. La dirección
En el lugar donde administras tu dominio, crea un registro **A** con el nombre `panel` que apunte a la IP de tu servidor de Hostinger.

## 3. La base de datos y el panel
La licencia gratuita de EasyPanel permite 3 proyectos. Si ya los usas, agrega estos servicios a uno que tengas: no cambian los demás.

1. **Servicio > Postgres**, con el nombre `bimanager-base`. En **Credenciales** copia la dirección interna (*internal connection URL*). No la expongas: la base debe quedar privada.
2. **Servicio > App**, con el nombre `bimanager-panel`.
3. **Fuente > Docker Image**: `ghcr.io/jeancorreabarros/bimanager-panel:latest`, sin usuario ni contraseña.
4. **Entorno**: escribe estos valores. Están explicados en `.env.ejemplo`.

   ```
   DATABASE_URL=la dirección interna del paso 1
   PANEL_URL=https://panel.bi-voo.com
   MAESTRO_CORREO=tu correo
   MAESTRO_CLAVE=una contraseña inicial de 10 caracteres o más
   CLAVE_SECRETA=un texto secreto tuyo, de 32 caracteres o más. Cifra las claves de IA de las empresas; no lo cambies después
   HORAS_SIN_INTERNET=24
   ```

5. **Dominios**: agrega `panel.bi-voo.com`, con HTTPS y puerto **3000**. Márcalo como principal.
6. Pulsa **Implementar** y abre `https://panel.bi-voo.com/api/salud`: debe decir `{"ok":true}`.

Escribe las contraseñas solo en EasyPanel, nunca en GitHub ni por chat.

## 4. La primera entrada
1. Abre `https://panel.bi-voo.com/master` y entra con tu correo y contraseña inicial. Esa entrada es solo tuya.
2. Entra a **Mi perfil** y cambia la contraseña. Desde ahí vale la nueva: la de EasyPanel ya no sirve, aunque vuelvas a implementar. Puedes borrar `MAESTRO_CLAVE`.
3. Las empresas se crean solo en el panel maestro. Cada persona entra en `https://panel.bi-voo.com` con el ID, el correo y la contraseña de su empresa.
4. En el panel maestro está también el ID de tu propia empresa: con él entras a la app.

## 5. Correos de invitación (opcional)
Agrega en **Environment** los datos `SMTP_...` de un correo de tu empresa y pulsa **Deploy**. Sin esto, el panel te muestra un enlace para que tú se lo mandes a cada persona, y nadie puede recuperar su contraseña por su cuenta.

## 6. Copias de seguridad
En el servicio `bimanager-base`, abre **Backups** y programa una copia diaria. Antes hay que agregar un lugar de almacenamiento en los ajustes del servidor. Haz una copia a mano y prueba a restaurarla en una base aparte antes de confiar en ella.

## Actualizar
Sube el código nuevo a GitHub, ejecuta **Publicar panel** y luego pulsa **Implementar** en `bimanager-panel`. Las tablas que falten se crean solas y los datos se conservan.

## Si algo falla
- **La página no abre:** revisa que el puerto del dominio sea 3000 y que la dirección ya apunte a tu servidor.
- **`/api/salud` responde `ok: false`:** el panel no llega a la base. Revisa `DATABASE_URL`.
- **«Falta la cuenta maestra»:** falta `MAESTRO_CORREO` o `MAESTRO_CLAVE`.

## Probar en tu computador
- `npm run prueba`: abre `http://localhost:4180` con datos ficticios. Antes, `npm install` y `npm run build`.
- `docker compose up -d --build`: la misma versión que irá a EasyPanel, en `http://localhost:4181`.
- `npm test`: reglas y permisos. `node pruebas/conexion.mjs`: simula la app de escritorio.
