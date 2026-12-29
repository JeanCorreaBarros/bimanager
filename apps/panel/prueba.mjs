// Abre el panel en este computador con datos ficticios. Los guarda fuera de OneDrive.
import { spawn } from 'node:child_process'; import os from 'node:os'; import path from 'node:path';
const puerto = process.env.PORT || '4180', env = { ...process.env, PANEL_PRUEBA: '1', PANEL_SEMILLA: '1', PANEL_PRUEBA_CARPETA: process.env.PANEL_PRUEBA_CARPETA || path.join(os.homedir(), 'Bi-vooManager-panel-prueba'), PANEL_URL: `http://localhost:${puerto}`, TZ: 'America/Bogota' };
delete env.DATABASE_URL;
spawn(process.execPath, [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-H', '127.0.0.1', '-p', puerto], { env, stdio: 'inherit', cwd: import.meta.dirname }).on('exit', (c) => process.exit(c ?? 1));
