import { logo } from '../../../../lib/diseno.js';
import { quien } from '../../../../lib/sesion.js';
/** El logo solo lo ve quien entró a esa empresa. */
export async function GET(_, { params }) {
  const yo = await quien(), { codigo } = await params, b = yo?.codigo === codigo ? await logo(yo) : null; if (!b) return new Response(null, { status: 404 });
  return new Response(b, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=86400' } });
}
