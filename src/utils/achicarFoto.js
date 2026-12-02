// src/utils/achicarFoto.js
// Achica una foto en el navegador antes de subirla o guardarla.
// Una foto de celular (3–5 MB, 4000 px) queda en ~150–300 KB a 1600 px, sin que se note en pantalla,
// y sube mucho más rápido con datos móviles. Una sola función para todos los lugares que suben fotos.
//
//   const liviana = await achicarFoto(file);                    // fotos: 1600 px, JPG calidad 0,8
//   const logo    = await achicarFoto(file, { lado: 800 });     // logos: PNG/WebP conservan la transparencia
//
// Si no es una imagen que se pueda achicar (GIF, SVG, HEIC que el navegador no lee) o si el resultado
// no pesa menos, devuelve el archivo original: nunca rompe una subida.

export const LADO_FOTO = 1600;
export const CALIDAD_FOTO = 0.8;
const NO_TOCAR = /image\/(gif|svg\+xml)/i;
const CON_TRANSPARENCIA = /image\/(png|webp)/i;

async function decodificar(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* sigue con <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

const aBlob = (canvas, tipo, calidad) => new Promise((res) => canvas.toBlob(res, tipo, calidad));

export async function achicarFoto(file, { lado = LADO_FOTO, calidad = CALIDAD_FOTO } = {}) {
  if (!file || !/^image\//i.test(file.type || '') || NO_TOCAR.test(file.type)) return file;
  let img;
  try { img = await decodificar(file); } catch { return file; }
  const ancho = img.width || img.naturalWidth;
  const alto = img.height || img.naturalHeight;
  if (!ancho || !alto) return file;

  const escala = Math.min(1, lado / Math.max(ancho, alto));
  // Ya chica y liviana: no se toca (ni se recomprime).
  if (escala === 1 && file.size <= 300 * 1024) { img.close?.(); return file; }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ancho * escala);
  canvas.height = Math.round(alto * escala);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  const transparente = CON_TRANSPARENCIA.test(file.type);
  if (!transparente) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close?.();

  const tipo = transparente ? file.type : 'image/jpeg';
  const blob = await aBlob(canvas, tipo, calidad);
  if (!blob || blob.size >= file.size) return file;
  const ext = tipo === 'image/jpeg' ? 'jpg' : tipo.split('/')[1];
  const nombre = `${(file.name || 'foto').replace(/\.[^.]+$/, '')}.${ext}`;
  return new File([blob], nombre, { type: tipo, lastModified: Date.now() });
}

// Lo mismo, pero devuelve un data URL (para los lugares que hoy guardan la foto en texto).
export async function achicarFotoADataUrl(file, opciones) {
  const liviana = await achicarFoto(file, opciones);
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = rej;
    fr.readAsDataURL(liviana);
  });
}
