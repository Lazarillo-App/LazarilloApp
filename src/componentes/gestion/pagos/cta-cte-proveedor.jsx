/* eslint-disable */
// Traído de lazarillo_gestion/components/cta-cte/cta-cte-proveedor.tsx (mismas pantallas; datos de Lazarillo vía @/gestion/compat).
import { gestionFetch, GestionAPI } from "@/servicios/apiGestion";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/gestion/compat";
import { Spinner } from "@/gestion/compat";
import { useFetchQuery } from "@/gestion/compat";
import { cn } from "@/gestion/compat";
import { fmtComprobante, fmtPesos } from "@/gestion/impagasClasificar";
import { ETIQUETA_ESTADO, totalesCtaCte } from "@/gestion/estadoPago";
import { OpMaxirestModal } from "./op-maxirest-modal";
import { NuevaFacturaProveedor, VerFactura } from "@/componentes/gestion/CargarFactura";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { numeroPago } from "@/gestion/pagosImputar";
import { FormPagoProveedor } from "./pago-proveedor";
import { abrirComprobante, facturasQueSuman } from "@/gestion/comprobantePago";
import { BASE, getSession } from "@/servicios/apiBase";
import { achicarFoto } from "@/utils/achicarFoto";
import { useSucursalModales } from "@/gestion/sucursalModales";
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MESES_LARGO = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const PROXIMAMENTE = "Próximamente — disponible en la etapa 4 (carga de pagos y comprobantes)";
const dmy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "—");
const nombreMes = (ym) => (ym.length >= 7 ? `${MESES_LARGO[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}` : "Sin fecha");
const claveF = (f) => `${f.pdvId}|${f.comprobante}`;
const urlDe = (o) => `/api/cta-cte?codPro=${encodeURIComponent(o.codPro)}${o.nombre && o.pdvId ? `&pdvId=${o.pdvId}&nombre=${encodeURIComponent(o.nombre)}` : ""}`;
// Colores sólidos del mockup.
const BADGE = {
    paga: "bg-[#159457] text-white",
    parcial: "bg-[#e08900] text-white",
    impaga: "bg-[#c62828] text-white",
    auto: "bg-zinc-400 text-white",
    nc: "bg-sky-600 text-white",
    "sin-datos": "bg-zinc-200 text-zinc-600",
};
const PAGABLE = (e) => e === "impaga" || e === "parcial" || e === "auto";
const saldoDe = (f) => Math.max(0, Math.round((f.total - f.pagado) * 100) / 100);
const RANK = { impaga: 0, parcial: 1, auto: 2, "sin-datos": 3, nc: 4, paga: 5, "": 6 };
// Agrupa una lista (ya ordenada) por mes de su fecha, respetando el orden.
function porMes(l) {
    const m = new Map();
    for (const x of l) {
        const k = x.fecha.slice(0, 7);
        if (!m.has(k))
            m.set(k, []);
        m.get(k).push(x);
    }
    return [...m.entries()];
}
function Gris({ children, className }) {
    return <span title={PROXIMAMENTE} className={cn("inline-flex opacity-50 cursor-not-allowed", className)}>{children}</span>;
}
// Buscador de proveedor (cambiar de proveedor sin cerrar).
function BuscadorProveedor({ valor, onElegir, autoFocus }) {
    const [texto, setTexto] = useState(null); // null = muestra el proveedor actual
    const [q, setQ] = useState("");
    useEffect(() => { const t = setTimeout(() => setQ((texto ?? "").trim()), 250); return () => clearTimeout(t); }, [texto]);
    const { data } = useFetchQuery(["cta-cte-prov", q], `/api/cta-cte/proveedores?q=${encodeURIComponent(q)}`, { enabled: texto !== null && texto !== valor && q.length >= 2 });
    const buscando = texto !== null && texto !== valor && q.length >= 2;
    const opciones = buscando ? data?.proveedores ?? [] : [];
    const elegir = (c) => { setTexto(null); onElegir(c); };
    return (<div className="relative w-60 max-sm:w-auto max-sm:flex-1">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"/>
      <input autoFocus={autoFocus} value={texto ?? valor} placeholder="Buscar proveedor..." onFocus={(e) => { setTexto(valor); e.currentTarget.select(); }} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && opciones[0])
        elegir(opciones[0].codPro); if (e.key === "Escape") {
        e.stopPropagation();
        setTexto(null);
    } }} onBlur={() => setTimeout(() => setTexto(null), 180)} className="h-9 w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 pl-8 pr-2 text-sm outline-none focus:border-sky-500"/>
      {opciones.length > 0 && (<div className="absolute left-0 right-0 top-[105%] z-[1350] max-h-60 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg">
          {opciones.map((o) => (<button key={o.codPro} type="button" onMouseDown={() => elegir(o.codPro)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-sky-50 dark:hover:bg-sky-950/40 border-b border-zinc-100 dark:border-zinc-800">
              <span className="truncate">{o.nombre}</span><span className="text-[11px] text-muted-foreground">{o.facturas} fc.</span>
            </button>))}
        </div>)}
    </div>);
}
// Encabezado de un grupo (mes) en la lista.
// Archivo de la factura (usuaria 04/12/2026: «poder cargar la imagen o PDF de una factura, aunque ya esté paga»).
const aBase64 = (file) => new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => mal(new Error("No se pudo leer el archivo."));
    r.readAsDataURL(file);
});
async function abrirAdjuntoFactura(id) {
    const w = window.open("", "_blank");
    const { token, activeBusinessId } = getSession();
    try {
        const r = await fetch(`${BASE}/businesses/${activeBusinessId}/gestion/facturas-adjuntos/${id}`, { headers: { Authorization: `Bearer ${token}`, "X-Business-Id": activeBusinessId } });
        if (!r.ok) throw new Error("No se pudo abrir el archivo.");
        const url = URL.createObjectURL(await r.blob());
        if (w) w.location.href = url; else window.open(url, "_blank");
    } catch (e) { if (w) w.close(); throw e; }
}
function ArchivosFactura({ lista = [], onSubir, onQuitar, subiendo }) {
    const input = useRef(null);
    const [quitando, setQuitando] = useState(null);
    return (<div className="mb-2 rounded-xl border border-zinc-200 px-3 py-2 text-[12.5px] dark:border-zinc-700">
        <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wide text-zinc-500">Archivo de la factura</span>
            <button type="button" disabled={subiendo} onClick={() => input.current?.click()} className="ml-auto rounded-lg border border-zinc-300 px-2.5 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:hover:bg-zinc-800">
                {subiendo ? "Subiendo…" : "📎 Adjuntar foto o PDF"}
            </button>
            <input ref={input} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onSubir(f); }}/>
        </div>
        {lista.length === 0 && <div className="mt-1 text-zinc-500">Sin archivo todavía.</div>}
        {lista.map((a) => (<div key={a.id} className="mt-1 flex items-center gap-2">
            <button type="button" onClick={() => void abrirAdjuntoFactura(a.id).catch((e) => toast.error(e.message))} className="min-w-0 truncate text-left text-[#0d6fa8] hover:underline" title="Abrir">
                {a.mime === "application/pdf" ? "📄" : "🖼"} {a.nombre}
            </button>
            <span className="shrink-0 text-[11px] text-zinc-400">{Math.max(1, Math.round(a.bytes / 1024))} KB</span>
            {quitando === a.id
                ? <span className="ml-auto shrink-0 text-red-600">¿Quitar? <button type="button" onClick={() => { setQuitando(null); void onQuitar(a); }} className="font-semibold underline">Sí</button> · <button type="button" onClick={() => setQuitando(null)} className="underline">No</button></span>
                : <button type="button" onClick={() => setQuitando(a.id)} className="ml-auto shrink-0 text-zinc-400 hover:text-red-600" title="Quitar este archivo">✕</button>}
        </div>))}
    </div>);
}
// Renglones de la factura y qué pago cubre cada uno (usuaria 04/12/2026, convenio de pago con ARCA: «en MaxiRest el
// pago se carga como un importe; hay que tildar los ítems de la factura y poner cuál se paga y cuál aún no»).
// Se elige un pago y se tildan los renglones que cubre; la vista Financiera pone ese pago solo en esos conceptos.
function RenglonesFactura({ f, codPro, onCambio }) {
    const [d, setD] = useState(null);
    const [error, setError] = useState("");
    const [pago, setPago] = useState(null); // ref del pago que se está tildando
    const [tild, setTild] = useState(new Set());
    const [guardando, setGuardando] = useState(false);
    const qs = `lugar=${encodeURIComponent(f.pdvId)}&comprobante=${encodeURIComponent(f.comprobante)}&codPro=${encodeURIComponent(codPro)}`;
    const cargar = async () => {
        try {
            const r = await gestionFetch(`/api/pago-renglones?${qs}`);
            const j = await r.json().catch(() => null);
            if (!r.ok) throw new Error(j?.error || "No se pudieron leer los renglones.");
            setD(j); setError("");
        } catch (e) { setError(e.message); }
    };
    useEffect(() => { setD(null); setPago(null); void cargar(); }, [qs]); // eslint-disable-line react-hooks/exhaustive-deps
    if (error) return <div className="mb-2 text-[12px] text-red-600">{error}</div>;
    if (!d || d.renglones.length < 2) return null; // con un solo renglón no hay nada que elegir
    const porRef = new Map(d.pagos.map((p) => [p.ref, p]));
    const etiquetaPago = (p) => `${dmy(p.fecha)} · ${fmtPesos(p.importe)}${p.orden ? ` · OP ${p.orden}` : ""}`;
    const pagados = d.renglones.filter((r) => r.pagoRef && porRef.has(r.pagoRef));
    const elegir = (ref) => { setPago(ref); setTild(new Set(d.renglones.filter((r) => r.pagoRef === ref).map((r) => r.rowId))); };
    const sumaTild = d.renglones.filter((r) => tild.has(r.rowId)).reduce((a, r) => a + r.importe, 0);
    const pagoSel = pago ? porRef.get(pago) : null;
    const guardar = async () => {
        setGuardando(true);
        try {
            const r = await gestionFetch("/api/pago-renglones", { method: "PUT", body: JSON.stringify({ lugar: f.pdvId, comprobante: f.comprobante, codPro, pagoRef: pago, rowIds: [...tild] }) });
            const j = await r.json().catch(() => null);
            if (!r.ok) throw new Error(j?.error || "No se pudo guardar.");
            setD(j); setPago(null);
            toast.success(tild.size ? `Pago del ${dmy(pagoSel.fecha)}: ${tild.size} renglón${tild.size === 1 ? "" : "es"}` : "Ese pago quedó sin renglones tildados");
            onCambio?.();
        } catch (e) { toast.error(e.message); }
        finally { setGuardando(false); }
    };
    return (<div className="mb-2 rounded-xl border border-zinc-200 px-3 py-2 text-[12.5px] dark:border-zinc-700">
        <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wide text-zinc-500">Renglones de la factura</span>
            <span className="text-[11.5px] text-zinc-500">{pagados.length} de {d.renglones.length} con su pago</span>
        </div>
        {!pago && (d.pagos.length ? (<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-zinc-500">Elegí un pago para tildar qué cubre:</span>
                {d.pagos.map((p) => (<button key={p.ref} type="button" onClick={() => elegir(p.ref)} className="rounded-lg border border-zinc-300 px-2 py-0.5 text-[11.5px] font-semibold hover:bg-zinc-50 dark:border-zinc-600 dark:hover:bg-zinc-800" title={p.origen}>
                    {etiquetaPago(p)}
                </button>))}
            </div>) : <div className="mt-1 text-[11.5px] text-zinc-500">Todavía no hay pagos de esta factura: cargá uno y después tildá qué cubre.</div>)}
        {pago && (<div className="mt-1.5 rounded-lg bg-[#eef6fb] px-2.5 py-1.5 text-[12px] dark:bg-sky-950/40">
            Pago del <b>{etiquetaPago(pagoSel)}</b>: tildá los renglones que cubre. Tildado <b>{fmtPesos(sumaTild)}</b>
            {Math.abs(sumaTild - pagoSel.importe) > 1 && tild.size > 0 && <span className="text-zinc-500"> (el pago se reparte entre lo tildado en proporción)</span>}
        </div>)}
        <div className="mt-1.5">
            {d.renglones.map((r) => {
                const de = r.pagoRef ? porRef.get(r.pagoRef) : null;
                const on = tild.has(r.rowId);
                return (<label key={r.rowId} className={cn("flex items-center gap-2 border-b border-zinc-100 py-1 last:border-0 dark:border-zinc-800", pago ? "cursor-pointer" : "")}>
                    {pago && <input type="checkbox" checked={on} onChange={() => { const n = new Set(tild); if (n.has(r.rowId)) n.delete(r.rowId); else n.add(r.rowId); setTild(n); }} className="h-4 w-4 shrink-0 accent-zinc-900"/>}
                    <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-zinc-800 dark:text-zinc-100">{r.concepto || "—"}</span>
                        {r.observac && <span className="block truncate text-[11px] text-zinc-500">{r.observac}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums font-semibold">{fmtPesos(r.importe)}</span>
                    <span className="w-[118px] shrink-0 text-right">
                        {de ? <span className="rounded bg-[#f2faf5] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#159457]" title={etiquetaPago(de)}>pagado {dmy(de.fecha)}</span>
                            : <span className="rounded bg-[#fff6e8] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#c77d08]">pendiente</span>}
                    </span>
                </label>);
            })}
        </div>
        {pago && (<div className="mt-1.5 flex justify-end gap-2">
            <button type="button" onClick={() => setPago(null)} className="rounded-lg border border-zinc-300 px-2.5 py-1 font-semibold hover:bg-zinc-50 dark:border-zinc-600">Cancelar</button>
            <button type="button" disabled={guardando} onClick={() => void guardar()} className="rounded-lg bg-zinc-900 px-2.5 py-1 font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">{guardando ? "Guardando…" : "Guardar"}</button>
        </div>)}
    </div>);
}
// Fecha de un pago de MaxiRest (usuaria 04/12/2026: «si cargo pagos de hace años, el usuario tiene que poder
// reorganizar en qué mes van»). La de MaxiRest es la de la orden de pago, que puede ser el día en que se cargó; acá
// se corrige (queda «a mano»: MaxiRest no la pisa al volver a subir) y la vista Financiera la toma. «↺» vuelve a la de la OP.
function FechaPagoMx({ p, onCambiar, guardando }) {
    const [ed, setEd] = useState(false);
    const [val, setVal] = useState(p.fecha);
    useEffect(() => { setVal(p.fecha); }, [p.fecha]);
    if (!p.rowId) return <span className="text-[11px] text-zinc-400" title="Viene del informe 80 de MaxiRest">MaxiRest</span>;
    if (!ed) {
        return (<span className="flex items-center gap-2 text-[11.5px] text-zinc-500">
            {p.manual && <span title={`Fecha corregida a mano. La de la orden de pago es ${dmy(p.original)}`} className="rounded border border-amber-300 bg-amber-50 px-1 text-[10px] font-semibold text-amber-700">corregida · OP {dmy(p.original)}</span>}
            {p.manual && <button type="button" disabled={guardando} onClick={() => void onCambiar(p, null)} title={`Volver a la fecha de la orden de pago (${dmy(p.original)})`} className="hover:text-zinc-800">↺</button>}
            <button type="button" disabled={guardando} onClick={() => setEd(true)} title="Cambiar la fecha de este pago (define el mes en la vista Financiera)" className="hover:text-zinc-800">✎ fecha</button>
        </span>);
    }
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(val || "");
    return (<span className="flex flex-wrap items-center justify-end gap-1.5 text-[11.5px]">
        <input type="date" value={val || ""} onChange={(e) => setVal(e.target.value)} className="h-7 rounded-md border border-zinc-300 px-1.5 text-[12px] dark:border-zinc-600 dark:bg-zinc-900"/>
        {p.f?.fecha && p.f.fecha !== val && <button type="button" onClick={() => setVal(p.f.fecha)} title="Poner la fecha de la factura" className="rounded-md border border-zinc-300 px-1.5 py-0.5 hover:bg-zinc-50 dark:border-zinc-600">= factura {dmy(p.f.fecha)}</button>}
        <button type="button" disabled={!ok || guardando} onClick={async () => { const err = await onCambiar(p, val === p.original ? null : val); if (!err) setEd(false); }} className="rounded-md bg-zinc-900 px-2 py-0.5 font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">Guardar</button>
        <button type="button" onClick={() => { setVal(p.fecha); setEd(false); }} className="text-zinc-500 hover:text-zinc-800">✕</button>
    </span>);
}
function FilaMes({ ym, n, total, unidad }) {
    return (<div className="sticky top-0 z-[1] flex items-center gap-2.5 px-3 py-1.5 mt-1 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[12px] font-semibold">
      <span>{nombreMes(ym)}</span>
      <span className="font-normal text-zinc-500">· {n} {unidad}{n === 1 ? "" : "s"}</span>
      <span className="ml-auto tabular-nums">{fmtPesos(total)}</span>
      <span className="w-[78px]"/>
    </div>);
}
// soloPago (Diego 24/11/2026: «antes al poner pagar estas 2 me abría directo el pago»): al venir con
// facturas para pagar se ve solo lo que se paga y el formulario; «Ver la cuenta corriente» abre el resto.
export function CtaCteContenido({ origen: origenInicial, resaltado, pagar, onCerrar, titulo, soloPago = false, onVerCuenta }) {
    const [origen, setOrigen] = useState(origenInicial);
    const esMovs = !!(origen.nombre && origen.pdvId);
    // Sin proveedor (botón PROVEEDORES del header, Diego 10/11/2026): no se pide nada hasta elegir uno.
    const sinProveedor = !origen?.codPro;
    const { data, isLoading, isError } = useFetchQuery(["cta-cte", origen.codPro, origen.pdvId ?? null, origen.nombre ?? null], urlDe(origen), { enabled: !sinProveedor });
    const [sel, setSel] = useState(resaltado ? claveF(resaltado) : null);
    // Archivos de las facturas de este proveedor: { 'pdvId|comprobante': [...] }
    const [adjuntos, setAdjuntos] = useState({});
    const [subiendoAdj, setSubiendoAdj] = useState(false);
    const codProAdj = data?.codPro ?? origen.codPro ?? null;
    const cargarAdjuntos = async (cp) => {
        if (!cp) { setAdjuntos({}); return; }
        try {
            const r = await gestionFetch(`/api/facturas-adjuntos?codPro=${encodeURIComponent(cp)}`);
            const j = await r.json().catch(() => null);
            if (r.ok) setAdjuntos(j?.porFactura ?? {});
        } catch { /* sin archivos */ }
    };
    useEffect(() => { void cargarAdjuntos(codProAdj); }, [codProAdj]);
    async function subirAdjunto(f, file) {
        if (file.size > 5 * 1024 * 1024 && !file.type.startsWith("image/")) { toast.error("El archivo pasa los 5 MB."); return; }
        setSubiendoAdj(true);
        try {
            const liviano = file.type.startsWith("image/") ? await achicarFoto(file, { lado: 2200, calidad: 0.85 }) : file;
            if (liviano.size > 5 * 1024 * 1024) throw new Error("El archivo pasa los 5 MB.");
            const archivo = await aBase64(liviano);
            const r = await gestionFetch("/api/facturas-adjuntos", { method: "POST", body: JSON.stringify({ pdvId: f.pdvId, comprobante: f.comprobante, codPro: codProAdj, archivo, mime: liviano.type || file.type, nombre: file.name }) });
            const j = await r.json().catch(() => null);
            if (!r.ok) throw new Error(j?.error || "No se pudo subir el archivo.");
            toast.success("Archivo de la factura guardado");
            await cargarAdjuntos(codProAdj);
        } catch (e) { toast.error(e?.message || "No se pudo subir el archivo."); }
        finally { setSubiendoAdj(false); }
    }
    async function quitarAdjunto(a) {
        const r = await gestionFetch(`/api/facturas-adjuntos/${a.id}`, { method: "DELETE" });
        if (!r.ok) { toast.error("No se pudo quitar el archivo."); return; }
        toast.success("Archivo quitado");
        await cargarAdjuntos(codProAdj);
    }
    const [verFact, setVerFact] = useState(null);
    const [nuevaFact, setNuevaFact] = useState(false); // «+ Cargar factura» con el proveedor puesto (Diego 12/11/2026)
    const [per, setPer] = useState("hist");
    const hoy = new Date();
    const [mes, setMes] = useState(hoy.getMonth());
    const [anio, setAnio] = useState(hoy.getFullYear());
    // Siempre de la más nueva a la más vieja.
    const [orden, setOrden] = useState({ campo: "fecha", dir: -1 });
    const [busca, setBusca] = useState("");
    // Agrupar por período: tildado de entrada para empleados / gastos varios.
    const [agrupar, setAgrupar] = useState(esMovs);
    const [opMx, setOpMx] = useState(null);
    const filaSel = useRef(null);
    // ---- pagos (etapa 4) ----
    const queryClient = useQueryClient();
    const [tildadas, setTildadas] = useState(() => new Set((pagar ?? []).map(claveF)));
    const [form, setForm] = useState(pagar?.length ? { tipo: "facturas" } : null);
    // Celular/tablet: todo scrollea junto y el formulario de pago queda abajo de las listas;
    // al abrirlo se lleva a la vista (Diego 24/11/2026).
    const refForm = useRef(null);
    useEffect(() => {
        if (form && refForm.current && window.matchMedia("(max-width: 1023.95px)").matches)
            refForm.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }, [form?.tipo, form?.pagoId]);
    const [leido, setLeido] = useState(null); // comprobante adjunto en la barra de pago (Diego 23/11/2026)
    const [guardando, setGuardando] = useState(false);
    // Planes en cuotas del proveedor (usuaria 27/11/2026)
    const [planes, setPlanes] = useState([]);
    const [planesVer, setPlanesVer] = useState(0);
    const [anulando, setAnulando] = useState(null);
    const { data: locales } = useFetchQuery(["locales"], "/api/locales");
    // Sucursal (Diego 10/11/2026): la que se mira en la app por defecto, «Todas» como opción, y
    // compartida con el modal de compras del insumo. 'main' = la principal (pdvId negativo).
    const [sucursal, setSucursal] = useSucursalModales();
    const bizLocal = locales?.[0]?.id ?? null;
    const opcionesSuc = useMemo(() => (locales?.[0]?.puntosDeVenta ?? []).map((p) => ({ valor: Number(p.id) < 0 ? "main" : String(p.id), nombre: p.nombre })), [locales]);
    const sucValida = sucursal === "all" || opcionesSuc.some((o) => o.valor === sucursal) ? sucursal : "all";
    const enSucursal = (f) => sucValida === "all" || (sucValida === "main" ? Number(f.pdvId) === -Number(bizLocal) : String(f.pdvId) === sucValida);
    const pdvs = useMemo(() => (locales ?? []).flatMap((l) => l.puntosDeVenta.map((p) => ({ id: p.id, label: `${l.nombre} · ${p.nombre}` }))), [locales]);
    const enPeriodo = (iso) => per === "hist" || (per === "anio" ? iso.startsWith(String(anio)) : iso.startsWith(`${anio}-${String(mes + 1).padStart(2, "0")}`));
    const mover = (d) => {
        if (per === "anio") {
            setAnio((a) => a + d);
            return;
        }
        let n = mes + d, a = anio;
        if (n < 0) {
            n = 11;
            a--;
        }
        else if (n > 11) {
            n = 0;
            a++;
        }
        setMes(n);
        setAnio(a);
    };
    const clickOrden = (campo) => setOrden((o) => (o.campo === campo ? { campo, dir: (-o.dir) } : { campo, dir: campo === "fecha" ? -1 : 1 }));
    const flecha = (c) => (orden.campo === c ? (orden.dir === 1 ? " ▲" : " ▼") : "");
    useEffect(() => {
        if (!data?.codPro) { setPlanes([]); return; }
        let vivo = true;
        gestionFetch(`/api/pagos-cuotas?codPro=${encodeURIComponent(data.codPro)}`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo) setPlanes(j?.planes || []); }).catch(() => {});
        return () => { vivo = false; };
    }, [data?.codPro, planesVer]);
    useEffect(() => {
        // una cuota pagada desde el aviso flotante: refrescar facturas y planes
        const f = () => { setPlanesVer((v) => v + 1); for (const k of ["cta-cte", "impagas", "detalle", "pivot", "actividad"]) void queryClient.invalidateQueries({ queryKey: [k] }); };
        window.addEventListener("gestion:pagos-cambio", f);
        return () => window.removeEventListener("gestion:pagos-cambio", f);
    }, [queryClient]);
    async function pagarCuota(plan, c) {
        const err = await llamar(`/api/pagos-cuotas/${plan.id}/cuotas/${c.n}/pagar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }, `Cuota ${c.n} de ${plan.cantidad} pagada`);
        if (err) toast.error(err);
        setPlanesVer((v) => v + 1);
        try { window.dispatchEvent(new CustomEvent("gestion:cuotas-cambio")); } catch { /* noop */ }
    }
    async function editarPlanCuotas(plan, body, ok) {
        const err = await llamar(`/api/pagos-cuotas/${plan.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, ok);
        if (err) toast.error(err);
        setPlanesVer((v) => v + 1);
        try { window.dispatchEvent(new CustomEvent("gestion:cuotas-cambio")); } catch { /* noop */ }
    }
    const etiquetaPeriodo = per === "hist" ? "histórico" : per === "anio" ? String(anio) : `${MESES[mes]} ${anio}`;
    const t = busca.trim().toLowerCase();
    const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0) * orden.dir;
    // ---- modo facturas ----
    const facturas = useMemo(() => (data?.modo === "facturas" ? data.facturas.filter(enSucursal) : []), [data, sucValida, bizLocal]); // eslint-disable-line react-hooks/exhaustive-deps
    const fact = facturas.find((f) => claveF(f) === sel) ?? null;
    const aCuenta = data?.modo === "facturas" ? data.aCuenta : [];
    const disponibleACuenta = aCuenta.reduce((s, p) => s + p.disponible, 0);
    // Lo tildado se paga aunque el filtro de sucursal lo esconda (una factura aperturada se tilda
    // desde la sucursal que recibe la parte, pero es de la que compró).
    const elegidas = (data?.modo === "facturas" ? data.facturas : []).filter((f) => tildadas.has(claveF(f)) && PAGABLE(f.estado));
    const saldoElegidas = elegidas.reduce((s, f) => s + saldoDe(f), 0);
    // Todos los pagos de Lazarillo del proveedor (para "ver orden", editar y anular).
    const pagosLzPorId = new Map();
    for (const f of facturas)
        for (const p of f.pagosLz) {
            const x = pagosLzPorId.get(p.pagoId) ?? { ...p, facturas: [] };
            x.facturas.push(f);
            pagosLzPorId.set(p.pagoId, x);
        }
    async function llamar(url, init, ok) {
        setGuardando(true);
        try {
            const res = await gestionFetch(url, init);
            const b = await res.json().catch(() => null);
            if (!res.ok)
                return b?.error ?? "No se pudo guardar.";
            if (ok)
                toast.success(ok);
            for (const k of ["cta-cte", "impagas", "detalle", "pivot", "actividad"])
                void queryClient.invalidateQueries({ queryKey: [k] });
            return null;
        }
        catch {
            return "No se pudo guardar. Intentá de nuevo.";
        }
        finally {
            setGuardando(false);
        }
    }
    // Fecha de pagos de MaxiRest: uno (✎) o todos los que se ven con la fecha de su factura.
    async function cambiarFechaPago(p, fecha) {
        setGuardando(true);
        try {
            await GestionAPI.editarPago(p.rowId, { negocio: p.negocio, fechaPagoManual: fecha });
            toast.success(fecha ? `Pago del ${dmy(fecha)}` : `Vuelve a la fecha de la orden de pago (${dmy(p.original)})`);
            for (const k of ["cta-cte", "impagas", "detalle", "pivot", "actividad"]) void queryClient.invalidateQueries({ queryKey: [k] });
            return null;
        } catch (e) {
            const msg = e?.message || "No se pudo cambiar la fecha.";
            toast.error(msg);
            return msg;
        } finally { setGuardando(false); }
    }
    const [confFechas, setConfFechas] = useState(false); // confirmación de «Pagos con la fecha de su factura»
    async function pagosConFechaDeFactura(lista) {
        setConfFechas(false);
        const cambiar = lista.filter((x) => x.rowId && x.f?.fecha && x.fecha !== x.f.fecha);
        if (!cambiar.length) return;
        setGuardando(true);
        let fallas = 0;
        for (const x of cambiar) {
            try { await GestionAPI.editarPago(x.rowId, { negocio: x.negocio, fechaPagoManual: x.f.fecha === x.original ? null : x.f.fecha }); }
            catch { fallas++; }
        }
        setGuardando(false);
        for (const k of ["cta-cte", "impagas", "detalle", "pivot", "actividad"]) void queryClient.invalidateQueries({ queryKey: [k] });
        if (fallas) toast.error(`${cambiar.length - fallas} cambiados · ${fallas} no se pudieron cambiar`);
        else toast.success(`${cambiar.length} pago${cambiar.length === 1 ? "" : "s"} con la fecha de su factura`);
    }
    async function confirmarPago(b) {
        if (!form || data?.modo !== "facturas")
            return null;
        if (form.tipo === "editar") {
            const err = await llamar(`/api/pagos-proveedor/${form.pagoId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }, `${numeroPago(form.pagoId)} corregido`);
            if (!err)
                setForm(null);
            return err;
        }
        // Varios comprobantes = varios pagos, uno detrás del otro sobre las mismas facturas (cada uno toma
        // lo que le queda de saldo; lo que sobra queda a cuenta).
        const { extras = [], cuotasPlan = null, ...principal } = b;
        const facts = form.tipo === "facturas" ? { facturas: elegidas.map((f) => ({ pdvId: f.pdvId, comprobante: f.comprobante })) } : {};
        // En cuotas (usuaria 27/11/2026): la 1ª cuota es un pago normal; con su id se guarda el plan con las demás.
        if (cuotasPlan && facts.facturas?.length) {
            setGuardando(true);
            try {
                const r1 = await gestionFetch("/api/pagos-proveedor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codPro: data.codPro, ...principal, ...facts }) });
                const j1 = await r1.json().catch(() => null);
                if (!r1.ok) return j1?.error ?? "No se pudo guardar.";
                const cuotas = [{ importe: principal.importe, vence: principal.fecha, pagoId: j1?.id ?? null }, ...cuotasPlan.cuotas];
                const r2 = await gestionFetch("/api/pagos-cuotas", { method: "POST", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ codPro: data.codPro, proveedor: data.proveedor, facturas: facts.facturas, medio: principal.medio, pdvPagaId: principal.pdvPagaId, recordar: cuotasPlan.recordar, cuotas }) });
                const j2 = await r2.json().catch(() => null);
                if (!r2.ok) toast.error(`La 1ª cuota quedó pagada, pero no se pudo guardar el plan: ${j2?.error ?? "probá de nuevo"}.`);
                else toast.success(`1ª cuota pagada · plan de ${cuotas.length} cuotas guardado${cuotasPlan.recordar ? " (te aviso cuando venza cada una)" : ""}`);
                for (const k of ["cta-cte", "impagas", "detalle", "pivot", "actividad"]) void queryClient.invalidateQueries({ queryKey: [k] });
                try { window.dispatchEvent(new CustomEvent("gestion:cuotas-cambio")); } catch { /* noop */ }
                setPlanesVer((v) => v + 1);
                setForm(null); setTildadas(new Set()); setLeido(null);
                if (soloPago && onCerrar) onCerrar();
                return null;
            } catch {
                return "No se pudo guardar. Intentá de nuevo.";
            } finally {
                setGuardando(false);
            }
        }
        let err = null, hechos = 0, resto = form.tipo === "facturas" ? saldoElegidas : 0;
        for (const p of [principal, ...extras]) {
            const ult = hechos === extras.length;
            // Si los pagos anteriores ya saldaron lo tildado, este queda a cuenta.
            const conFacturas = resto > 0.004 ? facts : {};
            resto -= Number(p.importe) || 0;
            err = await llamar("/api/pagos-proveedor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codPro: data.codPro, ...p, ...conFacturas }) },
                ult ? (b.usarPago ? `${numeroPago(b.usarPago)} aplicado` : extras.length ? `${extras.length + 1} pagos registrados` : form.tipo === "cuenta" ? "Pago a cuenta registrado" : "Pago registrado") : null);
            if (err) break;
            hechos++;
        }
        // Si alguno ya se guardó, se cierra igual (reintentar duplicaría los guardados) y se avisa cuál faltó.
        if (err && hechos > 0) {
            toast.error(`Se registraron ${hechos} de ${extras.length + 1} pagos. El ${hechos + 1}º no: ${err}`);
            err = null;
        }
        if (!err) {
            setForm(null);
            setTildadas(new Set());
            setLeido(null);
            // Pago directo: hecho el pago, no queda nada que mirar acá.
            if (soloPago && onCerrar)
                onCerrar();
        }
        return err;
    }
    async function quitar(pagoId, f) {
        const err = await llamar(`/api/pagos-proveedor/${pagoId}/aplicaciones?pdvId=${f.pdvId}&comprobante=${encodeURIComponent(f.comprobante)}`, { method: "DELETE" }, `Quitado de ${fmtComprobante(f.comprobante)}: el importe queda a cuenta`);
        if (err)
            toast.error(err);
    }
    async function anular(pagoId) {
        const err = await llamar(`/api/pagos-proveedor/${pagoId}`, { method: "DELETE" }, `${numeroPago(pagoId)} anulado`);
        if (err)
            toast.error(err);
        setAnulando(null);
    }
    async function aplicarACuenta(p) {
        if (data?.modo !== "facturas" || !elegidas.length)
            return;
        const err = await llamar("/api/pagos-proveedor", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ codPro: data.codPro, usarPago: p.id, facturas: elegidas.map((f) => ({ pdvId: f.pdvId, comprobante: f.comprobante })) }) }, `${numeroPago(p.id)} aplicado`);
        if (err)
            toast.error(err);
        else
            setTildadas(new Set());
    }
    const valF = (f) => orden.campo === "importe" ? f.total : orden.campo === "estado" ? RANK[f.estado ?? ""] : orden.campo === "comp" ? f.comprobante : f.fecha;
    const tn = t.replace(/[\s-]/g, "");
    const visiblesF = facturas
        .filter((f) => enPeriodo(f.fecha) && (!tn || f.comprobante.toLowerCase().includes(tn) || fmtComprobante(f.comprobante).toLowerCase().replace(/[\s-]/g, "").includes(tn)))
        .sort((a, b) => cmp(valF(a), valF(b)));
    const totF = totalesCtaCte(visiblesF);
    const pagosLista = fact
        ? fact.pagos.map((p) => ({ ...p, f: fact }))
        : facturas.flatMap((f) => f.pagos.map((p) => ({ ...p, f }))).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const pagosLzLista = fact
        ? fact.pagosLz.map((p) => ({ p, f: fact }))
        : facturas.flatMap((f) => f.pagosLz.map((p) => ({ p, f }))).sort((a, b) => b.p.fecha.localeCompare(a.p.fecha));
    // ---- modo movimientos ----
    const movs = useMemo(() => (data?.modo === "movimientos" ? data.movimientos : []), [data]);
    const valM = (m) => (orden.campo === "importe" ? m.importe : orden.campo === "comp" ? m.concepto : m.fecha);
    const visiblesM = movs
        .filter((m) => enPeriodo(m.fecha) && (!t || m.concepto.toLowerCase().includes(t) || m.observac.toLowerCase().includes(t)))
        .sort((a, b) => cmp(valM(a), valM(b)));
    const totalM = visiblesM.reduce((s, m) => s + m.importe, 0);
    // Conceptos liquidados del período (o del mes elegido).
    const mesSel = sel?.startsWith("mes:") ? sel.slice(4) : null;
    const resumen = (() => {
        const m = new Map();
        for (const x of visiblesM) {
            if (mesSel && !x.fecha.startsWith(mesSel))
                continue;
            const r = m.get(x.concepto) ?? { n: 0, total: 0 };
            r.n++;
            r.total += x.importe;
            m.set(x.concepto, r);
        }
        return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
    })();
    useEffect(() => { filaSel.current?.scrollIntoView({ block: "center" }); }, [data]);
    const cambiarProv = (c) => { setOrigen({ codPro: c }); setSel(null); setBusca(""); setAgrupar(false); setTildadas(new Set()); setForm(null); setLeido(null); };
    // Al leer un comprobante: si el importe no es lo tildado, se tildan solas las impagas que lo suman.
    const alLeerComprobante = (r, total) => {
        const imp = total > 0 ? total : r?.datos?.importe;
        if (!(imp > 0) || !form || form.tipo === "editar") { setLeido(r); return; }
        if (form.tipo === "facturas" && Math.abs(saldoElegidas - imp) <= 1) { setLeido(r); return; }
        const claves = facturasQueSuman(facturas.filter((f) => PAGABLE(f.estado)).map((f) => ({ clave: claveF(f), saldo: saldoDe(f), fecha: f.fecha })), imp);
        if (claves) {
            setTildadas(new Set(claves));
            setForm({ tipo: "facturas" });
            setLeido({ ...r, nota: `Tildé ${claves.length === 1 ? "la factura" : `las ${claves.length} facturas`} que suma${claves.length === 1 ? "" : "n"} ${fmtPesos(imp)}${r?.extras?.length ? " (lo de todos los comprobantes)" : ""}.` });
        }
        else setLeido(r);
    };
    const tituloNodo = <span className="text-[19px] font-normal whitespace-nowrap max-sm:order-2 max-sm:basis-full max-sm:text-[17px]">— cuenta corriente</span>;
    const nombreHeader = data?.proveedor ?? origen.nombre ?? "";
    const toolbar = (rotulo, placeholder) => (<div className="flex flex-wrap items-center gap-2 mb-2.5 shrink-0">
      <span className="text-[11.5px] font-bold uppercase tracking-wide text-zinc-500">{rotulo}</span>
      {per !== "hist" && (<>
          <button type="button" onClick={() => mover(-1)} className="rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-[13px] text-zinc-600 max-sm:min-h-10 max-sm:min-w-10">‹</button>
          <span className="min-w-[70px] text-center text-[12.5px] font-bold">{per === "anio" ? anio : `${MESES[mes]} ${anio}`}</span>
          <button type="button" onClick={() => mover(1)} className="rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 text-[13px] text-zinc-600 max-sm:min-h-10 max-sm:min-w-10">›</button>
        </>)}
      <span className="relative flex-1 min-w-[9rem]">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground"/>
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={placeholder} className="h-8 w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 pl-8 pr-2 text-[13px] outline-none focus:border-sky-500"/>
      </span>
      <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer select-none" title="Agrupar por mes, con el subtotal de cada uno">
        <input type="checkbox" checked={agrupar} onChange={(e) => setAgrupar(e.target.checked)} className="h-3.5 w-3.5 accent-zinc-900"/>
        Agrupar por período
      </label>
      <span className="inline-flex overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-700">
        {[["mes", "Mes"], ["anio", "Año"], ["hist", "Histórico"]].map(([k, tx]) => (<button key={k} type="button" onClick={() => setPer(k)} className={cn("px-2.5 py-1 text-[11.5px] font-bold max-sm:px-3.5 max-sm:py-2.5 max-sm:text-[13px]", per === k ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "text-zinc-500")}>{tx}</button>))}
      </span>
    </div>);
    const filaFactura = (f) => {
        const on = fact != null && claveF(f) === claveF(fact);
        return (<div key={claveF(f)} ref={on ? filaSel : undefined} onClick={() => {
                // Gesto unificado (prototipo): click en la fila = tildar/destildar y ver sus pagos.
                const k = claveF(f);
                if (PAGABLE(f.estado)) {
                    const n = new Set(tildadas);
                    if (n.has(k))
                        n.delete(k);
                    else
                        n.add(k);
                    setTildadas(n);
                    setSel(k);
                    if (form?.tipo === "facturas" && n.size === 0)
                        setForm(null);
                }
                else
                    setSel(on ? null : k);
            }} className={cn("flex items-center gap-2.5 px-3 py-1.5 rounded-md cursor-pointer border-b border-zinc-100 dark:border-zinc-800",
                // Celular (#160): tarjeta de dos renglones — tilde, comprobante completo y estado arriba; fecha, local e importe abajo.
                "max-sm:flex-wrap max-sm:gap-y-1 max-sm:py-2.5", on ? "bg-[#eef6fb] dark:bg-sky-950/40" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40")}>
        {PAGABLE(f.estado)
                ? <input type="checkbox" readOnly checked={tildadas.has(claveF(f))} className="h-[13px] w-[13px] max-sm:h-5 max-sm:w-5 shrink-0 accent-zinc-900 cursor-pointer max-sm:order-1"/>
                : <span className="w-[13px] max-sm:w-5 shrink-0 max-sm:order-1"/>}
        <span className="w-[62px] text-[12.5px] text-zinc-600 dark:text-zinc-300 tabular-nums max-sm:order-5 max-sm:w-auto max-sm:pl-[30px]">{dmy(f.fecha)}</span>
        {/* Una sola fila: comprobante y, a la derecha, el PDV en gris. */}
        <span className="flex-1 min-w-0 flex items-baseline gap-2 text-[13px] whitespace-nowrap max-sm:order-2 max-sm:text-[14px]">
          {/* El comprobante es el vínculo a la factura (Diego 06/11/2026: sin botón "Ver / editar"). */}
          {f.rowId
                ? <span role="button" title="Ver la factura" onClick={(e) => { e.stopPropagation(); setVerFact({ rowId: f.rowId, detalle: fmtComprobante(f.comprobante) }); }} className="tabular-nums shrink-0 max-sm:shrink max-sm:min-w-0 max-sm:whitespace-normal max-sm:break-all text-[#0369a1] underline decoration-dotted underline-offset-2 hover:decoration-solid cursor-pointer">{fmtComprobante(f.comprobante)}</span>
                : <span className="tabular-nums shrink-0 max-sm:shrink max-sm:min-w-0 max-sm:whitespace-normal max-sm:break-all">{fmtComprobante(f.comprobante)}</span>}
          {f.solo80 && <span className="text-[10px] text-muted-foreground shrink-0" title="El pago está en el informe 80 pero la factura no está en el 14">solo 80</span>}
          {adjuntos[claveF(f)]?.length > 0 && <span role="button" title={`Abrir el archivo de la factura${adjuntos[claveF(f)].length > 1 ? ` (${adjuntos[claveF(f)].length})` : ""}`} onClick={(e) => { e.stopPropagation(); void abrirAdjuntoFactura(adjuntos[claveF(f)][0].id).catch((er) => toast.error(er.message)); }} className="shrink-0 cursor-pointer text-[12px]">📎</span>}
          <span className="truncate text-[11.5px] text-zinc-500 max-sm:hidden" title={f.pdv}>{f.pdv}</span>
        </span>
        <span className="hidden max-sm:block max-sm:order-4 basis-full h-0"/>
        <span className="hidden max-sm:block max-sm:order-6 min-w-0 flex-1 truncate text-[11.5px] text-zinc-500" title={f.pdv}>{f.pdv}</span>
        <span className="w-[110px] max-sm:w-auto max-sm:order-7 shrink-0 text-right text-[13px] max-sm:text-[14px] font-semibold tabular-nums">{fmtPesos(f.total)}</span>
        <span className="w-[78px] max-sm:w-auto max-sm:order-3 shrink-0 text-right">
          {f.estado ? (<span title={f.estado === "sin-datos" && data?.modo === "facturas" ? `El informe 80 no cubre antes del ${dmy(data.desdeCobertura)}` : undefined} className={cn("rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase whitespace-nowrap", BADGE[f.estado])}>
              {f.estado === "sin-datos" ? "s/datos" : f.estado === "auto" ? "automát." : f.estado === "nc" ? "N. crédito" : ETIQUETA_ESTADO[f.estado]}
            </span>) : <span className="text-[11px] text-muted-foreground">—</span>}
        </span>
      </div>);
    };
    const filaMov = (m) => (<div key={m.rowId} className="flex items-center gap-2.5 px-3 py-1.5 border-b border-zinc-100 dark:border-zinc-800 text-[13px]">
      <span className="w-[62px] text-[12.5px] text-zinc-600 dark:text-zinc-300 tabular-nums">{dmy(m.fecha)}</span>
      <span className="flex-1 min-w-0 flex items-baseline gap-2 whitespace-nowrap">
        <span className="truncate" title={m.concepto}>{m.concepto}</span>
        {m.observac && <span className="truncate text-[11.5px] text-zinc-500" title={m.observac}>{m.observac}</span>}
      </span>
      <span className="w-[110px] text-right font-semibold tabular-nums">{fmtPesos(m.importe)}</span>
      <span className="w-[78px]"/>
    </div>);
    const vacio = (<p className="px-3 py-2.5 text-[12.5px] text-zinc-500">
      {t ? "Nada coincide con la búsqueda." : "Nada en este período — probá Año o Histórico."}
    </p>);
    return (<div className="flex flex-col h-full min-h-0 px-6 pt-5 pb-4 max-sm:px-4 max-sm:pt-3 max-lg:overflow-y-auto">
      {/* ===== encabezado ===== */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
        <BuscadorProveedor valor={nombreHeader} onElegir={cambiarProv} autoFocus={sinProveedor}/>
        {titulo ? titulo(tituloNodo) : tituloNodo}
        {data?.modo === "facturas" && data.pagoAutomatico && <span className="max-sm:order-3 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-zinc-100 text-zinc-600">pago automático</span>}
        {data?.modo === "movimientos" && (<span className="text-[12.5px] text-zinc-500 max-sm:order-3">
            {data.esEmpleado ? "Empleado" : "Sin proveedor del maestro"} · {data.pdv}
          </span>)}
        {!soloPago && opcionesSuc.length > 1 && (<label className="ml-auto max-sm:order-4 max-sm:ml-0 inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-zinc-500">
            Sucursal
            <select value={sucValida} onChange={(e) => setSucursal(e.target.value)} className="h-9 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-2 text-sm font-normal normal-case tracking-normal text-zinc-800 dark:text-zinc-100 outline-none focus:border-sky-500">
              <option value="all">Todas</option>
              {opcionesSuc.map((o) => <option key={o.valor} value={o.valor}>{o.nombre}</option>)}
            </select>
          </label>)}
        {onCerrar && (<button type="button" onClick={onCerrar} aria-label="Cerrar" className={cn(opcionesSuc.length > 1 ? "ml-3" : "ml-auto", "text-zinc-400 hover:text-zinc-700 max-sm:order-1 max-sm:ml-0 max-sm:h-11 max-sm:w-11 max-sm:inline-flex max-sm:items-center max-sm:justify-center")}><X className="h-5 w-5"/></button>)}
      </div>

      {soloPago && data?.modo === "facturas" && elegidas.length > 0 ? (<div className="mt-4 mb-1 shrink-0">
          <div className="mb-1.5 flex items-baseline gap-2 text-[11.5px] font-bold uppercase tracking-wide text-zinc-500">
            {elegidas.length === 1 ? "Factura a pagar" : `${elegidas.length} facturas a pagar`}
            {onVerCuenta && <button type="button" onClick={onVerCuenta} className="ml-auto normal-case tracking-normal text-[12.5px] font-semibold text-[#0d6fa8] hover:underline">Ver la cuenta corriente ›</button>}
          </div>
          {elegidas.map((f) => (<div key={claveF(f)} className="flex items-center gap-2.5 border-b border-zinc-100 dark:border-zinc-800 px-1 py-1.5 text-[13px]">
              <span className="w-[62px] shrink-0 text-[12.5px] text-zinc-600 tabular-nums">{dmy(f.fecha)}</span>
              <span className="min-w-0 flex-1 truncate tabular-nums">{fmtComprobante(f.comprobante)} <span className="text-[11.5px] text-zinc-500">{f.pdv}</span></span>
              <span className="shrink-0 text-right font-semibold tabular-nums">{fmtPesos(saldoDe(f))}</span>
            </div>))}
        </div>) : sinProveedor ? (<div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Buscá un proveedor arriba para ver su cuenta corriente.</div>) : isLoading ? (<div className="flex-1 flex items-center justify-center"><Spinner size="lg"/></div>) : isError || !data ? (<div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">No se pudo leer la cuenta corriente.</div>) : data.modo === "movimientos" ? (
        /* ================= empleados / gastos varios ================= */
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 mt-4 flex-1 min-h-0 max-lg:flex-none">
          <div className="flex flex-col min-h-0">
            {toolbar(data.esEmpleado ? "Liquidaciones" : "Movimientos", "Buscar concepto u observación...")}
            <div className="flex gap-2.5 px-3 pb-1.5 text-[10.5px] font-bold text-zinc-500 shrink-0">
              <button type="button" onClick={() => clickOrden("fecha")} className="w-[62px] text-left">FECHA{flecha("fecha")}</button>
              <button type="button" onClick={() => clickOrden("comp")} className="flex-1 text-left">CONCEPTO · OBSERVACIÓN{flecha("comp")}</button>
              <button type="button" onClick={() => clickOrden("importe")} className="w-[110px] text-right">IMPORTE{flecha("importe")}</button>
              <span className="w-[78px]"/>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {visiblesM.length === 0 && vacio}
              {agrupar
                ? porMes(visiblesM).map(([ym, l]) => (<Fragment key={ym}>
                      <div onClick={() => setSel(sel === `mes:${ym}` ? null : `mes:${ym}`)} className="cursor-pointer" title="Ver los conceptos de este mes a la derecha">
                        <FilaMes ym={ym} n={l.length} total={l.reduce((s, m) => s + m.importe, 0)} unidad="movimiento"/>
                      </div>
                      {l.map(filaMov)}
                    </Fragment>))
                : visiblesM.map(filaMov)}
            </div>
          </div>
          <div className="flex flex-col min-h-0">
            <div className="flex items-center gap-2.5 mb-2 shrink-0">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-zinc-500">
                Conceptos {data.esEmpleado ? "liquidados" : ""} · {mesSel ? nombreMes(mesSel) : etiquetaPeriodo}
              </span>
              {mesSel && <button type="button" onClick={() => setSel(null)} className="ml-auto text-[11.5px] text-[#0d6fa8] hover:underline">ver todo el período</button>}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {resumen.length === 0 && <p className="py-2 text-[13px] text-zinc-500">Sin movimientos.</p>}
              {resumen.map(([c, r]) => (<div key={c} className="flex items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 px-1 py-1.5 text-[13px]">
                  <span className="flex-1 truncate" title={c}>{c}</span>
                  <span className="text-[11.5px] text-zinc-500">{r.n} mov.</span>
                  <span className="w-[110px] text-right font-semibold tabular-nums">{fmtPesos(r.total)}</span>
                </div>))}
              {resumen.length > 0 && (<div className="flex items-center gap-3 px-1 py-2 text-[13px] font-bold">
                  <span className="flex-1">Total</span>
                  <span className="w-[110px] text-right tabular-nums">{fmtPesos(resumen.reduce((s, [, r]) => s + r.total, 0))}</span>
                </div>)}
              <p className="mt-2 text-[11.5px] text-zinc-500">
                Sueldos y gastos varios se cargan en MaxiRest junto con su pago: no tienen factura ni pagos aparte.
              </p>
            </div>
          </div>
        </div>) : (
        /* ================= proveedor del maestro ================= */
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 mt-4 flex-1 min-h-0 max-lg:flex-none">
          <div className="flex flex-col min-h-0">
            {toolbar("Facturas", "Buscar comprobante...")}
            <div className="flex gap-2.5 px-3 pb-1.5 text-[10.5px] font-bold text-zinc-500 shrink-0 max-sm:hidden">
              <span className="w-[13px]"/>
              <button type="button" onClick={() => clickOrden("fecha")} className="w-[62px] text-left">FECHA{flecha("fecha")}</button>
              <button type="button" onClick={() => clickOrden("comp")} className="flex-1 text-left">COMPROBANTE{flecha("comp")}</button>
              <button type="button" onClick={() => clickOrden("importe")} className="w-[110px] max-sm:w-[84px] shrink-0 text-right">IMPORTE{flecha("importe")}</button>
              <button type="button" onClick={() => clickOrden("estado")} className="w-[78px] max-sm:w-[62px] shrink-0 text-right">ESTADO{flecha("estado")}</button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {visiblesF.length === 0 && vacio}
              {agrupar
                ? porMes(visiblesF).map(([ym, l]) => (<Fragment key={ym}>
                      <FilaMes ym={ym} n={l.length} total={l.reduce((s, f) => s + f.total, 0)} unidad="factura"/>
                      {l.map(filaFactura)}
                    </Fragment>))
                : visiblesF.map(filaFactura)}
            </div>
          </div>

          {/* ===== pagos ===== */}
          <div className="flex flex-col min-h-0">
            <div className="flex flex-wrap items-center gap-2.5 mb-2 shrink-0">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-zinc-500">
                {fact ? <>Pagos de {fact.rowId
                    ? <span role="button" title="Ver la factura" onClick={() => setVerFact({ rowId: fact.rowId, detalle: fmtComprobante(fact.comprobante) })} className="normal-case text-[#0369a1] underline decoration-dotted underline-offset-2 hover:decoration-solid cursor-pointer">{fmtComprobante(fact.comprobante)}</span>
                    : fmtComprobante(fact.comprobante)}</> : "Todos los pagos del proveedor"}
              </span>
              <span className="ml-auto flex flex-wrap gap-2.5">
                {fact?.rowId
                ? <button type="button" onClick={() => setVerFact({ rowId: fact.rowId, detalle: fmtComprobante(fact.comprobante), repetir: true })} title="Cargar una factura nueva con la estructura de esta" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold hover:bg-zinc-50 dark:border-zinc-600 dark:hover:bg-zinc-800">⟳ Repetir</button>
                : <Gris><button type="button" disabled className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold">⟳ Repetir</button></Gris>}
                {elegidas.length > 0
                ? <button type="button" onClick={() => setForm({ tipo: "facturas" })} className="rounded-lg bg-zinc-900 px-4 py-1.5 text-[13px] font-semibold text-white dark:bg-white dark:text-zinc-900">
                      Pagar seleccionada{elegidas.length === 1 ? "" : "s"} ({elegidas.length} · {fmtPesos(saldoElegidas)})
                    </button>
                : <button type="button" onClick={() => setForm({ tipo: "cuenta" })} title="Sin facturas tildadas: queda a cuenta del proveedor" className="rounded-lg bg-zinc-900 px-4 py-1.5 text-[13px] font-semibold text-white dark:bg-white dark:text-zinc-900">+ Cargar pago</button>}
                <button type="button" onClick={() => setNuevaFact(true)} title={`Cargar una factura de ${data.proveedor ?? "este proveedor"}`} className="rounded-lg bg-zinc-900 px-4 py-1.5 text-[13px] font-semibold text-white dark:bg-white dark:text-zinc-900">+ Cargar factura</button>
              </span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              {fact && <ArchivosFactura lista={adjuntos[claveF(fact)] ?? []} subiendo={subiendoAdj} onSubir={(file) => subirAdjunto(fact, file)} onQuitar={quitarAdjunto}/>}
              {fact && codProAdj && <RenglonesFactura f={fact} codPro={codProAdj} onCambio={() => { for (const k of ["detalle", "pivot", "actividad"]) void queryClient.invalidateQueries({ queryKey: [k] }); }}/>}
              {pagosLista.length === 0 && pagosLzLista.length === 0 && <p className="py-2 text-[13px] text-zinc-500">Sin pagos registrados.</p>}
              {pagosLzLista.map(({ p, f }) => (<div key={`lz-${p.pagoId}-${claveF(f)}`} className={cn("mb-2 rounded-xl border px-3.5 py-2.5", p.conciliado ? "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/60" : "border-[#bfe6f6] bg-white dark:border-sky-900 dark:bg-zinc-900")}>
                  <div className="flex items-center justify-between gap-3 text-[13.5px]">
                    <b className="tabular-nums">{dmy(p.fecha)} · {fmtPesos(p.importe)}</b>
                    <span className="flex items-center gap-3 text-[11.5px] text-zinc-500">
                      <button type="button" onClick={() => setForm({ tipo: "editar", pagoId: p.pagoId })} className="hover:text-zinc-800" title="Corregir fecha, medio, ID, PDV o importe">✎</button>
                      <button type="button" onClick={() => void quitar(p.pagoId, f)} className="underline-offset-2 hover:underline" title="Sacar este pago de la factura: el importe queda a cuenta">quitar</button>
                      {anulando === p.pagoId
                    ? <span className="text-red-600">¿Anular {numeroPago(p.pagoId)}? <button type="button" onClick={() => void anular(p.pagoId)} className="font-semibold underline">Sí</button> · <button type="button" onClick={() => setAnulando(null)} className="underline">No</button></span>
                    : <button type="button" onClick={() => setAnulando(p.pagoId)} className="underline-offset-2 hover:underline hover:text-red-600">anular</button>}
                    </span>
                  </div>
                  {!fact && <div className="mt-0.5 text-[12px] text-zinc-500">a {fmtComprobante(f.comprobante)} · {dmy(f.fecha)}</div>}
                  <div className="mt-0.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                    {p.medio}{p.referencia && <span className="font-mono text-[11.5px]"> · ID {p.referencia}</span>} · {numeroPago(p.pagoId)}
                    {p.comprobanteId && <button type="button" onClick={() => void abrirComprobante(p.comprobanteId).catch((e) => toast.error(e.message))} className="ml-1.5 text-[#0d6fa8] hover:underline" title="Abrir el comprobante de pago">· 📎 comprobante</button>}
                    {p.totalPago - p.importe > 0.004 && <span className="text-zinc-400"> · parte de {fmtPesos(p.totalPago)}</span>}
                    <span className="ml-1.5 rounded border border-[#5BC2EA] bg-[#ecfaff] px-1 text-[10px] font-semibold text-[#0e7490]">Lazarillo</span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#0d6fa8]">Pagado por: <b>{p.pdvPaga}</b></div>
                  {p.conciliado && <div className="mt-1 text-[11.5px] text-zinc-500">También está en MaxiRest (mismo importe y fecha): se cuenta una sola vez.</div>}
                </div>))}
              {(() => {
                  const n = pagosLista.filter((x) => x.rowId && x.f?.fecha && x.fecha !== x.f.fecha).length;
                  return n > 0 && (<div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2 text-[12px] text-zinc-600 dark:border-zinc-600 dark:text-zinc-300">
                      {!confFechas ? (<>
                      <span>{n} pago{n === 1 ? "" : "s"} de MaxiRest con otra fecha que su factura.</span>
                      <button type="button" disabled={guardando} onClick={() => setConfFechas(true)} title="Si se pagaron en la fecha de cada factura (por ejemplo, pagos viejos cargados tarde): la vista Financiera los pone en su mes" className="ml-auto rounded-lg border border-zinc-300 px-2.5 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:hover:bg-zinc-800">Pagos con la fecha de su factura</button>
                      </>) : (<>
                      <span className="flex-1 min-w-[200px]">¿Poner a {n === 1 ? "ese pago" : `los ${n} pagos`} la fecha de su factura? La vista Financiera {n === 1 ? "lo" : "los"} va a mostrar en el mes de cada factura. Se vuelve atrás con ↺ en cada pago.</span>
                      <button type="button" onClick={() => setConfFechas(false)} className="rounded-lg border border-zinc-300 px-2.5 py-1 font-semibold hover:bg-zinc-50 dark:border-zinc-600">Cancelar</button>
                      <button type="button" disabled={guardando} onClick={() => void pagosConFechaDeFactura(pagosLista)} className="rounded-lg bg-zinc-900 px-2.5 py-1 font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">Sí, cambiar</button>
                      </>)}
                  </div>);
              })()}
              {pagosLista.map((p, i) => (<div key={`${claveF(p.f)}-${i}`} className="mb-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[#fafaf8] dark:bg-zinc-900/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-[13.5px]">
                    <b className="tabular-nums">{dmy(p.fecha)} · {fmtPesos(p.importe)}</b>
                    <FechaPagoMx p={p} onCambiar={cambiarFechaPago} guardando={guardando}/>
                  </div>
                  {!fact && <div className="mt-0.5 text-[12px] text-zinc-500">a {fmtComprobante(p.f.comprobante)} · {dmy(p.f.fecha)}</div>}
                  <div className="mt-0.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                    {p.medio ?? "—"}
                    {p.orden && (<button type="button" onClick={() => setOpMx({ pdvId: p.f.pdvId, orden: p.orden, fecha: p.fecha })} className="ml-1.5 text-[#0d6fa8] hover:underline">· OP {p.orden} ›</button>)}
                    <span className="text-zinc-400"> · MaxiRest</span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-[#0d6fa8]">Pagado por: <b>{p.f.pdv}</b></div>
                </div>))}
              {fact?.deMas && (<div className="mb-2.5 rounded-xl border-[1.5px] border-red-300 bg-red-50 px-3.5 py-2 text-[13px] text-red-700 dark:bg-red-950/40">
                  ⚠ Pagada de más: entre MaxiRest y Lazarillo suman {fmtPesos(fact.pagado)} sobre {fmtPesos(fact.total)}. Revisá si un pago está cargado dos veces.
                </div>)}
              {fact && (fact.estado === "impaga" || fact.estado === "parcial") && (<div className="mb-2.5 rounded-xl border-[1.5px] border-[#f0c179] px-3.5 py-2 text-[13px] text-[#e08900]">
                  Saldo pendiente de esta factura: <b>{fmtPesos(fact.total - fact.pagado)}</b>
                </div>)}
              {fact && fact.estado === "paga" && (<div className="mb-2.5 flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#bfe3cf] bg-[#f2faf5] px-3.5 py-2 text-[13px] font-semibold text-[#159457]">
                  <Check className="h-4 w-4"/> Factura paga
                </div>)}
              {fact && fact.estado && !["impaga", "parcial", "paga"].includes(fact.estado) && (<div className="mb-2.5 rounded-xl border border-zinc-200 px-3.5 py-2 text-[13px] text-zinc-600">
                  {fact.estado === "sin-datos" ? `Sin datos de pago: el informe 80 no cubre antes del ${dmy(data.desdeCobertura)}.`
                    : fact.estado === "auto" ? "Proveedor con pago automático: sin pago registrado no cuenta como deuda."
                        : "Nota de crédito."}
                </div>)}
              {aCuenta.length > 0 && (<>
                  <div className="mt-3 mb-1.5 text-[10.5px] font-bold uppercase tracking-wide text-zinc-500">Pagos a cuenta — crédito disponible</div>
                  {aCuenta.map((p) => (<div key={p.id} className="mb-2 flex flex-wrap items-center gap-3 rounded-xl border border-[#bfe6f6] bg-[#f0faff] dark:border-sky-900 dark:bg-sky-950/40 px-3.5 py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <b>{numeroPago(p.id)}</b> · {dmy(p.fecha)} · {p.medio}{p.referencia && <span className="font-mono text-[11.5px]"> · ID {p.referencia}</span>}
                        {p.comprobanteId && <button type="button" onClick={() => void abrirComprobante(p.comprobanteId).catch((e) => toast.error(e.message))} className="ml-1.5 text-[#0d6fa8] hover:underline" title="Abrir el comprobante de pago">· 📎 comprobante</button>}
                        <div className="text-[12px] text-zinc-500">
                          Pagado {fmtPesos(p.importe)} · usado {fmtPesos(p.importe - p.disponible)} · <b className="text-[#0e7490]">disponible {fmtPesos(p.disponible)}</b>
                        </div>
                      </div>
                      <span className="ml-auto flex items-center gap-3 text-[11.5px] text-zinc-500">
                        <button type="button" onClick={() => setForm({ tipo: "editar", pagoId: p.id })} className="hover:text-zinc-800" title="Corregir fecha, medio, ID, PDV o importe">✎</button>
                        {elegidas.length > 0
                        ? <button type="button" disabled={guardando} onClick={() => void aplicarACuenta(p)} className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100">
                              Aplicar a seleccionada{elegidas.length === 1 ? "" : "s"}
                            </button>
                        : <span>tildá facturas para aplicarlo</span>}
                        {anulando === p.id
                        ? <span className="text-red-600">¿Anular? <button type="button" onClick={() => void anular(p.id)} className="font-semibold underline">Sí</button> · <button type="button" onClick={() => setAnulando(null)} className="underline">No</button></span>
                        : <button type="button" onClick={() => setAnulando(p.id)} className="underline-offset-2 hover:underline hover:text-red-600">anular</button>}
                      </span>
                    </div>))}
                </>)}
            </div>
          </div>
        </div>)}

      {/* ===== barra de pago (etapa 4) ===== */}
      {form && data?.modo === "facturas" && (() => {
            const pe = form.tipo === "editar" ? pagosLzPorId.get(form.pagoId) : null;
            const pc = form.tipo === "editar" ? aCuenta.find((x) => x.id === form.pagoId) : null;
            const modo = form.tipo === "facturas" ? (elegidas.length ? { tipo: "facturas", n: elegidas.length, saldo: saldoElegidas } : null)
                : form.tipo === "cuenta" ? { tipo: "cuenta" }
                    : pe ? { tipo: "editar", pago: { id: pe.pagoId, fecha: pe.fecha, medio: pe.medio, referencia: pe.referencia, importe: pe.totalPago, comprobanteId: pe.comprobanteId ?? null,
                            pdvPagaId: pdvs.find((x) => x.label === pe.pdvPaga)?.id ?? pdvs[0]?.id ?? 0 } }
                        : pc ? { tipo: "editar", pago: { id: pc.id, fecha: pc.fecha, medio: pc.medio, referencia: pc.referencia, importe: pc.importe, pdvPagaId: pc.pdvPagaId, comprobanteId: pc.comprobanteId ?? null } }
                            : null;
            if (!modo)
                return null;
            return (<div ref={refForm} className="shrink-0 scroll-mt-2"><FormPagoProveedor key={form.tipo === "editar" ? `e${form.pagoId}` : "nuevo"} modo={modo} proveedor={data.proveedor} proveedorCuit={data.cuit} pdvs={pdvs} pdvDefault={elegidas[0]?.pdvId ?? fact?.pdvId ?? null} aCuenta={aCuenta} guardando={guardando} leido={leido} onLeido={alLeerComprobante} onCancel={() => { if (soloPago && onCerrar)
                return onCerrar(); if (form.tipo === "facturas")
                setTildadas(new Set()); setForm(null); setLeido(null); }} onConfirm={confirmarPago}/></div>);
        })()}

      {/* ===== planes en cuotas (usuaria 27/11/2026) ===== */}
      {planes.length > 0 && !(soloPago && elegidas.length > 0) && (<div className="mt-2 shrink-0 grid gap-1.5">
          {planes.map((p) => {
            const prox = p.cuotas.find((c) => !c.pagoId);
            return (<div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/40 px-3 py-2 text-[13px]">
                <span>💳 <b>En cuotas</b> · {p.pagadas} de {p.cantidad} pagadas · saldo <b className="tabular-nums">{fmtPesos(p.saldo)}</b></span>
                <span className="text-muted-foreground">{p.facturas.map((f) => fmtComprobante(f.comprobante)).join(", ")}</span>
                {prox && <span className="text-muted-foreground">próxima: cuota {prox.n} · vence {prox.vence.split("-").reverse().join("/")} · <span className="tabular-nums">{fmtPesos(prox.importe)}</span></span>}
                <span className="ml-auto flex flex-wrap gap-2">
                  {prox && <button type="button" disabled={guardando} onClick={() => void pagarCuota(p, prox)} className="h-9 sm:h-7 px-2.5 rounded-md bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 text-[12.5px] disabled:opacity-40">Pagar cuota {prox.n}</button>}
                  <button type="button" disabled={guardando} onClick={() => void editarPlanCuotas(p, { recordar: !p.recordar }, p.recordar ? "Ya no te aviso de estas cuotas" : "Te aviso el día que vence cada cuota")} className="h-9 sm:h-7 px-2.5 rounded-md border border-zinc-300 dark:border-zinc-600 text-[12.5px]">{p.recordar ? "🔔 Avisos: sí" : "🔕 Avisos: no"}</button>
                  <button type="button" disabled={guardando} onClick={() => { if (window.confirm("¿Cancelar el plan en cuotas? Lo ya pagado queda como pagos normales y las facturas quedan con su saldo.")) void editarPlanCuotas(p, { cancelar: true }, "Plan en cuotas cancelado"); }} className="h-9 sm:h-7 px-2.5 rounded-md border border-zinc-300 dark:border-zinc-600 text-[12.5px] text-[#c62828]">Cancelar plan</button>
                </span>
              </div>);
          })}
        </div>)}

      {/* ===== pie: totales de lo que se ve ===== */}
      {data && !(soloPago && elegidas.length > 0) && (<div className="mt-3 -mx-6 -mb-4 px-6 max-sm:-mx-4 max-sm:px-4 py-2.5 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/60 flex flex-wrap items-center gap-x-6 gap-y-1 shrink-0 text-[13.5px]">
          {data.modo === "movimientos" ? (<>
              <span className="text-[11.5px] text-zinc-500">{visiblesM.length} movimiento{visiblesM.length === 1 ? "" : "s"} · {etiquetaPeriodo}</span>
              <span className="ml-auto text-zinc-600 dark:text-zinc-300">Total <b className="tabular-nums text-zinc-900 dark:text-zinc-100">{fmtPesos(totalM)}</b></span>
            </>) : (<>
              <span className="text-[11.5px] text-zinc-500">{visiblesF.length} factura{visiblesF.length === 1 ? "" : "s"} · {etiquetaPeriodo}</span>
              <span className="ml-auto text-zinc-600 dark:text-zinc-300">Total <b className="tabular-nums text-zinc-900 dark:text-zinc-100">{fmtPesos(totF.total)}</b></span>
              <span className="text-zinc-600 dark:text-zinc-300" title="Pagos cargados en Lazarillo que todavía no se aplicaron a facturas">
                A cuenta <b className={disponibleACuenta > 0.004 ? "tabular-nums text-[#0e7490]" : "text-zinc-400"}>{disponibleACuenta > 0.004 ? fmtPesos(disponibleACuenta) : "—"}</b>
              </span>
              <span className="text-zinc-600 dark:text-zinc-300" title="Lo que se debe de las facturas que se ven, menos lo que hay a cuenta">
                Saldo <b className={cn("tabular-nums", totF.saldo - disponibleACuenta > 0.5 ? "text-[#c62828]" : "text-[#159457]")}>{fmtPesos(Math.max(0, totF.saldo - disponibleACuenta))}</b>
              </span>
            </>)}
        </div>)}

      {nuevaFact && <NuevaFacturaProveedor codPro={origen.codPro} nombre={data?.proveedor ?? origen.nombre} onClose={() => setNuevaFact(false)} onGuardada={() => queryClient.invalidateQueries({ queryKey: ["cta-cte"] })}/>}
      {verFact && <VerFactura rowId={verFact.rowId} detalle={verFact.detalle} vistaInicial={verFact.repetir ? "repetir" : "ver"} onClose={() => setVerFact(null)}/>}
      {opMx && (<OpMaxirestModal pdvId={opMx.pdvId} orden={opMx.orden} fecha={opMx.fecha} onCambiar={(fecha) => setOpMx({ ...opMx, fecha })} onCerrar={() => setOpMx(null)}/>)}
    </div>);
}
// Modal propio (desde el proveedor de Detalle de compras o desde Impagas).
export function CtaCteModal({ origen, resaltado, pagar, onCerrar }) {
    const [soloPago, setSoloPago] = useState(!!pagar?.length);
    return (<Dialog open onOpenChange={(o) => { if (!o)
        onCerrar(); }}>
      <DialogContent showCloseButton={false} onOpenAutoFocus={(e) => e.preventDefault()} className={cn("w-[min(1180px,94vw)] max-w-[94vw] flex flex-col gap-0 p-0 overflow-hidden max-sm:inset-0 max-sm:top-0 max-sm:translate-y-0 max-sm:w-full max-sm:max-w-full max-sm:h-[100dvh] max-sm:max-h-none max-sm:rounded-none",
            soloPago ? "sm:max-w-[720px] h-auto max-h-[min(90vh,820px)] max-lg:max-h-[calc(100dvh-2rem)]" : "sm:max-w-[1180px] h-[min(90vh,820px)] max-lg:h-[calc(100dvh-2rem)]")}>
        <CtaCteContenido origen={origen} resaltado={resaltado} pagar={pagar} onCerrar={onCerrar} titulo={(n) => <DialogTitle asChild>{n}</DialogTitle>} soloPago={soloPago} onVerCuenta={() => setSoloPago(false)}/>
      </DialogContent>
    </Dialog>);
}
// Cómo abrir la cuenta corriente desde una fila con proveedor del ERP: con
// proveedor del maestro, por código (todos los PDV); sin él (empleado, gastos
// varios), por PDV + código + nombre.
export function origenDeFila(r) {
    if (!r.codigo)
        return null;
    if (r.tieneMaestro)
        return { codPro: r.codigo };
    if (r.pdvId == null || !r.nombre?.trim())
        return null;
    return { codPro: r.codigo, pdvId: r.pdvId, nombre: r.nombre.trim() };
}
