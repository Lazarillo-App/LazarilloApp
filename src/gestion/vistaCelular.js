// Versión celular del Panel (/m), igual que en lazarillo_gestion (Diego 28/10/2026: "¿no debería darse
// cuenta solo?"). En un teléfono, /gestion abre /m salvo que se haya pedido el Panel completo desde /m
// («Abrir el Panel completo» → vale hasta cerrar el navegador). Entrar a /m borra esa elección.
const CLAVE = 'gestion:vista';

// Teléfonos (no tablets: un iPad o un Android sin "Mobile" se quedan con el Panel).
export function esCelular(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  return !!ua && /iPhone|iPod|Android.+Mobile|Windows Phone|Mobile Safari/i.test(ua) && !/iPad|Tablet/i.test(ua);
}
// El Panel completo se recuerda SOLO mientras dura la sesión del navegador (Diego 01/12/2026: «Resultados en
// el celu no me abre en la vista mobile»). Antes quedaba guardado para siempre en localStorage y no había
// forma de volver: una vez tocado «Abrir el Panel completo», /gestion no abría más /m.
try { if (typeof localStorage !== 'undefined') localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
const leer = () => { try { return sessionStorage.getItem(CLAVE); } catch { return null; } };
const escribir = (v) => { try { if (v) sessionStorage.setItem(CLAVE, v); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };

export const elegirPanelCompleto = () => escribir('completa');
export const elegirVersionCelular = () => escribir(null);
// ¿Hay que mandar /gestion a /m?
export const irACelular = () => esCelular() && leer() !== 'completa';
