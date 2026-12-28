// Puerta de entrada de n8n. No usa sesión: exige el token compartido.
import { mutar } from '../lib/almacen.mjs';
import { igual } from '../lib/seguridad.mjs';
import * as crm from '../lib/crm.mjs';
import { avisar, conexion, json, llamarN8n, negocio, pagos } from '../lib/servicio.mjs';

export default async req => {
  if (!igual(req.headers.get('x-vizium-token'), process.env.CRM_TOKEN)) return json({ error: 'No autorizado' }, 401);
  try {
    const b = await req.json();
    if (b.tipo === 'ping') {
      await conexion(() => ({ n8n: Date.now() }));
      await avisar();
      return json({ ok: true });
    }
    if (b.tipo === 'entrante') {
      const t = crm.texto(b.texto);
      if (!t) return json({ responder: false, motivo: 'vacío' });
      const id = crm.idContacto(b.canal, b.chatId);
      const hoy = crm.dia();
      let r;
      const c = await mutar(`contactos/${id}`, c => { r = crm.entrante(c, { mensajeId: crm.texto(b.mensajeId, 120) || undefined, texto: t }); },
        () => crm.contactoNuevo({ ...b, simulado: b.simulado === true }));
      if (r.responder) {
        let tope = false;
        await conexion(d => {
          const u = d.uso?.dia === hoy ? d.uso : { dia: hoy, n: 0 };
          tope = u.n >= crm.TOPE_IA.total;
          return { n8n: Date.now(), uso: { dia: hoy, n: u.n + (tope ? 0 : 1) }, canales: { ...d.canales, ...(!c.simulado && { [c.canal]: Date.now() }) } };
        });
        if (tope) {
          r = { responder: false, motivo: 'tope diario' };
          await mutar(`contactos/${id}`, c => crm.pasarAAsesor(c, 'Se alcanzó el tope diario de respuestas de IA.'));
        }
      }
      await avisar();
      const [n, p] = await Promise.all([negocio(), pagos()]);
      return json({
        ...r, id, pagos: p.activo === true, canal: c.canal, chatId: c.chatId, nombre: c.nombre, simulado: c.simulado,
        etapa: crm.ETAPAS[c.etapa], lead: c.lead, negocio: n.nombre, filas: n.filas,
        historial: c.msgs.filter(m => m.de !== 'nota').slice(-14).map(m => ({ de: m.de === 'cliente' ? 'cliente' : 'negocio', texto: m.t })),
      });
    }
    if (b.tipo === 'saliente') {
      const c = await mutar(crm.claveDe(b.id), c => crm.saliente(c, b));
      await avisar();
      return json({ ok: !!c }, c ? 200 : 404);
    }
    if (b.tipo === 'pago') {
      let r;
      const c = await mutar(crm.claveDe(b.id), c => { r = crm.pago(c, b); });
      if (!c) return json({ error: 'Ese cliente ya no existe.' }, 404);
      await avisar();
      // La respuesta sale por el mismo canal del cliente, igual que la de un asesor.
      if (r.nuevo && !c.simulado) {
        try { await llamarN8n({ accion: 'enviar', id: c.id, canal: c.canal, chatId: c.chatId, texto: r.m.t, mensajeId: r.m.id }); }
        catch (e) {
          console.error(e);
          await mutar(crm.claveDe(b.id), c => void (c.msgs.find(x => x.id === r.m.id).envio = 'error'));
          await avisar();
        }
      }
      return json({ ok: true, etapa: crm.ETAPAS[c.etapa], nuevo: r.nuevo });
    }
    return json({ error: 'Tipo desconocido' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: e.message }, 400);
  }
};
export const config = { path: '/api/n8n', method: 'POST' };
