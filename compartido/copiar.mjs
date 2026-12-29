// Copia la oficina a cada app. Se edita solo en compartido/oficina; las copias se suben para que cada app se construya por separado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), de = path.join(aqui, 'oficina');
export const DESTINOS = ['apps/panel/public/oficina', 'apps/escritorio/publico/oficina'].map((d) => path.join(aqui, '..', d));
export const archivos = () => fs.readdirSync(de, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => path.relative(de, path.join(x.parentPath, x.name)).replace(/\\/g, '/')).sort();
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) for (const d of DESTINOS) { fs.rmSync(d, { recursive: true, force: true }); fs.cpSync(de, d, { recursive: true }); console.log('Copiada en', path.relative(path.join(aqui, '..'), d)); }
