// Reglas del CRM, sin nada de red: se prueban solas en pruebas/crm.test.mjs
export const CANALES = ['whatsapp', 'instagram', 'messenger', 'telegram'];
export const ETAPAS = ['Nuevo', 'En conversación', 'Interesado', 'Cita agendada', 'Por pagar', 'Cerrado', 'Perdido'];
export const TOPE_IA = { porContacto: 40, total: 300 }; // respuestas de IA por día: evita gastos sorpresa

export const texto = (v, max = 4000) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);
export const idContacto = (canal, chat) => {
  if (!CANALES.includes(canal)) throw new Error('Canal desconocido');
  const c = String(chat ?? '').replace(/[^\w-]/g, '').slice(0, 80);
  if (!c) throw new Error('Falta el identificador del chat');
  return `${canal}-${c}`;
};
export const claveDe = id => {
  if (!/^[a-z]+-[\w-]{1,80}$/.test(String(id))) throw new Error('Contacto inválido');
  return `contactos/${id}`;
};
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const dia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

export const contactoNuevo = ({ canal, chatId, nombre, simulado }) => ({
  id: idContacto(canal, chatId), canal, chatId: String(chatId), nombre: texto(nombre, 80) || 'Sin nombre',
  etapa: 0, ia: true, asesor: false, simulado: !!simulado, sinLeer: 0, lead: {}, usadas: [], notas: [],
  msgs: [], registro: [{ t: `Escribió por ${canal}`, en: Date.now() }], usoIa: { dia: '', n: 0 },
  creado: Date.now(), actualizado: Date.now(),
});
export function agregar(c, m) {
  const x = { id: m.id || nuevoId(), de: m.de, t: texto(m.t), en: Date.now(), ...(m.envio && { envio: m.envio }), ...(m.img && { img: m.img }) };
  c.msgs = [...c.msgs, x].slice(-300);
  c.actualizado = x.en;
  return x;
}
export const anotar = (c, t) => { c.registro = [...c.registro, { t, en: Date.now() }].slice(-120); };
export function mover(c, etapa, quien = 'Tú') {
  if (!Number.isInteger(etapa) || !ETAPAS[etapa]) throw new Error('Etapa inválida');
  if (etapa === c.etapa) return false;
  anotar(c, `${quien}: de ${ETAPAS[c.etapa]} a ${ETAPAS[etapa]}`);
  c.etapa = etapa;
  c.actualizado = Date.now();
  if (etapa > 4) c.asesor = false;
}
const CAMPOS = { nombre: 80, telefono: 30, interes: 160, detalle: 200 };
export function fusionarLead(c, l = {}) {
  for (const [k, max] of Object.entries(CAMPOS)) if (texto(l?.[k], max)) c.lead[k] = texto(l[k], max);
  const m = Number(l?.monto);
  if (Number.isFinite(m) && m > 0 && m < 1e6) c.lead.monto = Math.round(m * 100) / 100;
}

// Mensaje de un cliente que llega desde n8n. Devuelve si la IA debe contestar.
export function entrante(c, { mensajeId, texto: t }) {
  let m = mensajeId && c.msgs.find(x => x.id === mensajeId);
  if (m?.atendido) return { responder: false, motivo: 'duplicado' };
  if (!m) { m = agregar(c, { id: mensajeId, de: 'cliente', t }); c.sinLeer++; }
  m.atendido = true;
  if (c.etapa === 6) mover(c, 1, 'Volvió a escribir');
  if (!c.ia) return { responder: false, motivo: 'La atiende un asesor' };
  const hoy = dia();
  if (c.usoIa.dia !== hoy) c.usoIa = { dia: hoy, n: 0 };
  if (c.usoIa.n >= TOPE_IA.porContacto) {
    pasarAAsesor(c, 'Se alcanzó el tope de respuestas de IA de hoy para este chat.');
    return { responder: false, motivo: 'tope' };
  }
  c.usoIa.n++;
  return { responder: true };
}
export function pasarAAsesor(c, motivo) {
  c.asesor = true; c.ia = false;
  agregar(c, { de: 'nota', t: motivo });
  anotar(c, 'La IA pasó el chat a un asesor');
}
// Resultado que n8n devuelve: respuesta de la IA, o estado del envío de un asesor.
export function saliente(c, r) {
  if (r.mensajeId) {
    const m = c.msgs.find(x => x.id === r.mensajeId);
    if (!m) return false;
    m.envio = r.envio; c.actualizado = Date.now();
    return;
  }
  if (texto(r.texto)) agregar(c, { de: 'ia', t: r.texto, envio: r.envio });
  c.usadas = (Array.isArray(r.filas) ? r.filas : []).slice(0, 8).map(f => (Array.isArray(f) ? f.slice(0, 3).map(x => texto(x, 400)) : null)).filter(Boolean);
  fusionarLead(c, r.lead);
  // La IA solo avanza etapas y nunca cierra: el pago lo confirma una persona.
  const e = ETAPAS.indexOf(r.etapa);
  if (e > c.etapa && e < 5) mover(c, e, 'IA');
  if (r.derivar) pasarAAsesor(c, texto(r.motivo, 200) || 'La IA no tiene este dato y pasó el chat a un asesor.');
}

// Resultado del módulo de pagos (flujo "Pagos Yape"). Es lo único que cierra una venta sin una persona,
// y solo con "confirmado": el dinero ya llegó a la cuenta del negocio. Devuelve el mensaje para el cliente.
export const RESULTADOS_PAGO = ['confirmado', 'ya_registrado', 'no_llego', 'dudoso', 'sin_leer', 'repetido', 'monto_distinto', 'no_comprobante', 'rechazado'];
export function pago(c, { pagoId, resultado, monto, texto: t, detalle }) {
  if (!RESULTADOS_PAGO.includes(resultado)) throw new Error('Resultado de pago desconocido');
  const id = `pago:${texto(pagoId, 60)}:${resultado}`;
  const previo = c.msgs.find(m => m.id === id);
  if (previo) return { m: previo, nuevo: false }; // n8n reintentó: no se repite
  const m = agregar(c, { id, de: 'ia', t, envio: c.simulado ? 'simulado' : 'enviando' });
  if (resultado === 'confirmado') {
    fusionarLead(c, { monto });
    if (c.etapa !== 5) mover(c, 5, 'Pago verificado');
    else anotar(c, 'Pago verificado');
    c.asesor = false;
  } else if (resultado !== 'ya_registrado') {
    if (c.etapa < 4 && resultado !== 'no_comprobante') mover(c, 4, 'Envió un comprobante');
    pasarAAsesor(c, texto(detalle, 300) || 'Envió una imagen. Revísala en su chat.');
  }
  return { m, nuevo: true };
}
