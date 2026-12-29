import { consumo } from '../../../../lib/consumo.js';
import { planDe, usa } from '../../../../lib/planes.js';
import { deEmpresa } from '../../../../lib/sesion.js';
import { Refrescar } from '../../../cliente';
import { Consumo } from '../../../consumo';
import { Cabecera, FueraDelPlan } from '../../../ui';
export const metadata = { title: 'Consumo de Claude' };
export default async function P({ params }) {
  const yo = await deEmpresa(params), [d, plan] = await Promise.all([consumo(yo), planDe(yo.empresa_id)]);
  return <><Refrescar cada={30} /><Cabecera titulo="Consumo de Claude">Tokens que gasta cada agente, sumados entre todos tus computadores.</Cabecera>{usa(plan, 'consumo') ? <Consumo {...d} /> : <FueraDelPlan plan={plan}>El consumo por agente no se muestra.</FueraDelPlan>}</>;
}
