import { crearSesion, galleta, leerSesion, sello } from '../lib/seguridad.mjs';
import { accesoValido, hashVigente, json } from '../lib/servicio.mjs';

export default async req => {
  try {
    if (req.method === 'GET') {
      const s = leerSesion(req);
      const ok = s && s.s === sello(await hashVigente());
      return json(ok ? { correo: s.correo } : { correo: null });
    }
    if (req.headers.get('origin') !== new URL(req.url).origin) return json({ error: 'Origen no permitido' }, 403);
    if (req.method === 'DELETE') return json({ ok: true }, 200, { 'set-cookie': galleta('', req) });
    const { correo, clave } = await req.json().catch(() => ({}));
    if (typeof correo !== 'string' || typeof clave !== 'string' || clave.length > 200) return json({ error: 'Escribe tu correo y contraseña.' }, 400);
    const h = await accesoValido(correo, clave);
    if (!h) return json({ error: 'El correo o la contraseña no coinciden.' }, 401);
    const c = correo.trim().toLowerCase();
    return json({ correo: c }, 200, { 'set-cookie': galleta(crearSesion(c, h), req) });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo iniciar sesión. Revisa la configuración del servidor.' }, 500);
  }
};
export const config = {
  path: '/api/sesion', method: ['GET', 'POST', 'DELETE'],
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 },
};
