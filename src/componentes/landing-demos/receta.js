// Captura de la app para «Mirá cómo funciona» de la landing (07/12/2026, receta con foto).
// Números y nombres cambiados: no son datos reales de ningún cliente. La foto del plato va
// aparte (DEMO_RECETA_FOTO), encima del hueco de la captura.
// La imagen va partida en pedazos para poder subirla como texto.
import p1 from './receta-1';
import p2 from './receta-2';
import p3 from './receta-3';
import p4 from './receta-4';
import p5 from './receta-5';
import p6 from './receta-6';
import p7 from './receta-7';
import p8 from './receta-8';
import p9 from './receta-9';
import p10 from './receta-10';
import p11 from './receta-11';

export const DEMO_RECETA = 'data:image/webp;base64,' + [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11].join('');
// Dónde va la foto dentro de la captura, en % del ancho y alto de la imagen.
export const DEMO_RECETA_FOTO = {
  src: 'https://res.cloudinary.com/dswq8sjxr/image/upload/w_320,h_320,c_fill,q_auto,f_auto/v1796313561/lazarillo/recetas/475/receta_1839_1796313560796_0.jpg',
  left: 1.94, top: 1.73, width: 10.6, height: 16.29,
};
