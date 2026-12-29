// Deja en oficina/three.js solo las partes de three.js que se usan. Correr al cambiar los import o la versión.
import { build } from 'esbuild';
import fs from 'node:fs';
const usa = new Set(['oficina/escena.js', 'oficina/oficina.js'].flatMap((f) => fs.readFileSync(f, 'utf8').match(/import \{([^}]+)\} from '\.\/three\.js'/)[1].split(',').map((x) => x.trim())));
await build({ stdin: { contents: `export { ${[...usa].sort().join(', ')} } from 'three';`, resolveDir: '.' }, bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none', banner: { js: '/* three.js 0.188.0, licencia MIT. Ver three-LICENCIA.txt */' }, outfile: 'oficina/three.js' });
fs.copyFileSync('node_modules/three/LICENSE', 'oficina/three-LICENCIA.txt'); console.log(Math.round(fs.statSync('oficina/three.js').size / 1024), 'KB');
