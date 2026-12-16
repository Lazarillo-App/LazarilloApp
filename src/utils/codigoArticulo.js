// src/utils/codigoArticulo.js
// Convención interna del backend para evitar choques de ID entre POS:
//   · Waitry: 600.000.000 + código del POS
//   · Cucina: 700.000.000 + código del POS
//   · Wona:   800.000.000 + código del POS
// El ID interno (ej. 700000227) se sigue usando en API, ventas y links,
// pero en la tabla, buscador y ficha se muestra el código corto del POS (227).

const OFFSET_MIN = 600_000_001;
const OFFSET_MAX = 899_999_999;

export function esIdConOffsetPos(id) {
  const n = Number(id);
  return Number.isInteger(n) && n >= OFFSET_MIN && n <= OFFSET_MAX;
}

/**
 * Código corto visible de un artículo:
 *   - Manual (id < 0): "L-12" (o "L-12" / "L${id}" según formatoManual)
 *   - Cucina / Waitry / Wona: código real del POS ("227" para 700000227)
 *   - MaxiRest u otro: String(id)
 */
export function codigoPosArticulo(id, item = null, { formatoManual = 'guion' } = {}) {
  const n = Number(id);
  const esManual = item?.origen === 'manual' || (Number.isFinite(n) && n < 0);
  if (esManual) {
    if (Number.isFinite(n) && n < 0) {
      return formatoManual === 'tabla' ? `L${n}` : `L-${-n}`;
    }
    return String(item?.codigo_mostrar || item?.codigo_maxi || item?.codigo || id || '');
  }
  const explicito = item?.codigo_pos ?? item?.raw?.codigo;
  if (explicito != null && String(explicito).trim() !== '') {
    return String(explicito).trim();
  }
  if (esIdConOffsetPos(n)) {
    return String(n % 100_000_000);
  }
  return id != null ? String(id) : '';
}

/** Valor numérico para ordenar la columna Código en TablaArticulos. */
export function codigoNumericoOrden(id, item = null) {
  const n = Number(id);
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return n;
  const explicito = item?.codigo_pos ?? item?.raw?.codigo;
  if (explicito != null && /^\d+$/.test(String(explicito).trim())) {
    return Number(String(explicito).trim());
  }
  if (esIdConOffsetPos(n)) return n % 100_000_000;
  return n;
}
