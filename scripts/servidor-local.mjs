// Servidor de desarrollo sin instalar nada más: npm run dev  ->  http://localhost:8888
// Con SIMULAR_N8N=1 responde en lugar de n8n, para trabajar sin conexión.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { randomBytes } from 'node:crypto';
import { enMemoria, usarAlmacen } from '../netlify/lib/almacen.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
process.env.SESSION_SECRET ||= randomBytes(32).toString('hex');
process.env.CRM_TOKEN ||= randomBytes(16).toString('hex');
const puerto = Number(process.env.PORT || 8888);
if (!process.env.SUPABASE_URL) usarAlmacen(enMemoria());
if (process.env.SIMULAR_N8N) process.env.N8N_WEBHOOK_URL = `http://localhost:${puerto}/simulado`;

const [sesion, api, n8n, aviso] = await Promise.all(['sesion', 'api', 'n8n', 'aviso'].map(f => import(`../netlify/functions/${f}.mjs`)));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

async function simulado(b) {
  const pedir = c => n8n.default(new Request(`http://localhost:${puerto}/api/n8n`, { method: 'POST', headers: { 'x-vizium-token': process.env.CRM_TOKEN }, body: JSON.stringify(c) })).then(r => r.json());
  if (b.accion === 'ping') return pedir({ tipo: 'ping' });
  if (b.accion === 'enviar') return pedir({ tipo: 'saliente', id: b.id, mensajeId: b.mensajeId, envio: 'enviado' });
  if (/te envi[oó] un pago/.test(b.texto || '') && !b.accion) return void (simulado.monto = Number(b.texto.match(/S\/ (\d+(?:\.\d+)?)/)[1]));
  const c = await pedir({ tipo: 'entrante', ...b });
  if (b.foto && c.pagos) {
    await new Promise(r => setTimeout(r, 1500));
    const ok = simulado.monto && simulado.monto === c.lead.monto;
    simulado.monto = 0;
    return pedir({ tipo: 'pago', id: c.id, pagoId: Date.now().toString(36), resultado: ok ? 'confirmado' : 'no_llego', monto: c.lead.monto, texto: ok ? '¡Listo! Tu pago quedó confirmado. Gracias por tu compra.' : 'Recibimos tu captura, pero el pago todavía no nos figura. Lo estamos revisando y te avisamos por aquí.', detalle: ok ? '' : 'La captura muestra un pago que no llegó. No entregues todavía.' });
  }
  if (!c.responder) return;
  await new Promise(r => setTimeout(r, 1200));
  const f = c.filas.filter(x => x[0] === 'Precios').slice(0, 2);
  await pedir({ tipo: 'saliente', id: c.id, texto: 'Respuesta simulada: ' + f.map(x => `${x[1]}: ${x[2]}`).join('. '), envio: 'simulado', filas: f, etapa: 'Interesado', lead: { interes: 'Precio', monto: 240 } });
}

createServer(async (q, s) => {
  const url = new URL(q.url, `http://${q.headers.host}`);
  const trozos = [];
  for await (const t of q) trozos.push(t);
  const cuerpo = Buffer.concat(trozos);
  if (['/simulado', '/vizium-pagos-aviso'].includes(url.pathname)) { s.end('ok'); return void simulado(JSON.parse(cuerpo)); }
  const req = new Request(url, { method: q.method, headers: q.headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : cuerpo });
  const m = /^\/api\/panel\/(\w+)$/.exec(url.pathname);
  const f = url.pathname === '/api/sesion' ? sesion : url.pathname === '/api/n8n' ? n8n : url.pathname === '/api/aviso' ? aviso : m ? api : null;
  if (f) {
    const r = await f.default(req, { params: { accion: m?.[1] } });
    s.writeHead(r.status, Object.fromEntries(r.headers));
    return s.end(Buffer.from(await r.arrayBuffer()));
  }
  const ruta = join('public', normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[/\\])+/, ''));
  try { const d = await readFile(ruta); s.writeHead(200, { 'content-type': TIPOS[extname(ruta)] || 'application/octet-stream' }); s.end(d); }
  catch { s.writeHead(404).end('No existe'); }
}).listen(puerto, () => console.log(`Listo en http://localhost:${puerto}`));
