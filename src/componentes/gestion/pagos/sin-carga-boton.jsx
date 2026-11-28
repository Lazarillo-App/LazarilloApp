/* eslint-disable */
// Traído de lazarillo_gestion/components/sin-carga/sin-carga-boton.tsx (mismas pantallas; datos de Lazarillo vía @/gestion/compat).
import { gestionFetch } from "@/servicios/apiGestion";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { useFetchQuery } from "@/gestion/compat";
import { useDashboard } from "@/gestion/compat";
import { cn, ScopeGestion } from "@/gestion/compat";
import { fmtMillones, fmtPesos } from "@/gestion/impagasClasificar";
import { nombrePeriodo } from "@/gestion/periodoGastos";
import { CHICO, claveDescarte, mesDeDescarte, sinElGasto, totales } from "@/gestion/sinCargaEstado";
import { refrescarCompras } from "@/gestion/hooksPanel";
import { useCargaFactura } from "@/gestion/compat";
import { ModalNuevaCarga } from "@/gestion/compat";
import { VerFactura } from "@/componentes/gestion/CargarFactura";
import { ARCA_KEY, ctxArca, ListaArca, ListaCorregir, SubirArca, useAjusteAutomatico, useCruceArca } from "./arca";
// Compras de Mercado Libre por cargar (14/11/2026).
import { ctxML, ListaComprasML, ML_KEY, useComprasML } from "./mercadolibre-compras";
import { MercadoLibreAPI } from "@/servicios/apiMercadoLibre";
export const sinCargaKey = (pdvId) => ["sin-carga", pdvId ?? null];
const ddmm = (f) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
export function useSinCarga(pdvId) {
    return useFetchQuery(sinCargaKey(pdvId), pdvId ? `/api/sin-carga?pdvId=${pdvId}` : null, { staleTime: 60_000 });
}
export function SinCargaBoton({ variante = "boton" } = {}) {
    const { localId, pdvId } = useDashboard();
    const [open, setOpen] = useState(false);
    const { data } = useSinCarga(pdvId);
    const actual = data?.meses[0];
    const res = actual ? totales(actual.items, false) : null;
    if (pdvId == null)
        return null;
    // Renglón compacto para la tarjeta "Para mirar" del Panel (rediseño, Diego 30/10/2026).
    if (variante === "linea")
        return (<>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-1.5 text-left hover:underline">
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", res?.n ? "bg-amber-500" : "bg-zinc-300")}/>
        <span className="truncate">Sin carga {res ? (res.n ? fmtMillones(res.total) : "· nada") : "…"}</span>
        <span className="ml-auto text-muted-foreground">›</span>
      </button>
      {open && <SinCargaModal pdvId={pdvId} localId={localId ?? null} onClose={() => setOpen(false)}/>}
    </>);
    return (<>
      <button type="button" onClick={() => setOpen(true)} title="Gastos que se cargan todos los meses y este mes todavía no están" className={cn("h-8 px-3 flex items-center gap-2 rounded-lg border text-sm transition-all shrink-0", res?.n ? "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:border-amber-300"
            : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400")}>
        <span className={cn("h-2 w-2 rounded-full", res?.n ? "bg-amber-500" : "bg-zinc-300")}/>
        {res ? `Sin carga · ${res.n ? fmtMillones(res.total) : "nada"}` : "Sin carga"}
      </button>
      {open && <SinCargaModal pdvId={pdvId} localId={localId ?? null} onClose={() => setOpen(false)}/>}
    </>);
}
function SinCargaModal({ pdvId, localId, onClose }) {
    const queryClient = useQueryClient();
    const { data, isLoading } = useSinCarga(pdvId);
    const { data: arca, isLoading: cargandoArca, isError: falloArca, refetch: releerArca } = useCruceArca(true);
    const [cargando, setCargando] = useState(null);
    const [cargandoArcaC, setCargandoArcaC] = useState(null);
    const ml = useComprasML();
    const [cargandoML, setCargandoML] = useState(null);
    const [viendo, setViendo] = useState(null);
    // Un gasto que llega por apertura se carga en su PDV de origen (con su regla), por el importe entero.
    const { data: locales } = useFetchQuery(["locales"], "/api/locales");
    const pdvCarga = cargando?.item.pdvOrigenId ?? pdvId;
    const localCarga = locales?.find((l) => l.puntosDeVenta.some((p) => p.id === pdvCarga))?.id ?? localId;
    const { maestros, pdvsRef, reglaDe } = useCargaFactura(true, pdvCarga);
    const pdv = pdvsRef.find((p) => p.id === pdvId);
    const nombrePdv = (id) => pdvsRef.find((p) => p.id === id)?.nombre ?? "otro PDV";
    const [tab, setTab] = useState("sin");
    const [chicos, setChicos] = useState(false);
    const [abiertos, setAbiertos] = useState(new Set());
    const actual = data?.meses[0]?.mes;
    const estaAbierto = (mes) => (mes === actual) !== abiertos.has(mes);
    // Fusión con ARCA: proveedor + mes con comprobante de ARCA sin cargar → sale de la proyección.
    const enArca = useMemo(() => new Set((arca?.faltan ?? []).filter((c) => c.proveedorId).map((c) => `${c.proveedorId}@${c.mes}`)), [arca]);
    const meses = useMemo(() => (data?.meses ?? []).map((m) => ({ ...m, items: m.items.filter((x) => !(x.proveedorId && enArca.has(`${x.proveedorId}@${m.mes}`))) })), [data, enArca]);
    const fusionados = (data?.meses ?? []).reduce((s, m) => s + m.items.length, 0) - meses.reduce((s, m) => s + m.items.length, 0);
    const kpi = useMemo(() => {
        if (!data)
            return null;
        const todos = meses.flatMap((m) => totales(m.items, chicos).visibles);
        const at = todos.filter((x) => x.atrasado);
        const pv = totales(meses[0]?.items ?? [], chicos).visibles.filter((x) => !x.atrasado);
        return { mes: totales(meses[0]?.items ?? [], chicos), atrasados: { n: at.length, total: at.reduce((s, x) => s + x.ultimo, 0) }, porVenir: { n: pv.length, total: pv.reduce((s, x) => s + x.ultimo, 0) }, n: todos.length };
    }, [data, meses, chicos]);
    useAjusteAutomatico(arca);
    const nCorregir = arca ? arca.corregir.filter((c) => c.motivo === "duplicado" || c.motivo === "importe").length : null;
    async function restaurar(rowId) {
        const r = await gestionFetch("/api/arca/corregir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "restaurar", rowId }) });
        if (!r.ok) {
            toast.error("No se pudo restaurar");
            return;
        }
        void queryClient.invalidateQueries({ queryKey: ARCA_KEY });
        refrescarCompras(queryClient);
    }
    async function quitar(rowId) {
        const r = await gestionFetch("/api/arca/corregir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "quitar", rowId }) });
        if (!r.ok) {
            toast.error("No se pudo quitar");
            return;
        }
        void queryClient.invalidateQueries({ queryKey: ARCA_KEY });
        refrescarCompras(queryClient);
    }
    const noVan = [
        ...(data?.descartes ?? []).map((d) => ({ ...d, origen: mesDeDescarte(d.clave) ? `solo ${nombrePeriodo(mesDeDescarte(d.clave))}` : null })),
        ...(arca?.descartes ?? []).map((d) => ({ ...d, origen: d.clave.startsWith("k:") ? "ARCA · revisada, está bien" : "ARCA · no se carga" })),
    ];
    // "Ya no va" (para siempre) o "Este mes no" (solo ese mes); se deshace desde "Ya no van".
    async function descartar(item, mes) {
        // Sale de la lista en el acto (Diego 29/10: tardaba en sacarlo); si el servidor falla, vuelve.
        queryClient.setQueriesData({ queryKey: ["sin-carga", pdvId] }, (v) => sinElGasto(v, item.clave, mes));
        const r = await gestionFetch("/api/sin-carga/descartes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pdvId, clave: claveDescarte(item.clave, mes), nombre: item.nombre }) }).catch(() => null);
        if (!r?.ok) {
            toast.error("No se pudo marcar");
            void queryClient.invalidateQueries({ queryKey: ["sin-carga"] });
            return;
        }
        toast.success(mes ? `${item.nombre}: no va en ${nombrePeriodo(mes)}` : `${item.nombre}: ya no va`, { description: "Lo volvés a mostrar desde la pestaña \"Ya no van\"." });
        void queryClient.invalidateQueries({ queryKey: ["sin-carga"] });
    }
    async function volver(id) {
        const r = await gestionFetch(`/api/sin-carga/descartes/${id}`, { method: "DELETE" });
        if (!r.ok) {
            toast.error("No se pudo deshacer");
            return;
        }
        void queryClient.invalidateQueries({ queryKey: ["sin-carga"] });
        void queryClient.invalidateQueries({ queryKey: ARCA_KEY });
    }
    if (viendo) {
        return <VerFactura rowId={viendo.rowId} detalle={viendo.detalle} onClose={() => { setViendo(null); void queryClient.invalidateQueries({ queryKey: ARCA_KEY }); }}/>;
    }
    if (cargandoArcaC && maestros) {
        const c = cargandoArcaC;
        const { ctx, aviso } = ctxArca(c);
        return (<ModalNuevaCarga maestros={maestros} pdvsRef={pdvsRef} pdvActual={nombrePdv(pdvId)} reglaDe={reglaDe} ctx={ctx} aviso={aviso} onCerrar={() => setCargandoArcaC(null)} onGuardado={(d) => {
                setCargandoArcaC(null);
                toast.success(d.pago ? "Cargado y pagado" : "Cargado", { description: `${c.proveedor ?? c.emisor ?? c.cuit} · ${fmtPesos(d.total)}` });
                refrescarCompras(queryClient);
                void queryClient.invalidateQueries({ queryKey: ARCA_KEY });
            }}/>);
    }
    if (cargandoML && maestros) {
        const c = cargandoML;
        const { ctx, aviso } = ctxML(c);
        return (<ModalNuevaCarga maestros={maestros} pdvsRef={pdvsRef} pdvActual={nombrePdv(pdvId)} reglaDe={reglaDe} ctx={ctx} aviso={aviso} onCerrar={() => setCargandoML(null)} onGuardado={(d) => {
                setCargandoML(null);
                toast.success(d.pago ? "Cargado y pagado" : "Cargado", { description: `Mercado Libre · ${fmtPesos(d.total)}` });
                refrescarCompras(queryClient);
                void MercadoLibreAPI.marcar(ml.bid, c.order_id, "cargada").finally(() => queryClient.invalidateQueries({ queryKey: ML_KEY(ml.bid) }));
            }}/>);
    }
    if (cargando && maestros) {
        const { item, mes } = cargando;
        // Sueldo de un empleado (Diego 23/11/2026): a Empleados, con la persona y el período.
        const ctx = item.empleadoCodigo ? { modo: "empleado", empleadoCodigo: item.empleadoCodigo, periodo: mes }
            : item.proveedorId
            ? { proveedorId: item.proveedorId }
            : { modo: "vario", conceptoCodigo: item.conceptoCodigo, periodo: mes, importe: item.ultimoTotal };
        return (<ModalNuevaCarga maestros={maestros} pdvsRef={pdvsRef} pdvActual={nombrePdv(pdvCarga)} reglaDe={reglaDe} ctx={ctx} onCerrar={() => setCargando(null)} onGuardado={(d) => {
                setCargando(null);
                toast.success(d.pago ? "Cargado y pagado" : "Cargado", { description: `${item.nombre} · ${fmtPesos(d.total)}` });
                refrescarCompras(queryClient);
                void queryClient.invalidateQueries({ queryKey: ARCA_KEY });
            }}/>);
    }
    const descripcion = tab === "ml" ? "Compras que el negocio hizo en Mercado Libre y todavía no se cargaron como factura. «Cargar» abre la carga con el proveedor y la fecha puestos."
        : tab === "arca" ? "Comprobantes que ARCA dice que te facturaron y no están cargados en ningún local. Es de la empresa (CUIT), no de este PDV: se carga en el PDV que corresponda."
        : tab === "corregir" ? "Lo cargado que no coincide con ARCA. Fecha y número distintos se ajustan solos; acá quedan para decidir: cargadas dos veces e importe distinto."
            : "Gastos que aparecieron en 3 de los últimos 4 meses y en el mes todavía no están. Solo rubros visibles en Compras.";
    // En el body y con aria-modal: así Anthony sabe que hay un modal abierto y se esconde.
    return createPortal(<ScopeGestion><div role="dialog" aria-modal="true" className="fixed inset-0 z-[1350] flex items-center justify-center bg-black/40 p-4 max-sm:p-0" onClick={onClose}>
      {/* Celular (Diego 28/11/2026): pantalla completa, pestañas con scroll de costado y cada gasto en tarjeta. */}
      <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 shadow-xl max-sm:h-full max-sm:rounded-none" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 px-6 pt-5 pb-3 max-sm:px-4 max-sm:pt-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold max-sm:text-base">Sin carga{pdv ? ` · ${pdv.nombre}` : ""}</h2>
            <p className="text-xs text-muted-foreground">{descripcion}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="ml-auto rounded p-1 text-zinc-400 hover:text-zinc-700 max-sm:-mr-2 max-sm:-mt-1 max-sm:flex max-sm:h-11 max-sm:w-11 max-sm:shrink-0 max-sm:items-center max-sm:justify-center"><X className="h-5 w-5"/></button>
        </div>
        <div className="flex items-center gap-3 px-6 pb-3 max-sm:flex-col max-sm:items-stretch max-sm:gap-2 max-sm:px-0">
          <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1 text-xs font-semibold max-sm:mx-4 max-sm:flex max-sm:overflow-x-auto max-sm:whitespace-nowrap">
            {[["sin", `Por proyección (${kpi?.n ?? "…"})`], ["arca", `ARCA (${arca ? arca.faltan.length : "…"})`], ["corregir", `Corregir (${nCorregir ?? "…"})`], ...(ml.estado?.configurado ? [["ml", `Mercado Libre (${ml.conectado ? ml.pendientes.length : "—"})`]] : []), ["no", `Ya no van (${noVan.length + (arca?.anuladas.length ?? 0) + (arca?.agregadas.length ?? 0)})`]].map(([k, t]) => (<button key={k} type="button" onClick={() => setTab(k)} className={cn("rounded-md px-3 py-1.5 max-sm:h-10 max-sm:shrink-0", tab === k ? "bg-white dark:bg-zinc-950 shadow-sm" : "text-zinc-500")}>{t}</button>))}
          </div>
          {tab === "sin" && (<label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer max-sm:ml-0 max-sm:min-h-[44px] max-sm:px-4">
              <input type="checkbox" checked={chicos} onChange={(e) => setChicos(e.target.checked)}/> Mostrar los chicos (menos de {fmtPesos(CHICO)})
            </label>)}
        </div>

        {tab === "sin" && kpi && actual && (<div className="grid grid-cols-3 gap-2.5 px-6 pb-3 max-sm:gap-2 max-sm:px-4">
            <Kpi t={`${nombrePeriodo(actual)} · esperado sin cargar`} tc="Sin cargar" v={fmtPesos(kpi.mes.total)} vc={fmtMillones(kpi.mes.total)} sub={`${kpi.mes.n} gastos`}/>
            <Kpi t="Atrasados (ya pasó el día habitual)" tc="Atrasados" v={`${kpi.atrasados.n} · ${fmtMillones(kpi.atrasados.total)}`} vc={fmtMillones(kpi.atrasados.total)} sub={null} subc={`${kpi.atrasados.n} gastos`} cls="text-red-600"/>
            <Kpi t="Por venir este mes" tc="Por venir" v={`${kpi.porVenir.n} · ${fmtMillones(kpi.porVenir.total)}`} vc={fmtMillones(kpi.porVenir.total)} sub={null} subc={`${kpi.porVenir.n} gastos`}/>
          </div>)}

        {(tab === "arca" || tab === "corregir") && <SubirArca data={arca} fallo={falloArca && !arca} reintentar={() => void releerArca()}/>}
        {tab === "sin" && fusionados > 0 && (<p className="px-6 pb-2 max-sm:px-4 text-[11px] text-sky-700 dark:text-sky-400">{fusionados} gasto{fusionados === 1 ? "" : "s"} de la proyección ya figura{fusionados === 1 ? "" : "n"} en ARCA con el comprobante real: están en la pestaña ARCA.</p>)}

        <div className="flex-1 overflow-y-auto border-t border-zinc-100 dark:border-zinc-800">
          {tab !== "ml" && (tab === "sin" || tab === "no" ? isLoading : cargandoArca) && <p className="p-6 text-sm text-muted-foreground">Buscando…</p>}
          {tab === "ml" && <ListaComprasML ml={ml} onCargar={setCargandoML}/>}
          {tab === "arca" && arca && <ListaArca data={arca} onCargar={setCargandoArcaC}/>}
          {tab === "corregir" && arca && <ListaCorregir data={arca} onVer={(rowId, detalle) => setViendo({ rowId, detalle })}/>}
          {tab === "sin" && meses.map((m) => {
            const t = totales(m.items, chicos);
            const abierto = estaAbierto(m.mes);
            const porRubro = new Map();
            for (const x of t.visibles)
                porRubro.set(x.rubro, [...(porRubro.get(x.rubro) ?? []), x]);
            const rubros = [...porRubro.entries()].sort((a, b) => b[1].reduce((s, x) => s + x.ultimo, 0) - a[1].reduce((s, x) => s + x.ultimo, 0));
            return (<div key={m.mes}>
                <button type="button" onClick={() => setAbiertos((s) => { const n = new Set(s); if (n.has(m.mes))
                n.delete(m.mes);
            else
                n.add(m.mes); return n; })} className="flex w-full items-center gap-2 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/50 px-6 py-2.5 text-left text-sm font-semibold max-sm:min-h-[44px] max-sm:px-4">
                  {abierto ? <ChevronDown className="h-4 w-4"/> : <ChevronRight className="h-4 w-4"/>}
                  {nombrePeriodo(m.mes)}
                  <span className="ml-auto font-normal text-muted-foreground">{t.n ? `${t.n} gasto${t.n === 1 ? "" : "s"} · ${fmtPesos(t.total)}` : "nada sin cargar"}</span>
                </button>
                {abierto && rubros.map(([rubro, items]) => (<div key={rubro}>
                    <div className="flex px-6 pl-10 pt-2.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-zinc-400 max-sm:px-4">
                      {rubro}<span className="ml-auto">{items.length} · {fmtPesos(items.reduce((s, x) => s + x.ultimo, 0))}</span>
                    </div>
                    {items.map((x) => (<div key={x.clave} className="grid grid-cols-[12px_1fr_160px_110px_auto] items-center gap-3 border-b border-zinc-50 dark:border-zinc-800 px-6 pl-10 py-1.5 text-sm max-sm:grid-cols-[8px_1fr_auto] max-sm:gap-x-2.5 max-sm:gap-y-1 max-sm:px-4 max-sm:py-3">
                        <span className={cn("h-2 w-2 rounded-full max-sm:row-start-1 max-sm:self-start max-sm:mt-1.5", x.atrasado ? "bg-red-600" : "bg-zinc-300")}/>
                        <span className="min-w-0 max-sm:col-start-2 max-sm:row-start-1"><span className="block truncate font-medium">{x.nombre}</span><span className="block truncate text-[11px] text-zinc-400" title={x.queCompra ?? undefined}>{x.queCompra ? <span className="text-zinc-600 dark:text-zinc-300">{x.queCompra}</span> : x.detalle}{x.pdvOrigenId && x.pdvOrigenId !== pdvId ? ` · se carga en ${nombrePdv(x.pdvOrigenId)} (${fmtPesos(x.ultimoTotal)})` : ""}</span></span>
                        <span className={cn("text-xs max-sm:col-start-2 max-sm:col-span-2 max-sm:row-start-2", x.atrasado ? "text-red-600" : "text-zinc-500")}>
                          {x.atrasado ? "atrasado" : "por venir"} · {x.vencido ? `mes vencido (${ddmm(x.vence)})` : `suele el ${x.dia}`}
                        </span>
                        <span className="text-right font-semibold tabular-nums max-sm:col-start-3 max-sm:row-start-1 max-sm:self-start" title="Lo del último mes en que se cargó">{fmtPesos(x.ultimo)}</span>
                        <span className="flex gap-1.5 max-sm:col-span-3 max-sm:row-start-3 max-sm:mt-1 max-sm:grid max-sm:grid-cols-3 max-sm:gap-2 [&>button]:max-sm:h-11 [&>button]:max-sm:text-[13px]">
                          <button type="button" disabled={!maestros} onClick={() => setCargando({ item: x, mes: m.mes })} className="h-7 rounded-md bg-zinc-900 px-2.5 text-xs font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">Cargar</button>
                          <button type="button" onClick={() => void descartar(x, m.mes)} title="No vino este mes (sigue apareciendo los próximos)" className="h-7 rounded-md border border-zinc-300 dark:border-zinc-600 px-2.5 text-xs font-semibold">Este mes no</button>
                          <button type="button" onClick={() => void descartar(x, null)} title="No es de todos los meses o ya no se contrata" className="h-7 rounded-md border border-zinc-300 dark:border-zinc-600 px-2.5 text-xs font-semibold">Ya no va</button>
                        </span>
                      </div>))}
                  </div>))}
              </div>);
        })}
          {tab === "no" && (<div className="p-6 max-sm:p-4 [&>div]:max-sm:flex-wrap [&>div]:max-sm:gap-y-1.5 [&>div>button]:max-sm:h-11 [&>div>span:first-child]:max-sm:basis-full [&>div>span:first-child]:max-sm:whitespace-normal">
              {!noVan.length && !arca?.anuladas.length && !arca?.agregadas.length && <p className="text-sm text-muted-foreground">No marcaste ningún gasto como “Ya no va”.</p>}
              {arca?.agregadas.map((h) => (<div key={h.rowId} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{h.proveedor ?? "—"} · {h.comprobante ?? ""} · {h.concepto} {fmtPesos(h.importe)}<span className="text-xs text-muted-foreground"> · ARCA · percepción agregada</span></span>
                  <button type="button" onClick={() => void quitar(h.rowId)} className="h-7 rounded-md border border-zinc-300 dark:border-zinc-600 px-2.5 text-xs font-semibold">Quitar</button>
                </div>))}
              {arca?.anuladas.map((h) => (<div key={h.rowId} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{h.proveedor ?? "—"} · {h.comprobante ?? ""} · {h.importe != null ? fmtPesos(h.importe) : ""}<span className="text-xs text-muted-foreground"> · ARCA · anulada por duplicada</span></span>
                  <span className="text-xs text-muted-foreground">desde {ddmm(h.actualizadaEn.slice(0, 10))}</span>
                  <button type="button" onClick={() => void restaurar(h.rowId)} className="h-7 rounded-md border border-zinc-300 dark:border-zinc-600 px-2.5 text-xs font-semibold">Restaurar</button>
                </div>))}
              {noVan.map((d) => (<div key={d.id} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{d.nombre ?? d.clave}{d.origen ? <span className="text-xs text-muted-foreground"> · {d.origen}</span> : null}</span>
                  <span className="text-xs text-muted-foreground">desde {ddmm(d.creadoEn.slice(0, 10))}</span>
                  <button type="button" onClick={() => void volver(d.id)} className="h-7 rounded-md border border-zinc-300 dark:border-zinc-600 px-2.5 text-xs font-semibold">Volver a mostrar</button>
                </div>))}
            </div>)}
        </div>
      </div>
    </div></ScopeGestion>, document.body);
}
// tc/vc/subc: textos cortos para el celular (sin ellos, el mismo de escritorio).
function Kpi({ t, v, sub, cls, tc, vc, subc }) {
    const Doble = ({ a, b, c }) => (b == null || b === a ? <span className={c}>{a}</span> : <><span className={cn(c, "max-sm:hidden")}>{a}</span><span className={cn(c, "sm:hidden")}>{b}</span></>);
    const sc = subc ?? sub;
    return (<div className="rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2 max-sm:min-w-0 max-sm:px-2.5">
      <div className="text-[11px] text-muted-foreground max-sm:truncate"><Doble a={t} b={tc}/></div>
      <div className={cn("text-base font-semibold tabular-nums max-sm:whitespace-nowrap", cls)}><Doble a={v} b={vc}/></div>
      {(sub || sc) && <div className="text-[11px] text-muted-foreground"><Doble a={sub ?? ""} b={sc}/></div>}
    </div>);
}
