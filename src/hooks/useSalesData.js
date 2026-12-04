// src/hooks/useSalesData.js
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { BASE } from "@/servicios/apiBase";

// Clave del total de ventas sin artículo dentro del mapa de ventas.
export const SIN_ARTICULO = '__sinArticulo';

/**
 * ✅ OPTIMIZADO: Usa /summary en lugar de /items
 *
 * FIX doble llamada:
 * - syncVersion se lee desde un ref DENTRO del fetch (no es dep de useCallback)
 * - Así fetchData solo se recrea cuando cambia businessId/from/to
 * - Cuando sube syncVersion, el useEffect lo re-ejecuta con la MISMA referencia
 *   de fetchData → exactamente UNA llamada por evento
 *
 * El problema anterior: cambiar período disparaba setSyncVersion() en un useEffect
 * separado, lo que causaba que fetchData se recreara DOS veces en el mismo ciclo
 * (una por from/to, otra por syncVersion) → doble HTTP request.
 */
export function useSalesData({
  businessId,
  from,
  to,
  enabled = true,
  syncVersion = 0,
  branchId = null,       // number = sucursal real, null = todas, 'main' = principal sin branch
  unidades = 'ventas',   // 'ventas' | 'stock' | 'todo' — qué unidades cuenta qty (pendiente #109)
  servicio = null,       // nombre del servicio del POS (SALON, TAKEAWAY…) o null = todos (Diego 04/12/2026)
}) {
  const [ventasMap, setVentasMap] = useState(() => new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reqIdRef = useRef(0);
  const cacheRef = useRef(new Map());

  // ✅ syncVersion como ref: fetchData puede leer su valor sin ser dep de useCallback
  const syncVersionRef = useRef(syncVersion);
  useEffect(() => {
    syncVersionRef.current = syncVersion;
  }, [syncVersion]);

  const fetchData = useCallback(async () => {
    if (!businessId || !from || !to) {
      setVentasMap(new Map());
      return;
    }

    // La cacheKey incluye syncVersion del ref → invalida cache en cada sync
    const cacheKey = `${businessId}|${from}|${to}|${syncVersionRef.current}|${branchId === "main" ? "main" : (branchId ?? "all")}|${servicio || ''}`;

    if (cacheRef.current.has(cacheKey)) {
      console.log("🔄 [useSalesData] Usando CACHE");
      const cached = cacheRef.current.get(cacheKey);
      setVentasMap(new Map(cached));
      return;
    }

    reqIdRef.current += 1;
    const myId = reqIdRef.current;

    setIsLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("token");
      const MAXI_ENABLED = import.meta.env.VITE_MAXI_ENABLED === "true";

      // 'main' = datos sin branch_id (principal), null = todos, number = sucursal específica
      const branchParam = branchId && branchId !== 'main' ? `&branch_id=${branchId}`
                        : branchId === 'main'             ? `&branch_id=main`
                        : '';
      const servicioParam = servicio ? `&servicio=${encodeURIComponent(servicio)}` : '';
      // Siempre /summary: trae UNA fila por artículo con el total del período.
      // Antes, con MaxiRest activo, se pedía /items (una fila por artículo y
      // por DÍA) y el armado de abajo pisaba cada día con el siguiente: cada
      // artículo quedaba con las ventas de un solo día (el más viejo del
      // rango). Eso rompía la columna Ventas y el KPI de food cost (Bar,
      // 01/08–29/10/26: $16,4 M en vez de $261,6 M → 502% en vez de ~31%).
      // Sin `source` el backend suma todas las fuentes, igual que /items, y
      // además respeta branch_id (que /items ignoraba). Son ~20 veces menos
      // filas para bajar.
      const url = MAXI_ENABLED
        ? `${BASE}/businesses/${businessId}/sales/summary?from=${from}&to=${to}${branchParam}${servicioParam}`
        : `${BASE}/businesses/${businessId}/sales/summary?from=${from}&to=${to}&source=csv${branchParam}${servicioParam}`;

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Business-Id": String(businessId),
        },
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const resp = await response.json();

      if (myId !== reqIdRef.current) {
        console.log("⏭️ [useSalesData] Request cancelado (nuevo request en curso)");
        return;
      }

      let rows = [];
      if (Array.isArray(resp)) rows = resp;
      else if (resp?.items) rows = Array.isArray(resp.items) ? resp.items : [];

      const map = new Map();
      // Ventas sin artículo (id 0 de MaxiRest): no son un artículo (no entran a rankings ni filas),
      // pero cuentan en el total del período (Diego 10/11/2026: «siempre debe contemplar todo»).
      // Van bajo una clave de texto propia para que nada que recorra los ids numéricos las tome.
      let sinArticulo = 0;

      for (const r of rows) {
        const id = Number(r.article_id ?? r.articuloId ?? r.articulo_id ?? r.id);
        if (id === 0) {
          sinArticulo += Number(r.total_amount ?? r.amount ?? r.total ?? 0) || 0;
          continue;
        }
        if (!Number.isFinite(id) || id <= 0) continue;

        const qty = Number(r.total_qty ?? r.qty ?? r.cantidad ?? r.unidades ?? 0);
        const amount = Number(
          r.total_amount ??
            r.calcAmount ??
            r.amount ??
            r.total ??
            r.importe ??
            r.monto ??
            0
        );

        if (!Number.isFinite(qty) || !Number.isFinite(amount)) continue;

        // Se acumula: si alguna vez llegan varias filas del mismo artículo
        // (por día o por fuente) se suman, no se pisan.
        // Salidas de stock sin venta (pendiente #109): vienen en la misma fila; el filtro
        // Todo / Ventas / Stock se aplica abajo sin volver a pedir.
        const stockQty = Number(r.stock_qty ?? 0) || 0;
        const prev = map.get(id);
        map.set(id, prev
          ? { qty: prev.qty + qty, amount: prev.amount + amount, ventasQty: prev.ventasQty + qty, stockQty: prev.stockQty + stockQty }
          : { qty, amount, ventasQty: qty, stockQty });
      }

      // Duplicar keys como string para compatibilidad
      for (const [id, data] of Array.from(map.entries())) {
        if (typeof id === "number") map.set(String(id), { ...data });
      }
      if (sinArticulo) map.set(SIN_ARTICULO, { qty: 0, amount: sinArticulo });

      window.__DEBUG_VENTAS_MAP = map;

      cacheRef.current.set(cacheKey, map);

      if (cacheRef.current.size > 20) {
        const firstKey = cacheRef.current.keys().next().value;
        cacheRef.current.delete(firstKey);
      }

      setVentasMap(new Map(map));
    } catch (err) {
      console.error("❌ [useSalesData] error:", err);
      setError(err?.message);
      setVentasMap(new Map());
    } finally {
      if (myId === reqIdRef.current) setIsLoading(false);
    }
  }, [businessId, from, to, branchId, servicio]);
  // ✅ syncVersion NO está en las deps — se lee del ref adentro

  useEffect(() => {
    if (!enabled) {
      setVentasMap(new Map());
      return;
    }
    fetchData();
    // syncVersion acá dispara re-ejecución del efecto,
    // pero fetchData NO se recrea por eso → UNA sola llamada HTTP
  }, [enabled, fetchData, syncVersion]);

  const clearCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);

  // Filtro de unidades sin volver a pedir: 'ventas' es lo de siempre (sin los artículos que
  // solo tienen salidas de stock); 'stock' = salidas sin venta; 'todo' = las dos. El $ no cambia.
  const ventasMapVista = useMemo(() => {
    if (!(ventasMap instanceof Map)) return ventasMap;
    const out = new Map();
    for (const [k, v] of ventasMap) {
      if (!v || typeof v !== 'object' || v.ventasQty == null) { out.set(k, v); continue; }
      if (unidades === 'ventas') {
        if (v.ventasQty === 0 && !v.amount) continue;
        out.set(k, { ...v, qty: v.ventasQty });
      } else {
        out.set(k, { ...v, qty: unidades === 'stock' ? v.stockQty : v.ventasQty + v.stockQty });
      }
    }
    return out;
  }, [ventasMap, unidades]);

  return {
    ventasMap: ventasMapVista,
    isLoading,
    error,
    refetch: fetchData,
    clearCache,
  };
}

export function getVentasFromMap(map, articleId) {
  if (!map) return { qty: 0, amount: 0 };

  const idNum = Number(articleId);
  if (Number.isFinite(idNum)) {
    const byNum = map.get(idNum);
    if (byNum) return byNum;
  }

  const byStr = map.get(String(articleId));
  if (byStr) return byStr;

  return { qty: 0, amount: 0 };
}