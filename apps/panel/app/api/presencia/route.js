// El panel avisa cada poco que la persona lo tiene a la vista.
import { cookies } from 'next/headers';
import { presente } from '../../../lib/negocio.js';
import { nombreCookie } from '../../../lib/sesion.js';
export async function POST() { return new Response(null, { status: (await presente((await cookies()).get(nombreCookie())?.value)) ? 204 : 401 }); }
