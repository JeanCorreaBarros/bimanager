/** El instalador que se ofrece y su versión, leída de a dónde lleva el enlace de GitHub. Así nunca dice una versión distinta de la que se descarga. */
export const INSTALADOR = () => process.env.INSTALADOR_URL || 'https://github.com/JeanCorreaBarros/bimanager/releases/latest/download/Bi-vooManager-Instalador.exe';
export const versionDe = (destino) => /\/releases\/download\/(?:escritorio-)?v(\d+\.\d+\.\d+)\//.exec(destino || '')?.[1] || null;
let guardada = { version: null, hasta: 0 };
/** La versión, o null si no se pudo saber. Se pregunta como mucho cada dos minutos. */
export async function versionInstalador() {
  if (Date.now() < guardada.hasta) return guardada.version;
  let version = versionDe(INSTALADOR());
  if (!version) try { version = versionDe((await fetch(INSTALADOR(), { method: 'HEAD', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(3000) })).headers.get('location')); } catch { version = guardada.version; }
  guardada = { version, hasta: Date.now() + 120000 }; return version;
}
