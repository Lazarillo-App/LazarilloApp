// Portado de lazarillo_gestion/lib/movil/proyeccion-gastos.ts (misma lógica).
// Gastos al cierre del mes en curso, por rubro (celu, Diego 28/10/2026: "vengo en 85 M de
// gastos y la proyección da 73 M"). Lo cargado + lo que falta cargar (Sin carga) no alcanza:
// hay gastos variables que no son "de todos los meses" y la mercadería entra con atraso.
//   - Mercaderías: el food cost promedio de los meses cerrados × las ventas proyectadas.
//   - Cada otro rubro: lo que calcula el servidor (/m/gastos-estacional, Diego 10/12/2026): lo normal de
//     los 3 meses anteriores × la suba de temporada de ese mes, con el aguinaldo de junio/diciembre como
//     piso. Sin eso (todavía cargando), su promedio de los meses cerrados.
// En los dos casos nunca menos que lo cargado + lo que falta cargar (si ya se gastó más, manda eso).

const norm = (t) => t.trim().toLowerCase();
const esMercaderia = (r) => /mercader/i.test(r);

export function proyectarGastos(p) {
  const m = new Map ();
  const de = (rubro) => {
    const k = norm(rubro);
    let r = m.get(k);
    if (!r) { r = { rubro: rubro.trim(), total: 0, cargado: 0, sinCargar: 0, variable: 0 }; m.set(k, r); }
    return r;
  };
  for (const c of p.cargado) de(c.rubro).cargado += c.total;
  for (const s of p.sinCargar) de(s.rubro).sinCargar += s.ultimo;
  const meses = p.historia.length;
  if (meses) for (const h of p.historia) for (const r of h.rubros) de(r.rubro);
  const obj = p.objetivos ? new Map(p.objetivos.map((o) => [norm(o.rubro), o])) : null;
  if (obj) for (const o of p.objetivos) de(o.rubro).ajuste = o;

  const ventasHist = p.historia.reduce((s, h) => s + h.ventas, 0);
  for (const [k, r] of m) {
    const hist = p.historia.reduce((s, h) => s + h.rubros.filter((x) => norm(x.rubro) === k).reduce((a, x) => a + x.total, 0), 0);
    // Mercaderías con la proyección única del servidor (la misma de Artículos, Diego 23/11/2026).
    if (esMercaderia(r.rubro) && Number.isFinite(p.mercaderiaProy)) {
      r.total = p.mercaderiaProy; r.variable = r.total - (r.cargado + r.sinCargar); continue;
    }
    const objetivo = obj && !esMercaderia(r.rubro) ? (obj.get(k)?.objetivo ?? 0)
      : !meses ? 0
      : esMercaderia(r.rubro) ? (ventasHist > 0 ? (hist / ventasHist) * p.ventasProy : hist / meses)
      : hist / meses;
    const base = r.cargado + r.sinCargar;
    r.total = Math.max(base, objetivo);
    r.variable = r.total - base;
  }
  const rubros = [...m.values()].filter((r) => Math.abs(r.total) > 0.5).sort((a, b) => b.total - a.total);
  const suma = (f) => rubros.reduce((s, r) => s + f(r), 0);
  return { rubros, total: suma((r) => r.total), cargado: suma((r) => r.cargado), sinCargar: suma((r) => r.sinCargar), variable: suma((r) => r.variable) };
}

// Línea gris que explica el ajuste de temporada de un rubro (null si no tiene): la usan el tooltip
// de Egresos del Panel y el detalle del rubro en el celular.
const MES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const NB = String.fromCharCode(160); // espacio que no corta: el $ no queda separado del número
const millones = (n) => `$${NB}${(n / 1e6).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${NB}M`;
export function textoAjuste(r) {
  const a = r?.ajuste;
  if (!a) return null;
  if (a.sac && a.manda === 'piso') {
    return `Aguinaldo: lo normal ${millones(a.base)} + medio sueldo ${millones(a.sac.monto)}${a.sac.cargas > 0.5 ? ` + sus cargas ${millones(a.sac.cargas)}` : ''}`;
  }
  if (a.indice !== 1 && a.ref) {
    const ini = (a.ref.mes + 8) % 12;
    const fin = (a.ref.mes + 10) % 12;
    const yIni = a.ref.mes <= 3 ? a.ref.anio - 1 : a.ref.anio;
    const yFin = a.ref.mes === 1 ? a.ref.anio - 1 : a.ref.anio;
    const previos = yIni === yFin ? `${MES_C[ini]}–${MES_C[fin]} ${yFin}` : `${MES_C[ini]} ${yIni}–${MES_C[fin]} ${yFin}`;
    return `Suba de temporada: ${millones(a.base)} × ${a.indice.toLocaleString('es-AR', { maximumFractionDigits: 2 })} (${MES_C[a.ref.mes - 1]} ${a.ref.anio} vs ${previos}; se repite hace 2 años)`;
  }
  return null;
}
