/* eslint-disable react-refresh/only-export-components */
// «Primero el total» (Diego 17/12/2026, de charlas con clientes: «muchos hacen conciliaciones sobre totales
// y no individuales, me parece sabio … para cuando hay diferencias hay que ir al individual»; eligió la
// opción A del mockup). Cada día arranca por los totales de cada medio de pago: lo que dice tu POS contra
// lo que entró al banco, al posnet o a la caja. Si el total del día cierra, el día se da por cerrado (en la
// tira queda verde con «Σ»); lo que no cierra baja al ticket por ticket de siempre.
// El efectivo se compara con lo contado al cerrar, que hoy se carga a mano acá (Diego: «ese es con carga
// manual»); se guarda con el resto del trabajo del período (estado.contados).
import React from "react";
import { C, fmt } from "./motorConciliacion";
import CampoImporte from "../CampoImporte";

// La cuenta corriente NO es un medio de pago (Diego 17/12/2026: «es algo que va a la cuenta corriente,
// ojo con eso»): lo que se vende a cuenta no entra ese día por ningún lado, y lo que un cliente paga de su
// cuenta entra por el medio con que pagó. Por eso cada cobro de cta. cte. se suma a la fila de su medio
// (transferencia, posnet o efectivo), y el banco se reparte solo por su medio, sin mirar a qué se aplicó.
// Los cobros por otro banco (Galicia…) no van: ese banco no está en esta conciliación.
// Una fila por cuenta donde entra la plata, no por cómo la clasifica el banco (Diego 17/12/2026: «lo que manda
// es MaxiRest; ambos están como Mercado Pago en el sistema, por lo que debe ser un solo renglón»). Hoy la única
// cuenta conectada es Mercado Pago: todo lo que el POS cobró por ahí (transferencia, QR, posnet) contra todo lo
// que entró. Debajo se ve cómo lo cargó el POS.
export const MEDIOS_TOTAL = [
  { k: "mp", l: "Mercado Pago" },
];
// Lo que se acepta como «cierra»: $ 1.000 o el 0,5 % de lo vendido, lo que sea mayor.
export const tolTotal = (base) => Math.max(1000, Math.abs(base) * 0.005);
const vacio = () => ({ mp: { pos: 0, ban: 0 }, efCc: 0, nCc: 0, det: {} });
const lindo = (c) => String(c || "").toLowerCase().replace(/\bmp\b/g, "MP").replace(/^./, (x) => x.toUpperCase());
const esPosnet = (c) => /POSNET|TARJETA|D[EÉ]BITO|CR[EÉ]DITO/i.test(c || "");
const esMercadoPago = (c) => /MERCADO\s*PAGO|\bMP\b|QR[\s-]*POSNET|TRANSFERENCIA/i.test(c || "");

// Totales por día y medio. Un solo recorrido de ventas, cobros de cta. cte. (pagos) y banco.
export function totalesPorDia(result, pagos) {
  const m = {};
  if (!result) return m;
  const T = (d) => (m[d] = m[d] || vacio());
  result.V.forEach((v) => {
    if (!v.fecha) return;
    const t = T(v.fecha), l = lindo(v.cobro) || "Sin forma de cobro";
    t.mp.pos += v.imp; t.det[l] = (t.det[l] || 0) + v.imp;
  });
  (pagos || []).forEach((p) => {
    if (!p.fecha || !(p.imp > 0) || /RETIRO/i.test(p.cobro || "")) return;
    const t = T(p.fecha);
    if (/EFECTIVO/i.test(p.cobro || "")) { t.efCc += p.imp; t.nCc++; return; }
    if (/GALICIA|BANCO/i.test(p.cobro || "") || (!esMercadoPago(p.cobro) && !esPosnet(p.cobro))) return; // otro banco: no está en esta conciliación
    t.mp.pos += p.imp; t.nCc++; t.det["Cobros de cta. cte."] = (t.det["Cobros de cta. cte."] || 0) + p.imp;
  });
  result.B.forEach((b) => { if (b.fecha && b.imp > 0 && b.matchTipo !== "noneg") T(b.fecha).mp.ban += b.imp; }); // «No es del negocio» no cuenta
  return m;
}

const est = (r) => { const dif = r.ban - r.pos; return { dif, ok: Math.abs(dif) <= tolTotal(r.pos), vacio: !r.pos && !r.ban }; };

// Cierre del día por total: el total de los medios electrónicos cierra (aunque un cobro se haya cargado
// con otro medio: QR cargado como posnet) y, si hubo efectivo, lo contado también cierra.
export function cierreDia(t, efPos, contado) {
  const fila = t || vacio();
  const elec = MEDIOS_TOTAL.reduce((a, m) => ({ pos: a.pos + fila[m.k].pos, ban: a.ban + fila[m.k].ban }), { pos: 0, ban: 0 });
  const hayEf = efPos > 0;
  const contadoOk = contado !== undefined && contado !== null && contado !== "";
  const ef = { pos: efPos || 0, ban: contadoOk ? Number(contado) : 0 };
  const eElec = est(elec), eEf = est(ef);
  const sinDatos = eElec.vacio && !hayEf;
  return { elec, ef, eElec, eEf, hayEf, contadoOk, sinDatos, cierra: !sinDatos && eElec.ok && (!hayEf || (contadoOk && eEf.ok)) };
}

// Días del período que cierran por total (para la tira del mes).
export function diasQueCierran(totales, efectivoPorDia, contados) {
  const s = new Set();
  const dias = new Set([...Object.keys(totales || {}), ...Object.keys(efectivoPorDia || {})]);
  dias.forEach((d) => { if (cierreDia(totales[d], (efectivoPorDia?.[d]?.total || 0) + (totales[d]?.efCc || 0), (contados || {})[d]).cierra) s.add(d); });
  return s;
}

function Dif({ e, caja, gen }) {
  if (e.ok) return <span style={{ color: C.green, fontWeight: 800, whiteSpace: "nowrap" }}>✓ Cierra{e.dif ? <span style={{ fontWeight: 600, color: C.txt3, fontSize: 11.5 }}> ({e.dif > 0 ? "+" : "−"}{fmt(Math.abs(e.dif))})</span> : null}</span>;
  const menos = e.dif < 0;
  const txt = gen ? (menos ? "de menos" : "de más") : caja ? (menos ? "falta en la caja" : "sobra en la caja") : (menos ? "faltan en el banco" : "de más en el banco");
  return <span style={{ color: menos ? C.red : "#B7791F", fontWeight: 800, whiteSpace: "nowrap" }}>{menos ? "−" : "+"}{fmt(Math.abs(e.dif))} <span style={{ fontSize: 11.5, fontWeight: 600 }}>{txt}</span></span>;
}

export function TotalesDia({ dia, totales, efectivoPorDia, contado, onContado, onVerDetalle, onVerEfectivo, celular = false, readonly = false }) {
  const [abierto, setAbierto] = React.useState(true);
  if (!dia) return null;
  const fila = (totales || {})[dia] || vacio();
  const efPos = (efectivoPorDia?.[dia]?.total || 0) + (fila.efCc || 0);
  const c = cierreDia(fila, efPos, contado);
  if (c.sinDatos) return null;
  const detalle = Object.entries(fila.det || {}).sort((a, b) => b[1] - a[1]).map(([l, v]) => `${l} ${fmt(v)}`).join(" · ");
  const filas = MEDIOS_TOTAL.map((m) => ({ ...m, s: (detalle ? "Tu POS: " + detalle : "Tu POS: sin cobros") + " · Banco: lo que entró a la cuenta", r: fila[m.k], e: est(fila[m.k]) })).filter((x) => !x.e.vacio);
  if (c.hayEf) filas.push({ k: "ef", l: "Efectivo", s: "POS: ventas y cobros de cta. cte. en efectivo · Caja: lo que se contó al cerrar", r: c.ef, e: c.eEf, manual: true, sinCargar: !c.contadoOk });
  const conDato = filas.filter((x) => !x.sinCargar);
  const nOk = conDato.filter((x) => x.e.ok).length;
  const faltaConteo = filas.some((x) => x.sinCargar);
  const tot = conDato.reduce((a, x) => ({ pos: a.pos + x.r.pos, ban: a.ban + x.r.ban }), { pos: 0, ban: 0 });
  const chip = c.cierra
    ? { t: "El día cierra por total", bg: C.greenBg, co: C.green }
    : faltaConteo && c.eElec.ok ? { t: "Falta contar el efectivo", bg: "#B7791F1a", co: "#B7791F" }
    : { t: `${nOk} de ${conDato.length} medios cierran${faltaConteo ? " · falta contar el efectivo" : ""}`, bg: "#B7791F1a", co: "#B7791F" };

  const campo = (x) => (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
      <CampoImporte value={contado ?? ""} onChange={(v) => onContado && onContado(dia, v)} disabled={readonly} size="small" placeholder="Cargá lo contado"
        sx={{ width: celular ? "100%" : 170, "& .MuiInputBase-root": { height: celular ? 44 : 36, background: "#fff" } }} inputProps={{ "aria-label": "Efectivo contado " + dia }} />
      {x && <span style={{ fontSize: 11, color: C.txt3 }}>lo que se contó al cerrar la caja</span>}
    </div>
  );
  const boton = (x) => (x.sinCargar ? null : x.e.ok
    ? <span style={{ fontSize: 12.5, color: C.txt3, whiteSpace: "nowrap" }}>Cierra por total</span>
    : <button type="button" onClick={() => (x.k === "ef" ? onVerEfectivo && onVerEfectivo(dia) : onVerDetalle && onVerDetalle(x.k))}
        title={x.k === "ef" ? "Abre los tickets en efectivo de este día" : "Baja a las tablas de abajo para conciliar ticket por ticket"}
        style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, height: celular ? 44 : 34, padding: "0 14px", whiteSpace: "nowrap", borderRadius: 8, border: "1.5px solid " + C.celeste, background: "#5BC2EA14", color: C.celesteDeep, cursor: "pointer", width: celular ? "100%" : undefined }}>
        Ver ticket por ticket ›
      </button>);

  const cabecera = (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: abierto ? "1px solid " + C.line : "none", flexWrap: "nowrap", minWidth: 0 }}>
      <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 15, color: C.tinta, whiteSpace: "nowrap" }}>Totales del día</div>
      {!celular && <div style={{ fontSize: 12.5, color: C.txt3, minWidth: 0 }}>Tu POS contra lo que entró, por medio de pago. Si el total cierra, el día queda cerrado sin ir ticket por ticket.</div>}
      <div title={chip.t} style={{ marginLeft: "auto", fontSize: celular ? 11.5 : 12.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: chip.bg, color: chip.co, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{chip.t}</div>
      <button type="button" onClick={() => setAbierto((v) => !v)} title={abierto ? "Achicar" : "Ver los totales"}
        style={{ border: "1px solid " + C.line, background: "#fff", borderRadius: 8, height: celular ? 40 : 30, minWidth: celular ? 40 : 30, flexShrink: 0, cursor: "pointer", color: C.txt3, fontSize: 13 }}>{abierto ? "▴" : "▾"}</button>
    </div>
  );

  if (celular) {
    return (
      <div data-tour="conc-totales" style={{ background: C.white, border: "1px solid " + C.line, borderRadius: 12, marginBottom: 12, overflow: "hidden" }}>
        {cabecera}
        {abierto && filas.map((x) => (
          <div key={x.k} style={{ padding: "12px 14px", borderTop: "1px solid " + C.line, background: x.sinCargar || x.e.ok ? undefined : "#B7791F0a" }}>
            <div style={{ fontWeight: 700, color: C.tinta, fontSize: 14 }}>{x.l}</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 6, fontVariantNumeric: "tabular-nums" }}>
              <span style={{ color: C.txt3 }}>Tu POS</span><span>{fmt(x.r.pos)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 13, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>
              <span style={{ color: C.txt3 }}>{x.manual ? "Contado" : "Banco"}</span>{x.manual ? <div style={{ flex: 1, maxWidth: 200 }}>{campo(false)}</div> : <span>{fmt(x.r.ban)}</span>}
            </div>
            <div style={{ marginTop: 6, fontSize: 13, textAlign: "right" }}>{x.sinCargar ? <span style={{ color: C.txt3 }}>Falta el conteo</span> : <Dif e={x.e} caja={x.manual} />}</div>
            {!x.sinCargar && !x.e.ok && <div style={{ marginTop: 8 }}>{boton(x)}</div>}
          </div>
        ))}
      </div>
    );
  }

  const th = { fontSize: 11, textTransform: "uppercase", letterSpacing: ".5px", color: C.txt3, fontWeight: 700, padding: "8px 14px", textAlign: "right", background: "#F7F9FB", borderRadius: 0, boxShadow: "none", position: "static" };
  const td = { padding: "9px 14px", textAlign: "right", fontVariantNumeric: "tabular-nums", fontSize: 14, borderTop: "1px solid " + C.line, whiteSpace: "nowrap" };
  return (
    <div data-tour="conc-totales" style={{ background: C.white, border: "1px solid " + C.line, borderRadius: 12, marginBottom: 14, overflow: "hidden" }}>
      {cabecera}
      {abierto && (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr>
            <th style={{ ...th, textAlign: "left" }}>Medio de pago</th><th style={th}>Tu POS</th><th style={th}>Banco · caja</th><th style={th}>Diferencia</th><th style={{ ...th, width: 210 }} />
          </tr></thead>
          <tbody>
            {filas.map((x) => (
              <tr key={x.k} style={{ background: x.sinCargar || x.e.ok ? undefined : "#B7791F0a" }}>
                <td style={{ ...td, textAlign: "left", whiteSpace: "normal" }}><div style={{ fontWeight: 700, color: C.tinta }}>{x.l}</div><div style={{ fontSize: 11.5, color: C.txt3 }}>{x.s}</div></td>
                <td style={td}>{fmt(x.r.pos)}</td>
                <td style={td}>{x.manual ? campo(true) : fmt(x.r.ban)}</td>
                <td style={td}>{x.sinCargar ? <span style={{ color: C.txt3, fontSize: 12.5 }}>Falta el conteo</span> : <Dif e={x.e} caja={x.manual} />}</td>
                <td style={{ ...td, textAlign: "center" }}>{boton(x)}</td>
              </tr>
            ))}
            <tr style={{ background: "#F7F9FB" }}>
              <td style={{ ...td, textAlign: "left", fontWeight: 800 }}>Total del día</td>
              <td style={{ ...td, fontWeight: 800 }}>{fmt(tot.pos)}</td><td style={{ ...td, fontWeight: 800 }}>{fmt(tot.ban)}</td>
              <td style={td}><Dif e={est(tot)} gen /></td><td style={td} />
            </tr>
          </tbody>
        </table>
      )}
    </div>
  );
}
