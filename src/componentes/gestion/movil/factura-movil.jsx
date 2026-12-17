/* eslint-disable */
// Traído de lazarillo_gestion/components/movil/factura-movil.tsx (misma lógica).
import { gestionFetch } from "@/servicios/apiGestion";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useFetchQuery } from "@/gestion/compat";
import { useMediosPago } from "@/gestion/hooksPanel";
import { mediosParaElegir, medioPorDefecto } from "@/gestion/cargaUtils";
import { normalizarBusqueda } from "@/gestion/impagasClasificar";
import { soloDigitos } from "@/gestion/movil/qr-arca";
import { escalarA, totalFactura } from "@/gestion/movil/escalar";
// Carga de una factura desde el celular (Diego 27/10/2026). Con QR de ARCA vienen
// proveedor (por CUIT), tipo, número, fecha y total; los renglones salen de la
// última factura del proveedor llevada a ese total, y se corrigen acá. Se guarda
// con el mismo POST que la carga de la compu (mismas validaciones, nunca duplica).
const TIPOS = ["FcA", "FcB", "FcC", "Ticket", "NC-A"];
const ALICUOTAS = [21, 10.5, 27, 0];
const r2 = (n) => Math.round(n * 100) / 100;
const $ = (n) => "$ " + n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const aTexto = (n) => (n ? n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
const aNumero = (t) => { const v = parseFloat(t.replace(/\./g, "").replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const lbl = "block text-[11px] font-bold uppercase tracking-wide text-zinc-500 mt-3 mb-1";
const inp = "w-full h-11 rounded-xl border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-3 text-[15px]";
// Cantidad con hasta 3 decimales (kilos, litros): vacío = sin cantidad.
const aTextoCant = (n) => (n ? n.toLocaleString("es-AR", { maximumFractionDigits: 3 }) : "");
// El renglón se toma como estaba al entrar al campo: así, aunque se borre la cantidad para tipear
// otra, el precio por unidad no se pierde.
function CantidadCampo({ registro, onCambio, className }) {
    const valor = registro.cantidad ?? 0;
    const [txt, setTxt] = useState(aTextoCant(valor));
    const [foco, setFoco] = useState(false);
    const [base, setBase] = useState(registro);
    const mostrado = foco ? txt : aTextoCant(valor);
    const leer = (t) => Math.round(aNumero(t) * 1000) / 1000;
    return (<input inputMode="decimal" value={mostrado} placeholder="Cant." className={className} onFocus={() => { setTxt(aTextoCant(valor)); setBase(registro); setFoco(true); }} onBlur={() => { setFoco(false); onCambio(base, leer(txt)); }} onChange={(e) => { const t = e.target.value.replace(/[^\d.,]/g, ""); setTxt(t); onCambio(base, leer(t)); }}/>);
}
// Buscador de lo que se agrega a la factura (Diego 17/12/2026, prueba con Flor): ingredientes
// (insumos) y conceptos juntos, con la misma búsqueda tolerante que el proveedor.
function BuscadorItem({ insumos, conceptos, onElegir }) {
    const [q, setQ] = useState("");
    const n = normalizarBusqueda(q.trim());
    // Por palabras sueltas, en cualquier orden: «pan molde» encuentra «Pan de molde blanco» (Diego 17/12/2026).
    const palabras = q.trim().split(/\s+/).map(normalizarBusqueda).filter(Boolean);
    const coincide = (texto) => { const t = normalizarBusqueda(texto); return palabras.every((p) => t.includes(p)); };
    const opciones = n.length >= 2
        ? [
            ...insumos.filter((i) => !i.discontinuado && coincide(`${i.nombre ?? ""} ${i.codigo ?? ""}`)).map((i) => ({ tipo: "insumo", clave: `i${i.codigo}`, nombre: i.nombre, sub: i.medida || "", item: i })),
            ...conceptos.filter((c) => !c.discontinuado && coincide(`${c.nombre ?? ""} ${c.rubro ?? ""}`)).map((c) => ({ tipo: "concepto", clave: `c${c.codigo}`, nombre: c.nombre, sub: c.rubro || "", item: c })),
        ]
            // Primero lo que empieza con lo tipeado.
            .sort((a, b) => (normalizarBusqueda(b.nombre ?? "").startsWith(n) - normalizarBusqueda(a.nombre ?? "").startsWith(n)) || String(a.nombre).localeCompare(String(b.nombre), "es"))
            .slice(0, 12)
        : [];
    return (<div className="px-3 py-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="+ Agregar: buscá ingrediente o concepto…" autoComplete="off" className="h-10 w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-3 text-[14px]"/>
      {n.length >= 2 && opciones.length === 0 && <p className="px-1 pt-2 text-[13px] text-zinc-500">No hay ingredientes ni conceptos con «{q.trim()}».</p>}
      {opciones.map((o) => (<button key={o.clave} type="button" onClick={() => { onElegir(o); setQ(""); }} className="flex w-full items-center gap-2 border-b border-zinc-100 dark:border-zinc-800 px-1 py-2.5 text-left">
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-bold uppercase ${o.tipo === "insumo" ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"}`}>{o.tipo === "insumo" ? "Ingrediente" : "Concepto"}</span>
          <span className="min-w-0 flex-1 truncate text-[15px]">{o.nombre}</span>
          {o.sub && <span className="shrink-0 text-[12px] text-zinc-500">{o.sub}</span>}
        </button>))}
    </div>);
}
function ImporteCampo({ valor, onCambio, className, placeholder, autoFocus }) {
    const [txt, setTxt] = useState(aTexto(valor));
    const [foco, setFoco] = useState(false);
    const mostrado = foco ? txt : aTexto(valor);
    return (<input inputMode="decimal" value={mostrado} placeholder={placeholder} autoFocus={autoFocus} className={className} onFocus={() => { setTxt(aTexto(valor)); setFoco(true); }} onBlur={() => { setFoco(false); onCambio(r2(aNumero(txt))); }} onChange={(e) => { const t = e.target.value.replace(/[^\d.,]/g, ""); setTxt(t); onCambio(r2(aNumero(t))); }}/>);
}
export function FacturaMovil({ qr, localId, pdvId, onCerrar, proveedorId }) {
    const queryClient = useQueryClient();
    const { data: maestros } = useFetchQuery(["facturas-maestros"], "/api/facturas/maestros", { staleTime: 15 * 60_000 });
    const proveedores = useMemo(() => maestros?.proveedores ?? [], [maestros]);
    const porCuit = qr ? proveedores.find((p) => soloDigitos(p.cuit) === qr.cuit) : undefined;
    const [provSel, setProvSel] = useState(proveedorId ?? null);
    const provId = provSel ?? porCuit?.id ?? null;
    const prov = proveedores.find((p) => p.id === provId) ?? null;
    const [busca, setBusca] = useState("");
    const [tipo, setTipo] = useState(qr?.tipo ?? "FcA");
    const [pv, setPv] = useState(qr ? String(qr.ptoVta).padStart(4, "0") : "");
    const [nro, setNro] = useState(qr ? String(qr.numero).padStart(8, "0") : "");
    const [fecha, setFecha] = useState(qr?.fecha ?? hoy());
    // Estructura: la última factura del proveedor (en este local), llevada al total del QR.
    const { data: ult, isFetching: buscandoUlt } = useFetchQuery(["facturas-ultima", provId, localId], provId ? `/api/facturas/ultima?proveedorId=${provId}&localId=${localId}` : null);
    const [est, setEst] = useState(null);
    const [estDe, setEstDe] = useState(null);
    // Al llegar la última factura del proveedor elegido, se arma la estructura (una vez por proveedor).
    if (provId && ult && estDe !== provId) {
        const u = ult.ultima?.factura;
        const base = u
            ? { registros: u.registros.map((r) => ({ ...r })), percepciones: u.percepciones.map((p) => ({ ...p })), impIntGeneral: u.impIntGeneral ?? 0 }
            : { registros: [], percepciones: [], impIntGeneral: 0 };
        setEst(qr && base.registros.length ? escalarA(base, qr.importe) : base);
        setEstDe(provId);
    }
    const conceptos = maestros?.conceptos ?? [];
    const insumos = maestros?.insumos ?? [];
    const total = est ? totalFactura(est) : 0;
    // Total de la factura, cargado ARRIBA y antes que los renglones (Diego 17/12/2026): los renglones se
    // validan contra este número, no contra su propia suma. Con QR viene del QR.
    // Arranca vacío (Diego 17/12/2026): el total se carga a mano mirando la factura, aunque haya QR.
    const [objetivo, setObjetivo] = useState(0);
    const hayObjetivo = objetivo > 0;
    const dif = hayObjetivo ? r2(total - objetivo) : 0;
    const coincide = hayObjetivo && Math.abs(dif) <= 1;
    // Si el total cargado no da con los renglones, toda la pantalla queda en tono rojizo (Diego 17/12/2026).
    const noDa = hayObjetivo && !coincide && (est?.registros.length ?? 0) > 0;
    const { data: mediosData } = useMediosPago();
    const medios = mediosParaElegir(mediosData);
    const [pagar, setPagar] = useState(false);
    const [medio, setMedio] = useState("");
    const [fechaPago, setFechaPago] = useState(hoy());
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const setReg = (i, cambio) => setEst((e) => e && { ...e, registros: e.registros.map((r, ix) => (ix === i ? { ...r, ...cambio } : r)) });
    // Al cambiar la cantidad se mantiene el precio por unidad (y el imp. interno por unidad).
    // `base` es el renglón como estaba al empezar a tipear la cantidad.
    const cambioCantidad = (base, c) => {
        const antes = base.cantidad ?? 0;
        if (!(c > 0))
            return { cantidad: null, neto: base.neto, impInt: base.impInt ?? 0 };
        if (!(antes > 0))
            return { cantidad: c };
        const k = c / antes;
        return { cantidad: c, neto: r2(base.neto * k), impInt: r2((base.impInt ?? 0) * k) };
    };
    // IVA e II de la última carga en Lazarillo mandan sobre los de MaxiRest, como en la compu.
    const recDe = (t, k) => (maestros?.recordados ?? []).find((x) => x.t === t && String(x.k) === String(k));
    function agregarItem(o) {
        const vacia = { registros: [], percepciones: [], impIntGeneral: 0 };
        let reg;
        if (o.tipo === "insumo") {
            const i = o.item;
            const rec = recDe("insumo", i.codigo);
            const alic = rec?.alic ?? i.alic;
            const unit = i.unit > 0 ? i.unit : i.precio > 0 ? i.precio : 0;
            // Con varios conceptos posibles para su rubro, va sin concepto y se resuelve en Sin rubro.
            reg = { tipo: "insumo", conceptoCodigo: !i.alternativas && conceptos.some((c) => c.codigo === String(i.codCga ?? "").trim()) ? String(i.codCga).trim() : null, insumoCodigo: String(i.codigo), nombre: i.nombre, medida: i.medida ?? null,
                cantidad: 1, neto: r2(unit), alicuota: alic != null ? Number(alic) : (tipo === "Ticket" ? 0 : 21), impInt: r2((rec?.ii ?? i.ii) || 0), puntoDeVentaId: pdvId, reparto: null };
        }
        else {
            const c = o.item;
            const rec = recDe("concepto", c.codigo);
            reg = { tipo: "concepto", conceptoCodigo: c.codigo, insumoCodigo: null, nombre: c.nombre, medida: null, cantidad: null, neto: 0,
                alicuota: rec?.alic != null ? Number(rec.alic) : (tipo === "Ticket" ? 0 : 21), impInt: 0, puntoDeVentaId: pdvId, reparto: null };
        }
        setEst((e) => ({ ...(e ?? vacia), registros: [...(e?.registros ?? []), reg] }));
    }
    async function guardar() {
        setError(null);
        if (!prov) {
            setError("Elegí el proveedor.");
            return;
        }
        if (!pv || !nro || Number(nro) === 0) {
            setError("Falta el número de comprobante.");
            return;
        }
        if (!est || !est.registros.some((r) => r.neto > 0)) {
            setError("Agregá al menos un renglón con importe.");
            return;
        }
        if (hayObjetivo && !coincide) {
            setError(`El total no da: los renglones suman ${$(total)} y la factura es de ${$(objetivo)}. Ajustá los importes o el total.`);
            return;
        }
        const medioPago = medio || medioPorDefecto(medios)?.nombre;
        if (pagar && !medioPago) {
            setError("Elegí el medio de pago.");
            return;
        }
        setGuardando(true);
        try {
            const body = {
                proveedorId: prov.id, tipo, prefijo: pv.padStart(4, "0"), numero: nro.padStart(8, "0"), fecha, observacion: null,
                registros: est.registros.filter((r) => r.neto > 0 || (r.tipo === "insumo" && (r.cantidad ?? 0) > 0)).map((r) => ({ ...r, puntoDeVentaId: r.puntoDeVentaId || pdvId })),
                percepciones: est.percepciones.filter((p) => p.importe > 0),
                impIntGeneral: est.impIntGeneral ?? 0,
                ...(pagar ? { pago: { fecha: fechaPago, medio: medioPago, referencia: null, pdvPagaId: pdvId } } : {}),
            };
            const res = await gestionFetch("/api/facturas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            const d = await res.json().catch(() => null);
            if (!res.ok) {
                setError([d?.error ?? "No se pudo guardar.", ...(d?.detalle ?? [])].join(" "));
                return;
            }
            toast.success(pagar ? "Factura cargada y pagada" : "Factura cargada", { description: `${prov.nombre ?? ""} · ${$(d.total)}` });
            for (const k of ["pivot", "detalle", "impagas", "cta-cte", "actividad", "m-resumen", "sin-carga"])
                void queryClient.invalidateQueries({ queryKey: [k] });
            onCerrar();
        }
        catch {
            setError("Error de red: no se guardó.");
        }
        finally {
            setGuardando(false);
        }
    }
    const opcionesProv = busca.trim().length >= 2
        ? proveedores.filter((p) => normalizarBusqueda(`${p.nombre ?? ""} ${p.razon ?? ""}`).includes(normalizarBusqueda(busca))).slice(0, 8)
        : [];
    return (<div className={`-mx-4 min-h-[calc(100svh-56px)] px-4 pb-6 transition-colors duration-300 ${noDa ? "bg-red-50 dark:bg-red-950/40" : ""}`}>
      {qr && (<div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-[13px] text-emerald-800 dark:text-emerald-300">
          ✓ QR leído: {qr.tipo} {String(qr.ptoVta).padStart(4, "0")}-{String(qr.numero).padStart(8, "0")} · {qr.fecha.split("-").reverse().join("/")} · <b>{$(qr.importe)}</b>
        </div>)}

      {/* Queda pegado debajo del header mientras se corrigen los renglones: el color dice si ya da. */}
      <div className={`sticky z-10 -mx-4 mt-2 border-b px-4 py-2 ${!hayObjetivo || !est?.registros.length ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" : coincide ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950" : "border-red-300 bg-red-100 dark:border-red-900 dark:bg-red-950"}`} style={{ top: 56 }}>
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-zinc-500">Total de<br/>la factura</span>
          <ImporteCampo valor={objetivo} onCambio={setObjetivo} placeholder="Cargá el total" autoFocus className={`h-11 min-w-0 flex-1 rounded-xl border-2 bg-white dark:bg-zinc-900 px-3 text-right text-[18px] font-bold tabular-nums ${!hayObjetivo || !est?.registros.length ? "border-zinc-300 dark:border-zinc-600" : coincide ? "border-emerald-500" : "border-red-500"}`}/>
        </div>
        {(!hayObjetivo || (prov && est && est.registros.length > 0)) && (<div className="mt-1 flex items-center justify-between gap-2 text-[13px]">
            {!hayObjetivo
                ? <span className="font-semibold text-zinc-700 dark:text-zinc-300">Cargá primero el total de la factura para seguir.</span>
                : coincide
                    ? <span className="font-semibold text-emerald-700 dark:text-emerald-400">✓ Los renglones dan el total</span>
                    : <span className="font-semibold text-red-700 dark:text-red-400">{dif > 0 ? "Sobran" : "Faltan"} {$(Math.abs(dif))} · suman {$(total)}</span>}
            {hayObjetivo && !coincide && <button type="button" onClick={() => setEst(escalarA(est, objetivo))} className="shrink-0 font-semibold text-red-700 underline dark:text-red-400">Ajustar al total</button>}
          </div>)}
      </div>

      {/* Hasta que no se carga el total no se puede seguir con la carga (Diego 17/12/2026). */}
      <fieldset disabled={!hayObjetivo} className={`m-0 min-w-0 border-0 p-0 transition-opacity ${!hayObjetivo ? "pointer-events-none select-none opacity-40" : ""}`}>
      <span className={lbl}>Proveedor {qr && porCuit && <span className="ml-1 rounded bg-emerald-50 px-1 text-emerald-700 normal-case">✓ por CUIT</span>}</span>
      {prov ? (<div className="flex items-center gap-2">
          <div className={`${inp} flex items-center font-semibold`}>{prov.nombre ?? prov.razon}</div>
          <button type="button" onClick={() => { setProvSel(-1); setEst(null); setEstDe(null); setBusca(""); }} className="shrink-0 text-[13px] text-sky-700 underline">cambiar</button>
        </div>) : (<>
          {qr && !porCuit && <div className="mb-1 text-[12.5px] text-amber-700">El CUIT {qr.cuit} no está en el maestro de proveedores: buscalo por nombre.</div>}
          <input className={inp} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar proveedor…" autoComplete="off"/>
          {opcionesProv.map((p) => (<button key={p.id} type="button" onClick={() => { setProvSel(p.id); setBusca(""); }} className="block w-full border-b border-zinc-100 dark:border-zinc-800 px-2 py-2.5 text-left text-[15px]">{p.nombre ?? p.razon}</button>))}
        </>)}

      <div className="grid grid-cols-[96px_70px_1fr] gap-2">
        <div><span className={lbl}>Tipo</span>
          <select className={inp} value={tipo} onChange={(e) => setTipo(e.target.value)}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><span className={lbl}>P. vta</span><input className={inp} inputMode="numeric" maxLength={4} value={pv} onChange={(e) => setPv(e.target.value.replace(/\D/g, ""))}/></div>
        <div><span className={lbl}>Número</span><input className={inp} inputMode="numeric" maxLength={8} value={nro} onChange={(e) => setNro(e.target.value.replace(/\D/g, ""))}/></div>
      </div>
      <span className={lbl}>Fecha de la factura</span>
      <input type="date" className={inp} value={fecha} onChange={(e) => setFecha(e.target.value)}/>

      {prov && (<>
          <span className={lbl}>Renglones {ult?.ultima && <span className="normal-case font-normal text-zinc-500">· como la última de este proveedor{qr ? ", llevada al total del QR" : ""}</span>}</span>
          {buscandoUlt && !est && <p className="text-[13px] text-zinc-500">Buscando la última factura…</p>}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-800">
            {est?.registros.map((r, i) => {
                const esInsumo = r.tipo === "insumo";
                const unit = esInsumo && r.cantidad > 0 ? r.neto / r.cantidad : null;
                return (<div key={i} className="px-3 py-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 truncate text-[14px]">{r.nombre}</div>
                  <button type="button" onClick={() => setEst((e) => e && { ...e, registros: e.registros.filter((_, ix) => ix !== i) })} className="px-1 text-zinc-400" aria-label="Sacar">×</button>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  {esInsumo && (<>
                      {/* Cantidad editable (Diego 17/12/2026, «es clave»): el precio por unidad se mantiene y cambia el importe. */}
                      <CantidadCampo registro={r} onCambio={(base, c) => setReg(i, cambioCantidad(base, c))} className="h-10 w-20 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-2 text-right text-[15px] tabular-nums"/>
                      <span className="max-w-[56px] truncate text-[12px] text-zinc-500">{r.medida ?? ""}</span>
                    </>)}
                  <select value={r.alicuota} onChange={(e) => setReg(i, { alicuota: Number(e.target.value) })} className="min-w-0 flex-1 bg-transparent text-[12px] text-zinc-500">
                    {ALICUOTAS.map((a) => <option key={a} value={a}>IVA {a}%</option>)}
                  </select>
                  <ImporteCampo valor={r.neto} onCambio={(n) => setReg(i, { neto: n })} className="h-10 w-32 shrink-0 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-2 text-right text-[15px] tabular-nums"/>
                </div>
                {unit != null && r.neto > 0 && <div className="mt-0.5 text-right text-[11.5px] text-zinc-500">{$(r2(unit))} por {r.medida || "unidad"} · neto sin IVA</div>}
              </div>);
            })}
            {est?.percepciones.map((p, i) => (<div key={`p${i}`} className="flex items-center gap-2 px-3 py-2">
                <div className="flex-1 truncate text-[14px]">{p.tipo}</div>
                <ImporteCampo valor={p.importe} onCambio={(n) => setEst((e) => e && { ...e, percepciones: e.percepciones.map((x, ix) => (ix === i ? { ...x, importe: n } : x)) })} className="h-10 w-32 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 px-2 text-right text-[15px] tabular-nums"/>
                <span className="w-5"/>
              </div>))}
            <BuscadorItem insumos={insumos} conceptos={conceptos} onElegir={agregarItem}/>
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-[15px] font-semibold">
            <input type="checkbox" checked={pagar} onChange={(e) => setPagar(e.target.checked)} className="size-5"/>
            Registrar el pago ahora
          </label>
          {pagar && (<div className="grid grid-cols-2 gap-2">
              <div><span className={lbl}>Medio</span>
                <select className={inp} value={medio || medioPorDefecto(medios)?.nombre || ""} onChange={(e) => setMedio(e.target.value)}>
              {!(medio || medioPorDefecto(medios)) && <option value="">Elegí el medio…</option>}
                  {medios.map((m) => <option key={m.id} value={m.nombre}>{m.nombre}</option>)}
                </select></div>
              <div><span className={lbl}>Fecha de pago</span><input type="date" className={inp} value={fechaPago} onChange={(e) => setFechaPago(e.target.value)}/></div>
            </div>)}
        </>)}

      {/* Abajo de todo, la suma de los renglones contra el total cargado arriba (Diego 17/12/2026). */}
      {prov && est && est.registros.length > 0 && (<div className={`mt-4 rounded-xl border-2 px-3 py-2.5 ${!hayObjetivo ? "border-zinc-200 dark:border-zinc-700" : coincide ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : "border-red-500 bg-white dark:bg-zinc-900"}`}>
          <div className="flex items-center justify-between text-[15px]">
            <span className="text-zinc-600 dark:text-zinc-400">Suma de ingredientes y conceptos</span>
            <b className={`text-[17px] tabular-nums ${!hayObjetivo ? "" : coincide ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{$(total)}</b>
          </div>
          {hayObjetivo && (<div className={`mt-0.5 text-right text-[12.5px] ${coincide ? "text-emerald-700 dark:text-emerald-400" : "font-semibold text-red-700 dark:text-red-400"}`}>
              {coincide ? `✓ Da el total de la factura (${$(objetivo)})` : `${dif > 0 ? "Sobran" : "Faltan"} ${$(Math.abs(dif))} para el total de ${$(objetivo)}`}
            </div>)}
        </div>)}
      {error && <div className="mt-3 rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[13px] text-red-700">{error}</div>}
      <button type="button" disabled={guardando || !prov} onClick={() => void guardar()} className="mt-4 h-12 w-full rounded-2xl bg-zinc-900 text-[15px] font-bold text-white disabled:opacity-40 dark:bg-white dark:text-zinc-900">
        {guardando ? "Guardando…" : "Guardar factura"}
      </button>
      </fieldset>
      <button type="button" onClick={onCerrar} className="mt-2 h-11 w-full rounded-2xl border border-zinc-300 dark:border-zinc-600 text-[15px]">Cancelar</button>
    </div>);
}
