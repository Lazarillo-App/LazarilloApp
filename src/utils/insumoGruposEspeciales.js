// src/utils/insumoGruposEspeciales.js
// Única fuente de verdad para detectar las 3 agrupaciones fijas de Insumos
// (Todo/Sin agrupación, Discontinuados, Elaborados — todas filas reales de la
// tabla `agrupaciones`, reconocidas por NOMBRE porque no hay columna/flag que
// las marque) y el criterio canónico de "¿este insumo es elaborado?". Antes
// esto estaba triplicado/septuplicado con pequeñas inconsistencias entre
// InsumosMain.jsx, InsumosSidebar.jsx, InsumosTable.jsx, apiInsumosTodo.js,
// useInsumos.js e InsumoRubroAccionesMenu.jsx.
const norm = (s) => String(s || '').trim().toLowerCase();

export const esTodoGroup = (g) => {
  const n = norm(g?.nombre);
  return ['todo', 'sin agrupacion', 'sin agrupación', 'sin agrupar', 'sin grupo'].includes(n);
};

export const esDiscontinuadosGroup = (g) => {
  const n = norm(g?.nombre);
  return n === 'discontinuados' || n === 'descontinuados';
};

export const esElaboradosGroup = (g) => norm(g?.nombre) === 'elaborados';

export const esTop20Group = (g) => norm(g?.nombre) === 'top 20';

// Criterio canónico, con prioridad: receta real activa > flag individual >
// flag del rubro > nombre del rubro que sugiera "elaborado". `resolveRubroInfo`
// recibe el insumo y devuelve { nombre, es_elaborador } o null (mismo shape
// que `resolveRubroInfo` de InsumosMain.jsx) — se inyecta para no acoplar
// este módulo a los mapas de rubros de cada caller.
export const esInsumoElaborado = (insumo, resolveRubroInfo) => {
  if (insumo?.receta_updated_at != null) return true;
  if (insumo?.es_elaborado === true) return true;
  if (insumo?.es_elaborado === false) return false;
  const info = typeof resolveRubroInfo === 'function' ? resolveRubroInfo(insumo) : null;
  const esElaboradorPorFlag = info?.es_elaborador === true;
  const nombreRubro = info?.nombre || String(insumo?.rubro_nombre || insumo?.rubroNombre || '');
  return esElaboradorPorFlag || norm(nombreRubro).includes('elaborado');
};

// «Nuevos» (Diego 07/12/2026): los últimos 10 insumos dados de alta, sin la carga inicial (un día con 50
// altas o más es la primera sincronización o una importación). Vista virtual, igual que en Artículos: la
// lista la arma el servidor (GET /businesses/:id/nuevos) e InsumosMain se queda con los que se ven.
export const NUEVOS_INS_ID = -97;
export const NUEVOS_INS_CANTIDAD = 10;
export const grupoNuevosInsumos = Object.freeze({ id: NUEVOS_INS_ID, nombre: 'Nuevos', items: [], _virtual: true });
export const esNuevosInsumos = (gOId) => Number(typeof gOId === 'object' && gOId !== null ? gOId.id : gOId) === NUEVOS_INS_ID;

// «A revisar» (Diego 16/12/2026, #236): los insumos cuyo consumo según recetas no cierra con lo comprado,
// de mayor a menor desfasaje en pesos. Vista virtual: la arma el servidor (GET …/gestion/insumos/consumo),
// cada insumo en su ciclo de reposición. Igual que «A revisar» de Artículos.
export const A_REVISAR_INS_ID = -98;
export const grupoARevisarInsumos = Object.freeze({ id: A_REVISAR_INS_ID, nombre: 'A revisar', items: [], _virtual: true });
export const esARevisarInsumos = (gOId) => Number(typeof gOId === 'object' && gOId !== null ? gOId.id : gOId) === A_REVISAR_INS_ID;
// Vistas automáticas de solo lectura (no son filas de `agrupaciones`).
export const esVistaAutoInsumos = (gOId) => esNuevosInsumos(gOId) || esARevisarInsumos(gOId);
// Entra a «A revisar» lo que se desvía 15 % o más y al menos $ 50.000 en su ciclo.
export const REVISAR_MIN_PCT = 15;
export const REVISAR_MIN_PESOS = 50000;
