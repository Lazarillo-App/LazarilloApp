// src/utils/buscarTexto.js
//
// Búsqueda por palabras sueltas (Diego 17/12/2026: «escribí pan molde y aparecía vacío,
// y era pan de molde blanco»). Cada palabra escrita tiene que estar en el nombre, en
// cualquier orden, sin importar mayúsculas ni tildes: «pan molde», «molde pan» y
// «PAN MÓLDE» encuentran «Pan de molde blanco».

export const normalizarTexto = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9ñ\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const palabrasDe = (q) => normalizarTexto(q).split(' ').filter(Boolean);

/** true si cada palabra de `q` aparece dentro de `texto` (q vacío = coincide). */
export function coincidePalabras(texto, q) {
  const palabras = Array.isArray(q) ? q : palabrasDe(q);
  if (!palabras.length) return true;
  const t = normalizarTexto(texto);
  return palabras.every((p) => t.includes(p));
}
