// Correos del propio panel: solo invitaciones y cambio de contraseña. Nunca escribe a clientes.
import { urlPanel } from './sesion.js';
export const hayCorreo = () => !!(process.env.SMTP_SERVIDOR && process.env.SMTP_USUARIO && process.env.SMTP_CLAVE);
export const enlaceDe = (llave) => `${urlPanel()}/invitacion/${llave}`;
export async function enviarEnlace(d, motivo) {
  if (!hayCorreo()) return false;
  try {
    const { default: nm } = await import('nodemailer'), puerto = Number(process.env.SMTP_PUERTO) || 465;
    const t = nm.createTransport({ host: process.env.SMTP_SERVIDOR, port: puerto, secure: puerto === 465, requireTLS: puerto !== 465, auth: { user: process.env.SMTP_USUARIO, pass: process.env.SMTP_CLAVE }, connectionTimeout: 10000, socketTimeout: 15000 });
    await t.sendMail({ from: { name: 'Bi-vooManager', address: process.env.SMTP_DESDE || process.env.SMTP_USUARIO }, to: { name: d.nombre, address: d.correo }, subject: motivo === 'invitar' ? `Tu acceso a ${d.empresa}` : 'Crea una contraseña nueva',
      text: `Hola, ${d.nombre}.\n\n${motivo === 'invitar' ? `Te invitaron a entrar a ${d.empresa} en Bi-vooManager.` : 'Pediste cambiar tu contraseña. Si no fuiste tú, ignora este correo.'}\n\nCrea tu contraseña aquí:\n${enlaceDe(d.llave)}\n\nEl ID de tu empresa es ${d.codigo}. El enlace vence en 7 días y sirve una sola vez.` });
    return true;
  } catch (e) { console.error('Correo del panel:', e.message); return false; }
}
/** Si el correo no salió, muestra el enlace para que lo entregue quien invitó. */
export async function resultado(d, extra = {}) {
  const salio = await enviarEnlace(d, 'invitar');
  return { ...extra, nota: salio ? `Le enviamos la invitación a ${d.correo}.` : `Entrégale este enlace a ${d.nombre}. Vence en 7 días y sirve una sola vez.`, enlace: salio ? undefined : enlaceDe(d.llave) };
}
