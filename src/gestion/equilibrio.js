// Portado de lazarillo_gestion/lib/dashboard/equilibrio.ts (misma lógica).
// Punto de equilibrio (Diego 30/10/2026): cuánto hay que vender para no perder.
//
// Los gastos se separan en VARIABLES (acompañan a la venta; por defecto Mercaderías, Otros gastos,
// Impuesto fiscal y los Feriados del personal — tabla equilibrio_variables) y FIJOS (el resto).
//   % variable = variables / ventas
//   equilibrio = fijos / (1 − % variable)
// Con los números del mismo mes, lo que queda de lo vendido arriba del equilibrio
// ((ventas − equilibrio) × (1 − % variable)) es exactamente el resultado: así se lee
// de dónde sale la ganancia sin confundir "arriba del equilibrio" con ganancia.

export function equilibrioMes(ventas, egresos, variable) {
  if (!(ventas > 0)) return null;
  const pctVariable = Math.max(0, variable) / ventas;
  const fijos = egresos - variable;
  const queda = 1 - pctVariable;
  const equilibrio = queda > 0.02 ? fijos / queda : null;
  return { ventas, egresos, variable, pctVariable, fijos, equilibrio, diferencia: equilibrio == null ? 0 : ventas - equilibrio, queda };
}

/** % variable de los últimos meses cerrados (ponderado por ventas): para proyectar el mes en curso. */
export function pctVariableReciente(meses) {
  const v = meses.filter((m) => m.ventas > 0);
  const ventas = v.reduce((s, m) => s + m.ventas, 0);
  return ventas > 0 ? v.reduce((s, m) => s + m.variable, 0) / ventas : null;
}

/** Mes en curso: equilibrio con los egresos proyectados y el % variable de los meses cerrados. */
export function equilibrioProyectado(p) {
  const base = equilibrioMes(p.ventasProy, p.egresosProy, p.pctVariable * p.ventasProy);
  if (!base) return null;
  const falta = base.equilibrio == null ? 0 : Math.max(0, base.equilibrio - p.facturado);
  return { ...base, facturado: p.facturado, diasRestantes: p.diasRestantes, falta, porDia: falta > 0 && p.diasRestantes > 0 ? falta / p.diasRestantes : null };
}

/**
 * Equilibrio con consumo TEÓRICO (Diego 14/11/2026, #2: «promediar el % variable se manipula; medir lo
 * CONSUMIDO»). La mercadería variable sale de las compras del mes, que suben o bajan con el stock; acá se
 * cambia por lo que tendría que haberse consumido según las recetas: food cost teórico × ventas. Los fijos
 * no cambian. `mercaderia` = la parte variable de Mercaderías ya incluida en `variable`.
 * Cuando haya Stock, el consumo real (stock inicial + compras − stock final) va en el mismo lugar.
 */
export function equilibrioTeorico(ventas, egresos, variable, mercaderia, teoPct) {
  if (!(ventas > 0) || teoPct == null || !(mercaderia > 0)) return null;
  const fijos = egresos - variable;
  const consumo = teoPct * ventas;
  const variableTeo = variable - mercaderia + consumo;
  const r = equilibrioMes(ventas, fijos + variableTeo, variableTeo);
  return r ? { ...r, consumo, mercaderia } : null;
}

/** Parte variable de Mercaderías en el detalle del equilibrio del mes (por rubro o por concepto). */
export const mercaderiaVariable = (detalle) => (detalle ?? []).filter((d) => /mercader/i.test(d.nombre ?? '')).reduce((s, d) => s + d.total, 0);
