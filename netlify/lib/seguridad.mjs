import { createHmac, createHash, randomBytes, scrypt as _s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_s);
const DIAS = 7;

export async function hashear(clave) {
  const sal = randomBytes(16);
  const h = await scrypt(clave.normalize('NFKC'), sal, 64);
  return `scrypt.${sal.toString('hex')}.${h.toString('hex')}`;
}
export async function coincide(clave, guardado) {
  const [t, sal, h] = String(guardado || '').split('.');
  if (t !== 'scrypt' || !sal || !h) return false;
  const espera = Buffer.from(h, 'hex');
  const real = await scrypt(String(clave).normalize('NFKC'), Buffer.from(sal, 'hex'), espera.length);
  return timingSafeEqual(real, espera);
}
export const igual = (a, b) => {
  if (!a || !b) return false;
  const h = x => createHash('sha256').update(String(x)).digest();
  return timingSafeEqual(h(a), h(b));
};
const firma = t => {
  // Sin SESSION_SECRET se deriva de CRM_TOKEN: el cliente llena un dato menos.
  const s = process.env.SESSION_SECRET || (process.env.CRM_TOKEN?.length >= 20 ? createHash('sha256').update('sesion:' + process.env.CRM_TOKEN).digest('hex') : '');
  if (s.length < 32) throw new Error('Falta SESSION_SECRET, o un CRM_TOKEN de 20 caracteres o más');
  return createHmac('sha256', s).update(t).digest('base64url');
};
// "sello" ata la sesión a la contraseña vigente: al cambiarla, las sesiones viejas dejan de valer.
export const sello = hash => createHash('sha256').update(String(hash)).digest('base64url').slice(0, 12);
export function crearSesion(correo, hash) {
  const c = Buffer.from(JSON.stringify({ correo, s: sello(hash), vence: Date.now() + DIAS * 864e5 })).toString('base64url');
  return `${c}.${firma(c)}`;
}
export function leerSesion(req) {
  const m = /(?:^|;\s*)vz=([^;]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return null;
  const [c, f] = m[1].split('.');
  if (!f || !igual(f, firma(c))) return null;
  try {
    const d = JSON.parse(Buffer.from(c, 'base64url'));
    return d.vence > Date.now() ? d : null;
  } catch { return null; }
}
export const galleta = (v, req) => {
  const seguro = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `vz=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${v ? DIAS * 86400 : 0}${seguro}`;
};
