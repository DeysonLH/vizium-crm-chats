// La identidad de VIZIUM: el ojo que se abre. Mismos tiempos y curvas que la portada de AcademiGO.
// Los párpados se dibujan en canvas y lo demás solo cambia opacidad, para que lo mueva la GPU.
const raiz = document.getElementById('intro');
const [papel, velo, firma, lienzo] = raiz.children;
const palabra = firma.querySelector('.palabra');
const ctx = lienzo.getContext('2d');
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const suave = v => { const f = Math.min(1, Math.max(0, v)); return f * f * (3 - 2 * f); };
let w = 0, h = 0, retrato = 1, cuadro = 0;

function medir() {
  const d = Math.min(devicePixelRatio || 1, 2);
  w = innerWidth; h = innerHeight;
  lienzo.width = w * d; lienzo.height = h * d;
  ctx.setTransform(lienzo.width / 1200, 0, 0, lienzo.height / 680, 0, 0);
  retrato = Math.min(1, Math.max(.48, w / h));
  firma.style.width = 600 * Math.min((w / 1200) * (w < h ? 1.55 : 1), h / 680) + 'px';
}
function parpados(alto, lado) {
  const c = alto * 1.33;
  ctx.clearRect(0, 0, 1200, 680);
  ctx.beginPath();
  ctx.rect(-2, -2, 1204, 684);
  ctx.moveTo(-30, 340 - lado);
  ctx.bezierCurveTo(290, 340 - c, 910, 340 - c, 1230, 340 - lado);
  ctx.lineTo(1230, 340 + lado);
  ctx.bezierCurveTo(910, 340 + c, 290, 340 + c, -30, 340 + lado);
  ctx.closePath();
  ctx.fillStyle = '#000';
  ctx.fill('evenodd');
}
const animar = (ms, dibujar) => new Promise(fin => {
  cancelAnimationFrame(cuadro);
  let t0;
  const seguro = setTimeout(listo, ms + 900);
  function listo() { cancelAnimationFrame(cuadro); clearTimeout(seguro); fin(); }
  cuadro = requestAnimationFrame(function paso(t) {
    t0 ??= t;
    const p = Math.min(1, (t - t0) / ms);
    dibujar(p);
    if (p < 1) cuadro = requestAnimationFrame(paso); else listo();
  });
});
const op = (e, v) => (e.style.opacity = v);

export async function abrirOjo() {
  document.body.classList.remove('cubierto');
  if (quieto.matches) { raiz.hidden = true; return; }
  raiz.hidden = false; op(raiz, 1); medir();
  addEventListener('resize', medir);
  let salto = false;
  const saltar = e => { if (e.type === 'pointerdown' || e.key === 'Escape') salto = true; };
  addEventListener('keydown', saltar); addEventListener('pointerdown', saltar);
  let extra = 0;
  await animar(2400, p => {
    if (salto) extra = Math.min(1, extra + .06);
    const t = Math.max(p * 4.56, extra * 4.56);
    const abre = suave((t - .55) / 1.25) * retrato, suelta = suave((t - 3.46) / .95);
    parpados(275 * abre + 490 * suelta, 67 * abre + 760 * suelta);
    op(velo, 1 - suave((t - .72) / .42));
    op(papel, 1 - suave((t - 3.43) / .65));
    op(firma, suave((t - 1.01) / .65) * (1 - suave((t - 3.43) / .6)));
    op(palabra, suave((t - 1.73) / .55));
  });
  removeEventListener('resize', medir); removeEventListener('keydown', saltar); removeEventListener('pointerdown', saltar);
  raiz.hidden = true;
}
// Un parpadeo entre pantallas: cierra, cambia lo que hay detrás y vuelve a abrir.
export async function parpadear(cambiar) {
  if (quieto.matches) { await cambiar(); return; }
  for (const e of [papel, velo, firma]) op(e, 0);
  raiz.hidden = false; op(raiz, 1); medir();
  const a = v => parpados(765 * v, 827 * v);
  await animar(300, p => a(1 - suave(p)));
  await cambiar();
  await animar(560, p => a(suave(p)));
  raiz.hidden = true;
}
