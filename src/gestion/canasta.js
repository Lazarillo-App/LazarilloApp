// Portado de lazarillo_gestion/lib/dashboard/canasta.ts (misma lógica).
// Canasta = inflación PROPIA de los costos de un PDV (Diego 30/10/2026; metodología en la memoria
// canasta-y-presupuestador). Cuatro componentes, cada uno medido como precio y no como gasto:
//   mercaderías  Laspeyres por insumo del informe 25 (saltos fuera de ×1,5 / ÷1,5 = "a revisar")
//   sueldos      mediana de la variación del MISMO empleado (sin SAC, feriados, adelantos)
//   servicios    mediana de la variación de cada proveedor × concepto (abonos)
//   alquiler     el monto del mes (entra al % desde el 20/11/2026)
// Pesos: lo que pesa cada componente en los gastos de los últimos 6 meses (con aperturas).

/** "YYYY-MM" de los n meses que terminan en anio/mes (el último es el de referencia). */
export function mesesHasta(anio, mes, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(anio, mes - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** Canasta de cada mes: promedio de las variaciones de los componentes que cuentan, por su peso. */
export function canastaMensual(comps, n) {
  return Array.from({ length: n }, (_, i) => {
    let s = 0, w = 0;
    for (const c of comps) {
      const v = c.variaciones[i];
      if (!c.cuenta || v == null || !(c.peso > 0)) continue;
      s += v * c.peso; w += c.peso;
    }
    return w > 0 ? s / w : null;
  });
}

/** Variación acumulada (compuesta) de los meses desde..hasta inclusive; sin datos = null. */
export function acumulada(serie, desde, hasta) {
  let x = 1, alguno = false;
  for (let i = Math.max(0, desde); i <= hasta && i < serie.length; i++) {
    const v = serie[i];
    if (v == null) continue;
    x *= 1 + v; alguno = true;
  }
  return alguno ? x - 1 : null;
}

/**
 * Desde el último aumento: el último con fecha hasta el fin del mes de referencia. Cuenta los meses
 * DESPUÉS del mes del aumento (el aumento ya cubría lo de ese mes). Devuelve también si hubo un
 * aumento posterior al mes de referencia (para mostrar "aumentaste el dd/mm").
 */
export function ventanaUltimoAumento(meses, aumentos)

  {
  const ref = meses[meses.length - 1];
  const orden = [...aumentos].sort();
  const base = [...orden].reverse().find((f) => f.slice(0, 7) <= ref) ?? null;
  const posterior = orden.find((f) => f.slice(0, 7) > ref) ?? null;
  if (!base) return { base: null, desdeIdx: null, posterior };
  const idx = meses.findIndex((m) => m > base.slice(0, 7));
  return { base, desdeIdx: idx === -1 ? meses.length : idx, posterior };
}

export function pesoRelativo(comps) {
  const tot = comps.filter((c) => c.cuenta).reduce((s, c) => s + Math.max(0, c.peso), 0);
  return new Map(comps.map((c) => [c.clave, c.cuenta && tot > 0 ? Math.max(0, c.peso) / tot : 0]));
}

/**
 * La canasta del mes de referencia (d) seguida de los meses posteriores que trae dEnCurso (la canasta
 * pedida hasta el mes en curso). Sirve para medir "Desde el aumento" cuando el aumento cae en el mes de
 * referencia o después: antes daba 0% fijo hasta que cerraba el mes siguiente (Diego 17/12/2026,
 * Comercio: «dice desde el 16/11, que lo mida desde ahí»). Los pesos siguen siendo los de d.
 * Devuelve null si dEnCurso no agrega meses.
 */
export function extenderConEnCurso(d, dEnCurso) {
  if (!d || !dEnCurso || !d.meses.length) return null;
  const ref = d.meses[d.meses.length - 1];
  const extra = dEnCurso.meses.filter((m) => m > ref);
  if (!extra.length) return null;
  const idx = extra.map((m) => dEnCurso.meses.indexOf(m));
  const porClave = new Map(dEnCurso.componentes.map((c) => [c.clave, c]));
  return {
    meses: [...d.meses, ...extra],
    componentes: d.componentes.map((c) => {
      const h = porClave.get(c.clave);
      return {
        ...c,
        variaciones: [...c.variaciones, ...idx.map((i) => h?.variaciones?.[i] ?? null)],
        ...(c.estimados ? { estimados: [...c.estimados, ...idx.map((i) => !!h?.estimados?.[i])] } : {}),
      };
    }),
    aumentos: d.aumentos,
    enCurso: extra[extra.length - 1],
  };
}

/**
 * Variación "desde el aumento" de una serie: si la ventana cae después del mes de referencia y hay
 * meses en curso (serieExt), los usa; sin ellos, 0 (como antes).
 */
export function desdeAumento(serie, desdeIdx, serieExt) {
  const ult = serie.length - 1;
  if (desdeIdx == null) return null;
  if (desdeIdx <= ult) return acumulada(serie, desdeIdx, ult);
  if (serieExt && serieExt.length > desdeIdx) return acumulada(serieExt, desdeIdx, serieExt.length - 1) ?? 0;
  return 0;
}

// De components/dashboard/canasta-tarjeta.tsx: resumen de la canasta para la tarjeta y el detalle.
// dEnCurso (opcional): la canasta hasta el mes en curso, para "Desde" cuando el aumento es del mes de referencia.
export function resumirCanasta(d, dEnCurso = null) {
  const serie = canastaMensual(d.componentes, d.meses.length);
  const ult = d.meses.length - 1;
  const v = ventanaUltimoAumento(d.meses, d.aumentos.map((a) => a.fecha));
  const ext = extenderConEnCurso(d, dEnCurso);
  const serieExt = ext ? canastaMensual(ext.componentes, ext.meses.length) : null;
  const usaEnCurso = !!(ext && v.desdeIdx != null && v.desdeIdx > ult);
  return {
    serie, mes: serie[ult], tres: acumulada(serie, ult - 2, ult), doce: acumulada(serie, 0, ult),
    desde: desdeAumento(serie, v.desdeIdx, serieExt),
    base: v.base, posterior: v.posterior,
    ext, serieExt, desdeEnCurso: usaEnCurso ? ext.enCurso : null,
  };
}
