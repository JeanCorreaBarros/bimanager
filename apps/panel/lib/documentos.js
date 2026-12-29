// Documentos que un agente de chat puede consultar. Solo se guarda su texto, partido en trozos: el archivo original no se queda.
import { inflateRawSync } from 'node:zlib';
import { q, tx } from './db.js';
import { Aviso } from './seguridad.js';
import { anotar, exigir } from './negocio.js';
import { exigirPlan, planDe } from './planes.js';
export const TIPOS = '.pdf,.docx,.txt,.md,.csv';
const PESO = 5e6, LETRAS = 400000, MAXIMO = 20, CABE = 8000;

/** Saca un archivo de un .docx (que es un zip). Con tope, para que un archivo tramposo no llene la memoria. */
function deZip(b, busca) {
  let f = b.length - 22; while (f >= 0 && b.readUInt32LE(f) !== 0x06054b50) f--; if (f < 0) return null;
  for (let i = b.readUInt32LE(f + 16), k = b.readUInt16LE(f + 10); k > 0 && b.readUInt32LE(i) === 0x02014b50; k--) {
    const nombre = b.readUInt16LE(i + 28), extra = b.readUInt16LE(i + 30), nota = b.readUInt16LE(i + 32);
    if (b.toString('utf8', i + 46, i + 46 + nombre) === busca) { const l = b.readUInt32LE(i + 42), d = l + 30 + b.readUInt16LE(l + 26) + b.readUInt16LE(l + 28), x = b.subarray(d, d + b.readUInt32LE(i + 20)); return b.readUInt16LE(i + 10) === 0 ? x : inflateRawSync(x, { maxOutputLength: 3e7 }); }
    i += 46 + nombre + extra + nota;
  }
  return null;
}
const SIGNO = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const deWord = (b) => { const x = deZip(b, 'word/document.xml'); if (!x) throw new Error('sin texto'); return x.toString('utf8').replace(/<w:tab\/>/g, '\t').replace(/<\/w:tc>/g, ' | ').replace(/<w:br[^>]*>|<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (y, n) => SIGNO[n] || y); };
async function dePdf(b) { const { extractText, getDocumentProxy } = await import('unpdf'), d = await getDocumentProxy(new Uint8Array(b)); if (d.numPages > 300) throw new Aviso('El PDF va hasta 300 páginas. Pártelo en varios.'); return (await extractText(d, { mergePages: false })).text.join('\n\n'); }
/** Texto limpio de un documento, o un aviso claro. */
export async function leerDocumento(nombre, b) {
  if (!b.length) throw new Aviso('Elige un documento.'); if (b.length > PESO) throw new Aviso('El documento puede pesar hasta 5 MB.'); const t = /\.(pdf|docx|txt|md|csv)$/i.exec(nombre)?.[1].toLowerCase(); if (!t) throw new Aviso('Sube un PDF, un Word (.docx) o un archivo de texto (.txt, .md o .csv).');
  let x; try { x = t === 'pdf' ? await dePdf(b) : t === 'docx' ? deWord(b) : new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(b); } catch (e) { if (e instanceof Aviso) throw e; if (!['pdf', 'docx'].includes(t)) x = new TextDecoder('windows-1252').decode(b); else throw new Aviso('No se pudo leer ese documento. Revisa que abra bien y que no tenga clave.'); }
  x = x.replace(/\0/g, '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (x.length < 20) throw new Aviso('Ese documento no trae texto. Si es un escaneo o una foto, súbelo como texto.'); if (x.length > LETRAS) throw new Aviso('El documento es muy largo. Pártelo en varios.'); return x;
}
/** Parte por párrafos, sin pasar de unas 900 letras. Lo que no cabe se corta en una frase o un espacio. */
export function trocear(texto, tope = 900) {
  const l = []; let a = ''; const sacar = () => { if (a.trim()) l.push(a.trim()); a = ''; };
  for (let p of texto.split(/\n{2,}|\n(?=[A-ZÁÉÍÓÚÑ0-9#])/)) { while (p.length > tope) { sacar(); const c = p.slice(0, tope), i = Math.max(c.lastIndexOf('. ') + 1, c.lastIndexOf('\n')), k = i > tope / 2 ? i : c.lastIndexOf(' ') > 0 ? c.lastIndexOf(' ') : tope; l.push(p.slice(0, k).trim()); p = p.slice(k).trim(); } if (a.length + p.length + 1 > tope) sacar(); a += (a ? '\n' : '') + p; }
  sacar(); return l;
}
const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const documentos = (yo, clave) => { exigir(yo, 'ver'); return q('SELECT id,nombre,letras,creado FROM documento WHERE empresa_id=$1 AND clave=$2 ORDER BY creado', [yo.empresa_id, clave]); };
export async function guardarDocumento(yo, clave, nombre, datos) {
  exigir(yo, 'administrar'); exigirPlan(await planDe(yo.empresa_id), 'chat'); nombre = String(nombre || '').replace(/[\p{C}/\\]/gu, ' ').trim().slice(-120); const texto = await leerDocumento(nombre, datos), partes = trocear(texto);
  return tx(async (x) => {
    if (!(await x('SELECT 1 FROM chat WHERE empresa_id=$1 AND clave=$2 FOR UPDATE', [yo.empresa_id, clave])).length) throw new Aviso('Ese chat no existe.', 404);
    // Subir otra vez el mismo nombre lo reemplaza: así se actualiza una lista de precios.
    const cambio = (await x('DELETE FROM documento WHERE empresa_id=$1 AND clave=$2 AND nombre=$3 RETURNING id', [yo.empresa_id, clave, nombre])).length > 0; if ((await x('SELECT count(*)::int n FROM documento WHERE empresa_id=$1 AND clave=$2', [yo.empresa_id, clave]))[0].n >= MAXIMO) throw new Aviso(`Cada chat guarda hasta ${MAXIMO} documentos. Quita uno primero.`);
    const [{ id }] = await x('INSERT INTO documento(empresa_id,clave,nombre,letras) VALUES($1,$2,$3,$4) RETURNING id', [yo.empresa_id, clave, nombre, texto.length]);
    await x("INSERT INTO documento_trozo(documento_id,n,texto,busca) SELECT $1,t.n,t.a,to_tsvector('spanish',t.b) FROM unnest($2::int[],$3::text[],$4::text[]) t(n,a,b)", [id, partes.map((_, i) => i), partes, partes.map((p) => llano(`${nombre} ${p}`))]);
    await anotar(x, yo.empresa_id, yo.nombre, cambio ? 'Actualizó un documento del chat' : 'Subió un documento al chat'); return { cambio };
  });
}
export async function quitarDocumento(yo, id) { exigir(yo, 'administrar'); if (!(await q('DELETE FROM documento WHERE id::text=$1 AND empresa_id=$2 RETURNING id', [String(id), yo.empresa_id])).length) throw new Aviso('Ese documento ya no está.', 404); }
/** Lo que sirve para responder. Si todo cabe, va todo; si no, los trozos que más se parecen a la pregunta. */
export async function buscarEnDocumentos(empresa, clave, pregunta, x = q) {
  const [{ n }] = await x('SELECT COALESCE(sum(letras),0)::int n FROM documento WHERE empresa_id=$1 AND clave=$2', [empresa, clave]); if (!n) return '';
  const de = 'FROM documento_trozo t JOIN documento d ON d.id=t.documento_id WHERE d.empresa_id=$1 AND d.clave=$2', palabras = [...new Set(llano(pregunta).match(/[a-z0-9]{2,}/g) || [])].slice(0, 60); let l;
  if (n <= CABE) l = await x(`SELECT d.nombre,t.n,t.texto ${de} ORDER BY d.creado,t.n`, [empresa, clave]);
  else { if (!palabras.length) return ''; l = await x(`SELECT d.nombre,t.n,t.texto ${de} AND t.busca @@ to_tsquery('spanish',$3) ORDER BY ts_rank_cd(t.busca,to_tsquery('spanish',$3),1) DESC,t.n LIMIT 8`, [empresa, clave, palabras.join(' | ')]); }
  let total = 0; l = l.filter((t) => (total += t.texto.length) <= CABE); return l.map((t) => `[${t.nombre}]\n${t.texto}`).join('\n\n');
}
