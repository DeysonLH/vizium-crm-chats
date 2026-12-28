import test from 'node:test';
import assert from 'node:assert/strict';
import { enMemoria, enSupabase, mutar, usarAlmacen } from '../netlify/lib/almacen.mjs';
import * as crm from '../netlify/lib/crm.mjs';
import { hashear } from '../netlify/lib/seguridad.mjs';

process.env.SESSION_SECRET = 'x'.repeat(40);
process.env.CRM_TOKEN = 'token-de-prueba';
process.env.ADMIN_EMAIL = 'admin@ejemplo.com';
process.env.ADMIN_PASSWORD_HASH = await hashear('una-clave-de-prueba');
const mem = enMemoria();
usarAlmacen(mem);
const sesion = (await import('../netlify/functions/sesion.mjs')).default;
const api = (await import('../netlify/functions/api.mjs')).default;
const n8n = (await import('../netlify/functions/n8n.mjs')).default;
const O = 'http://localhost';
const post = (f, ruta, b, h = {}, params) => f(new Request(O + ruta, { method: 'POST', headers: { origin: O, ...h }, body: JSON.stringify(b) }), { params });
const deN8n = b => post(n8n, '/api/n8n', b, { 'x-vizium-token': 'token-de-prueba' }).then(r => r.json());
const entrar = async (clave = 'una-clave-de-prueba') => (await post(sesion, '/api/sesion', { correo: 'Admin@ejemplo.com', clave })).headers.get('set-cookie')?.split(';')[0];
const nuevo = () => crm.contactoNuevo({ canal: 'telegram', chatId: '1', nombre: 'Ana' });

test('el login rechaza datos malos y otros orígenes', async () => {
  assert.equal((await post(sesion, '/api/sesion', { correo: 'admin@ejemplo.com', clave: 'mala' })).status, 401);
  assert.equal((await post(sesion, '/api/sesion', { correo: 'otro@ejemplo.com', clave: 'una-clave-de-prueba' })).status, 401);
  assert.equal((await post(sesion, '/api/sesion', { correo: 'admin@ejemplo.com', clave: 'una-clave-de-prueba' }, { origin: 'https://malo.com' })).status, 403);
  assert.match(await entrar(), /^vz=/);
});
test('sin sesión o con sesión alterada no se ve nada', async () => {
  const ver = cookie => api(new Request(O + '/api/panel/estado', { headers: { cookie } }), { params: { accion: 'estado' } });
  assert.equal((await ver('')).status, 401);
  const c = await entrar();
  assert.equal((await ver(c.slice(0, -2) + 'zz')).status, 401);
  const r = await ver(c);
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.contactos.length, 9);
  assert.ok(!JSON.stringify(d).includes('scrypt'));
});
test('n8n necesita el token', async () => {
  assert.equal((await post(n8n, '/api/n8n', { tipo: 'ping' })).status, 401);
  assert.equal((await post(n8n, '/api/n8n', { tipo: 'ping' }, { 'x-vizium-token': 'otro' })).status, 401);
});
test('un mensaje real crea el contacto, no se repite y la respuesta avanza la etapa', async () => {
  const m = { tipo: 'entrante', canal: 'telegram', chatId: 987, nombre: 'Luis', texto: '¿Precio?', mensajeId: 'tg-1' };
  const a = await deN8n(m);
  assert.equal(a.responder, true);
  assert.equal(a.historial.at(-1).texto, '¿Precio?');
  assert.equal((await deN8n(m)).responder, false, 'duplicado');
  await deN8n({ tipo: 'saliente', id: a.id, texto: 'S/ 180', envio: 'enviado', etapa: 'Interesado', lead: { monto: 180, interes: 'Mensual' }, filas: [['Precios', 'Mensual', 'S/ 180']] });
  const { dato: c } = await mem.leer('contactos/telegram-987');
  assert.deepEqual([c.etapa, c.lead.monto, c.msgs.length, c.sinLeer, c.simulado], [2, 180, 2, 1, false]);
});
test('la IA no puede cerrar una venta ni retroceder', () => {
  const c = nuevo(); crm.mover(c, 3);
  crm.saliente(c, { texto: 'x', etapa: 'Cerrado' }); assert.equal(c.etapa, 3);
  crm.saliente(c, { texto: 'x', etapa: 'Nuevo' }); assert.equal(c.etapa, 3);
  crm.saliente(c, { texto: 'x', etapa: 'Por pagar' }); assert.equal(c.etapa, 4);
});
test('derivar pausa la IA y el tope diario corta el gasto', () => {
  const c = nuevo();
  crm.saliente(c, { texto: 'Te confirma un asesor', derivar: true });
  assert.deepEqual([c.ia, c.asesor], [false, true]);
  assert.equal(crm.entrante(c, { texto: 'hola' }).responder, false);
  const d = nuevo();
  let n = 0; for (let i = 0; i < 60; i++) if (crm.entrante(d, { mensajeId: 'm' + i, texto: 'x' }).responder) n++;
  assert.equal(n, crm.TOPE_IA.porContacto);
});
test('dos escrituras a la vez no se pisan', async () => {
  await mem.poner('contactos/telegram-1', nuevo());
  await Promise.all(Array.from({ length: 6 }, (_, i) => mutar('contactos/telegram-1', c => void crm.agregar(c, { de: 'cliente', t: 'm' + i }))));
  assert.equal((await mem.leer('contactos/telegram-1')).dato.msgs.length, 6);
});
test('no acepta identificadores raros', () => {
  assert.throws(() => crm.claveDe('../config/clave'));
  assert.throws(() => crm.idContacto('sms', '1'));
});
test('cambiar la contraseña cierra las sesiones anteriores', async () => {
  const vieja = await entrar();
  const r = await post(api, '/api/panel/clave', { actual: 'una-clave-de-prueba', nueva: 'otra-clave-larga' }, { cookie: vieja }, { accion: 'clave' });
  assert.equal(r.status, 200);
  assert.equal((await post(api, '/api/panel/leido', { id: 'telegram-1' }, { cookie: vieja }, { accion: 'leido' })).status, 401);
  assert.equal(await entrar(), undefined);
  assert.match(await entrar('otra-clave-larga'), /^vz=/);
});
test('el adaptador de Supabase respeta versiones', async () => {
  const f = new Map();
  const falso = async (u, o = {}) => {
    const q = new URL(u).searchParams, k = q.get('clave')?.slice(3), res = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (o.method === 'POST') { const b = JSON.parse(o.body); if (f.has(b.clave)) return res({}, 409); f.set(b.clave, b); return res([b], 201); }
    if (o.method === 'PATCH') { const x = f.get(k); if (`eq.${x?.version}` !== q.get('version')) return res([]); Object.assign(x, JSON.parse(o.body)); return res([x]); }
    return res(f.has(k) ? [f.get(k)] : []);
  };
  const s = enSupabase('https://x.supabase.co', 'k', falso);
  assert.equal(await s.guardar('a', { n: 1 }, null), true);
  assert.equal(await s.guardar('a', { n: 9 }, null), false);
  const r = await s.leer('a');
  assert.equal(await s.guardar('a', { n: 2 }, r.version), true);
  assert.equal(await s.guardar('a', { n: 3 }, r.version), false);
  assert.equal((await s.leer('a')).dato.n, 2);
});
