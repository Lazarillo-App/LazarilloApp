/* eslint-disable */
// Traído de lazarillo_gestion/components/movil/app-movil.tsx (misma lógica).
import { createPortal } from "react-dom";
import { useFoodCostGeneral, alcanceFoodCost } from "@/hooks/useFoodCostGeneral";
import { gestionFetch, registrarLugares } from "@/servicios/apiGestion";
import { useBusiness } from "@/context/BusinessContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, ChevronLeft, ChevronRight, CircleDot, ClipboardList, Home, Menu, PenLine, Plus, Receipt } from "lucide-react";
import ModulosDrawer from "@/componentes/ModulosDrawer";
import { useFetchQuery } from "@/gestion/compat";
import { cn } from "@/gestion/compat";
import { agrupar, separar, saldo } from "@/gestion/impagasClasificar";
import { leerQrArca } from "@/gestion/movil/qr-arca";
import { leerQrDeArchivo } from "./leer-qr";
import { frescura, hoyArgentina } from "@/gestion/frescura";
import { proyectarGastos, textoAjuste } from "@/gestion/proyeccionGastos";
import { cargadasDe, esPersonal, lineasRubro } from "@/gestion/movil/rubro-detalle";
import { difPp, indicadores, promedioMensual } from "@/gestion/indicadores";
import { serieIndicador, sentido, INFO_INDICADOR } from "@/gestion/evolucion";
import { claveDescarte, sinElGasto, totales } from "@/gestion/sinCargaEstado";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { HttpError, REINTENTOS } from "@/gestion/compat";
import { etiquetaSeleccion, sumarAnual, sumarProyeccion, sumarResumen, unirSinCarga } from "@/gestion/movil/multi";
import { toast } from "sonner";
import { nombrePeriodo } from "@/gestion/periodoGastos";
import { FacturaMovil } from "./factura-movil";
import { GastoMovil } from "./gasto-movil";
import { FacturaVerMovil } from "./factura-ver-movil";
import { DetalleVentas } from "./detalle-ventas";
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const $ = (n) => "$ " + Math.round(n).toLocaleString("es-AR");
const LS_PDV = "movil:pdv";
const HEADER = { height: 56, background: "var(--color-primary, #111)", color: "var(--on-primary, #fff)", borderBottom: "1px solid color-mix(in srgb, var(--on-primary, #000) 12%, transparent)" };
const CHIP_HEADER = { color: "inherit", border: "1px solid color-mix(in srgb, var(--on-primary, #000) 25%, transparent)", background: "color-mix(in srgb, var(--on-primary, #000) 10%, transparent)" };
function leerPdv() {
    try {
        const v = JSON.parse(localStorage.getItem(LS_PDV) ?? "null");
        return v?.pdvId ? v : null;
    }
    catch {
        return null;
    }
}
const LS_PDVS = "movil:pdvs";
// Negocios que se miran juntos (Diego 28/11/2026: «si quiero seleccionar 2 negocios juntos me debería dejar»).
const LS_NEGOCIOS = "movil:negocios";
function leerNegocios() {
    try {
        const v = JSON.parse(localStorage.getItem(LS_NEGOCIOS) ?? "null");
        return Array.isArray(v) && v.length ? v.map(Number) : null;
    }
    catch {
        return null;
    }
}
function leerPdvs() {
    try {
        const v = JSON.parse(localStorage.getItem(LS_PDVS) ?? "null");
        return Array.isArray(v) && v.length ? v.map(Number) : null;
    }
    catch {
        return null;
    }
}
// Una misma consulta para cada PDV elegido (misma clave que con uno solo: comparte caché). `list`
// llega cuando están todas (Diego 29/10: ver varios PDV juntos).
// Mercaderías del mes en curso con la proyección del servidor (la misma que Artículos, Diego 23/11/2026):
// lo cargado de cada PDV × su factor de compras. Sin factor en algún PDV, la proyección de siempre.
function mercaderiaProy(lista) {
    if (!lista?.length || lista.some((r) => !(r?.foodCostProy?.factorCompras > 0)))
        return undefined;
    return lista.reduce((s, r) => s + (r.rubros || []).filter((x) => /mercader/i.test(x.rubro)).reduce((a, x) => a + x.total, 0) * r.foodCostProy.factorCompras, 0);
}
function useMulti(sel, key, url, staleTime = 30_000) {
    const qs = useQueries({
        queries: sel.map((s) => {
            const u = url(s);
            return {
                queryKey: key(s),
                queryFn: async () => { const r = await gestionFetch(u); if (!r.ok)
                    throw new HttpError(r.status); return r.json(); },
                enabled: u !== null, staleTime, ...REINTENTOS,
            };
        }),
    });
    const listo = qs.length > 0 && qs.every((q) => q.data !== undefined);
    return { list: listo ? qs.map((q) => q.data) : undefined, isLoading: qs.some((q) => q.isLoading), isError: qs.some((q) => q.isError) };
}
export function AppMovil() {
    // /m?tab=cargar: «Carga de gastos» del Inicio en el celular abre directo en Cargar.
    const [tab, setTabCrudo] = useState(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "cargar" ? "cargar" : "inicio"));
    // Negocio (Diego 08/11/2026): en el celular no está la barra de la app, así que se elige acá
    // (Container Bar, Container FC, Comercio…). Se pueden mirar varios a la vez (28/11/2026): el activo
    // siempre está entre ellos y es el de Cargar / Impagas / Sin carga.
    const { items: negocios = [], activeBusinessId: negocioId, select: elegirNegocio } = useBusiness() || {};
    const [negociosVer, setNegociosVer] = useState(() => (typeof window === "undefined" ? null : leerNegocios()));
    // Solo se juntan negocios de la misma organización (Diego 09/12/2026): los de otra se miran de a uno.
    const orgDe = (id) => negocios.find((n) => Number(n.id) === Number(id))?.organization_id ?? null;
    const negIds = useMemo(() => {
        const act = negocioId != null ? Number(negocioId) : null;
        const orgAct = act != null ? negocios.find((n) => Number(n.id) === act)?.organization_id ?? null : null;
        const resto = (negociosVer ?? []).filter((x) => x !== act && negocios.some((n) => Number(n.id) === x && (orgAct == null || n.organization_id === orgAct)));
        return act != null ? [act, ...resto] : resto;
    }, [negocioId, negociosVer, negocios]);
    const guardarNegocios = (ids) => {
        setNegociosVer(ids);
        try { localStorage.setItem(LS_NEGOCIOS, JSON.stringify(ids)); } catch { /* sin almacenamiento */ }
    };
    const qLocales = useQueries({
        queries: negIds.map((id) => ({
            queryKey: ["m-locales", id],
            queryFn: async () => { const r = await gestionFetch("/api/locales", { negocio: id }); if (!r.ok)
                throw new HttpError(r.status); return r.json(); },
            staleTime: 5 * 60_000, ...REINTENTOS,
        })),
    });
    const firmaLocales = qLocales.map((q) => q.dataUpdatedAt).join(",");
    const locales = useMemo(() => {
        if (!qLocales.some((q) => q.data))
            return undefined;
        const l = qLocales.flatMap((q) => q.data ?? []);
        registrarLugares(l);
        return l;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [firmaLocales]);
    const pdvs = useMemo(() => (locales ?? []).flatMap((l) => l.puntosDeVenta.map((p) => ({ localId: l.id, pdvId: p.id, label: `${l.nombre} · ${p.nombre}` }))), [locales]);
    // Los PDV elegidos se recuerdan en el celular (Diego 29/10: varios a la vez). Inicio suma todos;
    // Cargar / Impagas / Sin carga trabajan sobre uno (el "actual", que se elige entre los tildados).
    const [selIds, setSelIds] = useState(() => {
        if (typeof window === "undefined")
            return null;
        const v = leerPdvs();
        if (v)
            return v;
        const uno = leerPdv();
        return uno ? [uno.pdvId] : null;
    });
    const elegidos = useMemo(() => { const e = pdvs.filter((p) => selIds?.includes(p.pdvId)); return e.length ? e : pdvs.slice(0, 1); }, [pdvs, selIds]);
    const [actualId, setActualId] = useState(null);
    const actual = elegidos.find((p) => p.pdvId === actualId) ?? elegidos[0] ?? null;
    const [eligiendo, setEligiendo] = useState(false);
    const negocioDePdv = (pid) => { const p = pdvs.find((x) => x.pdvId === pid); return p ? Number(p.localId) : (pid < 0 ? -pid : null); };
    const activar = async (id) => {
        if (id == null || String(id) === String(negocioId)) return true;
        try { await elegirNegocio(id); return true; } catch { toast.error("No se pudo cambiar de negocio"); return false; }
    };
    // Tocar un negocio lo suma o lo saca de lo que se mira (siempre queda al menos uno).
    const alternarNegocio = async (id) => {
        id = Number(id);
        if (!negIds.includes(id)) {
            // De otra organización: no se suma, se pasa a mirar solo ese negocio.
            if (orgDe(id) !== orgDe(negocioId)) { guardarNegocios([id]); await activar(id); return; }
            guardarNegocios([...negIds, id]); return;
        }
        if (negIds.length === 1) return;
        const resto = negIds.filter((x) => x !== id);
        guardarNegocios(resto);
        if (String(id) === String(negocioId)) await activar(resto[0]);
    };
    const guardarSeleccion = async (ids) => {
        // Los negocios que quedan son los de los PDV elegidos; si el activo no está, pasa a ser el del primero.
        const negs = [...new Set(ids.map(negocioDePdv).filter((x) => x != null))];
        if (negs.length) {
            guardarNegocios(negs);
            if (!negs.includes(Number(negocioId))) await activar(negs[0]);
        }
        setSelIds(ids);
        setActualId(null);
        setEligiendo(false);
        try {
            localStorage.setItem(LS_PDVS, JSON.stringify(ids));
            const p = pdvs.find((x) => x.pdvId === ids[0]);
            if (p)
                localStorage.setItem(LS_PDV, JSON.stringify({ localId: p.localId, pdvId: p.pdvId }));
        }
        catch { /* sin almacenamiento */ }
    };
    // Carga
    // Mes con el que se abre "Sin carga": el que se está mirando en Inicio (Diego 28/10).
    const [mesSc, setMesSc] = useState(null);
    const [carga, setCargaCruda] = useState(null);
    // Volver (Diego 28/10): deslizar → (salvo en Inicio, donde cambia el mes) o el botón Volver
    // regresan a la pantalla anterior. Cada navegación guarda dónde estaba.
    const historial = useRef([]);
    const [hayAtras, setHayAtras] = useState(false);
    const volverLocalRef = useRef(null); // una pantalla con detalle propio (factura en Impagas)
    const ir = (t, c = null) => {
        historial.current.push({ tab, carga });
        setHayAtras(true);
        setTabCrudo(t);
        setCargaCruda(c);
    };
    const setTab = (t) => ir(t, t === "cargar" ? carga : null);
    // Tocar «Inicio» estando en Inicio cierra lo que haya abierto adentro (ej. la evolución de Ventas).
    const [reinicio, setReinicio] = useState(0);
    // ☰ con el mismo menú de módulos de la app (Diego 10/11/2026: «no puedo navegar a otro sector»).
    const [modulos, setModulos] = useState(false);
    const setCarga = (c) => ir(c ? "cargar" : tab, c);
    function atras() {
        if (volverLocalRef.current?.())
            return;
        const prev = historial.current.pop();
        setHayAtras(historial.current.length > 0);
        if (prev) {
            setTabCrudo(prev.tab);
            setCargaCruda(prev.carga);
            return;
        }
        if (tab !== "inicio" || carga) {
            setTabCrudo("inicio");
            setCargaCruda(null);
        }
    }
    const toque = useRef(null);
    const [leyendo, setLeyendo] = useState(false);
    const [errorQr, setErrorQr] = useState(null);
    const fotoRef = useRef(null);
    async function conFoto(file) {
        if (!file)
            return;
        setErrorQr(null);
        setLeyendo(true);
        try {
            const txt = await leerQrDeArchivo(file);
            const qr = txt ? leerQrArca(txt) : null;
            if (!qr) {
                setErrorQr(txt ? "El QR no es de una factura de ARCA." : "No encontré el QR en la foto. Probá más cerca, con luz y sin que se mueva, o cargala a mano.");
                return;
            }
            setCarga({ qr });
        }
        catch {
            setErrorQr("No se pudo leer la foto. Probá de nuevo o cargala a mano.");
        }
        finally {
            setLeyendo(false);
            if (fotoRef.current)
                fotoRef.current.value = "";
        }
    }
    const titulos = { inicio: "Inicio", cargar: carga ? ("gasto" in carga || ("sc" in carga && !carga.sc.proveedorId) ? "Gasto vario" : "Factura") : "Cargar", impagas: "Impagas", sincarga: "Sin carga" };
    const enInicio = tab === "inicio" && !carga;
    // overflow-x: clip (Diego 09/11/2026): en el iPhone la pantalla se veía partida (más ancha que el
    // celular y corrida). «clip» y no «hidden», para que el header siga pegado arriba.
    return (<div className="flex min-h-svh flex-col bg-white dark:bg-zinc-950" style={{ overflowX: "clip", maxWidth: "100%" }}>
      {/* Header con el color del negocio y 56 px, igual que la barra de la app en el celular (Diego 08/11/2026). */}
      {/* Header y barra de abajo van directo en el <body> (Diego 24/11/2026: en el iPhone, en Sin carga con
          la lista larga, la barra quedaba en el medio de la pantalla y el header se iba con el scroll). Fuera
          del contenedor de la app no les afecta ningún ancestro: quedan fijos arriba y abajo. */}
      <div aria-hidden style={{ height: HEADER.height, flexShrink: 0 }}/>
      {createPortal(<div className="gestion-tw"><header className="fixed inset-x-0 top-0 z-20 flex items-center gap-2 px-4" style={HEADER}>
        <button type="button" onClick={() => setModulos(true)} aria-label="Módulos" style={{ color: "inherit", marginLeft: -6, width: 36, height: 36, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", border: 0, background: "transparent", cursor: "pointer" }}><Menu className="size-6"/></button>
        {!enInicio && (hayAtras || tab !== "inicio") && (<button type="button" onClick={atras} aria-label="Volver" className="-ml-2 flex items-center" style={{ color: "inherit" }}><ChevronLeft className="size-6"/></button>)}
        <b className="text-[19px]" style={{ flexShrink: 0 }}>{titulos[tab]}</b>
        {pdvs.length > 0 && (enInicio || elegidos.length === 1 ? (<button type="button" onClick={() => setEligiendo(true)} className="ml-auto flex items-center rounded-full px-3 py-1.5 text-[13px]" style={{ ...CHIP_HEADER, minWidth: 0, maxWidth: "62%" }}>
            {/* Safari no corta con «…» el texto suelto de un botón: va en un span propio. */}
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{etiquetaSeleccion(locales ?? [], elegidos.map((p) => p.pdvId))}</span>
            <span style={{ flexShrink: 0, marginLeft: 4 }}>▾</span>
          </button>) : (
        // Fuera de Inicio, con varios tildados: en cuál se trabaja.
        <select value={actual?.pdvId ?? ""} onChange={async (e) => { const id = Number(e.target.value); await activar(negocioDePdv(id)); setActualId(id); }} className="ml-auto truncate rounded-full px-3 py-1.5 text-[13px]" style={{ ...CHIP_HEADER, minWidth: 0, maxWidth: "60%" }}>
            {elegidos.map((p) => <option key={p.pdvId} value={p.pdvId}>{p.label}</option>)}
          </select>))}
      </header></div>, document.body)}

      <main className="flex-1 px-4 pt-3 pb-24 touch-pan-y" onTouchStart={(e) => {
            // Las filas que se deslizan (Sin carga) tienen su propia acción: no es "volver".
            const t = e.touches[0];
            toque.current = enInicio || e.target.closest("[data-deslizable]") ? null : { x: t.clientX, y: t.clientY };
        }} onTouchEnd={(e) => {
            const s = toque.current;
            toque.current = null;
            if (!s)
                return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s.x, dy = t.clientY - s.y;
            if (dx > 80 && Math.abs(dx) > Math.abs(dy) * 1.5)
                atras();
        }}>
        {!actual ? <p className="py-10 text-center text-zinc-500">Cargando…</p>
            : tab === "inicio" ? <Inicio reinicio={reinicio} locales={locales} sel={elegidos.map((p) => ({ localId: p.localId, pdvId: p.pdvId }))} irImpagas={() => setTab("impagas")} irSinCarga={(mes) => { setMesSc(mes); setTab("sincarga"); }}/>
                : tab === "sincarga" ? <SinCarga pdvId={actual.pdvId} mesInicial={mesSc} nombrePdv={(id) => pdvs.find((p) => p.pdvId === id)?.label ?? "otro PDV"} onCargar={(sc, mes) => (sc.empleadoCodigo
                    // Los sueldos se cargan en Carga › Empleados, que todavía no está en el celular.
                    ? toast("Los sueldos se cargan desde la compu", { description: "Panel › Cargar › Empleados" })
                    : ir("cargar", { sc, mes }))}/>
                    : tab === "impagas" ? <Impagas pdvId={actual.pdvId} volverLocalRef={volverLocalRef}/>
                        : carga && "sc" in carga ? (() => {
                            // Lo que llega por apertura se carga en su PDV de origen, por el importe entero.
                            const o = pdvs.find((p) => p.pdvId === carga.sc.pdvOrigenId) ?? actual;
                            return carga.sc.proveedorId
                                ? <FacturaMovil key={carga.sc.clave} qr={null} proveedorId={carga.sc.proveedorId} localId={o.localId} pdvId={o.pdvId} onCerrar={atras}/>
                                : <GastoMovil key={carga.sc.clave} pdvId={o.pdvId} inicial={{ conceptoCodigo: carga.sc.conceptoCodigo, periodo: carga.mes, importe: carga.sc.ultimoTotal }} onCerrar={atras}/>;
                        })()
                            : carga && "gasto" in carga ? <GastoMovil key={actual.pdvId} pdvId={actual.pdvId} onCerrar={atras}/>
                                : carga ? <FacturaMovil key={JSON.stringify(carga.qr)} qr={carga.qr} localId={actual.localId} pdvId={actual.pdvId} onCerrar={atras}/>
                                    : (<div className="flex flex-col gap-3">
              <input ref={fotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void conFoto(e.target.files?.[0])}/>
              <BotonGrande cls="bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" icono={<Camera className="size-6"/>} titulo={leyendo ? "Leyendo el QR…" : "Factura con foto"} sub="Sacale foto al QR de la factura: se completa proveedor, número, fecha y total." onClick={() => fotoRef.current?.click()}/>
              {errorQr && <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[13px] text-amber-800">{errorQr}</div>}
              <BotonGrande cls="bg-zinc-100 dark:bg-zinc-800" icono={<PenLine className="size-6"/>} titulo="Factura a mano" sub="Sin foto: proveedor, número, fecha e importes." onClick={() => setCarga({ qr: null })}/>
              <BotonGrande cls="bg-[#5BC2EA]/25" icono={<Receipt className="size-6"/>} titulo="Ticket / gasto" sub="Gasto vario: período, concepto e importe. Pagado o impago." onClick={() => setCarga({ gasto: true })}/>
              <p className="mt-2 text-[12px] text-zinc-500">La foto se lee en el celular y no se guarda: solo se usa para leer el QR.</p>
            </div>)}
      </main>
      <ModulosDrawer open={modulos} onClose={() => setModulos(false)}/>
      {eligiendo && <ElegirPdvs locales={locales ?? []} inicial={elegidos.map((p) => p.pdvId)} onListo={guardarSeleccion} onCerrar={() => setEligiendo(false)}
          negocios={negocios} negocioId={negocioId} negociosVer={negIds} onNegocio={alternarNegocio}/>}

      {createPortal(<div className="gestion-tw"><nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pb-[env(safe-area-inset-bottom)]">
        {[["inicio", Home, "Inicio"], ["cargar", Plus, "Cargar"], ["impagas", CircleDot, "Impagas"], ["sincarga", ClipboardList, "Sin carga"]].map(([k, Icono, t]) => (<button key={k} type="button" onClick={() => { if (k === "sincarga")
            setMesSc(null); if (k === "inicio" && tab === "inicio")
            setReinicio((n) => n + 1); ir(k, null); }} className={cn("flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px]", tab === k ? "font-bold text-zinc-900 dark:text-white" : "text-zinc-500")}>
            <Icono className="size-5"/>{t}
          </button>))}
      </nav></div>, document.body)}
    </div>);
}
function BotonGrande({ cls, icono, titulo, sub, onClick, deshabilitado }) {
    return (<button type="button" disabled={deshabilitado} onClick={onClick} className={cn("flex items-center gap-4 rounded-2xl p-4 text-left disabled:cursor-not-allowed", cls)}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/20">{icono}</span>
      <span><b className="block text-[16px]">{titulo}</b><span className="text-[13px] opacity-80">{sub}</span></span>
    </button>);
}
// Objetivos por rubro de varios PDV (/m/gastos-estacional): se suman lo normal, el objetivo y el aguinaldo;
// el índice se recalcula sobre lo sumado (cada PDV aporta lo suyo). null de un PDV = sin historia.
function sumarEstacional(listas) {
    const m = new Map();
    for (const l of listas) for (const o of l ?? []) {
        const k = o.rubro.trim().toLowerCase();
        const a = m.get(k) ?? { rubro: o.rubro, objetivo: 0, base: 0, indice: 1, ref: null, sac: null, manda: "historia" };
        a.objetivo += o.objetivo; a.base += o.base;
        if (o.ref && !a.ref) a.ref = o.ref;
        if (o.sac) { a.sac = { monto: (a.sac?.monto ?? 0) + o.sac.monto, cargas: (a.sac?.cargas ?? 0) + o.sac.cargas }; if (o.manda === "piso") a.manda = "piso"; }
        m.set(k, a);
    }
    for (const a of m.values()) a.indice = a.base > 0 && a.manda !== "piso" ? a.objetivo / a.base : 1;
    return listas.every((l) => !l) ? undefined : [...m.values()];
}
const $m = (n) => `$ ${(n / 1e6).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
const pc = (x) => (x == null ? "—" : `${(x * 100).toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
// Datos de un mes para Inicio y para la evolución de Gastos (Diego 28/11/2026): un solo cálculo del
// modo (proyección / real + sin cargar / real) y de los gastos por rubro, así las dos pantallas dan igual.
function useMesGastos(sel, ym) {
    const clave = `${ym.anio}-${String(ym.mes).padStart(2, "0")}`;
    // Cada consulta va por PDV y se suma (varios PDV juntos, Diego 29/10).
    const url = (s, a, m) => `/api/m/resumen?localId=${s.localId}&pdvId=${s.pdvId}&anio=${a}&mes=${m}`;
    const res = useMulti(sel, (s) => ["m-resumen", s.localId, s.pdvId, ym.anio, ym.mes], (s) => url(s, ym.anio, ym.mes));
    const data = res.list ? sumarResumen(res.list) : undefined;
    const isLoading = res.isLoading;
    const prs = useMulti(sel, (s) => ["proyeccion-ingresos", ym.anio, s.localId, s.pdvId], (s) => `/api/dashboard/proyeccion?year=${ym.anio}&localId=${s.localId}&pdvId=${s.pdvId}`, 5 * 60_000).list;
    const prSum = prs ? sumarProyeccion(prs.map((x) => x.proyeccion)) : null;
    const proy = prSum && prSum.anio === ym.anio && prSum.mes === ym.mes ? prSum : null;
    const scs = useMulti(sel, (s) => ["sin-carga", s.pdvId], (s) => `/api/sin-carga?pdvId=${s.pdvId}`, 60_000).list;
    // Cada gasto sin cargar sabe de qué PDV es (para «Este mes no» desde el desglose por rubro).
    const sc = scs ? unirSinCarga(scs.map((r, i) => ({ ...r, meses: r.meses.map((m) => ({ ...m, items: m.items.map((x) => ({ ...x, pdvId: sel[i]?.pdvId })) })) }))) : undefined;
    const scActual = sc?.meses.find((m) => m.mes === clave) ?? sc?.meses[0]; // el mes que se mira (Diego 28/10)
    const scActualTot = scActual ? totales(scActual.items, false) : null;
    const scMes = sc?.meses.find((m) => m.mes === clave);
    // Los 3 meses anteriores: el anterior para los chips; los tres para el promedio por rubro de la proyección.
    const previos = [1, 2, 3].map((k) => { const t = ym.anio * 12 + (ym.mes - 1) - k; return { anio: Math.floor(t / 12), mes: (t % 12) + 1 }; });
    const h1l = useMulti(sel, (s) => ["m-resumen", s.localId, s.pdvId, previos[0].anio, previos[0].mes], (s) => url(s, previos[0].anio, previos[0].mes)).list;
    const h2l = useMulti(sel, (s) => ["m-resumen", s.localId, s.pdvId, previos[1].anio, previos[1].mes], (s) => (proy ? url(s, previos[1].anio, previos[1].mes) : null)).list;
    const h3l = useMulti(sel, (s) => ["m-resumen", s.localId, s.pdvId, previos[2].anio, previos[2].mes], (s) => (proy ? url(s, previos[2].anio, previos[2].mes) : null)).list;
    const h1 = { data: h1l ? sumarResumen(h1l) : undefined };
    const historia = [h1l, h2l, h3l].map((l) => (l ? sumarResumen(l) : undefined)).filter((x) => !!x && x.ventas > 0);
    // Lo normal de cada rubro con las subas de temporada (aguinaldo…), del servidor; varios PDV se suman.
    const estl = useMulti(sel, (s) => ["m-gastos-estacional", s.localId, s.pdvId, ym.anio, ym.mes], (s) => (proy ? `/api/m/gastos-estacional?localId=${s.localId}&pdvId=${s.pdvId}&anio=${ym.anio}&mes=${ym.mes}` : null), 10 * 60_000).list;
    const objetivos = estl ? sumarEstacional(estl.map((x) => x.rubros)) : undefined;
    // Modo del mes: proyección (en curso), real + sin cargar (pasado con faltantes) o real.
    const sinCargarMes = scMes ? totales(scMes.items, true) : null;
    const vista = (() => {
        if (!data)
            return null;
        if (proy && scMes) {
            const g = proyectarGastos({ cargado: data.rubros, sinCargar: scMes.items, historia, ventasProy: proy.proyeccion, mercaderiaProy: mercaderiaProy(res.list), objetivos });
            return { modo: "proy", ventas: proy.proyeccion, rubros: g.rubros.map((r) => ({ rubro: r.rubro, total: r.total, variable: r.variable, ajuste: textoAjuste(r) })), gastosReal: data.gastos, faltan: sinCargarMes?.n ?? 0 };
        }
        if (sinCargarMes && sinCargarMes.total > 0.5) {
            const g = proyectarGastos({ cargado: data.rubros, sinCargar: scMes.items, historia: [], ventasProy: data.ventas });
            return { modo: "falta", ventas: data.ventas, rubros: g.rubros.map((r) => ({ rubro: r.rubro, total: r.total, variable: r.variable })), gastosReal: data.gastos, faltan: sinCargarMes.n, faltaTotal: sinCargarMes.total };
        }
        return { modo: "real", ventas: data.ventas, rubros: data.rubros.map((r) => ({ rubro: r.rubro, total: r.total, variable: 0 })), gastosReal: data.gastos, faltan: 0 };
    })();
    return { clave, url, res, data, isLoading, proy, sc, scActual, scActualTot, scMes, previos, h1, historia, sinCargarMes, vista };
}
// «Gastos del mes por rubro» (Inicio y, debajo del gráfico, la evolución de Gastos: Diego 28/11/2026).
// Tocando un rubro se despliega su detalle; se cierra al cambiar de mes.
function GastosRubroMes({ sel, ym, conMes = false }) {
    const { clave, vista, scMes } = useMesGastos(sel, ym);
    const [abiertoEn, setAbiertoEn] = useState(null);
    const abierto = abiertoEn?.clave === clave ? abiertoEn.rubro : null;
    const proyectado = vista && vista.modo !== "real";
    const pctIng = (n) => (vista && vista.ventas > 0 ? pc(n / vista.ventas) : "—");
    return (<div className="mt-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-4">
        <div className="flex items-baseline justify-between gap-3"><b>{conMes ? `Gastos de ${MESES[ym.mes - 1].toLowerCase()} por rubro` : "Gastos del mes por rubro"}{vista?.modo === "proy" ? " · proyectado" : vista?.modo === "falta" ? " · con lo sin cargar" : ""}</b><span className="shrink-0 whitespace-nowrap text-[11.5px] text-zinc-500">% ing</span></div>
        {!vista && <p className="pt-2 text-[13px] text-zinc-500">Cargando…</p>}
        {[...(vista?.rubros ?? [])].sort((a, b) => b.total - a.total).map((r) => (<RubroMes key={r.rubro} rubro={r.rubro} total={r.total} estimado={r.variable} ajuste={r.ajuste} proyectado={!!proyectado} pctIng={pctIng} abierto={abierto === r.rubro} onToggle={() => setAbiertoEn(abierto === r.rubro ? null : { clave, rubro: r.rubro })} detalle={{ sel, anio: ym.anio, mes: ym.mes }} sinCargar={vista?.modo !== "real" ? (scMes?.items ?? []) : []} mesSc={clave}/>))}
        {vista && !vista.rubros.length && <p className="pt-2 text-[13px] text-zinc-500">Sin gastos en el mes.</p>}
      </div>);
}
// Inicio v2 (Diego 28/10/2026, mock_inicio_v2): sin switch. El mes en curso se proyecta solo;
// un mes pasado es real, y si le quedó algo sin cargar se suma (cartel ámbar). Resultado con
// rentabilidad, chips Food cost · Personal · Mix vs el mes anterior, promedio mensual del año,
// deuda y sin carga en una línea, y deslizar en cualquier parte cambia de mes.
function Inicio({ sel, irImpagas, irSinCarga, reinicio = 0, locales: localesFc }) {
    // El primero, para lo que es de un PDV (la fecha de actualización).
    const { localId, pdvId } = sel[0];
    const fcGen = useFoodCostGeneral(alcanceFoodCost(sel, localesFc));
    const ahora = new Date();
    const [ym, setYm] = useState({ anio: ahora.getFullYear(), mes: ahora.getMonth() + 1 });
    const mover = (d) => setYm((x) => { let m = x.mes + d, a = x.anio; if (m < 1) {
        m = 12;
        a--;
    } if (m > 12) {
        m = 1;
        a++;
    } return { anio: a, mes: m }; });
    const clave = `${ym.anio}-${String(ym.mes).padStart(2, "0")}`;
    const { url, res, data, isLoading, proy, sc, scActual, scActualTot, scMes, previos, h1, vista } = useMesGastos(sel, ym);
    const imps = useMulti(sel, (s) => ["impagas", s.pdvId, null], (s) => `/api/impagas?pdvId=${s.pdvId}`).list;
    const anuales = useMulti(sel, (s) => ["m-anual", s.localId, s.pdvId, ym.anio], (s) => `/api/m/anual?localId=${s.localId}&pdvId=${s.pdvId}&anio=${ym.anio}`, 10 * 60_000).list;
    const anual = anuales ? sumarAnual(anuales) : undefined;
    // Food cost = el KPI «General» de Artículos tal como está configurado (Diego 23/11/2026: «que tome el
    // que se configura general»). Mix = ese food cost + personal. Con varios negocios juntos, el de siempre.
    const conFc = (i, anio, mes, proy) => {
        const r = fcGen?.get(`${anio}-${String(mes).padStart(2, "0")}`);
        const fc = r ? (proy && r.proyPct != null ? r.proyPct : r.pct) : null;
        return !i || fc == null ? i : { ...i, foodCost: fc, mix: fc + (i.personal ?? 0) };
    };
    const ind = vista ? conFc(indicadores(vista.ventas, vista.rubros), ym.anio, ym.mes, vista.modo === "proy") : null;
    const indAnt = h1.data ? conFc(indicadores(h1.data.ventas, h1.data.rubros), previos[0].anio, previos[0].mes, false) : null;
    const mesAnt = MESES[previos[0].mes - 1].slice(0, 3).toLowerCase();
    // Promedio mensual del año: meses cerrados (antes del mes en curso).
    const hoyClave = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}`;
    const cerrados = (anual?.meses ?? []).filter((m) => `${ym.anio}-${String(m.mes).padStart(2, "0")}` < hoyClave);
    const prom = promedioMensual(cerrados);
    const conVentas = cerrados.filter((m) => m.ventas > 0);
    const deuda = useMemo(() => {
        if (!imps)
            return null;
        const impagas = imps.flatMap((imp) => separar(imp.data).impagas);
        return { saldo: impagas.reduce((s, f) => s + saldo(f), 0), n: impagas.length };
    }, [imps]);
    // Deslizar en cualquier parte: ← mes siguiente · → mes anterior.
    const toque = useRef(null);
    const pctIng = (n) => (ind && ind.ventas > 0 ? pc(n / ind.ventas) : "—");
    const proyectado = vista && vista.modo !== "real";
    // Evolución del indicador al tocar su tarjeta (Diego 29/10: Food cost / Personal / Mix, y después todas).
    const [evolucion, setEvolucion] = useState(null);
    useEffect(() => { setEvolucion(null); }, [reinicio]);
    useEffect(() => { try { window.scrollTo(0, 0); } catch { /* sin scroll */ } }, [evolucion]);
    // La evolución (Ventas, Gastos, …) se muestra dentro de la app, con el mismo header (color del
    // negocio, selector de negocio) y la barra de abajo (Diego 09/11/2026: «no quiero que navegar
    // cambie el header»). Antes era una capa que tapaba todo.
    if (evolucion)
        return <Evolucion clave={evolucion} sel={sel} fcGen={fcGen} hasta={ym} anualActual={anual?.meses ?? []} actual={vista && vista.modo !== "real" ? { valor: ind?.[evolucion] ?? null, ventas: ind?.ventas ?? null, proyectado: vista.modo === "proy" } : null} onClose={() => setEvolucion(null)}/>;
    return (<div className="touch-pan-y" onTouchStart={(e) => { const t = e.touches[0]; toque.current = { x: t.clientX, y: t.clientY }; }} onTouchEnd={(e) => {
            const s = toque.current;
            toque.current = null;
            if (!s)
                return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s.x, dy = t.clientY - s.y;
            if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5)
                mover(dx < 0 ? 1 : -1);
        }}>
      <Actualizado localId={localId} pdvId={pdvId}/>
      {/* Selector de mes fijo debajo del encabezado al scrollear (Diego 29/10). */}
      <div className="sticky top-[56px] z-10 -mx-4 mb-2 flex items-center gap-2 bg-white/95 dark:bg-zinc-950/95 px-4 py-1.5 backdrop-blur">
        <button type="button" onClick={() => mover(-1)} className="size-10 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center"><ChevronLeft className="size-5"/></button>
        <div className="flex-1 text-center font-bold">{MESES[ym.mes - 1]} {ym.anio}</div>
        <button type="button" onClick={() => mover(1)} className="size-10 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center"><ChevronRight className="size-5"/></button>
      </div>
      {vista?.modo === "proy" && proy && (<div className="mb-2.5 text-center"><span className="rounded-full bg-sky-50 dark:bg-sky-950/50 px-3 py-1 text-[11.5px] font-bold text-sky-700 dark:text-sky-300">PROYECCIÓN al cierre · faltan {proy.diasRestantes} día{proy.diasRestantes === 1 ? "" : "s"}</span></div>)}
      {vista?.modo === "falta" && (<div className="mb-2.5 text-center"><button type="button" onClick={() => irSinCarga(clave)} className="rounded-full bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-[11.5px] font-bold text-amber-700">REAL + {$m(vista.faltaTotal ?? 0)} sin cargar ›</button></div>)}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Todas las tarjetas abren su evolución (Diego 29/10/2026). */}
        <Kpi t="Ventas" v={isLoading || !vista ? "…" : $(vista.ventas)} proy={vista?.modo === "proy"} onClick={() => setEvolucion("ventas")} sub={vista?.modo === "proy" && proy ? `real ${$m(proy.facturado)}${proy.backtest ? ` · ±${Math.round(proy.backtest.errorMetodo * 100)}%` : ""}` : undefined}/>
        <Kpi t="Gastos" v={isLoading || !ind ? "…" : $(ind.gastos)} proy={!!proyectado} onClick={() => setEvolucion("gastos")} sub={proyectado && vista ? `real ${$m(vista.gastosReal)}` : undefined}/>
        <div className="col-span-2 flex items-baseline rounded-2xl border border-zinc-200 dark:border-zinc-700">
          <button type="button" onClick={() => setEvolucion("resultado")} className="flex-1 rounded-l-2xl px-3 py-2.5 text-left active:bg-zinc-50 dark:active:bg-zinc-800"><div className="text-[11.5px] text-zinc-500">Resultado</div>
            <b className={cn("text-[17px] tabular-nums", ind && (ind.resultado >= 0 ? "text-emerald-700" : "text-red-600"))}>{ind ? $(ind.resultado) : "…"}</b></button>
          <button type="button" onClick={() => setEvolucion("rentabilidad")} className="flex-1 rounded-r-2xl px-3 py-2.5 text-right active:bg-zinc-50 dark:active:bg-zinc-800"><div className="text-[11.5px] text-zinc-500">Rentabilidad</div>
            <b className={cn("text-[17px] tabular-nums", ind?.rentabilidad != null && (ind.rentabilidad >= 0 ? "text-emerald-700" : "text-red-600"))}>{pc(ind?.rentabilidad ?? null)}</b></button>
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {[["Food cost", "foodCost"], ["Personal", "personal"], ["Mix", "mix"]].map(([t, k], i) => {
            const d = difPp(ind?.[k] ?? null, indAnt?.[k] ?? null);
            return (<button type="button" key={k} onClick={() => setEvolucion(k)} className="rounded-2xl border border-zinc-200 dark:border-zinc-700 px-2.5 py-2 text-left active:bg-zinc-50">
              <div className="text-[11px] text-zinc-500">{t}</div>
              <b className="block text-[16px] tabular-nums">{pc(ind?.[k] ?? null)}</b>
              {d != null && Math.abs(d) >= 0.05 && (<div className={cn("text-[11px] font-bold leading-snug", d < 0 ? "text-emerald-700" : "text-red-600")}>
                  {d < 0 ? "▼" : "▲"} {Math.abs(d).toLocaleString("es-AR", { maximumFractionDigits: 1 })} pp{i === 0 ? ` vs ${mesAnt}` : ""}
                  {/* Cuánto es en plata (Diego 28/10): los puntos de diferencia sobre las ventas de este mes. */}
                  {ind && ind.ventas > 0 && <span className="block font-semibold">{d < 0 ? `ahorro ${$m(Math.abs(d) / 100 * ind.ventas)}` : `${$m(d / 100 * ind.ventas)} de más`}</span>}
                </div>)}
            </button>);
        })}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={irImpagas} className="rounded-2xl border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 text-left">
          <div className="flex justify-between text-[11.5px] text-zinc-500"><span>Deuda proveedores</span><span className="text-sky-700">›</span></div>
          <b className="block text-[17px] tabular-nums">{deuda ? $m(deuda.saldo) : "…"}</b>
          {deuda && <div className="text-[11px] text-zinc-500">{deuda.n} impaga{deuda.n === 1 ? "" : "s"}</div>}
        </button>
        <button type="button" onClick={() => irSinCarga(scActual?.mes ?? null)} className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 px-3 py-2.5 text-left">
          <div className="flex justify-between text-[11.5px] text-zinc-500"><span>Sin carga{scActual ? ` · ${MESES[Number(scActual.mes.slice(5)) - 1].slice(0, 3).toLowerCase()}` : ""}</span><span className="text-sky-700">›</span></div>
          <b className="block text-[17px] tabular-nums">{scActualTot ? $m(scActualTot.total) : "…"}</b>
          {scActualTot && <div className="text-[11px] text-zinc-500">{scActualTot.n ? `${scActualTot.n} gasto${scActualTot.n === 1 ? "" : "s"}` : "todo cargado"}</div>}
        </button>
      </div>
      {prom && (<div className="mt-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 text-[13px]">
          <b className="text-[13.5px]">Promedio mensual {ym.anio}</b>{" "}
          <span className="text-zinc-400">({MESES[conVentas[0].mes - 1].slice(0, 3).toLowerCase()}–{MESES[conVentas[conVentas.length - 1].mes - 1].slice(0, 3).toLowerCase()})</span>
          <div className="mt-1 flex justify-between"><span>Ventas</span><b className="tabular-nums">{$m(prom.ventas)}</b></div>
          <div className="flex justify-between"><span>Gastos</span><b className="tabular-nums">{$m(prom.gastos)}</b></div>
          <div className="flex justify-between"><span>Resultado · rentabilidad</span><b className="tabular-nums">{$m(prom.resultado)} · {pc(prom.rentabilidad)}</b></div>
          <div className="flex justify-between"><span>Food cost · Personal · Mix</span><b className="tabular-nums">{pc(prom.foodCost)} · {pc(prom.personal)} · {pc(prom.mix)}</b></div>
        </div>)}
      <GastosRubroMes sel={sel} ym={ym}/>
      <p className="mt-2 text-center text-[11.5px] text-zinc-400">← deslizá para cambiar de mes →</p>
      <Link to="/gestion?completa=1" className="mt-3 block text-center text-[13px] text-sky-700 underline">Abrir el Panel completo</Link>
    </div>);
}
// Evolución de un indicador (Diego 29/10/2026, mockup_celu_pdvs_indicadores): barras de los últimos
// 3 / 6 / 9 / 12 meses hasta el que se mira y la diferencia contra el mes anterior (puntos en los %,
// variación % en la plata). Verde/rojo según hacia dónde conviene que vaya.
const plataCorta = (n, dec = 1) => {
    const a = Math.abs(n), sg = n < 0 ? "-" : "";
    if (a >= 1e6)
        return `${sg}${(a / 1e6).toLocaleString("es-AR", { maximumFractionDigits: a >= 1e8 ? 0 : dec })}M`;
    return `${sg}${Math.round(a / 1e3).toLocaleString("es-AR")}k`;
};
// Barra de los gráficos del celular (Diego 23/11/2026): la proyección se distingue del real. La parte
// proyectada va rayada y con borde punteado; adentro, la parte maciza es lo real a hoy, con su valor
// si entra. Sin real conocido (indicadores en %), toda la barra va rayada.
const AZUL = "#5BC2EA", AZUL_ELEGIDO = "#0369a1";
// Línea punteada del promedio de los meses/años cerrados (Diego 27/11/2026: «una línea que marque el
// promedio en todos esos gráficos»). bottom = mismo alto que tendría una barra con ese valor.
function LineaPromedio({ bottom }) {
  return <div className="pointer-events-none absolute inset-x-0 z-[5] border-t-2 border-dashed border-zinc-700/80 dark:border-zinc-200/80" style={{ bottom }}/>;
}
// Promedio sin los casos extremadamente bajos (Diego 11/12/2026: «una pandemia como la de 2020 no
// debería contar»): queda afuera lo que está por debajo del 60 % de la mediana. Solo con 4 o más valores
// (con menos, la mediana no dice qué es «normal») y solo en importes y cantidades, no en porcentajes.
function promedioSinBajos(items, aplicar = true) {
  const vs = items.map((x) => x.valor);
  if (vs.length < 2) return null;
  let usados = items, fuera = [];
  if (aplicar && vs.length >= 4 && vs.every((v) => v > 0)) {
    const o = [...vs].sort((a, b) => a - b);
    const med = o.length % 2 ? o[(o.length - 1) / 2] : (o[o.length / 2 - 1] + o[o.length / 2]) / 2;
    usados = items.filter((x) => x.valor >= med * 0.6);
    fuera = items.filter((x) => x.valor < med * 0.6).map((x) => x.etiqueta);
  }
  return { prom: usados.reduce((a, x) => a + x.valor, 0) / usados.length, n: usados.length, fuera };
}
const sinBajosTxt = (fuera) => (fuera.length ? ` (sin ${fuera.join(", ")}: muy ${fuera.length === 1 ? "bajo" : "bajos"})` : "");

function LeyendaPromedio({ texto, de }) {
  return (<p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11.5px] text-zinc-600 dark:text-zinc-300">
      <span className="inline-block w-5 border-t-2 border-dashed border-zinc-700/80 dark:border-zinc-200/80"/>
      promedio {de}: <b className="tabular-nums">{texto}</b>
    </p>);
}

function Barra({ alto, proyectada, real, valor, elegido, negativo, etiquetaReal, etiquetaFalta }) {
    if (!proyectada) return <div className="w-full rounded-t-md" style={{ height: alto, background: negativo ? "#f87171" : elegido ? AZUL_ELEGIDO : AZUL }}/>;
    const color = elegido ? AZUL_ELEGIDO : AZUL;
    const pct = real != null && valor > 0 ? Math.max(0, Math.min(100, (real / valor) * 100)) : 0;
    return (<div className="relative w-full overflow-hidden rounded-t-md" style={{ height: alto, border: `1.5px dashed ${color}`, borderBottom: 0,
        background: `repeating-linear-gradient(135deg, ${color}33 0 5px, ${color}14 5px 10px)` }}>
        {/* Lo que falta facturar hasta la proyección (Diego 23/11/2026), arriba en la parte rayada. */}
        {etiquetaFalta && pct > 0 && pct < 85 && <span className="absolute inset-x-0 top-0.5 whitespace-nowrap text-center text-[9px] font-semibold tabular-nums" style={{ color: elegido ? AZUL_ELEGIDO : "#0369a1" }}>{etiquetaFalta}</span>}
        {pct > 0 && <div className="absolute inset-x-0 bottom-0 flex items-start justify-center overflow-hidden" style={{ height: `${pct}%`, background: color }}>
            {etiquetaReal && <span className="whitespace-nowrap pt-0.5 text-[9px] font-semibold tabular-nums text-white">{etiquetaReal}</span>}
          </div>}
      </div>);
}
// Cantidades (tickets, cubiertos): con muchas barras, en miles para que entren.
const cantCorta = (v, corta) => (corta && Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })}k` : Math.round(v).toLocaleString("es-AR"));
const UNIDADES = [{ k: "pesos", t: "$" }, { k: "tickets", t: "Tickets" }, { k: "cubiertos", t: "Cubiertos" }];
function Evolucion({ clave, sel, fcGen = null, hasta, anualActual, actual, onClose }) {
    const [n, setN] = useState(6);
    // Ventas en $, tickets o cubiertos (Diego 23/11/2026): el mismo gráfico, cambia la unidad.
    const [unidad, setUnidad] = useState("pesos");
    // Un solo gráfico que cambia de vista (Diego 23/11/2026): mes a mes, un mes año por año, o el año.
    const [vista, setVista] = useState("mes");
    const [mesH, setMesH] = useState(hasta.mes);
    // Ventas: debajo del gráfico va el detalle de un día o de un mes (Diego 08/11/2026).
    const esVentas = clave === "ventas";
    // Gastos: debajo del gráfico, el desglose por rubro del mes que se toca (Diego 28/11/2026).
    const esGastos = clave === "gastos";
    const [mesG, setMesG] = useState({ anio: hasta.anio, mes: hasta.mes });
    const tocable = esVentas || esGastos;
    const [periodo, setPeriodo] = useState({ modo: "dia", dia: null, mes: null });
    const ymDe = (x) => `${x.anio}-${String(x.mes).padStart(2, "0")}`;
    // ‹ › para ir a años anteriores (Diego 13/12/2026: «¿cómo cambio de año?»): la ventana de n meses se
    // corre de a n meses para atrás. corr = cuántos meses antes del mes actual termina la ventana.
    const [corr, setCorr] = useState(0);
    const tFin = hasta.anio * 12 + hasta.mes - 1 - corr;
    const fin = { anio: Math.floor(tFin / 12), mes: (tFin % 12) + 1 };
    // Años que toca la ventana (con el mes de antes del primero, para su diferencia): a lo sumo dos.
    const anioIni = Math.floor((tFin - n) / 12);
    const otroAnio = (a) => (a !== hasta.anio ? a : null);
    const aA = otroAnio(fin.anio), aB = anioIni !== fin.anio ? otroAnio(anioIni) : null;
    const urlAnual = (a) => (s) => (a != null ? `/api/m/anual?localId=${s.localId}&pdvId=${s.pdvId}&anio=${a}` : null);
    const qA = useMulti(sel, (s) => ["m-anual", s.localId, s.pdvId, aA], urlAnual(aA), 10 * 60_000).list;
    const qB = useMulti(sel, (s) => ["m-anual", s.localId, s.pdvId, aB], urlAnual(aB), 10 * 60_000).list;
    const delAnio = (a, q) => (a == null || !q ? [] : sumarAnual(q).meses.map((m) => ({ ...m, anio: a })));
    const todosMeses = [...delAnio(aB, qB), ...delAnio(aA, qA), ...anualActual.map((m) => ({ ...m, anio: hasta.anio }))];
    const cargandoAnio = (aA != null && !qA) || (aB != null && !qB);
    // Sin cubiertos cargados en el POS no se ofrece verlos.
    const hayCubiertos = esVentas && todosMeses.some((m) => (m.cubiertos ?? 0) > 0);
    const u = esVentas && (unidad === "tickets" || (unidad === "cubiertos" && hayCubiertos)) ? unidad : "pesos";
    const cant = u !== "pesos";
    // En unidades, el mes proyectado se estima con la misma proporción que las ventas.
    const delMes = anualActual.find((m) => m.mes === hasta.mes);
    // Proyección del mes en curso para el detalle de abajo: la MISMA que la barra (Guía 27/11/2026).
    const proyMes = actual?.proyectado && delMes?.ventas > 0 && actual.valor != null
        ? { mes: `${hasta.anio}-${String(hasta.mes).padStart(2, "0")}`, factor: actual.valor / delMes.ventas } : null;
    const actualU = !cant || !actual ? actual
        : { ...actual, valor: actual.proyectado && delMes?.ventas > 0 && actual.valor != null ? (delMes[u] ?? 0) * (actual.valor / delMes.ventas) : delMes?.[u] ?? null };
    const serie = serieIndicador({
        meses: cant ? todosMeses.map((m) => ({ ...m, ventas: m[u] ?? 0 })) : todosMeses,
        clave, hasta: fin, n, actual: corr === 0 ? actualU : null,
        // Food cost y Mix con el KPI General (los mismos que Artículos), si es un solo negocio.
        foodCostDe: cant || !fcGen ? null : (anio, mes) => fcGen.get(`${anio}-${String(mes).padStart(2, "0")}`)?.pct ?? null,
    });
    const info = INFO_INDICADOR[clave];
    const plata = info.tipo === "plata" && !cant;
    // Lo real del mes en curso (para marcarlo adentro de la barra proyectada): solo en importes y cantidades.
    const realDelMes = !esVentas || !delMes ? null : cant ? delMes[u] ?? null : clave === "ventas" ? delMes.ventas : null;
    const unidadDif = plata || cant ? "%" : " pp";
    const vals = serie.map((x) => x.valor).filter((v) => v != null);
    const min = vals.length ? Math.min(...vals) : 0, max = vals.length ? Math.max(...vals) : 1;
    // La barra más baja queda en 40%: se ven las diferencias sin exagerarlas.
    const alto = (v) => 40 + (max > min ? ((v - min) / (max - min)) * 60 : 40);
    const mesCorto = (m) => MESES[m - 1].slice(0, 3).toLowerCase();
    const tIni = tFin - n + 1;
    const ini = { anio: Math.floor(tIni / 12), mes: (tIni % 12) + 1 };
    const rango = ini.mes === 1 && fin.mes === 12 && ini.anio === fin.anio ? String(fin.anio)
      : ini.anio === fin.anio ? `${mesCorto(ini.mes)}–${mesCorto(fin.mes)} ${fin.anio}`
      : `${mesCorto(ini.mes)} ${String(ini.anio).slice(2)}–${mesCorto(fin.mes)} ${String(fin.anio).slice(2)}`;
    // Para atrás mientras la ventana anterior tenga algún mes con datos (o se esté cargando).
    const hayAntes = cargandoAnio || serie.some((x) => x.valor != null);
    // Promedio de los meses cerrados que se ven (sin el proyectado). Acá no se sacan los bajos: mes a mes,
    // un enero flojo es temporada, no un caso raro (eso se ve año contra año, en los históricos).
    const pSerie = promedioSinBajos(serie.filter((x) => x.valor != null && !x.proyectado).map((x) => ({ valor: x.valor, etiqueta: `${mesCorto(x.mes)} ${String(x.anio).slice(2)}` })), false);
    const promSerie = pSerie?.prom ?? null;
    return (<div className="-mx-4 -mt-3 bg-white dark:bg-zinc-950" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
      <div className="sticky z-10 flex items-center gap-2 border-b border-zinc-100 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 px-4 py-3 backdrop-blur" style={{ top: 56 }}>
        <button type="button" onClick={onClose} aria-label="Volver" className="-ml-2 flex items-center text-sky-700"><ChevronLeft className="size-6"/></button>
        <b className="text-[19px]">{info.titulo}</b>
        <span className="ml-auto text-[12px] text-zinc-500">hasta {MESES[(vista === "mes" ? fin : hasta).mes - 1]} {(vista === "mes" ? fin : hasta).anio}</span>
      </div>
      <div className="px-4 pt-3 pb-10">
        {esVentas && <div className="mb-2 flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
            {[{ k: "mes", t: "Mes a mes" }, { k: "hist", t: `${MESES[mesH - 1].slice(0, 3)} histórico` }, { k: "anual", t: "Anual histórico" }].map((x) => (<button key={x.k} type="button" onClick={() => setVista(x.k)} className={cn("min-h-[36px] min-w-0 flex-1 truncate rounded-lg px-2 py-1 text-[13px] font-semibold", vista === x.k ? "bg-white dark:bg-zinc-700 shadow-sm" : "text-zinc-500")}>{x.t}</button>))}
          </div>}
        <div className="flex flex-wrap gap-2">
          {esVentas && <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
            {UNIDADES.filter((x) => x.k !== "cubiertos" || hayCubiertos).map((x) => (<button key={x.k} type="button" onClick={() => setUnidad(x.k)} className={cn("min-h-[36px] rounded-lg px-3 py-1 text-[13px] font-semibold", u === x.k ? "bg-white dark:bg-zinc-700 shadow-sm" : "text-zinc-500")}>{x.t}</button>))}
          </div>}
          {vista === "hist" && <div className="inline-flex items-center rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
            <button type="button" aria-label="Mes anterior" onClick={() => setMesH(mesH === 1 ? 12 : mesH - 1)} className="flex min-h-[36px] w-9 items-center justify-center rounded-lg text-zinc-600"><ChevronLeft className="size-5"/></button>
            <span className="w-24 text-center text-[13px] font-semibold">{MESES[mesH - 1]}</span>
            <button type="button" aria-label="Mes siguiente" onClick={() => setMesH(mesH === 12 ? 1 : mesH + 1)} className="flex min-h-[36px] w-9 items-center justify-center rounded-lg text-zinc-600"><ChevronRight className="size-5"/></button>
          </div>}
          {vista === "mes" && <div className="inline-flex rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
            {[3, 6, 9, 12].map((k) => (<button key={k} type="button" onClick={() => { setN(k); setCorr(0); }} className={cn("min-h-[36px] rounded-lg px-3 py-1 text-[13px] font-semibold", n === k ? "bg-white dark:bg-zinc-700 shadow-sm" : "text-zinc-500")}>{k}</button>))}
            <span className="self-center px-2 text-[12px] text-zinc-500">meses</span>
          </div>}
          {vista === "mes" && <div className="inline-flex items-center rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1">
            <button type="button" aria-label="Meses anteriores" disabled={!hayAntes} onClick={() => setCorr(corr + n)} className="flex min-h-[36px] w-9 items-center justify-center rounded-lg text-zinc-600 disabled:opacity-30"><ChevronLeft className="size-5"/></button>
            <span className="min-w-[88px] whitespace-nowrap px-1 text-center text-[13px] font-semibold tabular-nums">{rango}</span>
            <button type="button" aria-label="Meses siguientes" disabled={corr === 0} onClick={() => setCorr(Math.max(0, corr - n))} className="flex min-h-[36px] w-9 items-center justify-center rounded-lg text-zinc-600 disabled:opacity-30"><ChevronRight className="size-5"/></button>
          </div>}
        </div>
        {vista !== "mes" && <Historico sel={sel} modo={vista} mes={mesH} hasta={hasta} unidad={u} proy={actual?.proyectado && actual.valor != null ? actual.valor : null} setPeriodo={setPeriodo} detalle={<DetalleVentas sel={sel} periodo={periodo} setPeriodo={setPeriodo} proy={proyMes}/>}/>}
        {vista === "mes" && <>
        <div className="relative mt-5 flex h-44 items-end gap-1.5 border-b border-zinc-200 dark:border-zinc-700">
          {promSerie != null && <LineaPromedio bottom={`${alto(promSerie) * 0.8}%`}/>}
          {serie.map((x) => {
            const elegido = (esVentas && periodo.modo === "mes" && periodo.mes === ymDe(x)) || (esGastos && ymDe(mesG) === ymDe(x));
            return (<div key={`${x.anio}-${x.mes}`} className={cn("flex h-full min-w-0 flex-1 flex-col items-center justify-end", tocable && x.valor != null && "cursor-pointer")}
              onClick={x.valor == null ? undefined : esVentas ? () => setPeriodo({ modo: "mes", dia: null, mes: ymDe(x) }) : esGastos ? () => setMesG({ anio: x.anio, mes: x.mes }) : undefined}>
              {x.valor != null && <span className="relative z-[6] mb-0.5 whitespace-nowrap rounded bg-white/85 dark:bg-zinc-950/85 px-0.5 text-[10px] tabular-nums text-zinc-600 dark:text-zinc-300">{cant ? cantCorta(x.valor, n > 6) : plata ? plataCorta(x.valor, n > 6 ? 0 : 1) : `${(x.valor * 100).toLocaleString("es-AR", { maximumFractionDigits: n > 6 ? 0 : 1 })}%`}</span>}
              <Barra alto={x.valor != null ? `${alto(x.valor) * 0.8}%` : 0} proyectada={x.proyectado} valor={x.valor} elegido={elegido} negativo={x.valor != null && x.valor < 0}
                real={x.proyectado ? realDelMes : null} etiquetaReal={x.proyectado && realDelMes != null && n <= 6 ? (cant ? cantCorta(realDelMes, true) : plataCorta(realDelMes, 0)) : null}
                etiquetaFalta={x.proyectado && realDelMes != null && n <= 6 && x.valor > realDelMes ? `+${cant ? cantCorta(x.valor - realDelMes, true) : plataCorta(x.valor - realDelMes, 0)}` : null}/>
            </div>);
          })}
        </div>
        <div className="flex gap-1.5">
          {serie.map((x) => <span key={`${x.anio}-${x.mes}`} className={cn("min-w-0 flex-1 text-center text-[10.5px] text-zinc-500", ((esVentas && periodo.modo === "mes" && periodo.mes === ymDe(x)) || (esGastos && ymDe(mesG) === ymDe(x))) && "font-bold text-sky-700")}>{mesCorto(x.mes)}{x.proyectado ? "*" : ""}</span>)}
        </div>
        {promSerie != null && <LeyendaPromedio de={`de los ${pSerie.n} meses cerrados${sinBajosTxt(pSerie.fuera)}`} texto={cant ? cantCorta(promSerie, true) : plata ? plataCorta(promSerie, 1) : `${(promSerie * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`}/>}
        {tocable && <p className="mt-1 text-center text-[11px] text-zinc-500">tocá un mes para verlo abajo</p>}
        </>}
        {esVentas && vista === "mes" && <DetalleVentas sel={sel} periodo={periodo} setPeriodo={setPeriodo} proy={proyMes}/>}
        {esGastos && vista === "mes" && <GastosRubroMes sel={sel} ym={mesG} conMes/>}
        {vista === "mes" && <>
        <div className="mt-4">
          {[...serie].reverse().map((x) => (<div key={`${x.anio}-${x.mes}`} className="flex items-baseline gap-2 border-b border-zinc-100 dark:border-zinc-800 py-2 text-[14px]">
              <span className="flex-1">{MESES[x.mes - 1]} {x.anio !== hasta.anio ? x.anio : ""}{x.proyectado && <span className="ml-1.5 text-[11.5px] text-zinc-500">proyectado</span>}</span>
              {!plata && !cant && <span className="w-[76px] whitespace-nowrap text-right text-[12.5px] tabular-nums text-zinc-500">{x.importe == null ? "" : x.importe < 0 ? `−${$m(-x.importe)}` : $m(x.importe)}</span>}
              <b className={cn("text-right tabular-nums", plata ? "w-24" : "w-16")}>{cant ? (x.valor == null ? "—" : Math.round(x.valor).toLocaleString("es-AR")) : plata ? (x.valor == null ? "—" : $m(x.valor)) : pc(x.valor)}</b>
              <span className={cn("w-20 text-right text-[12.5px] font-bold tabular-nums", { bueno: "text-emerald-700", malo: "text-red-600", nada: "text-zinc-400" }[sentido(clave, x.dif) ?? "nada"])}>
                {x.dif == null ? "—" : Math.abs(x.dif) < 0.05 ? "=" : `${x.dif > 0 ? "▲" : "▼"} ${Math.abs(x.dif).toLocaleString("es-AR", { maximumFractionDigits: 1 })}${unidadDif}`}</span>
            </div>))}
        </div>
        <p className="mt-2 text-[11.5px] text-zinc-500">{plata || cant ? "% contra el mes anterior" : "pp = puntos contra el mes anterior"} · verde: mejora · rojo: empeora</p>
        </>}
      </div>
    </div>);
}
// Histórico de ventas (Diego 23/11/2026), una barra por año:
//  - «hist»: el mismo mes de cada año (se cambia de mes con las flechas).
//  - «anual»: del 1/1 hasta hoy de cada año, todo real, para comparar años parejos (Diego 29/11/2026:
//    el mes en curso va hasta el último día con ventas, también en los años anteriores; sin proyectar).
// El mes en curso va siempre con su proyección; tickets y cubiertos con la misma proporción. Los
// pesos van a «pesos de hoy» con el IPC del INDEC; tickets y cubiertos no se ajustan. Se pide una
// vez (todo el historial por año y mes) y cada vista se arma acá. Varios PDV: se suman.
function Historico({ sel, modo, mes, hasta, unidad, proy, setPeriodo, detalle }) {
    const [todos, setTodos] = useState(false);
    const q = useMulti(sel, (s) => ["m-historico", s.localId, s.pdvId], (s) => `/api/m/historico?localId=${s.localId}&pdvId=${s.pdvId}`, 30 * 60_000);
    if (!q.list) return q.isError ? <p className="mt-6 text-center text-[13px] text-zinc-500">No se pudo traer el histórico.</p> : <div className="mt-5 h-52 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-800"/>;
    const ipc = q.list[0]?.ipc ?? { disponible: false };
    const ajusta = unidad === "pesos" && ipc.disponible;
    // Por año y mes, sumando los PDV.
    const ym = new Map();
    for (const r of q.list)
        for (const m of r.meses) {
            const k = `${m.anio}-${m.mes}`;
            const x = ym.get(k) ?? { anio: m.anio, mes: m.mes, ventas: 0, ventasHoy: 0, tickets: 0, cubiertos: 0 };
            x.ventas += m.ventas; x.tickets += m.tickets; x.cubiertos += m.cubiertos;
            x.ventasHoy = x.ventasHoy == null || m.ventasHoy == null ? null : x.ventasHoy + m.ventasHoy;
            ym.set(k, x);
        }
    // Anual hasta hoy: el mes en curso de cada año, cortado en el mismo día (lo arma el servidor).
    const mesAct = q.list[0]?.mesActual;
    // El corte es el último día con ventas, aunque se esté mirando un mes posterior todavía vacío
    // (el 1/12 a la mañana: hasta diciembre, último día con ventas 30/11).
    const anualHoy = modo === "anual" && mesAct && mesAct.hastaDia > 0 && mesAct.anio === hasta.anio && mesAct.mes <= hasta.mes;
    const mesCorte = anualHoy ? mesAct.mes : hasta.mes;
    if (anualHoy) {
        for (const k of [...ym.keys()]) if (ym.get(k).mes === mesCorte) ym.delete(k);
        for (const r of q.list)
            for (const m of r.mesActual?.anios ?? []) {
                const k = `${m.anio}-${mesCorte}`;
                const x = ym.get(k) ?? { anio: m.anio, mes: mesCorte, ventas: 0, ventasHoy: 0, tickets: 0, cubiertos: 0 };
                x.ventas += m.ventas; x.tickets += m.tickets; x.cubiertos += m.cubiertos;
                x.ventasHoy = x.ventasHoy == null || m.ventasHoy == null ? null : x.ventasHoy + m.ventasHoy;
                ym.set(k, x);
            }
    }
    // El mes en curso, proyectado: solo «Mes a mes» y «<mes> histórico». «Anual histórico» nunca
    // proyecta (Diego 01/12/2026): si no se pudo cortar hasta el último día, va lo real del mes.
    const kAct = `${hasta.anio}-${hasta.mes}`, act = ym.get(kAct);
    const conProy = modo !== "anual" && proy != null && act && act.ventas > 0;
    if (conProy) {
        const f = proy / act.ventas;
        ym.set(kAct, { ...act, ventas: proy, ventasHoy: proy, tickets: act.tickets * f, cubiertos: act.cubiertos * f,
            real: { ventas: act.ventas, ventasHoy: act.ventas, tickets: act.tickets, cubiertos: act.cubiertos } });
    }
    const val = (m) => (unidad === "pesos" ? (ajusta ? m.ventasHoy : m.ventas) : m[unidad]);
    const anios = [...new Set([...ym.values()].map((m) => m.anio))].sort((a, b) => a - b);
    const lista = anios.map((a) => {
        const meses = [...ym.values()].filter((m) => m.anio === a && (modo === "hist" ? m.mes === mes : m.mes <= mesCorte));
        // Anual: un año solo cuenta si tiene todos los meses (si no, se compararía un año parcial).
        const completo = modo === "hist" ? meses.length === 1 : meses.length === mesCorte;
        const vs = meses.map(val);
        const valor = !completo || vs.some((v) => v == null) ? null : vs.reduce((s, v) => s + v, 0);
        const proyectado = conProy && a === hasta.anio && (modo === "anual" || mes === hasta.mes);
        // Lo real a hoy (el mes en curso sin proyectar), para marcarlo adentro de la barra.
        const real = proyectado && valor != null ? meses.reduce((s, m) => s + (val(m.real ?? m) ?? 0), 0) : null;
        return { anio: a, valor: valor != null && valor > 0 ? valor : null, proyectado, real };
    }).filter((x, i, arr) => x.valor != null || arr.slice(0, i).some((y) => y.valor != null));
    if (!lista.some((x) => x.valor != null)) return <p className="mt-6 text-center text-[13px] text-zinc-500">Todavía no hay historia para comparar.</p>;
    const vista = todos ? lista : lista.slice(-6);
    const vals = vista.map((x) => x.valor).filter((v) => v != null);
    const min = vals.length ? Math.min(...vals) : 0, max = vals.length ? Math.max(...vals) : 1;
    const alto = (v) => 40 + (max > min ? ((v - min) / (max - min)) * 60 : 40);
    const fmt = (v) => (unidad === "pesos" ? plataCorta(v, vista.length > 6 ? 0 : 1) : cantCorta(v, vista.length > 6));
    // El año en curso nunca es «cerrado» (aunque vaya todo real hasta hoy): no entra en el promedio.
    const pHist = promedioSinBajos(vista.filter((x) => x.valor != null && !x.proyectado && !(modo === "anual" && x.anio === hasta.anio)).map((x) => ({ valor: x.valor, etiqueta: String(x.anio) })));
    const promHist = pHist?.prom ?? null;
    const mc = (m) => MESES[m - 1].slice(0, 3).toLowerCase();
    const nombreIpc = (k) => `${mc(Number(k.slice(5, 7)))} ${k.slice(0, 4)}`;
    const elegido = modo === "hist" && mes > hasta.mes ? hasta.anio - 1 : hasta.anio;
    const conDif = lista.map((x, i) => { const p = lista.slice(0, i).reverse().find((y) => y.valor != null); return { ...x, dif: x.valor != null && p ? (x.valor / p.valor - 1) * 100 : null }; });
    const qProy = lista.some((x) => x.proyectado);
    return (<div className="mt-5">
        <p className="text-[12px] text-zinc-500">
          {modo === "hist" ? `${MESES[mes - 1]} de cada año` : anualHoy ? `1/1 al ${mesAct.hastaDia}/${mesCorte} de cada año · todo real` : `${hasta.mes === 1 ? "enero" : `ene–${mc(hasta.mes)}`} de cada año · todo real`}
          {qProy ? ` · ${mc(hasta.mes)} ${hasta.anio} proyectado` : ""}
          {unidad === "pesos" ? (ajusta ? ` · pesos de hoy (IPC INDEC a ${nombreIpc(ipc.hasta)})` : " · sin ajustar: no se pudo traer el IPC") : ""}
        </p>
        <div className="relative mt-4 flex h-44 items-end gap-1.5 border-b border-zinc-200 dark:border-zinc-700">
          {promHist != null && <LineaPromedio bottom={`${alto(promHist) * 0.8}%`}/>}
          {vista.map((x) => (<div key={x.anio} className={cn("flex h-full min-w-0 flex-1 flex-col items-center justify-end", modo === "hist" && x.valor != null && "cursor-pointer")}
              onClick={modo === "hist" && x.valor != null ? () => setPeriodo({ modo: "mes", dia: null, mes: `${x.anio}-${String(mes).padStart(2, "0")}` }) : undefined}>
              <span className="relative z-[6] mb-0.5 whitespace-nowrap rounded bg-white/85 dark:bg-zinc-950/85 px-0.5 text-[10px] tabular-nums text-zinc-600 dark:text-zinc-300">{x.valor != null ? fmt(x.valor) : "—"}</span>
              <Barra alto={x.valor != null ? `${alto(x.valor) * 0.8}%` : 0} proyectada={x.proyectado} valor={x.valor} real={x.real} elegido={x.anio === elegido}
                etiquetaReal={x.proyectado && x.real != null && vista.length <= 6 ? fmt(x.real) : null}
                etiquetaFalta={x.proyectado && x.real != null && vista.length <= 6 && x.valor > x.real ? `+${fmt(x.valor - x.real)}` : null}/>
            </div>))}
        </div>
        <div className="flex gap-1.5">
          {vista.map((x) => <span key={x.anio} className={cn("min-w-0 flex-1 text-center text-[10.5px]", x.anio === elegido ? "font-bold text-sky-700" : "text-zinc-500")}>{vista.length > 6 ? `'${String(x.anio).slice(2)}` : x.anio}{x.proyectado ? "*" : ""}</span>)}
        </div>
        {promHist != null && <LeyendaPromedio de={`de los ${pHist.n} años cerrados${sinBajosTxt(pHist.fuera)}`} texto={fmt(promHist)}/>}
        {modo === "hist" && <p className="mt-1 text-center text-[11px] text-zinc-500">tocá un año para verlo abajo</p>}
        {lista.length > 6 && <div className="text-center"><button type="button" onClick={() => setTodos(!todos)} className="min-h-[36px] text-[13px] font-semibold text-sky-700">{todos ? "ver los últimos 6" : `ver los ${lista.length} años`}</button></div>}
        {detalle}
        <div className="mt-4">
          {[...conDif].reverse().map((x) => (<div key={x.anio} className="flex items-baseline gap-2 border-b border-zinc-100 dark:border-zinc-800 py-2 text-[14px]">
              <span className="flex-1">{x.anio}{x.proyectado && <span className="ml-1.5 text-[11.5px] text-zinc-500">proyectado</span>}</span>
              <b className="w-24 text-right tabular-nums">{x.valor == null ? "—" : unidad === "pesos" ? $m(x.valor) : Math.round(x.valor).toLocaleString("es-AR")}</b>
              <span className={cn("w-20 text-right text-[12.5px] font-bold tabular-nums", x.dif == null ? "text-zinc-400" : x.dif >= 0 ? "text-emerald-700" : "text-red-600")}>
                {x.dif == null ? "—" : Math.abs(x.dif) < 0.05 ? "=" : `${x.dif > 0 ? "▲" : "▼"} ${Math.abs(x.dif).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`}</span>
            </div>))}
        </div>
        <p className="mt-2 text-[11.5px] text-zinc-500">% contra el año anterior · verde: mejora · rojo: empeora</p>
      </div>);
}
// Un rubro de "Gastos del mes por rubro": tocándolo se despliega su detalle de mayor a menor
// (Diego 29/10/2026). Personal por empleado (vista Proveedor del Panel); el resto por insumo
// o concepto (vista Insumos). Se piden al abrir: un pivot del mes por agrupación, compartido.
function RubroMes({ rubro, total, estimado, ajuste, proyectado, pctIng, abierto, onToggle, detalle, sinCargar, mesSc }) {
    const queryClient = useQueryClient();
    const agrupacion = esPersonal(rubro) ? "proveedor" : "insumo";
    const { sel, anio, mes } = detalle;
    const piv = useMulti(sel, (s) => ["m-rubro-detalle", s.localId, s.pdvId, anio, mes, agrupacion], (s) => (abierto ? `/api/dashboard/pivot?year=${anio}&localId=${s.localId}&pdvId=${s.pdvId}&months=${mes}&agrupacion=${agrupacion}` : null), 5 * 60_000);
    // Varios PDV: se juntan las filas; cargadasDe suma los repetidos.
    const data = piv.list ? { rows: piv.list.flatMap((x) => x.rows) } : undefined;
    const isLoading = abierto && !piv.list && !piv.isError, isError = piv.isError;
    const [todas, setTodas] = useState(false);
    const lineas = lineasRubro({ rubro, cargadas: cargadasDe(data?.rows, rubro), sinCargar, estimado });
    const MAX = 12;
    const vis = todas ? lineas : lineas.slice(0, MAX);
    const resto = lineas.slice(MAX);
    return (<div className="border-b border-zinc-100 dark:border-zinc-800 last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={abierto} className="flex w-full items-baseline gap-2 py-2 text-left text-[14px]">
        <ChevronRight className={cn("size-3.5 shrink-0 self-center text-zinc-400 transition-transform", abierto && "rotate-90")}/>
        <span className="min-w-0 flex-1 truncate">{rubro}</span>
        <b className={cn("tabular-nums", proyectado && "text-sky-700 dark:text-sky-300")}>{$(total)}</b>
        <span className="w-12 shrink-0 text-right text-[12.5px] tabular-nums text-zinc-500">{pctIng(total)}</span>
      </button>
      {abierto && (<div className="mb-2 ml-5 rounded-xl bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-[13px]">
          {proyectado && ajuste && <p className="py-1.5 text-[12px] leading-snug text-zinc-500">{ajuste}</p>}
          {isLoading && <p className="py-1.5 text-zinc-500">Cargando…</p>}
          {isError && <p className="py-1.5 text-red-600">No se pudo traer el detalle.</p>}
          {!isLoading && !isError && !lineas.length && <p className="py-1.5 text-zinc-500">Sin detalle.</p>}
          {vis.map((l, i) => l.tipo === "sinCargar" && l.item?.clave && l.item.pdvId != null ? (
            // Deslizable como en Sin carga (Diego 24/11/2026): ← «Este mes no» · → «Ya no va». No cambia de mes.
            <div key={`${l.tipo}-${l.nombre}-${i}`} className="-mx-3" onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
              <Deslizable onTap={() => {}} onIzquierda={() => void descartarSinCarga(queryClient, l.item.pdvId, l.item, mesSc)} onDerecha={() => void descartarSinCarga(queryClient, l.item.pdvId, l.item, null)}>
                <span className="min-w-0 flex-1 truncate pl-3 text-[13px]">{l.nombre}<span className="ml-1.5 text-[11px] font-semibold text-amber-600">{l.nota}</span></span>
                <span className="pr-3 text-[13px] tabular-nums text-zinc-500">{$(l.total)}</span>
              </Deslizable>
            </div>
          ) : (<div key={`${l.tipo}-${l.nombre}-${i}`} className="flex items-baseline gap-2 border-b border-zinc-100 dark:border-zinc-800 py-1.5 last:border-0">
              <span className="min-w-0 flex-1 truncate">{l.nombre}
                {l.nota && <span className={cn("ml-1.5 text-[11px] font-semibold", l.tipo === "sinCargar" ? "text-amber-600" : "text-sky-700 dark:text-sky-300")}>{l.nota}</span>}</span>
              <span className={cn("tabular-nums", l.tipo !== "cargado" && "text-zinc-500")}>{$(l.total)}</span>
            </div>))}
          {!todas && resto.length > 0 && (<button type="button" onClick={() => setTodas(true)} className="w-full py-1.5 text-left text-[12.5px] text-sky-700">
              + {resto.length} más · {$(resto.reduce((s, l) => s + l.total, 0))}
            </button>)}
          {vis.some((l) => l.tipo === "sinCargar" && l.item?.clave) && <p className="pt-1 text-[11.5px] text-zinc-400">Deslizá un gasto sin cargar: ← este mes no · → ya no va</p>}
        </div>)}
    </div>);
}
function Caja({ on }) {
    return <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px] text-[12px] text-white", on ? "border-zinc-900 bg-zinc-900 dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-300")}>{on ? "✓" : ""}</span>;
}
// Elegir qué PDV ver (Diego 29/10/2026, mockup_celu_pdvs_indicadores): se tildan por local, con atajos
// "Todo <local>" y "Todos los PDV". Inicio suma los elegidos.
function ElegirPdvs({ locales, inicial, onListo, onCerrar, negocios = [], negocioId, negociosVer = [], onNegocio }) {
    const [ids, setIds] = useState(inicial);
    const todos = locales.flatMap((l) => l.puntosDeVenta.map((p) => p.id));
    // Al sumar un negocio se tildan sus PDV cuando llegan; al sacarlo, se destildan.
    const [sumando, setSumando] = useState([]);
    const firma = todos.join(",");
    useEffect(() => {
        setIds((x) => {
            let n = x.filter((id) => todos.includes(id));
            for (const neg of sumando) {
                const l = locales.find((y) => Number(y.id) === Number(neg));
                if (l) n = [...n, ...l.puntosDeVenta.map((p) => p.id).filter((id) => !n.includes(id))];
            }
            return n;
        });
        setSumando((s) => s.filter((neg) => !locales.some((y) => Number(y.id) === Number(neg))));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [firma]);
    const tiene = (id) => ids.includes(id);
    const alternar = (id) => setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
    const todosDe = (ls) => ls.length > 0 && ls.every(tiene);
    // Negocios agrupados por organización; la del negocio activo, primero.
    const orgActiva = negocios.find((n) => String(n.id) === String(negocioId))?.organization_id ?? null;
    const grupos = [];
    for (const n of negocios) {
        const org = n.organization_id ?? null;
        let g = grupos.find((x) => x.org === org);
        if (!g) { g = { org, nombre: n.organization_name || "Sin organización", negocios: [] }; grupos.push(g); }
        g.negocios.push(n);
    }
    grupos.sort((a, b) => (b.org === orgActiva) - (a.org === orgActiva));
    // Las otras organizaciones van plegadas (Diego 11/12/2026: con muchas, los PDV quedaban tapados).
    const propia = grupos.find((g) => g.org === orgActiva) ?? null;
    const otras = grupos.filter((g) => g !== propia);
    const [verOtras, setVerOtras] = useState(false);
    const chipNegocio = (g, n) => {
      const on = negociosVer.some((x) => String(x) === String(n.id));
      return (<button key={n.id} type="button" onClick={() => { if (!on) setSumando((s) => (g.org === orgActiva ? [...s, Number(n.id)] : [Number(n.id)])); onNegocio?.(n.id); }}
          className={cn("min-h-[40px] rounded-full border px-3.5 py-1.5 text-[14px]", on ? "border-zinc-900 bg-zinc-900 font-bold text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-300 text-zinc-700 dark:text-zinc-200")}>
          {n.name || n.nombre || `Negocio ${n.id}`}</button>);
    };
    const fila = "flex w-full items-center gap-3 border-b border-zinc-100 dark:border-zinc-800 py-2.5 text-left text-[15px]";
    return (<div className="fixed inset-0 z-[1350] flex items-end bg-black/40" onClick={onCerrar}>
      <div className="max-h-[85svh] w-full overflow-y-auto rounded-t-3xl bg-white dark:bg-zinc-950 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300"/>
        {negocios.length > 1 && (<>
            <b className="text-[16px]">Negocios</b>
            {propia && propia.negocios.length > 1 && <div className="text-[12.5px] text-zinc-500">Tocá varios para verlos juntos</div>}
            {propia && <div className="mt-2 mb-1 flex flex-wrap gap-2">{propia.negocios.map((n) => chipNegocio(propia, n))}</div>}
            {otras.length > 0 && (<button type="button" onClick={() => setVerOtras(!verOtras)} aria-expanded={verOtras}
                className="mt-1 flex min-h-[44px] w-full items-center gap-1 text-left text-[13.5px] font-semibold text-sky-700">
                {verOtras ? "Ocultar otras organizaciones ▴" : `Otras organizaciones (${otras.length}) ▾`}</button>)}
            {verOtras && otras.map((g) => (<div key={g.org ?? "sin"} className="mt-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">{g.nombre}</div>
              <div className="mt-2 mb-1 flex flex-wrap gap-2">{g.negocios.map((n) => chipNegocio(g, n))}</div>
            </div>))}
            <div className="mb-4"/>
          </>)}
        <b className="text-[16px]">Qué PDV ver</b>
        <div className="text-[12.5px] text-zinc-500">Se suman ventas, gastos e indicadores</div>
        {locales.map((l) => (<div key={l.id} className="mt-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">{l.nombre}</div>
            {l.puntosDeVenta.map((p) => (<button key={p.id} type="button" className={fila} onClick={() => alternar(p.id)}><Caja on={tiene(p.id)}/>{p.nombre}</button>))}
          </div>))}
        <div className="mt-3 text-[11px] font-bold uppercase tracking-wide text-zinc-500">Atajos</div>
        {locales.filter((l) => l.puntosDeVenta.length > 1).map((l) => {
            const de = l.puntosDeVenta.map((p) => p.id);
            return <button key={l.id} type="button" className={fila} onClick={() => setIds(de)}><Caja on={todosDe(de) && ids.length === de.length}/>Todo {l.nombre}</button>;
        })}
        {todos.length > 1 && <button type="button" className={fila} onClick={() => setIds(todos)}><Caja on={todosDe(todos)}/>Todos los PDV</button>}
        <p className="mt-2 text-[12px] text-zinc-500">Cargar, Impagas y Sin carga siguen siendo de a un PDV: arriba elegís en cuál.{negociosVer.length > 1 ? " El food cost se ve de a un negocio." : ""}</p>
        {/* Fijo abajo: se ve aunque la lista sea larga. */}
        <div className="sticky -bottom-4 -mx-5 mt-4 bg-white px-5 pt-2 pb-1 dark:bg-zinc-950">
          <button type="button" disabled={!ids.length} onClick={() => onListo(todos.filter((id) => ids.includes(id)))} className="min-h-[48px] w-full rounded-2xl bg-zinc-900 py-3 text-[15px] font-bold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">
            {ids.length === 1 ? "Ver 1 PDV" : `Ver ${ids.length} PDV`}
          </button>
        </div>
      </div>
    </div>);
}
// Chip "actualizado al" del PDV elegido, como en el Panel (Diego 28/10): punto verde hasta
// ayer, ámbar 2-3 días, rojo más viejo; con la fecha de las últimas ventas y compras.
const PUNTO = { al_dia: "bg-emerald-600", atrasado: "bg-amber-500", viejo: "bg-red-600" };
const LEYENDA = { al_dia: "al día", atrasado: "atrasado", viejo: "desactualizado" };
const ddmm = (f) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
function Actualizado({ localId, pdvId }) {
    const { data } = useFetchQuery(["actualizado-al", localId, pdvId], `/api/dashboard/actualizado?localId=${localId}&pdvId=${pdvId}`, { staleTime: 5 * 60_000 });
    const base = data?.ventas ?? data?.compras;
    if (!base)
        return null;
    const estado = frescura(base, hoyArgentina());
    return (<div className="mb-3 flex justify-center">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1 text-[12.5px]">
        <span className={cn("size-2 shrink-0 rounded-full", PUNTO[estado])}/>
        {LEYENDA[estado]}
        {data?.ventas && <> · ventas {ddmm(data.ventas)}</>}
        {data?.compras && <> · compras {ddmm(data.compras)}</>}
      </span>
    </div>);
}
function Kpi({ t, v, cls, sub, proy, onClick }) {
    return (<button type="button" onClick={onClick} disabled={!onClick} className={cn("rounded-2xl border px-3 py-2.5 text-left active:bg-zinc-50 dark:active:bg-zinc-800", proy ? "border-[#5BC2EA] bg-[#5BC2EA]/10" : "border-zinc-200 dark:border-zinc-700")}>
      <div className="text-[11.5px] text-zinc-500">{t}</div>
      <b className={cn("block text-[17px] tabular-nums", proy && "text-sky-700 dark:text-sky-300", cls)}>{v}</b>
      {sub && <div className="text-[11px] leading-snug text-zinc-500">{sub}</div>}
    </button>);
}
function Impagas({ pdvId, volverLocalRef }) {
    const { data, isLoading } = useFetchQuery(["impagas", pdvId, null], `/api/impagas?pdvId=${pdvId}`);
    const grupos = useMemo(() => (data ? agrupar(separar(data.data).impagas, "saldo") : []), [data]);
    const [abierto, setAbierto] = useState(null);
    // Tocar una factura la abre (Diego 28/10): renglones, total y pagos, solo lectura.
    const [ver, setVer] = useState(null);
    // Volver (deslizar o el botón de arriba) cierra primero la factura abierta.
    useEffect(() => {
        volverLocalRef.current = ver ? () => { setVer(null); return true; } : null;
        return () => { volverLocalRef.current = null; };
    }, [ver, volverLocalRef]);
    const total = grupos.reduce((s, g) => s + g.saldo, 0);
    if (isLoading)
        return <p className="py-10 text-center text-zinc-500">Cargando…</p>;
    if (ver)
        return <FacturaVerMovil imp={ver} onVolver={() => setVer(null)}/>;
    return (<div>
      <div className="mb-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-4"><div className="text-[12.5px] text-zinc-500">Total que se debe</div><div className="text-[24px] font-bold">{$(total)}</div></div>
      {grupos.map((g) => (<div key={g.clave} className="border-b border-zinc-100 dark:border-zinc-800">
          <button type="button" onClick={() => setAbierto(abierto === g.clave ? null : g.clave)} className="flex w-full items-center gap-2 py-3 text-left">
            <span className="size-2 shrink-0 rounded-full bg-red-600"/>
            <span className="min-w-0 flex-1"><span className="block truncate">{g.proveedor}</span>
              <span className="text-[12px] text-zinc-500">{g.items.length} factura{g.items.length === 1 ? "" : "s"} · más vieja {g.masVieja.split("-").reverse().join("/")}</span></span>
            <b className="tabular-nums">{$(g.saldo)}</b>
          </button>
          {abierto === g.clave && g.items.map((f) => (<button key={f.id} type="button" onClick={() => setVer(f)} className="flex w-full items-center justify-between gap-2 pb-2.5 pl-4 text-left text-[13px] text-zinc-600 dark:text-zinc-300">
              <span>{f.fecha.split("-").reverse().join("/")} · {f.comprobante}</span>
              <span className="flex items-center gap-1 tabular-nums">{$(saldo(f))}<ChevronRight className="size-4 text-zinc-400"/></span>
            </button>))}
        </div>))}
      {!grupos.length && <p className="py-6 text-center text-zinc-500">No hay facturas impagas.</p>}
      <p className="mt-3 text-[12px] text-zinc-500">Para pagar, por ahora: la cuenta corriente del proveedor en el Panel.</p>
    </div>);
}
// "Sin carga" en el celu (Diego 28/10): por mes, lo que se carga todos los meses y falta.
// Tocar un gasto lo carga: factura del proveedor, o gasto vario con concepto, período e importe.
function SinCarga({ pdvId, mesInicial, onCargar, nombrePdv }) {
    const queryClient = useQueryClient();
    const { data, isLoading } = useFetchQuery(["sin-carga", pdvId], `/api/sin-carga?pdvId=${pdvId}`, { staleTime: 60_000 });
    const [abierto, setAbierto] = useState(null);
    // Deslizar (Diego 28/10): a la izquierda "Este mes no" (sigue los próximos meses), a la derecha
    // "Ya no va" (no es de todos los meses o ya no se contrata). Con "Deshacer" en el aviso.
    const descartar = (x, mes) => descartarSinCarga(queryClient, pdvId, x, mes);
    if (isLoading || !data)
        return <p className="py-10 text-center text-zinc-500">Cargando…</p>;
    const mes0 = data.meses.find((m) => m.mes === mesInicial) ?? data.meses[0];
    return (<div>
      <div className="mb-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-4">
        <div className="text-[12.5px] text-zinc-500">{nombrePeriodo(mes0.mes)} · esperado sin cargar</div>
        <div className="text-[24px] font-bold">{$(totales(mes0.items, false).total)}</div>
      </div>
      {data.meses.map((m) => {
            const t = totales(m.items, false);
            const ver = (abierto ?? mes0.mes) === m.mes;
            return (<div key={m.mes} className="border-b border-zinc-100 dark:border-zinc-800">
            <button type="button" onClick={() => setAbierto(ver ? "" : m.mes)} className="flex w-full items-center gap-2 py-3 text-left font-bold">
              {nombrePeriodo(m.mes)}<span className="ml-auto text-[13px] font-normal text-zinc-500">{t.n ? `${t.n} · ${$(t.total)}` : "todo cargado"}</span>
            </button>
            {ver && porRubro(t.visibles).map(([rubro, items]) => (<div key={rubro}>
                <div className="flex pt-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-zinc-400">{rubro}<span className="ml-auto">{items.length} · {$(items.reduce((s2, x) => s2 + x.ultimo, 0))}</span></div>
                {items.map((x) => (<Deslizable key={x.clave} onTap={() => onCargar(x, m.mes)} onIzquierda={() => void descartar(x, m.mes)} onDerecha={() => void descartar(x, null)}>
                <span className={cn("size-2 shrink-0 rounded-full", x.atrasado ? "bg-red-600" : "bg-zinc-300")}/>
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{x.nombre}</span>
                  {x.queCompra && <span className="block truncate text-[12px] text-zinc-600 dark:text-zinc-300">{x.queCompra}</span>}
                  <span className={cn("block truncate text-[12px]", x.atrasado ? "text-red-600" : "text-zinc-500")}>{x.atrasado ? "atrasado" : "por venir"} · {x.vencido ? "mes vencido" : `suele el ${x.dia}`}</span>
                  {x.pdvOrigenId && x.pdvOrigenId !== pdvId && <span className="block truncate text-[11.5px] text-zinc-400">se carga en {nombrePdv(x.pdvOrigenId)} · {$(x.ultimoTotal)}</span>}</span>
                <b className="tabular-nums">{$(x.ultimo)}</b>
              </Deslizable>))}
              </div>))}
          </div>);
        })}
      <p className="mt-3 text-[12px] text-zinc-500">Tocá un gasto para cargarlo. Deslizalo ← “Este mes no” · → “Ya no va”.</p>
    </div>);
}
// Por rubro, de mayor a menor (igual que el Panel).
function porRubro(items) {
    const m = new Map();
    for (const x of items)
        m.set(x.rubro, [...(m.get(x.rubro) ?? []), x]);
    const tot = (xs) => xs.reduce((s, x) => s + x.ultimo, 0);
    return [...m.entries()].sort((a, b) => tot(b[1]) - tot(a[1]));
}
// Fila que se desliza: ← (izquierda) y → (derecha) disparan una acción pasado el umbral; tocar, otra.
const UMBRAL = 90;
// «Este mes no» / «Ya no va» de un gasto esperado sin cargar. Lo usan Sin carga y el desglose por rubro de
// Inicio (Diego 24/11/2026). Sale de la lista en el acto (Diego 29/10: tardaba); si el servidor falla, vuelve.
async function descartarSinCarga(queryClient, pdvId, x, mes) {
    queryClient.setQueriesData({ queryKey: ["sin-carga", pdvId] }, (v) => sinElGasto(v, x.clave, mes));
    const r = await gestionFetch("/api/sin-carga/descartes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pdvId, clave: claveDescarte(x.clave, mes), nombre: x.nombre }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) {
        toast.error("No se pudo marcar");
        void queryClient.invalidateQueries({ queryKey: ["sin-carga"] });
        return;
    }
    void queryClient.invalidateQueries({ queryKey: ["sin-carga"] });
    toast(mes ? `${x.nombre}: este mes no` : `${x.nombre}: ya no va`, {
        action: { label: "Deshacer", onClick: () => { void gestionFetch(`/api/sin-carga/descartes/${d?.id}`, { method: "DELETE" }).then(() => queryClient.invalidateQueries({ queryKey: ["sin-carga"] })); } },
    });
}
function Deslizable({ children, onTap, onIzquierda, onDerecha }) {
    const [dx, setDx] = useState(0);
    const [arrastra, setArrastra] = useState(false);
    const ini = useRef(null);
    const fin = () => {
        const d = dx;
        ini.current = null;
        setDx(0);
        setArrastra(false);
        if (d <= -UMBRAL)
            onIzquierda();
        else if (d >= UMBRAL)
            onDerecha();
    };
    return (<div data-deslizable className="relative overflow-hidden border-t border-zinc-50 dark:border-zinc-900">
      <div className={cn("absolute inset-0 flex items-center px-4 text-[13px] font-bold text-white", dx > 0 ? "justify-start bg-red-600" : "justify-end bg-amber-500")}>
        {dx > 0 ? "Ya no va →" : "← Este mes no"}
      </div>
      <div className="relative flex w-full items-center gap-2.5 bg-white dark:bg-zinc-950 py-2.5 text-left touch-pan-y select-none" style={{ transform: `translateX(${dx}px)`, transition: arrastra ? "none" : "transform .2s" }} onPointerDown={(e) => { ini.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null }; }} onPointerMove={(e) => {
            const s = ini.current;
            if (!s || s.id !== e.pointerId)
                return;
            const mx = e.clientX - s.x, my = e.clientY - s.y;
            if (s.horizontal === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
                s.horizontal = Math.abs(mx) > Math.abs(my);
                if (s.horizontal) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setArrastra(true);
                }
            }
            if (s.horizontal)
                setDx(Math.max(-140, Math.min(140, mx)));
        }} onPointerUp={() => { const s = ini.current; if (s && s.horizontal === null) {
        ini.current = null;
        onTap();
        return;
    } fin(); }} onPointerCancel={() => { ini.current = null; setDx(0); setArrastra(false); }}>
        {children}
      </div>
    </div>);
}
