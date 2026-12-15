// src/utils/articuloGruposEspeciales.js
// Única fuente de verdad para detectar las agrupaciones fijas de Artículos
// (Sin agrupación/Todo, Discontinuados, Promociones, Top 20 — todas filas
// reales de la tabla `agrupaciones`, reconocidas por NOMBRE porque no hay
// columna/flag que las marque). Antes esto estaba duplicado (con pequeñas
// inconsistencias) en SidebarCategorias.jsx, TablaArticulos.jsx,
// ArticulosMain.jsx y ArticuloAccionesMenu.jsx.
const norm = (s) => String(s || '').trim().toLowerCase();

export const esTodoGroup = (g) => {
  const n = norm(g?.nombre);
  return ['todo', 'sin agrupacion', 'sin agrupación', 'sin agrupar', 'sin grupo'].includes(n);
};

export const esDiscontinuadosGroup = (g) => {
  const n = norm(g?.nombre);
  return n === 'discontinuados' || n === 'descontinuados';
};

export const esPromoGroup = (g) => norm(g?.nombre) === 'promociones';

export const esTop20Group = (g) => norm(g?.nombre) === 'top 20';

// «Venden poco» (Diego 11/11): los artículos que suman el último 5 % del ingreso
// del período (letra C), solo los que vendieron. No es una fila de `agrupaciones`:
// es una vista virtual con id fijo negativo, calculada en ArticulosMain igual que el Top 20.
export const VENDEN_POCO_ID = -95;
export const grupoVendenPoco = Object.freeze({ id: VENDEN_POCO_ID, nombre: 'Venden poco', articulos: [], _virtual: true });
export const esVendenPocoGroup = (g) => Number(g?.id) === VENDEN_POCO_ID;
// Vistas automáticas (Top 20, Venden poco, A revisar y Nuevos): solo lectura, sin gestión manual.
export const esVistaVentas = (g) => esTop20Group(g) || esVendenPocoGroup(g) || esARevisarGroup(g) || esNuevosGroup(g);

// «A revisar» (Diego 30/11, #167): artículos con la receta o el costo sospechoso. Vista virtual como
// «Venden poco» (no se guarda en la base), calculada en ArticulosMain con los mismos costos y precios
// que muestra la tabla. Cada artículo lleva su motivo (ver MOTIVOS_A_REVISAR).
export const A_REVISAR_ID = -96;
export const grupoARevisar = Object.freeze({ id: A_REVISAR_ID, nombre: 'A revisar', articulos: [], _virtual: true });
export const esARevisarGroup = (g) => Number(g?.id) === A_REVISAR_ID;
export const COSTO_PCT_ALTO = 45;
export const DIAS_SIN_VENTAS = 90;
// En el orden en que se muestran (lo más grave primero).
export const MOTIVOS_A_REVISAR = Object.freeze({
  // Primero (Diego 14/12/2026): lo que no se vende hace rato, candidato a discontinuar.
  sinVentas: `Sin ventas en más de ${DIAS_SIN_VENTAS} días`,
  supera: 'Cuesta más de lo que se cobra',
  alto: `Costo % muy alto (más de ${COSTO_PCT_ALTO} %)`,
  sinCosto: 'Vende y no tiene costo',
});
// Un artículo con su costo (receta o el del POS), su precio y lo que vendió → motivo o null.
// sinVentas90: no vendió nada en los últimos DIAS_SIN_VENTAS días (y es más viejo que eso).
export function motivoARevisar({ costo, precio, vendio, sinVentas90 = false }) {
  if (sinVentas90) return 'sinVentas';
  const c = Number(costo) || 0;
  const p = Number(precio) || 0;
  if (c > 0 && p > 0) {
    if (c > p) return 'supera';
    if ((c / p) * 100 > COSTO_PCT_ALTO) return 'alto';
    return null;
  }
  if (!(c > 0) && vendio) return 'sinCosto';
  return null;
}

// «Nuevos» (Diego 07/12/2026): los últimos 10 artículos dados de alta, sin la carga inicial (un día con
// 50 altas o más es la primera sincronización o una importación). Vista virtual como «A revisar»: la
// lista la arma el servidor (GET /businesses/:id/nuevos) y ArticulosMain se queda con los que se ven.
export const NUEVOS_ID = -97;
export const NUEVOS_CANTIDAD = 10;
export const grupoNuevos = Object.freeze({ id: NUEVOS_ID, nombre: 'Nuevos', articulos: [], _virtual: true });
export function esNuevosGroup(g) { return Number(g?.id) === NUEVOS_ID; }

// «Sin agrupación» se ve como una sola lista, sin separar por rubro y subrubro, igual que las vistas
// automáticas (Diego 07/12/2026). En una carga inicial (más de SIN_AGRUP_PLANA_MAX artículos sin
// agrupar) se mantienen las separaciones: ahí sirven para ordenar todo por primera vez.
export const SIN_AGRUP_PLANA_MAX = 50;

// Fecha de alta corta: «07/12».
export const fechaAlta = (iso) => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}`;
};
