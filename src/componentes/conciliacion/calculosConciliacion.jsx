/* eslint-disable no-unused-vars, react-hooks/exhaustive-deps, react-refresh/only-export-components -- partes de ModuloConciliacion.jsx (separadas sin cambiar lógica, 15/11/2026) */
/* Cálculos de la conciliación (lo de adentro de los useMemo de ModuloConciliacion). Funciones puras: reciben todo por parámetro. */
import { esMP, fmtFecha, pagadorCoincide, claveCupon, claveBanco, cliKey, esPagadorAnonimo, pagadorDe, CC_DIAS_ATRAS, diasAntes } from './motorConciliacion';

// ccPorDia (useMemo de ModuloConciliacion) — «Deudas nuevas de cuenta corriente» del día.
// 20/11 (Diego): el grupo vuelve a ser como antes del 19/11: los TICKETS vendidos a cuenta corriente ese
// día, con cómo dice el ERP que se cobraron. Es informativo (no se tilda): los cobros que hay que
// conciliar van sueltos en la lista del día (calcCobrosCcPorDia).
export function calcCcPorDia({ ccConc, data, facturasCC, ccSaldadasMano = null }) {
    const m = {};
    const add = (f, r) => { if (!f) return; (m[f] = m[f] || { items: [], total: 0 }); m[f].items.push(r); };
    const nC = (s) => String(s || "").toUpperCase().replace(/\s+/g, " ").trim();
    const cobPorTicket = {};
    (data.pagos || []).forEach((p) => { (cobPorTicket[nC(p.comp)] = cobPorTicket[nC(p.comp)] || []).push(p); });
    // estado según cómo dice el ERP que se cobró:
    //  MP sin conciliar → "erp" (falta en banco)
    //  MP conciliado / efectivo / retiros / otro banco (no se controla por banco) → saldada
    const estadoDe = (cs) => {
      if (!cs.length) return { estado: "impaga", saldado: false };
      const mpPend = cs.filter((p) => esMP(p) && !ccConc.has(p.id));
      if (mpPend.length) return { estado: "erp", saldado: false };
      const formas = [...new Set(cs.map((p) => (esMP(p) ? "banco" : String(p.cobro || "").toLowerCase())))];
      return { estado: "saldada", saldado: true, formas };
    };
    (facturasCC || []).filter((f) => f.c === "cc").forEach((t) => {
      const cs = cobPorTicket[nC(t.comp)] || [];
      // Saldada a mano (pedido #7, Container Bar 03/12/2026): manda sobre lo que diga el ERP.
      const e = ccSaldadasMano && ccSaldadasMano.has(t.id) ? { estado: "mano", saldado: true, formas: [] } : estadoDe(cs);
      add(t.fecha, { key: "t-" + t.id, fid: t.id, tipo: "ticket", cliente: t.cli, comp: t.comp, hora: t.hora, imp: t.total, saldado: e.saldado,
        estado: e.estado, formas: e.formas || [], cobroIds: [],
        cobroFecha: cs.map((p) => p.fecha).sort().slice(-1)[0] || "", cobrado: cs.reduce((a, p) => a + p.imp, 0) });
    });
    Object.values(m).forEach((d) => { d.items.sort((a, b) => (a.hora || "").localeCompare(b.hora || "")); d.total = d.items.reduce((a, r) => a + r.imp, 0); });
    return m;
  }

// cobrosCcPorDia — «Pagos de cuenta corriente» del día (19/11 → 20/11, Diego): cada COBRO del 72 hecho por
// Mercado Pago ese día (fecha de cobro), suelto, para conciliarlo junto con la venta del día y el pago del
// banco (montaldo 18/11: venta $21.440 + cobro de su cuenta $11.600 = transferencia $33.040). Van dentro
// de la lista de comprobantes del día, con un chip. Efectivo/retiros no pasan por el banco: no se listan.
export function calcCobrosCcPorDia({ ccConc, data }) {
    const m = {};
    (data.pagos || []).forEach((p) => {
      // 20/11 (Diego: «tienen que ser siempre los no efectivo»): todo cobro que no sea efectivo ni retiro
      // (Mercado Pago, seña online, transferencias…), no solo los que el sistema reconoce como Mercado Pago.
      if (/EFECTIVO|RETIRO/i.test(String(p.cobro || "")) || !p.fecha) return;
      const conc = ccConc.has(p.id);
      (m[p.fecha] = m[p.fecha] || []).push({
        key: "c-" + p.id, id: p.id, cliente: p.cliente, comp: p.comp, hora: p.hora, imp: p.imp,
        conciliado: conc, ticketFecha: p.fechaFact,
      });
    });
    Object.values(m).forEach((l) => l.sort((a, b) => (a.cliente || "").localeCompare(b.cliente || "") || b.imp - a.imp));
    return m;
  }

// difSigno (useMemo de ModuloConciliacion)
export function calcDifSigno({ result, tipDe }) {
    if (!result) return { deMas: 0, deMenos: 0, signo: {} };
    const { V, B } = result;
    const par = {};
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const link = (a, b) => { if (par[a] === undefined) par[a] = a; if (par[b] === undefined) par[b] = b; par[find(a)] = find(b); };
    V.filter((v) => v.status === "ok").forEach((v) => { if (par[v.id] === undefined) par[v.id] = v.id; (v.matchedWith || []).forEach((bid) => link(v.id, bid)); });
    const clu = {};
    V.filter((v) => v.status === "ok").forEach((v) => { const r = find(v.id); (clu[r] = clu[r] || { i: 0, b: 0, ids: [], f: v.fecha }); clu[r].i += v.imp; clu[r].ids.push(v.id); if (v.fecha < clu[r].f) clu[r].f = v.fecha; });
    B.filter((b) => b.status === "ok" && par[b.id] !== undefined).forEach((b) => { const r = find(b.id); (clu[r] = clu[r] || { i: 0, b: 0, ids: [] }); clu[r].b += (b.imp - tipDe(b)); clu[r].ids.push(b.id); });
    let deMas = 0, deMenos = 0; const signo = {}; const porDia = {}; // porDia: para los KPI de un día (Diego 17/12/2026)
    Object.values(clu).forEach((c) => {
      const d = c.b - c.i; const s = d > 0 ? "mas" : d < 0 ? "menos" : "cero"; if (d > 0) deMas += d; else if (d < 0) deMenos += -d; c.ids.forEach((id) => (signo[id] = s));
      if (c.f) { const p = (porDia[c.f] = porDia[c.f] || { deMas: 0, deMenos: 0 }); if (d > 0) p.deMas += d; else if (d < 0) p.deMenos += -d; }
    });
    return { deMas, deMenos, signo, porDia };
  }

// view (useMemo de ModuloConciliacion)
export function calcView({ colFilterB, colFilterV, difFiltro, difSigno, filterB, filterV, margenTipo, margenVal, result, sortB, sortV, subFilterV }) {
    if (!result) return null;
    const { V, B } = result;
    let fV = V.filter((v) => (filterV === "ok" ? v.status === "ok" : filterV === "pend" ? v.status === "pend" : true));
    if (filterV !== "pend" && subFilterV !== "all") {
      fV = fV.filter((v) => {
        if (v.status !== "ok") return false;
        const n = (v.matchedWith || []).length;
        if (subFilterV === "cupon") return v.matchTipo === "cupon";
        if (subFilterV === "uno") return n === 1 && v.matchTipo !== "manual" && v.matchTipo !== "cliente" && v.matchTipo !== "combinado" && v.matchTipo !== "cupon";
        if (subFilterV === "iguales") return v.matchTipo === "iguales";
        if (subFilterV === "consecutivos") return v.matchTipo === "consecutivos" && !v.porHora;
        if (subFilterV === "porhora") return v.matchTipo === "consecutivos" && v.porHora;
        if (subFilterV === "cliente") return v.matchTipo === "cliente";
        if (subFilterV === "combinado") return v.matchTipo === "combinado";
        if (subFilterV === "manual") return v.matchTipo === "manual";
        if (subFilterV === "faltante") {
          // "con faltante": conciliado cuya diferencia supera el margen configurado
          const m = margenTipo === "pct" ? Math.round(v.imp * margenVal / 100) : margenVal;
          // + los cruces por cupón donde el banco pagó menos que la venta (pedido #6, Container Bar 03/12)
          return (v.manual && Math.abs(v.manualDif || 0) > m) || (v.matchTipo === "cupon" && (v.cuponDif || 0) <= -1);
        }
        return true;
      });
    }
    // filtro por signo de diferencia (a favor / en contra), sobre conciliadas
    if (filterV !== "pend" && difFiltro) {
      fV = fV.filter((v) => v.status === "ok" && difSigno.signo[v.id] === difFiltro);
    }
    let fB;
    const viendoConc = filterV === "ok" || (filterV !== "pend" && subFilterV !== "all") || (filterV !== "pend" && !!difFiltro);
    if (viendoConc) {
      const ids = new Set(); fV.forEach((v) => (v.matchedWith || []).forEach((id) => ids.add(id)));
      fB = B.filter((b) => ids.has(b.id));
    } else if (filterV === "pend") {
      fB = B.filter((b) => b.status === "pend");
    } else {
      fB = B.filter((b) => (filterB === "all" ? true : b.status === filterB));
    }
    // valor mostrado de una celda (para filtrar por columna, coincide con lo visible)
    const cellVal = (row, campo) => {
      if (campo === "origenLbl") return row.origen === "cc" ? "CC" : "VD";
      if (campo === "fecha") return fmtFecha(row.fecha);
      if (campo === "fechaFact") return fmtFecha(row.fechaFact || row.fecha);
      if (campo === "cobro") return row.origen === "cc" ? "Cuenta corriente" : (row.cobro || "—");
      const v = row[campo];
      return v === undefined || v === null || v === "" ? "—" : String(v);
    };
    // aplicar filtros por columna (colFilter guarda los valores EXCLUIDOS)
    const applyColFilter = (arr, cf) => {
      const campos = Object.keys(cf).filter((k) => cf[k] && cf[k].size);
      if (!campos.length) return arr;
      return arr.filter((row) => campos.every((campo) => !cf[campo].has(cellVal(row, campo))));
    };
    fV = applyColFilter(fV, colFilterV);
    fB = applyColFilter(fB, colFilterB);

    // valor de orden: coincide con lo que se muestra (fecha de factura cae a fecha
    // de pago en las ventas), importe numérico, resto como texto con orden natural
    const sortVal = (row, campo) => {
      if (campo === "imp") return row.imp;
      if (campo === "fechaFact") return row.fechaFact || row.fecha || "";
      const v = row[campo];
      return v == null ? "" : v;
    };
    const sr = (arr, s) => arr.slice().sort((x, y) => {
      const vx = sortVal(x, s.campo), vy = sortVal(y, s.campo);
      if (typeof vx === "number" && typeof vy === "number") return (vx - vy) * s.dir;
      return String(vx).localeCompare(String(vy), "es", { numeric: true }) * s.dir;
    });
    return { fV: sr(fV, sortV), fB: sr(fB, sortB), V, B };
  }

// sugerencias (useMemo de ModuloConciliacion)
export function calcSugerencias({ ccConc, conocePagador, bloqueaPagador = null, data, dayCenter, dayWindow, margenTipo, margenVal, result, sugDescartadas, sugerir, tipDe }) {
    if (!sugerir || !result || !dayCenter) return [];
    const win = dayWindow();
    // las cobranzas de cuenta corriente del día (todavía no conciliadas) también son
    // candidatas: van con id "cc-<id>" y al aplicar se concilian igual que a mano.
    const ccP = (data.pagos || []).filter((p) => esMP(p) && !ccConc.has(p.id) && win.includes(p.fecha))
      .map((p) => ({ id: "cc-" + p.id, origen: "cc", imp: p.imp, cliente: p.cliente, comp: p.comp, fecha: p.fecha, ccCobranza: p.id }));
    const ingP = [...result.V.filter((v) => v.status === "pend" && win.includes(v.fecha)), ...ccP];
    const banP = result.B.filter((b) => b.status === "pend" && win.includes(b.fecha)).map((b) => ({ ...b, imp: b.imp - tipDe(b) })).filter((b) => b.imp > 0);
    const margenDe = (base) => margenTipo === "pct" ? Math.round(base * margenVal / 100) : margenVal;
    // busca un subconjunto de 2..maxN ingresos (ordenados asc) que sume ~target dentro
    // del margen; prefiere menos elementos. Con poda por suma parcial (cand ordenado).
    const comboIng = (cand, target, margen, maxN) => {
      const n = cand.length;
      for (let a = 0; a < n; a++) for (let c = a + 1; c < n; c++) { const s = cand[a].imp + cand[c].imp; if (s - target > margen) break; if (Math.abs(s - target) <= margen) return [cand[a], cand[c]]; }
      for (let a = 0; a < n; a++) for (let c = a + 1; c < n; c++) { const s2 = cand[a].imp + cand[c].imp; if (s2 - target > margen) break; for (let e = c + 1; e < n; e++) { const s = s2 + cand[e].imp; if (s - target > margen) break; if (Math.abs(s - target) <= margen) return [cand[a], cand[c], cand[e]]; } }
      if (maxN >= 4) for (let a = 0; a < n; a++) for (let c = a + 1; c < n; c++) { const s2 = cand[a].imp + cand[c].imp; if (s2 - target > margen) break; for (let e = c + 1; e < n; e++) { const s3 = s2 + cand[e].imp; if (s3 - target > margen) break; for (let g = e + 1; g < n; g++) { const s = s3 + cand[g].imp; if (s - target > margen) break; if (Math.abs(s - target) <= margen) return [cand[a], cand[c], cand[e], cand[g]]; } } }
      return null;
    };
    const out = [];
    const usadosBan = new Set(), usadosIng = new Set();

    // Mismo cupón con importe distinto (Diego 17/12/2026): no se concilia solo, pero es la pista más fuerte que hay.
    // Se busca en todo el período (no solo en la ventana del día) y sale el día de la venta o el del pago.
    {
      const porClave = new Map();
      result.B.forEach((b) => { if (b.status !== "pend") return; const k = claveBanco(b); if (k) (porClave.get(k) || porClave.set(k, []).get(k)).push(b); });
      if (porClave.size) result.V.forEach((v) => {
        if (v.status !== "pend") return;
        const k = claveCupon(v.cupon); if (!k) return;
        const b = (porClave.get(k) || []).filter((x) => !usadosBan.has(x.id)).sort((x, y) => Math.abs(x.imp - v.imp) - Math.abs(y.imp - v.imp))[0];
        if (!b || (v.fecha !== dayCenter && b.fecha !== dayCenter)) return;
        const key = "s:cup:" + v.id + ":" + b.id;
        if (sugDescartadas.has(key)) return;
        out.push({ key, ingIds: [v.id], banIds: [b.id], ingTotal: v.imp, banTotal: b.imp, dif: v.imp - b.imp, tipo: "mismo cupón", porCupon: true });
        usadosIng.add(v.id); usadosBan.add(b.id);
      });
    }

    // Cobro de cta. cte. cargado tarde con un pago de un pagador conocido del cliente (Diego 18/12/2026): lo que no
    // se concilió solo (no exacto, o más de un pago posible) se sugiere. Se busca hasta 30 días antes del cobro
    // y nunca antes del ticket; el recibo entero, o el recibo + las ventas de ese cliente del día del pago.
    const extraCC = [];
    {
      const grupos = {};
      (data.pagos || []).forEach((p) => { if (!esMP(p) || ccConc.has(p.id) || !p.cliente) return; const k = (p.recibo ? "r" + p.recibo : "p" + p.id) + "|" + cliKey(p.cliente); (grupos[k] = grupos[k] || []).push(p); });
      const conocido = (cli, pag) => !!pag && !esPagadorAnonimo(pag) && !(bloqueaPagador && bloqueaPagador(cli, pag)) && (pagadorCoincide(cli, pag) || conocePagador(cli, pag));
      Object.values(grupos).forEach((g) => {
        const cli = g[0].cliente, fecha = g[0].fecha;
        const ids = g.map((p) => "cc-" + p.id);
        if (ids.some((id) => usadosIng.has(id))) return;
        const tot = g.reduce((a, p) => a + p.imp, 0);
        const desde = [diasAntes(fecha, CC_DIAS_ATRAS), ...g.map((p) => p.fechaFact || "")].sort().pop();
        let mejor = null;
        result.B.forEach((b) => {
          if (b.status !== "pend" || usadosBan.has(b.id) || !(b.fecha >= desde && b.fecha <= fecha) || !conocido(cli, pagadorDe(b))) return;
          const vs = result.V.filter((v) => v.status === "pend" && v.origen !== "cc" && v.fecha === b.fecha && v.cliente && cliKey(v.cliente) === cliKey(cli) && !usadosIng.has(v.id));
          const imp = b.imp - tipDe(b);
          [[tot, []], ...(vs.length ? [[tot + vs.reduce((a, v) => a + v.imp, 0), vs]] : [])].forEach(([t, vv]) => {
            const dif = t - imp;
            if (Math.abs(dif) > Math.max(margenDe(t), Math.round(t * 0.15))) return;
            if (!mejor || Math.abs(dif) < Math.abs(mejor.dif)) mejor = { b, imp, vv, t, dif };
          });
        });
        if (!mejor || (fecha !== dayCenter && mejor.b.fecha !== dayCenter)) return;
        const ingIds = [...ids, ...mejor.vv.map((v) => v.id)];
        const key = "s:pag:" + ingIds.join(",") + ":" + mejor.b.id;
        if (sugDescartadas.has(key)) return;
        out.push({ key, ingIds, banIds: [mejor.b.id], ingTotal: mejor.t, banTotal: mejor.imp, dif: mejor.dif, tipo: "pagador conocido", porPagador: true });
        ingIds.forEach((id) => usadosIng.add(id)); usadosBan.add(mejor.b.id);
        g.forEach((p) => extraCC.push({ id: "cc-" + p.id, fecha: p.fecha, cliente: p.cliente }));
      });
    }

    // helper: agrupa banco por importe (para detectar N iguales rápido)
    const banPorImp = {};
    banP.forEach((b) => { (banPorImp[b.imp] = banPorImp[b.imp] || []).push(b); });

    // 0) varios ingresos → 1 banco EXACTO (prioridad): que un match flojo del paso 1
    // no consuma ingresos que forman una combinación exacta (2, 3 o 4).
    banP.slice().sort((a, b) => b.imp - a.imp).forEach((b) => {
      if (usadosBan.has(b.id)) return;
      const cand = ingP.filter((v) => !usadosIng.has(v.id)).sort((x, y) => x.imp - y.imp);
      const grupo = comboIng(cand, b.imp, 0, 4);
      if (grupo && grupo.length >= 2) {
        const ids = grupo.map((g) => g.id);
        const key = "s:" + ids.join(",") + ":" + b.id;
        if (!sugDescartadas.has(key)) {
          const tot = grupo.reduce((a, g) => a + g.imp, 0);
          out.push({ key, ingIds: ids, banIds: [b.id], ingTotal: tot, banTotal: b.imp, dif: 0, tipo: grupo.length + " ingresos" });
          ids.forEach((id) => usadosIng.add(id)); usadosBan.add(b.id);
        }
      }
    });

    // 1) 1 ingreso ↔ combinación de banco
    ingP.slice().sort((a, b) => b.imp - a.imp).forEach((v) => {
      if (usadosIng.has(v.id)) return;
      const margen = margenDe(v.imp);
      let match = null;

      // 1-a-1 exacto/cercano — preferir un banco cuyo PAGADOR coincida con el cliente
      const cands1 = banP.filter((b) => !usadosBan.has(b.id) && Math.abs(b.imp - v.imp) <= margen);
      const uno = cands1.find((b) => pagadorCoincide(v.cliente, b.cliente)) || cands1[0];
      if (uno) match = { banIds: [uno.id], banTotal: uno.imp, tipo: uno.imp === v.imp ? "1 a 1 exacto" : "1 a 1" };

      // N iguales (o MÚLTIPLOS del base) cuyo total ≈ ingreso
      if (!match) {
        const disp = banP.filter((b) => !usadosBan.has(b.id));
        const cnt = {};
        disp.forEach((b) => { cnt[b.imp] = (cnt[b.imp] || 0) + 1; });
        const bases = [...new Set(disp.map((b) => b.imp))].filter((x) => cnt[x] >= 3).sort((a, b) => a - b);
        for (const base of bases) {
          const muls = disp.filter((b) => b.imp % base === 0);
          if (muls.length < 2) continue;
          const U = Math.round(v.imp / base);
          if (U < 2 || Math.abs(U * base - v.imp) > margen) continue;
          let reach = { 0: [] };
          for (const it of muls) {
            const u = it.imp / base;
            for (const su of Object.keys(reach)) {
              const ns = Number(su) + u;
              if (ns <= U && !reach[ns]) reach[ns] = reach[su].concat(it);
            }
            if (reach[U]) break;
          }
          if (reach[U] && reach[U].length >= 2) {
            const tomar = reach[U];
            match = { banIds: tomar.map((b) => b.id), banTotal: tomar.reduce((a, b) => a + b.imp, 0), tipo: "×" + tomar.length + " iguales" };
            break;
          }
        }
      }

      // combinación de 2-3 distintos
      if (!match) {
        const cand = banP.filter((b) => !usadosBan.has(b.id)).sort((a, b) => a.ord - b.ord);
        for (let a = 0; a < cand.length && !match; a++)
          for (let b = a + 1; b < cand.length && !match; b++) {
            if (Math.abs(cand[a].imp + cand[b].imp - v.imp) <= margen)
              match = { banIds: [cand[a].id, cand[b].id], banTotal: cand[a].imp + cand[b].imp, tipo: "2 movimientos" };
            else for (let c = b + 1; c < cand.length && !match; c++)
              if (Math.abs(cand[a].imp + cand[b].imp + cand[c].imp - v.imp) <= margen)
                match = { banIds: [cand[a].id, cand[b].id, cand[c].id], banTotal: cand[a].imp + cand[b].imp + cand[c].imp, tipo: "3 movimientos" };
          }
      }

      if (match) {
        const key = "s:" + v.id + ":" + match.banIds.join(",");
        if (!sugDescartadas.has(key)) {
          out.push({ key, ingIds: [v.id], banIds: match.banIds, ingTotal: v.imp, banTotal: match.banTotal, dif: v.imp - match.banTotal, tipo: match.tipo });
          usadosIng.add(v.id); match.banIds.forEach((id) => usadosBan.add(id));
        }
      }
    });

    // 2) varios ingresos ↔ 1 movimiento de banco (2, 3 o 4 ingresos)
    banP.slice().sort((a, b) => b.imp - a.imp).forEach((b) => {
      if (usadosBan.has(b.id)) return;
      const margen = margenDe(b.imp);
      const cand = ingP.filter((v) => !usadosIng.has(v.id)).sort((x, y) => x.imp - y.imp);
      const grupo = comboIng(cand, b.imp, margen, 4);
      if (grupo && grupo.length >= 2) {
        const ids = grupo.map((g) => g.id);
        const key = "s:" + ids.join(",") + ":" + b.id;
        if (!sugDescartadas.has(key)) {
          const tot = grupo.reduce((a, g) => a + g.imp, 0);
          out.push({ key, ingIds: ids, banIds: [b.id], ingTotal: tot, banTotal: b.imp, dif: tot - b.imp, tipo: grupo.length + " ingresos" });
          ids.forEach((id) => usadosIng.add(id)); usadosBan.add(b.id);
        }
      }
    });

    // distancia en días de cada par (entre la fecha del ingreso y la del banco),
    // para poder agruparlas por "mismo día", "con 1 día", etc.
    const fechaOf = {};
    result.V.forEach((v) => (fechaOf[v.id] = v.fecha));
    result.B.forEach((b) => (fechaOf[b.id] = b.fecha));
    ccP.forEach((v) => (fechaOf[v.id] = v.fecha));
    const cliOf = {};
    result.V.forEach((v) => (cliOf[v.id] = v.cliente));
    result.B.forEach((b) => (cliOf[b.id] = pagadorDe(b) || b.cliente)); // quién pagó: nombre, o tarjeta/CUIL/mail (18/12/2026)
    ccP.forEach((v) => (cliOf[v.id] = v.cliente));
    extraCC.forEach((v) => { fechaOf[v.id] = v.fecha; cliOf[v.id] = v.cliente; });
    const dd = (a, b) => Math.abs((new Date(a) - new Date(b)) / 86400000);
    out.forEach((s) => {
      let m = 0;
      s.ingIds.forEach((iv) => s.banIds.forEach((ib) => { m = Math.max(m, dd(fechaOf[iv], fechaOf[ib])); }));
      s.distDias = Math.round(m);
    });
    // PROBABILIDAD: reglas limpias (1 a 1, N iguales) valen más que las combinaciones;
    // importe exacto vale más que con diferencia; mismo día vale más que ±N; y si el
    // PAGADOR del banco coincide con el cliente del ingreso, sube fuerte (señal fuerte).
    out.forEach((s) => {
      s.mismoPagador = s.ingIds.some((iv) => s.banIds.some((ib) => !(bloqueaPagador && bloqueaPagador(cliOf[iv], cliOf[ib])) && (pagadorCoincide(cliOf[iv], cliOf[ib])
        || conocePagador(cliOf[iv], cliOf[ib])))); // por nombre o por la memoria de la cuenta (sin los quitados a mano)
      const relDif = s.ingTotal ? Math.abs(s.dif) / s.ingTotal : 0;
      const margenRel = margenTipo === "pct" ? margenVal / 100 : (s.ingTotal ? margenVal / s.ingTotal : 0.02);
      const cercania = margenRel > 0 ? Math.max(0, Math.min(1, 1 - relDif / margenRel)) : (relDif === 0 ? 1 : 0);
      const limpio = /1 a 1|iguales/.test(s.tipo); // patrones que ya conocemos
      const factorDia = s.distDias === 0 ? 1 : s.distDias === 1 ? 0.9 : 0.78;
      let p = (limpio ? 0.92 : 0.72) * (0.55 + 0.45 * cercania) * factorDia;
      if (s.mismoPagador) p = Math.min(0.99, p + 0.12); // mismo pagador: señal fuerte
      if (s.porCupon) p = Math.max(p, 0.9); // mismo cupón: casi seguro, aunque el importe no sea igual
      if (s.porPagador) p = Math.max(p, s.dif === 0 ? 0.88 : 0.75); // pagador conocido del cliente, aunque sea de otro día
      if (s.dif === 0 && limpio && s.distDias === 0) p = Math.max(p, 0.98); // regla limpia + exacto + mismo día ≈ seguro
      else if (s.dif === 0 && s.distDias === 0) p = Math.max(p, 0.9); // combinación exacta del mismo día: muy probable
      s.limpio = limpio;
      s.conCC = s.ingIds.some((id) => id.startsWith("cc-")); // incluye cobranza de cuenta corriente
      s.prob = Math.round(Math.max(0.3, Math.min(0.99, p)) * 100);
    });
    // una sugerencia debe involucrar el día en foco (dayCenter) en al menos un lado.
    // Así, con "mismo día" solo salen pares del día; con ±N, el día en foco cruzando
    // con vecinos. Los pares íntegramente de otro día se ven al navegar a ese día.
    const tocaFoco = (s) => s.ingIds.some((id) => fechaOf[id] === dayCenter) || s.banIds.some((id) => fechaOf[id] === dayCenter);
    const outFoco = out.filter(tocaFoco);
    outFoco.sort((a, b) => a.distDias - b.distDias || b.prob - a.prob || Math.abs(a.dif) - Math.abs(b.dif));

    return outFoco;
  }

// barTotals (useMemo de ModuloConciliacion)
export function calcBarTotals({ dayCenter, dayView, diaFiltro, faltantes, filterV, result }) {
    if (!result) return { ing: 0, ban: 0, ctxIng: "", ctxBan: "" };
    const pendV = result.V.filter((v) => v.status === "pend");
    const pendB = result.B.filter((b) => b.status === "pend");
    const perIng = pendV.reduce((a, v) => a + v.imp, 0) + faltantes.reduce((a, f) => a + f.monto, 0);
    const perBan = pendB.reduce((a, b) => a + b.imp, 0);
    // Diego 17/12/2026: con un día elegido, pendientes de ingreso, de banco y la diferencia son solo de ese día
    // (igual que Conciliados); sin día, el total del período. Mismo día que usan los KPI (diaKpi).
    const dia = dayView ? (filterV === "pend" ? dayCenter : null) : diaFiltro;
    if (dia) {
      const dayCenter = dia;
      const ing = pendV.filter((v) => v.fecha === dayCenter).reduce((a, v) => a + v.imp, 0)
        + faltantes.filter((f) => f.fecha === dayCenter).reduce((a, f) => a + f.monto, 0);
      const ban = pendB.filter((b) => b.fecha === dayCenter).reduce((a, b) => a + b.imp, 0);
      // detalle de lo pendiente del día, para «¿De dónde sale la diferencia?» (usuaria 04/12/2026)
      const detalle = {
        ing: pendV.filter((v) => v.fecha === dayCenter),
        fal: faltantes.filter((f) => f.fecha === dayCenter),
        ban: pendB.filter((b) => b.fecha === dayCenter),
      };
      return { ing, ban, detalle, ctxIng: "pendientes del día", ctxBan: "pendientes del día", refIng: perIng, refBan: perBan,
        cntIng: pendV.filter((v) => v.fecha === dayCenter).length, cntBan: pendB.filter((b) => b.fecha === dayCenter).length,
        cntIngRef: pendV.length, cntBanRef: pendB.length };
    }
    return { ing: perIng, ban: perBan, ctxIng: "pendientes del período", ctxBan: "pendientes del período",
      cntIng: pendV.length, cntBan: pendB.length };
  }

// ¿Qué registros explican la diferencia del día? (usuaria 04/12/2026: «que diga dónde está la diferencia
// de lo que sobra o falta, para verlo en los movimientos de abajo»).
// Busca, en el lado que tiene DE MÁS, los 1 a 3 registros cuya suma más se acerca a la diferencia: si los
// sacás, lo que queda de los dos lados cierra. Devuelve hasta 3 opciones, la mejor primero
// ({ ids, suma, error }); error = cuánto queda sin explicar. Sin opciones si ese lado está vacío.
export function explicarDiferencia(items, dif) {
  const objetivo = Math.round(Math.abs(dif) * 100);
  const v = items.map((x) => Math.round((x.imp || 0) * 100));
  const n = items.length;
  if (!n || !objetivo) return [];
  const ops = [];
  const meter = (idx) => {
    const suma = idx.reduce((a, i) => a + v[i], 0);
    ops.push({ idx, suma, error: Math.abs(objetivo - suma) });
  };
  for (let a = 0; a < n; a++) {
    meter([a]);
    if (n > 150) continue;
    for (let b = a + 1; b < n; b++) {
      meter([a, b]);
      if (n > 60) continue;
      for (let c = b + 1; c < n; c++) {
        // poda: con 3 solo interesa si no se pasa de largo
        if (v[a] + v[b] + v[c] <= objetivo * 1.05) meter([a, b, c]);
      }
    }
  }
  ops.sort((x, y) => x.error - y.error || x.idx.length - y.idx.length);
  const out = []; const vistos = new Set();
  for (const o of ops) {
    if (out.length >= 3) break;
    // si ya hay una exacta, no ofrecer otras que no lo son
    if (out.length && out[0].error === 0 && o.error > 0) break;
    // que una opción no sea la misma con un registro de más
    const k = o.idx.join(",");
    if (vistos.has(k)) continue; vistos.add(k);
    // que valga la pena: que explique al menos la mitad de la diferencia
    if (o.error > objetivo / 2) break;
    out.push({ ids: o.idx.map((i) => items[i].id), suma: o.suma / 100, error: o.error / 100 });
  }
  return out;
}

// resComp (useMemo de ModuloConciliacion)
export function calcResComp({ busqComp, ccConc, data, efecById, efecReclas, result }) {
    const q = busqComp.trim().toLowerCase();
    if (q.length < 2 || !result) return [];
    const soloNum = /^[\d.,$\s]+$/.test(q); const qn = q.replace(/[^\d]/g, "");
    const hit = (comp, cli, imp) => (comp && String(comp).toLowerCase().includes(q)) || (cli && String(cli).toLowerCase().includes(q)) || (soloNum && qn.length >= 3 && String(imp).includes(qn));
    const out = [];
    result.V.forEach((v) => { if (hit(v.comp, v.cliente, v.imp)) out.push({ tipo: "ing", row: v, fecha: v.fecha, hora: v.hora, nombre: v.cliente, comp: v.comp, imp: v.imp, estado: v.status === "ok" ? "ok" : "pend", forma: v.origen === "cc" ? "Cta. cte." : v.origen === "efec" ? "Efectivo" : "MercadoPago" }); });
    Object.values(efecById).forEach((f) => { if (!efecReclas.has(f.id) && hit(f.comp, f.cli, f.total)) out.push({ tipo: "efec", row: f, fecha: f.fecha, hora: f.hora, nombre: f.cli, comp: f.comp, imp: f.total, estado: "efec", forma: "Efectivo" }); });
    (data.pagos || []).forEach((x) => { if (esMP(x) && !ccConc.has(x.id) && hit(x.comp, x.cliente, x.imp)) out.push({ tipo: "cc", row: x, fecha: x.fecha, hora: x.hora, nombre: x.cliente, comp: x.comp, imp: x.imp, estado: "cc", forma: "Cta. cte." }); });
    return out.sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "") || (a.hora || "").localeCompare(b.hora || "")).slice(0, 40);
  }
