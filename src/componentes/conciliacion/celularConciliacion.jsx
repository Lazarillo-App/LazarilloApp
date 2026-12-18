/* eslint-disable react-refresh/only-export-components */
/* Conciliación en el celular (usuaria 04/12/2026, día de «vista celular»; tarea #68).
   En la compu las ventas y el banco van lado a lado en una tabla de muchas columnas: a 390 px no entra
   (la página quedaba en 450 px y las tablas cortadas). Acá se concilia día por día con lo mismo de siempre
   (mismo motor, misma selección, mismo «Conciliar»), en tarjetas:
   - arriba la barra del día (tira del mes, ‹ ›, Deshacer el día) y las sugerencias, como en la compu;
   - los buscadores uno abajo del otro;
   - el resumen del día en tres renglones (ventas, banco, diferencia → «¿De dónde sale?»);
   - una pestaña «Ventas» / «Banco» con las tarjetas pendientes del día (tocar = tildar);
   - lo tildado de los dos lados queda en una barra fija abajo con la diferencia y «✓ Conciliar».
   Las deudas nuevas y saldadas de cta. cte. del día van debajo de las ventas, agrupadas por cliente (17/12/2026).
   Lo que es de escritorio (columnas, conciliadas con filtros, pendientes por mes, modal de cuenta corriente) queda
   para la compu, con un aviso. */
import React from "react";
import { C, fmt } from "./motorConciliacion";
import { BuscadorBox } from "./piezasConciliacion";
import { DesgloseDiferencia, SugerenciasPanel } from "./vistasDiaConciliacion";
import { BarraDia } from "./barraDiaConciliacion";
import { TotalesDia } from "./totalesConciliacion";

const hhmm = (h) => String(h || "").slice(0, 5);

function Tarjeta({ titulo, sub, imp, tildada, onClick, etiqueta, caja }) {
  return (
    <button type="button" onClick={onClick}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", minHeight: 58, padding: "10px 12px", marginBottom: 8,
        borderRadius: 12, border: "1.5px solid " + (tildada ? C.celeste : C.line2), background: tildada ? "#5BC2EA14" : C.white, cursor: "pointer", fontFamily: "'Archivo',sans-serif" }}>
      {caja === "no" ? null : caja === "ok" ? <span aria-hidden style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 6, background: C.green, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800 }}>✓</span> : <span aria-hidden style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 6, border: "2px solid " + (tildada ? C.celeste : C.line2), background: tildada ? C.celeste : C.white, color: C.white, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800 }}>{tildada ? "✓" : ""}</span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.tinta, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{titulo}</span>
        <span style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11.5, color: C.txt3, fontWeight: 600, marginTop: 2, flexWrap: "wrap" }}>
          {sub}{etiqueta}
        </span>
      </span>
      <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 15, color: C.tinta, whiteSpace: "nowrap" }}>{fmt(imp)}</span>
    </button>
  );
}

// Cuentas corrientes del día en el celular (Diego 17/12/2026, tarea #252): «Deudas nuevas» y «Deudas saldadas»,
// agrupadas por cliente como en la compu. El cliente con varios comprobantes queda en un renglón con su total
// y se abre al tocarlo. Los pagos de cta. cte. sin cruzar con el banco se tildan para conciliarlos.
const porCliente = (items) => { const m = new Map(); items.forEach((r) => { const k = String(r.cliente || "").trim().toUpperCase() || "—"; const gr = m.get(k) || { k, cliente: String(r.cliente || "").trim() || "Sin cliente", items: [], total: 0 }; gr.items.push(r); gr.total += r.imp; m.set(k, gr); }); return [...m.values()]; };

function GrupoCC({ titulo, color, resumen, total, grupos, renderItem, abierto, onToggle, prefijo, unidad = "comprobantes", tildarGrupo }) {
  const [abiertos, setAbiertos] = React.useState(new Set());
  const tog = (k) => setAbiertos((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" onClick={onToggle}
        style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px solid " + color + "40", background: color + "0d", cursor: "pointer", fontFamily: "'Archivo',sans-serif", textAlign: "left" }}>
        <span style={{ color: C.txt3, fontSize: 11 }}>{abierto ? "▾" : "▸"}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".3px", color }}>{titulo}</span>
          <span style={{ display: "block", fontSize: 11.5, color: C.txt3, fontWeight: 600 }}>{resumen}</span>
        </span>
        <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 14, color, whiteSpace: "nowrap" }}>{fmt(total)}</span>
      </button>
      {abierto && (
        <div style={{ marginTop: 8 }}>
          {grupos.map((gr) => {
            if (gr.items.length === 1) return renderItem(gr.items[0]);
            const k = prefijo + gr.k; const ab = abiertos.has(k);
            return (
              <div key={k} style={{ marginBottom: 8 }}>
                <button type="button" onClick={() => tog(k)}
                  style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", minHeight: 50, padding: "8px 12px", borderRadius: 12, border: "1.5px solid " + C.line2, background: C.white, cursor: "pointer", fontFamily: "'Archivo',sans-serif" }}>
                  <span style={{ color: C.txt3, fontSize: 11 }}>{ab ? "▾" : "▸"}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: C.tinta, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{gr.cliente}</span>
                    <span style={{ display: "block", fontSize: 11.5, color: C.txt3, fontWeight: 600 }}>{gr.items.length} {unidad}</span>
                  </span>
                  <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 15, color: C.tinta, whiteSpace: "nowrap" }}>{fmt(gr.total)}</span>
                </button>
                {ab && tildarGrupo && tildarGrupo(gr)}
                {ab && <div style={{ margin: "6px 0 0 18px" }}>{gr.items.map((r) => renderItem(r))}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CuentasCorrientesDia({ dia, ccPorDia, cobrosCcPorDia, selCC, setSelCC }) {
  const [verNuevas, setVerNuevas] = React.useState(false);
  const [verSaldadas, setVerSaldadas] = React.useState(true);
  const cc = ccPorDia && ccPorDia[dia];
  // pagada el mismo día = no es una deuda nueva: va a «Deudas saldadas» (igual que en la compu)
  const nuevas = cc ? cc.items.filter((r) => !r.saldado) : [];
  const cobros = (cobrosCcPorDia && cobrosCcPorDia[dia]) || [];
  if (!nuevas.length && !cobros.length) return null;
  const sinCruzar = cobros.filter((r) => !r.conciliado);
  const tog = (id) => setSelCC && setSelCC((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <div style={{ marginTop: 6 }}>
      {nuevas.length > 0 && (
        <GrupoCC titulo={"🧾 Deudas nuevas · cta. cte."} color="#7c5fd3" prefijo={dia + "|n|"}
          resumen={nuevas.length + " impaga" + (nuevas.length === 1 ? "" : "s") + " · quedan en la cuenta del cliente"}
          total={nuevas.reduce((a, r) => a + r.imp, 0)} grupos={porCliente(nuevas)} abierto={verNuevas} onToggle={() => setVerNuevas((x) => !x)}
          renderItem={(r) => (
            <Tarjeta key={r.key} caja="no" titulo={r.cliente || "Sin cliente"} imp={r.imp} tildada={false}
              sub={[hhmm(r.hora), (r.comp || "").replace(/^(\S+)\s+\d+-0*/, "$1 ")].filter(Boolean).join(" · ")} etiqueta={<span>· impaga</span>} />
          )} />
      )}
      {cobros.length > 0 && (
        <GrupoCC titulo={"✓ Deudas saldadas · cta. cte."} color={C.green} prefijo={dia + "|s|"}
          resumen={cobros.length + " pago" + (cobros.length === 1 ? "" : "s") + (sinCruzar.length ? " · " + sinCruzar.length + " sin cruzar con el banco" : " · todos cruzados")}
          total={cobros.reduce((a, r) => a + r.imp, 0)} grupos={porCliente(cobros)} abierto={verSaldadas} onToggle={() => setVerSaldadas((x) => !x)} unidad="pagos"
          tildarGrupo={(gr) => { const ids = gr.items.filter((r) => !r.conciliado).map((r) => r.id); if (!ids.length) return null; const todos = ids.every((id) => selCC && selCC.has(id));
            return (
              <button type="button" onClick={() => setSelCC && setSelCC((s) => { const n = new Set(s); ids.forEach((id) => (todos ? n.delete(id) : n.add(id))); return n; })}
                style={{ display: "block", margin: "6px 0 0 18px", minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid " + C.celeste, background: todos ? "#5BC2EA14" : C.white, color: C.celesteDeep, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                {todos ? "✕ Destildar los " + ids.length + " pagos" : "✓ Tildar los " + ids.length + " pagos sin cruzar"}
              </button>
            ); }}
          renderItem={(r) => r.conciliado ? (
            <Tarjeta key={r.key} caja="ok" titulo={r.cliente || "—"} imp={r.imp} tildada={false} sub={(r.comp || "Cta. cte.").replace(/^(\S+)\s+\d+-0*/, "$1 ")} etiqueta={<span style={{ color: C.green }}>· ya cruzado con el banco</span>} />
          ) : (
            <Tarjeta key={r.key} titulo={r.cliente || "—"} imp={r.imp} tildada={selCC && selCC.has(r.id)} onClick={() => tog(r.id)}
              sub={(r.comp || "Cta. cte.").replace(/^(\S+)\s+\d+-0*/, "$1 ")} etiqueta={<span style={{ color: "#7c5fd3" }}>· pago cta. cte.</span>} />
          )} />
      )}
    </div>
  );
}

function Resumen({ barTotals, marcarDif }) {
  const [desglose, setDesglose] = React.useState(false);
  const cerrar = React.useCallback(() => setDesglose(false), []);
  const { ing = 0, ban = 0, detalle, cntIng, cntBan } = barTotals || {};
  const dif = ing - ban;
  const fila = (lbl, val, cnt) => (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid " + C.line }}>
      <span style={{ fontSize: 12.5, color: C.txt2, fontWeight: 600 }}>{lbl}{cnt != null && <span style={{ color: C.txt3 }}> · {cnt}</span>}</span>
      <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 16, color: C.tinta }}>{fmt(val)}</span>
    </div>
  );
  return (
    <div style={{ position: "relative", background: C.white, border: "1px solid " + C.line2, borderRadius: 12, padding: "6px 14px 10px", marginBottom: 12 }}>
      {fila("Ventas pendientes del día", ing, cntIng)}
      {fila("Banco pendiente del día", ban, cntBan)}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 8 }}>
        <span style={{ fontSize: 12.5, color: C.txt2, fontWeight: 700 }}>Diferencia</span>
        {dif === 0 ? <span style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 17, color: C.green }}>$0</span> : (
          <button type="button" data-dif-boton onClick={() => setDesglose((x) => !x)} disabled={!detalle}
            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 17, color: dif < 0 ? C.green : C.red, textDecoration: "underline dotted", textUnderlineOffset: 4 }}>
            {dif > 0 ? "-" : ""}{fmt(Math.abs(dif))} <span style={{ fontSize: 12 }}>{dif < 0 ? "de más" : "de menos"} {desglose ? "▴" : "▾"}</span>
          </button>
        )}
      </div>
      {desglose && detalle && dif !== 0 && <DesgloseDiferencia detalle={detalle} dif={dif} onMarcar={marcarDif} onCerrar={cerrar} />}
    </div>
  );
}

export default function VistaCelularConciliacion(p) {
  const { result, view, kpis, dayView, filterV, dayCenter, goTab, selIng, selBan, selEfec, setSelEfec, toggleIng, toggleBan,
    efectivoPorDia, selIngTotal, selBanTotal, haySeleccion, conciliarManual, limpiarSeleccion, barTotals, marcarDif,
    busqComp, busqPago, setBusqComp, setBusqPago, resComp, resPago, irAResultado, sugerir, sugerencias, sugActiva, moveDay,
    pendingDays, verSugerencia, aplicarSugerencia, descartarSugerencia, selCC, setSelCC } = p;
  const [lado, setLado] = React.useState("ing");
  const [verEfec, setVerEfec] = React.useState(false);
  if (!(result && kpis && view)) return null;
  // en el celular se trabaja con los pendientes día por día
  if (!(dayView && filterV === "pend")) {
    return (
      <div style={{ padding: "4px 2px" }}>
        <div style={{ background: C.white, border: "1px solid " + C.line2, borderRadius: 12, padding: 14, fontSize: 13.5, color: C.txt2, lineHeight: 1.45 }}>
          En el celular se concilia día por día con los pendientes. Las conciliadas y «Todas», con sus filtros y columnas, se ven en la compu.
          <div style={{ marginTop: 10 }}>
            <button type="button" onClick={() => goTab("pend")} style={{ minHeight: 40, padding: "0 16px", borderRadius: 20, border: "none", background: C.celeste, color: C.noche, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Ir a los pendientes</button>
          </div>
        </div>
      </div>
    );
  }
  const ventas = view.fV.filter((v) => v.status === "pend" && v.fecha === dayCenter);
  const banco = view.fB.filter((b) => b.status === "pend" && b.fecha === dayCenter);
  const efec = (efectivoPorDia && efectivoPorDia[dayCenter]) || { items: [], total: 0 };
  const nCC = selCC ? selCC.size : 0;
  const nSel = selIng.size + selEfec.size + selBan.size + nCC;
  const difSel = selIngTotal - selBanTotal;
  const puede = (selIng.size + selEfec.size + nCC) > 0 && selBan.size > 0;
  const seg = (k, lbl, n) => (
    <button type="button" onClick={() => setLado(k)}
      style={{ flex: 1, minHeight: 40, border: "none", borderRadius: 9, cursor: "pointer", fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13.5,
        background: lado === k ? C.white : "transparent", color: lado === k ? C.tinta : C.txt3, boxShadow: lado === k ? "0 1px 4px rgba(21,33,62,.15)" : "none" }}>
      {lbl} <span style={{ color: C.amber }}>{n}</span>
    </button>
  );
  return (
    <div style={{ paddingBottom: haySeleccion ? 110 : 16 }}>
      <BarraDia modo="pend" dayCenter={dayCenter} result={result} pendPorDia={p.pendPorDia} pendingDays={pendingDays}
        onMove={moveDay} onPick={p.elegirDia} desde={p.desde} hasta={p.hasta} nSugerencias={sugerir ? sugerencias.length : 0}
        meses={p.months} onMes={p.cambiarMes} onPeriodo={p.cambiarPeriodo} onDeshacerDia={p.deshacerDia && !p.deshaciendo ? p.deshacerDia : null} cierranTotal={p.cierranTotal} />
      <TotalesDia celular dia={dayCenter} totales={p.totalesDia} efectivoPorDia={p.efectivoPorDia} contado={(p.contados || {})[dayCenter]} onContado={p.setContadoDia}
        onVerDetalle={() => window.scrollBy({ top: 320, behavior: "smooth" })} onVerEfectivo={() => window.scrollBy({ top: 320, behavior: "smooth" })} />
      {sugerir && sugerencias.length > 0 && (
        <div data-keep-sel>
          <SugerenciasPanel sugerencias={sugerencias} activa={sugActiva} dayCenter={dayCenter} onMoveDay={moveDay}
            canPrev={pendingDays.some((d) => d < dayCenter)} canNext={pendingDays.some((d) => d > dayCenter)}
            onSelect={verSugerencia} onAplicar={aplicarSugerencia} onDescartar={descartarSugerencia} />
        </div>
      )}
      <div data-keep-sel style={{ display: "grid", gap: 8, marginBottom: 12, position: "relative", zIndex: 45 }}>
        <BuscadorBox icon={"🔎"} placeholder="Buscar venta (comprobante, cliente o importe)" value={busqComp} onChange={setBusqComp} results={resComp} onPick={irAResultado} lado="ing" />
        <BuscadorBox icon={"🔎"} placeholder="Buscar pago (importe o pagador)" value={busqPago} onChange={setBusqPago} results={resPago} onPick={irAResultado} lado="ban" />
      </div>
      <Resumen barTotals={barTotals} marcarDif={(m) => { marcarDif(m); if (m.ban && m.ban.length && !(m.ing && m.ing.length)) setLado("ban"); else if (m.ing && m.ing.length) setLado("ing"); }} />
      <div style={{ display: "flex", gap: 4, padding: 4, borderRadius: 12, background: "#15213E0d", marginBottom: 10 }}>
        {seg("ing", "Ventas", ventas.length + (efec.items.length ? " + " + efec.items.length : ""))}
        {seg("ban", "Banco", banco.length)}
      </div>
      {lado === "ing" ? (
        <div>
          {!ventas.length && <div style={{ fontSize: 13, color: C.txt3, padding: "6px 4px 12px" }}>No quedan ventas pendientes este día.</div>}
          {ventas.map((v) => {
            return (
              <Tarjeta key={v.id} titulo={v.cliente || v.comp || "Venta"} imp={v.imp} tildada={selIng.has(v.id)} onClick={() => toggleIng(v.id)}
                sub={[hhmm(v.hora), v.cliente ? v.comp : ""].filter(Boolean).join(" · ")}
                etiqueta={v.cobro ? <span style={{ color: C.celesteDeep }}>· {String(v.cobro).toLowerCase()}</span> : null} />
            );
          })}
          {efec.items.length > 0 && (
            <div style={{ marginTop: 4 }}>
              <button type="button" onClick={() => setVerEfec((x) => !x)}
                style={{ display: "flex", width: "100%", alignItems: "center", gap: 8, minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px dashed " + C.line2, background: "transparent", cursor: "pointer", fontFamily: "'Archivo',sans-serif", fontSize: 13, color: C.txt2, fontWeight: 700 }}>
                <span>{verEfec ? "▾" : "▸"} Efectivo · {efec.items.length} ticket{efec.items.length === 1 ? "" : "s"}</span>
                <span style={{ marginLeft: "auto", fontFamily: "'Sora',sans-serif" }}>{fmt(efec.total)}</span>
              </button>
              {verEfec && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 11.5, color: C.txt3, margin: "0 4px 8px" }}>Si un ticket figura en efectivo pero se cobró por Mercado Pago, tildalo con su pago del banco.</div>
                  {efec.items.map((f) => (
                    <Tarjeta key={f.id} titulo={f.cli || f.comp} imp={f.total} tildada={selEfec.has(f.id)}
                      onClick={() => setSelEfec((s) => { const n = new Set(s); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; })}
                      sub={[hhmm(f.hora), f.comp].filter(Boolean).join(" · ")} etiqueta={<span>· efectivo</span>} />
                  ))}
                </div>
              )}
            </div>
          )}
          <CuentasCorrientesDia dia={dayCenter} ccPorDia={p.ccPorDia} cobrosCcPorDia={p.cobrosCcPorDia} selCC={selCC} setSelCC={setSelCC} />
        </div>
      ) : (
        <div>
          {!banco.length && <div style={{ fontSize: 13, color: C.txt3, padding: "6px 4px 12px" }}>No quedan movimientos del banco pendientes este día.</div>}
          {banco.map((b) => (
            <Tarjeta key={b.id} titulo={b.cliente || "Movimiento"} imp={b.imp} tildada={selBan.has(b.id)} onClick={() => toggleBan(b.id)}
              sub={hhmm(b.hora)} />
          ))}
        </div>
      )}
      <div style={{ fontSize: 11.5, color: C.txt3, textAlign: "center", marginTop: 14, lineHeight: 1.4 }}>
        Las conciliadas, el detalle de cada cuenta corriente y los pendientes por mes se ven en la compu.
      </div>
      {/* lo tildado de los dos lados, fijo abajo */}
      {haySeleccion && (
        <div data-keep-sel style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 1200, background: C.white, borderTop: "1px solid " + C.line2, boxShadow: "0 -8px 24px rgba(21,33,62,.16)", padding: "10px 14px calc(10px + env(safe-area-inset-bottom))" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: C.txt2, fontWeight: 600, marginBottom: 8 }}>
            <span>Ventas <b style={{ color: C.tinta, fontFamily: "'Sora',sans-serif" }}>{fmt(selIngTotal)}</b> ({selIng.size + selEfec.size + nCC})</span>
            <span>Banco <b style={{ color: C.tinta, fontFamily: "'Sora',sans-serif" }}>{fmt(selBanTotal)}</b> ({selBan.size})</span>
            <span style={{ marginLeft: "auto", fontFamily: "'Sora',sans-serif", fontWeight: 800, color: difSel === 0 ? C.green : (difSel < 0 ? C.green : C.red) }}>
              {difSel === 0 ? "cierra" : (difSel > 0 ? "-" : "+") + fmt(Math.abs(difSel))}
            </span>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {p.anularSel && (
              <button type="button" onClick={p.anularSel} aria-label="Anular comprobante"
                style={{ minHeight: 46, padding: "0 12px", borderRadius: 12, border: "1px solid " + C.red, background: C.white, color: C.red, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>Anular</button>
            )}
            <button type="button" onClick={limpiarSeleccion} aria-label={"Destildar " + nSel}
              style={{ minHeight: 46, padding: "0 16px", borderRadius: 12, border: "1px solid " + C.line2, background: C.white, color: C.txt2, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>✕ Destildar</button>
            <button type="button" onClick={conciliarManual} disabled={!puede}
              style={{ flex: 1, minHeight: 46, borderRadius: 12, border: "none", background: puede ? C.celeste : C.line2, color: puede ? C.noche : C.txt3, fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 15, cursor: puede ? "pointer" : "not-allowed" }}>
              {puede ? "✓ Conciliar" + (difSel !== 0 ? " con diferencia" : "") : (selBan.size ? "Tildá una venta" : "Tildá un pago del banco")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
