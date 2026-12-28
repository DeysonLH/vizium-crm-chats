import { $, h, s, icono, marca, hace, reloj, soles, plural, DIA, CURVA, quieto, lista, deslizar } from './base.js';
import { abrirOjo, parpadear } from './ojo.js';
import { deArchivo, deEjemplo } from './captura.js';

const ETAPAS = ['Nuevo', 'En conversación', 'Interesado', 'Cita agendada', 'Por pagar', 'Cerrado', 'Perdido'];
const CANAL = { whatsapp: ['W', 'WhatsApp'], instagram: ['I', 'Instagram'], messenger: ['M', 'Messenger'], telegram: ['T', 'Telegram'] };
const VISTAS = { embudo: ['Embudo', 'Embudo de\nclientes'], prioridad: ['Prioridades', 'A quién atender\nprimero'], chat: ['Chats', 'Chats'], negocio: ['Negocio', 'Lo que sabe\nla IA'], conexion: ['Conexiones', 'Conexiones'] };

let E = null, version = '', vista = 'embudo', canal = '', sel = null, modo = 'cliente', detalle = false, abierto = false;
let reloj1 = 0, ultimaAccion = Date.now(), arrastra = null, correo = '';

/* ---------- Servidor ---------- */
async function pedir(ruta, cuerpo, metodo = cuerpo ? 'POST' : 'GET', cab = {}) {
  let r;
  try { r = await fetch(ruta, { method: metodo, headers: { ...(cuerpo && { 'content-type': 'application/json' }), ...cab }, body: cuerpo && JSON.stringify(cuerpo) }); }
  catch { throw new Error('Sin conexión. Revisa tu internet.'); }
  if (r.status === 204) return null;
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && ruta.startsWith('/api/panel')) { mostrarAcceso(); throw new Error(d.error); }
  if (r.status === 429) throw new Error('Demasiados intentos. Espera un minuto.');
  if (!r.ok) throw new Error(d.error || 'Algo falló. Inténtalo de nuevo.');
  return d;
}
const hacer = (que, cuerpo) => { ultimaAccion = Date.now(); return pedir('/api/panel/' + que, cuerpo).then(d => (d?.id && reemplazar(d), despertar(900), d)); };
function reemplazar(c) {
  const i = E.contactos.findIndex(x => x.id === c.id);
  if (i < 0) E.contactos.unshift(c); else E.contactos[i] = c;
  pintar();
}
async function traer(forzar) {
  const d = await pedir('/api/panel/estado', null, 'GET', forzar || !version ? {} : { 'x-version': version });
  if (d) { version = d.version; E = d; if (!arrastra) pintar(); }
}
const espera = c => { const m = c.msgs.at(-1); return m?.de === 'cliente' && (m.img ? Date.now() - m.en < 75000 : c.ia && Date.now() - m.en < 45000); };
// Pregunta más seguido cuando algo está por llegar, y nada si la pestaña está oculta.
function despertar(ms) {
  clearTimeout(reloj1);
  if (document.hidden || !E) return;
  const activo = E.contactos.some(espera) || E.contactos.some(c => c.msgs.at(-1)?.envio === 'enviando');
  reloj1 = setTimeout(async () => { try { await traer(); } catch {} despertar(); }, ms ?? (activo ? 1200 : Date.now() - ultimaAccion < 6e5 ? 4000 : 20000));
}
document.addEventListener('visibilitychange', () => despertar(50));

/* ---------- Reglas de pantalla ---------- */
const ultimo = c => c.msgs.filter(m => m.de !== 'nota').at(-1) || { t: '', en: c.creado, de: 'cliente' };
function prioridad(c) {
  const u = ultimo(c), frio = Date.now() - u.en > DIA;
  if (c.etapa > 4) return ['Baja', c.etapa === 5 ? 'Ya compró' : 'Se perdió', c.etapa === 5 ? 'Pedir una recomendación' : 'Reactivar más adelante', 0];
  if (c.asesor) return ['Alta', 'Espera a una persona', 'Responder', 100];
  if (c.etapa === 4) return ['Alta', frio ? `Pago sin respuesta ${hace(u.en)}` : 'Falta su pago', 'Recordar el pago', frio ? 95 : 90];
  if (c.etapa === 3) return ['Media', 'Falta confirmar el día', 'Confirmar la cita', 70];
  if (frio) return ['Media', `Sin respuesta ${hace(u.en)}`, 'Volver a escribir', 60];
  if (c.etapa === 2) return ['Media', 'Ya conoce el precio', 'Ofrecer una cita', 55];
  return ['Baja', c.ia ? 'La IA lo atiende' : 'Lo atiende un asesor', 'Seguir conversando', 20 - c.etapa];
}
const orden = a => [...a].sort((x, y) => prioridad(y)[3] - prioridad(x)[3] || y.actualizado - x.actualizado);
const monto = a => a.reduce((n, c) => n + (c.lead.monto || 0), 0);
const visibles = () => {
  const q = $('q').value.trim().toLowerCase();
  return E.contactos.filter(c => (!canal || c.canal === canal) && (!q || [c.nombre, c.lead.nombre, c.lead.interes, ...c.msgs.map(m => m.t)].join(' ').toLowerCase().includes(q)));
};
const tono = n => 'g' + ([...n].reduce((a, x) => a + x.charCodeAt(0), 0) % 5);
const cara = n => h('span', { class: `cara ${tono(n)}`, 'aria-hidden': 'true' }, n.split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase());
const sello = k => h('span', { class: 'canal', title: CANAL[k][1] }, CANAL[k][0]);
const boton = (txt, ic, on, cls = '') => h('button', { type: 'button', class: 'pastilla ' + cls, onclick: on }, h('span', { class: 'bola' }, icono(ic)), h('span', {}, txt));

/* ---------- Marco ---------- */
function pintar() {
  if (!E) return;
  menu();
  const n = E.conexion, viva = n.n8n && Date.now() - n.n8n < DIA;
  $('eN8n').textContent = viva ? 'n8n conectado' : 'n8n sin probar';
  $('eUso').textContent = `IA hoy: ${n.uso?.dia === new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }) ? n.uso.n : 0} de 300`;
  $('titulo').textContent = VISTAS[vista][1];
  document.querySelector('.buscar').hidden = !['embudo', 'prioridad', 'chat'].includes(vista);
  PINTAR[vista]();
}
function menu() {
  const sinLeer = E.contactos.filter(c => c.sinLeer).length, alta = E.contactos.filter(c => prioridad(c)[0] === 'Alta').length;
  const cont = $('menu');
  if (!cont.firstChild) {
    const IC = { embudo: 'embudo', prioridad: 'prioridad', chat: 'chat', negocio: 'negocio', conexion: 'conexion' };
    for (const k in VISTAS) {
      cont.append(h('button', { class: 'it', 'data-v': k, onclick: () => ir(k) }, icono(IC[k]), h('span', {}, VISTAS[k][0]), h('em')));
      if (k === 'embudo') cont.append(h('div', { class: 'sub' }, h('i'), ...['', ...Object.keys(CANAL)].map(c => h('button', { class: 'it', 'data-c': c, onclick: () => { canal = c; if (!['embudo', 'prioridad', 'chat'].includes(vista)) vista = 'embudo'; pintar(); } }, h('span', {}, c ? CANAL[c][1] : 'Todas'), h('em')))));
    }
  }
  for (const b of cont.querySelectorAll('[data-v]')) {
    b.setAttribute('aria-current', b.dataset.v === vista);
    const n = b.dataset.v === 'chat' ? sinLeer : b.dataset.v === 'prioridad' ? alta : 0, em = b.querySelector('em');
    em.textContent = n; em.hidden = !n;
  }
  for (const b of cont.querySelectorAll('[data-c]')) {
    const k = b.dataset.c, activo = k === canal;
    b.setAttribute('aria-current', activo);
    b.querySelector('em').textContent = E.contactos.filter(c => (!k || c.canal === k) && c.etapa < 5).length;
    if (activo && b.offsetHeight) cont.querySelector('.sub i').style.transform = `translateY(${b.offsetTop + b.offsetHeight / 2 - 2}px)`;
  }
}
function ir(v) {
  if (v === vista) return;
  vista = v; abierto = false; detalle = false;
  $('avisos').replaceChildren();
  $('vista').replaceChildren(); $('vista')._v = null;
  pintar();
  $('lienzo').scrollTop = 0;
  if (!quieto.matches) $('vista').animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: CURVA });
}
const montar = (nombre, hacerlo) => { const v = $('vista'); if (v._v?.nombre !== nombre) { v._v = { nombre, ...hacerlo() }; v.replaceChildren(v._v.raiz); } return v._v; };

/* ---------- Embudo ---------- */
function vistaEmbudo() {
  const R = montar('embudo', () => {
    const tubo = h('div', { class: 'filas' }), curva = h('div', { class: 'tarj' }), prim = h('div', { class: 'tarj negro primero' }), datos = h('div', { class: 'tcab' }), cols = h('div', { id: 'cols' });
    const C = ETAPAS.map((n, i) => {
      const num = h('span'), suma = h('p'), cards = h('div', { class: 'cards' });
      const col = h('section', { class: 'col', 'data-e': i, 'aria-label': n }, h('h3', {}, n, num), suma, cards);
      cols.append(col);
      return { col, num, suma, cards };
    });
    cols.addEventListener('pointerdown', tomar);
    return { raiz: h('div', {}, h('div', { class: 'arriba' }, h('div', { class: 'tarj tubo' }, h('h2', {}, 'Recorrido'), tubo), curva, prim), h('div', { class: 'tablero negro' }, datos, cols)), tubo, curva, prim, datos, cols, C, nodos: new Map() };
  });
  const base = E.contactos.filter(c => !canal || c.canal === canal), L = visibles();
  const por = ETAPAS.map((_, i) => base.filter(c => c.etapa === i));

  R.tubo.replaceChildren(...ETAPAS.slice(0, 6).map((n, i) => {
    const a = por[i];
    return h('button', { class: 'fila', title: 'Ver ' + n, onclick: () => mostrarCol(R, i) }, h('small', {}, a.length),
      h('span', { class: 'barrita' + (i === 5 ? ' fin' : ''), style: `margin-left:${i * 7}%;margin-right:${Math.max(0, 22 - i * 7)}%` }, h('b', {}, n), h('span', { class: 'm' }, monto(a) ? soles(monto(a)) : ''), h('span', { class: 'pila' }, a.slice(0, 3).map(c => cara(c.nombre)))));
  }));

  const ganados = por[5].length, total = base.length;
  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - (6 - i) * DIA; });
  const cuenta = de => dias.map(d => base.reduce((n, c) => n + c.msgs.filter(m => m.de === de && m.en >= d && m.en < d + DIA).length, 0));
  const cl = cuenta('cliente'), ia = cuenta('ia');
  const pct = total ? (ganados / total * 100).toLocaleString('es-PE', { maximumFractionDigits: 1 }) : '0';
  R.curva.replaceChildren(h('h2', {}, 'Conversión'), h('div', { class: 'grande-n' }, pct, h('small', {}, '%')), h('p', {}, `${ganados} de ${plural(total, 'cliente compró', 'clientes compraron')}`), grafico(cl, ia),
    h('div', { class: 'lee' }, h('i'), 'Escriben los clientes, 7 días', h('b', {}, cl.reduce((a, b) => a + b, 0))), h('div', { class: 'lee' }, h('i', { class: 'c' }), 'Responde la IA, 7 días', h('b', {}, ia.reduce((a, b) => a + b, 0))));

  const F = orden(base.filter(c => c.etapa < 5))[0];
  R.prim.replaceChildren(marca(), h('h2', {}, 'Atiende primero'), ...(F
    ? [h('h3', {}, F.nombre), h('p', {}, `${prioridad(F)[1]}. ${CANAL[F.canal][1]}, ${hace(ultimo(F).en)}.`), boton(prioridad(F)[2], 'flecha', () => abrir(F.id))]
    : [h('h3', {}, 'Todo al día'), h('p', {}, 'Ningún cliente espera por ti.')]));

  const act = base.filter(c => c.etapa < 5);
  R.datos.replaceChildren(h('h2', {}, 'Etapas'), ...[['En curso', act.length], ['Por cobrar', soles(monto(por[4]))], ['Cerrado', soles(monto(por[5]))]].map(([a, b]) => h('span', { class: 'dato' }, a, h('b', {}, b))));

  deslizar(R.nodos, () => {
    const vivos = new Set();
    R.C.forEach((c, i) => {
      const a = orden(L.filter(x => x.etapa === i));
      c.num.textContent = a.length;
      c.suma.textContent = monto(a) ? soles(monto(a)) : 'Sin monto';
      lista(c.cards, a, x => x.id, tarjeta, pintarTarjeta, R.nodos).vivos.forEach(v => vivos.add(v));
      const v = c.cards.querySelector('.vacio');
      if (!a.length && !v) c.cards.append(h('p', { class: 'vacio' }, 'Arrastra aquí una tarjeta.')); else if (a.length) v?.remove();
    });
    for (const [k, n] of R.nodos) if (!vivos.has(k)) { n.remove(); R.nodos.delete(k); }
  });
}
function tarjeta(c) {
  const n = h('article', { class: 'cli', 'data-id': c.id });
  const nombre = h('b'), msg = h('p'), pri = h('span'), t = h('time'), pt = h('span', { class: 'punto', title: 'Sin leer' });
  const sig = h('button', { class: 'ir', onclick: () => mover(c.id, E.contactos.find(x => x.id === c.id).etapa + 1) }, icono('sigue'));
  n.append(h('button', { class: 'q', onclick: () => { if (!n._arrastro) abrir(c.id); } }, cara(c.nombre), nombre, pt, sello(c.canal)), msg, h('div', { class: 'pie' }, pri, t, sig));
  Object.assign(n, { _p: { nombre, msg, pri, t, pt, sig } });
  return n;
}
function pintarTarjeta(n, c) {
  const p = n._p, [niv] = prioridad(c);
  p.nombre.textContent = c.nombre;
  p.msg.textContent = espera(c) ? 'La IA está escribiendo…' : ultimo(c).t;
  p.pri.className = 'pri ' + niv; p.pri.textContent = niv;
  p.t.textContent = hace(ultimo(c).en); p.pt.hidden = !c.sinLeer;
  p.sig.hidden = c.etapa > 4;
  if (c.etapa < 5) { p.sig.title = 'Pasar a ' + ETAPAS[c.etapa + 1]; p.sig.setAttribute('aria-label', p.sig.title); }
}
function mostrarCol(R, i) {
  const c = R.C[i].col, b = R.cols;
  b.scrollTo({ left: c.offsetLeft - b.offsetLeft - (b.clientWidth - c.offsetWidth) / 2, behavior: quieto.matches ? 'auto' : 'smooth' });
}
function grafico(a, b) {
  const W = 260, H = 74, mx = Math.max(1, ...a, ...b);
  const camino = v => {
    const P = v.map((n, i) => [i * W / 6, H - 6 - n / mx * (H - 14)]);
    return P.reduce((d, [x, y], i) => i ? `${d}C${(P[i - 1][0] + x) / 2} ${P[i - 1][1]} ${(P[i - 1][0] + x) / 2} ${y} ${x} ${y}` : `M${x} ${y}`, '');
  };
  const linea = (v, c, w) => s('path', { d: camino(v), fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' });
  return s('svg', { class: 'curva', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Mensajes por día en la última semana' }, linea(b, '#bdbcc3', 1.6), linea(a, '#101011', 2));
}
async function mover(id, etapa, deshacer) {
  const c = E.contactos.find(x => x.id === id), antes = c.etapa;
  if (etapa === antes) return pintar();
  c.etapa = etapa; c.actualizado = Date.now(); if (etapa > 4) c.asesor = false;
  pintar();
  const R = $('vista')._v;
  if (R?.C) { const r = R.C[etapa].col.getBoundingClientRect(), b = R.cols.getBoundingClientRect(); if (r.left < b.left || r.right > b.right) mostrarCol(R, etapa); }
  if (!deshacer) avisar(`${c.nombre} pasó a ${ETAPAS[etapa]}`, 'Deshacer', () => mover(id, antes, true));
  try { await hacer('mover', { id, etapa }); } catch (e) { c.etapa = antes; pintar(); avisar(e.message); }
}
// Arrastre con el mouse: la tarjeta sigue al puntero solo con transform, un cuadro a la vez.
function tomar(e) {
  const n = e.target.closest('.cli');
  if (!n || e.button || e.pointerType !== 'mouse' || e.target.closest('.ir')) return;
  const R = $('vista')._v, x0 = e.clientX, y0 = e.clientY, sx = R.cols.scrollLeft;
  let x = x0, y = y0, vivo = false, rq = 0, col = null;
  const cuadro = () => {
    rq = requestAnimationFrame(cuadro);
    const b = R.cols.getBoundingClientRect();
    if (x > b.right - 70) R.cols.scrollLeft += 11; else if (x < b.left + 70) R.cols.scrollLeft -= 11;
    n.style.transform = `translate(${x - x0 + R.cols.scrollLeft - sx}px,${y - y0}px) rotate(${Math.max(-3, Math.min(3, (x - x0) / 90))}deg)`;
    const s = R.C.find(c => { const r = c.col.getBoundingClientRect(); return x >= r.left && x < r.right; })?.col;
    if (s !== col) { col?.classList.remove('sobre'); (col = s)?.classList.add('sobre'); }
  };
  const mueve = ev => {
    x = ev.clientX; y = ev.clientY;
    if (!vivo && Math.hypot(x - x0, y - y0) > 6) { vivo = true; arrastra = n.dataset.id; n.classList.add('toma'); n._arrastro = true; cuadro(); }
  };
  const suelta = ev => {
    removeEventListener('pointermove', mueve); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta);
    if (!vivo) return;
    cancelAnimationFrame(rq); arrastra = null; col?.classList.remove('sobre');
    setTimeout(() => (n._arrastro = false));
    const a = n.getBoundingClientRect(), id = n.dataset.id;
    n.classList.remove('toma'); n.style.transform = '';
    const destino = ev.type === 'pointerup' && col ? +col.dataset.e : null;
    if (destino != null && destino !== E.contactos.find(c => c.id === id).etapa) mover(id, destino); else pintar();
    n.getAnimations().forEach(z => z.cancel());
    const b = n.getBoundingClientRect();
    if (!quieto.matches) { n.classList.add('viaja'); n.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 380, easing: CURVA }).finished.catch(() => {}).then(() => n.classList.remove('viaja')); }
  };
  addEventListener('pointermove', mueve); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
}

/* ---------- Prioridades ---------- */
function vistaPrioridad() {
  const R = montar('prioridad', () => ({ raiz: h('div', { class: 'tarj' }), nodos: new Map() }));
  const L = orden(visibles());
  R.raiz.replaceChildren(...L.map(c => {
    const p = prioridad(c);
    return h('button', { class: 'ren', onclick: () => abrir(c.id) }, cara(c.nombre), h('b', {}, h('span', {}, c.nombre), sello(c.canal)), h('span', { class: 'pri ' + p[0] }, p[0]), h('span', {}, p[2], h('small', {}, p[1])), h('small', {}, ETAPAS[c.etapa]), h('span', {}, c.lead.monto ? soles(c.lead.monto) : ''), icono('sigue'));
  }));
  if (!L.length) R.raiz.append(h('p', { class: 'vacio' }, 'Ningún cliente coincide. Cambia el canal o la búsqueda.'));
}

/* ---------- Chats ---------- */
function abrir(id) {
  sel = id; if (vista !== 'chat') ir('chat');
  abierto = true; detalle = false;
  const c = E.contactos.find(x => x.id === id);
  modo = c.simulado && !c.asesor ? 'cliente' : 'asesor';
  if (c.sinLeer) { c.sinLeer = 0; hacer('leido', { id }).catch(() => {}); }
  $('vista')._v.id = null;
  pintar();
}
function vistaChat() {
  const R = montar('chat', () => {
    const conv = h('div', { class: 'tarj lista' }), cab = h('div', { class: 'hcab' }), msgs = h('div', { id: 'msgs', 'aria-live': 'polite' }), modoC = h('div', { class: 'modo' });
    const txt = h('textarea', { 'aria-label': 'Mensaje', rows: 1, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } } });
    const arch = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true, onchange: async () => { const f = arch.files[0]; arch.value = ''; if (f) mandarCaptura({ id: sel }, () => deArchivo(f)); } });
    const adj = h('button', { type: 'button', class: 'adj', title: 'Enviar una captura de pago', 'aria-label': 'Enviar una captura de pago', onclick: () => arch.click() }, icono('foto'), arch);
    const form = h('form', { class: 'escribe', onsubmit: enviar }, modoC, h('div', { class: 'linea' }, adj, txt, h('button', { class: 'pastilla sola' }, 'Enviar')));
    const ficha = h('div', { class: 'tarj ficha' });
    return { raiz: h('div', { class: 'chats' }, conv, h('div', { class: 'tarj hilo' }, cab, msgs, form), ficha), conv, cab, msgs, form, modoC, txt, adj, ficha, id: null, borradores: {} };
  });
  const L = visibles().sort((a, b) => ultimo(b).en - ultimo(a).en);
  if (!E.contactos.some(c => c.id === sel)) sel = L[0]?.id || E.contactos[0]?.id;
  R.raiz.className = `chats${abierto ? ' abierto' : ''}${detalle ? ' confi' : ''}`;
  const { nodos, vivos } = lista(R.conv, L, c => c.id, c => {
    const b = h('b'), t = h('time'), p = h('p');
    return Object.assign(h('button', { class: 'cv', onclick: () => abrir(c.id) }, cara(c.nombre), b, t, p), { _p: { b, t, p } });
  }, (n, c) => {
    n._p.b.textContent = c.nombre; n._p.t.textContent = hace(ultimo(c).en).replace('hace ', '');
    n._p.p.textContent = espera(c) ? 'La IA está escribiendo…' : `${CANAL[c.canal][1]}: ${ultimo(c).t}`;
    n._p.p.style.fontWeight = c.sinLeer ? 600 : 400; n.setAttribute('aria-current', c.id === sel);
  });
  for (const [k, n] of nodos) if (!vivos.has(k)) { n.remove(); nodos.delete(k); }

  const c = E.contactos.find(x => x.id === sel);
  if (!c) { R.cab.replaceChildren(h('p', {}, 'Aún no hay chats. Pulsa «Probar como cliente».')); R.msgs.replaceChildren(); R.form.hidden = true; R.ficha.replaceChildren(); return; }
  R.form.hidden = false;
  const cambio = R.id !== c.id;
  if (cambio) {
    if (R.id) R.borradores[R.id] = R.txt.value;
    R.txt.value = R.borradores[c.id] || '';
    R.msgs.replaceChildren(); R.msgs._n = new Map(); R.id = c.id; R.fichaDe = null;
  }
  R.cab.replaceChildren(h('button', { class: 'mini solo-movil', onclick: () => { abierto = false; pintar(); } }, 'Chats'), cara(c.nombre), h('div', {}, h('h2', {}, c.nombre), h('p', {}, `${CANAL[c.canal][1]}${c.simulado ? ', de prueba' : ''}`)),
    h('button', { class: 'mini', 'aria-pressed': c.ia, title: c.ia ? 'Pausar la IA en este chat' : 'Activar la IA en este chat', onclick: () => hacer('ia', { id: c.id, activa: !c.ia }).catch(e => avisar(e.message)) }, c.ia ? 'IA activa' : 'IA en pausa'),
    h('button', { class: 'mini solo-medio', onclick: () => { detalle = !detalle; pintar(); } }, detalle ? 'Ver chat' : 'Ficha'));

  const abajo = cambio || R.msgs.scrollHeight - R.msgs.scrollTop - R.msgs.clientHeight < 90;
  const ENVIO = { enviando: 'enviando', enviado: 'enviado', simulado: 'de prueba', sin_conectar: 'no salió: canal sin conectar', error: 'no se pudo enviar' };
  const items = espera(c) ? [...c.msgs, { id: 'escribiendo', de: 'ia', puntos: true }] : c.msgs;
  const r = lista(R.msgs, items, m => m.id, m => {
    const n = h('div', { class: `msg ${m.de}${['ia', 'asesor'].includes(m.de) ? ' sale' : ''}` }, h('p', {}, m.puntos ? h('span', { class: 'puntos', 'aria-label': 'La IA está escribiendo' }, h('i'), h('i'), h('i')) : m.img ? h('img', { src: m.img, alt: 'Captura de pago' }) : m.t), h('small'));
    if (m.img) n.classList.add('foto');
    if (!cambio && !quieto.matches) n.animate([{ opacity: 0, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: CURVA });
    return n;
  }, (n, m) => { if (!m.puntos) n.lastChild.textContent = [m.de === 'ia' ? 'IA' : m.de === 'asesor' ? 'Asesor' : '', reloj(m.en), ENVIO[m.envio]].filter(Boolean).join(', '); });
  for (const [k, n] of r.nodos) if (!r.vivos.has(k)) { n.remove(); r.nodos.delete(k); }
  if (abajo) R.msgs.scrollTo({ top: R.msgs.scrollHeight, behavior: cambio || quieto.matches ? 'auto' : 'smooth' });

  if (!c.simulado) modo = 'asesor';
  R.modoC.hidden = !c.simulado;
  R.modoC.replaceChildren(...[['cliente', 'Escribir como cliente'], ['asesor', 'Como asesor']].map(([k, t]) => h('button', { type: 'button', class: 'mini', 'aria-pressed': modo === k, onclick: () => { modo = k; pintar(); R.txt.focus(); } }, t)));
  R.adj.hidden = !(c.simulado && modo === 'cliente' && E.pagos.activo);
  R.txt.placeholder = modo === 'cliente' ? 'Pregunta como cliente' : `Responde a ${c.nombre.split(' ')[0]}`;
  ficha(R, c);
}
async function enviar(e) {
  e.preventDefault();
  const R = $('vista')._v, t = R.txt.value.trim(), id = sel;
  if (!t) return;
  R.txt.value = '';
  try { await hacer(modo === 'cliente' ? 'probar' : 'enviar', { id, texto: t }); }
  catch (er) { avisar(er.message); traer(true).catch(() => {}); }
}
function ficha(R, c) {
  // Si estás escribiendo en la ficha no se redibuja encima de ti.
  if (R.fichaDe === c.id && R.ficha.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  R.fichaDe = c.id;
  const campo = (k, t, tipo = 'text') => h('label', {}, t, h('input', { type: tipo, value: c.lead[k] ?? '', onchange: ev => hacer('ficha', { id: c.id, lead: { [k]: ev.target.value } }).catch(er => avisar(er.message)) }));
  const nota = h('textarea', { rows: 2, placeholder: 'Escribe una nota interna', 'aria-label': 'Nota interna' });
  R.ficha.replaceChildren(
    h('section', {}, h('h2', {}, 'Etapa'), h('div', { class: 'pasos' }, ETAPAS.map((n, i) => h('button', { class: `paso${c.etapa < 6 && i < c.etapa ? ' hecho' : ''}${i === c.etapa ? ' aqui' : ''}`, onclick: () => mover(c.id, i) }, h('i', {}, c.etapa < 6 && i < c.etapa ? icono('ok') : null), n)))),
    h('section', {}, h('h2', {}, 'Ficha'), campo('nombre', 'Para quién'), campo('detalle', 'Detalle'), campo('interes', 'Interés'), campo('telefono', 'Teléfono', 'tel'), campo('monto', 'Monto en soles', 'number')),
    c.usadas.length ? h('section', {}, h('h2', {}, 'Lo que usó la IA'), c.usadas.map(f => h('div', { class: 'usada' }, h('b', {}, f[1]), f[2]))) : '',
    h('section', {}, h('h2', {}, 'Notas'), nota, h('div', { class: 'acciones', style: 'margin-top:8px' }, h('button', { class: 'mini', onclick: () => { const t = nota.value.trim(); if (t) { nota.value = ''; nota.blur(); hacer('nota', { id: c.id, texto: t }).catch(er => avisar(er.message)); } } }, 'Guardar nota')), c.notas.map(n => h('div', { class: 'usada' }, n.t, h('small', { style: 'display:block;color:var(--suave)' }, reloj(n.en))))),
    h('section', {}, h('h2', {}, 'Actividad'), [...c.registro].reverse().slice(0, 12).map(n => h('p', {}, `${n.t}, ${reloj(n.en)}`))));
}

/* ---------- Negocio ---------- */
function vistaNegocio() {
  montar('negocio', () => {
    const cont = h('div'), nombre = h('input', { value: E.negocio.nombre });
    const fila = (f = ['', '', '']) => { const n = h('div', { class: 'fneg' }, ...['Tema', 'Dato', 'Respuesta'].map((p, i) => h('input', { value: f[i], placeholder: p, 'aria-label': p })), h('button', { type: 'button', class: 'quita', 'aria-label': 'Quitar fila', onclick: () => n.remove() }, icono('x'))); return n; };
    cont.append(...E.negocio.filas.map(fila));
    const pega = h('textarea', { rows: 5, placeholder: 'Copia las filas en Google Sheets o Excel y pégalas aquí' });
    const guardar = async () => {
      const filas = [...cont.children].map(n => [...n.querySelectorAll('input')].map(i => i.value));
      try { E.negocio = await hacer('negocio', { nombre: nombre.value, filas }); avisar('Información guardada. La IA ya la usa.'); } catch (e) { avisar(e.message); }
    };
    const traerFilas = () => {
      const f = pega.value.split(/\r?\n/).map(l => l.split('\t')).filter(l => l.length >= 2 && l.some(x => x.trim())).map(l => (l.length === 2 ? ['General', ...l] : l.slice(0, 3)));
      if (!f.length) return avisar('No encontré columnas. Copia las celdas directamente desde la hoja.');
      if (/^tema$/i.test(f[0][0].trim())) f.shift();
      cont.append(...f.map(fila)); pega.value = ''; avisar(`${plural(f.length, 'fila agregada', 'filas agregadas')}. Revísalas y guarda.`);
    };
    return { raiz: h('div', { class: 'dos' },
      h('div', { class: 'tarj' }, h('h2', {}, 'Información del negocio'), h('p', { style: 'margin-bottom:14px' }, 'La IA solo responde con estas filas. Si algo no está aquí, pasa el chat a un asesor.'), h('label', { style: 'margin-bottom:14px' }, 'Nombre del negocio', nombre), cont, h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'pastilla sola clara', style: 'background:var(--gris)', onclick: () => { cont.append(fila()); cont.lastChild.firstChild.focus(); } }, 'Agregar fila'), h('button', { type: 'button', class: 'pastilla sola', onclick: guardar }, 'Guardar'))),
      h('div', { class: 'tarj' }, h('h2', {}, 'Traer desde una hoja'), h('p', {}, 'Tres columnas: tema, dato y respuesta.'), pega, h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'pastilla sola', onclick: traerFilas }, 'Agregar filas')))) };
  });
}

/* ---------- Conexiones ---------- */
function vistaConexion() {
  const R = montar('conexion', () => ({ raiz: h('div', { class: 'dos' }) }));
  const n = E.conexion, can = n.canales || {};
  const p = E.pagos, linea = (ini, t, d, ok, si, no) => h('div', { class: 'con' }, h('span', { class: 'cara' }, ini), h('div', {}, h('b', {}, t), h('p', {}, d)), h('span', { class: ok ? 'si' : 'no' }, ok ? si : no));
  const FALTA = { telegram: 'Un bot gratis. Es el más rápido para empezar.', whatsapp: 'Necesita un número libre y una app de Meta.', instagram: 'Necesita cuenta profesional y página de Facebook.', messenger: 'Necesita la página de Facebook del negocio.' };
  R.raiz.replaceChildren(
    h('div', { class: 'tarj pagos' },
      h('div', { class: 'pcab' }, h('div', {}, h('h2', {}, 'Pagos con Yape'), h('p', {}, 'El cliente manda su captura y el CRM revisa si el dinero llegó de verdad.')),
        h('button', { type: 'button', class: 'llave', role: 'switch', 'aria-checked': p.activo, 'aria-label': 'Verificar pagos con Yape', onclick: () => hacer('pagos', { activo: !p.activo }).then(() => traer(true)).then(() => avisar(E.pagos.activo ? 'Pagos encendidos' : 'Pagos apagados')).catch(e => avisar(e.message)) }, h('i'))),
      p.activo ? [
        linea('Y', 'Celular del dueño', p.senal ? `Última señal ${hace(p.senal)}.${p.ultimoPago ? ` Último pago ${hace(p.ultimoPago)}.` : ''}` : 'Avisa al CRM cada vez que entra un Yape.', p.senal, 'Conectado', 'Por conectar'),
        h('div', { class: 'acciones' }, h('button', { class: 'pastilla sola', onclick: dialogoCelular }, p.senal ? 'Ver conexión' : 'Conectar mi celular')),
        h('h2', { style: 'margin-top:24px' }, 'Pruébalo ahora'), h('p', {}, 'Sin celular y sin dinero real. Se abre el chat y ves la respuesta.'),
        h('div', { class: 'casos' }, ...[['real', 'Pago real', 'El dinero llegó. Pasa a Cerrado.'], ['falso', 'Captura falsa', 'El dinero nunca llegó. Tarda 40 segundos.'], ['repetido', 'Captura repetida', 'Otro cliente usa el mismo pago.']].map(([k, t, d]) => h('button', { type: 'button', onclick: e => probarPago(k, e.currentTarget) }, h('b', {}, t), h('span', {}, d)))),
      ] : ''),
    h('div', { class: 'tarj' }, h('h2', {}, 'Canales'), ['telegram', 'whatsapp', 'instagram', 'messenger'].map(k => {
      const f = linea(CANAL[k][0], CANAL[k][1], can[k] ? `Conectado. Último mensaje ${hace(can[k])}.` : FALTA[k]);
      f.lastChild.replaceWith(h('button', { type: 'button', class: 'mini', 'aria-label': `${can[k] ? 'Ver pasos de' : 'Conectar'} ${CANAL[k][1]}`, onclick: () => dialogoCanal(k) }, can[k] ? 'Ver pasos' : 'Conectar'));
      return f;
    })),
    h('div', { class: 'tarj' }, h('h2', {}, 'Sistema'),
      linea('n8', 'n8n', n.n8n ? `Respondió ${hace(n.n8n)}.` : n.n8nConfigurado ? 'Aún no se prueba.' : 'Falta N8N_WEBHOOK_URL.', n.n8n, 'Responde', 'Sin probar'),
      linea('BD', 'Base de datos', n.base, true, 'Activa'),
      h('div', { class: 'acciones' }, h('button', { class: 'pastilla sola', onclick: probarConexion }, 'Probar n8n')),
      h('h2', { style: 'margin-top:26px' }, 'Clientes de prueba'), h('p', {}, 'Sirven para mostrar el sistema. Bórralos antes de usarlo con clientes reales.'),
      h('div', { class: 'acciones' }, h('button', { class: 'mini', onclick: () => confirmar('¿Borrar los clientes de prueba?', 'Se borran los ejemplos y los chats que escribiste como cliente. Los clientes reales se quedan.', 'Borrar', () => hacer('ejemplos', { accion: 'borrar' }).then(() => traer(true))) }, 'Borrar'), h('button', { class: 'mini', onclick: () => hacer('ejemplos', { accion: 'restaurar' }).then(() => traer(true)).then(() => avisar('Ejemplos restaurados')).catch(e => avisar(e.message)) }, 'Restaurar ejemplos'))));
}
/* ---------- Pagos ---------- */
let ultimaReal = null;
const azar = n => String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0');
async function mandarCaptura(datos, hacerFoto) {
  try {
    const c = await hacer('captura', { ...datos, ...await hacerFoto() });
    abrir(c.id);
  } catch (e) { avisar(e.message); traer(true).catch(() => {}); }
}
async function probarPago(caso, b) {
  if (caso === 'repetido' && !ultimaReal) return avisar('Primero prueba «Pago real» y espera a que pase a Cerrado.');
  b.disabled = true;
  const y = caso === 'repetido' ? ultimaReal : { nombre: caso === 'real' ? 'Diego Rojas' : 'Marco Vega', monto: 20 + Math.floor(Math.random() * 1600) / 10, codigo: azar(3), operacion: azar(8) };
  try {
    if (caso === 'real') { await hacer('yapePrueba', y); ultimaReal = y; await new Promise(r => setTimeout(r, 2500)); }
    await mandarCaptura({ canal: 'telegram', nombre: caso === 'repetido' ? 'Luis Torres' : y.nombre, monto: y.monto }, () => deEjemplo(y));
  } catch (e) { avisar(e.message); }
  b.disabled = false;
}
/* ---------- Guías para conectar ---------- */
const copia = (t, v) => h('button', { type: 'button', class: 'mini', onclick: async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(v); b.textContent = 'Copiado'; } catch { b.textContent = 'No se pudo copiar'; } setTimeout(() => (b.textContent = t), 1600); } }, t);
const enlace = (t, href) => h('a', { href, target: '_blank', rel: 'noopener' }, t);
const paso = (t, d, ...x) => h('li', {}, h('b', {}, t), d && h('span', {}, d), x.length ? h('div', { class: 'acciones', style: 'margin-top:8px' }, ...x) : '');
const pasos = l => h('ol', { class: 'pasosc' }, ...l);
const nota = t => h('p', { class: 'consejo' }, t);
const cerrarGuia = () => h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'pastilla sola', onclick: () => $('dialogo').close() }, 'Listo'));
// Mientras la guía está abierta, mira si ya llegó la primera señal.
function vigilar(est, leer, texto) {
  const desde = leer() || 0;
  const r = setInterval(() => {
    if (!$('dialogo').open || !est.isConnected || !E) return clearInterval(r);
    ultimaAccion = Date.now();
    traer().then(() => { if ((leer() || 0) > desde) { est.textContent = texto; est.classList.add('listo'); clearInterval(r); } }).catch(() => {});
  }, 2500);
}
function dialogoCelular() {
  const url = location.origin + '/api/aviso', llave = E.pagos.llave, senal = E.pagos.senal || 0;
  let tipo = /iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : 'android';
  const est = h('p', { class: 'espera', role: 'status' }, senal ? `Ya está conectado. Última señal ${hace(senal)}.` : 'Esperando la señal de tu celular…');
  const GUIA = {
    android: () => [pasos([
      paso('Instala MacroDroid', '', enlace('Abrir en Play Store', 'https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid')),
      paso('Crea una macro y elige el disparador', 'Notificación, Notificación recibida, y marca solo Yape.'),
      paso('Agrega la acción Solicitud HTTP, tipo POST', 'Pega la dirección. En el cuerpo elige application/json y pega el texto.', copia('Copiar dirección', url), copia('Copiar texto', `{"llave": "${llave}", "titulo": "[not_title]", "texto": "[notification]"}`)),
      paso('Guarda y toca «Probar acciones»', 'Está en el menú de la macro. Aquí debe salir «Conectado».'),
    ]), nota('Quita a MacroDroid del ahorro de batería para que no se duerma.')],
    iphone: () => [nota('Necesita iOS 27 y un iPhone 11, SE de 2.ª generación o más nuevo. Usa Atajos, que ya viene en el iPhone.'), pasos([
      paso('Crea la automatización', 'En Atajos, crea una automatización nueva. Elige el disparador que se activa al recibir una notificación y marca Yape.'),
      paso('Que corra sola', 'Apaga la opción de preguntar antes de ejecutar.'),
      paso('Agrega la acción «Obtener contenido de URL»', 'Pega la dirección. En Método elige POST y en Cuerpo elige JSON.', copia('Copiar dirección', url)),
      paso('Agrega tres campos de texto al JSON', h('span', {}, h('code', {}, 'llave'), ': pega tu llave. ', h('code', {}, 'titulo'), ': elige la variable Notificación, Título. ', h('code', {}, 'texto'), ': elige la variable Notificación, Cuerpo.'), copia('Copiar llave', llave)),
      paso('Revisa los ajustes de Yape', 'Las notificaciones deben mostrar la vista previa, y Yape no debe tener activado «Requerir Face ID» de iOS. Si no, el aviso llega vacío o no llega.'),
      paso('Toca el botón de reproducir', 'Aquí debe salir «Conectado». Después haz un Yape de S/ 1 para confirmar que también lee el pago.'),
    ])],
  };
  const cuerpo = h('div', {}), elige = h('div', { class: 'elige dos-op' });
  const dib = () => {
    elige.replaceChildren(...[['android', 'Android'], ['iphone', 'iPhone']].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': k === tipo, onclick: () => { tipo = k; dib(); } }, n)));
    cuerpo.replaceChildren(...GUIA[tipo]());
  };
  dib();
  $('dialogo').replaceChildren(h('div', {}, h('h2', {}, 'Conecta tu celular'), h('p', { style: 'color:var(--suave)' }, 'Se hace una vez, en el celular donde recibes tus Yapes. Abre esta página ahí para copiar y pegar.'),
    elige, cuerpo, est,
    h('p', { style: 'color:var(--suave);font-size:14px' }, 'La llave es privada: no la compartas. ', h('button', { type: 'button', style: 'text-decoration:underline', onclick: () => { $('dialogo').close(); confirmar('¿Cambiar la llave?', 'El celular conectado dejará de avisar hasta que pegues la llave nueva.', 'Cambiar', () => hacer('pagos', { llave: 'nueva' }).then(() => traer(true)).then(() => avisar('Llave cambiada'))); } }, 'Cambiar llave')),
    cerrarGuia()));
  $('dialogo').showModal();
  vigilar(est, () => E.pagos.senal, 'Conectado. Tu celular ya avisa al CRM.');
}
const META = 'https://developers.facebook.com/apps/', EXPLORADOR = 'https://developers.facebook.com/tools/explorer/';
const REVISION = p => `Mientras Meta no apruebe ${p}, solo responde a personas con un rol en la app. Pide la revisión de la app y la verificación del negocio desde el primer día: demoran.`;
const appMeta = n => paso('Abre la app de Meta del cliente', `Una app tipo Negocios por cliente, creada desde su cuenta. Si ya hiciste una para otro canal, usa la misma. Agrégale ${n}.`, enlace('Abrir Meta for Developers', META));
const disparador = n => paso(`En n8n, abre el nodo «${n}»`, 'Pega el ID de la app. Crea la credencial: como token de acceso escribe el ID de la app, una barra | y la clave secreta, todo junto. La clave está en Configuración, Básica.');
const GUIAS = {
  telegram: { intro: 'Es gratis y no necesita revisión de nadie.', pasos: () => [
    paso('Crea el bot', 'Escríbele /newbot a @BotFather, ponle nombre y copia el token que te da.', enlace('Abrir @BotFather', 'https://t.me/BotFather')),
    paso('Pega el token en n8n', 'Abre el flujo «VIZIUM | CRM de chats», entra al nodo «Llega por Telegram» y crea la credencial. Usa la misma en «Enviar por Telegram».'),
    paso('Activa los dos nodos y publica', 'Clic derecho en cada nodo, Activate. Luego toca Publish.'),
    paso('Escríbele «Hola» al bot', 'Aquí debe salir «Conectado».'),
  ] },
  whatsapp: { intro: 'Usa un número libre. Si el número ya está en la app de WhatsApp, no lo muevas sin avisar al cliente: puede dejar de funcionar en su celular.', pasos: () => [
    appMeta('WhatsApp'),
    paso('Registra el número', 'En WhatsApp, Configuración de la API. Copia el identificador del número y el de la cuenta de WhatsApp Business.'),
    paso('Crea un token permanente', 'En Configuración del negocio, Usuarios del sistema: crea uno, asígnale la app y la cuenta de WhatsApp, y genera el token con estos permisos. El token de prueba vence en 24 horas.', copia('Copiar permisos', 'whatsapp_business_messaging, whatsapp_business_management'), enlace('Abrir Configuración del negocio', 'https://business.facebook.com/settings/')),
    paso('En n8n, abre «Llega por WhatsApp»', 'La credencial pide el ID de la app y la clave secreta. Están en Configuración, Básica.'),
    paso('Abre «Enviar por WhatsApp»', 'La credencial pide el token permanente y el ID de la cuenta. En el nodo pega el identificador del número. Usa la misma credencial en «Pedir enlace a WhatsApp» y «Bajar foto de WhatsApp».'),
    paso('Activa los cuatro nodos y publica', 'Clic derecho en cada nodo, Activate. Luego toca Publish. La app de Meta debe estar en modo Activo.'),
    paso('Une la app con la cuenta de WhatsApp', 'n8n no lo hace solo, y sin esto no llega ningún mensaje. En el Explorador elige POST, pega el token permanente, escribe el ID de la cuenta seguido de este texto y envía.', copia('Copiar /subscribed_apps', '/subscribed_apps'), enlace('Abrir Explorador', EXPLORADOR)),
    paso('Escribe «Hola» al número desde otro celular', 'Aquí debe salir «Conectado».'),
  ] },
  instagram: { intro: 'La cuenta debe ser profesional y estar enlazada a la página de Facebook del negocio.', pasos: () => [
    paso('Da permiso en Instagram', 'En la app: Configuración, Mensajes y respuestas a historias, Controles de mensajes, Herramientas conectadas. Activa «Permitir acceso a los mensajes».'),
    appMeta('Messenger, Instagram y Webhooks'),
    paso('Genera el token de la página', 'Hazlo con estos permisos. Tiene que ser de larga duración, si no vence en una hora.', copia('Copiar permisos', 'instagram_basic, instagram_manage_messages, pages_manage_metadata, pages_show_list, pages_messaging'), enlace('Abrir Explorador', EXPLORADOR)),
    disparador('Llega por Instagram'),
    paso('Abre «Enviar por Instagram o Messenger»', 'En la credencial pega el token de la página. Es el mismo para Instagram y Messenger.'),
    paso('Activa los dos nodos y publica', 'Clic derecho en cada nodo, Activate. Luego toca Publish.'),
    paso('Suscribe la página a los mensajes', 'En la app de Meta, abre la configuración de Messenger, busca la página y suscríbela al campo messages.'),
    paso('Escribe «Hola» desde otra cuenta', 'Usa una cuenta con rol en la app. Aquí debe salir «Conectado».'),
  ], fin: REVISION('instagram_manage_messages') },
  messenger: { intro: 'El cliente debe ser administrador de la página de Facebook.', pasos: () => [
    appMeta('Messenger y Webhooks'),
    paso('Genera el token de la página', 'En la configuración de Messenger, conecta la página y genera su token. Si lo sacas del Explorador, usa estos permisos.', copia('Copiar permisos', 'pages_messaging, pages_manage_metadata, pages_show_list'), enlace('Abrir Explorador', EXPLORADOR)),
    disparador('Llega por Messenger'),
    paso('Abre «Enviar por Instagram o Messenger»', 'En la credencial pega el token de la página.'),
    paso('Activa los dos nodos y publica', 'Clic derecho en cada nodo, Activate. Luego toca Publish.'),
    paso('Suscribe la página a los mensajes', 'En la app de Meta, abre la configuración de Messenger, busca la página y suscríbela al campo messages.'),
    paso('Escribe «Hola» a la página', 'Usa una cuenta con rol en la app. Aquí debe salir «Conectado».'),
  ], fin: REVISION('pages_messaging') },
};
function dialogoCanal(k) {
  const g = GUIAS[k], ya = E.conexion.canales?.[k], est = h('p', { class: 'espera', role: 'status' }, ya ? `Ya está conectado. Último mensaje ${hace(ya)}.` : 'Esperando el primer mensaje…');
  $('dialogo').replaceChildren(h('div', {}, h('h2', {}, `Conecta ${CANAL[k][1]}`), h('p', { style: 'color:var(--suave)' }, 'Lo hace una vez quien instala el sistema. El dueño del negocio entra a sus propias cuentas.'),
    nota(g.intro), pasos(g.pasos()), g.fin && nota(g.fin), est, cerrarGuia()));
  $('dialogo').showModal();
  vigilar(est, () => E.conexion.canales?.[k], `Conectado. Ya llegan los mensajes de ${CANAL[k][1]}.`);
}
async function probarConexion() {
  const antes = E.conexion.n8n || 0;
  avisar('Probando n8n…');
  try {
    await hacer('ping', {});
    for (let i = 0; i < 10; i++) { await new Promise(r => setTimeout(r, 900)); await traer(true); if ((E.conexion.n8n || 0) > antes) return avisar('n8n respondió bien.'); }
    avisar('n8n recibió el aviso, pero no contestó. Revisa la tabla vizium_config.');
  } catch (e) { avisar(e.message); }
}

const PINTAR = { embudo: vistaEmbudo, prioridad: vistaPrioridad, chat: vistaChat, negocio: vistaNegocio, conexion: vistaConexion };

/* ---------- Avisos y diálogos ---------- */
function avisar(t, accion, f) {
  const n = h('div', { class: 'aviso' }, t, accion && h('button', { onclick: () => { n.remove(); f(); } }, accion));
  $('avisos').replaceChildren(n);
  if (!quieto.matches) n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: CURVA });
  setTimeout(() => n.remove(), accion ? 6000 : 4200);
}
function dialogo(titulo, texto, cuerpo, txtBoton, f) {
  const er = h('p', { class: 'error', role: 'alert' }), ok = h('button', { class: 'pastilla sola' }, txtBoton);
  $('dialogo').replaceChildren(h('form', { onsubmit: async e => {
    e.preventDefault(); er.textContent = ''; ok.disabled = true;
    try { await f(); $('dialogo').close(); } catch (x) { er.textContent = x.message; } ok.disabled = false;
  } }, h('h2', {}, titulo), texto && h('p', { style: 'margin:0;color:var(--suave)' }, texto), cuerpo, er, h('div', { class: 'acciones', style: 'margin:0' }, ok, h('button', { type: 'button', class: 'pastilla sola clara', onclick: () => $('dialogo').close() }, 'Cancelar'))));
  $('dialogo').showModal();
}
const confirmar = (t, d, b, f) => dialogo(t, d, null, b, f);
function dialogoProbar() {
  let k = canal || 'telegram';
  const nombre = h('input', { value: 'Cliente de prueba', required: true, maxlength: 60 }), msg = h('textarea', { rows: 3, required: true }, 'Hola, ¿cuánto cuesta? Tengo dos hijos, de 7 y 11 años');
  const el = h('div', { class: 'elige' }), dib = () => el.replaceChildren(...Object.entries(CANAL).map(([c, [i, n]]) => h('button', { type: 'button', 'aria-pressed': c === k, onclick: () => { k = c; dib(); } }, h('span', { class: 'canal' }, i), n)));
  dib();
  dialogo('Probar como cliente', 'El mensaje pasa por n8n y la IA, igual que uno real.', [el, h('label', {}, 'Nombre', nombre), h('label', {}, 'Mensaje', msg)], 'Enviar mensaje', async () => {
    try { const c = await hacer('probar', { canal: k, nombre: nombre.value, texto: msg.value }); canal = ''; $('q').value = ''; abrir(c.id); } catch (e) { traer(true).catch(() => {}); throw e; }
  });
}
function dialogoClave() {
  const a = h('input', { type: 'password', autocomplete: 'current-password', required: true }), b = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
  dialogo('Cambiar contraseña', 'Se cerrarán las demás sesiones abiertas.', [h('label', {}, 'Contraseña actual', a), h('label', {}, 'Contraseña nueva, 10 caracteres o más', b)], 'Cambiar', async () => { await pedir('/api/panel/clave', { actual: a.value, nueva: b.value }); avisar('Contraseña cambiada'); });
}

/* ---------- Entrada y salida ---------- */
function mostrarAcceso() { clearTimeout(reloj1); E = null; version = ''; $('dialogo').close(); $('app').hidden = true; $('acceso').hidden = false; $('clave').value = ''; }
async function mostrarApp() {
  await traer(true);
  $('cCorreo').textContent = correo; $('cIni').textContent = correo[0].toUpperCase();
  $('acceso').hidden = true; $('app').hidden = false;
  pintar(); despertar();
}
$('fAcceso').onsubmit = async e => {
  e.preventDefault(); $('eAcceso').textContent = ''; $('bAcceso').disabled = true;
  try {
    correo = (await pedir('/api/sesion', { correo: $('correo').value, clave: $('clave').value })).correo;
    await traer(true);
    await parpadear(mostrarApp);
  } catch (er) { $('eAcceso').textContent = er.message; }
  $('bAcceso').disabled = false;
};
$('ver').onclick = () => { const v = $('clave').type === 'password'; $('clave').type = v ? 'text' : 'password'; $('ver').textContent = v ? 'Ocultar' : 'Ver'; $('ver').setAttribute('aria-pressed', v); };
$('bCuenta').onclick = () => { const m = $('mCuenta'); m.hidden = !m.hidden; $('bCuenta').setAttribute('aria-expanded', !m.hidden); };
$('mCuenta').onclick = async e => {
  $('mCuenta').hidden = true;
  if (e.target.dataset.hacer === 'clave') dialogoClave();
  if (e.target.dataset.hacer === 'salir') { await pedir('/api/sesion', null, 'DELETE').catch(() => {}); vista = 'embudo'; $('vista').replaceChildren(); $('vista')._v = null; await parpadear(mostrarAcceso); }
};
addEventListener('click', e => { if (!e.target.closest('.cuenta')) $('mCuenta').hidden = true; });
$('probar').onclick = dialogoProbar;
$('estado').onclick = () => ir('conexion');
$('q').oninput = () => pintar();
addEventListener('pointerdown', () => (ultimaAccion = Date.now()), { passive: true });
$('bAcceso').firstChild.append(icono('flecha')); $('probar').firstChild.append(icono('flecha')); $('eBola').append(icono('rayo')); $('bBuscar').append(icono('buscar'));

// Textura de la escena: se dibuja una vez y queda como imagen fija.
{
  let r = 7; const az = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const m = document.querySelector('#motas');
  for (let i = 0; i < 70; i++) { const a = az() * 6.283, d = Math.sqrt(az()) * 142; m.append(s('circle', { cx: 250 + Math.cos(a) * d, cy: 120 + Math.sin(a) * d, r: .7 + az() * 1.7, fill: '#6f6e76', opacity: .25 + az() * .4 })); }
  const o = document.querySelector('#ondas');
  for (let i = 0; i < 9; i++) o.append(s('path', { d: `M${1000 + i * 26} -40C${1130 + i * 30} ${20 + i * 26} ${1390 + i * 16} ${-10 + i * 34} 1660 ${120 + i * 36}V-60Z`, fill: 'url(#onda)', opacity: .5 }));
  const t = document.querySelector('#terrazo');
  for (let i = 0; i < 46; i++) { const u = az(), v = az(), x = -20 + 210 * u + 200 * v, y = 792 - 56 * u + 66 * u * v + 70 * v * (1 - u) * .95, g = 3 + az() * 7; t.append(s('path', { d: `M${x} ${y}l${g} ${-g * .3} ${g * .5} ${g * .35} ${-g * .8} ${g * .4}z`, fill: ['#8d8c94', '#b9b8be', '#5d5c64'][i % 3], opacity: .7 })); }
}
const inicio = pedir('/api/sesion').then(async d => { if (d.correo) { correo = d.correo; await mostrarApp(); } else $('acceso').hidden = false; }).catch(e => { $('acceso').hidden = false; $('eAcceso').textContent = e.message; });
let vista1 = false;
try { vista1 = sessionStorage.getItem('vizium.ojo'); sessionStorage.setItem('vizium.ojo', '1'); } catch {}
if (vista1) { inicio.then(() => { document.body.classList.remove('cubierto'); $('intro').hidden = true; }); } else abrirOjo();
