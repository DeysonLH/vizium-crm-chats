// Imágenes para el módulo de pagos: achica la foto del usuario o dibuja una captura de ejemplo.
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
const mini = c => {
  const k = Math.min(1, 260 / c.width), m = lienzo(c.width * k, Math.min(c.height * k, 420));
  m.getContext('2d').drawImage(c, 0, 0, c.width * k, c.height * k);
  return m.toDataURL('image/jpeg', .62);
};
const salida = c => ({ foto: c.toDataURL('image/jpeg', .86), mini: mini(c) });

export async function deArchivo(f) {
  let b;
  try { b = await createImageBitmap(f); } catch { throw new Error('No se pudo abrir la imagen. Usa JPG, PNG o WebP.'); }
  const k = Math.min(1, 1500 / Math.max(b.width, b.height)), c = lienzo(b.width * k, b.height * k), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return salida(c);
}
export function deEjemplo({ nombre, monto, codigo, operacion }) {
  const c = lienzo(720, 900), x = c.getContext('2d');
  const t = (s, y, z, p = 500, col = '#101011') => { x.font = `${p} ${z}px "Inter Tight", sans-serif`; x.fillStyle = col; x.fillText(s, 360, y); };
  x.fillStyle = '#ecebee'; x.fillRect(0, 0, 720, 900);
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(50, 50, 620, 800, 44); x.fill();
  x.textAlign = 'center';
  t('COMPROBANTE DE EJEMPLO', 130, 26, 600, '#66656c');
  t('Pago enviado', 215, 44, 600);
  t('S/ ' + monto.toFixed(2), 325, 92, 700);
  t(nombre, 390, 34);
  t(new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }), 440, 26, 500, '#66656c');
  t('CÓDIGO DE SEGURIDAD', 530, 24, 600, '#66656c');
  [...codigo].forEach((d, i) => { x.fillStyle = '#ecebee'; x.beginPath(); x.roundRect(235 + i * 88, 555, 74, 90, 18); x.fill(); x.font = '700 52px "Inter Tight", sans-serif'; x.fillStyle = '#101011'; x.fillText(d, 272 + i * 88, 618); });
  t('N.º de operación', 725, 24, 600, '#66656c');
  t(operacion, 775, 38, 600);
  return salida(c);
}
