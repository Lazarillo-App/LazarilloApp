/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
// src/componentes/InsumosTable.jsx
import React, { useMemo, useState, useEffect, useCallback, useRef, forwardRef } from "react";
import InsumoAccionesMenu from "./InsumoAccionesMenu";
import InsumoRubroAccionesMenu from "./InsumoRubroAccionesMenu";
import { insumosRubrosList, insumoGroupAddMultipleItems } from "../servicios/apiInsumos";
import VirtualList from "./shared/VirtualList";
import ComprasCell from './ComprasCell';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import RecetaModal from "./RecetaModal";
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box, Chip, IconButton,
} from "@mui/material";
import TuneIcon from '@mui/icons-material/Tune';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useConfig } from '@/context/ConfigContext';
import UsoInsumoCell from './UsoInsumoCell';
import { esTodoGroup, esDiscontinuadosGroup, esTop20Group, esNuevosInsumos, esARevisarInsumos } from '@/utils/insumoGruposEspeciales';
import { fechaAlta, SIN_AGRUP_PLANA_MAX } from '@/utils/articuloGruposEspeciales';
import { useAccess } from '@/context/AccessContext';
import ListaCelular from '@/componentes/base/ListaCelular';
const fechaCorta = (iso) => { const [y, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}` : ''; };
const fmtCelular = (v, d) => `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;

const num = (v) => (v == null || v === "" ? null : Number(v));
const norm = (s) => String(s || "").trim().toLowerCase();

const formatMoney = (v, d = 2) => {
  const n = num(v);
  if (n == null || Number.isNaN(n)) return "-";
  return `$ ${n.toLocaleString("es-AR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}`;
};

const formatNumber = (v, d = 0) => {
  const n = num(v);
  if (n == null || Number.isNaN(n)) return "-";
  return n.toLocaleString("es-AR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
};

const formatDate = (d) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("es-AR");
};

const resolveInsumoMonto = (insumo, metaById) => {
  if (!insumo) return 0;

  const monto = Number(
    insumo.total_gastos_periodo ??
    insumo.total_gastos ??
    insumo.importe_total ??
    insumo.monto ??
    0
  );

  if (Number.isFinite(monto) && monto !== 0) return monto;

  const qty = Number(insumo.unidades_compradas ?? insumo.total_unidades ?? 0);
  const precio = Number(insumo.precio_ref ?? insumo.precio ?? 0);

  if (Number.isFinite(qty) && Number.isFinite(precio)) {
    return qty * precio;
  }

  if (metaById && typeof metaById.get === 'function') {
    const id = Number(insumo.id);
    if (Number.isFinite(id)) {
      const meta = metaById.get(id);
      if (meta) {
        const metaMonto = Number(
          meta.total_gastos_periodo ?? meta.total_gastos ?? meta.importe_total ?? 0
        );
        if (Number.isFinite(metaMonto) && metaMonto !== 0) return metaMonto;

        const metaQty = Number(meta.unidades_compradas ?? meta.total_unidades ?? 0);
        const metaPrecio = Number(meta.precio ?? 0);
        if (Number.isFinite(metaQty) && Number.isFinite(metaPrecio)) {
          return metaQty * metaPrecio;
        }
      }
    }
  }

  return 0;
};

// Calcula el estado elaborado real de un grupo de insumos
// Retorna: 'all' | 'some' | 'none'
function calcElaboradoState(rows = []) {
  if (!rows.length) return 'none';
  const count = rows.filter(r => r.es_elaborado === true).length;
  if (count === 0) return 'none';
  if (count === rows.length) return 'all';
  return 'some'; // mixto
}

// ── Ícono de receta (libro pequeño SVG inline) ─────────────────────────────
function RecetaIcon({ filled = false, size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={filled ? 'var(--color-primary, #3b82f6)' : 'currentColor'}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      {filled && <path d="M9 7h6M9 11h6M9 15h4" stroke="var(--color-primary, #3b82f6)" />}
    </svg>
  );
}

// ─────────────────────────────────────────────
// Modal de configuración de columnas
// ─────────────────────────────────────────────
function ColOrderModal({ open, cols, onSave, onClose, isElaborados, labels = {} }) {
  const [local, setLocal] = React.useState(cols);
  const dragIdx = React.useRef(null);

  React.useEffect(() => { if (open) setLocal(cols); }, [open, cols]);
  if (!open) return null;

  // Columnas fijas de insumos (no se reordenan ni se ocultan)
  const FIXED_INSUMOS = ['Código', 'Nombre', 'U. medida', 'Precio'];

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
        Configurar columnas {isElaborados ? '(elaborados)' : '(no elaborados)'}
      </DialogTitle>
      <DialogContent sx={{ pb: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
          Arrastrá para reordenar · activá/desactivá para mostrar u ocultar
        </Typography>

        {/* Fijas */}
        {FIXED_INSUMOS.map(f => (
          <Box key={f} sx={{
            display: 'flex', alignItems: 'center', gap: 1,
            py: 0.75, px: 1.5, mb: 0.5, borderRadius: 1,
            bgcolor: 'action.hover', opacity: 0.55,
          }}>
            <Typography variant="body2" sx={{ flex: 1, color: 'text.secondary' }}>{f === 'Precio' ? (labels.precio || f) : f}</Typography>
            <Chip label="fija" size="small" sx={{ fontSize: '0.65rem', height: 16 }} />
          </Box>
        ))}

        {/* Reordenables */}
        <Box sx={{ mt: 1 }}>
          {local.map((col, i) => (
            <Box key={col.id} draggable
              onDragStart={() => { dragIdx.current = i; }}
              onDragOver={e => e.preventDefault()}
              onDrop={() => {
                if (dragIdx.current === null || dragIdx.current === i) return;
                const next = [...local];
                const [moved] = next.splice(dragIdx.current, 1);
                next.splice(i, 0, moved);
                dragIdx.current = null;
                setLocal([...next]);
              }}
              sx={{
                display: 'flex', alignItems: 'center', gap: 1,
                py: 0.75, px: 1.5, mb: 0.5,
                border: '1px solid', borderColor: 'divider',
                borderRadius: 1, cursor: 'grab', bgcolor: 'background.paper',
                '&:hover': { borderColor: 'var(--color-primary)', bgcolor: 'action.hover' },
              }}>
              <Typography sx={{ color: 'text.disabled', mr: 0.5, fontSize: '1rem', lineHeight: 1 }}>⠿</Typography>
              {/* Mismo nombre que el título de la columna en la tabla (ej. "Total"
                  se ve como "Precio con merma default ($)" según el modo). */}
              <Typography variant="body2" sx={{ flex: 1 }}>{labels[col.id] || col.label}</Typography>
              <Button
                size="small"
                variant={col.visible ? 'contained' : 'outlined'}
                onClick={() => setLocal(prev => prev.map((c, j) => j === i ? { ...c, visible: !c.visible } : c))}
                sx={{
                  minWidth: 0, px: 1.25, py: 0.25, fontSize: '0.7rem',
                  ...(col.visible && {
                    bgcolor: 'var(--color-primary)',
                    '&:hover': { bgcolor: 'var(--color-primary)', filter: 'brightness(0.9)' },
                  }),
                }}>
                {col.visible ? 'Visible' : 'Oculta'}
              </Button>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2, gap: 1 }}>
        <Button size="small" variant="text" color="inherit" onClick={onClose}>Cancelar</Button>
        <Button size="small" variant="contained"
          onClick={() => { onSave(local); onClose(); }}
          sx={{ bgcolor: 'var(--color-primary)', '&:hover': { bgcolor: 'var(--color-primary)', filter: 'brightness(0.9)' } }}>
          Aplicar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const InsumosTable = forwardRef(function InsumosTable({
  isStaff = false,
  rows = [],
  loading = false,
  onEdit,
  onOpenEditModal,
  onItemsOrdenados,
  onDelete,
  noBusiness = false,
  businessId,
  originalBusinessId,
  groups = [],
  repartoPorRubro = null,
  catalogoRecargando = false,
  selectedGroupId = null,
  discontinuadosGroupId = null,
  elaboradosGroupId = null,
  top20GroupId = null,
  // Map id → puesto (1 = más gasto) del Top 20; viene del ranking de compras.
  puestosTop20 = null,
  // «Nuevos» (07/12/2026): Map id → { alta, sinCompras }, del más nuevo al más viejo.
  altasNuevos = null,
  // «A revisar» (16/12/2026, #236): Map id → fila de GET …/gestion/insumos/consumo, y los adicionados a $ 0.
  consumoRevisar = null,
  sinPrecioRevisar = null,
  // Tocar «Según recetas» abre cuánto aportó cada receta (Diego 17/12/2026).
  onOpenConsumoRecetas,
  onOpenGroupModalForInsumo,
  onCreateGroupFromRubro,
  rubrosMap = new Map(),
  onRefetch,
  onMutateGroups,
  notify,
  todoGroupId = null,
  idsSinAgrup = [],
  onReloadCatalogo,
  forceRefresh,
  precioMode = "promedio",
  totalMode = "gastos",
  orderBy,
  orderDir,
  jumpToInsumoId = null,
  selectedInsumoId = null,
  onIdToIndexChange,
  metaById,
  getAmountForId,
  comprasMap = new Map(),
  comprasLoading = false,
  rangoCompras = null,
  businesses = [],
  branches = [],
  comprasMapByBranch = {},
  onAfterToggleElaborado,
  onAfterToggleElaboradoBulk,
  onOpenRecetaElaborado,
  // Celular (Diego 20/11/2026): lista de 3 columnas en vez de la tabla. arribaCelular = los filtros.
  celular = false,
  arribaCelular = null,
  recetasElaborados = {},
  soloConCompras = false,
  onToggleSoloConCompras,
  // Selección para listas
  selectionMode = null,
  selectedInsumoIds = new Set(),
  onToggleInsumo,
  // Selección igual que en Artículos: la casilla está siempre (si se puede
  // seleccionar) y tildar arranca el modo selección.
  allowSelect = false,
  onToggleMode,
}, ref) {
  const isElaborados = !!elaboradosGroupId && Number(selectedGroupId) === Number(elaboradosGroupId);
  const { desperdicioGlobalPct } = useConfig();
  const listRef = useRef(null);
  const [rubros, setRubros] = useState([]);

  // Alto real de la lista virtualizada: medido del contenedor (no un "100vh -
  // N px" fijo) — mismo criterio que TablaArticulos.jsx, para que siempre
  // llegue hasta abajo sin importar el zoom o el tamaño de pantalla.
  const tablaWrapRef = useRef(null);
  const tablaHeaderRef = useRef(null);
  const [listHeight, setListHeight] = useState(() => (
    typeof window !== "undefined" && window.innerHeight
      ? Math.max(300, window.innerHeight - 220)
      : 600
  ));

  useEffect(() => {
    const wrapEl = tablaWrapRef.current;
    if (!wrapEl || typeof ResizeObserver === "undefined") return;

    const recalcular = () => {
      const wrapH = wrapEl.getBoundingClientRect().height;
      const headerH = tablaHeaderRef.current?.getBoundingClientRect().height || 0;
      setListHeight(Math.max(300, Math.round(wrapH - headerH)));
    };

    recalcular();
    const ro = new ResizeObserver(recalcular);
    ro.observe(wrapEl);
    if (tablaHeaderRef.current) ro.observe(tablaHeaderRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!businessId) {
      setRubros([]);
      return;
    }

    let canceled = false;

    (async () => {
      try {
        const res = await insumosRubrosList(businessId);
        if (!canceled) {
          setRubros(res.items || []);
        }
      } catch (e) {
        if (!canceled) {
          console.error("[InsumosTable] Error cargando rubros:", e);
          setRubros([]);
        }
      }
    })();

    return () => { canceled = true; };
  }, [businessId]);

  const handleAfterAction = useCallback(async () => {
    console.log('🔄 [InsumosTable] Acción completada, iniciando refresh...');

    try {
      console.log('🔄 [1/3] Recargando catálogo...');
      await onReloadCatalogo?.();

      await new Promise(resolve => setTimeout(resolve, 100));

      console.log('🔄 [2/3] Recargando datos...');
      await onRefetch?.();

      console.log('🔄 [3/3] Forzando re-render...');
      forceRefresh?.();

      console.log('✅ Refresh completado');
    } catch (e) {
      console.error('[handleAfterAction] Error:', e);
    }
  }, [onReloadCatalogo, onRefetch, forceRefresh]);

  const rubroNombreMap = useMemo(() => {
    const m = new Map();
    (rubros || []).forEach((r) => {
      if (r && r.codigo != null) {
        m.set(String(r.codigo), r.nombre || "");
      }
    });
    return m;
  }, [rubros]);

  const rubroNombreToInfo = useMemo(() => {
    const m = new Map();
    rubrosMap.forEach((info) => {
      if (info?.nombre) m.set(info.nombre, info);
    });
    return m;
  }, [rubrosMap]);

  const getRubroLabel = useCallback(
    (row) => {
      const code =
        row?.rubro_codigo ?? row?.rubroCodigo ?? row?.codigo_rubro ?? row?.rubro ?? null;

      if (code != null) {
        const rubroInfo = rubrosMap.get(String(code));
        if (rubroInfo?.nombre) return rubroInfo.nombre;
      }

      return row?.rubro_nombre || row?.rubroNombre || (code != null ? String(code) : "Sin rubro");
    },
    [rubrosMap]
  );

  // «A revisar»: columnas propias, en este orden y sin arrastrar.
  const REVISAR_COLS = [
    { id: 'rv_ciclo', label: 'Se compra', width: '.5fr', visible: true },
    { id: 'rv_comprado', label: 'Comprado', width: '.55fr', visible: true },
    { id: 'rv_recetas', label: 'Según recetas', width: '.6fr', visible: true },
    { id: 'rv_dif', label: 'Diferencia', width: '.65fr', visible: true },
  ];

  // ── Drag-and-drop de columnas reordenables ──
  // Columnas fijas (no se mueven): Código, Nombre, Unidad, Precio, [Branches dinámicas], Acciones
  const REORDERABLE_COLS_NO_ELAB = [
    { id: 'desperdicio', label: '% desperdicio default', width: '.7fr', sortKey: 'desperdicio' },
    { id: 'enRecetas', label: 'Uso', width: '.7fr', sortKey: 'enRecetas' },
    { id: 'total', label: 'Total', width: '.7fr', sortKey: 'total' },
    { id: 'compras', label: 'Compras', width: '.65fr', sortKey: 'total_compras' },
  ];
  const REORDERABLE_COLS_ELAB = [
    { id: 'enRecetas', label: 'Uso', width: '.7fr', sortKey: 'enRecetas' },
    { id: 'total', label: 'Total', width: '.6fr', sortKey: 'total' },
    { id: 'vencimiento', label: 'Vencimiento', width: '.6fr', sortKey: null },
    { id: 'fecha', label: 'Últ. modificación', width: '.65fr', sortKey: 'fecha' },
  ];

  const colStorageKey = isElaborados ? 'insumos_col_order_elab' : 'insumos_col_order_no_elab';
  const baseCols = isElaborados ? REORDERABLE_COLS_ELAB : REORDERABLE_COLS_NO_ELAB;

  const [colConfig, setColConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(colStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        const base = baseCols.map(c => {
          const s = parsed.find(p => p.id === c.id);
          return { ...c, visible: s ? s.visible : true };
        });
        const order = parsed.map(p => p.id);
        return base.sort((a, b) => {
          const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
      }
    } catch { }
    return baseCols.map(c => ({ ...c, visible: true }));
  });

  const [colDlgOpen, setColDlgOpen] = useState(false);

  // Resetear colConfig al cambiar entre vista elaborados/no elaborados
  useEffect(() => {
    try {
      const saved = localStorage.getItem(colStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        const base = baseCols.map(c => {
          const s = parsed.find(p => p.id === c.id);
          return { ...c, visible: s ? s.visible : true };
        });
        const order = parsed.map(p => p.id);
        setColConfig(base.sort((a, b) => {
          const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        }));
      } else {
        setColConfig(baseCols.map(c => ({ ...c, visible: true })));
      }
    } catch { }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isElaborados]);

  const saveColConfig = useCallback((newCols) => {
    setColConfig(newCols);
    try {
      localStorage.setItem(colStorageKey,
        JSON.stringify(newCols.map(c => ({ id: c.id, visible: c.visible })))
      );
    } catch { }
  }, [colStorageKey]);

  // Vista Staff (Fase 4): código/nombre/unidad/costo ya son fijas (FIXED_INSUMOS);
  // acá solo queda sumar la fecha. "Última compra" no aplica a un elaborado (no
  // se compra, se fabrica) — se usa la fecha de última modificación en su lugar.
  const enRevisar = esARevisarInsumos(selectedGroupId);
  const visibleCols = useMemo(() => {
    if (enRevisar) return REVISAR_COLS;
    if (isStaff) return [{ id: 'fecha', label: 'Últ. modificación', width: '.65fr', sortKey: 'fecha', visible: true }];
    return colConfig.filter(c => c.visible);
  }, [colConfig, isStaff, enRevisar]);

  const dragColIdx = useRef(null);
  const [dragOverColIdx, setDragOverColIdx] = useState(null);

  const handleColDragStart = useCallback((i) => { dragColIdx.current = i; }, []);
  const handleColDrop = useCallback((i) => {
    if (dragColIdx.current === null || dragColIdx.current === i) return;
    const next = [...colConfig];
    const [moved] = next.splice(dragColIdx.current, 1);
    next.splice(i, 0, moved);
    dragColIdx.current = null;
    saveColConfig(next);
  }, [colConfig, saveColConfig]);

  const branchExtraCols = branches && branches.length > 1
    ? branches.map(() => '.55fr').join(' ')
    : '';
  const puedeSeleccionar = allowSelect || !!selectionMode;
  const checkCol = puedeSeleccionar ? '28px ' : '';

  // Columnas FIJAS al inicio: check, código(.4fr), nombre(2fr), unidad(.35-.45fr), precio(.7fr)
  // Luego van las columnas reordenables (visibleCols)
  // Al final: branches dinámicas + acciones(.4fr)
  // Staff: sin plata (usuaria 10/11) — la columna de precio queda en 0 de ancho y vacía (así no se
  // corren los gridColumn de las filas de rubro).
  const { veMontos = true } = useAccess() || {};
  const sinPrecio = isStaff && !veMontos;
  // Mínimos en px (20/11/2026): a 1100 de ancho el código pisaba el Nombre y el precio se partía en
  // dos renglones ($ arriba, número abajo). El Nombre (2fr) absorbe lo que falte.
  const colPrecio = sinPrecio ? '0px' : 'minmax(104px, .7fr)';
  const fixedStartElab = `${checkCol}minmax(72px, .4fr) minmax(120px, 2fr) minmax(64px, .45fr) ${colPrecio}`;
  const fixedStartNoElab = `${checkCol}minmax(72px, .4fr) minmax(120px, 2fr) minmax(64px, .35fr) ${colPrecio}`;
  const MIN_COL = { desperdicio: 96, compras: 112, total: 88, rv_ciclo: 84, rv_comprado: 84, rv_recetas: 96, rv_dif: 104 };
  const dynCols = visibleCols.map(c => (MIN_COL[c.id] ? `minmax(${MIN_COL[c.id]}px, ${c.width})` : c.width)).join(' ');
  const fixedEnd = branches && branches.length > 1 ? `${branchExtraCols} .4fr` : '.4fr';

  // minmax(0, Nfr): sin esto un título largo ("Precio con merma default ($)")
  // ensanchaba su columna solo en el encabezado y las filas quedaban corridas
  // respecto de los títulos (el Nombre del encabezado quedaba angosto).
  const fr0 = (t) => {
    // Solo las pistas sueltas "Nfr" (fuera de paréntesis) pasan a minmax(0, Nfr).
    const out = []; let depth = 0; let tok = '';
    for (const ch of t + ' ') {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ' ' && depth === 0) {
        if (tok) out.push(/^\d*\.?\d+fr$/.test(tok) ? `minmax(0, ${tok})` : tok);
        tok = '';
      } else tok += ch;
    }
    return out.join(' ');
  };
  const GRID_NO_ELAB = fr0(`${fixedStartNoElab} ${dynCols} ${fixedEnd}`);
  const GRID_ELAB = fr0(`${fixedStartElab} ${dynCols} ${fixedEnd}`);

  const displayCode = (r) =>
    r.codigo_mostrar ||
    (r.codigo_maxi && String(r.codigo_maxi).trim() !== ""
      ? r.codigo_maxi
      : `INS-${r.id}`);

  const precioHeaderLabel =
    precioMode === "promedio"
      ? "Precio promedio ($)"
      : precioMode === "ultima"
        ? "Última compra ($)"
        : "Precio ($)";

  const totalHeaderLabel =
    totalMode === "unidades"
      ? "Total unidades (u.)"
      : totalMode === "gastos"
        ? "Precio con merma default ($)"
        : totalMode === "ratio"
          ? "Ratio ventas"
          : "Total";

  const getDisplayedPrice = (r) => {
    const base = num(r.precio_ref ?? r.precio ?? r.precio_unitario);

    if (precioMode === "promedio") {
      return r.precio_promedio_periodo ?? r.precio_promedio ?? base;
    }

    if (precioMode === "ultima") {
      return r.precio_ultima_compra ?? r.precio_ultimo ?? base;
    }

    return base;
  };

  const getTotalRaw = (r) => {
    switch (totalMode) {
      case "unidades":
        return r.total_unidades_periodo ?? r.unidades_compradas ?? r.total_unidades ?? null;
      case "gastos": {
        // Precio con merma default: precio × (1 + % de desperdicio). Usa el
        // override propio del insumo si tiene uno cargado; si no, cae al
        // desperdicio global de Configuración > Insumos (mismo valor que ya
        // se usa como fallback en el cálculo de costo de recetas).
        const override = num(r.desperdicio_pct_override ?? 0);
        const pct = override > 0 ? override : num(desperdicioGlobalPct ?? 0);
        if (!(pct > 0)) return null;
        const precio = num(getDisplayedPrice(r));
        if (!(precio > 0)) return null;
        return precio * (1 + pct / 100);
      }
      case "ratio":
        return r.ratio_ventas ?? r.ratio ?? r.relacion_ventas ?? null;
      default:
        return null;
    }
  };

  const renderTotalValue = (r) => {
    const raw = getTotalRaw(r);
    if (raw == null) return "-";

    if (totalMode === "unidades") return formatNumber(raw, 0);
    if (totalMode === "gastos") return formatMoney(raw, 2);
    if (totalMode === "ratio") return formatNumber(raw, 2);
    return "-";
  };

  const [sortBy, setSortBy] = useState("nombre");
  const [sortDir, setSortDir] = useState("asc");


  useEffect(() => {
    setSortBy("nombre");
    setSortDir("asc");
  }, [isElaborados]);

  const toggleSort = (key) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir("asc");
    }
  };

  const sortIcon = (key) => {
    if (sortBy !== key) return <span style={{ opacity: 0.25, fontSize: '0.75rem' }}>↕</span>;
    return <span style={{ fontSize: '0.85rem' }}>{sortDir === "asc" ? "▲" : "▼"}</span>;
  };

  const sortedRows = useMemo(() => {
    const getSortValueLocal = (r) => {
      switch (sortBy) {
        case "codigo": return Number(r.codigo_maxi ?? r.id ?? 0);
        case "nombre": return String(r.nombre || "").toLowerCase();
        case "unidad": return String(r.unidad_med || "").toLowerCase();
        case "precio": {
          const base = num(r.precio_ref ?? r.precio ?? r.precio_unitario);
          const v = precioMode === "promedio"
            ? (r.precio_promedio_periodo ?? r.precio_promedio ?? base)
            : precioMode === "ultima"
              ? (r.precio_ultima_compra ?? r.precio_ultimo ?? base)
              : base;
          return num(v) ?? 0;
        }
        case "desperdicio": return num(r.desperdicio ?? r.pct_desperdicio ?? 0) ?? 0;
        case "enRecetas": return num(r.en_recetas ?? 0);
        case "total": return num(r.total_gastos_periodo ?? r.total_gastos ?? r.importe_total ?? r.total_unidades_periodo ?? r.unidades_compradas ?? r.total_unidades ?? 0) ?? 0;
        case "cant_comprada": { const c = comprasMap.get(Number(r.id)); return num(c?.cantidad ?? 0) ?? 0; }
        case "neto_compras": { const c = comprasMap.get(Number(r.id)); return num(c?.neto ?? 0) ?? 0; }
        case "iva_compras": { const c = comprasMap.get(Number(r.id)); return num(c?.iva ?? 0) ?? 0; }
        case "total_compras": { const c = comprasMap.get(Number(r.id)); return c ? (num(c.neto ?? 0) ?? 0) + (num(c.iva ?? 0) ?? 0) : 0; }
        case "fecha": return new Date(r.updated_at || r.created_at || 0).getTime();
        default: return 0;
      }
    };

    const arr = [...rows];
    arr.sort((a, b) => {
      const va = getSortValueLocal(a);
      const vb = getSortValueLocal(b);

      if (typeof va === "string" || typeof vb === "string") {
        const r = String(va).localeCompare(String(vb), "es", { sensitivity: "base", numeric: true });
        return sortDir === "asc" ? r : -r;
      }

      const na = Number(va ?? 0);
      const nb = Number(vb ?? 0);
      return sortDir === "asc" ? na - nb : nb - na;
    });

    return arr;
  }, [rows, sortBy, sortDir, precioMode, comprasMap]);

  const groupedRows = useMemo(() => {
    const map = new Map();

    for (const r of sortedRows) {
      const rubroLabel = getRubroLabel(r);
      if (!map.has(rubroLabel)) {
        const infoByNombre = rubroNombreToInfo.get(rubroLabel);
        if (infoByNombre) {
          map.set(rubroLabel, { rows: [], codigo: String(infoByNombre.codigo), es_elaborador: infoByNombre.es_elaborador === true });
        } else {
          const rubroCodigo = String(r?.rubro_codigo ?? r?.rubro ?? '');
          const rubroInfo = rubroCodigo ? rubrosMap.get(rubroCodigo) : null;
          map.set(rubroLabel, { rows: [], codigo: rubroCodigo, es_elaborador: rubroInfo?.es_elaborador === true });
        }
      }
      map.get(rubroLabel).rows.push(r);
    }

    const groups = Array.from(map.entries()).map(([label, groupData]) => {
      const groupRows = groupData.rows;
      let comprasMonto = 0;
      groupRows.forEach((r) => {
        const c = comprasMap.get(Number(r.id));
        if (c) comprasMonto += (Number(c.neto ?? 0) + Number(c.iva ?? 0));
      });

      return {
        label,
        codigo: groupData.codigo,
        es_elaborador: groupData.es_elaborador,
        rows: groupRows,
        __ventasMonto: comprasMonto,
      };
    });

    groups.sort((a, b) => {
      if (!sortBy || sortBy === 'monto') {
        if ((b.__ventasMonto || 0) !== (a.__ventasMonto || 0)) {
          return (b.__ventasMonto || 0) - (a.__ventasMonto || 0);
        }
        return String(a.label).localeCompare(String(b.label), "es", { sensitivity: "base", numeric: true });
      }

      const repA = a.rows[0];
      const repB = b.rows[0];
      if (!repA || !repB) return 0;

      const getSortValueGroup = (r) => {
        switch (sortBy) {
          case "codigo": return Number(r.codigo_maxi ?? r.id ?? 0);
          case "nombre": return String(r.nombre || "").toLowerCase();
          case "unidad": return String(r.unidad_med || "").toLowerCase();
          case "precio": {
            const base = num(r.precio_ref ?? r.precio ?? r.precio_unitario);
            const v = precioMode === "promedio"
              ? (r.precio_promedio_periodo ?? r.precio_promedio ?? base)
              : precioMode === "ultima"
                ? (r.precio_ultima_compra ?? r.precio_ultimo ?? base)
                : base;
            return num(v) ?? 0;
          }
          case "desperdicio": return num(r.desperdicio ?? r.pct_desperdicio ?? 0) ?? 0;
          case "total": return num(r.total_gastos_periodo ?? r.total_gastos ?? r.importe_total ?? r.total_unidades_periodo ?? 0) ?? 0;
          case "cant_comprada": { const c = comprasMap.get(Number(r.id)); return num(c?.cantidad ?? 0) ?? 0; }
          case "neto_compras": { const c = comprasMap.get(Number(r.id)); return num(c?.neto ?? 0) ?? 0; }
          case "iva_compras": { const c = comprasMap.get(Number(r.id)); return num(c?.iva ?? 0) ?? 0; }
          case "total_compras": { const c = comprasMap.get(Number(r.id)); return c ? (num(c.neto ?? 0) ?? 0) + (num(c.iva ?? 0) ?? 0) : 0; }
          case "fecha": return new Date(r.updated_at || r.created_at || 0).getTime();
          default: return 0;
        }
      };

      const va = getSortValueGroup(repA);
      const vb = getSortValueGroup(repB);

      if (typeof va === "string" || typeof vb === "string") {
        const r = String(va).localeCompare(String(vb), "es", { sensitivity: "base", numeric: true });
        return sortDir === "asc" ? r : -r;
      }

      const na = Number(va ?? 0);
      const nb = Number(vb ?? 0);
      return sortDir === "asc" ? na - nb : nb - na;
    });

    return groups;
  }, [sortedRows, getRubroLabel, metaById, sortBy, sortDir, precioMode, comprasMap, rubrosMap, rubroNombreToInfo]);

  // ── Detección de agrupación específica para el header de totales ─────────
  const isAgrupEspecifica = useMemo(() => {
    if (!selectedGroupId) return false;
    const g = (groups || []).find(x => Number(x.id) === Number(selectedGroupId));
    if (!g) return false;
    if (esDiscontinuadosGroup(g)) return false;
    if (todoGroupId && Number(selectedGroupId) === Number(todoGroupId)) return false;
    if (isElaborados) return false; // solo tiene sentido en vista no-elaborados
    return true;
  }, [selectedGroupId, groups, todoGroupId, isElaborados]);

  const agrupacionInfo = useMemo(() => {
    if (!isAgrupEspecifica) return null;
    const g = (groups || []).find(x => Number(x.id) === Number(selectedGroupId));
    const ids = (rows || []).map(r => Number(r.id)).filter(n => Number.isFinite(n) && n > 0);

    let totalCompras = 0;
    const byBranch = {};

    for (const id of ids) {
      const c = comprasMap.get(id);
      if (c) totalCompras += Number(c.neto ?? 0) + Number(c.iva ?? 0);

      for (const branch of (branches || [])) {
        const bKey = branch.id;
        const bMap = comprasMapByBranch[bKey] || comprasMapByBranch[String(bKey)];
        const bEntry = bMap ? bMap.get(id) : null;
        if (bEntry) {
          const amt = Number(bEntry.neto ?? 0) + Number(bEntry.iva ?? 0);
          byBranch[bKey] = (byBranch[bKey] || 0) + amt;
        }
      }
    }

    return {
      nombre: g?.nombre || '',
      count: ids.length,
      totalCompras,
      comprasByBranch: byBranch,
    };
  }, [isAgrupEspecifica, selectedGroupId, groups, rows, comprasMap, comprasMapByBranch, branches]);

  const flatRows = useMemo(() => {
    const out = [];

    // El encabezado de agrupación repetía el nombre que ya está en el selector
    // de la izquierda (pedido de Diego, 02/11): no se muestra más.
    if (false && agrupacionInfo && groupedRows.length > 0) {
      out.push({
        type: "agrupacion-header",
        key: "AGRUP-HEADER",
        label: agrupacionInfo.nombre,
        count: agrupacionInfo.count,
        totalCompras: agrupacionInfo.totalCompras,
        comprasByBranch: agrupacionInfo.comprasByBranch,
      });
    }

    // «A revisar»: una sola lista, de mayor a menor diferencia en pesos.
    if (esARevisarInsumos(selectedGroupId)) {
      const dif = (r) => Math.abs(consumoRevisar?.get?.(Number(r.id))?.diferencia_pesos || 0);
      const todos = groupedRows.flatMap((g) => g.rows).sort((a, b) => dif(b) - dif(a));
      todos.forEach((r) => out.push({ type: "insumo", data: r, key: `insumo-${r.id}` }));
      return out;
    }

    // Top 20: sin divisiones (pedido de Diego, 02/11) — una sola lista
    // ordenada por puesto (1 = el de más gasto en compras).
    // «Nuevos» (Diego 07/12/2026): una sola lista, del más nuevo al más viejo, con la fecha de alta.
    if (esNuevosInsumos(selectedGroupId)) {
      const orden = new Map([...(altasNuevos?.keys?.() || [])].map((id, k) => [Number(id), k]));
      const todos = groupedRows.flatMap((g) => g.rows);
      todos.sort((a, b) => (orden.get(Number(a.id)) ?? 1e9) - (orden.get(Number(b.id)) ?? 1e9));
      todos.forEach((r) => out.push({
        type: "insumo", data: r, key: `insumo-${r.id}`,
        nuevo: altasNuevos?.get?.(Number(r.id)) || null,
      }));
      return out;
    }

    // «Sin agrupación» sin separar por rubro, como las vistas automáticas (Diego 07/12/2026). En una carga
    // inicial (más de SIN_AGRUP_PLANA_MAX sin agrupar) se mantienen los rubros: sirven para ordenar.
    const enTodo = !!todoGroupId && !!selectedGroupId && Number(selectedGroupId) === Number(todoGroupId);
    if (enTodo) {
      const todos = groupedRows.flatMap((g) => g.rows);
      if (todos.length > 0 && todos.length <= SIN_AGRUP_PLANA_MAX) {
        todos.forEach((r) => out.push({ type: "insumo", data: r, key: `insumo-${r.id}` }));
        return out;
      }
    }

    const enTop20 = !!top20GroupId && !!selectedGroupId && Number(selectedGroupId) === Number(top20GroupId);
    if (enTop20) {
      const todos = groupedRows.flatMap((g) => g.rows);
      const p = (r) => puestosTop20?.get(Number(r.id)) ?? 999;
      todos.sort((a, b) => p(a) - p(b));
      todos.forEach((r) => out.push({
        type: "insumo", data: r, key: `insumo-${r.id}`,
        puesto: puestosTop20?.get(Number(r.id)) ?? null,
      }));
      return out;
    }

    groupedRows.forEach((group) => {
      const elaboradoState = calcElaboradoState(group.rows);

      out.push({
        type: "rubro",
        label: group.label,
        codigo: group.codigo,
        es_elaborador: group.es_elaborador,
        elaboradoState,
        isElaborado: elaboradoState !== 'none',
        isMixto: elaboradoState === 'some',
        rows: group.rows,
        key: `rubro-${group.label || "sin-rubro"}`,
        __ventasMonto: group.__ventasMonto || 0,
      });

      group.rows.forEach((r) => {
        out.push({
          type: "insumo",
          data: r,
          key: `insumo-${r.id}`,
        });
      });
    });

    return out;
  }, [groupedRows, agrupacionInfo, top20GroupId, selectedGroupId, puestosTop20, altasNuevos, todoGroupId, consumoRevisar]);

  const idsVisibles = useMemo(
    () => flatRows.filter((r) => r.type === "insumo").map((r) => Number(r.data?.id)).filter(Number.isFinite),
    [flatRows]);

  // EditarItemModal necesita recorrer EXACTAMENTE lo que el usuario ve (este
  // orden agrupado por rubro + el sort/filtro de esta tabla), no el maestro
  // crudo que le llega a InsumosMain por props — se avisa hacia arriba porque
  // el estado del modal vive en InsumosMain, no acá.
  const itemsOrdenados = useMemo(
    () => flatRows.filter((r) => r.type === "insumo").map((r) => {
      const d = r.data;
      // EditarItemModal espera nombres genéricos (rubro/unidad/precio); los
      // datos crudos del insumo usan rubro_nombre/unidad_med/precio_ref.
      return {
        ...d,
        rubro: d.rubro_nombre || d.rubroNombre || d.rubro || '',
        unidad: d.unidad_med || d.unidad || '',
        precio: d.precio_ref ?? d.precio ?? '',
      };
    }),
    [flatRows]);
  // Solo se avisa cuando la lista cambia DE VERDAD (Diego 06/11/2026: "toco Artículos y no cambia la
  // pantalla"). Avisar en cada render armaba un bucle: el padre guardaba un array nuevo, se volvía a
  // renderizar esta tabla, salía otro array igual… ~60 veces por segundo, aun oculta. Ese bucle no
  // dejaba terminar la navegación (React Router la hace como transición y las actualizaciones
  // urgentes la interrumpían siempre): la URL cambiaba pero la pantalla no.
  const firmaOrdenadosRef = useRef(null);
  useEffect(() => {
    const firma = itemsOrdenados.map((d) => `${d.id}|${d.nombre}|${d.rubro}|${d.unidad}|${d.precio}|${d.origen ?? ''}`).join('\n');
    if (firma === firmaOrdenadosRef.current) return;
    firmaOrdenadosRef.current = firma;
    onItemsOrdenados?.(itemsOrdenados);
  }, [itemsOrdenados, onItemsOrdenados]);

  const idToIndex = useMemo(() => {
    const m = new Map();
    flatRows.forEach((row, i) => {
      if (row.type === "insumo") {
        const id = Number(row.data?.id);
        if (Number.isFinite(id)) m.set(id, i);
      }
    });
    return m;
  }, [flatRows]);

  // idToIndex se recalcula muchas veces mientras cargan los insumos (cada tanda de
  // datos rearma el mapa). El salto de scroll debe dispararse UNA sola vez por pedido
  // (cuando cambia jumpToInsumoId), no cada vez que idToIndex cambia — por eso el efecto
  // depende solo de jumpToInsumoId y lee el mapa más fresco vía ref en cada poll, en vez
  // de reiniciar el poll entero (y volver a scrollear) cada vez que idToIndex se recalcula.
  const idToIndexRef = useRef(idToIndex);
  useEffect(() => { idToIndexRef.current = idToIndex; }, [idToIndex]);

  useEffect(() => {
    const id = Number(jumpToInsumoId);
    if (!Number.isFinite(id) || id <= 0) return;

    let cancelled = false;
    let tries = 0;
    const tick = () => {
      if (cancelled) return;
      const index = idToIndexRef.current.get(id);
      if (index == null) {
        tries += 1;
        if (tries > 25) return;
        setTimeout(tick, 80);
        return;
      }
      listRef.current?.scrollToIndex?.(index);
    };

    const t0 = setTimeout(tick, 40);
    return () => { cancelled = true; clearTimeout(t0); };
  }, [jumpToInsumoId]);

  const lastIndexSigRef = useRef("");

  useEffect(() => {
    if (!onIdToIndexChange) return;
    const keys = Array.from(idToIndex.keys());
    const sig = `${idToIndex.size}|${keys[0] ?? ""}|${keys[keys.length - 1] ?? ""}`;
    if (sig === lastIndexSigRef.current) return;
    lastIndexSigRef.current = sig;
    onIdToIndexChange(idToIndex);
  }, [idToIndex, onIdToIndexChange]);

  const grupoSeleccionado = useMemo(() => {
    if (!selectedGroupId) return null;
    const n = Number(selectedGroupId);
    if (!Number.isFinite(n)) return null;
    return (groups || []).find((g) => Number(g.id) === n) || null;
  }, [groups, selectedGroupId]);

  const isGrupoDiscontinuados = !!grupoSeleccionado && esDiscontinuadosGroup(grupoSeleccionado);

  const isTodoView =
    todoGroupId && selectedGroupId && Number(selectedGroupId) === Number(todoGroupId);

  // Top 20 es automática y de solo lectura — sin ningún ícono de gestión,
  // ni por rubro ni por insumo (no hay membresía persistida que editar).
  const isTop20View =
    (!!top20GroupId && !!selectedGroupId && Number(selectedGroupId) === Number(top20GroupId))
    || esNuevosInsumos(selectedGroupId) // «Nuevos»: también automática y de solo lectura
    || esARevisarInsumos(selectedGroupId); // «A revisar»: ídem

  // Resumen para el aviso de Sin Agrupación: cuántos insumos hay en total y
  // cuántos de ellos tienen un destino sin ambigüedad (su rubro vive en una
  // única agrupación real hoy), agrupados por destino para el botón de mover
  // todos juntos de una.
  const resumenSinAgrupacion = useMemo(() => {
    if (!isTodoView) return null;
    let total = 0, conDestino = 0;
    const porDestino = new Map();
    groupedRows.forEach((group) => {
      const dest = repartoPorRubro?.get(norm(group.label)) || [];
      const n = group.rows.length;
      total += n;
      if (dest.length === 1) {
        conDestino += n;
        const key = Number(dest[0].groupId);
        if (!porDestino.has(key)) porDestino.set(key, { nombre: dest[0].nombre, ids: [] });
        group.rows.forEach((r) => porDestino.get(key).ids.push(Number(r.id)));
      }
    });
    return { total, conDestino, porDestino };
  }, [isTodoView, groupedRows, repartoPorRubro]);

  // El catálogo de insumos y las agrupaciones se recargan por separado (dos
  // queries distintas) — mientras CUALQUIERA de las dos está recargando
  // (catalogoRecargando), este resumen puede calcular mal por una fracción
  // de segundo (ej. "778 sin agrupación" saltando antes de asentarse en el
  // número real). En vez de esperar un tiempo fijo (que además demora la
  // actualización real), se congela el último valor estable mientras
  // recarga y se actualiza apenas termina — nunca llega a pintarse el salto.
  const [resumenEstable, setResumenEstable] = useState(resumenSinAgrupacion);
  useEffect(() => {
    if (catalogoRecargando) return;
    setResumenEstable(resumenSinAgrupacion);
  }, [resumenSinAgrupacion, catalogoRecargando]);

  const [moviendoBulk, setMoviendoBulk] = useState(false);
  const moverTodosConDestino = useCallback(async () => {
    if (!resumenSinAgrupacion?.porDestino?.size) return;
    setMoviendoBulk(true);
    try {
      for (const [groupId, info] of resumenSinAgrupacion.porDestino) {
        await insumoGroupAddMultipleItems(groupId, info.ids, originalBusinessId || businessId);
      }
      notify?.(`Movidos ${resumenSinAgrupacion.conDestino} insumos`, 'success');
      await handleAfterAction();
    } catch (e) {
      console.error('MOVER_BULK_SIN_AGRUPACION_ERROR', e);
      notify?.('No se pudieron mover todos los insumos', 'error');
    } finally {
      setMoviendoBulk(false);
    }
  }, [resumenSinAgrupacion, originalBusinessId, businessId, notify, handleAfterAction]);

  // Celular: qué muestra la columna del medio (recordado en este navegador).
  const [modoCel, setModoCel] = useState(() => { try { return localStorage.getItem('lz-cel-ins-modo') || 'costo'; } catch { return 'costo'; } });
  const cambiarModoCel = (m) => { setModoCel(m); try { localStorage.setItem('lz-cel-ins-modo', m); } catch { /* sin storage */ } };

  if (loading) {
    return <p style={{ padding: 16 }}>Cargando insumos...</p>;
  }

  if (celular) {
    const compraDe = (r) => { const c = comprasMap.get(Number(r.id)); return c ? (Number(c.neto ?? 0) + Number(c.iva ?? 0)) : 0; };
    // En el celular, de lo que más se compra a lo que menos: rubros y, adentro, insumos.
    const gruposCel = [...groupedRows].sort((x, y) => (y.__ventasMonto || 0) - (x.__ventasMonto || 0));
    // «Nuevos»: del más nuevo al más viejo, con la fecha de alta (07/12/2026).
    const enNuevos = esNuevosInsumos(selectedGroupId);
    const ordenNuevo = new Map([...(altasNuevos?.keys?.() || [])].map((id, k) => [Number(id), k]));
    const filasNuevos = enNuevos ? groupedRows.flatMap((g) => g.rows.map((r) => ({ r, g })))
      .sort((a, b) => (ordenNuevo.get(Number(a.r.id)) ?? 1e9) - (ordenNuevo.get(Number(b.r.id)) ?? 1e9)) : null;
    const filas = (enNuevos ? [{ rows: filasNuevos, nuevos: true }] : gruposCel).flatMap((g) => (g.nuevos ? g.rows : [...g.rows].sort((x, y) => compraDe(y) - compraDe(x)).map((r) => ({ r, g })))).map(({ r, g: gr }) => {
      const g = gr;
      const compra = compraDe(r);
      const pct = g.__ventasMonto > 0 && compra > 0 ? (compra / g.__ventasMonto) * 100 : 0;
      const precio = getDisplayedPrice(r);
      return {
        key: String(r.id),
        nombre: r.nombre,
        sub: esARevisarInsumos(selectedGroupId) && consumoRevisar?.get?.(Number(r.id))
          ? (() => { const c = consumoRevisar.get(Number(r.id)); const p = Number(c.diferencia_pct || 0); return `${p > 0 ? '+' : '−'}${Math.abs(Math.round(p))} % · ${c.ciclo} · ${p > 0 ? 'se compró de más' : 'recetas piden más'}`; })()
          : enNuevos
          ? `Alta ${fechaAlta(altasNuevos?.get?.(Number(r.id))?.alta)}${altasNuevos?.get?.(Number(r.id))?.sinCompras ? ' · ⚠ sin compras' : ''}`
          : [r.unidad_med ? `por ${String(r.unidad_med).toLowerCase()}` : null, g.label].filter(Boolean).join(' · '),
        medio: modoCel === 'compras' ? (compra > 0 ? fmtCelular(compra, 0) : '—') : (precio > 0 ? fmtCelular(precio, 2) : '—'),
        pct: pct > 0 ? `${pct.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : '—',
        onClick: () => onOpenRecetaElaborado?.(r),
      };
    });
    const modosCel = [{ id: 'costo', label: 'Costo' }, { id: 'compras', label: 'Compras' }];
    // «A revisar» en el celular: de mayor a menor diferencia en pesos, con la diferencia en las columnas.
    if (esARevisarInsumos(selectedGroupId)) {
      const filasRv = groupedRows.flatMap((g) => g.rows)
        .map((r) => ({ r, c: consumoRevisar?.get?.(Number(r.id)) }))
        .filter((x) => x.c)
        .sort((a, b) => Math.abs(b.c.diferencia_pesos || 0) - Math.abs(a.c.diferencia_pesos || 0))
        .map(({ r, c }) => {
          const p = Number(c.diferencia_pct || 0), d = Number(c.diferencia_pesos || 0);
          return {
            key: String(r.id),
            nombre: r.nombre,
            sub: `${c.ciclo} · ${p > 0 ? 'se compró de más' : 'las recetas piden más'}`,
            medio: `${d > 0 ? '+' : '−'}${fmtCelular(Math.abs(d), 0)}`,
            pct: `${p > 0 ? '+' : '−'}${Math.abs(Math.round(p)).toLocaleString('es-AR')} %`,
            // En «A revisar» tocar la fila abre el detalle por receta (Diego 17/12/2026).
            onClick: () => (onOpenConsumoRecetas ? onOpenConsumoRecetas(r, c) : onOpenRecetaElaborado?.(r)),
          };
        });
      return (
        <div style={{ height: '100%', overflowY: 'auto' }}>
          <ListaCelular arriba={arribaCelular} columnas={{ medio: 'DIFERENCIA', pct: '%' }} filas={filasRv}
            vacio="Nada para revisar: lo comprado cierra con las recetas." />
        </div>
      );
    }
    return (
      <div style={{ height: '100%', overflowY: 'auto' }}>
        <ListaCelular
          arriba={arribaCelular}
          modos={modosCel} modo={modoCel} onModo={cambiarModoCel}
          columnas={{ medio: modoCel === 'compras' ? 'COMPRAS' : 'COSTO', pct: '% RUBRO' }}
          filas={filas}
          vacio="No hay insumos en esta vista."
        />
      </div>
    );
  }

  const ITEM_HEIGHT = 48;

  return (
    <div className="tabla-articulos-inner" style={{ height: '100%' }}>
      <div ref={tablaWrapRef} style={{ height: '100%', width: "100%", position: "relative" }}>
        {/* HEADER sticky */}
        <div ref={tablaHeaderRef} className="table-col-header">
          {enRevisar && Array.isArray(sinPrecioRevisar) && sinPrecioRevisar.length > 0 && (
            <Box sx={{ px: 1.75, py: 1, mb: 1, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', fontSize: '0.8rem', lineHeight: 1.5 }}>
              <b>Adicionados sin precio (no suman):</b>{' '}
              {sinPrecioRevisar.slice(0, 6).map((x) => `${x.nombre} ${Math.round(x.unidades).toLocaleString('es-AR')} u`).join(' · ')}
              {sinPrecioRevisar.length > 6 ? ` · y ${sinPrecioRevisar.length - 6} más` : ''}
              <span style={{ display: 'block', color: '#94a3b8' }}>El plato ya trae lo suyo en la receta. Lo que tiene una resta en su receta (un reemplazo) sí cuenta.</span>
            </Box>
          )}
          {isTodoView && resumenEstable && resumenEstable.total > 0 && (
            <Box sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              px: 1.75, py: 1, mb: 1, borderRadius: 2,
              bgcolor: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.85rem',
            }}>
              <span>
                ⚠️ Hay <strong>{resumenEstable.total}</strong> insumo{resumenEstable.total === 1 ? '' : 's'} sin agrupación.
                {resumenEstable.conDestino > 0 ? ' Su rubro ya pertenece a una, así que se pueden acomodar.' : ''}
              </span>
              {resumenEstable.conDestino > 0 && (
                <Button
                  size="small" variant="outlined" color="warning"
                  onClick={moverTodosConDestino} disabled={moviendoBulk}
                  sx={{ whiteSpace: 'nowrap', flex: '0 0 auto' }}
                >
                  {moviendoBulk ? 'Moviendo…' : `Mover los ${resumenEstable.conDestino} que tienen destino`}
                </Button>
              )}
            </Box>
          )}
          <div
            className="table-col-header-inner insumos-header lz-centrar"
            style={{ gridTemplateColumns: isElaborados ? GRID_ELAB : GRID_NO_ELAB, gap: 8 }}
          >
            {puedeSeleccionar && (
              <div className="c-keep" data-tour="insumos-marcar" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <input type="checkbox"
                  checked={!!selectionMode && idsVisibles.length > 0 && idsVisibles.every((id) => selectedInsumoIds.has(id))}
                  onChange={() => {
                    if (!selectionMode) { onToggleMode?.('list'); return; }
                    const todos = idsVisibles.every((id) => selectedInsumoIds.has(id));
                    idsVisibles.forEach((id) => { if (todos === selectedInsumoIds.has(id)) onToggleInsumo?.(id); });
                  }}
                  title={!selectionMode ? "Seleccionar insumos" : "Seleccionar / deseleccionar todos"}
                />
              </div>
            )}
            <div onClick={() => toggleSort("codigo")} className="col-sortable c-keep">
              Código {sortIcon("codigo")}
            </div>
            <div onClick={() => toggleSort("nombre")} className="col-sortable c-keep">
              Nombre {sortIcon("nombre")}
            </div>
            <div onClick={() => toggleSort("unidad")} className="col-sortable" title="Unidad de medida">
              Unidad {sortIcon("unidad")}
            </div>
            {sinPrecio ? <div /> : (
            <div onClick={() => toggleSort("precio")} className="col-sortable">
              {precioHeaderLabel} {sortIcon("precio")}
            </div>
            )}

            {/* Columnas reordenables (drag-and-drop) */}
            {visibleCols.map((col, colIdx) => {
              const isDragOver = dragOverColIdx === colIdx && dragColIdx.current !== colIdx;
              const dragStyle = {
                cursor: 'grab',
                borderLeft: isDragOver ? '3px solid var(--color-primary)' : '3px solid transparent',
                background: isDragOver ? 'color-mix(in srgb, var(--color-primary) 12%, transparent)' : undefined,
                transition: 'all 0.1s',
                display: 'flex', alignItems: 'center', gap: 4,
              };
              const dragProps = {
                draggable: true,
                onDragStart: (e) => { e.stopPropagation(); handleColDragStart(colIdx); },
                onDragOver: (e) => { e.preventDefault(); setDragOverColIdx(colIdx); },
                onDragLeave: () => setDragOverColIdx(null),
                onDrop: (e) => { e.stopPropagation(); handleColDrop(colIdx); setDragOverColIdx(null); },
              };

              if (String(col.id).startsWith('rv_')) {
                const t = { rv_ciclo: 'Se compra', rv_comprado: 'Comprado', rv_recetas: 'Según recetas', rv_dif: 'Diferencia' }[col.id];
                const ayuda = {
                  rv_ciclo: 'Cada cuánto se compra. Cada insumo se compara en sus últimos 3 ciclos, hasta donde su proveedor tiene cargado.',
                  rv_comprado: 'Lo comprado en el período del insumo, en su unidad de compra.',
                  rv_recetas: 'Lo que tendrían que haber usado las recetas: vendido + salidas de stock × receta, con elaborados, desperdicio y mermas. Tocá el número para ver cuánto usó cada receta.',
                  rv_dif: 'Comprado − según recetas. Arriba: se compró de más. Abajo: las recetas piden más de lo que se compró.',
                }[col.id];
                return (
                  <div key={col.id} title={ayuda} style={{ display: 'flex', alignItems: 'center', justifyContent: col.id === 'rv_ciclo' ? 'center' : 'flex-end', paddingRight: 6 }}>
                    {t}
                  </div>
                );
              }
              if (col.id === 'compras') {
                return (
                  <div key="compras" {...dragProps} style={dragStyle}>
                    <div
                      onClick={() => toggleSort("total_compras")}
                      className="col-sortable"
                      style={{ color: comprasLoading ? 'var(--color-border)' : 'var(--color-primary)', fontSize: '0.85rem' }}
                      title="Total compras del período (clic para ver detalle)"
                    >
                      Compras{comprasLoading ? ' ⟳' : ''} ($) {sortIcon("total_compras")}
                    </div>
                    <span
                      onClick={() => onToggleSoloConCompras?.()}
                      title={soloConCompras ? 'Mostrando solo con compras — click para ver todos' : 'Filtrar: solo insumos con compras'}
                      style={{
                        cursor: 'pointer', fontSize: '0.8rem',
                        opacity: soloConCompras ? 1 : 0.35,
                        color: soloConCompras ? 'var(--color-primary)' : 'inherit',
                        lineHeight: 1, userSelect: 'none',
                      }}
                    >
                      👁
                    </span>
                  </div>
                );
              }
              if (col.id === 'total') {
                return (
                  <div key="total" {...dragProps} onClick={() => toggleSort("total")} className="col-sortable" style={dragStyle}>
                    {totalHeaderLabel} {sortIcon("total")}
                  </div>
                );
              }
              if (col.id === 'desperdicio') {
                return (
                  <div key="desperdicio" {...dragProps} onClick={() => toggleSort("desperdicio")} className="col-sortable" style={{ ...dragStyle, justifyContent: 'center' }}>
                    % desperdicio default {sortIcon("desperdicio")}
                  </div>
                );
              }
              if (col.id === 'enRecetas') {
                return (
                  <div key="enRecetas" {...dragProps} onClick={() => toggleSort("enRecetas")} className="col-sortable" style={{ ...dragStyle, justifyContent: 'center' }}>
                    Uso {sortIcon("enRecetas")}
                  </div>
                );
              }
              if (col.id === 'vencimiento') {
                return (
                  <div key="vencimiento" {...dragProps} style={dragStyle}>
                    Vencimiento
                  </div>
                );
              }
              if (col.id === 'fecha') {
                return (
                  <div key="fecha" {...dragProps} onClick={() => toggleSort("fecha")} className="col-sortable" style={dragStyle}
                    title="Fecha del último cambio del insumo: precio, receta o datos">
                    Últ. modificación {sortIcon("fecha")}
                  </div>
                );
              }
              return null;
            })}

            {/* Branches dinámicas (al final, fijas) */}
            {!isElaborados && branches && branches.length > 1 && branches.map(branch => (
              <div
                key={branch.id}
                style={{ fontSize: '0.7rem', fontWeight: 700, textAlign: 'center', color: branch.color || 'var(--color-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                title={`Compras — ${branch.name}`}
              >
                {branch.name}
              </div>
            ))}

            <div style={{ textAlign: "center", display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {!isStaff && (
                <IconButton
                  size="medium"
                  onClick={() => setColDlgOpen(true)}
                  title="Configurar columnas"
                  sx={{ p: 0.25, opacity: 0.55, '&:hover': { opacity: 1 } }}
                >
                  <TuneIcon sx={{ fontSize: 20, color: 'black' }} />
                </IconButton>
              )}
            </div>
          </div>
        </div>

        {/* CONTENIDO (virtualizado) */}
        {flatRows.length === 0 ? (
          <div style={{ padding: 16, color: "#777" }}>
            {noBusiness
              ? "Seleccioná un negocio para ver sus insumos."
              : "No hay insumos en este filtro."}
          </div>
        ) : (
          <VirtualList
            ref={listRef}
            rows={flatRows}
            rowHeight={ITEM_HEIGHT}
            overscan={10}
            height={listHeight}
            getRowId={(row) => {
              if (row?.type === "insumo") {
                const id = Number(row?.data?.id);
                return Number.isFinite(id) ? id : null;
              }
              return null;
            }}
            renderRow={({ row, style }) => {
              // ── HEADER DE AGRUPACIÓN ──
              if (row.type === "agrupacion-header") {
                return (
                  <div
                    style={{
                      ...style,
                      display: "grid",
                      alignItems: "center",
                      gridTemplateColumns: GRID_NO_ELAB,
                      gap: 8,
                      background: "color-mix(in srgb, var(--color-primary) 8%, transparent)",
                      borderBottom: "2px solid color-mix(in srgb, var(--color-primary) 30%, transparent)",
                      padding: "0 4px",
                      fontWeight: 600,
                    }}
                  >
                    {selectionMode && <div />}
                    <div
                      style={{
                        gridColumn: selectionMode ? "2 / 6" : "1 / 5",
                        color: "#1e1e2e",
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontSize: '0.85rem',
                      }}
                    >
                      {row.label}
                    </div>

                    {/* Columnas reordenables: total compras en la celda compras, el resto vacío */}
                    {visibleCols.map(col => {
                      if (col.id === 'compras') {
                        return (
                          <div
                            key="compras"
                            style={{
                              textAlign: 'right',
                              color: 'var(--color-primary)',
                              fontWeight: 700,
                              fontSize: '0.85rem',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {row.totalCompras > 0
                              ? `$${row.totalCompras.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
                              : '—'}
                          </div>
                        );
                      }
                      return <div key={col.id} />;
                    })}

                    {/* Totales por sucursal (solo cuando hay 2+ branches en modo "Todas") */}
                    {branches && branches.length > 1 && branches.map(branch => {
                      const amt = row.comprasByBranch?.[branch.id] || row.comprasByBranch?.[String(branch.id)] || 0;
                      const branchColor = branch.color || 'var(--color-primary)';
                      return (
                        <div
                          key={branch.id}
                          style={{
                            textAlign: 'right',
                            fontSize: '0.78rem',
                            color: amt > 0 ? branchColor : '#94a3b8',
                            fontWeight: 600,
                            fontVariantNumeric: 'tabular-nums',
                            paddingRight: 4,
                          }}
                        >
                          {amt > 0
                            ? `$${amt.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
                            : '—'}
                        </div>
                      );
                    })}

                    {/* Celda de acciones vacía */}
                    <div />
                  </div>
                );
              }

              // ── HEADER DE RUBRO ──
              if (row.type === "rubro") {
                const repartoDeRubro = isTodoView ? (repartoPorRubro?.get(norm(row.label)) || []) : null;

                return (
                  <div
                    className="table-section-row"
                    style={{
                      ...style,
                      display: "grid",
                      alignItems: "center",
                      gridTemplateColumns: isElaborados ? GRID_ELAB : GRID_NO_ELAB,
                    }}
                  >
                    {puedeSeleccionar ? (() => {
                      const idsRubro = (row.rows || []).map((x) => Number(x.id)).filter(Number.isFinite);
                      const todos = !!selectionMode && idsRubro.length > 0 && idsRubro.every((id) => selectedInsumoIds.has(id));
                      return (
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {selectionMode && <input type="checkbox" checked={todos}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => {
                              if (!selectionMode) onToggleMode?.('list');
                              idsRubro.forEach((id) => { if (todos === selectedInsumoIds.has(id)) onToggleInsumo?.(id); });
                            }} />}
                        </div>
                      );
                    })() : <div />}
                    <div
                      style={{
                        gridColumn: "2 / -1",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span>
                        {row.label || "Sin rubro"}
                        {row.isMixto && (
                          <span
                            title="Este rubro tiene insumos elaborados y no elaborados mezclados"
                            style={{ marginLeft: 6, fontSize: '0.7rem', color: 'var(--color-warning, #f59e0b)', opacity: 0.8 }}
                          >
                            ⚡ mixto
                          </span>
                        )}
                        {repartoDeRubro && repartoDeRubro.length === 1 && (
                          <span style={{ marginLeft: 8, fontSize: '0.78rem', color: '#64748b', fontWeight: 400 }}>
                            pertenece a <strong style={{ color: '#15803d' }}>{repartoDeRubro[0].nombre}</strong>
                          </span>
                        )}
                        {repartoDeRubro && repartoDeRubro.length === 0 && (
                          <span style={{ marginLeft: 8, fontSize: '0.78rem', color: '#b45309', fontWeight: 600 }}>
                            rubro sin agrupar
                          </span>
                        )}
                      </span>

                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {!isTop20View && <InsumoRubroAccionesMenu
                          rubroLabel={row.label || "Sin rubro"}
                          rubroCodigo={row.codigo || null}
                          isElaborado={row.isElaborado}
                          isMixto={row.isMixto}
                          elaboradoState={row.elaboradoState}
                          insumoIds={row.rows.map((r) => r.id)}
                          groups={groups}
                          reparto={repartoDeRubro ?? undefined}
                          selectedGroupId={selectedGroupId}
                          discontinuadosGroupId={discontinuadosGroupId}
                          onRefetch={handleAfterAction}
                          notify={notify}
                          onMutateGroups={onMutateGroups}
                          onCreateGroupFromRubro={onCreateGroupFromRubro}
                          todoGroupId={todoGroupId}
                          isTodoView={isTodoView}
                          onReloadCatalogo={onReloadCatalogo}
                          onAfterAction={handleAfterAction}
                          onAfterRubroUpdate={handleAfterAction}
                          businessId={originalBusinessId || businessId}
                          onAfterToggleElaboradoBulk={onAfterToggleElaboradoBulk}
                        />}
                      </div>
                    </div>
                  </div>
                );
              }

              // ── FILA DE INSUMO ──
              const r = row.data;
              const repartoDelInsumo = isTodoView
                ? (repartoPorRubro?.get(norm(r.rubro_nombre || r.rubroNombre || '')) || [])
                : null;

              const isSelected = Number(r.id) === Number(selectedInsumoId);
              const shouldHighlight = jumpToInsumoId && Number(r.id) === Number(jumpToInsumoId);

              // Datos de receta del elaborado (si existe)
              const recetaData = r.es_elaborado ? (recetasElaborados[String(r.id)] || recetasElaborados[Number(r.id)]) : null;
              const tieneReceta = !!recetaData && recetaData.costoTotal > 0;

              return (
                <div
                  data-insumo-id={r.id}
                  className={`table-item-row lz-centrar${isSelected ? " is-selected" : ""}${shouldHighlight ? " highlight-jump" : ""}`}
                  style={{
                    ...style,
                    display: "grid",
                    alignItems: "center",
                    gridTemplateColumns: isElaborados ? GRID_ELAB : GRID_NO_ELAB,
                    fontSize: "0.9rem",
                    gap: 8,
                    ...(isSelected ? { position: "relative" } : {}),
                    ...(r.estado === "pendiente_aprobacion" ? { background: "#f3f4f6", color: "#9ca3af", pointerEvents: "none", opacity: 0.8 } : {}),
                  }}
                  title={r.estado === "pendiente_aprobacion" ? "Pendiente de aprobación" : undefined}
                >
                  {isSelected && <div className="row-left-bar" />}
                  {puedeSeleccionar && (
                    <div className="c-keep" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {/* Igual que en Artículos: la columna queda reservada y la
                          casilla aparece al arrancar la selección desde el encabezado. */}
                      {selectionMode && <input
                        type="checkbox"
                        checked={!!selectionMode && selectedInsumoIds.has(Number(r.id))}
                        onChange={() => {
                          if (!selectionMode) onToggleMode?.('list');
                          onToggleInsumo?.(Number(r.id));
                        }}
                        onClick={e => e.stopPropagation()}
                      />}
                    </div>
                  )}
                  <div
                    className="c-keep"
                    onClick={(e) => { e.stopPropagation(); onOpenEditModal?.(r); }}
                    title="Editar insumo"
                    style={{ cursor: 'pointer', color: '#3C9BD6', fontWeight: 600 }}
                  >
                    {/* Top 20: puesto por gasto, en gris */}
                    {row.puesto != null && (
                      <span title="Puesto en el Top 20 por gasto en compras ($)" style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8', marginRight: 6 }}>{row.puesto}</span>
                    )}
                    <span style={{ textDecoration: 'underline', textDecorationColor: 'rgba(60,155,214,.35)', textUnderlineOffset: 2 }}>
                      {displayCode(r)}
                    </span>
                  </div>

                  {/* Nombre: con indicador si tiene receta cargada */}
                  <div className="c-keep" title={r.nombre} style={{ display: 'flex', alignItems: 'center', gap: 4, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: 36, flexShrink: 0, justifyContent: 'flex-start' }}>
                      {(r.es_elaborado || r.tiene_receta) && (
                        <span
                          title={tieneReceta
                            ? `Tiene receta — costo $${recetaData.costoTotal.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`
                            : 'Sin receta cargada'}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 14, flexShrink: 0, fontSize: '0.7rem', cursor: 'pointer',
                            color: tieneReceta ? '#6366f1' : '#cbd5e1',
                          }}
                          onClick={() => onOpenRecetaElaborado?.(r)}
                        >
                          {tieneReceta ? '●' : '○'}
                        </span>
                      )}
                      {(() => {
                        const desp = num(r.desperdicio_pct_override ?? r.desperdicio ?? r.pct_desperdicio ?? 0);
                        if (!desp) return null;
                        return (
                          <span
                            title={`Merma cargada — ${desp.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}
                            style={{
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                              fontSize: '1rem', lineHeight: 1, background: '#fdeaea',
                            }}
                          >
                            🔻
                          </span>
                        );
                      })()}
                    </div>
                    {row.nuevo ? (
                      // «Nuevos» (07/12/2026): abajo del nombre, la fecha de alta y si todavía no se compró.
                      <span onClick={() => onOpenRecetaElaborado?.(r)}
                        style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, cursor: 'pointer' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', lineHeight: 1.2 }}>{r.nombre}</span>
                        <span style={{ fontSize: '0.7rem', color: '#94a3b8', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                          Alta {fechaAlta(row.nuevo.alta)}
                          {row.nuevo.sinCompras && <span style={{ color: '#c2410c', fontWeight: 600 }}> · ⚠ sin compras</span>}
                        </span>
                      </span>
                    ) : (
                    <span
                      onClick={() => onOpenRecetaElaborado?.(r)}
                      style={{
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >
                      {r.nombre}
                    </span>
                    )}
                  </div>

                  <div>{r.unidad_med || "-"}</div>
                  {sinPrecio ? <div /> : (
                  <div
                    title={
                      r.precio_promedio
                        ? `Promedio compras 90d: ${formatMoney(r.precio_promedio, 4)}\nÚltima compra: ${formatMoney(r.precio_ultima_compra, 4)}`
                        : 'Precio de referencia (sin compras registradas)'
                    }
                    style={{ cursor: 'help', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatMoney(getDisplayedPrice(r), 2)}
                    {r.precio_promedio && Math.abs(Number(r.precio_promedio) - Number(r.precio_ref)) / (Number(r.precio_ref) || 1) > 0.05 && (
                      <span title="Diferencia >5% entre precio ref y promedio de compras" style={{ color: '#f59e0b', marginLeft: 3, fontSize: '0.75rem' }}>⚠</span>
                    )}
                  </div>
                  )}

                  {isElaborados ? (
                    <>
                      {/* Celdas reordenables (siguiendo el orden de visibleCols) */}
                      {visibleCols.map(col => {
                        if (col.id === 'enRecetas') {
                          return (
                            <div key="enRecetas" style={{ textAlign: 'center' }}>
                              <UsoInsumoCell
                                n={Number(r.en_recetas ?? 0)}
                                insumoId={r.id}
                                businessId={originalBusinessId || businessId}
                                onOpenUso={() => onOpenRecetaElaborado?.(r, { initialTab: 'uso', saltarSelector: true })}
                              />
                            </div>
                          );
                        }
                        if (col.id === 'total') {
                          return <div key="total">{renderTotalValue(r)}</div>;
                        }
                        if (col.id === 'vencimiento') {
                          return <div key="vencimiento">{r.vencimiento ? formatDate(r.vencimiento) : "-"}</div>;
                        }
                        if (col.id === 'fecha') {
                          return (
                            <div key="fecha" style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                              {formatDate(r.updated_at || r.created_at)}
                            </div>
                          );
                        }
                        return null;
                      })}

                      <div className="c-keep" style={{ textAlign: "center", display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minWidth: 0, overflow: 'hidden' }}>
                        {!isTop20View && <InsumoAccionesMenu
                          insumo={r}
                          groups={groups}
                          reparto={repartoDelInsumo ?? undefined}
                          selectedGroupId={selectedGroupId}
                          discontinuadosGroupId={discontinuadosGroupId}
                          todoGroupId={todoGroupId}
                          onRefetch={handleAfterAction}
                          onReloadCatalogo={onReloadCatalogo}
                          notify={notify}
                          onMutateGroups={onMutateGroups}
                          onAfterMutation={handleAfterAction}
                          onAfterToggleElaborado={onAfterToggleElaborado}
                          onCreateGroupFromInsumo={onOpenGroupModalForInsumo}
                          onOpenRecetaElaborado={onOpenRecetaElaborado}
                          onOpenEditModal={onOpenEditModal}
                          businessId={originalBusinessId || businessId}
                          staffMode={isStaff}
                          rubrosMap={rubrosMap}
                        />}
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Celdas reordenables (siguiendo el orden de visibleCols) */}
                      {visibleCols.map(col => {
                        if (String(col.id).startsWith('rv_')) {
                          const c = consumoRevisar?.get?.(Number(r.id));
                          const u0 = String(c?.unidad || r.unidad_med || '').trim().toLowerCase();
                          const u = { k: 'kg', kg: 'kg', l: 'l', lt: 'l', u: 'u', m: 'm', g: 'g', gr: 'g' }[u0] || u0;
                          const n = (v, d = 1) => (v == null ? '—' : `${Number(v).toLocaleString('es-AR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : d })} ${u}`);
                          const celda = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', paddingRight: 6, whiteSpace: 'nowrap' };
                          if (!c) return <div key={col.id} style={{ ...celda, color: '#94a3b8' }}>—</div>;
                          if (col.id === 'rv_ciclo') {
                            return (
                              <div key={col.id} style={{ textAlign: 'center', fontSize: '0.8rem', color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                                title={`Se compra cada ${c.cada_dias || '?'} días. Comparado del ${fechaCorta(c.desde)} al ${fechaCorta(c.hasta)}.`}>
                                {c.ciclo}
                              </div>
                            );
                          }
                          if (col.id === 'rv_comprado') return <div key={col.id} style={celda}>{n(c.comprado)}</div>;
                          if (col.id === 'rv_recetas') {
                            if (!onOpenConsumoRecetas) return <div key={col.id} style={celda}>{n(c.segun_recetas)}</div>;
                            return (
                              <div key={col.id} style={celda}>
                                <span role="button" tabIndex={0} title="Ver cuánto usó cada receta"
                                  onClick={(e) => { e.stopPropagation(); onOpenConsumoRecetas(r, c); }}
                                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenConsumoRecetas(r, c); } }}
                                  style={{ cursor: 'pointer', color: '#2492C8', textDecoration: 'underline', textDecorationStyle: 'dotted', textUnderlineOffset: 3 }}>
                                  {n(c.segun_recetas)}
                                </span>
                              </div>
                            );
                          }
                          const pct = Number(c.diferencia_pct || 0);
                          const deMas = pct > 0;
                          const color = deMas ? '#c2410c' : '#2563eb';
                          return (
                            <div key={col.id} style={{ ...celda, lineHeight: 1.2 }}
                              title={deMas ? 'Se compró más de lo que piden las recetas' : 'Las recetas piden más de lo que se compró'}>
                              <span style={{ color, fontWeight: 700 }}>{deMas ? '+' : '−'}{Math.abs(pct).toLocaleString('es-AR', { maximumFractionDigits: 0 })} %</span>
                              <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b' }}>
                                {deMas ? '+' : '−'}$ {Math.abs(Math.round(c.diferencia_pesos || 0)).toLocaleString('es-AR')}
                              </span>
                            </div>
                          );
                        }
                        if (col.id === 'desperdicio') {
                          const ov = num(r.desperdicio_pct_override ?? 0);
                          const pct = ov > 0 ? ov : num(desperdicioGlobalPct ?? 0);
                          return (
                            <div key="desperdicio" style={{ textAlign: 'center' }}>
                              {pct > 0
                                ? (
                                  <span
                                    title={ov > 0 ? 'Desperdicio propio de este insumo' : 'Desperdicio global (Configuración > Insumos) — este insumo no tiene uno propio'}
                                    style={{ fontWeight: ov > 0 ? 600 : 400, color: ov > 0 ? 'inherit' : '#64748b' }}
                                  >
                                    {formatNumber(pct, 1)}%
                                  </span>
                                )
                                : <span style={{ color: '#94a3b8' }}>—</span>}
                            </div>
                          );
                        }
                        if (col.id === 'enRecetas') {
                          return (
                            <div key="enRecetas" style={{ textAlign: 'center' }}>
                              <UsoInsumoCell
                                n={Number(r.en_recetas ?? 0)}
                                insumoId={r.id}
                                businessId={originalBusinessId || businessId}
                                onOpenUso={() => onOpenRecetaElaborado?.(r, { initialTab: 'uso', saltarSelector: true })}
                              />
                            </div>
                          );
                        }
                        if (col.id === 'total') {
                          return <div key="total">{renderTotalValue(r)}</div>;
                        }
                        if (col.id === 'compras') {
                          return (
                            <ComprasCell
                              key="compras"
                              insumoId={r.id}
                              insumoNombre={r.nombre}
                              insumoUnidad={r.unidad_med || ''}
                              comprasEntry={comprasMap.get(Number(r.id))}
                              from={rangoCompras?.from}
                              to={rangoCompras?.to}
                              businessId={originalBusinessId || businessId}
                              businesses={businesses}
                              loading={comprasLoading}
                            />
                          );
                        }
                        return null;
                      })}

                      {branches && branches.length > 1 && branches.map(branch => {
                        const bMap = comprasMapByBranch[branch.id] || comprasMapByBranch[String(branch.id)];
                        const bEntry = bMap ? bMap.get(Number(r.id)) : null;
                        const bTotal = bEntry ? (Number(bEntry.neto ?? 0) + Number(bEntry.iva ?? 0)) : 0;
                        return (
                          <div
                            key={branch.id}
                            style={{ fontSize: '0.78rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: bTotal > 0 ? (branch.color || 'var(--color-primary)') : '#94a3b8', paddingRight: 4 }}
                          >
                            {bTotal > 0 ? `$${bTotal.toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : '—'}
                          </div>
                        );
                      })}
                      <div className="c-keep" style={{ textAlign: "center", display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, minWidth: 0, overflow: 'hidden' }}>
                        {!isTop20View && <InsumoAccionesMenu
                            insumo={r}
                            groups={groups}
                            reparto={repartoDelInsumo ?? undefined}
                            selectedGroupId={selectedGroupId}
                            discontinuadosGroupId={discontinuadosGroupId}
                            todoGroupId={todoGroupId}
                            onRefetch={handleAfterAction}
                            onReloadCatalogo={onReloadCatalogo}
                            notify={notify}
                            onMutateGroups={onMutateGroups}
                            onAfterMutation={handleAfterAction}
                            onAfterToggleElaborado={onAfterToggleElaborado}
                            onCreateGroupFromInsumo={onOpenGroupModalForInsumo}
                            onOpenRecetaElaborado={onOpenRecetaElaborado}
                            onOpenEditModal={onOpenEditModal}
                            businessId={originalBusinessId || businessId}
                            staffMode={isStaff}
                            rubrosMap={rubrosMap}
                          />}
                      </div>
                    </>
                  )}
                </div>
              );
            }}
          />
        )}
      </div>
      <ColOrderModal
        labels={{ total: totalHeaderLabel, precio: precioHeaderLabel }}
        open={colDlgOpen}
        cols={colConfig}
        onSave={saveColConfig}
        onClose={() => setColDlgOpen(false)}
        isElaborados={isElaborados}
      />
    </div>
  );
});

export default InsumosTable;