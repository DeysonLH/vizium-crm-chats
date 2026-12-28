// Une almacén, reglas y n8n. Las funciones de Netlify solo traducen HTTP a estas llamadas.
import { almacen, mutar } from './almacen.mjs';
import { NEGOCIO, contactosEjemplo } from './ejemplos.mjs';
import { coincide } from './seguridad.mjs';

export const json = (d, status = 200, headers = {}) =>
  new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export class Aviso extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

// La web pregunta seguido si hay novedades: esta marca evita leer todo cuando no cambió nada.
export const avisar = () => almacen().poner('pulso', { v: `${Date.now()}.${Math.random().toString(36).slice(2, 7)}` });

export async function hashVigente() {
  const r = await almacen().leer('config/clave');
  return r?.dato.hash || process.env.ADMIN_PASSWORD_HASH || '';
}
export async function accesoValido(correo, clave) {
  const h = await hashVigente();
  const okClave = await coincide(clave, h); // siempre se calcula, exista o no el correo
  const okCorreo = String(correo).trim().toLowerCase() === String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  return okClave && okCorreo ? h : null;
}

export async function sembrar(forzar) {
  const a = almacen();
  if (!forzar && (await a.leer('config/sembrado'))) return;
  if (!forzar && !(await a.guardar('config/sembrado', { en: Date.now() }, null))) return;
  await a.guardar('config/negocio', NEGOCIO, null);
  await Promise.all(contactosEjemplo().map(c => a.poner(`contactos/${c.id}`, c)));
  await avisar();
}
export async function negocio() { return (await almacen().leer('config/negocio'))?.dato || NEGOCIO; }

export async function estado() {
  await sembrar();
  const a = almacen();
  const claves = await a.listar('contactos/');
  const [docs, n, c] = await Promise.all([
    Promise.all(claves.map(k => a.leer(k.clave))), negocio(), a.leer('config/conexion'),
  ]);
  return {
    contactos: docs.filter(Boolean).map(d => d.dato).sort((x, y) => y.actualizado - x.actualizado),
    negocio: n, conexion: { ...(c?.dato || {}), base: a.tipo, n8nConfigurado: !!process.env.N8N_WEBHOOK_URL },
  };
}

export async function llamarN8n(cuerpo) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) throw new Aviso('Falta conectar n8n (N8N_WEBHOOK_URL).', 503);
  let r;
  try {
    r = await fetch(url, {
      method: 'POST', signal: AbortSignal.timeout(12000),
      headers: { 'content-type': 'application/json', 'x-vizium-token': process.env.CRM_TOKEN || '' },
      body: JSON.stringify(cuerpo),
    });
  } catch { throw new Aviso('n8n no responde. Revisa que el flujo esté publicado y la prueba siga activa.', 502); }
  if (!r.ok) throw new Aviso(`n8n respondió con error ${r.status}. Revisa que el flujo esté publicado.`, 502);
}
export const conexion = cambio => mutar('config/conexion', d => void Object.assign(d, cambio(d)), () => ({ canales: {} }));
