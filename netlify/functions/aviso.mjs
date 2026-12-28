// Recibe las notificaciones de Yape del celular del dueño y las pasa a n8n.
// Usa una llave propia, que se cambia desde el panel: el celular nunca conoce el token interno.
import { igual } from '../lib/seguridad.mjs';
import { avisar, avisarPago, cambiarPagos, json, pagos } from '../lib/servicio.mjs';

const ES_PAGO = /te envi[oó] un pago por S\//i;
export function leerAviso(t) {
  try { const d = JSON.parse(t); return d && typeof d === 'object' ? d : {}; } catch {}
  // Una notificación con comillas o saltos de línea rompe el JSON: se rescatan la llave y el texto.
  const llave = /"llave"\s*:\s*"([\w-]+)"/.exec(t)?.[1];
  return { llave, texto: t.replace(/"llave"\s*:\s*"[^"]*"/, ' ') };
}
export default async req => {
  try {
    const t = await req.text();
    if (t.length > 8000) return json({ error: 'Demasiado largo' }, 413);
    const b = leerAviso(t), p = await pagos();
    if (!igual(b.llave, p.llave)) return json({ error: 'Llave incorrecta. Copia otra vez el texto desde Conexiones.' }, 401);
    const texto = [b.titulo, b.texto].filter(x => typeof x === 'string').join(' ');
    const pago = ES_PAGO.test(texto);
    if (pago && p.activo) await avisarPago({ titulo: String(b.titulo || ''), texto: String(b.texto || '') });
    await cambiarPagos(() => ({ senal: Date.now(), ...(pago && { ultimoPago: Date.now() }) }));
    await avisar();
    return json({ ok: true, mensaje: pago ? (p.activo ? 'Pago recibido.' : 'Llegó, pero los pagos están apagados.') : 'Celular conectado.' });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudo registrar el aviso.' }, 502);
  }
};
export const config = {
  path: '/api/aviso', method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 60 },
};
