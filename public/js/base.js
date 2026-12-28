// Utilidades pequeñas: crear nodos, íconos, formatos y movimiento.
export const $ = id => document.getElementById(id);
export function h(etq, attrs = {}, ...hijos) {
  const e = document.createElement(etq);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, v); continue; }
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat().filter(x => x != null && x !== false));
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
export function s(etq, attrs = {}, ...hijos) {
  const e = document.createElementNS(NS, etq);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...hijos);
  return e;
}
const TRAZOS = {
  embudo: 'M4 5h16M7 10.500h10M10 16h4M12 19.500v.01', prioridad: 'M12 4v9M12 17.500v.01M4.500 20h15L12 3z',
  chat: 'M4 6.500A2.500 2.500 0 016.500 4h11A2.500 2.500 0 0120 6.500v7a2.500 2.500 0 01-2.500 2.500H10l-4.500 4V16A2 2 0 014 14z',
  negocio: 'M5 4h11l3 3v13H5zM9 10h6M9 14h6', conexion: 'M9 7V3M15 7V3M6.500 7h11v4a5.500 5.500 0 01-11 0zM12 16.500V21',
  flecha: 'M7 17L17 7M9 7h8v8', sigue: 'M9 5l7 7-7 7', buscar: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16.500 16.500L20 20',
  rayo: 'M13 3L6 13.500h5L10.500 21 18 10.500h-5z', mas: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', ok: 'M4 12.500l5 5L20 6.500',
  foto: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z',
};
export const icono = n => s('svg', { class: 'icono', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: TRAZOS[n] }));
export const marca = () => { const u = s('use'); u.setAttribute('href', '#ojo'); return s('svg', { class: 'grabado', 'aria-hidden': 'true' }, u); };

const D = 864e5;
export const hace = t => {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d`;
};
export const reloj = t => {
  const d = new Date(t), hora = d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
  return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}, ${hora}`;
};
export const soles = n => 'S/ ' + Math.round(n).toLocaleString('es-PE');
export const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
export const DIA = D;

export const quieto = matchMedia('(prefers-reduced-motion: reduce)');
export const CURVA = 'cubic-bezier(.22,.9,.24,1)';

// Reutiliza los nodos que ya existen en vez de rehacer la lista: no parpadea ni pierde el foco.
export function lista(cont, datos, clave, crear, pintar, nodos = cont._n ??= new Map()) {
  const vivos = new Set();
  let antes = null;
  for (const d of datos) {
    const k = clave(d);
    vivos.add(k);
    let n = nodos.get(k);
    if (!n) nodos.set(k, (n = crear(d)));
    pintar(n, d);
    const sitio = antes ? antes.nextSibling : cont.firstChild;
    if (n !== sitio || n.parentNode !== cont) cont.insertBefore(n, sitio);
    antes = n;
  }
  return { nodos, vivos };
}
// FLIP: mide dónde estaba cada tarjeta, cambia el DOM y la desliza desde ahí solo con transform.
export function deslizar(nodos, cambiar, ms = 520) {
  if (quieto.matches) return cambiar();
  const antes = new Map([...nodos.values()].filter(n => n.isConnected).map(n => [n, n.getBoundingClientRect()]));
  cambiar();
  const mov = [];
  for (const n of nodos.values()) {
    if (!n.isConnected) continue;
    const a = antes.get(n), b = n.getBoundingClientRect();
    if (!a) { mov.push([n, 0, 14, true]); continue; }
    const x = a.left - b.left, y = a.top - b.top;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) mov.push([n, x, y, false]);
  }
  for (const [n, x, y, nuevo] of mov) {
    const lejos = Math.abs(x) > 60;
    if (lejos) n.classList.add('viaja');
    const cuadros = nuevo
      ? [{ transform: 'translateY(14px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }]
      : lejos
        ? [{ transform: `translate(${x}px,${y}px)` }, { transform: `translate(${x * .4}px,${y * .4 - 14}px) scale(1.04)`, offset: .3 }, { transform: 'none' }]
        : [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }];
    n.animate(cuadros, { duration: lejos ? ms + 120 : ms, easing: CURVA }).finished.catch(() => {}).then(() => n.classList.remove('viaja'));
  }
}
