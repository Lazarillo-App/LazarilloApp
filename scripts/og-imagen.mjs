// Imagen para compartir el link (og:image, 1200×630): la que muestran WhatsApp, LinkedIn y Google
// (Diego 14/12/2026, SEO). Se arma en cada build con el logo y Anthony que ya están en el repo,
// así no hay que subir una imagen aparte. Usa pngjs (viene con qrcode); si faltara, avisa y sigue.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PNG;
try { ({ PNG } = createRequire(import.meta.url)('pngjs')); } catch {
  console.warn('[og-imagen] no está pngjs: el build sigue sin og-lazarillo.png');
  process.exit(0);
}

const W = 1200, H = 630;
const FONDO = [18, 18, 31];      // #12121F, el azul noche de la página
const CELESTE = [91, 194, 234];  // #5BC2EA
const leer = (f) => PNG.sync.read(fs.readFileSync(path.join(raiz, 'src/assets/brand', f)));
const out = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) out.data.set([...FONDO, 255], i * 4);

// Pega una imagen escalada (promedio de varias muestras por píxel, para que el achique se vea prolijo).
function pegar(img, x0, y0, w, h) {
  const sx = img.width / w, sy = img.height / h;
  const k = Math.max(2, Math.ceil(Math.max(sx, sy)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const px = Math.min(img.width - 1, Math.floor((x + (i + 0.5) / k) * sx));
      const py = Math.min(img.height - 1, Math.floor((y + (j + 0.5) / k) * sy));
      const o = (py * img.width + px) * 4, al = img.data[o + 3] / 255;
      r += img.data[o] * al; g += img.data[o + 1] * al; b += img.data[o + 2] * al; a += al;
    }
    const n = k * k; a /= n;
    if (a <= 0) continue;
    const dx = x0 + x, dy = y0 + y;
    if (dx < 0 || dy < 0 || dx >= W || dy >= H) continue;
    const d = (dy * W + dx) * 4;
    const col = [r / n / a, g / n / a, b / n / a];
    for (let c = 0; c < 3; c++) out.data[d + c] = Math.round(col[c] * a + out.data[d + c] * (1 - a));
  }
}
const rect = (x0, y0, w, h, col) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.data.set(col, (y * W + x) * 4);
};

const logo = leer('logo-light.png');
const anthony = leer('anthony.png');
const lw = 560, lh = Math.round(logo.height * lw / logo.width);
const ah = 560, aw = Math.round(anthony.width * ah / anthony.height);
const ly = Math.round((H - lh) / 2) - 20;
pegar(logo, 80, ly, lw, lh);
rect(84, ly + lh + 34, 120, 8, CELESTE);
pegar(anthony, W - aw - 70, H - ah, aw, ah);

fs.writeFileSync(path.join(raiz, 'dist/og-lazarillo.png'), PNG.sync.write(out, { colorType: 2 }));
console.log('[og-imagen] dist/og-lazarillo.png');
