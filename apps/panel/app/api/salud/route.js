import { uno } from '../../../lib/db.js';
export async function GET() { try { await uno('SELECT 1 AS ok'); return Response.json({ ok: true }); } catch (e) { console.error('Salud:', e.message); return Response.json({ ok: false }, { status: 503 }); } }
