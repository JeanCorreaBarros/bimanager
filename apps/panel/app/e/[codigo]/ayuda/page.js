import { diseno, funciones } from '../../../../lib/diseno.js';
import { equipos } from '../../../../lib/negocio.js';
import { planDe, resumenPlan, usa } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Guia } from '../../../guia';
import { Cabecera } from '../../../ui';
export const metadata = { title: 'Guía de uso' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), [d, f, k, plan] = await Promise.all([diseno(yo), funciones(yo), equipos(yo), planDe(yo.empresa_id)]);
  const agentes = d.equipo.map((a) => ({ nombre: a.nombre, oficio: a.oficio, propio: a.propio, funciones: usa(plan, 'ensenar') ? f.filter((x) => x.clave === a.clave).length : 0, permisos: [a.carpeta && usa(plan, 'carpetas') && 'crear carpetas', a.whatsapp && usa(plan, 'whatsapp') && 'ayudar con WhatsApp', a.enlaces?.length && usa(plan, 'navegador') && `entrar a ${a.enlaces.length} ${a.enlaces.length === 1 ? 'página' : 'páginas'}`].filter(Boolean) }));
  return <><Cabecera titulo="Guía de uso">Explica cómo funciona tu empresa hoy. Cambia sola con tu plan, tus opciones y tus agentes.</Cabecera><Guia base={`/e/${yo.codigo}`} datos={{ en: 'panel', empresa: yo.empresa, codigo: yo.codigo, rol: yo.rol, plan: resumenPlan(plan, 'escritorio', k.filter((x) => x.trabaja).length), agentes }} /></>;
}
