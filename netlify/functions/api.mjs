// API privada del panel: todo pide sesión.
import { almacen, mutar } from '../lib/almacen.mjs';
import { coincide, crearSesion, galleta, hashear, leerSesion, sello } from '../lib/seguridad.mjs';
import * as crm from '../lib/crm.mjs';
import { Aviso, avisar, avisarPago, cambiarPagos, estado, hashVigente, json, llamarN8n, nuevaLlave, pagos, sembrar } from '../lib/servicio.mjs';

const cambiar = async (id, f) => {
  const c = await mutar(crm.claveDe(id), f);
  if (!c) throw new Aviso('Ese cliente ya no existe.', 404);
  await avisar();
  return c;
};

const acciones = {
  mover: ({ id, etapa }) => cambiar(id, c => crm.mover(c, etapa)),
  leido: ({ id }) => cambiar(id, c => (c.sinLeer ? void (c.sinLeer = 0) : false)),
  nota: ({ id, texto }) => {
    const t = crm.texto(texto, 1000);
    if (!t) throw new Aviso('Escribe la nota.');
    return cambiar(id, c => void c.notas.unshift({ t, en: Date.now() }));
  },
  ficha: ({ id, lead }) => cambiar(id, c => {
    for (const k of ['nombre', 'telefono', 'interes', 'detalle', 'monto']) if (lead?.[k] === '') delete c.lead[k];
    crm.fusionarLead(c, lead);
  }),
  ia: ({ id, activa }) => cambiar(id, c => {
    c.ia = !!activa; if (activa) c.asesor = false;
    crm.anotar(c, activa ? 'IA activada' : 'IA en pausa');
  }),
  // Respuesta escrita por una persona desde el panel.
  async enviar({ id, texto }) {
    const t = crm.texto(texto);
    if (!t) throw new Aviso('Escribe un mensaje.');
    let m;
    const c = await cambiar(id, c => {
      m = crm.agregar(c, { de: 'asesor', t, envio: c.simulado ? 'simulado' : 'enviando' });
      c.ia = false; c.asesor = false; c.sinLeer = 0;
      if (c.etapa === 0) crm.mover(c, 1);
    });
    if (c.simulado) return c;
    try { await llamarN8n({ accion: 'enviar', id, canal: c.canal, chatId: c.chatId, texto: t, mensajeId: m.id }); return c; }
    catch (e) { await cambiar(id, c => void (c.msgs.find(x => x.id === m.id).envio = 'error')); throw e; }
  },
  // Escribir como si fueras un cliente. Pasa por n8n y la IA igual que un mensaje real.
  async probar({ id, canal, nombre, texto }) {
    const t = crm.texto(texto, 1000);
    if (!t) throw new Aviso('Escribe un mensaje.');
    let clave, datos;
    if (id) {
      const r = await almacen().leer(crm.claveDe(id));
      if (!r) throw new Aviso('Ese cliente ya no existe.', 404);
      if (!r.dato.simulado) throw new Aviso('Este es un cliente real: escríbele como asesor.');
      clave = crm.claveDe(id); datos = r.dato;
    } else {
      if (!crm.CANALES.includes(canal)) throw new Aviso('Elige un canal.');
      datos = { canal, chatId: `prueba${Date.now().toString(36)}`, nombre, simulado: true };
      clave = `contactos/${crm.idContacto(canal, datos.chatId)}`;
    }
    let m;
    const c = await mutar(clave, c => { m = crm.agregar(c, { de: 'cliente', t }); if (c.etapa === 6) crm.mover(c, 1, 'Volvió a escribir'); }, () => crm.contactoNuevo(datos));
    await avisar();
    if (!c.ia) return c;
    try { await llamarN8n({ accion: 'mensaje', canal: c.canal, chatId: c.chatId, nombre: c.nombre, texto: t, mensajeId: m.id, simulado: true }); }
    catch (e) { await cambiar(c.id, c => void crm.agregar(c, { de: 'nota', t: e.message })); throw e; }
    return c;
  },
  async pagos({ activo, llave }) {
    const p = llave === 'nueva' ? await nuevaLlave() : await cambiarPagos(() => ({ activo: activo === true }));
    await avisar();
    return p;
  },
  // Captura de prueba: entra por n8n y la lee la IA, igual que la foto de un cliente real.
  async captura({ id, canal, nombre, monto, foto, mini }) {
    if (!(await pagos()).activo) throw new Aviso('Primero enciende los pagos en Conexiones.');
    const b64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(foto || '')?.[1];
    if (!b64 || b64.length > 3e6) throw new Aviso('La imagen no es válida o pesa demasiado.');
    const img = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,60000}$/.test(mini || '') ? mini : undefined;
    let datos;
    if (id) {
      datos = (await almacen().leer(crm.claveDe(id)))?.dato;
      if (!datos) throw new Aviso('Ese cliente ya no existe.', 404);
      if (!datos.simulado) throw new Aviso('Este es un cliente real: la captura la manda él.');
    } else {
      if (!crm.CANALES.includes(canal)) throw new Aviso('Elige un canal.');
      datos = { canal, chatId: `prueba${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, nombre, simulado: true };
    }
    let m;
    const c = await mutar(`contactos/${crm.idContacto(datos.canal, datos.chatId)}`, c => {
      crm.fusionarLead(c, { monto });
      m = crm.agregar(c, { de: 'cliente', t: '[Envió una foto]', img });
    }, () => crm.contactoNuevo(datos));
    await avisar();
    try { await llamarN8n({ accion: 'mensaje', canal: c.canal, chatId: c.chatId, nombre: c.nombre, texto: m.t, mensajeId: m.id, simulado: true, foto: b64 }); }
    catch (e) { await cambiar(c.id, c => void crm.agregar(c, { de: 'nota', t: e.message })); throw e; }
    return c;
  },
  // Aviso de Yape simulado. n8n lo marca y solo puede confirmar a clientes de prueba.
  async yapePrueba({ nombre, monto, codigo }) {
    const m = Number(monto);
    if (!(m > 0 && m < 1e5) || !/^\d{3}$/.test(codigo || '')) throw new Aviso('Datos de prueba inválidos.');
    await avisarPago({ simulado: true, titulo: 'Confirmación de Pago', texto: `${crm.texto(nombre, 60) || 'Cliente'} te envió un pago por S/ ${m}. El cód. de seguridad es: ${codigo}` });
    return { ok: true };
  },
  async negocio({ nombre, filas }) {
    if (!Array.isArray(filas) || filas.length > 200) throw new Aviso('La información debe tener entre 1 y 200 filas.');
    const f = filas.map(r => [0, 1, 2].map(i => crm.texto(r?.[i], i === 2 ? 500 : 80))).filter(r => r[2]);
    if (!f.length) throw new Aviso('Agrega al menos una fila con respuesta.');
    const d = await mutar('config/negocio', n => void Object.assign(n, { nombre: crm.texto(nombre, 80) || 'Mi negocio', filas: f }), () => ({}));
    await avisar();
    return d;
  },
  async ping() { await llamarN8n({ accion: 'ping' }); return { ok: true }; },
  async ejemplos({ accion }) {
    if (accion === 'restaurar') await sembrar(true);
    else {
      const a = almacen();
      for (const { clave } of await a.listar('contactos/')) if ((await a.leer(clave))?.dato.simulado) await a.borrar(clave);
      await avisar();
    }
    return { ok: true };
  },
};

export default async (req, ctx) => {
  try {
    const s = leerSesion(req);
    const hash = await hashVigente();
    if (!s || s.s !== sello(hash)) return json({ error: 'Tu sesión terminó. Vuelve a entrar.' }, 401);
    const que = ctx.params?.accion;

    if (que === 'estado' && req.method === 'GET') {
      const v = (await almacen().leer('pulso'))?.dato.v;
      if (v && req.headers.get('x-version') === v) return new Response(null, { status: 204 });
      const e = await estado();
      return json({ ...e, version: v || null });
    }
    if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
    if (req.headers.get('origin') !== new URL(req.url).origin) return json({ error: 'Origen no permitido' }, 403);
    const cuerpo = await req.json().catch(() => null);
    if (!cuerpo || typeof cuerpo !== 'object') return json({ error: 'Datos inválidos' }, 400);

    if (que === 'clave') {
      if (!(await coincide(cuerpo.actual, hash))) return json({ error: 'La contraseña actual no coincide.' }, 400);
      if (typeof cuerpo.nueva !== 'string' || cuerpo.nueva.length < 10 || cuerpo.nueva.length > 200) return json({ error: 'La nueva contraseña debe tener al menos 10 caracteres.' }, 400);
      const h = await hashear(cuerpo.nueva);
      await mutar('config/clave', d => void (d.hash = h), () => ({}));
      return json({ ok: true }, 200, { 'set-cookie': galleta(crearSesion(s.correo, h), req) });
    }
    if (!Object.hasOwn(acciones, que)) return json({ error: 'No existe' }, 404);
    return json(await acciones[que](cuerpo));
  } catch (e) {
    if (e instanceof Aviso) return json({ error: e.message }, e.status);
    if (/inválid|desconocido|Falta el/.test(e.message)) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'Algo falló en el servidor. Inténtalo de nuevo.' }, 500);
  }
};
export const config = { path: '/api/panel/:accion' };
