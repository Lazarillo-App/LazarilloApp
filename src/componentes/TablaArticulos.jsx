// src/componentes/TablaArticulos.jsx
/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useDeferredValue,
} from "react";
import { esFormula, limpiarFormula, evaluarFormula } from '@/utils/formulaPrecio';
import { Snackbar, Alert, Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box, Chip, useMediaQuery } from "@mui/material";

import SubrubroAccionesMenu from "./SubrubroAccionesMenu";
import ArticuloAccionesMenu from "./ArticuloAccionesMenu";
import VentasCell from "./VentasCell";
import UnidadesSelector, { etiquetaVentas } from "./UnidadesSelector";
import VirtualList from "./shared/VirtualList";
import RecetaModal from "./RecetaModal";
import { ensureTodo, getExclusiones } from "../servicios/apiAgrupacionesTodo";
import { BusinessesAPI, RecetasAPI, invalidateHttpCache, httpBiz } from "@/servicios/apiBusinesses";
import EditarItemModal from "./EditarItemModal";
import { showConfirm } from "@/servicios/appConfirm";
import LinkChainIcon from "./LinkChainIcon";
import { IconButton, Tooltip } from "@mui/material";  // sumarlo al import de MUI que ya tenés
import TuneIcon from '@mui/icons-material/Tune';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { getRedondeoConfig, saveRedondeoConfig } from '@/utils/redondeoUtils';
import { esVendenPocoGroup, esARevisarGroup, MOTIVOS_A_REVISAR, esNuevosGroup, fechaAlta, SIN_AGRUP_PLANA_MAX } from '@/utils/articuloGruposEspeciales';
import { nombreAgrupacionVisible } from '@/utils/agrupacionNombre';
import { codigoPosArticulo, codigoNumericoOrden } from '@/utils/codigoArticulo';
import { useConfig } from '@/context/ConfigContext';
import { BASE } from "@/servicios/apiBase";
import RubroEditModal from './RubroEditModal';
import { useOrganization } from '@/context/OrganizationContext';
import { useAccess } from '@/context/AccessContext';
import { useQueryClient } from '@tanstack/react-query';
import { useArticlesTree } from '@/hooks/useArticlesTree';
import { qk } from '@/lib/reactQueryClient';
import "../css/TablaArticulos.css";
import { useAbrirGuia, useSectorGuia, pasosDelSector } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';
import SpotlightTour from './SpotlightTour';
import AvisoSinCosto from '@/componentes/AvisoSinCosto';
import ChipsServicio from '@/componentes/ChipsServicio';
import ListaCelular from '@/componentes/base/ListaCelular';
import { usePasosHeader, refTour, seVe } from '@/componentes/asistente/pasosHeader';

/* ---------------- utils ---------------- */
// Misma paleta de respaldo que ArticleListSelector/PriceListConfigModal,
// para listas de precio sin color propio asignado.
const DEFAULT_LIST_COLORS = ['#2492C8', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
const clean = (s) => String(s ?? "").trim();
const isSin = (s) => {
  const v = clean(s).toLowerCase();
  return (
    v === "" ||
    v === "sin categoría" ||
    v === "sin categoria" ||
    v === "sin subrubro"
  );
};
const prefer = (...vals) => {
  for (const v of vals) if (!isSin(v)) return clean(v);
  return clean(vals[0] ?? "");
};
const getDisplayCategoria = (a) =>
  prefer(a?.categoria, a?.raw?.categoria, a?.raw?.raw?.categoria);
const getDisplaySubrubro = (a) =>
  prefer(a?.subrubro, a?.raw?.subrubro, a?.raw?.raw?.subrubro);

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const normalizeVenta = (venta, precioFallback = 0) => {
  if (!venta) return { qty: 0, amount: 0 };
  const qty = toNum(
    venta.qty ?? venta.quantity ?? venta.cantidad ?? venta.unidades ??
    venta.total_u ?? venta.total_qty ?? venta.qty_sum ?? venta.qtyMap
  );
  let amount = toNum(
    venta.calcAmount ?? venta.amount ?? venta.total ?? venta.total_amount ??
    venta.importe ?? venta.monto ?? venta.amountMap
  );
  if ((!amount || amount === 0) && qty > 0) {
    const p = toNum(venta.precio ?? precioFallback);
    if (p > 0) amount = qty * p;
  }
  return { qty, amount };
};

const getId = (x) => {
  const raw =
    x?.article_id ?? x?.articulo_id ?? x?.articuloId ?? x?.idArticulo ??
    x?.id ?? x?.codigo ?? x?.codigoArticulo;
  const id = Number(raw);
  // id !== 0 — acepta negativos (artículos manuales)
  return Number.isFinite(id) && id !== 0 ? id : null;
};

const num = (v) => Number(v ?? 0);
const fmt = (v, d = 0) =>
  Number(v ?? 0).toLocaleString("es-AR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

const fmtCurrency = (v) => {
  try {
    const n = Number(v ?? 0);
    if (!Number.isFinite(n)) return "—";
    return new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return String(v || "");
  }
};

const esTodoGroup = (g) => {
  const n = String(g?.nombre || "").trim().toUpperCase();
  return (
    n === "TODO" || n === "SIN AGRUPACION" || n === "SIN AGRUPACIÓN" ||
    n === "SIN AGRUPAR" || n === "SIN GRUPO"
  );
};

const esDiscontinuadosGroup = (g) => {
  const n = String(g?.nombre || "").trim().toUpperCase();
  return n === "DISCONTINUADOS" || n === "DESCONTINUADOS";
};

const esTop20Group = (g) => {
  const n = String(g?.nombre || "").trim().toUpperCase();
  return n === "TOP 20";
};
// Top 20 y «Venden poco»: vistas automáticas por ventas, de solo lectura.
const esVistaVentas = (g) => esTop20Group(g) || esVendenPocoGroup(g) || esARevisarGroup(g) || esNuevosGroup(g);

const TABLE_TEXT = "#111827";
const TABLE_MUTED = "#6b7280";
const SECTION_TEXT = "#374151";
const SECTION_BG = "#f4f6f8";
const HEADER_BG = "#f1f5f9";
const HEADER_TEXT = "#1e293b";

/* ── Celda de rentabilidad: número %, barra absoluta 0–100, marca del objetivo ── */
const RENT_BAR_W = 120;
const RENT_ESCALA_MAX = 100; // escala absoluta: costo% = precio
function BarraRentabilidad({ costoPct, objetivo, supera, individual, onFijar }) {
  const [hover, setHover] = React.useState(false);
  if (!(costoPct > 0) || !(objetivo > 0)) {
    return <span style={{ color: TABLE_MUTED, fontSize: '0.82rem' }}>—</span>;
  }
  const fillPct = Math.min(costoPct / RENT_ESCALA_MAX, 1) * 100;
  const markPct = Math.min(objetivo / RENT_ESCALA_MAX, 1) * 100;
  const verde = '#57BB7F', verdeInk = '#16a34a';
  const rojo = '#DF6B60', rojoInk = '#dc2626';
  const naranja = '#f3ad33', naranjaInk = '#f3ad33';
  // Objetivo propuesto: techo del costo% actual, sin decimales (spec §6)
  const propuesto = Math.ceil(costoPct - 1e-9);
  const cambia = propuesto !== objetivo && propuesto > 0;
  // Cuando el costo% supera el objetivo pero cae en la MISMA decena (ej: objetivo 45,
  // costo 47 → ambos en los 40s), es un exceso leve → naranja en vez de rojo.
  const mismaDecena = Math.floor(costoPct / 10) === Math.floor(objetivo / 10);
  const excesoLeve = supera && mismaDecena;
  const barColor = supera ? (excesoLeve ? naranja : rojo) : verde;
  const inkColor = supera ? (excesoLeve ? naranjaInk : rojoInk) : verdeInk;
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
      <span style={{ fontWeight: 700, fontSize: '0.82rem', color: inkColor, fontVariantNumeric: 'tabular-nums' }}>
        {fmt(costoPct, 1)}%
      </span>
      <span style={{ position: 'relative', width: RENT_BAR_W, height: 7, background: '#E6EBEF', borderRadius: 4, flex: `0 1 ${RENT_BAR_W}px`, minWidth: 36 }}>
        <span style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 4,
          width: `${fillPct}%`, background: barColor, transition: 'width .25s ease, background .25s ease'
        }} />
        <span style={{
          position: 'absolute', top: -3, width: 2, height: 13, background: '#4A555F', borderRadius: 1,
          left: `${markPct}%`, transition: 'left .25s ease'
        }} />
      </span>
      {/* El objetivo ES el control (spec §6.1 opción D): clic para fijarlo en el costo% actual */}
      <span
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={(e) => { e.stopPropagation(); if (cambia && onFijar) onFijar(propuesto); }}
        title={cambia ? `Fijar el objetivo en ${propuesto}% (costo % actual redondeado hacia arriba)` : 'El objetivo ya coincide con el costo % actual'}
        style={{
          fontSize: '0.72rem', whiteSpace: 'nowrap', userSelect: 'none',
          cursor: cambia ? 'pointer' : 'default', borderRadius: 5, transition: 'all .15s ease',
          ...(hover && cambia
            ? { background: '#EAF4FB', color: '#2A7DB5', fontWeight: 700, border: '1px solid #C9D9E6', padding: '1px 6px' }
            : { color: individual ? '#6366f1' : TABLE_MUTED, borderBottom: cambia ? '1px dashed #C4CCD2' : '1px solid transparent', padding: '1px 0' }),
        }}
      >
        obj {fmt(objetivo, 0)}%
        {hover && cambia && (<><span style={{ color: '#7FB4D8', fontWeight: 700, margin: '0 3px' }}>→</span>{propuesto}%</>)}
      </span>
    </div>
  );
}

function ColOrderModal({ open, cols, onSave, onClose }) {
  const [local, setLocal] = React.useState(cols);
  const dragIdx = React.useRef(null);

  React.useEffect(() => { if (open) setLocal(cols); }, [open, cols]);
  if (!open) return null;

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
        Configurar columnas
      </DialogTitle>
      <DialogContent sx={{ pb: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
          Arrastrá para reordenar · activá/desactivá para mostrar u ocultar
        </Typography>

        {/* Fijas */}
        {['Código', 'Nombre', 'Ventas'].map(f => (
          <Box key={f} sx={{
            display: 'flex', alignItems: 'center', gap: 1,
            py: 0.75, px: 1.5, mb: 0.5, borderRadius: 1,
            bgcolor: 'action.hover', opacity: 0.55,
          }}>
            <Typography variant="body2" sx={{ flex: 1, color: 'text.secondary' }}>{f}</Typography>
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
              <Typography variant="body2" sx={{ flex: 1 }}>{col.label}</Typography>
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

// Vista Staff (Fase 4): columnas fijas, no configurables — código/nombre/ventas
// ya están siempre fijos fuera de colConfig (ver header/filas más abajo).
const STAFF_COLS = [
  { id: 'costo', label: 'Costo', width: '.35fr', visible: true },
  { id: 'ultimaModificacion', label: 'Últ. modificación', width: '.4fr', visible: true },
];
// Staff según sus permisos (Diego 11/11/2026): precio y % de costo solo si el rol los habilita.
// Montos en plata (costo y precio) solo con 'ver_precio' (usuaria 10/11: el staff común no ve
// plata; ve ventas en unidades, el Top 20 y la última modificación).
const staffColsDe = (puede) => [
  ...(puede('ver_precio') ? [STAFF_COLS[0], { id: 'precio', label: 'Precio', width: '.35fr', visible: true }] : []),
  ...(puede('ver_costo_pct') ? [{ id: 'rentabilidad', label: 'Costo %', width: puede('ver_objetivo') ? '250px' : '.35fr', visible: true }] : []),
  STAFF_COLS[1],
];

/* ---------------- componente principal ---------------- */
/* Tooltip del ⚠ de la fila: qué insumos de la receta no se compran hace rato y desde cuándo.
   Solo las filas con advertencia llevan tooltip (el nombre del artículo no lo necesita). */
function textoAlertaReceta(recetaData) {
  const semanas = Number(recetaData?.alertaSemanas) || null;
  const lista = Array.isArray(recetaData?.alertas) ? recetaData.alertas : [];
  const titulo = semanas
    ? `La receta tiene insumos sin compras hace más de ${semanas} semana${semanas === 1 ? '' : 's'}:`
    : 'La receta tiene insumos sin compras recientes';
  if (!lista.length) return titulo;
  const fecha = (iso) => {
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d && m && y ? `${d}/${m}/${y}` : iso;
  };
  const renglones = lista.map((x) => `• ${x.nombre} — ${x.fechaUltimaCompra ? `no se compra desde el ${fecha(x.fechaUltimaCompra)}` : 'sin compras registradas'}`);
  return [titulo, ...renglones].join(String.fromCharCode(10)); // salto de línea del tooltip nativo
}

export default function TablaArticulos({
  // { etiqueta, precios: { [codigo]: precio } } — precio de la lista del POS de la sucursal que se
  // mira (ArticulosMain → /price-list/por-sucursal). null = precio de siempre.
  preciosSucursal = null,
  // Letra A/B/C por artículo según el ingreso del período (A = hasta el 80 % del ingreso,
  // B = 80–95 %, C = último 5 %) y % acumulado, calculados en ArticulosMain.
  abcVentas = null,
  acumuladoVentas = null,
  motivosARevisar = null, // «A revisar» (#167): Map id → motivo
  altasNuevos = null, // «Nuevos» (07/12/2026): Map id → fecha de alta, del más nuevo al más viejo
  isStaff = false,
  filtroBusqueda = "",
  agrupacionSeleccionada,
  agrupaciones = [],
  agrupacionesAll = null,
  agrupacionesLoading = false,
  categoriaSeleccionada,
  refetchAgrupaciones,
  fechaDesdeProp,
  fechaHastaProp,
  ventasPorArticulo = new Map(),
  ventasLoading = false,
  onCategoriasLoaded,
  onIdsVisibleChange,
  activeBizId,
  rootBizId = null,
  reloadKey = 0,
  onTodoInfo,
  onTotalResolved,
  onGroupCreated,
  visibleIds,
  listItemDetails = null,
  onMutateGroups,
  jumpToArticleId,
  selectedArticleId,
  tableHeaderMode = "cat-first",
  modalTreeMode = "cat-first",
  onDiscontinuadoChange,
  onDiscontinuarBloque,
  discIds: discIdsProp,
  orgAssignedIds = null,
  orgGroups = null,
  precioHeaderExtra = null,
  recetasCostos = {},
  priceConfig = { byArticle: {}, byRubro: {}, byAgrupacion: {} },
  globalCostoIdeal = 30,
  onPriceConfigSave,
  onBulkManualSave,
  onSaved,
  branches = [],
  ventasMapByBranch = {},
  recetasElaborados = {},
  selectionMode = null,
  selectedIds = new Set(),
  onToggleSelected,
  onSelectAll,
  onToggleMode,
  linkByArticleId = new Map(),
  nameById = new Map(),
  onRemoveMemberFromLink,
  onDeleteLink,
  totalBizAmount = 0,
  onRedondeoChange,
  priceLists = [],
  currentPriceListId = null,
  isPriceListFavorite = true,
  calcPrecioPorLista,
  currentPriceList = null,
  onVisibleSubrubroChange,
  priceListsByList = {},
  soloConVentas = false,
  onToggleSoloConVentas,
  unidadesModo = 'ventas',
  onUnidadesModo,
  onAddMembersToLink,
  editingGroup = null,
  // Celular (Diego 20/11/2026): lista de 3 columnas en vez de la tabla. arribaCelular = los filtros.
  celular = false,
  arribaCelular = null,
  // Ventas por servicio del POS: { servicios, servicio, onServicio } (Diego 04/12/2026).
  filtroServicio = null,
}) {
  const fechaDesde = fechaDesdeProp;
  const fechaHasta = fechaHastaProp;

  const [todoGroupId, setTodoGroupId] = useState(null);
  const [excludedIds, setExcludedIds] = useState(new Set());

  // 🆕 Escuchar evento de "incluir de vuelta" (cuando se reactiva un artículo desde Discontinuados)
  // Limpia los IDs del Set excludedIds para que vuelvan a verse en Sin Agrupación al instante.
  useEffect(() => {
    const handler = (ev) => {
      const ids = (ev?.detail?.ids || []).map(Number).filter(Number.isFinite);
      if (!ids.length) return;
      setExcludedIds(prev => {
        const next = new Set(prev);
        let changed = false;
        for (const id of ids) {
          if (next.delete(id)) changed = true;
        }
        return changed ? next : prev;
      });
    };
    window.addEventListener('articulos:include-back', handler);
    return () => window.removeEventListener('articulos:include-back', handler);
  }, []);

  const [objetivos, setObjetivos] = useState({});
  const [manuales, setManuales] = useState({});

  // Escuchar eventos de undo para limpiar objetivos locales
  useEffect(() => {
    const onClearLocal = (e) => {
      const { articleIds } = e.detail || {};
      if (!Array.isArray(articleIds) || articleIds.length === 0) return;
      setObjetivos(prev => {
        const next = { ...prev };
        articleIds.forEach(id => { delete next[String(id)]; });
        return next;
      });
    };
    window.addEventListener('articulos:clear-local-objetivos', onClearLocal);
    return () => window.removeEventListener('articulos:clear-local-objetivos', onClearLocal);
  }, []);

  // Objetivo cambiado desde la receta (u otro lado): reflejarlo en la barra de la tabla
  useEffect(() => {
    const onObjetivoChanged = (e) => {
      const { articleId, objetivo } = e.detail || {};
      if (articleId == null || objetivo == null) return;
      setObjetivos(prev => ({ ...prev, [String(articleId)]: Number(objetivo) }));
    };
    window.addEventListener('objetivo:changed', onObjetivoChanged);
    return () => window.removeEventListener('objetivo:changed', onObjetivoChanged);
  }, []);

  const [manualesIndividuales, setManualesIndividuales] = useState(new Set());
  const [usarChipIds, setUsarChipIds] = useState(new Set());   // ids cuyo precio vino del chip USAR (→ SUG.)
  const [snack, setSnack] = useState({ open: false, msg: "", type: "success" });
  const [blockObjetivos, setBlockObjetivos] = useState({});
  const [pendingObjConfirm, setPendingObjConfirm] = useState(null);
  const [blockManuales, setBlockManuales] = useState({});
  const [bulkPctDlg, setBulkPctDlg] = useState(null);
  const [clearDlg, setClearDlg] = useState(null);
  const [ventasVista, setVentasVista] = useState('U');
  // Staff nunca ve facturación — además de ocultar el botón de cambiar a "$"
  // más abajo, esto asegura que no quede en "$" por ningún otro camino.
  useEffect(() => { if (isStaff && ventasVista !== 'U') setVentasVista('U'); }, [isStaff, ventasVista]);
  const [lastAppliedPct, setLastAppliedPct] = useState({});
  const [redondeoConfig, setRedondeoConfig] = useState({ valor: null, mostrarModal: true });
  // El input de % (agrupación/rubro) muestra como placeholder el último % aplicado —
  // al hacer foco para cargar uno nuevo, ese placeholder se oculta (no hace falta
  // "borrarlo", nunca fue un valor real, pero quedaba ahí como si lo fuera).
  const [focusedPctKey, setFocusedPctKey] = useState(null);
  const [visibleSubrubro, setVisibleSubrubro] = useState(null);
  const [dragOverColIdx, setDragOverColIdx] = useState(null);
  const [promoComponentIds, setPromoComponentIds] = useState(() => new Set());
  const [promoIds, setPromoIds] = useState(() => new Set());
  const [ventaSinPromoMap, setVentaSinPromoMap] = useState({});
  const { staffPuede = () => true } = useAccess() || {};
  const staffVeObjetivo = !isStaff || staffPuede('ver_objetivo');
  // Celular: qué muestra la columna del medio (recordado en este navegador).
  const [modoCel, setModoCel] = useState(() => { try { return localStorage.getItem('lz-cel-art-modo') || 'costo'; } catch { return 'costo'; } });
  const cambiarModoCel = (m) => { setModoCel(m); try { localStorage.setItem('lz-cel-art-modo', m); } catch { /* sin storage */ } };

  // ── Definición canónica de columnas reordenables ──
  // "Últ. modificación" NO va acá a propósito: es una columna exclusiva de
  // la vista Staff (STAFF_COLS más abajo), no una opción configurable para
  // admin/owner.
  const REORDERABLE_COLS = [
    { id: 'costo', label: 'Costo', width: '.35fr' },
    { id: 'precio', label: 'Precio', width: '.35fr' },
    { id: 'rentabilidad', label: 'Costo %', width: '250px' },
    { id: 'manual', label: 'Nuevo precio', width: '.35fr' },
    { id: 'acciones', label: 'Acciones', width: '.2fr' },
  ];

  const [colConfig, setColConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('tabla_col_order');
      if (saved) {
        const parsed = JSON.parse(saved);
        const base = REORDERABLE_COLS.map(c => {
          const s = parsed.find(p => p.id === c.id);
          return { ...c, visible: s ? s.visible : true };
        });
        const order = parsed.map(p => p.id);
        return base.sort((a, b) => {
          const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });
      }
    } catch (e) { }
    return REORDERABLE_COLS.map(c => ({ ...c, visible: true }));
  });

  const [colDlgOpen, setColDlgOpen] = useState(false);

  const saveColConfig = useCallback((newCols) => {
    setColConfig(newCols);
    try {
      localStorage.setItem('tabla_col_order',
        JSON.stringify(newCols.map(c => ({ id: c.id, visible: c.visible })))
      );
    } catch (e) { }
  }, []);

  // ¿Estás viendo la agrupación "Promociones"? Solo ahí se muestra la columna "$ Sin Promo".
  const estaEnPromociones = useMemo(() => {
    const n = String(agrupacionSeleccionada?.nombre ?? agrupacionSeleccionada?.name ?? '').trim().toLowerCase();
    return n === 'promociones';
  }, [agrupacionSeleccionada]);

  const visibleCols = useMemo(() => {
    if (isStaff) return staffColsDe(staffPuede);
    const cols = colConfig.filter(c => c.visible);
    if (!estaEnPromociones) return cols;
    // Inyectar "$ Sin Promo" justo después de "costo" (o al inicio si no está)
    const idx = cols.findIndex(c => c.id === 'costo');
    const sinPromoCol = { id: 'sinPromo', label: '$ Sin Promo', width: '.35fr', visible: true };
    if (idx === -1) return [sinPromoCol, ...cols];
    return [...cols.slice(0, idx + 1), sinPromoCol, ...cols.slice(idx + 1)];
  }, [colConfig, estaEnPromociones, isStaff, staffPuede]);

  const openSnack = useCallback(
    (msg, type = "success") => setSnack({ open: true, msg, type }),
    []
  );
  const filterIds = useMemo(() => {
    if (!visibleIds) return null;
    return new Set(Array.from(visibleIds).map(Number));
  }, [visibleIds]);

  const [expandedRubro, setExpandedRubro] = useState(null);
  const [expandedCatByRubro, setExpandedCatByRubro] = useState({});
  const [reloadTick, setReloadTick] = useState(0);
  const queryClient = useQueryClient();
  const refetchLocal = useCallback(async () => {
    try { invalidateHttpCache(); } catch { }   // asegurar datos frescos, no cache de 4s
    try { await refetchAgrupaciones?.(); } catch { }
    try { queryClient.invalidateQueries({ queryKey: qk.articlesTree(Number(activeBizId) || 0) }); } catch { }
    setReloadTick((t) => t + 1);
  }, [refetchAgrupaciones, queryClient, activeBizId]);

  const { organization } = useOrganization() || {};
  const appConfig = useConfig();

  // ── Modal de edición (código-como-link, ver EditarItemModal.jsx) ──
  const [editandoArticuloId, setEditandoArticuloId] = useState(null);
  const [rubrosParaEditModal, setRubrosParaEditModal] = useState([]);

  // Refetch cuando se crea un artículo manual desde Configuración
  useEffect(() => {
    const handler = () => refetchLocal();
    window.addEventListener('articulos:updated', handler);
    return () => window.removeEventListener('articulos:updated', handler);
  }, [refetchLocal]);

  const [bulkObjetivoDlg, setBulkObjetivoDlg] = useState(null);

  const [recetaArticulo, setRecetaArticulo] = useState(null);
  // Rubros para la ficha: también cuando se abre el modal del artículo (pestaña FICHA).
  const hayModalArticulo = editandoArticuloId != null || !!recetaArticulo;
  useEffect(() => {
    if (!hayModalArticulo || !activeBizId) return;
    const token = localStorage.getItem('token') || '';
    fetch(`${BASE}/businesses/${activeBizId}/rubros`, {
      headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(activeBizId) },
    })
      .then((r) => r.json())
      .then((d) => setRubrosParaEditModal(d?.categorias || []))
      .catch(() => setRubrosParaEditModal([]));
  }, [hayModalArticulo, activeBizId]);
  useEffect(() => {
    if (recetaArticulo === null);
  }, [recetaArticulo]);
  const listRef = useRef(null);
  // Artículo buscado que tiene que verse aunque el filtro «solo con ventas» (👁) lo esconda:
  // un artículo nuevo o sin ventas en el período no estaba en la lista y el salto nunca lo
  // encontraba (Diego 12/11/2026, «Brioche Ribswich»). Queda visible hasta el próximo salto.
  const [visibleForzadoId, setVisibleForzadoId] = useState(null);

  // Alto real de la lista virtualizada: medido del contenedor (no un "100vh -
  // N px" fijo) para que siempre llegue hasta abajo sin importar el zoom, el
  // tamaño de pantalla o cambios futuros en lo que hay arriba de la tabla.
  const tablaWrapRef = useRef(null);
  const tablaHeaderRef = useRef(null);
  const [listHeight, setListHeight] = useState(() => (
    typeof window !== "undefined" && window.innerHeight
      ? Math.max(240, window.innerHeight - 220)
      : 520
  ));

  useEffect(() => {
    const wrapEl = tablaWrapRef.current;
    if (!wrapEl || typeof ResizeObserver === "undefined") return;

    const recalcular = () => {
      const wrapH = wrapEl.getBoundingClientRect().height;
      const headerH = tablaHeaderRef.current?.getBoundingClientRect().height || 0;
      setListHeight(Math.max(240, Math.round(wrapH - headerH)));
    };

    recalcular();
    const ro = new ResizeObserver(recalcular);
    ro.observe(wrapEl);
    if (tablaHeaderRef.current) ro.observe(tablaHeaderRef.current);
    return () => ro.disconnect();
  }, [visibleCols.length]);

  const [rubroEditModal, setRubroEditModal] = useState(null);

  const findPath = useCallback((cats, id) => {
    for (const sub of cats || []) {
      const rubroName = sub?.subrubro || "Sin subrubro";
      for (const cat of sub?.categorias || []) {
        const catName = cat?.categoria || "Sin categoría";
        for (const a of cat?.articulos || []) {
          if (Number(a?.id) === Number(id)) return { rubroName, catName };
        }
      }
    }
    return null;
  }, []);

  const [sortBy, setSortBy] = useState("ventas");
  const [sortDir, setSortDir] = useState("desc");
  const sortByRef = React.useRef(sortBy);
  const bulkSetIdsRef = useRef(new Set());
  // Celda de "nuevo precio" (favorita): qué fila está enfocada ahora mismo y
  // si ya se tipeó algo desde que se enfocó — mientras está enfocada y sin
  // tocar, el input se ve vacío (para poder escribir directo) pero el precio
  // real sigue en `manuales`/`rawManual` sin tocarse, mostrado como
  // placeholder gris — antes se borraba el estado real al enfocar y se
  // reconstruía a mano en el blur (ver precioFocoOriginalRef, ya no existe).
  const [focusedManualId, setFocusedManualId] = useState(null);
  const manualTocadoRef = useRef(new Set());
  // Valor real al momento de enfocar cada fila (no el que va quedando en
  // `manuales` mientras se tipea) — el blur lo compara contra ESTO para
  // saber si hay un cambio real que guardar, no contra sí mismo.
  const valorAlEnfocarRef = useRef({});
  React.useEffect(() => { sortByRef.current = sortBy; }, [sortBy]);

  // Top 20: arranca ordenado por facturación (su puesto), hasta que se toca un título (Diego 20/11/2026).
  const [sortManual, setSortManual] = useState(false);
  const toggleSort = useCallback((k) => {
    setSortManual(true);
    const isSameColumn = sortByRef.current === k;
    if (isSameColumn) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(k);
      setSortDir('asc');
    }
  }, []);

  // ── Cargar redondeo config ──
  useEffect(() => {
    if (!activeBizId) return;
    setRedondeoConfig(getRedondeoConfig(activeBizId));

    const onChanged = (e) => {
      if (String(e.detail?.bizId) === String(activeBizId)) {
        setRedondeoConfig({ valor: e.detail.valor ?? null, mostrarModal: !!e.detail.mostrarModal });
      }
    };

    const onConfigUpdated = (e) => {
      const { key, value } = e?.detail || {};
      if (key === 'redondeo_precios') {
        setRedondeoConfig(prev => ({ ...prev, valor: value }));
        saveRedondeoConfig(activeBizId, value, redondeoConfig?.mostrarModal ?? true);
        // ← guardar en DB también
        try {
          BusinessesAPI.update(Number(activeBizId), {
            props: { redondeo_precios: value }
          });
        } catch { }
      }
      if (key === 'redondeo_mostrar_modal') {
        setRedondeoConfig(prev => ({ ...prev, mostrarModal: value }));
        saveRedondeoConfig(activeBizId, redondeoConfig?.valor ?? null, value);
      }
    };

    window.addEventListener('redondeo:changed', onChanged);
    window.addEventListener('config:updated', onConfigUpdated);
    return () => {
      window.removeEventListener('redondeo:changed', onChanged);
      window.removeEventListener('config:updated', onConfigUpdated);
    };
  }, [activeBizId]);

  // Árbol de artículos vía React Query: cacheado (1h) por negocio y sobrevive la
  // navegación entre pantallas (antes se re-pedía completo en cada montaje). El fetch
  // real + fallback vive en useArticlesTree/fetchArticlesTree; acá solo se propaga el
  // resultado a los mismos setCategorias/onCategoriasLoaded que ya consumía el resto
  // del componente, sin tocar downstream.
  const activeBizIdNum = Number(activeBizId) || 0;
  const {
    data: articlesTreeData,
    isError: articlesTreeError,
    isFetching: articlesTreeFetching,
  } = useArticlesTree(activeBizIdNum);

  // Señal real de "todavía cargando" para congelar el aviso de Sin
  // Agrupación (ver más abajo) — mientras el árbol de artículos o las
  // agrupaciones están en vuelo, un artículo real puede aparecer
  // momentáneamente "sin agrupación" solo porque su agrupación no llegó
  // todavía, no porque de verdad le falte.
  const catalogoRecargando = articlesTreeFetching || agrupacionesLoading;

  // Derivado directo del query (no estado+efecto): con el estado viejo, cada
  // montaje pintaba un frame con categorias=[] antes de que el efecto corriera
  // y recién después llegaba el árbol real — ese doble pintado era el
  // "pestañeo" al navegar entre Artículos/Insumos o al volver con el buscador
  // global, incluso con el árbol ya en caché (React Query).
  const categoriasArbol = useMemo(
    () => (activeBizId ? (articlesTreeData || []) : []),
    [activeBizId, articlesTreeData]
  );
  // Lista del POS por sucursal (Diego 23/11/2026): el precio de cada artículo pasa a ser el de la
  // lista que cobra la sucursal elegida (o el ponderado con «Todas»). Lo de Lazarillo (precio
  // manual, nuevo precio) no se toca: solo cambia el precio que llega del POS.
  const categorias = useMemo(() => {
    const pr = preciosSucursal?.precios;
    if (!pr) return categoriasArbol;
    return categoriasArbol.map((sub) => ({
      ...sub,
      categorias: (sub?.categorias || []).map((cat) => ({
        ...cat,
        articulos: (cat?.articulos || []).map((a) => {
          const p = pr[String(a?.id ?? a?.articulo_id)];
          return p > 0 ? { ...a, precio: p, precioPos: a?.precio } : a;
        }),
      })),
    }));
  }, [categoriasArbol, preciosSucursal]);
  // Las agrupaciones traen su propia copia del precio: con listas por sucursal manda la del POS.
  const pSuc = useCallback((id, fallback) => {
    const v = preciosSucursal?.precios?.[String(id)];
    return v > 0 ? v : fallback;
  }, [preciosSucursal]);

  useEffect(() => {
    if (!activeBizId) {
      onCategoriasLoaded?.([]);
      openSnack("No hay negocio activo", "warning");
      return;
    }
    onCategoriasLoaded?.(articlesTreeData || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBizId, articlesTreeData]);

  useEffect(() => {
    if (articlesTreeError) openSnack("No se pudieron cargar los artículos desde la base", "error");
  }, [articlesTreeError, openSnack]);

  // Grupo "Todo" y exclusiones de artículos: llamadas chicas y aparte del árbol
  // (no son el costo real de la recarga, se dejan con el mismo patrón manual de antes).
  useEffect(() => {
    if (!activeBizId) { setTodoGroupId(null); setExcludedIds(new Set()); return; }
    let cancel = false;
    (async () => {
      try {
        const todoBizId = rootBizId ?? activeBizId;
        const todo = await ensureTodo(todoBizId);
        if (todo?.id && !cancel) {
          setTodoGroupId(todo.id);
          const ex = await getExclusiones(todo.id, todoBizId);
          const ids = (ex || []).filter((e) => e.scope === "articulo").map((e) => Number(e.ref_id)).filter(Boolean);
          setExcludedIds(new Set(ids));
        }
      } catch {
        if (!cancel) setExcludedIds(new Set());
      }
    })();
    return () => { cancel = true; };
  }, [activeBizId, rootBizId, reloadKey, reloadTick]);

  useEffect(() => {
    if (!activeBizId) { setPromoComponentIds(new Set()); return; }
    let cancel = false;
    RecetasAPI.getPromoComponents(activeBizId)
      .then(r => {
        if (cancel) return;
        setPromoComponentIds(new Set((r?.ids || []).map(Number)));
      })
      .catch(() => { if (!cancel) setPromoComponentIds(new Set()); });
    return () => { cancel = true; };
  }, [activeBizId, reloadKey, reloadTick]);

  useEffect(() => {
    if (!activeBizId) { setPromoIds(new Set()); return; }
    let cancel = false;
    RecetasAPI.getPromoIds(activeBizId)
      .then(r => { if (!cancel) setPromoIds(new Set((r?.ids || []).map(Number))); })
      .catch(() => { if (!cancel) setPromoIds(new Set()); });
    return () => { cancel = true; };
  }, [activeBizId, reloadKey, reloadTick]);

  // Venta sin promo por promo (suma precios de venta de componentes, con nuevo precio de lista principal)
  useEffect(() => {
    if (!activeBizId) { setVentaSinPromoMap({}); return; }
    let cancel = false;
    RecetasAPI.getVentaSinPromo(activeBizId)
      .then(r => { if (!cancel) setVentaSinPromoMap(r?.ventaSinPromo || {}); })
      .catch(() => { if (!cancel) setVentaSinPromoMap({}); });
    return () => { cancel = true; };
  }, [activeBizId, reloadKey, reloadTick]);

  const allArticulos = useMemo(() => {
    const out = [];
    const seen = new Set();
    for (const sub of categorias || []) {
      const subrubroNombre = String(sub?.subrubro ?? sub?.nombre ?? "Sin subrubro");
      for (const cat of sub?.categorias || []) {
        const categoriaNombre = String(cat?.categoria ?? cat?.nombre ?? "Sin categoría");
        for (const a of cat?.articulos || []) {
          const _id = Number(a?.id ?? a?.articulo_id);
          const _rec = recetasCostos[String(_id)] || recetasCostos[_id];
          out.push({
            ...a,
            subrubro: a?.subrubro ?? subrubroNombre,
            categoria: a?.categoria ?? categoriaNombre,
            costoTotal: Number(_rec?.costoTotal) || 0,  // costo de su receta (para sugerido en promos)
          });
          seen.add(_id);
        }
      }
    }
    // Artículos que están en la lista activa pero organizados en la agrupación
    // de OTRO sub-negocio de la misma organización: el árbol de Agrupaciones de
    // ESTE negocio no los trae (cada sub-negocio ve solo lo suyo), pero una
    // Lista es una "copia" propia para gestiones puntuales y debe seguir
    // mostrándolos igual — se completan con lo que ya resolvió el backend en
    // /article-lists/:id/items (que no aplica ese filtro).
    if (filterIds instanceof Set && listItemDetails instanceof Map) {
      for (const id of filterIds) {
        if (seen.has(id)) continue;
        const d = listItemDetails.get(id);
        if (!d) continue;
        out.push({
          id,
          nombre: d.nombre ?? `#${id}`,
          categoria: d.categoria ?? "Sin categoría",
          subrubro: d.subrubro ?? "Sin subrubro",
          precio: Number(d.precio) || 0,
          costo: Number(d.costo) || 0,
          costoTotal: 0,
          origen: d.origen ?? null,
        });
      }
    }
    return out;
  }, [categorias, recetasCostos, filterIds, listItemDetails]);

  const baseById = useMemo(() => {
    const m = new Map();
    for (const a of allArticulos) m.set(Number(a.id), a);
    return m;
  }, [allArticulos]);

  // IDs de artículos que VIVEN en la agrupación "Promociones" (fuente de verdad de ubicación).
  // Se usa para tratar como promo a un artículo que está en esa agrupación aunque su receta
  // aún no tenga es_promo=TRUE (ej. recién movido, sin componentes todavía).
  // Pantallas chicas: el chip PROMO pasa a «P» para dejarle lugar al nombre (Diego 11/11/2026).
  const chipPromoCorto = useMediaQuery('(max-width: 1500px)');
  const promoGroupIds = useMemo(() => {
    const s = new Set();
    const norm = (x) => String(x ?? '').trim().toLowerCase();
    const fuente = Array.isArray(agrupacionesAll) ? agrupacionesAll : agrupaciones;
    for (const g of fuente || []) {
      if (norm(g?.nombre ?? g?.name) !== 'promociones') continue;
      for (const x of (g?.articulos || [])) {
        const id = getId(x);
        if (Number.isFinite(id)) s.add(id);
      }
    }
    return s;
  }, [agrupaciones, agrupacionesAll]);

  const getCurrentManual = useCallback((artId) => {
    const key = String(artId);
    const idNum = Number(artId);
    if (bulkSetIdsRef.current.has(idNum)) return null;
    if (manuales[key] !== undefined && manuales[key] !== '') return num(manuales[key]);
    const cfg = priceConfig.byArticle?.[key];
    if (cfg?.precioManual != null) return num(cfg.precioManual);
    const base = baseById?.get?.(Number(artId));
    if (base?.precioManual != null) return num(base.precioManual);
    return null;
  }, [manuales, priceConfig, baseById]);

  const tieneObjetivoIndividual = useCallback((artId) => {
    const key = String(artId);
    const localObj = objetivos[key];
    if (localObj !== undefined && localObj !== '') return true;
    return priceConfig.byArticle?.[key]?.objetivo != null;
  }, [objetivos, priceConfig]);

  // Fijar el objetivo del artículo en su costo % actual (techo, sin decimales).
  // Queda con objetivo propio (deja de heredar del rubro). Sin confirmación (spec §6.3).
  // Reusa el mismo camino de guardado que el resto de objetivos individuales.
  const fijarObjetivoEnCostoActual = useCallback((artId, costoPctActual) => {
    const nuevoObj = Math.ceil(costoPctActual - 1e-9);
    if (!(nuevoObj > 0)) return;
    // Override optimista para que la barra reaccione al instante
    setObjetivos(prev => ({ ...prev, [String(artId)]: nuevoObj }));
    // Persistir por el camino existente
    onPriceConfigSave?.({ scope: 'articulo', scopeId: String(artId), objetivo: nuevoObj });
  }, [onPriceConfigSave]);

  const executeBulkPct = useCallback((pct, idsAll, mode) => {
    if (!onBulkManualSave && !onPriceConfigSave) return;

    const updates = [];
    idsAll.forEach(artId => {
      if (mode === 'solo_sin_manual') {
        const key = String(artId);
        const tieneManual =
          (manuales[key] !== undefined && manuales[key] !== '') ||
          priceConfig.byArticle?.[key]?.precioManual != null;
        if (tieneManual) return;
      }

      const art = baseById.get(artId);
      // Base SIEMPRE el precio real del artículo (nunca la columna "nuevo
      // precio" ya calculada por un % anterior) — aplicar un % por rubro
      // después de uno por agrupación debe partir del mismo precio de lista
      // en ambos casos, no encadenarse sobre el resultado previo.
      const base = num(art?.precio ?? 0);

      if (base > 0) {
        const precioCalculado = base * (1 + pct / 100);
        const redondeo = redondeoConfig?.valor;
        const precioFinal = redondeo > 0
          ? Math.round(precioCalculado / redondeo) * redondeo
          : Math.round(precioCalculado);
        updates.push({ artId, precioManual: precioFinal });
      }
    });

    if (!updates.length) return;

    setManuales(prev => {
      const next = { ...prev };
      updates.forEach(({ artId, precioManual }) => { next[String(artId)] = precioManual; });
      return next;
    });

    if (onBulkManualSave) {
      onBulkManualSave(updates);
    } else {
      updates.forEach(({ artId, precioManual }) => {
        onPriceConfigSave({ scope: 'articulo', scopeId: String(artId), precioManual });
      });
    }
  }, [onBulkManualSave, onPriceConfigSave, baseById, manuales, priceConfig, redondeoConfig]);

  const triggerBulkPct = useCallback((pct, ids, inputRef, blockKey) => {
    if (pct == null || !Number.isFinite(Number(pct)) || Number(pct) === 0) return;
    const pctNum = Number(pct);

    const idsConNuevoPrecio = ids.filter(id => {
      const key = String(id);
      return (manuales[key] !== undefined && manuales[key] !== '') ||
        priceConfig.byArticle?.[key]?.precioManual != null;
    });

    // Regla única, sin casos especiales por alcance: si "no volver a mostrar" está
    // activo, el modal NO aparece — ni en agrupación ni en rubro, punto. Si está
    // apagado (mostrarModal=true), aparece cuando hay algo real para decidir: el
    // redondeo todavía sin configurar, o precios manuales que se van a pisar.
    const mostrarAviso = redondeoConfig?.mostrarModal ?? true;
    const hayAlgoQueConfirmar = !redondeoConfig?.valor || idsConNuevoPrecio.length > 0;

    if (!mostrarAviso || !hayAlgoQueConfirmar) {
      executeBulkPct(pctNum, ids, 'todos');
      if (blockKey) {
        setBlockManuales(prev => { const n = { ...prev }; delete n[blockKey]; return n; });
        setLastAppliedPct(prev => ({ ...prev, [blockKey]: pctNum }));
      }
      if (inputRef?.current) inputRef.current.value = '';
      return;
    }

    // Hay al menos una razón → un solo modal
    setBulkPctDlg({
      pct: pctNum,
      idsAll: ids,
      idsConNuevoPrecio,
      inputRef,
      blockKey,
    });
  }, [manuales, priceConfig, executeBulkPct, redondeoConfig]);

  const getVentaForId = useCallback((idNum) => {
    const n = Number(idNum);
    if (!Number.isFinite(n)) return null;
    return ventasPorArticulo?.get(n) ?? ventasPorArticulo?.get(String(n)) ?? null;
  }, [ventasPorArticulo]);

  const getVentasQty = useCallback((artOrId) => {
    const id = typeof artOrId === "number" ? artOrId : getId(artOrId);
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) return 0;
    const venta = getVentaForId(idNum);
    const precio = toNum(baseById?.get?.(idNum)?.precio ?? 0);
    return normalizeVenta(venta, precio).qty;
  }, [getVentaForId, baseById]);

  const getVentasAmount = useCallback((artOrId) => {
    const id = typeof artOrId === "number" ? artOrId : getId(artOrId);
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) return 0;
    const venta = getVentaForId(idNum);
    const precio = toNum(baseById?.get?.(idNum)?.precio ?? 0);
    return normalizeVenta(venta, precio).amount;
  }, [getVentaForId, baseById]);

  const agrupacionesParaTodo = Array.isArray(agrupacionesAll) ? agrupacionesAll : agrupaciones;

  const idsEnOtras = useMemo(
    () => new Set(
      (agrupacionesParaTodo || [])
        .filter((g) => g && !esTodoGroup(g))
        .flatMap((g) => (g.articulos || []).map(getId))
        .filter((id) => Number.isFinite(id) && id !== 0)
    ),
    [agrupacionesParaTodo]
  );

  const idsAsignadosGlobal = useMemo(() => {
    if (Array.isArray(orgAssignedIds) && orgAssignedIds.length > 0) {
      return new Set(orgAssignedIds.map(Number).filter(n => Number.isFinite(n) && n !== 0));
    }
    return idsEnOtras;
  }, [orgAssignedIds, idsEnOtras]);

  const idsSinAgrup = useMemo(() => {
    const s = new Set();
    const discExclude = discIdsProp instanceof Set ? discIdsProp : new Set();
    for (const id of allArticulos.map(getId)) {
      if (!idsAsignadosGlobal.has(id) && !excludedIds.has(id) && !discExclude.has(id)) s.add(id);
    }
    return s;
  }, [allArticulos, idsAsignadosGlobal, excludedIds, discIdsProp]);

  const idsSinAgrupArray = useMemo(() => Array.from(idsSinAgrup), [idsSinAgrup]);

  useEffect(() => {
    onTodoInfo?.({ todoGroupId, idsSinAgrupCount: idsSinAgrup.size, idsSinAgrup: idsSinAgrupArray });
  }, [onTodoInfo, todoGroupId, idsSinAgrup.size, idsSinAgrupArray]);

  const getSortValue = useCallback((a) => {
    const id = getId(a);
    // Costo REAL (mismo criterio que getCostoArticulo y las columnas): receta.costoTotal
    // /porciones si tiene receta, si no a.costo. Antes el sort usaba a.costo crudo, por eso
    // Costo/Ganancia/Costo %/Sugerido no ordenaban acorde a lo mostrado.
    const rec = recetasCostos[String(id)] || recetasCostos[Number(id)];
    const costoReal = (rec && rec.costoTotal > 0)
      ? (rec.porciones > 1 ? rec.costoTotal / rec.porciones : rec.costoTotal)
      : num(a?.costo);
    // Objetivo con la MISMA jerarquía que getObjetivoArticulo: individual > rubro > global.
    // (Sin agrupación acá: el sort no tiene el contexto de agrupación por fila; article/rubro/global cubren el caso.)
    const objetivoResuelto = (() => {
      if (objetivos[id] !== undefined && objetivos[id] !== '') return num(objetivos[id]);
      const cfgArt = priceConfig.byArticle?.[String(id)];
      if (cfgArt?.objetivo != null) return num(cfgArt.objetivo);
      const cfgRubroSub = priceConfig.byRubro?.[String(a.subrubro || '')];
      if (cfgRubroSub?.objetivo != null) return num(cfgRubroSub.objetivo);
      const cfgRubroCat = priceConfig.byRubro?.[String(a.categoria || a.rubro || '')];
      if (cfgRubroCat?.objetivo != null) return num(cfgRubroCat.objetivo);
      return globalCostoIdeal;
    })();
    switch (sortBy) {
      case "ventas": {
        const idNum = Number(id);
        if (!Number.isFinite(idNum)) return 0;
        // Ordenar según lo que se está mostrando: unidades (U) o pesos ($)
        return ventasVista === 'U' ? getVentasQty(idNum) : getVentasAmount(idNum);
      }
      case "ventasQty": { const idNum = Number(id); if (!Number.isFinite(idNum)) return 0; const venta = getVentaForId(idNum); const precio = toNum(baseById?.get?.(idNum)?.precio ?? 0); return normalizeVenta(venta, precio).qty; }
      case "codigo": return codigoNumericoOrden(id, a);
      case "nombre": return a?.nombre ?? "";
      case "precio": return num(a?.precio);
      case "costo": return costoReal;
      case "ganancia": return costoReal > 0 ? (num(a?.precio) - costoReal) : -Infinity;
      case "costoPct": { const p = num(a?.precio); return p > 0 && costoReal > 0 ? (costoReal / p) * 100 : -Infinity; }
      case "objetivo": return objetivoResuelto;
      case "sugerido": { const den = 100 - objetivoResuelto; return (den > 0 && costoReal > 0) ? costoReal * (100 / den) : 0; }
      case "manual": return num(manuales[id]) || 0;
      default: return null;
    }
  }, [sortBy, objetivos, manuales, getVentasAmount, getVentasQty, ventasVista, getVentaForId, baseById, recetasCostos, priceConfig, globalCostoIdeal]);

  const cmp = useCallback((a, b) => {
    if (!sortBy) return 0;
    const va = getSortValue(a), vb = getSortValue(b);
    if (typeof va === "string" || typeof vb === "string") {
      const r = String(va ?? "").localeCompare(String(vb ?? ""), "es", { sensitivity: "base", numeric: true });
      return sortDir === "asc" ? r : -r;
    }
    const na = Number(va ?? 0), nb = Number(vb ?? 0);
    return sortDir === "asc" ? na - nb : nb - na;
  }, [sortBy, sortDir, getSortValue]);

  const articulosAMostrar = useMemo(() => {
    let base = [];
    if (categoriaSeleccionada && agrupacionSeleccionada) {
      base = (categoriaSeleccionada.categorias || [])
        .flatMap((c) => (c.articulos || []).map((a) => {
          const id = getId(a); const b = baseById.get(id) || {};
          return { ...b, ...a, id, nombre: a?.nombre ?? b?.nombre ?? `#${id}`, categoria: a?.categoria ?? b?.categoria ?? c?.categoria ?? "Sin categoría", subrubro: a?.subrubro ?? b?.subrubro ?? categoriaSeleccionada?.subrubro ?? "Sin subrubro", precio: num(pSuc(id, a?.precio ?? b?.precio)), costo: num(a?.costo ?? b?.costo) };
        }))
        .filter((a) => !filterIds || filterIds.has(getId(a)));
    } else if (categoriaSeleccionada) {
      base = (categoriaSeleccionada.categorias || []).flatMap((c) =>
        (c.articulos || []).map((a) => {
          const id = getId(a); const b = baseById.get(id) || {};
          return { ...b, ...a, id, nombre: a?.nombre ?? b?.nombre ?? `#${id}`, categoria: a?.categoria ?? b?.categoria ?? c?.categoria ?? "Sin categoría", subrubro: a?.subrubro ?? b?.subrubro ?? categoriaSeleccionada?.subrubro ?? "Sin subrubro", precio: num(pSuc(id, a?.precio ?? b?.precio)), costo: num(a?.costo ?? b?.costo) };
        })
      );
    } else if (agrupacionSeleccionada) {
      if (esTodoGroup(agrupacionSeleccionada)) {
        // Staff: «Todo» = todo lo que puede ver (el servidor ya lo filtró por sus áreas), no «sin agrupación» (27/11/2026).
        base = isStaff ? allArticulos : allArticulos.filter((a) => idsSinAgrup.has(getId(a)));
      } else if (esVistaVentas(agrupacionSeleccionada) || estaEnPromociones) {
        // Top 20 es una agrupación virtual: no guarda articulos propios, la
        // membresía llega vía `visibleIds` (= filterIds más abajo).
        // Promociones es un resumen: las promos siguen en su agrupación y llegan por visibleIds.
        base = allArticulos;
      } else {
        const arr = Array.isArray(agrupacionSeleccionada.articulos) ? agrupacionSeleccionada.articulos : [];
        base = arr.length > 0 ? arr.map((x) => {
          const id = getId(x); const b = baseById.get(id) || {};
          return { id, nombre: x?.nombre ?? b?.nombre ?? `#${id}`, categoria: x?.categoria ?? b?.categoria ?? "Sin categoría", subrubro: x?.subrubro ?? b?.subrubro ?? "Sin subrubro", precio: num(pSuc(id, x?.precio ?? b?.precio ?? 0)), costo: num(x?.costo ?? b?.costo ?? 0) };
        }) : [];
      }
    } else {
      base = allArticulos;
    }
    if (filterIds instanceof Set) base = base.filter((a) => filterIds.has(getId(a)));
    return base;
  }, [categoriaSeleccionada, agrupacionSeleccionada, idsSinAgrup, baseById, allArticulos, filterIds, estaEnPromociones, pSuc, isStaff]);

  const filtroDefer = useDeferredValue(filtroBusqueda);
  const articulosFiltrados = useMemo(() => {
    let base = articulosAMostrar;
    // Ocultar componentes de promo (están dentro de la promo, no son filas propias)
    if (promoComponentIds.size > 0) {
      base = base.filter((a) => !promoComponentIds.has(Number(getId(a))));
    }
    if (filtroDefer) {
      const q = String(filtroDefer).toLowerCase().trim();
      base = base.filter((a) => (a.nombre || "").toLowerCase().includes(q) || String(getId(a)).includes(q));
    }
    if (soloConVentas) {
      base = base.filter((a) => {
        const qty = getVentasQty(a);
        return Number(qty) > 0 || (visibleForzadoId != null && Number(getId(a)) === Number(visibleForzadoId));
      });
    }
    return base;
  }, [articulosAMostrar, filtroDefer, soloConVentas, getVentasQty, promoComponentIds, visibleForzadoId]);

  const isRubroView = tableHeaderMode === "cat-first";

  const bloques = useMemo(() => {
    const items = articulosFiltrados || [];
    const localeOpts = { sensitivity: "base", numeric: true };
    const byCat = new Map();

    for (const a of items) {
      const cat = getDisplayCategoria(a) || "Sin categoría";
      const sr = getDisplaySubrubro(a) || "Sin subrubro";
      if (!byCat.has(cat)) byCat.set(cat, new Map());
      const bySr = byCat.get(cat);
      if (!bySr.has(sr)) bySr.set(sr, { arts: [], ventasMonto: 0, ventasByBranch: {} });
      const node = bySr.get(sr);
      const artId = Number(getId(a));
      node.arts.push(a);
      node.ventasMonto += getVentasAmount(artId);

      (branches || []).forEach(branch => {
        const bKey = branch.id;
        const bMap = ventasMapByBranch[bKey] || ventasMapByBranch[String(bKey)];
        const bEntry = bMap ? (bMap.get(artId) || bMap.get(String(artId))) : null;
        const bAmount = bEntry?.amount ?? 0;
        node.ventasByBranch[bKey] = (node.ventasByBranch[bKey] || 0) + Number(bAmount);
      });
    }

    const bloquesCat = Array.from(byCat, ([categoria, mapSr]) => {
      const subBlocks = Array.from(mapSr, ([subrubro, data]) => ({
        subrubro, arts: data.arts,
        __ventasMonto: data.ventasMonto || 0,
        __ventasByBranch: data.ventasByBranch || {},
      }));
      subBlocks.sort((a, b) => {
        if (b.__ventasMonto !== a.__ventasMonto) return b.__ventasMonto - a.__ventasMonto;
        return String(a.subrubro).localeCompare(String(b.subrubro), "es", localeOpts);
      });
      const totalRub = subBlocks.reduce((s, x) => s + (x.__ventasMonto || 0), 0);
      const totalByBranch = {};
      subBlocks.forEach(sb => {
        Object.entries(sb.__ventasByBranch || {}).forEach(([bKey, amt]) => {
          totalByBranch[bKey] = (totalByBranch[bKey] || 0) + amt;
        });
      });
      return {
        categoria, __ventasMonto: totalRub, __ventasByBranch: totalByBranch,
        subrubros: subBlocks.map(({ subrubro, arts, __ventasMonto, __ventasByBranch }) =>
          ({ subrubro, arts, __ventasMonto, __ventasByBranch })
        ),
      };
    });

    bloquesCat.sort((a, b) => {
      if (b.__ventasMonto !== a.__ventasMonto) return b.__ventasMonto - a.__ventasMonto;
      return String(a.categoria).localeCompare(String(b.categoria), "es", localeOpts);
    });

    return bloquesCat.map(({ categoria, subrubros, __ventasMonto, __ventasByBranch }) =>
      ({ categoria, subrubros, __ventasMonto, __ventasByBranch })
    );
  }, [articulosFiltrados, getVentasAmount, branches, ventasMapByBranch]);

  // Rubros-UI existentes (= subrubro DB) para el selector "Mover a otro rubro".
  // Se derivan de agrupacionesAll (universo completo del subnegocio) para NO depender
  // del filtro de agrupación ni del sidebar: el destino debe ofrecer TODOS los rubros,
  // aunque el rubro viva en otra agrupación (ej. mover de "Cafetería salada" a "Meriendas saladas").
  const rubrosDisponibles = useMemo(() => {
    const map = new Map(); // clave `${agrupId}|${subrubro}` → evita duplicados y separa mismo rubro en distintas agrupaciones
    const fuente = Array.isArray(agrupacionesAll) ? agrupacionesAll : agrupaciones;
    for (const g of (fuente || [])) {
      // "Mover a otro rubro" solo tiene sentido entre agrupaciones reales —
      // Sin Agrupación/Discontinuados no son destinos válidos.
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esTop20Group(g)) continue;
      const agrupacionId = Number(g?.id);
      const agrupacionNombre = g?.nombre ?? g?.name ?? '';
      for (const a of (g?.articulos || [])) {
        const r = (a?.subrubro || '').trim();
        if (!r || r === 'Sin subrubro') continue;
        const key = `${agrupacionId}|${r}`;
        if (!map.has(key)) map.set(key, { subrubro: r, agrupacionId, agrupacionNombre });
      }
    }
    return Array.from(map.values()).sort((x, y) =>
      String(x.subrubro).localeCompare(String(y.subrubro), 'es', { sensitivity: 'base', numeric: true })
    );
  }, [agrupacionesAll, agrupaciones]);

  const esAgrupEspecifica = agrupacionSeleccionada && !esTodoGroup(agrupacionSeleccionada);

  // «Venden poco»: a qué agrupación real pertenece cada artículo (la primera que lo tenga).
  const agrupDeArticulo = useMemo(() => {
    const m = new Map();
    if (!esVendenPocoGroup(agrupacionSeleccionada)) return m;
    const fuente = Array.isArray(agrupacionesAll) ? agrupacionesAll : agrupaciones;
    for (const g of (fuente || [])) {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esVistaVentas(g)) continue;
      if (String(g?.nombre || '').trim().toLowerCase() === 'promociones') continue;
      const nombre = nombreAgrupacionVisible(g);
      for (const a of (g?.articulos || [])) {
        const id = getId(a);
        if (id && !m.has(id)) m.set(id, nombre);
      }
      for (const raw of (g?.app_articles_ids || [])) {
        const id = Number(raw);
        if (id && !m.has(id)) m.set(id, nombre);
      }
    }
    return m;
  }, [agrupacionSeleccionada, agrupacionesAll, agrupaciones]);

  // Total de ventas de todas las agrupaciones reales (excluye Sin Agrupación y Discontinuados)
  // Es el denominador correcto para el % del header de agrupación
  const totalTodasAgrupaciones = useMemo(() => {
    const isDisc = (g) => {
      const n = String(g?.nombre || '').trim().toLowerCase();
      return n === 'discontinuados' || n === 'descontinuados';
    };
    let total = 0;
    for (const g of agrupaciones || []) {
      if (esTodoGroup(g) || isDisc(g) || esTop20Group(g)) continue;
      for (const a of (g.articulos || [])) {
        const id = getId(a);
        if (id) total += getVentasAmount(id);
      }
    }
    return total;
  }, [agrupaciones, getVentasAmount]);

  // Ingreso total del período (todas las ventas del período y sucursal
  // elegidos, de todos los artículos) — denominador del % del Top 20.
  const totalVentasPeriodo = useMemo(() => {
    const ids = new Set();
    (ventasPorArticulo || new Map()).forEach((_v, k) => {
      const n = Number(k);
      if (Number.isFinite(n)) ids.add(n);
    });
    let total = 0;
    ids.forEach((id) => { total += getVentasAmount(id); });
    // + las ventas sin artículo (id 0 de MaxiRest): el total del período contempla todo (Diego 10/11/2026).
    total += Number(ventasPorArticulo?.get?.('__sinArticulo')?.amount) || 0;
    return total;
  }, [ventasPorArticulo, getVentasAmount]);

  const flatRows = useMemo(() => {
    const sections = [];

    for (const blq of bloques) {
      const subList = blq.subrubros || [];
      for (const sr of subList) {
        const artsOrdenados = (sr?.arts || []).slice().sort(cmp);
        const sectionMonto = sr?.__ventasMonto != null
          ? sr.__ventasMonto
          : artsOrdenados.reduce((acc, a) => acc + getVentasAmount(getId(a)), 0);
        sections.push({
          categoria: blq.categoria,
          subrubro: sr.subrubro,
          arts: artsOrdenados,
          __ventasMonto: sectionMonto,
          __ventasByBranch: sr.__ventasByBranch || {},
        });
      }
    }

    if (tableHeaderMode === "cat-first") {
      sections.sort((a, b) => {
        if ((b.__ventasMonto || 0) !== (a.__ventasMonto || 0)) return (b.__ventasMonto || 0) - (a.__ventasMonto || 0);
        return String(a.subrubro).localeCompare(String(b.subrubro), "es", { sensitivity: "base", numeric: true });
      });
    }

    const rows = [];
    let totalVentasAgrup = 0;

    if (esAgrupEspecifica && sections.length > 0) {
      // Top 20 no guarda miembros (se calcula): sus artículos son los de la vista.
      const todosIdsAgrup = (esVistaVentas(agrupacionSeleccionada)
        ? sections.flatMap((sec) => sec.arts)
        : (agrupacionSeleccionada?.articulos || []))
        .map(getId)
        .filter(Boolean);

      totalVentasAgrup = todosIdsAgrup.reduce((acc, id) => acc + getVentasAmount(id), 0);

      const agrupByBranch = {};
      todosIdsAgrup.forEach(id => {
        (branches || []).forEach(branch => {
          const bKey = branch.id;
          const bMap = ventasMapByBranch[bKey] || ventasMapByBranch[String(bKey)];
          const bEntry = bMap ? (bMap.get(id) || bMap.get(String(id))) : null;
          const amt = bEntry?.amount ?? 0;
          agrupByBranch[bKey] = (agrupByBranch[bKey] || 0) + Number(amt);
        });
      });

      rows.push({
        kind: "agrupacion-header",
        key: "AGRUP-HEADER",
        ids: todosIdsAgrup,
        totalVentas: totalVentasAgrup,
        ventasByBranch: agrupByBranch,
        nombre: agrupacionSeleccionada?.nombre || '',
        // Top 20: cuánto del ingreso total del período explica (pedido de Diego, 05/11)
        pctDelPeriodo: esVistaVentas(agrupacionSeleccionada) && !esNuevosGroup(agrupacionSeleccionada) && totalVentasPeriodo > 0
          ? (totalVentasAgrup / totalVentasPeriodo) * 100 : null,
      });
    }

    // «Nuevos» (Diego 07/12/2026): una sola lista, del más nuevo al más viejo (hasta que se toca un
    // título), cada fila con su fecha de alta.
    if (esNuevosGroup(agrupacionSeleccionada)) {
      const todos = sections.flatMap((sec) => sec.arts.map((a) => ({ a, sec })));
      const orden = new Map([...(altasNuevos?.keys?.() || [])].map((id, k) => [Number(id), k]));
      if (sortManual) todos.sort((x, y) => cmp(x.a, y.a));
      else todos.sort((x, y) => (orden.get(Number(getId(x.a))) ?? 1e9) - (orden.get(Number(getId(y.a))) ?? 1e9));
      for (const { a, sec } of todos) {
        const id = getId(a);
        rows.push({
          kind: "item",
          key: `I|nuevo|${id}`,
          categoria: sec.categoria, subrubro: sec.subrubro,
          alta: altasNuevos?.get?.(Number(id)) ?? null,
          art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
        });
      }
      return rows;
    }

    // «Sin agrupación» sin separar por rubro y subrubro, como las vistas automáticas (Diego 07/12/2026).
    // En una carga inicial (muchos sin agrupar) se mantienen las separaciones: sirven para ordenar.
    if (esTodoGroup(agrupacionSeleccionada) && !isStaff) {
      const todos = sections.flatMap((sec) => sec.arts.map((a) => ({ a, sec })));
      if (todos.length > 0 && todos.length <= SIN_AGRUP_PLANA_MAX) {
        todos.sort((x, y) => cmp(x.a, y.a));
        for (const { a, sec } of todos) {
          const id = getId(a);
          rows.push({
            kind: "item",
            key: `I|sin|${id}`,
            categoria: sec.categoria, subrubro: sec.subrubro,
            art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
          });
        }
        return rows;
      }
    }

    // Top 20: sin divisiones (pedido de Diego, 02/11) — una sola lista,
    // cada fila con su puesto por facturación ($): 1 = el que más facturó.
    if (esTop20Group(agrupacionSeleccionada)) {
      const todos = sections.flatMap((sec) => sec.arts.map((a) => ({ a, sec })));
      const puesto = new Map(
        todos.map(({ a }) => getId(a))
          .sort((x, y) => getVentasAmount(y) - getVentasAmount(x))
          .map((id, k) => [id, k + 1]));
      if (sortManual) todos.sort((x, y) => cmp(x.a, y.a));
      else todos.sort((x, y) => (puesto.get(getId(x.a)) ?? 1e9) - (puesto.get(getId(y.a)) ?? 1e9));
      for (const { a, sec } of todos) {
        const id = getId(a);
        rows.push({
          kind: "item",
          key: `I|${sec.categoria}|${sec.subrubro}|${id}`,
          categoria: sec.categoria, subrubro: sec.subrubro,
          puesto: puesto.get(id),
          art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
        });
      }
      return rows;
    }

    // «A revisar» (Diego 30/11, #167): agrupados por motivo, lo más grave primero; dentro, el orden de la tabla.
    if (esARevisarGroup(agrupacionSeleccionada)) {
      const porMotivo = new Map(Object.keys(MOTIVOS_A_REVISAR).map((k) => [k, []]));
      for (const sec of sections) {
        for (const a of sec.arts) {
          const mot = motivosARevisar?.get?.(Number(getId(a)));
          if (mot && porMotivo.has(mot)) porMotivo.get(mot).push({ a, sec });
        }
      }
      for (const [mot, lista] of porMotivo) {
        if (!lista.length) continue;
        lista.sort((x, y) => cmp(x.a, y.a));
        const nombre = MOTIVOS_A_REVISAR[mot];
        rows.push({
          kind: "header",
          key: `H|revisar|${mot}`,
          categoria: '', subrubro: `revisar:${mot}`,
          agrupLabel: nombre,
          ids: lista.map(({ a }) => getId(a)),
          __ventasMonto: lista.reduce((acc, { a }) => acc + getVentasAmount(getId(a)), 0),
          __ventasByBranch: {},
          agrupTotalVentas: totalVentasAgrup,
        });
        for (const { a, sec } of lista) {
          const id = getId(a);
          rows.push({
            kind: "item",
            key: `I|revisar|${mot}|${id}`,
            categoria: sec.categoria, subrubro: sec.subrubro,
            motivoRevisar: nombre,
            art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
          });
        }
      }
      return rows;
    }

    // «Venden poco» (Diego 11/11): agrupados por agrupación, las agrupaciones y los
    // artículos de mayor a menor venta ($).
    if (esVendenPocoGroup(agrupacionSeleccionada)) {
      const porAgrup = new Map();
      for (const sec of sections) {
        for (const a of sec.arts) {
          const id = getId(a);
          const nombre = agrupDeArticulo.get(id) || 'Sin agrupación';
          if (!porAgrup.has(nombre)) porAgrup.set(nombre, []);
          porAgrup.get(nombre).push({ a, sec });
        }
      }
      const grupos = [...porAgrup.entries()].map(([nombre, lista]) => {
        // Dentro de cada agrupación, el orden elegido en los títulos de la tabla
        // (por defecto ventas de mayor a menor) — Diego 12/11.
        lista.sort((x, y) => cmp(x.a, y.a));
        const monto = lista.reduce((acc, { a }) => acc + getVentasAmount(getId(a)), 0);
        return { nombre, lista, monto };
      }).sort((x, y) => (sortBy === 'ventas' && sortDir === 'asc') ? x.monto - y.monto : y.monto - x.monto);
      for (const { nombre, lista, monto } of grupos) {
        rows.push({
          kind: "header",
          key: `H|poco|${nombre}`,
          categoria: '', subrubro: `poco:${nombre}`,
          agrupLabel: nombre,
          ids: lista.map(({ a }) => getId(a)),
          __ventasMonto: monto,
          __ventasByBranch: {},
          agrupTotalVentas: totalVentasAgrup,
        });
        for (const { a, sec } of lista) {
          const id = getId(a);
          rows.push({
            kind: "item",
            key: `I|poco|${nombre}|${id}`,
            categoria: sec.categoria, subrubro: sec.subrubro,
            art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
          });
        }
      }
      return rows;
    }

    for (const sec of sections) {
      const { categoria, subrubro, arts } = sec;
      rows.push({
        kind: "header",
        key: `H|${categoria}|${subrubro}`,
        categoria, subrubro,
        ids: arts.map(getId),
        __ventasMonto: sec.__ventasMonto || 0,
        __ventasByBranch: sec.__ventasByBranch || {},
        agrupTotalVentas: totalVentasAgrup,
      });
      for (const a of arts) {
        const id = getId(a);
        rows.push({
          kind: "item",
          key: `I|${categoria}|${subrubro}|${id}`,
          categoria, subrubro,
          art: { ...a, id, precio: num(a.precio), costo: num(a.costo) },
        });
      }
    }

    return rows;
  }, [bloques, cmp, tableHeaderMode, getVentasAmount, esAgrupEspecifica, agrupacionSeleccionada, totalVentasPeriodo, agrupDeArticulo, sortBy, sortDir, sortManual, motivosARevisar, altasNuevos, isStaff]);

  // Altura de cada tipo de fila (debe coincidir con el rowHeight del VirtualList)
  const rowH = useCallback((row) => (row?.kind === 'item' ? 60 : row?.kind === 'agrupacion-header' ? 0 : 42), []);

  // Offset acumulado de cada fila — para saber qué sección está en el tope sin lag
  const rowOffsets = useMemo(() => {
    const offs = new Array(flatRows.length);
    let acc = 0;
    for (let i = 0; i < flatRows.length; i++) {
      offs[i] = acc;
      acc += rowH(flatRows[i]);
    }
    return offs;
  }, [flatRows, rowH]);

  // Sección (rubro + agrupación) que está pegada arriba según el scroll
  const [seccionSticky, setSeccionSticky] = useState(null);

  const rafRef = useRef(null);
  const handleScrollTop = useCallback((scrollTop) => {
    if (rafRef.current) return; // ya hay un frame pendiente
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      // Búsqueda binaria: primera fila cuyo offset supera scrollTop → la anterior está en el tope
      let lo = 0, hi = flatRows.length - 1, topIdx = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (rowOffsets[mid] <= scrollTop) { topIdx = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      // Buscar hacia atrás el último header de rubro y de agrupación
      // Buscar hacia atrás el último header de rubro y de agrupación
      let headerRow = null, agrupRow = null;
      for (let i = topIdx; i >= 0; i--) {
        const r = flatRows[i];
        if (!headerRow && r.kind === 'header') headerRow = r;
        if (!agrupRow && r.kind === 'agrupacion-header') agrupRow = r;
        if (headerRow && agrupRow) break;
      }

      setSeccionSticky(prev => {
        const nextKey = headerRow?.key || agrupRow?.key || null;
        const prevKey = prev?.headerRow?.key || prev?.agrupRow?.key || null;
        if (nextKey === prevKey) return prev; // evita re-render innecesario
        return { headerRow, agrupRow };
      });
      // mantener el comportamiento previo (avisar subrubro al padre)
      const sub = headerRow?.subrubro || null;
      setVisibleSubrubro(sub);
      onVisibleSubrubroChange?.(sub);
    });
  }, [flatRows, rowOffsets, onVisibleSubrubroChange]);

  // Habilitación de las flechas (hay anterior / hay siguiente)
  const navReceta = useMemo(() => {
    const curId = Number(recetaArticulo?.id);
    if (!curId) return { prev: false, next: false };
    const items = flatRows.filter(r => r.kind === "item").map(r => r.art);
    const idx = items.findIndex(a => Number(getId(a)) === curId);
    return { prev: idx > 0, next: idx >= 0 && idx < items.length - 1 };
  }, [recetaArticulo, flatRows]);

  const handleScroll = useCallback((e) => {
    const scrollTop = e.currentTarget.scrollTop;
    const firstVisibleIdx = Math.floor(scrollTop / ITEM_H);

    let lastHeader = null;
    for (let i = Math.min(firstVisibleIdx, flatRows.length - 1); i >= 0; i--) {
      if (flatRows[i].kind === 'header') { lastHeader = flatRows[i]; break; }
    }
    const sub = lastHeader?.subrubro || null;
    setVisibleSubrubro(sub);
    onVisibleSubrubroChange?.(sub);
  }, [flatRows]);

  const idToIndex = useMemo(() => {
    const m = new Map();
    flatRows.forEach((r, i) => {
      if (r?.kind === "item") {
        const id = Number(r?.art?.id);
        if (Number.isFinite(id)) m.set(id, i);
      }
    });
    return m;
  }, [flatRows]);

  // Leer categorias/idToIndex vía ref (no como dependencia del efecto): cuando se
  // salta desde otra pantalla (ej. insumos → artículos) el árbol todavía puede no
  // estar listo en el primer render. Antes, este efecto dependía de `categorias`/
  // `idToIndex`, así que cuando el árbol terminaba de cargar volvía a dispararse —
  // pero el guard `lastJumpedIdRef` ya estaba seteado desde el primer intento
  // (fallido) y cortaba ese segundo intento, bueno de verdad. El resultado: el
  // scroll rápido inicial usaba el fallback por DOM (`scrollIntoView`, con la
  // lista todavía a medio armar) y al terminar de cargar el árbol la lista se
  // reacomodaba entera, perdiendo la posición. Ahora el efecto solo depende de
  // `jumpToArticleId` y reintenta leyendo refs frescas hasta que el índice real
  // esté disponible, haciendo un único scroll certero.
  const categoriasRef = useRef(categorias);
  useEffect(() => { categoriasRef.current = categorias; }, [categorias]);
  const idToIndexRef = useRef(idToIndex);
  useEffect(() => { idToIndexRef.current = idToIndex; }, [idToIndex]);

  // Salto al artículo buscado (Diego 12/11/2026: «a veces anda y a veces no»). Dos causas:
  //  1) ArticulosMain pone jumpToArticleId en null a los 800 ms; el cleanup de ese cambio
  //     cancelaba los reintentos, así que si la agrupación nueva tardaba más en cargar
  //     (viniendo de Insumos, o con ventas cargando) el salto se perdía sin aviso.
  //  2) Si después del salto la lista se reordenaba (llegan las ventas y se ordena por
  //     Ventas), el artículo cambiaba de índice y quedaba fuera de la vista.
  // Ahora el pedido queda guardado en un ref (independiente de que la prop vuelva a null),
  // se reintenta hasta 6 s y, durante 2 s después de llegar, si el artículo cambia de lugar
  // se vuelve a centrar.
  const saltoRef = useRef(null); // { id, hasta, idx, resaltado }
  const saltoTimerRef = useRef(null);
  const intentarSalto = useCallback(() => {
    const p = saltoRef.current;
    if (!p) return;
    if (Date.now() > p.hasta) { saltoRef.current = null; return; }
    const path = findPath(categoriasRef.current, p.id);
    const idx = idToIndexRef.current.get(p.id);
    if (!path || idx == null || !listRef.current) return; // todavía no está: reintenta
    if (p.idx === idx) return; // ya está centrado en su lugar
    const primera = p.idx == null;
    p.idx = idx;
    if (primera) p.hasta = Math.min(p.hasta, Date.now() + 2000);
    setExpandedRubro(path.rubroName);
    setExpandedCatByRubro((prev) => ({ ...prev, [path.rubroName]: path.catName }));
    setTimeout(() => {
      if (saltoRef.current !== p) return;
      listRef.current?.scrollToIndex(idx);
      if (p.resaltado) return;
      setTimeout(() => {
        const el = document.querySelector(`[data-article-id="${p.id}"]`);
        if (el) { p.resaltado = true; el.classList.add("highlight-jump"); setTimeout(() => el.classList.remove("highlight-jump"), 1400); }
      }, 350);
    }, 50);
  }, [findPath]);

  useEffect(() => {
    const id = Number(jumpToArticleId);
    // Los artículos manuales usan id negativo a propósito (esManual = id < 0).
    if (!Number.isFinite(id) || id === 0) return;
    saltoRef.current = { id, hasta: Date.now() + 6000, idx: null, resaltado: false };
    setVisibleForzadoId(id);
    if (!saltoTimerRef.current) {
      saltoTimerRef.current = setInterval(() => {
        intentarSalto();
        if (!saltoRef.current) { clearInterval(saltoTimerRef.current); saltoTimerRef.current = null; }
      }, 100);
    }
    intentarSalto();
  }, [jumpToArticleId, intentarSalto]);
  // Reacomodo de la lista (carga de la agrupación, orden por ventas): reintentar en el acto.
  useEffect(() => { intentarSalto(); }, [flatRows, intentarSalto]);
  useEffect(() => () => { if (saltoTimerRef.current) clearInterval(saltoTimerRef.current); }, []);

  const [agrupSelView, setAgrupSelView] = useState(agrupacionSeleccionada);
  useEffect(() => { setAgrupSelView(agrupacionSeleccionada); }, [agrupacionSeleccionada]);

  const isTodo = agrupSelView ? esTodoGroup(agrupSelView) : false;

  // Al cambiar de agrupación, arrancar siempre desde arriba — antes quedaba en el
  // mismo scroll (nivel de píxeles) de la agrupación anterior, así que si estabas
  // mirando el final de una lista larga y cambiabas a otra agrupación más corta,
  // podías caer en cualquier lado (o directo al final/vacío) en vez de arriba de todo.
  const agrupIdScroll = String(agrupacionSeleccionada?.id ?? agrupacionSeleccionada?.nombre ?? agrupacionSeleccionada?.name ?? '');
  useEffect(() => {
    listRef.current?.scrollToTop?.();
  }, [agrupIdScroll]);

  const afterMutation = useCallback((removedIds) => {
    const ids = (removedIds || []).map(Number).filter(Number.isFinite);
    if (!ids.length) { refetchLocal(); return; }
    if (!agrupSelView?.id) { refetchLocal(); return; }
    if (isTodo) {
      if (ids.length) setExcludedIds(prev => { const next = new Set(prev); ids.forEach(id => next.add(id)); return next; });
      return;
    }
    onMutateGroups?.({ type: "remove", groupId: Number(agrupSelView.id), ids });
    refetchLocal();
  }, [agrupSelView, onMutateGroups, refetchLocal, setExcludedIds]);

  const handleVisibleIds = useCallback((ids) => { onIdsVisibleChange?.(new Set(ids)); }, [onIdsVisibleChange]);

  const hasBranches = branches && branches.length > 0;
  // La columna de checkbox queda SIEMPRE reservada (no solo en modo selección):
  // el checkbox del header funciona como "master toggle" al estilo Gmail — clickearlo
  // sin estar en modo selección arranca la selección; ya en modo selección, selecciona/
  // deselecciona todos los visibles.
  const checkCol = "28px ";
  const branchCols = hasBranches ? branches.map(() => ".28fr").join(" ") : "";
  const gridTemplate = useMemo(() => {
    const check = '28px ';
    const branchCols = hasBranches ? branches.map(() => '.28fr').join(' ') + ' ' : '';
    // En Sin Agrupación, la columna de acciones también tiene que alojar el
    // botón de "Mover a X"/"Elegir agrupación" (texto, no solo el ⋮) — si no,
    // queda apretada contra la columna de "Nuevo precio" de al lado.
    // Columnas en fr con mínimo 0: si no, cada «.35fr» crece hasta el ancho de su contenido
    // (el input de Nuevo precio, «sug. $ 53.400»…) y se lo saca al Nombre — en pantallas chicas
    // el Nombre quedaba en 2 letras y el encabezado (con otro contenido) no coincidía con las
    // filas: títulos corridos de sus valores (Diego 11/11/2026). Costo % se achica hasta 140px.
    const dynCols = visibleCols
      .map(c => {
        if (c.id === 'acciones' && isTodo) return '154px';
        // Costo %: se achica antes que los montos (la barra mide 150 adentro).
        if (c.id === 'rentabilidad' && c.width === '250px') return 'minmax(120px, .7fr)';
        // Montos: nunca menos de lo que ocupa «sug. $ 53.400» en un renglón.
        if (['costo', 'precio', 'sinPromo'].includes(c.id) && /fr$/.test(String(c.width))) return `minmax(84px, ${c.width})`;
        // Nuevo precio: el input se achica hasta 116 (entra «USAR $ 32.584»); el espacio va al Nombre.
        if (c.id === 'manual' && /fr$/.test(String(c.width))) return `minmax(116px, .3fr)`;
        if (c.id === 'acciones' && /fr$/.test(String(c.width))) return `minmax(28px, ${c.width})`;
        return /fr$/.test(String(c.width)) ? `minmax(0, ${c.width})` : c.width;
      })
      .join(' ');
    // En Sin Agrupación el botón va en 2 líneas con ancho fijo (154px = botón
    // de 118 + ⋮), y el espacio que libera se lo lleva el Nombre. Nunca menos de 140px.
    // Mínimos (tablero #69, 16/11/2026): a 1100 px, en Promociones (columna «sin promo») y en Sin
    // agrupación (acciones de 154) la suma de mínimos pasaba el ancho y el ⋮ quedaba cortado afuera.
    // Nombre baja a 110, Costo % a 120 y los montos a 84: en pantallas anchas no cambia nada (son fr).
    const nombreCol = 'minmax(110px, 1fr)';
    // Código más angosto (Diego 11/11/2026: «la veo muy ancha»): entra «L-1279» con su ícono.
    return `${check}minmax(56px, 72px) ${nombreCol} minmax(72px, .4fr) ${branchCols}${dynCols}`;
  }, [hasBranches, branches, visibleCols, isTodo]);
  // Separación entre columnas de la grilla — sin esto, Código y Nombre (y el resto)
  // quedan pegados uno contra el otro con cero aire entre medio. Se aplica igual en
  // las 6 filas que comparten `gridTemplate` (zonas, header, secciones, ítems, sticky)
  // para que las columnas sean idénticas entre todas y no se desalineen.
  const GRID_COL_GAP = 8;

  const cellNum = { textAlign: "left", fontVariantNumeric: "tabular-nums", color: TABLE_TEXT };
  const ITEM_H = 50;
  // Top 20 es una vista automática y de solo lectura — sin gestión manual
  // de ningún tipo, ni siquiera "quitar"/"mover" por artículo o por bloque.
  const isTop20View = agrupSelView ? esVistaVentas(agrupSelView) : false;

  const currentVisibleArticleIds = useMemo(
    () => flatRows.filter(r => r.kind === "item").map(r => getId(r.art)).filter(Boolean),
    [flatRows]
  );
  const isAllSelected = currentVisibleArticleIds.length > 0
    && currentVisibleArticleIds.every(id => selectedIds.has(id));

  const getCostoArticulo = useCallback((a) => {
    const id = String(getId(a));
    const receta = recetasCostos[id] || recetasCostos[Number(id)];
    if (receta && receta.costoTotal > 0) return receta.porciones > 1 ? receta.costoTotal / receta.porciones : receta.costoTotal;
    return num(a.costo);
  }, [recetasCostos]);

  const getObjetivoArticulo = useCallback((a, agrupacionId) => {
    const id = String(getId(a));
    if (objetivos[id] !== undefined && objetivos[id] !== '') return num(objetivos[id]);
    const cfgArt = priceConfig.byArticle?.[id];
    if (cfgArt?.objetivo != null) return num(cfgArt.objetivo);
    // El rubro puede estar guardado bajo subrubro (vista cat-first) o categoria (vista sr-first).
    // Probamos ambos: si el usuario cambia de vista, el objetivo guardado debe seguir aplicando.
    const cfgRubroSub = priceConfig.byRubro?.[String(a.subrubro || '')];
    if (cfgRubroSub?.objetivo != null) return num(cfgRubroSub.objetivo);
    const cfgRubroCat = priceConfig.byRubro?.[String(a.categoria || a.rubro || '')];
    if (cfgRubroCat?.objetivo != null) return num(cfgRubroCat.objetivo);
    if (agrupacionId) {
      const cfgAgrup = priceConfig.byAgrupacion?.[String(agrupacionId)];
      if (cfgAgrup?.objetivo != null) return num(cfgAgrup.objetivo);
    }
    return globalCostoIdeal;
  }, [objetivos, priceConfig, globalCostoIdeal]);

  // Navegación entre recetas (anterior/siguiente) recorriendo la lista ordenada
  // por rubro. Pasa entre rubros, ignora agrupaciones (usa flatRows de items).
  useEffect(() => {
    const abrir = (e) => {
      const d = e.detail || {};
      if (d.tipo !== 'articulo') return;
      const art = (categorias || []).flatMap((sub) => (sub.categorias || []).flatMap((c) => c.articulos || []))
        .find((a) => Number(getId(a)) === Number(d.id));
      setRecetaArticulo(art ? { ...art, esPromo: false } : { id: Number(d.id), nombre: d.nombre || '', precio: 0, esPromo: false });
    };
    window.addEventListener('revision:abrir', abrir);
    return () => window.removeEventListener('revision:abrir', abrir);
  }, [categorias]);

  const navegarReceta = useCallback((dir) => {
    const curId = Number(recetaArticulo?.id);
    if (!curId) return;
    const items = flatRows.filter(r => r.kind === "item").map(r => r.art);
    const idx = items.findIndex(a => Number(getId(a)) === curId);
    if (idx === -1) return;
    const nextIdx = dir === 'prev' ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const a = items[nextIdx];
    const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
    const objetivoResuelto = getObjetivoArticulo(a, String(agrupacionSeleccionada?.id || ''));
    setRecetaArticulo({ ...a, objetivoResuelto, esPromo });
  }, [recetaArticulo, flatRows, promoIds, promoGroupIds, getObjetivoArticulo, agrupacionSeleccionada]);

  // Guía «Receta de un artículo» de Anthony: abre la receta del primer artículo de la tabla
  // (Diego 14/11/2026). Solo abre: no guarda nada.
  const hayArticulos = flatRows.some((r) => r.kind === 'item');
  useAbrirGuia('receta', () => {
    const a = flatRows.find((r) => r.kind === 'item')?.art;
    if (!a) return false;
    const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
    const objetivoResuelto = getObjetivoArticulo(a, String(agrupacionSeleccionada?.id || ''));
    setRecetaArticulo({ ...a, objetivoResuelto, esPromo });
    return true;
  }, hayArticulos, 900);

  // ── Guía «Artículos» (Diego 15/11/2026: «recetas no habla de listas, pendientes, food cost… hay muchas
  // funciones sin explicar»). Solo los pasos cuyo botón se ve, más la barra y el header; al final
  // ofrece crear un artículo con la ayuda de Anthony. ──
  const TEXTOS_ART = {
    'art-encabezado': <>Estos son tus <b>artículos</b>: lo que vendés. En cada fila ves cuánto vendiste, cuánto te cuesta hacerlo según su receta, a cuánto lo vendés y qué parte del precio se va en costo.</>,
    'art-agrupacion': <>Elegís qué mirar: <b>Todos</b>, <b>Top 20</b> (lo que más facturó), <b>Venden poco</b>, <b>A revisar</b> (recetas o costos sospechosos), <b>Nuevos</b> (los últimos 10 dados de alta y si les falta la receta), <b>Promociones</b>, <b>Discontinuados</b> y las agrupaciones que armes. Debajo, cada rubro con lo que vendió.</>,
    'art-rubro': <>La lista de la izquierda la ordenás por <b>Rubro</b> o por <b>SubRubro</b>.</>,
    'art-tab-listas': <>En <b>Listas</b> quedan los grupos de artículos que guardaste, para volver a encontrarlos con un clic.</>,
    'art-tab-pendientes': <>En <b>Pendientes</b> ves los cambios que propone tu equipo y esperan tu OK.</>,
    'art-marcar': <>Con esta casilla <b>marcás</b> artículos y elegís: guardarlos en una <b>lista</b> o <b>vincularlos</b> (los vinculados tienen siempre el mismo precio).</>,
    'art-col-ventas': <><b>Ventas</b> del período que elegís arriba. El <b>👁</b> deja solo los que vendieron. El chip de abajo elige qué ver: unidades <b>vendidas</b>, las que salieron <b>sin venta</b> (personal, BigBox, roturas…), <b>todo</b> junto, o <b>pesos</b>.</>,
    'art-col-costo': <><b>Costo</b>: cuánto te sale hacerlo según su receta. Debajo, <b>sug.</b> es el precio que necesitás para llegar a tu costo objetivo.</>,
    'art-col-precio': <><b>Precio</b> de venta en la lista elegida. Debajo, <b>gan.</b> es lo que te queda por cada uno.</>,
    'art-col-rentabilidad': <><b>Costo %</b>: qué parte del precio se va en costo, contra tu objetivo (la rayita). Fila <b>roja</b>: te pasaste del objetivo; <b>ámbar</b>: el costo no es confiable. Tocando <b>obj</b> fijás el objetivo en el costo actual.</>,
    'art-col-manual': <><b>Nuevo precio</b>: escribís el precio nuevo (también una cuenta, como 9600*1,1). Si el sugerido supera tu precio aparece <b>USAR $…</b> para tomarlo de un toque. En el título elegís a qué lista de precios va.</>,
    'art-ajustar': <><b>Ajustar</b>: subís de una vez un % a todos los precios de la agrupación. Cada rubro tiene el suyo.</>,
    'art-columnas': <>Elegís y ordenás las <b>columnas</b> que ves.</>,
    'art-codigo': <>Tocando el <b>código</b> editás los datos del artículo: nombre, precio, rubro.</>,
    'art-nombre': <>Tocando el <b>nombre</b> abrís su <b>receta</b>: ingredientes, costo, foto y paso a paso.</>,
    'art-acciones': <>En los <b>⋮</b> de cada fila: editar, mover, armar una promo, discontinuar… (tiene su propia guía en Anthony › Guías).</>,
  };
  const [clavesArt, setClavesArt] = useState([]);
  useEffect(() => {
    const medir = () => {
      // Solo lo que se ve de verdad (a 1100 px la tabla corta la última columna y el ⋮ no se ve).
      const ok = Object.keys(TEXTOS_ART).filter((k) => seVe(document.querySelector(`[data-tour="${k}"]`)));
      setClavesArt((prev) => (prev.join() === ok.join() ? prev : ok));
    };
    medir();
    const t1 = setTimeout(medir, 800);
    const t2 = setTimeout(medir, 2500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayArticulos, isTop20View, agrupacionSeleccionada?.id]);
  const pasosHeaderArt = usePasosHeader({ conBarra: true });
  const sectorArt = useSectorGuia('tabla_articulos');
  const LATERAL_ART = ['art-agrupacion', 'art-rubro', 'art-tab-listas', 'art-tab-pendientes'];
  const pasosArt = pasosDelSector([
    ...clavesArt.map((k) => ({ k, s: LATERAL_ART.includes(k) ? 'lateral' : 'tabla', ref: refTour(k), t: TEXTOS_ART[k] })),
    ...pasosHeaderArt,
    { k: 'barra-agregar', s: 'barra', ref: refTour('barra-agregar'), t: <>Con <b>+ Agregar</b> sumás un artículo a mano o importás muchos juntos. ¿Creamos uno ahora? <b>Te acompaño paso a paso.</b></> },
  ], sectorArt);
  const recArt = useRecorrido('tabla_articulos', pasosArt.length,
    !isStaff && hayArticulos && clavesArt.length > 0 && !recetaArticulo && !editandoArticuloId && !colDlgOpen && !bulkPctDlg,
    { siguiente: pasosArt[pasosArt.length - 1]?.k === 'barra-agregar' ? { id: 'crear_articulo', label: 'Crear un artículo ahora' } : undefined });
  const pasoArt = pasosArt[recArt.paso - 1];

  // ── EditarItemModal: misma lista filtrada/ordenada que ve el usuario,
  // mismo patrón que navReceta/navegarReceta de arriba ──
  const itemsParaEditModal = useMemo(
    () => flatRows.filter((r) => r.kind === "item").map((r) => {
      const a = r.art;
      // Nomenclatura invertida histórica (ver ABMModals.jsx:604-607): en
      // maxi_articles la columna `subrubro` es el "Rubro" que ve el usuario,
      // y `categoria` es el "Subrubro".
      return { ...a, id: getId(a), rubro: a.subrubro || '', subrubro: a.categoria || '' };
    }),
    [flatRows]);

  // Todo el negocio, para el buscador del modal (antes buscaba solo en la
  // vista: parado en "Top 20" no encontraba nada fuera de ahí). Mismo mapeo
  // de rubro/subrubro que arriba. Los que están en la vista usan su fila
  // (ya enriquecida); el resto sale del árbol de artículos.
  const todosParaEditModal = useMemo(() => {
    const enVista = new Map(itemsParaEditModal.map((x) => [String(x.id), x]));
    const out = [];
    const vistos = new Set();
    for (const sub of (categorias || [])) {
      for (const cat of (sub?.categorias || [])) {
        for (const a of (cat?.articulos || [])) {
          const id = String(getId(a));
          if (vistos.has(id)) continue;
          vistos.add(id);
          out.push(enVista.get(id) || {
            ...a, id: getId(a),
            rubro: a.subrubro || sub.subrubro || '',
            subrubro: a.categoria || cat.categoria || '',
          });
        }
      }
    }
    return out;
  }, [categorias, itemsParaEditModal]);

  // A diferencia de currentGroupId en ArticuloAccionesMenu (que asume que se
  // está parado adentro de la agrupación actual del artículo), el código-link
  // puede abrirse desde cualquier vista — hay que buscar la agrupación real.
  const agrupacionActualDeArticulo = useCallback((articuloId) => {
    for (const g of (agrupaciones || [])) {
      if ((g.articulos || []).some((a) => Number(getId(a)) === Number(articuloId))) return g.nombre ?? g.name ?? null;
    }
    return null;
  }, [agrupaciones]);

  // Para cada valor de rubro/subrubro (según el modo de encabezado activo,
  // normalizado), en qué agrupaciones reales ya tiene artículos hoy y cuántos
  // — usado por "Mover a…" en Sin Agrupación: si el grupo ya vive en una sola
  // agrupación, mueve directo ahí sin preguntar; si está repartido entre 2+,
  // abre el selector de siempre.
  const campoRepartoActual = tableHeaderMode === "cat-first" ? "subrubro" : "categoria";
  const repartoPorGrupoKey = useMemo(() => {
    const out = new Map();
    for (const g of (agrupaciones || [])) {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esTop20Group(g)) continue;
      const counts = new Map();
      (g.articulos || []).forEach((a) => {
        const key = String(a?.[campoRepartoActual] || '').trim().toLowerCase();
        if (!key) return;
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      counts.forEach((count, key) => {
        if (!out.has(key)) out.set(key, []);
        out.get(key).push({ groupId: g.id, nombre: g.nombre ?? g.name, count });
      });
    }
    // Agrupaciones de los OTROS negocios de la org (subnegocios): si el rubro
    // vive allá, el destino es ese negocio. Se marcan con bizId para que el
    // mover use el camino entre negocios (move-cross-biz).
    for (const g of (orgGroups || [])) {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esTop20Group(g)) continue;
      const counts = new Map();
      (g.ids || []).forEach((id) => {
        // El árbol de este negocio no trae los artículos que viven en otro
        // subnegocio: el rubro viene del back (g.rubros); baseById de respaldo.
        const info = g.rubros?.[id] || baseById.get(Number(id));
        const key = String(info?.[campoRepartoActual] || '').trim().toLowerCase();
        if (!key) return;
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      counts.forEach((count, key) => {
        if (!out.has(key)) out.set(key, []);
        out.get(key).push({
          groupId: g.id, nombre: g.nombre, count,
          bizId: Number(g.business_id), bizNombre: g.business_short || g.business_name || '',
        });
      });
    }
    return out;
  }, [agrupaciones, orgGroups, baseById, campoRepartoActual]);

  // Resumen para el aviso de Sin Agrupación: cuántos artículos hay en total y
  // cuántos de ellos tienen un destino sin ambigüedad (su rubro/subrubro vive
  // en una única agrupación real hoy), agrupados por destino para el botón
  // de mover todos juntos de una.
  const resumenSinAgrupacionArticulos = useMemo(() => {
    if (!isTodo) return null;
    let total = 0, conDestino = 0;
    const porDestino = new Map();
    (flatRows || []).filter((r) => r.kind === "header").forEach((h) => {
      const key = String((campoRepartoActual === "subrubro" ? h.subrubro : h.categoria) || '').trim().toLowerCase();
      const dest = repartoPorGrupoKey.get(key) || [];
      const ids = h.ids || [];
      total += ids.length;
      if (dest.length === 1) {
        conDestino += ids.length;
        const groupKey = Number(dest[0].groupId);
        if (!porDestino.has(groupKey)) porDestino.set(groupKey, { nombre: dest[0].nombre, groupId: groupKey, bizId: dest[0].bizId ?? null, ids: [] });
        porDestino.get(groupKey).ids.push(...ids);
      }
    });
    return { total, conDestino, porDestino };
  }, [isTodo, flatRows, campoRepartoActual, repartoPorGrupoKey]);

  // Mismo criterio que InsumosTable.jsx: el catálogo y las agrupaciones se
  // recargan por separado, así que este resumen puede saltar por una
  // fracción de segundo mientras se asientan. Antes se esperaba un timer
  // fijo de 400ms — pero si la carga real tarda más que eso (base lenta,
  // reintentos), el valor "estable" se actualizaba de nuevo a mitad de
  // carga y el aviso parpadeaba igual. Ahora se congela el último valor
  // mientras `catalogoRecargando` sea true, y se actualiza al toque (sin
  // timer) apenas termina de cargar.
  const [resumenEstableArticulos, setResumenEstableArticulos] = useState(resumenSinAgrupacionArticulos);
  useEffect(() => {
    if (catalogoRecargando) return;
    setResumenEstableArticulos(resumenSinAgrupacionArticulos);
  }, [resumenSinAgrupacionArticulos, catalogoRecargando]);

  const [moviendoBulkArticulos, setMoviendoBulkArticulos] = useState(false);
  const moverTodosConDestinoArticulos = useCallback(async () => {
    if (!resumenSinAgrupacionArticulos?.porDestino?.size) return;
    setMoviendoBulkArticulos(true);
    try {
      for (const [, info] of resumenSinAgrupacionArticulos.porDestino) {
        if (info.bizId) {
          // Destino en otro negocio de la org: lo quita de todas las demás
          // agrupaciones de la org y lo agrega al destino (sin duplicar).
          await httpBiz('/agrupaciones/move-cross-biz', {
            method: 'POST', body: { articleIds: info.ids, toGroupId: info.groupId, toBizId: info.bizId },
          }, activeBizId);
        } else {
          await httpBiz('/agrupaciones/create-or-move', {
            method: 'POST', body: { nombre: info.nombre, ids: info.ids },
          }, activeBizId);
        }
      }
      openSnack?.(`Movidos ${resumenSinAgrupacionArticulos.conDestino} artículos`, 'success');
      refetchLocal();
    } catch (e) {
      console.error('MOVER_BULK_SIN_AGRUPACION_ARTICULOS_ERROR', e);
      openSnack?.('No se pudieron mover todos los artículos', 'error');
    } finally {
      setMoviendoBulkArticulos(false);
    }
  }, [resumenSinAgrupacionArticulos, activeBizId, openSnack, refetchLocal]);

  const guardarEdicionArticulo = useCallback(async (datos) => {
    const idNum = Number(datos.id);
    const body = {
      nombre: datos.nombre,
      rubro: datos.rubro,
      subrubro: datos.subrubro || null,
      precio: datos.precioBase ?? 0,
    };
    // Descripción: antes el campo no se guardaba. Se manda solo si cambió.
    // Igual a la de MaxiRest (o vacía) = sin descripción propia (null), así
    // sigue a MaxiRest si allá la cambian.
    const art = todosParaEditModal.find((x) => Number(x.id) === idNum);
    const original = String(art?.descripcion_original ?? '').trim();
    const antes = String(art?.descripcion_propia ?? art?.descripcion_original ?? '').trim();
    const ahora = String(datos.descripcion ?? '').trim();
    if (ahora !== antes) body.descripcion = (!ahora || ahora === original) ? null : ahora;
    // Código del POS de un artículo creado en Lazarillo: vincula sus ventas (Diego 19/11/2026).
    const codigoPos = String(datos.codigoPos ?? '').trim();
    if (idNum < 0 && codigoPos) {
      body.codigoExterno = codigoPos;
      // Nombre al vincularse: el del POS o el de acá (Diego 07/12/2026).
      if (typeof datos.nombreDelPos === 'boolean') body.nombreDelPos = datos.nombreDelPos;
    }
    let respuesta = null;
    // httpBiz ya antepone /businesses/:id — antes se mandaba de nuevo acá
    // (/businesses/147/businesses/147/articles/…) → 404 y no guardaba nada,
    // sin avisar. Si falla, el modal queda abierto y se avisa.
    try {
      respuesta = await httpBiz(`/articles/${idNum}`, {
        method: 'PATCH',
        body,
      }, activeBizId);

      const agrupacionOriginal = agrupacionActualDeArticulo(idNum);
      const agrupacionNueva = (datos.agrupacion || '').trim();
      if (agrupacionNueva && agrupacionNueva !== agrupacionOriginal) {
        await httpBiz('/agrupaciones/create-or-move', {
          method: 'POST', body: { nombre: agrupacionNueva, ids: [idNum] },
        }, activeBizId);
      }
    } catch (e) {
      openSnack?.(`No se pudo guardar: ${e?.message || 'error'}`, 'error');
      return false;
    }

    setEditandoArticuloId(null);
    const v = respuesta?.vinculo;
    // Vinculado: el artículo a mano se unió al del POS y deja de existir con este código.
    if (v?.vinculado) setRecetaArticulo(null);
    openSnack?.(v?.vinculado
      ? `Vinculado con el artículo ${v.posId} del POS: sus ventas ya cuentan`
      : v ? `Código ${v.codigo} guardado: se vincula cuando ese artículo llegue del POS`
        : 'Artículo actualizado', 'success');
    refetchLocal();
    return true;
  }, [activeBizId, agrupacionActualDeArticulo, refetchLocal, openSnack, todosParaEditModal]);

  // {id,name,description,color,ajuste_pct,is_favorite} (PriceListsAPI) →
  // {id,nombre,tipo,valor,color} que espera EditarItemModal. Misma paleta
  // de respaldo (por índice) que ArticleListSelector/PriceListConfigModal,
  // para que una lista sin color propio se vea igual en los 3 lugares.
  const listasParaEditModal = useMemo(() => (priceLists || []).map((l, idx) => ({
    id: l.id,
    nombre: l.name,
    tipo: l.is_favorite ? 'base' : (Number(l.ajuste_pct) < 0 ? 'descuento' : 'recargo'),
    valor: Math.abs(Number(l.ajuste_pct) || 0),
    color: l.color || DEFAULT_LIST_COLORS[idx % DEFAULT_LIST_COLORS.length],
  })), [priceLists]);

  const getPrecioManualArticulo = useCallback((a) => {
    const id = String(getId(a));
    if (manuales[id] !== undefined && manuales[id] !== '') return num(manuales[id]);
    const cfgArt = priceConfig.byArticle?.[id];
    if (cfgArt?.precioManual != null) return num(cfgArt.precioManual);
    return null;
  }, [manuales, priceConfig]);

  // ── Color de la lista activa (para teñir UI) ──
  const currentListColor = useMemo(() => {
    if (!currentPriceList) return 'var(--color-primary)';
    if (currentPriceList.color) return currentPriceList.color;
    const idx = priceLists.findIndex(l => Number(l.id) === Number(currentPriceListId));
    return DEFAULT_LIST_COLORS[(idx < 0 ? 0 : idx) % DEFAULT_LIST_COLORS.length];
  }, [currentPriceList, priceLists, currentPriceListId]);

  // ── Precio efectivo en la lista activa para un artículo ──
  // Si estamos en la favorita: devuelve null (la celda usa el comportamiento de "Nuevo precio" actual).
  // Si no: aplica el cálculo con jerarquía via calcPrecioPorLista().
  const getPrecioListaActiva = useCallback((a, agrupacionId) => {
    if (isPriceListFavorite || !calcPrecioPorLista) return null;
    const id = Number(getId(a));
    const rubroKey = String(a.categoria || a.rubro || '');
    // Base = precio manual (si existe) o precio de lista
    const base = getPrecioManualArticulo(a) ?? num(a.precio);
    return calcPrecioPorLista(base, id, rubroKey, agrupacionId, currentPriceListId);
  }, [isPriceListFavorite, calcPrecioPorLista, currentPriceListId, getPrecioManualArticulo]);

  const tieneReceta = useCallback((a) => {
    const id = String(getId(a));
    const r = recetasCostos[id] || recetasCostos[Number(id)];
    return r && r.costoTotal > 0;
  }, [recetasCostos]);

  const dragColIdx = useRef(null);

  const handleColDragStart = useCallback((i) => {
    dragColIdx.current = i;
  }, []);

  const handleColDrop = useCallback((i) => {
    if (dragColIdx.current === null || dragColIdx.current === i) return;
    const next = [...colConfig];
    const [moved] = next.splice(dragColIdx.current, 1);
    next.splice(i, 0, moved);
    dragColIdx.current = null;
    saveColConfig(next);
  }, [colConfig, saveColConfig]);

  // Ajuste % de agrupación / rubro: la caja va en la MISMA columna que el
  // "Nuevo precio" de las filas, centrada y con el mismo ancho, para que
  // queden alineadas (pedido de Diego, 02/11). La etiqueta ocupa las columnas
  // de datos de la izquierda y la X queda pegada a la derecha de la caja.
  const COLS_SIN_DATO_EN_HEADER = ['precio', 'costo', 'rentabilidad', 'objetivo', 'sugerido', 'ganancia', 'costoPct', 'sinPromo'];
  const spanEtiquetaAjuste = Math.max(1, visibleCols.filter(c => COLS_SIN_DATO_EN_HEADER.includes(c.id)).length);
  const enListaNoFavorita = !isPriceListFavorite && !!calcPrecioPorLista;
  const ANCHO_CAJA_PRECIO = enListaNoFavorita ? 85 : 160;

  const ClearBtn = ({ onClick, visible = true }) => {
    if (!visible) return null;
    return (
      <button
        onClick={onClick}
        // Sin esto, el primer click le saca el foco al input de % de al lado ANTES
        // de que este click termine de procesarse — ese blur dispara triggerBulkPct
        // (si había un % tipeado sin confirmar) y a veces abre un modal/re-renderiza
        // de más, "comiéndose" el click. Necesitabas un segundo click para que
        // realmente pegara en el botón. preventDefault en mousedown evita que el
        // input pierda el foco antes de que el click de este botón se resuelva.
        onMouseDown={(e) => e.preventDefault()}
        title="Borrar" style={{
        marginLeft: 3, padding: '1px 5px', fontSize: '0.65rem',
        lineHeight: 1, border: '1px solid #e5e7eb', borderRadius: 4,
        background: '#fff', color: '#9ca3af', cursor: 'pointer', flexShrink: 0,
      }}
        onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
        onMouseLeave={e => e.currentTarget.style.color = '#9ca3af'}
      >✕</button>
    );
  };

  // Recetas de la vista que dan $ 0 (insumos sin precio) — para AvisoSinCosto (Diego 30/11/2026).
  const conRecetaSinCosto = (arts) => {
    let conReceta = 0, sinCosto = 0;
    const insumos = new Map();   // insumos sin precio de esas recetas (los manda el servidor)
    const recetas = [];
    for (const a of arts) {
      const rec = recetasCostos[String(a?.id)] || recetasCostos[Number(a?.id)];
      if (!rec) continue;
      conReceta += 1;
      // Solo $ 0 exacto: un costo negativo es a propósito (ej. «Sin guarnición» resta la papa).
      if (Number(rec.costoTotal) === 0 || rec.costoTotal == null) {
        sinCosto += 1;
        recetas.push(a);
        for (const x of rec.sinPrecio || []) if (!insumos.has(x.insumoId)) insumos.set(x.insumoId, x);
      }
    }
    return { conReceta, sinCosto, insumos: [...insumos.values()], recetas };
  };

  // Celular (Diego 04/12/2026: «en mobile, al apretar en la receta del buscador no me lleva al modal
  // de la receta»): en la compu el buscador marca la fila; en el celu no hay fila que marcar, así que
  // elegir un artículo del buscador abre directo su receta.
  const abiertoPorBusquedaRef = useRef(null);
  useEffect(() => {
    const id = Number(jumpToArticleId);
    if (!Number.isFinite(id) || id === 0) return;
    // En la compu solo si lo pidió una noticia («Abrir la receta», Diego 04/12/2026).
    let pedida = false;
    try { pedida = sessionStorage.getItem('pendingAbrirReceta') === String(id); } catch { /* */ }
    if (!celular && !pedida) return;
    if (abiertoPorBusquedaRef.current === id) return;
    const a = baseById.get(id);
    if (!a) return;
    abiertoPorBusquedaRef.current = id;
    try { sessionStorage.removeItem('pendingAbrirReceta'); } catch { /* */ }
    setTimeout(() => { if (abiertoPorBusquedaRef.current === id) abiertoPorBusquedaRef.current = null; }, 1500);
    const agrupId = String(agrupacionSeleccionada?.id || '');
    const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
    setRecetaArticulo({ ...a, objetivoResuelto: getObjetivoArticulo(a, agrupId), esPromo, __tab: 'receta' });
  }, [celular, jumpToArticleId, baseById]); // eslint-disable-line react-hooks/exhaustive-deps

  // El aviso de recetas sin costo, con lo que necesita para llevar a la receta si es una sola.
  const avisoSinCosto = (sc, compacto) => {
    const agrupId = String(agrupacionSeleccionada?.id || '');
    const una = sc.recetas.length === 1 ? sc.recetas[0] : null;
    return (
      <AvisoSinCosto compacto={compacto} sinCosto={sc.sinCosto} total={sc.conReceta} insumos={sc.insumos}
        receta={una ? {
          nombre: una.nombre,
          abrir: () => {
            const esPromo = una.origen === 'promo' || promoIds.has(Number(getId(una))) || promoGroupIds.has(Number(getId(una)));
            setRecetaArticulo({ ...una, objetivoResuelto: getObjetivoArticulo(una, agrupId), esPromo, __tab: 'receta' });
          },
        } : null} />
    );
  };

  // Costo, objetivo y costo % de un artículo: una sola cuenta para la tabla y la vista celular.
  const calcCostoArt = (a, agrupId) => {
    const costoArticulo = getCostoArticulo(a);
    const objetivoArticulo = getObjetivoArticulo(a, agrupId);
    const precioManual = getPrecioManualArticulo(a);
    const precioBase = num(a.precio);
    const precioRef = precioManual ?? precioBase;
    // Fuente de verdad: el config del negocio (server-side, ConfigContext) — antes se
    // leía de redondeoConfig (localStorage por navegador/dispositivo, sincronizado solo
    // "hacia adelante" vía eventos), así que un negocio nunca abierto desde Configuración
    // en ESTE navegador quedaba con redondeo desactivado acá aunque el servidor tuviera
    // un valor real, mostrando sugerido/ganancia sin redondear de forma inconsistente
    // entre dispositivos. Mientras el config todavía está cargando, se usa el valor local
    // como mejor estimación provisoria.
    const pasoRedondeo = appConfig.loading
      ? (Number(redondeoConfig?.valor) || 0)
      : (Number(appConfig?.redondeoPrecios) || 0);
    // % de costo: si hay una lista de precios no-favorita activa (y el artículo no está
    // excluido de ella), se calcula con el precio de ESA lista — antes siempre usaba el
    // precio de la favorita, por eso Costo %/Rentabilidad no cambiaban al cambiar de lista.
    const precioListaParaCosto = getPrecioListaActiva(a, agrupId);
    const precioParaCosto = (precioListaParaCosto && !precioListaParaCosto.excluido)
      ? (pasoRedondeo > 0
          ? Math.round(precioListaParaCosto.precio / pasoRedondeo) * pasoRedondeo
          : Math.round(precioListaParaCosto.precio))
      : (precioManual != null && precioManual > 0 ? precioManual : precioBase);
    const costoPct = precioParaCosto > 0 ? (costoArticulo / precioParaCosto) * 100 : 0;
    const sugeridoCrudo = objetivoArticulo > 0 && objetivoArticulo < 100 ? costoArticulo / (objetivoArticulo / 100) : 0;
    // Sugerido: SIEMPRE hacia arriba (hacia abajo no alcanzaría el objetivo). Spec F1/§5.2
    const sugerido = sugeridoCrudo > 0
      ? (pasoRedondeo > 0 ? Math.ceil(sugeridoCrudo / pasoRedondeo) * pasoRedondeo : Math.ceil(sugeridoCrudo))
      : 0;
    // Staff (y el jefe de cocina) no marca precios: el objetivo no le dice nada (Diego 11/11/2026).
    const superaObjetivo = staffVeObjetivo && costoPct > 0 && objetivoArticulo > 0 && costoPct > objetivoArticulo;
    return { costoArticulo, objetivoArticulo, precioManual, precioBase, precioRef, pasoRedondeo, precioParaCosto, costoPct, sugerido, superaObjetivo };
  };

  const renderRow = ({ row, index, style, enTitulo = false }) => {

    if (row.kind === "agrupacion-header") {
      // La agrupación ya no va como fila de la tabla: se dibuja como TÍTULO
      // de la tarjeta, arriba de las columnas (pedido de Diego 02/11, opción
      // A). En la lista virtual queda con alto 0.
      if (!enTitulo) return null;
      const agrupId = String(agrupacionSeleccionada?.id || '');
      const cfgAgrup = priceConfig.byAgrupacion?.[agrupId] || {};
      const objValDb = cfgAgrup.objetivo != null ? String(cfgAgrup.objetivo) : '';
      const bkObj = `agrup-obj-${agrupId}`;
      const bkManual = `agrup-man-${agrupId}`;
      const ids = row.ids || [];

      return (
        <div key={row.key} className="lz-titulo-agrup" style={{
          ...style, display: "grid", alignItems: "center",
          gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP,
          fontSize: "0.82rem", fontWeight: 600,
          background: "#fff", minHeight: 52,
          borderBottom: "1px solid #e4e4e7",
          // ocupa todo el ancho de arriba del encabezado (que tiene padding 8px)
          margin: "-8px -8px 8px", padding: "0 8px",
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            {selectionMode && (
              <input
                type="checkbox"
                checked={ids.every(id => selectedIds.has(id)) && ids.length > 0}
                onChange={() => {
                  const allChecked = ids.every(id => selectedIds.has(id));
                  ids.forEach(id => {
                    if (allChecked) { if (selectedIds.has(id)) onToggleSelected?.(id); }
                    else { if (!selectedIds.has(id)) onToggleSelected?.(id); }
                  });
                }}
                style={{ width: 14, height: 14, cursor: "pointer", accentColor: "#0369a1" }}
              />
            )}
          </div>
          <div
            style={{
              gridColumn: "2 / 4",
              color: "#1e1e2e",
              paddingLeft: 4,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
            onClick={() => {
              const cfgAgrup = priceConfig.byAgrupacion?.[agrupId] || {};
              setRubroEditModal({
                scope: 'agrupacion',
                rubroKey: agrupId,
                rubroDisplay: row.nombre,
                articleIds: row.ids || [],
                initialObjetivo: cfgAgrup.objetivo,
              });
            }}
            onMouseEnter={(e) => { e.currentTarget.style.textDecoration = 'underline'; }}
            onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
          >
            <span style={{ fontFamily: 'Sora, Archivo, sans-serif', fontSize: '1rem', fontWeight: 700, color: '#15213E' }}>{row.nombre}</span>
            {(() => {
              const objA = priceConfig.byAgrupacion?.[agrupId]?.objetivo;
              return objA != null ? (
                <span style={{ marginLeft: 8, fontSize: '0.72rem', color: '#6366f1', fontWeight: 600 }}>
                  · objetivo {fmt(objA, 0)}%
                </span>
              ) : null;
            })()}
          </div>

          <div style={{ ...cellNum, textAlign: 'center', color: TABLE_TEXT, fontWeight: 700, display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
            {row.totalVentas > 0 && ventasVista === '$' && (
              <>
                {fmtCurrency(row.totalVentas)}
                {row.pctDelPeriodo != null && (
                  <span title="Parte del ingreso total del período elegido" style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>
                    {`${row.pctDelPeriodo.toFixed(1).replace('.', ',')}% del ingreso`}
                  </span>
                )}
                {/* {totalTodasAgrupaciones > 0 && (
                  <span style={{ color: 'var(--color-primary)', fontSize: '0.72rem', fontWeight: 600, marginLeft: 5, opacity: 0.9 }}>
                    {`(${(row.totalVentas / totalTodasAgrupaciones * 100).toFixed(1).replace('.', ',')}%)`}
                  </span>
                )} */}
              </>
            )}
            {row.totalVentas > 0 && ventasVista === 'U' && (
              fmt(row.ids.reduce((acc, id) => acc + getVentasQty(id), 0), 0)
            )}
          </div>

          {(branches || []).map(branch => {
            const bKey = branch.id;
            const amt = row.ventasByBranch?.[bKey] || row.ventasByBranch?.[String(bKey)] || 0;
            const branchColor = branch.color || 'var(--color-primary)';
            const qty = ventasVista === 'U'
              ? (row.ids || []).reduce((acc, artId) => {
                const bMap = ventasMapByBranch[bKey] || ventasMapByBranch[String(bKey)];
                const entry = bMap ? (bMap.get(artId) || bMap.get(String(artId))) : null;
                return acc + (entry?.qty ?? 0);
              }, 0)
              : 0;
            const val = ventasVista === '$' ? amt : qty;
            return (
              <div key={branch.id} style={{ ...cellNum, color: val ? branchColor : '#94a3b8', fontWeight: 600 }}>
                {val > 0 ? (ventasVista === '$' ? fmtCurrency(val) : fmt(val, 0)) : '—'}
              </div>
            );
          })}

          {visibleCols.map(col => {
            // Columnas de datos: en el header de agrupación no tienen valor.
            // Devolvemos null para que "manual" pueda estirarse sobre su espacio.
            if (col.id === 'precio' || col.id === 'costo' || col.id === 'rentabilidad' || col.id === 'objetivo' || col.id === 'sugerido' || col.id === 'ganancia' || col.id === 'costoPct' || col.id === 'sinPromo') {
              return null;
            }
            if (col.id === 'manual') {
              return (
                <React.Fragment key="manual">
                <div style={{ gridColumn: `span ${spanEtiquetaAjuste}`, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 4 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '.03em', color: TABLE_MUTED, whiteSpace: 'nowrap' }}>AJUSTAR AGRUPACIÓN</span>
                </div>
                <div data-tour="art-ajustar" style={{ ...cellNum, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #d1d5db', borderRadius: 6, overflow: 'hidden', background: '#fff', width: ANCHO_CAJA_PRECIO }}>
                    <input
                      type="number"
                      value={blockManuales[bkManual] ?? ''}
                      placeholder={(focusedPctKey !== bkManual && lastAppliedPct[bkManual] != null) ? String(lastAppliedPct[bkManual]) : ''}
                      onFocus={() => setFocusedPctKey(bkManual)}
                      onChange={(e) => setBlockManuales(prev => ({ ...prev, [bkManual]: e.target.value }))}
                      onBlur={(e) => {
                        setFocusedPctKey(k => k === bkManual ? null : k);
                        const pct = e.target.value === '' ? null : Number(e.target.value);
                        if (pct == null) return;
                        triggerBulkPct(pct, row.ids, { current: e.target }, bkManual);
                      }}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                      style={{ flex: 1, minWidth: 0, width: '100%', fontSize: '0.78rem', textAlign: 'right', border: 'none', outline: 'none', padding: '0 4px', background: 'transparent', fontWeight: 600, color: TABLE_TEXT }}
                    />
                    <span style={{ padding: '0 6px', fontSize: '0.72rem', color: TABLE_MUTED, background: '#f9fafb', borderLeft: '1px solid #e5e7eb', lineHeight: '28px', userSelect: 'none' }}>%</span>
                  </div>
                  <span style={{ position: 'absolute', left: `calc(50% + ${ANCHO_CAJA_PRECIO / 2 + 4}px)`, top: '50%', transform: 'translateY(-50%)', display: 'inline-flex' }}>
                  <ClearBtn
                    onClick={() => {
                      setBlockManuales(prev => { const n = { ...prev }; delete n[bkManual]; return n; });
                      setLastAppliedPct(prev => { const n = { ...prev }; delete n[bkManual]; return n; });
                      setManuales(prev => { const next = { ...prev }; ids.forEach(id => { delete next[String(id)]; }); return next; });
                      if (onBulkManualSave) {
                        onBulkManualSave(ids.map(artId => ({ artId, precioManual: null })));
                      } else {
                        ids.forEach(artId => onPriceConfigSave?.({ scope: 'articulo', scopeId: String(artId), precioManual: null }));
                      }
                    }} />
                  </span>
                </div>
                </React.Fragment>
              );
            }
            if (col.id === 'acciones') {
              return <div key="acciones" />;
            }
            return null;
          })}
        </div>
      );
    }

    if (row.kind === "header") {
      let headerCat = row.categoria || "Sin categoría";
      let headerSr = row.subrubro || "Sin subrubro";
      if (row.ids && row.ids.length > 0) {
        const firstId = Number(row.ids[0]);
        const base = baseById.get(firstId);
        if (base) {
          const rubro = getDisplayCategoria(base);
          const sub = getDisplaySubrubro(base);
          if (rubro) headerCat = rubro;
          if (sub) headerSr = sub;
        }
      }
      // En los datos, «subrubro» es el RUBRO que se ve y «categoria» el SUBRUBRO: los vacíos se nombran
      // por lo que falta de verdad (Diego 16/11/2026: decía «Sin subrubro» cuando faltaba el rubro).
      const etqRubro = (v) => (!v || /^sin (subrubro|rubro)$/i.test(String(v).trim())) ? 'Sin rubro' : v;
      const etqSub = (v) => (!v || /^sin (categor[ií]a|subrubro)$/i.test(String(v).trim())) ? 'Sin subrubro' : v;
      const label = row.agrupLabel || (isRubroView ? `${etqRubro(headerSr)} - ${etqSub(headerCat)}` : `${etqSub(headerCat)} - ${etqRubro(headerSr)}`);
      const groupKeyName = tableHeaderMode === "sr-first" ? headerCat : headerSr;
      const ids = row.ids || [];
      const totalQty = ids.reduce((acc, id) => acc + getVentasQty(id), 0);
      const totalAmount = ids.reduce((acc, id) => acc + getVentasAmount(id), 0);

      return (
        <div key={row.key} className="table-section-row"
          style={{ ...style, display: "grid", alignItems: "center", gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP, boxShadow: "inset 4px 0 0 var)", }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            {selectionMode && (
              <input
                type="checkbox"
                checked={ids.every(id => selectedIds.has(id)) && ids.length > 0}
                onChange={() => {
                  const allChecked = ids.every(id => selectedIds.has(id));
                  ids.forEach(id => {
                    if (allChecked) { if (selectedIds.has(id)) onToggleSelected?.(id); }
                    else { if (!selectedIds.has(id)) onToggleSelected?.(id); }
                  });
                }}
                style={{ width: 14, height: 14, cursor: "pointer", accentColor: "#0369a1" }}
              />
            )}
          </div>
          <div
            title={label}
            style={{
              gridColumn: "2 / 4",
              cursor: row.agrupLabel ? 'default' : 'pointer',
              fontWeight: row.agrupLabel ? 700 : undefined,
              // Un solo renglón: los rubros largos («Promociones no-rec - Festejos comidas») van con «…»
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
            }}
            onClick={() => {
              if (row.agrupLabel) return; // «Venden poco»: el encabezado es una agrupación, no un rubro
              const rubroKey = tableHeaderMode === "cat-first" ? (row.subrubro || '') : (row.categoria || '');
              const cfgRubro = priceConfig.byRubro?.[rubroKey] || {};
              setRubroEditModal({
                rubroKey,
                rubroDisplay: label,
                articleIds: row.ids || [],
                initialObjetivo: cfgRubro.objetivo,
                // Para el renombre: si el header está en cat-first, el bloque es un RUBRO UI;
                // si no, un SUBRUBRO UI. rubroNombreActual es el nombre a renombrar (old).
                esRubro: tableHeaderMode === "cat-first",
                rubroNombreActual: rubroKey,
              });
            }}
            onMouseEnter={(e) => { if (!row.agrupLabel) e.currentTarget.style.textDecoration = 'underline'; }}
            onMouseLeave={(e) => { e.currentTarget.style.textDecoration = 'none'; }}
          >
            {label}
            {(() => {
              const rubroKey = tableHeaderMode === "cat-first" ? (row.subrubro || '') : (row.categoria || '');
              const objR = row.agrupLabel ? null : priceConfig.byRubro?.[rubroKey]?.objetivo;
              return objR != null ? (
                <span style={{ marginLeft: 8, fontSize: '0.72rem', color: '#6366f1', fontWeight: 600 }}>
                  · objetivo {fmt(objR, 0)}%
                </span>
              ) : null;
            })()}
            {/* El destino del rubro lo dice el botón de la derecha ("→ Mover a / X"):
                acá no se repite, así el nombre del rubro no se corta en 2 líneas. */}
          </div>

          <div style={{ ...cellNum, textAlign: 'center' }}>
            {ventasVista === '$' ? (
              <>
                {fmtCurrency(totalAmount)}
                {row.agrupTotalVentas > 0 && totalAmount > 0 && (
                  <span style={{ color: 'var(--color-primary)', fontSize: '0.7rem', fontWeight: 600, marginLeft: 4, opacity: 0.85 }}>
                    {`(${(totalAmount / row.agrupTotalVentas * 100).toFixed(1).replace('.', ',')}%)`}
                  </span>
                )}
              </>
            ) : fmt(totalQty, 0)}
          </div>

          {(branches || []).map(branch => {
            const bKey = branch.id;
            const amt = row.__ventasByBranch?.[bKey] || row.__ventasByBranch?.[String(bKey)] || 0;
            const branchColor = branch.color || 'var(--color-primary)';
            const qty = ventasVista === 'U'
              ? (row.ids || []).reduce((acc, artId) => {
                const bMap = ventasMapByBranch[bKey] || ventasMapByBranch[String(bKey)];
                const entry = bMap ? (bMap.get(artId) || bMap.get(String(artId))) : null;
                return acc + (entry?.qty ?? 0);
              }, 0)
              : 0;
            const val = ventasVista === '$' ? amt : qty;
            return (
              <div key={branch.id} style={{ ...cellNum, color: val ? branchColor : '#94a3b8', fontSize: '0.78rem' }}>
                {val > 0 ? (ventasVista === '$' ? fmtCurrency(val) : fmt(val, 0)) : '—'}
              </div>
            );
          })}

          {visibleCols.map(col => {
            // Columnas de datos: sin valor en el header de rubro → null para que "manual" se estire
            if ((col.id === 'objetivo' || col.id === 'precio' || col.id === 'costo' || col.id === 'rentabilidad' || col.id === 'sugerido' || col.id === 'ganancia' || col.id === 'costoPct' || col.id === 'sinPromo') && esAgrupEspecifica) {
              return null;
            } if (col.id === 'manual' && esAgrupEspecifica) {
              const rubroKeyManual = tableHeaderMode === "cat-first" ? (row.subrubro || '') : (row.categoria || '');
              const bkRubroMan = `rubro-man-${rubroKeyManual}`;
              return (
                <React.Fragment key="manual">
                <div style={{ gridColumn: `span ${spanEtiquetaAjuste}`, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 4 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '.03em', color: TABLE_MUTED, whiteSpace: 'nowrap' }}>
                    {row.agrupLabel ? 'AJUSTAR' : (tableHeaderMode === "cat-first" ? 'AJUSTAR RUBRO' : 'AJUSTAR SUBRUBRO')}
                  </span>
                </div>
                <div style={{ ...cellNum, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #d1d5db', borderRadius: 6, overflow: 'hidden', background: '#fff', width: ANCHO_CAJA_PRECIO }}>
                    <input
                      type="number"
                      value={blockManuales[bkRubroMan] ?? ''}
                      placeholder={(focusedPctKey !== bkRubroMan && lastAppliedPct[bkRubroMan] != null) ? String(lastAppliedPct[bkRubroMan]) : ''}
                      onFocus={() => setFocusedPctKey(bkRubroMan)}
                      onChange={(e) => setBlockManuales(prev => ({ ...prev, [bkRubroMan]: e.target.value }))}
                      onBlur={(e) => {
                        setFocusedPctKey(k => k === bkRubroMan ? null : k);
                        const pct = e.target.value === '' ? null : Number(e.target.value);
                        if (pct == null) return;
                        triggerBulkPct(pct, row.ids, { current: e.target }, bkRubroMan);
                      }}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                      style={{ flex: 1, minWidth: 0, width: '100%', fontSize: '0.78rem', textAlign: 'right', border: 'none', outline: 'none', padding: '0 4px', background: 'transparent', fontWeight: 600, color: TABLE_TEXT }}
                    />
                    <span style={{ padding: '0 6px', fontSize: '0.72rem', color: TABLE_MUTED, background: '#f9fafb', borderLeft: '1px solid #e5e7eb', lineHeight: '28px', userSelect: 'none' }}>%</span>
                  </div>
                  <span style={{ position: 'absolute', left: `calc(50% + ${ANCHO_CAJA_PRECIO / 2 + 4}px)`, top: '50%', transform: 'translateY(-50%)', display: 'inline-flex' }}>
                  <ClearBtn onClick={() => {
                    setBlockManuales(prev => { const n = { ...prev }; delete n[bkRubroMan]; return n; });
                    setLastAppliedPct(prev => { const n = { ...prev }; delete n[bkRubroMan]; return n; });
                    setManuales(prev => { const next = { ...prev }; ids.forEach(id => { delete next[String(id)]; }); return next; });
                    if (onBulkManualSave) {
                      onBulkManualSave(ids.map(artId => ({ artId, precioManual: null })));
                    } else {
                      ids.forEach(artId => onPriceConfigSave?.({ scope: 'articulo', scopeId: String(artId), precioManual: null }));
                    }
                  }} />
                  </span>
                </div>
                </React.Fragment>
              );
            }
            if (col.id === 'acciones') {
              if (isTop20View) return <div key="acciones" />;
              return (
                <div key="acciones" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                <SubrubroAccionesMenu
                  subrubro={groupKeyName}
                  todosArticulos={categorias}
                  onMutateGroups={onMutateGroups}
                  baseById={baseById}
                  isTodo={isTodo}
                  reparto={isTodo ? (repartoPorGrupoKey.get(String(groupKeyName || '').trim().toLowerCase()) || []) : undefined}
                  agrupaciones={agrupaciones}
                  idsAsignadosGlobal={idsAsignadosGlobal}
                  agrupacionSeleccionada={agrupacionSeleccionada}
                  todoGroupId={todoGroupId}
                  articuloIds={row.ids}
                  articuloIdsArray={row.ids}
                  onRefetch={refetchLocal}
                  onAfterMutation={(ids2) => afterMutation(ids2)}
                  notify={(m, t = "success") => openSnack(m, t)}
                  onGroupCreated={onGroupCreated}
                  treeMode={tableHeaderMode}
                  onDiscontinuarBloque={onDiscontinuarBloque}
                  allowedIds={filterIds}
                  rootBizId={rootBizId}
                  priceLists={priceLists}
                  priceListsByList={priceListsByList}
                  rootBizId={rootBizId}
                />
                </div>
              );
            }
            return <div key={col.id} />;
          })}
        </div>
      );
    }

    const a = row.art;
    const id = a.id;
    const agrupId = String(agrupacionSeleccionada?.id || '');
    const isSelected = Number(id) === Number(selectedArticleId);

    const overrideQty = getVentasQty(id);
    const overrideAmount = getVentasAmount(id);
    const hayReceta = tieneReceta(a);
    const recetaData = recetasCostos[String(id)] || recetasCostos[Number(id)];
    const hayAlertaInsumo = hayReceta && recetaData?.tieneAlerta === true;
    const { costoArticulo, objetivoArticulo, precioManual, precioBase, precioRef, pasoRedondeo, precioParaCosto, costoPct, sugerido, superaObjetivo } = calcCostoArt(a, agrupId);
    const isChecked = selectionMode ? selectedIds.has(Number(id)) : false;
    const rowBg = isChecked ? "rgba(3,105,161,0.07)" : hayAlertaInsumo ? "rgba(245,158,11,0.08)" : superaObjetivo ? "rgba(239,68,68,0.06)" : undefined;
    const selectedStyle = isSelected ? { background: "color-mix(in srgb, var(--color-primary) 10%, transparent)", boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--color-primary) 35%, transparent)", position: "relative" } : null;
    const leftBar = isSelected ? <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, background: "var(--color-primary)", borderRadius: 2 }} /> : null;
    // linkByArticleId ahora devuelve un array de grupos (uno por tipo)
    const linkInfo = linkByArticleId.get(Number(id)) ?? null;
    const linkGroupsList = Array.isArray(linkInfo) ? linkInfo : (linkInfo ? [linkInfo] : []);
    const isLinked = linkGroupsList.length > 0;
    // En el modo "vincular" (que es de precio), solo bloqueamos check si ya hay vinculación de precio
    const isLinkedByPrecio = linkGroupsList.some(g => g.linkType === 'precio');

    return (
      <div key={row.key} data-article-id={id}
        className={`table-item-row${isSelected ? " is-selected" : ""}`}
        style={{ ...style, display: "grid", alignItems: "center", gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP, fontWeight: 500, fontSize: "0.85rem", background: rowBg, ...(selectedStyle || {}) }}>
        {leftBar}
        {/* Esta celda queda SIEMPRE presente en la grilla (aunque no se esté
            seleccionando) — si se omitiera del todo, el auto-placement del grid
            corre una columna a la izquierda a todo el resto de la fila, contra
            el checkbox del header (que sí queda siempre). */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          {selectionMode && (
            isLinkedByPrecio && selectionMode === 'link' && !editingGroup ? (
              // Fuera de edición: los ya vinculados por precio muestran el icono de cadena (no check).
              <LinkChainIcon
                articleId={id} groupInfo={linkGroupsList.find(g => g.linkType === 'precio')}
                nameById={nameById}
                onRemoveSelf={onRemoveMemberFromLink}
                onDeleteGroup={onDeleteLink}
                onAddMembers={onAddMembersToLink}
              />
            ) : (
              // En edición (o no vinculado): checkbox normal. Los miembros del grupo entran
              // pre-marcados (selectedIds los trae), así se ven marcados y se pueden desmarcar.
              <input type="checkbox" checked={isChecked} onChange={() => onToggleSelected?.(Number(id))}
                style={{ width: 14, height: 14, cursor: "pointer", accentColor: selectionMode === "link" ? "#7c3aed" : "#0369a1" }} />
            )
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 4, color: TABLE_TEXT }}>
          <span style={{ width: 16, display: 'inline-flex', justifyContent: 'center', flexShrink: 0 }}>
            {/* Top 20: puesto por facturación, en gris */}
            {row.puesto != null && !(!isStaff && selectionMode !== 'link' && isLinked) && (
              <span title={`Puesto ${row.puesto} por facturación ($)${acumuladoVentas?.get?.(Number(id)) != null ? ` · acumulado ${acumuladoVentas.get(Number(id)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} % del ingreso` : ''}`} style={{ fontSize: '0.7rem', fontWeight: 700, color: '#94a3b8' }}>{row.puesto}</span>
            )}
            {!isStaff && selectionMode !== 'link' && isLinked && (
              <>
                {linkGroupsList.filter(g => g.linkType === 'precio').map(g => (
                  <LinkChainIcon
                    key={g.groupId ?? g.id}
                    articleId={id} groupInfo={g}
                    nameById={nameById}
                    onRemoveSelf={onRemoveMemberFromLink}
                    onDeleteGroup={onDeleteLink}
                    onAddMembers={onAddMembersToLink}
                  />
                ))}
              </>
            )}
          </span>
          <span
            onClick={(e) => {
              e.stopPropagation();
              // Código → el modal del artículo en la pestaña FICHA (Diego 19/11/2026, igual que insumos).
              const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
              setRecetaArticulo({ ...a, objetivoResuelto: getObjetivoArticulo(a, agrupId), esPromo, __tab: 'ficha' });
            }}
            data-tour="art-codigo"
            title="Editar artículo"
            style={{
              cursor: 'pointer',
              color: (a.origen === 'manual' || Number(id) < 0) ? 'var(--color-primary)' : '#3C9BD6',
              fontWeight: (a.origen === 'manual' || Number(id) < 0) ? 700 : 600,
              textDecoration: 'underline', textDecorationColor: 'rgba(60,155,214,.35)', textUnderlineOffset: 2,
            }}
          >
            {(a.origen === 'manual' || Number(id) < 0)
              ? `L${id}`
              : codigoPosArticulo(id, a)}
          </span>
        </div>

        <div data-tour="art-nombre" onClick={() => {
          const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
          const objetivoResuelto = getObjetivoArticulo(a, agrupId);
          setRecetaArticulo({ ...a, objetivoResuelto, esPromo, __tab: 'receta' });
        }}
          style={{ cursor: 'pointer', overflow: 'hidden', display: 'flex', alignItems: 'flex-start', gap: 4 }}
          title={hayAlertaInsumo ? textoAlertaReceta(recetaData) : undefined}>
          <span style={{ width: 14, display: 'inline-flex', justifyContent: 'center', flexShrink: 0, fontSize: '0.7rem', marginTop: 2 }}>
            {hayAlertaInsumo ? <span style={{ color: '#f59e0b' }}>⚠</span>
              : hayReceta ? <span style={{ color: '#6366f1' }}>●</span>
                : null}
          </span>
          {/* Hasta 2 líneas antes de truncar — en resoluciones angostas la columna se
              achica y con una sola línea el nombre quedaba cortado demasiado pronto. */}
          {row.alta ? (
            // «Nuevos» (07/12/2026): abajo del nombre, la fecha de alta y si todavía no tiene receta.
            <span style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', lineHeight: 1.2 }}>{a.nombre}</span>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                Alta {fechaAlta(row.alta)}
                {!hayReceta && <span style={{ color: '#c2410c', fontWeight: 600 }}> · ⚠ sin receta</span>}
              </span>
            </span>
          ) : (
          <span style={{
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.2, minWidth: 0, flex: 1,
          }}>{a.nombre}</span>
          )}
          {/* Chip PROMO: marca las promociones en la tabla (Diego 11/11/2026). Mismo violeta que el buscador. */}
          {(a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)))) && (
            <span title="Promoción" style={{
              // Contra el borde derecho de la celda (el nombre ocupa el resto), alineado en todas las filas
              marginLeft: 'auto', marginRight: 0,
              flexShrink: 0, marginTop: 1, padding: '0 5px', borderRadius: 4, lineHeight: '15px',
              fontSize: '0.6rem', fontWeight: 800, letterSpacing: 0.3,
              color: '#6d28d9', background: 'rgba(124,58,237,0.12)',
            }}>{chipPromoCorto ? 'P' : 'PROMO'}</span>
          )}
        </div>

        <div style={{ ...cellNum, textAlign: 'center' }}>
          {ventasVista === '$'
            ? fmtCurrency(overrideAmount)
            : <VentasCell articuloId={id} articuloNombre={a.nombre} from={fechaDesde} to={fechaHasta}
              defaultGroupBy="day" totalOverride={overrideQty} onTotalResolved={onTotalResolved} businessId={activeBizId}
              showChart={false} />
          }
        </div>

        {hasBranches && branches.map(branch => {
          const bKey = branch.id;
          const bMap = ventasMapByBranch[bKey] || ventasMapByBranch[String(bKey)];
          const bData = bMap ? (bMap.get(id) || bMap.get(String(id)) || { amount: 0, qty: 0 }) : { amount: 0, qty: 0 };
          const branchColor = branch.color || 'var(--color-primary)';
          const val = ventasVista === '$' ? bData.amount : bData.qty;
          const display = val > 0 ? (ventasVista === '$' ? fmtCurrency(val) : fmt(val, 0)) : '—';
          return (
            <div key={branch.id} style={{ ...cellNum, fontSize: '0.78rem', color: val ? branchColor : '#94a3b8', borderLeft: `2px solid ${branchColor}20` }}>
              {display}
            </div>
          );
        })}

        {visibleCols.map(col => {
          switch (col.id) {
            case 'precio': {
              // Precio de la favorita (base) + ganancia individual debajo (Precio − Costo)
              // Ganancia: redondea al MÁS CERCANO (no hay objetivo que forzar). Sobre costo exacto. Spec F2/§4.2
              const gananciaCruda = num(a.precio) - costoArticulo;
              const gananciaAct = pasoRedondeo > 0 ? Math.round(gananciaCruda / pasoRedondeo) * pasoRedondeo : Math.round(gananciaCruda);
              return (
                <div key="precio" style={{ ...cellNum, textAlign: 'center', lineHeight: 1.15 }}>
                  <div>{fmtCurrency(num(a.precio))}</div>
                  {costoArticulo > 0 && (
                    <div style={{ fontSize: '0.68rem', color: gananciaAct < 0 ? '#ef4444' : TABLE_MUTED, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      gan. {fmtCurrency(gananciaAct)}
                    </div>
                  )}
                </div>
              );
            }
            case 'sinPromo': {
              const vsp = ventaSinPromoMap?.[Number(getId(a))] ?? 0;
              return <div key="sinPromo" style={{ ...cellNum, textAlign: 'center', color: '#7c3aed', fontWeight: 700 }}>{vsp > 0 ? fmtCurrency(vsp) : '—'}</div>;
            }

            case 'costo': {
              // Sin redondear al paso de redondeo de precios (eso es para sugerido/precio
              // de venta): el cliente lo probó y prefiere ver el costo real, sin importar
              // cuánto "afee" el número. Mismo criterio que ya usa RecetaModal.
              return (
                <div key="costo" style={{ ...cellNum, textAlign: 'center', color: TABLE_TEXT, lineHeight: 1.15 }}>
                  <div>{costoArticulo > 0 ? fmtCurrency(costoArticulo) : <span style={{ color: TABLE_MUTED }}>—</span>}</div>
                  {sugerido > 0 && (!isStaff || staffPuede('ver_sugerido')) && (
                    <div style={{ fontSize: '0.68rem', color: TABLE_MUTED, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      sug. {fmtCurrency(sugerido)}
                    </div>
                  )}
                </div>
              );
            }

            case 'ultimaModificacion': {
              const ts = recetaData?.updatedAt;
              const fechaFmt = ts ? new Date(ts).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : null;
              return (
                <div key="ultimaModificacion" style={{ ...cellNum, color: TABLE_MUTED }}>
                  {fechaFmt || '—'}
                </div>
              );
            }

            case 'rentabilidad':
              // Staff sin «ver costo objetivo»: solo el % de costo, sin barra ni objetivo.
              if (!staffVeObjetivo) return (
                <div key="rentabilidad" style={{ ...cellNum, color: TABLE_TEXT }}>
                  {costoPct > 0 ? `${fmt(costoPct, 1)}%` : <span style={{ color: TABLE_MUTED }}>—</span>}
                </div>
              );
              return (
                <div key="rentabilidad" style={{ ...cellNum }}>
                  <BarraRentabilidad
                    costoPct={costoPct}
                    objetivo={objetivoArticulo}
                    supera={superaObjetivo}
                    individual={tieneObjetivoIndividual(id)}
                    onFijar={isStaff ? undefined : (nuevoObj) => fijarObjetivoEnCostoActual(id, costoPct)}
                  />
                </div>
              );

            case 'ganancia': {
              const ganancia = num(a.precio) - costoArticulo;
              return (
                <div key="ganancia" style={{ ...cellNum, color: costoArticulo > 0 ? (ganancia >= 0 ? '#16a34a' : '#ef4444') : TABLE_MUTED }}>
                  {costoArticulo > 0 ? fmtCurrency(ganancia) : <span style={{ color: TABLE_MUTED }}>—</span>}
                </div>
              );
            }

            case 'costoPct': {
              const bajoPorcentaje = costoPct > 0 && objetivoArticulo > 0 && costoPct < (objetivoArticulo / 2);
              const colorCosto = superaObjetivo || bajoPorcentaje ? '#ef4444' : undefined;
              const boldCosto = superaObjetivo || bajoPorcentaje;
              return (
                <div key="costoPct" style={{ ...cellNum, color: colorCosto, fontWeight: boldCosto ? 700 : 500 }}>
                  {costoPct > 0 ? `${fmt(costoPct, 1)}%` : <span style={{ color: TABLE_MUTED }}>—</span>}
                </div>
              );
            }

            case 'objetivo':
              return (
                <div key="objetivo" style={cellNum}>
                  <span style={{ fontSize: '0.78rem', color: tieneObjetivoIndividual(id) ? '#6366f1' : TABLE_TEXT }}
                    title={tieneObjetivoIndividual(id) ? 'Objetivo definido individualmente' : ''}>
                    {objetivoArticulo > 0 ? `${fmt(objetivoArticulo, 0)}%` : <span style={{ color: TABLE_MUTED }}>—</span>}
                  </span>
                </div>
              );

            case 'sugerido':
              return (
                <div key="sugerido" style={{ ...cellNum, color: sugerido > 0 ? '#16a34a' : undefined }}>
                  {sugerido > 0 ? fmtCurrency(sugerido) : <span style={{ color: TABLE_MUTED }}>—</span>}
                </div>
              );

            case 'manual': {
              const precioListaCalc = getPrecioListaActiva(a, agrupId);

              // En lista no-favorita → celda editable con ingeniería inversa al guardar
              if (precioListaCalc) {
                const { precio, excluido, ajuste } = precioListaCalc;
                const redondeo = redondeoConfig?.valor;
                const precioFinal = redondeo > 0
                  ? Math.round(precio / redondeo) * redondeo
                  : Math.round(precio);

                // Si está excluido → mostrar gris, no editable
                if (excluido) {
                  return (
                    <div key="manual" style={{ ...cellNum, position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      <div
                        title="Excluido — usa precio de la lista favorita"
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end',
                          width: 85, padding: '4px 8px', borderRadius: 6,
                          border: '1px dashed #cbd5e1', background: '#f8fafc',
                          color: '#94a3b8', fontWeight: 700, fontSize: '0.78rem',
                          lineHeight: '20px',
                        }}
                      >
                        {fmtCurrency(precioFinal)}
                      </div>
                    </div>
                  );
                }

                // Editable con ingeniería inversa: el usuario ve y edita el precio en la lista actual,
                // pero internamente guardamos el precio base de la favorita.
                const localOverride = manuales[`__list_${currentPriceListId}_${id}`];
                const valorMostrado = localOverride !== undefined ? localOverride : precioFinal;

                return (
                  <div key="manual" style={{ ...cellNum, position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center',
                      border: `1px solid ${currentListColor}50`,
                      borderRadius: 6, overflow: 'hidden',
                      background: `${currentListColor}08`,
                      width: 85,
                    }}>
                      <span style={{
                        padding: '0 5px', fontSize: '0.72rem',
                        color: currentListColor,
                        background: `${currentListColor}15`,
                        borderRight: `1px solid ${currentListColor}30`,
                        lineHeight: '28px', userSelect: 'none', fontWeight: 700,
                      }}>$</span>
                      <input
                        type="text"
                        title={`${currentPriceList?.name} · ${ajuste > 0 ? '+' : ''}${ajuste}% sobre favorita`}
                        value={(() => {
                          if (valorMostrado === '' || valorMostrado == null) return '';
                          const n = Number(String(valorMostrado).replace(/\./g, ''));
                          return Number.isFinite(n) ? n.toLocaleString('es-AR', { maximumFractionDigits: 0 }) : String(valorMostrado);
                        })()}
                        onFocus={() => {
                          // Vacía el campo al entrar (no alcanzaba con seleccionar todo el
                          // texto — según navegador/teclado podía no quedar nada
                          // seleccionado) para poder escribir directo sin borrar a mano.
                          // Si se va sin tipear nada, el onBlur de abajo ya revierte esto
                          // al valor normal (no hace falta restaurar nada acá).
                          setManuales(s => ({ ...s, [`__list_${currentPriceListId}_${id}`]: '' }));
                        }}
                        onChange={(e) => {
                          // Se puede tipear una cuenta (ej. 9600*5): se guarda el texto tal cual y se calcula al salir/Enter
                          if (esFormula(e.target.value)) {
                            setManuales(s => ({ ...s, [`__list_${currentPriceListId}_${id}`]: limpiarFormula(e.target.value) }));
                            return;
                          }
                          const raw = e.target.value.replace(/\./g, '').replace(/[^0-9]/g, '');
                          setManuales(s => ({ ...s, [`__list_${currentPriceListId}_${id}`]: raw === '' ? '' : Number(raw) }));
                        }}
                        onBlur={(e) => {
                          const tipeado = manuales[`__list_${currentPriceListId}_${id}`];
                          let valEnLista;
                          if (esFormula(tipeado)) {
                            const r = evaluarFormula(tipeado);
                            // Cuenta mal escrita (o resultado ≤ 0): no se guarda nada, vuelve al valor anterior
                            valEnLista = (r != null && r > 0) ? Math.round(r) : null;
                          } else {
                            const raw = String(tipeado ?? '').replace(/\./g, '').replace(/[^0-9]/g, '');
                            valEnLista = raw === '' ? null : Number(raw);
                          }

                          if (valEnLista === null) {
                            // Limpiar solo el override de visualización, no tocar nada más
                            setManuales(s => { const next = { ...s }; delete next[`__list_${currentPriceListId}_${id}`]; return next; });
                            return;
                          }

                          // Ingeniería inversa: precio_base_favorita = valEnLista / (1 + ajuste/100)
                          const factor = 1 + (Number(ajuste) || 0) / 100;
                          if (factor <= 0) {
                            setManuales(s => { const next = { ...s }; delete next[`__list_${currentPriceListId}_${id}`]; return next; });
                            return;
                          }
                          const baseSinRedondear = valEnLista / factor;
                          const redondeo = redondeoConfig?.valor;
                          const precioBaseNuevo = redondeo > 0
                            ? Math.round(baseSinRedondear / redondeo) * redondeo
                            : Math.round(baseSinRedondear);

                          // Actualizar el manual local de la favorita ANTES de limpiar el override de la lista.
                          // Así el próximo render ve el nuevo precio base mientras esperamos la respuesta del backend.
                          setManuales(s => {
                            const next = { ...s };
                            next[id] = precioBaseNuevo;                       // nuevo manual de favorita
                            delete next[`__list_${currentPriceListId}_${id}`]; // limpiar override visual
                            return next;
                          });

                          bulkSetIdsRef.current.delete(Number(id));
                          onPriceConfigSave?.({
                            scope: 'articulo',
                            scopeId: String(id),
                            precioManual: precioBaseNuevo,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
                        }}
                        style={{
                          width: 58, fontSize: '0.78rem', textAlign: 'right',
                          border: 'none', outline: 'none', padding: '0 6px',
                          color: currentListColor, fontWeight: 700, background: 'transparent',
                        }}
                      />
                    </div>
                  </div>
                );
              }

              // En la favorita → input editable con 4 estados (chip USAR / pasos / segunda línea)
              {
                const rawManual = manuales[id] !== undefined ? manuales[id] : (priceConfig.byArticle?.[String(id)]?.precioManual ?? '');
                const tieneValor = rawManual !== '' && rawManual != null;
                // Mientras se tipea una cuenta (ej. 9600*5), la segunda línea ya muestra el resultado
                const valorNum = !tieneValor ? null
                  : esFormula(rawManual)
                    ? (() => { const r = evaluarFormula(rawManual); return r != null && r > 0 ? Math.round(r) : null; })()
                    : Number(String(rawManual).replace(/\./g, ''));
                const paso = Number(redondeoConfig?.valor) || 0;
                // Sugerido redondeado hacia arriba al paso (spec §5.2)
                // `sugerido` ya viene redondeado hacia arriba al paso desde el origen (F1)
                const sugRedondeado = sugerido;
                // Chip USAR: campo vacío Y sugerido supera el precio de lista (excedido)
                const mostrarChipUsar = !tieneValor && sugRedondeado > 0 && sugRedondeado > num(a.precio);

                // Guardar un valor (desde chip, pasos o teclado) y persistir
                const commitValor = (nuevoVal, esChip = false) => {
                  if (nuevoVal == null || !(nuevoVal > 0)) {
                    setManuales(s => ({ ...s, [id]: '' }));
                    setUsarChipIds(prev => { const n = new Set(prev); n.delete(id); return n; });
                    bulkSetIdsRef.current.delete(Number(id));
                    onPriceConfigSave?.({ scope: 'articulo', scopeId: String(id), _deleteManual: true });
                    return;
                  }
                  setManuales(s => ({ ...s, [id]: nuevoVal }));
                  setUsarChipIds(prev => {
                    const n = new Set(prev);
                    if (esChip) n.add(id); else n.delete(id);
                    return n;
                  });
                  bulkSetIdsRef.current.delete(Number(id));
                  onPriceConfigSave?.({ scope: 'articulo', scopeId: String(id), precioManual: nuevoVal });
                };

                // Segunda línea: ganancia + costo% resultante + origen (SUG./MAN.)
                const gananciaNueva = valorNum != null ? valorNum - costoArticulo : 0;
                const costoPctNuevo = valorNum > 0 && costoArticulo > 0 ? (costoArticulo / valorNum) * 100 : 0;
                const excedeNuevo = costoPctNuevo > 0 && objetivoArticulo > 0 && costoPctNuevo > objetivoArticulo;
                const origen = usarChipIds.has(id) ? 'SUG.' : 'MAN.';

                const stepBtnStyle = {
                  width: 18, height: 18, borderRadius: 4, cursor: 'pointer', flex: '0 0 auto',
                  fontSize: 11, fontWeight: 700, lineHeight: 1, padding: 0, transition: 'all .12s ease',
                };

                return (
                  <div key="manual" style={{ ...cellNum, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    {/* Contenedor de ancho fijo: input centrado, botones absolutos a los lados.
                        El layout no cambia entre estados — solo aparece/desaparece contenido. */}
                    <div style={{ position: 'relative', width: '100%', maxWidth: 150, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {/* Paso − (izquierda, absoluto): solo con valor, visible en hover de fila.
                          tabIndex=-1: fuera del orden de tabulación — Tab desde el input de
                          precio debe ir derecho al input de la fila de abajo, no pasar por
                          estos botones de paso/limpiar de la misma fila. */}
                      {tieneValor && (
                        <button className="np-step" tabIndex={-1} style={{ ...stepBtnStyle, position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)' }}
                          title="Bajar un paso"
                          onClick={(e) => { e.stopPropagation(); commitValor((valorNum || 0) - (paso || 1), usarChipIds.has(id)); }}>−</button>
                      )}

                      {/* Chip USAR: campo vacío + excedido. Ocupa el centro (mismo lugar que el input) */}
                      {mostrarChipUsar ? (
                        <button
                          tabIndex={-1}
                          onClick={(e) => { e.stopPropagation(); commitValor(sugRedondeado, true); }}
                          title={`Usar el sugerido: ${fmtCurrency(sugRedondeado)}`}
                          style={{ padding: '3px 9px', borderRadius: 5, border: '1px solid #e8b4ae', background: '#fbe3e0', color: '#c0392b', fontSize: '0.7rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', letterSpacing: '.02em' }}>
                          USAR {fmtCurrency(sugRedondeado)}
                        </button>
                      ) : (
                        /* Input (centrado, ancho fijo) */
                        <div style={{ display: 'inline-flex', alignItems: 'center', border: `1px solid ${tieneValor ? '#86efac' : '#d1d5db'}`, borderRadius: 6, overflow: 'hidden', background: tieneValor ? '#f0fdf4' : '#fff', width: '100%', maxWidth: 160 }}>
                          <span style={{ padding: '0 6px', fontSize: '0.75rem', color: TABLE_MUTED, background: '#f9fafb', borderRight: '1px solid #e5e7eb', lineHeight: '28px', userSelect: 'none' }}>$</span>
                          <input
                            type="text"
                            value={(() => {
                              // Enfocado y todavía sin tipear nada: input vacío (para poder
                              // escribir directo) — el precio real NO se toca, sigue en
                              // `manuales`/`rawManual`, y se muestra como placeholder abajo.
                              if (focusedManualId === id && !manualTocadoRef.current.has(id)) return '';
                              if (rawManual === '' || rawManual == null) return '';
                              const n = Number(String(rawManual).replace(/\./g, ''));
                              return Number.isFinite(n) ? n.toLocaleString('es-AR', { maximumFractionDigits: 0 }) : String(rawManual);
                            })()}
                            placeholder={
                              focusedManualId === id && !manualTocadoRef.current.has(id) && tieneValor
                                ? (Number.isFinite(valorNum) ? valorNum.toLocaleString('es-AR', { maximumFractionDigits: 0 }) : '')
                                : undefined
                            }
                            onFocus={() => {
                              manualTocadoRef.current.delete(id);
                              valorAlEnfocarRef.current[id] = tieneValor ? valorNum : null;
                              setFocusedManualId(id);
                            }}
                            onChange={(e) => {
                              manualTocadoRef.current.add(id);
                              // Se puede tipear una cuenta (ej. 9600*5): se guarda el texto tal cual y se calcula al salir/Enter
                              if (esFormula(e.target.value)) {
                                setManuales(s => ({ ...s, [id]: limpiarFormula(e.target.value) }));
                                setUsarChipIds(prev => { const n = new Set(prev); n.delete(id); return n; });
                                return;
                              }
                              const raw = e.target.value.replace(/\./g, '').replace(/[^0-9]/g, '');
                              setManuales(s => ({ ...s, [id]: raw === '' ? '' : Number(raw) }));
                              setUsarChipIds(prev => { const n = new Set(prev); n.delete(id); return n; });
                            }}
                            onBlur={(e) => {
                              setFocusedManualId(f => f === id ? null : f);
                              manualTocadoRef.current.delete(id);
                              const original = valorAlEnfocarRef.current[id] ?? null;
                              delete valorAlEnfocarRef.current[id];
                              let val;
                              if (esFormula(manuales[id])) {
                                const r = evaluarFormula(manuales[id]);
                                if (!(r != null && r > 0)) {
                                  // Cuenta mal escrita: no se guarda nada y la caja vuelve al valor que tenía
                                  setManuales(s => ({ ...s, [id]: original == null ? '' : original }));
                                  return;
                                }
                                val = Math.round(r);
                                setManuales(s => ({ ...s, [id]: val }));
                              } else {
                                const raw = String(manuales[id] ?? '').replace(/\./g, '').replace(/[^0-9]/g, '');
                                val = raw === '' ? null : Number(raw);
                              }
                              // Sin cambio real (no se tipeó nada, o se volvió a dejar igual):
                              // no disparar un guardado de más.
                              if (val === original) return;
                              bulkSetIdsRef.current.delete(Number(id));
                              if (val === null) {
                                setUsarChipIds(prev => { const n = new Set(prev); n.delete(id); return n; });
                                onPriceConfigSave?.({ scope: 'articulo', scopeId: String(id), _deleteManual: true });
                              } else {
                                onPriceConfigSave?.({ scope: 'articulo', scopeId: String(id), precioManual: val });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
                              else if (e.key === 'ArrowUp' && tieneValor) { e.preventDefault(); commitValor((valorNum || 0) + (paso || 1), usarChipIds.has(id)); }
                              else if (e.key === 'ArrowDown' && tieneValor) { e.preventDefault(); commitValor((valorNum || 0) - (paso || 1), usarChipIds.has(id)); }
                            }}
                            style={{ width: 74, fontSize: '0.82rem', textAlign: 'right', border: 'none', outline: 'none', padding: '0 6px', color: TABLE_TEXT, background: 'transparent' }}
                          />
                        </div>
                      )}

                      {/* Paso + y ✕ (derecha, absolutos): solo con valor, visibles en hover de fila.
                          onMouseDown con preventDefault: sin esto, clickear acá le saca el foco al
                          input de al lado ANTES del click (blur-antes-que-click), y el onBlur del
                          input reguarda el valor viejo justo antes de que commitValor lo borre —
                          quedaba una carrera de red donde el primer click "no hacía nada" hasta
                          reintentar. Con preventDefault el input nunca pierde el foco, así que ese
                          onBlur no llega a dispararse. tabIndex=-1: ver nota del botón "−" de arriba. */}
                      {tieneValor && (
                        <span style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: 3 }}>
                          <button className="np-step" tabIndex={-1} style={stepBtnStyle} title="Subir un paso"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => { e.stopPropagation(); commitValor((valorNum || 0) + (paso || 1), usarChipIds.has(id)); }}>+</button>
                          <button className="np-step" tabIndex={-1} style={stepBtnStyle} title="Vaciar (volver al precio de lista)"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={(e) => { e.stopPropagation(); commitValor(null); }}>✕</button>
                        </span>
                      )}
                    </div>

                    {/* Segunda línea: ganancia + costo% + origen */}
                    {tieneValor && (
                      <div style={{ fontSize: '0.66rem', display: 'flex', gap: 5, alignItems: 'center', lineHeight: 1 }}>
                        <span style={{ color: gananciaNueva >= 0 ? '#16a34a' : '#ef4444', fontWeight: 600 }}>gan. {fmtCurrency(gananciaNueva)}</span>
                        {costoPctNuevo > 0 && (
                          <span style={{ color: excedeNuevo ? '#dc2626' : '#16a34a', fontWeight: 700 }}>{fmt(costoPctNuevo, 1)}%</span>
                        )}
                        <span style={{ color: TABLE_MUTED, fontWeight: 600 }}>{origen}</span>
                      </div>
                    )}
                  </div>
                );
              }
            }

            case 'acciones': {
              if (isTop20View) return <div key="acciones" />;
              const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
              return (
                <div key="acciones" style={{ textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                  <ArticuloAccionesMenu
                    onMutateGroups={onMutateGroups} baseById={baseById} articulo={a}
                    onEditar={(art) => {
                      const ep = art.origen === 'promo' || promoIds.has(Number(getId(art))) || promoGroupIds.has(Number(getId(art)));
                      setRecetaArticulo({ ...art, objetivoResuelto: getObjetivoArticulo(art, String(agrupacionSeleccionada?.id || '')), esPromo: ep, __tab: 'ficha' });
                    }}
                    reparto={isTodo ? (repartoPorGrupoKey.get(String(a?.[campoRepartoActual] || '').trim().toLowerCase()) || []) : undefined}
                    esPromo={esPromo}
                    onCrearPromo={(art) => {
                      setRecetaArticulo({
                        __promoNueva: true,
                        id: null,
                        nombre: '',
                        esPromo: true,
                        componentePrecargado: art,
                      });
                    }}
                    agrupaciones={agrupaciones}
                    idsAsignadosGlobal={idsAsignadosGlobal}
                    agrupacionSeleccionada={agrupacionSeleccionada}
                    todoGroupId={todoGroupId}
                    isTodo={isTodo} onRefetch={refetchLocal}
                    onAfterMutation={(ids2) => afterMutation(ids2)}
                    notify={(m, t) => openSnack(m, t)}
                    onGroupCreated={onGroupCreated}
                    rubrosDisponibles={rubrosDisponibles}
                    onDiscontinuadoChange={onDiscontinuadoChange}
                    treeMode={modalTreeMode}
                    allowedIds={filterIds}
                    businessId={activeBizId}
                    rootBizId={rootBizId}
                    priceLists={priceLists}
                    priceListsByList={priceListsByList}
                    priceConfig={priceConfig}
                    promoIds={new Set([...promoIds, ...promoGroupIds])}
                    promoGroupIds={promoGroupIds}
                  />
                </div>
              );
            }
            default: return null;
          }
        })}
      </div>
    );
  };

  // Se cambió o deshizo la vinculación con el POS (Diego 08/12/2026): el artículo cambia de número,
  // así que se cierra el modal, se recarga la tabla y se va al artículo que quedó con la receta.
  const alCambiarVinculo = (r) => {
    setRecetaArticulo(null); setEditandoArticuloId(null);
    try { if (r?.articuloId != null) sessionStorage.setItem('pendingFocusArticulo', String(r.articuloId)); } catch { /* sin storage */ }
    refetchLocal();
    window.dispatchEvent(new CustomEvent('articulos:updated'));
  };

  return (
    <>
      {editandoArticuloId != null && (
        <EditarItemModal
          open
          tipo="articulo"
          items={itemsParaEditModal}
          todos={todosParaEditModal}
          itemId={editandoArticuloId}
          agrupaciones={agrupaciones}
          rubros={rubrosParaEditModal}
          listas={listasParaEditModal}
          precioManualDe={(artId) => getPrecioManualArticulo({ id: artId })}
          onClose={() => setEditandoArticuloId(null)}
          onNavegar={(id) => setEditandoArticuloId(id)}
          onGuardar={guardarEdicionArticulo}
          onVinculoCambiado={alCambiarVinculo}
          // Igual que ArticuloAccionesMenu: solo se puede borrar un artículo
          // manual (id negativo) — si no, onBorrar queda undefined y el
          // botón directamente no aparece.
          onBorrar={
            Number(editandoArticuloId) < 0
              ? async (id) => {
                  const ok = await showConfirm('¿Seguro que querés eliminar este artículo? Esta acción no se puede deshacer.', { danger: true });
                  if (!ok) return;
                  await BusinessesAPI.deleteManualArticle(activeBizId, Number(id));
                  setEditandoArticuloId(null);
                  refetchLocal();
                  window.dispatchEvent(new CustomEvent('articulos:updated'));
                }
              : undefined
          }
        />
      )}
      {recetaArticulo && (
        <RecetaModal
          open={!!recetaArticulo} onClose={() => {setRecetaArticulo(null); }}
          articulo={recetaArticulo}
          onVerFicha={(id) => setEditandoArticuloId(id)}
          fichaArticulo={{
            items: itemsParaEditModal,
            todos: todosParaEditModal,
            agrupaciones,
            rubros: rubrosParaEditModal,
            listas: listasParaEditModal,
            precioManualDe: (artId) => getPrecioManualArticulo({ id: artId }),
            onGuardar: guardarEdicionArticulo,
            onVinculoCambiado: alCambiarVinculo,
            onBorrar: Number(recetaArticulo.id) < 0
              ? async (id) => {
                  const ok = await showConfirm('¿Seguro que querés eliminar este artículo? Esta acción no se puede deshacer.', { danger: true });
                  if (!ok) return;
                  await BusinessesAPI.deleteManualArticle(activeBizId, Number(id));
                  setRecetaArticulo(null);
                  refetchLocal();
                  window.dispatchEvent(new CustomEvent('articulos:updated'));
                }
              : undefined,
          }}
          modoPromoNueva={recetaArticulo.__promoNueva === true}
          businessId={activeBizId}
          activeBizId={activeBizId}
          insumosBizId={rootBizId || activeBizId}
          calcPrecioPorLista={calcPrecioPorLista}
          esElaborado={false}
          onNavigate={navegarReceta}
          canNavigate={navReceta}
          esPromo={recetaArticulo.esPromo === true}
          costoObjetivoExterno={recetaArticulo.objetivoResuelto ?? null}
          recetasElaborados={recetasElaborados}
          onPriceConfigSave={onPriceConfigSave}
          allArticulos={allArticulos}
          promoIds={promoIds}
          priceLists={priceLists}
          priceListsByList={priceListsByList}
          precioManualDe={(artId) => getPrecioManualArticulo({ id: artId })}
          onSaved={(savedReceta) => {
            if (savedReceta?.article_id && savedReceta?.costo_total != null) onSaved?.(savedReceta);
          }}
        />
      )}

      {celular ? (() => {
        const agrupId = String(agrupacionSeleccionada?.id || '');
        const itemRows = flatRows.filter((r) => r.kind === 'item');
        const items = itemRows.map((r) => r.art);
        const sc = conRecetaSinCosto(items);
        // Top 20 / Venden poco: el puesto sale de lo FACTURADO en el período; se muestra el puesto y
        // cuánto facturó cada uno, si no el orden no se entiende (Diego 30/11/2026).
        const vistaVentas = esVistaVentas(agrupacionSeleccionada) && !esNuevosGroup(agrupacionSeleccionada);
        const altaDe = new Map(itemRows.map((r) => [String(r.art?.id), r.alta]));
        const puestoDe = new Map(itemRows.map((r) => [String(r.art?.id), r.puesto]));
        const motivoDe = new Map(itemRows.map((r) => [String(r.art?.id), r.motivoRevisar]));
        const modosCel = [{ id: 'costo', label: 'Costo' }, { id: 'precio', label: 'Precio' }, { id: 'unidades', label: 'Unidades' }];
        const filas = items.map((a) => {
          const { costoArticulo, objetivoArticulo, precioParaCosto, costoPct, superaObjetivo } = calcCostoArt(a, agrupId);
          const medio = modoCel === 'precio' ? (precioParaCosto > 0 ? fmtCurrency(precioParaCosto) : '—')
            : modoCel === 'unidades' ? fmt(getVentasQty(a.id) || 0, 0)
              : (costoArticulo > 0 ? fmtCurrency(costoArticulo) : '—');
          return {
            key: String(a.id),
            nombre: vistaVentas && puestoDe.get(String(a.id)) ? `${puestoDe.get(String(a.id))}. ${a.nombre}` : a.nombre,
            // «A revisar»: en vez de lo facturado, por qué está en la lista.
            sub: esARevisarGroup(agrupacionSeleccionada) ? motivoDe.get(String(a.id))
              : esNuevosGroup(agrupacionSeleccionada) ? `Alta ${fechaAlta(altaDe.get(String(a.id)))}${tieneReceta(a) ? '' : ' · sin receta'}`
              : vistaVentas ? `${fmtCurrency(getVentasAmount(a.id) || 0)} facturado` : undefined,
            medio,
            pct: costoPct > 0 ? `${fmt(costoPct, 1)} %` : '—',
            pctSub: staffVeObjetivo && objetivoArticulo > 0 ? `obj ${fmt(objetivoArticulo, 0)} %` : null,
            pctColor: superaObjetivo ? '#d64545' : undefined,
            onClick: () => {
              const esPromo = a.origen === 'promo' || promoIds.has(Number(getId(a))) || promoGroupIds.has(Number(getId(a)));
              setRecetaArticulo({ ...a, objetivoResuelto: getObjetivoArticulo(a, agrupId), esPromo, __tab: 'receta' });
            },
          };
        });
        return (
          <div style={{ height: '100%', overflowY: 'auto' }}>
            <ListaCelular
              arriba={<>{arribaCelular}
                {filtroServicio && <ChipsServicio celular {...filtroServicio} />}
                {!isStaff && avisoSinCosto(sc, true)}
                {vistaVentas && !esARevisarGroup(agrupacionSeleccionada) && <div style={{ fontSize: 12, color: '#5b6577', padding: '0 4px' }}>Ordenados por lo que facturaron en el período: 1 = el que más.</div>}</>}
              modos={modosCel} modo={modoCel} onModo={cambiarModoCel}
              columnas={{ medio: modosCel.find((m) => m.id === modoCel)?.label.toUpperCase(), pct: 'COSTO %' }}
              filas={filas}
              vacio="No hay artículos en esta vista."
            />
          </div>
        );
      })() : (
      <div className="tabla-articulos-container" style={{ height: "100%" }}>
        <div ref={tablaWrapRef} style={{ height: "100%", width: "100%" }}>
          <div ref={tablaHeaderRef} className="table-col-header">
            {filtroServicio?.servicios?.length > 1 && (
              <div style={{ marginBottom: 8 }}><ChipsServicio {...filtroServicio} /></div>
            )}
            {!isStaff && (() => {
              const sc = conRecetaSinCosto(flatRows.filter((r) => r.kind === 'item').map((r) => r.art));
              return sc.sinCosto > 0 ? <div style={{ marginBottom: 8 }}>{avisoSinCosto(sc, false)}</div> : null;
            })()}
            {!isStaff && isTodo && resumenEstableArticulos && resumenEstableArticulos.total > 0 && (
              <Box sx={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                px: 1.75, py: 1, mb: 1, borderRadius: 2,
                bgcolor: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.85rem',
              }}>
                <span>
                  ⚠️ Hay <strong>{resumenEstableArticulos.total}</strong> artículo{resumenEstableArticulos.total === 1 ? '' : 's'} sin agrupación.
                  {resumenEstableArticulos.conDestino > 0 ? ' Su rubro ya pertenece a una, así que se pueden acomodar.' : ''}
                </span>
                {resumenEstableArticulos.conDestino > 0 && (
                  <Button
                    size="small" variant="outlined" color="warning"
                    onClick={moverTodosConDestinoArticulos} disabled={moviendoBulkArticulos}
                    sx={{ whiteSpace: 'nowrap', flex: '0 0 auto' }}
                  >
                    {moviendoBulkArticulos ? 'Moviendo…' : `Mover los ${resumenEstableArticulos.conDestino} que tienen destino`}
                  </Button>
                )}
              </Box>
            )}
            {/* Título de la tarjeta: la agrupación elegida (antes era la primera fila de la tabla) */}
            {(() => {
              const ag = flatRows.find((r) => r.kind === 'agrupacion-header');
              return ag ? renderRow({ row: ag, index: -1, style: {}, enTitulo: true }) : null;
            })()}
            {/* Fila superior de zonas: agrupa las columnas en 3 secciones (spec §2.2) */}
            <div className="table-col-zones" style={{ display: 'grid', gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP, alignItems: 'stretch' }}>
              <div />
              {/* Código + Nombre + Ventas: sin zona (span 3, o 4 con check ya cubierto arriba) */}
              <div style={{ gridColumn: 'span 3' }} />
              {hasBranches && branches.map(b => <div key={`z-${b.id}`} />)}
              {(() => {
                // Mapear las zonas según las columnas visibles y su orden actual
                const zonas = [];
                let i = 0;
                const cols = visibleCols;
                while (i < cols.length) {
                  const col = cols[i];
                  if (col.id === 'costo' || col.id === 'precio' || col.id === 'sinPromo') {
                    // Contar cuántas columnas seguidas pertenecen a "SITUACIÓN ACTUAL"
                    let span = 0;
                    while (i < cols.length && (cols[i].id === 'costo' || cols[i].id === 'precio' || cols[i].id === 'sinPromo')) { span++; i++; }
                    zonas.push(
                      <div key={`z-sit-${i}`} style={{ display: isStaff ? 'none' : undefined, gridColumn: `span ${span}`, textAlign: 'center', fontSize: '0.62rem', fontWeight: 700, letterSpacing: '.04em', color: '#94a3b8', background: 'rgba(148,163,184,0.08)', borderTopLeftRadius: 6, borderTopRightRadius: 6, padding: '3px 0', margin: '0 2px' }}>SITUACIÓN ACTUAL</div>
                    );
                  } else if (col.id === 'rentabilidad') {
                    zonas.push(
                      <div key={`z-rent-${i}`} style={{ gridColumn: 'span 1', textAlign: 'center', fontSize: '0.62rem', fontWeight: 700, letterSpacing: '.04em', color: '#94a3b8', background: 'rgba(148,163,184,0.08)', borderTopLeftRadius: 6, borderTopRightRadius: 6, padding: '3px 0', margin: '0 2px' }}>RENTABILIDAD vs OBJETIVO</div>
                    );
                    i++;
                  } else if (col.id === 'manual') {
                    zonas.push(
                      <div key={`z-aj-${i}`} style={{ gridColumn: 'span 1', textAlign: 'center', fontSize: '0.62rem', fontWeight: 700, letterSpacing: '.04em', color: '#16a34a', background: 'rgba(87,187,127,0.1)', borderTopLeftRadius: 6, borderTopRightRadius: 6, padding: '3px 0', margin: '0 2px' }}>NUEVO PRECIO</div>
                    );
                    i++;
                  } else {
                    // acciones u otra → celda vacía
                    zonas.push(<div key={`z-empty-${i}`} />);
                    i++;
                  }
                }
                return zonas;
              })()}
            </div>
            <div className="table-col-header-inner" data-tour="art-encabezado" style={{ gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP }}>
              <div data-tour="art-marcar" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                {!isStaff && (
                  <input type="checkbox"
                    checked={selectionMode ? isAllSelected : false}
                    onChange={() => {
                      if (!selectionMode) { onToggleMode?.('picking'); return; }
                      if (isAllSelected) currentVisibleArticleIds.forEach(id => selectedIds.has(id) && onToggleSelected?.(id));
                      else onSelectAll?.(currentVisibleArticleIds);
                    }}
                    title={!selectionMode ? "Seleccionar artículos" : isAllSelected ? "Deseleccionar todos" : "Seleccionar todos"}
                    style={{ width: 14, height: 14, cursor: "pointer", accentColor: selectionMode === "link" ? "#7c3aed" : "#0369a1" }}
                  />
                )}
              </div>

              <div onClick={() => toggleSort("codigo")} className="col-sortable">
                Código {sortBy === "codigo" ? (sortDir === "asc" ? "▲" : "▼") : ""}
              </div>
              <div onClick={() => toggleSort("nombre")} className="col-sortable">
                Nombre {sortBy === "nombre" ? (sortDir === "asc" ? "▲" : "▼") : ""}
              </div>
              <div data-tour="art-col-ventas" style={{ display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center' }}>
                <span onClick={() => toggleSort("ventas")} className="col-sortable" style={{ cursor: 'pointer', userSelect: 'none' }}>
                  {etiquetaVentas(ventasVista, unidadesModo)} {ventasLoading ? "…" : ""}
                  {sortBy === "ventas" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span
                    onClick={() => onToggleSoloConVentas?.()}
                    title={soloConVentas ? 'Mostrando solo con ventas — click para ver todos' : 'Filtrar: solo artículos con ventas'}
                    style={{
                      cursor: 'pointer', fontSize: '0.8rem',
                      opacity: soloConVentas ? 1 : 0.35,
                      color: soloConVentas ? 'var(--color-primary)' : 'inherit',
                      lineHeight: 1, userSelect: 'none',
                    }}
                  >
                    👁
                  </span>
                  <UnidadesSelector ventasVista={ventasVista} setVentasVista={setVentasVista}
                    modo={unidadesModo} onModo={onUnidadesModo} isStaff={isStaff} color={HEADER_TEXT} />
                </span>
              </div>

              {hasBranches && branches.map(branch => (
                <div key={branch.id}
                  style={{ fontSize: '0.7rem', fontWeight: 700, textAlign: 'center', color: branch.color || 'var(--color-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderLeft: `2px solid ${branch.color || 'var(--color-primary)'}30`, paddingLeft: 4 }}
                  title={`Ventas ${ventasVista} — ${branch.name}`}>
                  {branch.name} {ventasVista}
                </div>
              ))}

              {visibleCols.map((col, colIdx) => {
                const isDragOver = dragOverColIdx === colIdx && dragColIdx.current !== colIdx;
                const dragIndicatorStyle = {
                  cursor: 'grab',
                  borderLeft: isDragOver ? '3px solid var(--color-primary)' : '3px solid transparent',
                  background: isDragOver ? 'color-mix(in srgb, var(--color-primary) 12%, transparent)' : undefined,
                  transition: 'all 0.1s',
                };

                const dragProps = {
                  draggable: true,
                  onDragStart: (e) => { e.stopPropagation(); handleColDragStart(colIdx); },
                  onDragOver: (e) => { e.preventDefault(); setDragOverColIdx(colIdx); },
                  onDragLeave: () => setDragOverColIdx(null),
                  onDrop: (e) => { e.stopPropagation(); handleColDrop(colIdx); setDragOverColIdx(null); },
                };

                switch (col.id) {
                  case 'precio': return (
                    // Debajo, chico, de qué lista es el precio (como "costo actual |
                    // objetivo" en Costo %). El selector de lista vive en Nuevo
                    // precio (pedido de Diego, 02/11).
                    <div key="precio" data-tour="art-col-precio" {...dragProps} onClick={() => toggleSort('precio')} className="col-sortable" style={{ ...dragIndicatorStyle, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: 'rgba(148,163,184,0.06)' }}>
                      <span>Precio{sortBy === 'precio' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</span>
                      {(preciosSucursal?.etiqueta || currentPriceList?.name) && (
                        <span style={{ fontSize: '0.6rem', fontWeight: 500, color: TABLE_MUTED, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {preciosSucursal?.etiqueta ? preciosSucursal.etiqueta : `lista: ${currentPriceList.name}`}
                        </span>
                      )}
                    </div>
                  );
                  case 'costo': return <div key="costo" data-tour="art-col-costo" {...dragProps} onClick={() => toggleSort('costo')} className="col-sortable" style={{ ...dragIndicatorStyle, justifyContent: 'center', background: 'rgba(148,163,184,0.06)' }}>Costo{sortBy === 'costo' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</div>;
                  case 'sinPromo': return <div key="sinPromo" style={{ textAlign: 'center', fontWeight: 700 }}>$ Sin Promo</div>;
                  case 'rentabilidad': return (
                    <div key="rentabilidad" data-tour="art-col-rentabilidad" {...dragProps} onClick={() => toggleSort('costoPct')} className="col-sortable"
                      style={{ ...dragIndicatorStyle, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: 'rgba(148,163,184,0.06)' }}>
                      {/* Referencias de colores de las filas: tooltip sobre el título
                          (antes era un ⓘ suelto en la barra). */}
                      <Tooltip arrow placement="top" title={
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 2 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(245,158,11,0.18)', border: '1px solid rgba(245,158,11,0.5)' }} />
                            Fila ámbar: costo poco confiable
                          </span>
                          {staffVeObjetivo && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)' }} />
                            Fila roja: excedido sobre el objetivo
                          </span>
                          )}
                        </span>
                      }>
                        <span style={{ cursor: 'help' }}>Costo %{sortBy === 'costoPct' ? (sortDir === 'asc' ? '▲' : '▼') : ''}</span>
                      </Tooltip>
                      {staffVeObjetivo && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.6rem', fontWeight: 500, color: TABLE_MUTED }}>
                        <span style={{ width: 14, height: 4, borderRadius: 2, background: '#57BB7F', display: 'inline-block' }} />
                        costo actual
                        <span style={{ width: 2, height: 10, background: '#4A555F', display: 'inline-block', margin: '0 1px' }} />
                        objetivo
                      </span>
                      )}
                    </div>
                  );
                  case 'manual': {
                    const headerLabel = !isPriceListFavorite && currentPriceList?.name
                      ? currentPriceList.name
                      : 'Nuevo precio';
                    const headerColor = !isPriceListFavorite ? currentListColor : undefined;
                    // El título de la columna es el selector de lista (antes estaba
                    // en Precio); arriba la franja dice NUEVO PRECIO.
                    return (
                      <div key="manual" data-tour="art-col-manual" {...dragProps} onClick={() => toggleSort('manual')} className="col-sortable"
                        style={{ ...dragIndicatorStyle, justifyContent: 'center', textAlign: 'center', color: headerColor, fontWeight: !isPriceListFavorite ? 700 : undefined, background: 'rgba(87,187,127,0.07)' }}>
                        {precioHeaderExtra ? (
                          <span draggable={false} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                            {React.isValidElement(precioHeaderExtra) ? React.cloneElement(precioHeaderExtra, { enTitulo: true }) : precioHeaderExtra}
                          </span>
                        ) : headerLabel}
                        {sortBy === 'manual' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                      </div>
                    );
                  }
                  case 'ultimaModificacion': return (
                    <div key="ultimaModificacion" style={{ justifyContent: 'flex-start' }}>Últ. modificación</div>
                  );
                  case 'acciones': return (
                    <div key="acciones" style={{ textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                      {/* En Sin Agrupación ese espacio lo usan los botones de
                          "Mover a…" — el panel de columnas no se usa ahí. */}
                      {!isStaff && !isTodo && (
                        <IconButton
                          size="small"
                          onClick={() => setColDlgOpen(true)}
                          data-tour="art-columnas"
                          title="Configurar columnas"
                          sx={{ p: 0.25, opacity: 0.55, '&:hover': { opacity: 1 } }}
                        >
                          <TuneIcon sx={{ fontSize: 20, color: 'black' }} />
                        </IconButton>
                      )}
                    </div>
                  );
                  default: return null;
                }
              })}
            </div>
          </div>

          {flatRows.length === 0 ? (
            <p style={{ marginTop: "2rem", fontSize: "1.2rem", color: "#777", padding: "0 8px" }}>No hay artículos.</p>
          ) : (
            <div style={{ position: 'relative' }}>
              {/* Banda sticky del rubro/subrubro actual (spec §9.1) — se pega bajo el header de columnas */}
              {seccionSticky?.headerRow && (
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2,
                  display: 'grid', gridTemplateColumns: gridTemplate, columnGap: GRID_COL_GAP, alignItems: 'center',
                  height: 42, pointerEvents: 'none',
                  background: '#eef1f5',
                  borderBottom: '1px solid #d5dbe3',
                  boxShadow: 'inset 3px 0 0 #94a3b8, 0 2px 4px rgba(0,0,0,0.06)',
                }}>
                  <div style={{
                    gridColumn: '1 / 4', paddingLeft: 12,
                    fontSize: '0.82rem', fontWeight: 600, color: '#334155',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {(() => {
                      const hr = seccionSticky.headerRow;
                      if (hr.agrupLabel) return hr.agrupLabel;
                      const cat = hr.categoria || '';
                      const sr = hr.subrubro || '';
                      return isRubroView ? `${sr} - ${cat}` : `${cat} - ${sr}`;
                    })()}
                  </div>
                </div>
              )}
              <div onScroll={handleScroll}>
                <VirtualList
                  ref={listRef} rows={flatRows} rowHeight={rowH}
                  onScrollTop={handleScrollTop}
                  height={listHeight}
                  overscan={8} onVisibleItemsIds={handleVisibleIds}
                  getRowId={(r) => (r?.kind === "item" ? Number(r?.art?.id) : null)}
                  renderRow={renderRow} extraData={(ventasPorArticulo?.size || 0) + selectedIds.size + (selectionMode ? 1 : 0)}
                />
              </div>
            </div>
          )}
        </div>

        <Snackbar open={snack.open} autoHideDuration={2600} onClose={() => setSnack((s) => ({ ...s, open: false }))} anchorOrigin={{ vertical: "top", horizontal: "center" }}>
          <Alert onClose={() => setSnack((s) => ({ ...s, open: false }))} severity={snack.type} sx={{ width: "100%" }}>{snack.msg}</Alert>
        </Snackbar>
      </div>
      )}

      {bulkPctDlg && (
        <Dialog open onClose={() => setBulkPctDlg(null)} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>
            Aplicar aumento de precio
          </DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Se aplicará un aumento de <strong>{bulkPctDlg.pct}%</strong> a <strong>{bulkPctDlg.idsAll.length}</strong> artículo{bulkPctDlg.idsAll.length !== 1 ? 's' : ''}.
              {redondeoConfig?.valor
                ? ` Los precios se redondearán al múltiplo de $${redondeoConfig.valor} más cercano.`
                : ''}
            </Typography>

            {bulkPctDlg.idsConNuevoPrecio.length > 0 && (
              <Alert severity="warning" sx={{ mb: 2, fontSize: '0.82rem' }}>
                {bulkPctDlg.idsConNuevoPrecio.length} artículo{bulkPctDlg.idsConNuevoPrecio.length !== 1 ? 's tienen' : ' tiene'} un nuevo precio cargado manualmente que será reemplazado.
              </Alert>
            )}

            {/* Redondeo: siempre visible acá, haya o no un valor ya configurado — antes
                esta sección (chips para elegir/cambiar el redondeo + "no volver a
                mostrar") solo aparecía la primera vez (sin configurar); si ya había un
                valor, no había forma de cambiarlo ni de tocar el aviso sin salir a
                Configuración > Artículos. */}
            <Box sx={{ p: 1.5, bgcolor: '#f8fafc', borderRadius: 1.5, border: '1px solid #e2e8f0' }}>
                <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {redondeoConfig?.valor ? 'Redondeo de precios' : 'Redondeo de precios (sin configurar)'}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1.5 }}>
                  {[2, 5, 10, 20, 50, 100, 500, 1000].map(op => (
                    <Chip
                      key={op}
                      label={`$${op}`}
                      size="small"
                      variant={redondeoConfig?.valor === op ? 'filled' : 'outlined'}
                      onClick={() => {
                        saveRedondeoConfig(activeBizId, op, redondeoConfig?.mostrarModal ?? true);
                        setRedondeoConfig(prev => ({ ...prev, valor: op }));
                        onRedondeoChange?.(op);
                        BusinessesAPI.update(Number(activeBizId), { props: { redondeo_precios: op } }).catch(() => { });
                        window.dispatchEvent(new CustomEvent('config:updated', {
                          detail: { key: 'redondeo_precios', value: op }
                        }));
                      }}
                      sx={{
                        cursor: 'pointer',
                        fontWeight: redondeoConfig?.valor === op ? 700 : 400,
                        ...(redondeoConfig?.valor === op && {
                          bgcolor: 'var(--color-primary)', color: '#fff', borderColor: 'var(--color-primary)',
                        }),
                      }}
                    />
                  ))}
                  {/* Atajo "aplicar ya, sin redondear" — solo tiene sentido cuando el
                      redondeo todavía no está configurado (si ya hay un valor elegido,
                      este botón no lo desactiva, solo aplicaría con el valor que ya
                      estaba puesto, y el label "Sin redondeo" mentiría). */}
                  {!redondeoConfig?.valor && (
                    <Chip
                      key="none"
                      label="Sin redondeo"
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        // Dejar explícito que no quiere redondeo → cerrar y aplicar
                        executeBulkPct(bulkPctDlg.pct, bulkPctDlg.idsAll, 'todos');
                        if (bulkPctDlg.blockKey) {
                          setBlockManuales(prev => { const n = { ...prev }; delete n[bulkPctDlg.blockKey]; return n; });
                          setLastAppliedPct(prev => ({ ...prev, [bulkPctDlg.blockKey]: bulkPctDlg.pct }));
                        }
                        if (bulkPctDlg.inputRef?.current) bulkPctDlg.inputRef.current.value = '';
                        setBulkPctDlg(null);
                      }}
                      sx={{ cursor: 'pointer' }}
                    />
                  )}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <input
                    type="checkbox"
                    id="bulk-redondeo-no-mostrar"
                    checked={!(redondeoConfig?.mostrarModal ?? true)}
                    onChange={(e) => {
                      const noMostrar = e.target.checked;
                      saveRedondeoConfig(activeBizId, redondeoConfig?.valor ?? null, !noMostrar);
                      setRedondeoConfig(prev => ({ ...prev, mostrarModal: !noMostrar }));
                      try {
                        BusinessesAPI.update(Number(activeBizId), {
                          props: { redondeo_mostrar_modal: !noMostrar }
                        });
                      } catch { }
                      window.dispatchEvent(new CustomEvent('config:updated', {
                        detail: { key: 'redondeo_mostrar_modal', value: !noMostrar }
                      }));
                    }}
                    style={{ width: 14, height: 14, cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                  />
                  <label htmlFor="bulk-redondeo-no-mostrar" style={{ fontSize: '0.78rem', cursor: 'pointer', color: '#555' }}>
                    No volver a mostrar este aviso
                  </label>
                </Box>
              </Box>
          </DialogContent>
          <DialogActions sx={{ px: 2, pb: 2, gap: 1 }}>
            <Button size="small" variant="text" color="inherit" onClick={() => setBulkPctDlg(null)}>
              Cancelar
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                executeBulkPct(bulkPctDlg.pct, bulkPctDlg.idsAll, 'todos');
                if (bulkPctDlg.blockKey) {
                  setBlockManuales(prev => { const n = { ...prev }; delete n[bulkPctDlg.blockKey]; return n; });
                  setLastAppliedPct(prev => ({ ...prev, [bulkPctDlg.blockKey]: bulkPctDlg.pct }));
                }
                if (bulkPctDlg.inputRef?.current) bulkPctDlg.inputRef.current.value = '';
                setBulkPctDlg(null);
              }}
              sx={{ bgcolor: 'var(--color-primary)', '&:hover': { filter: 'brightness(0.9)', bgcolor: 'var(--color-primary)' } }}>
              Aplicar a todos
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {recArt.visible && pasoArt && (
        <SpotlightTour key={pasoArt.k} targetRef={pasoArt.ref} pose={recArt.paso === 1 ? 'presenta' : 'senala'} placement="bottom"
          {...recArt.props(recArt.paso)} text={pasoArt.t} />
      )}
      <ColOrderModal open={colDlgOpen} cols={colConfig} onSave={saveColConfig} onClose={() => setColDlgOpen(false)} />

      {rubroEditModal && (
        <RubroEditModal
          open={!!rubroEditModal}
          onClose={() => setRubroEditModal(null)}
          scope={rubroEditModal.scope || 'rubro'}
          rubroKey={rubroEditModal.rubroKey}
          rubroDisplay={rubroEditModal.rubroDisplay}
          articleIds={rubroEditModal.articleIds}
          initialObjetivo={rubroEditModal.initialObjetivo}
          esRubro={rubroEditModal.esRubro ?? null}
          rubroNombreActual={rubroEditModal.rubroNombreActual ?? ''}
          globalCostoIdeal={globalCostoIdeal}
          orgId={organization?.id}
          businessId={activeBizId}
          onSave={({ objetivo, articleIds }) => {
            if (!onPriceConfigSave) return;
            const scope = rubroEditModal.scope || 'rubro';
            const scopeKey = rubroEditModal.rubroKey;
            const scopeLabel = rubroEditModal.rubroDisplay || (scope === 'agrupacion' ? 'esta agrupación' : 'este rubro');
            const valAnterior = rubroEditModal.initialObjetivo != null
              ? Number(rubroEditModal.initialObjetivo)
              : null;

            setObjetivos(prev => {
              const next = { ...prev };
              articleIds.forEach(artId => { delete next[String(artId)]; });
              return next;
            });

            onPriceConfigSave({
              scope,
              scopeId: scopeKey,
              objetivo,
              articleIds,
            });

            try {
              window.dispatchEvent(new CustomEvent('ui:action', {
                detail: {
                  kind: 'objetivo_change',
                  title: objetivo != null
                    ? `🎯 Objetivo ${objetivo}% en ${scopeLabel}`
                    : `🗑 Objetivo borrado en ${scopeLabel}`,
                  message: `${articleIds.length} artículo(s) afectado(s).`,
                  createdAt: new Date().toISOString(),
                  scope: 'articulo',
                  payload: { scope, scopeId: scopeKey, val: objetivo, valAnterior, articleIds },
                },
              }));
            } catch (e) {
              console.error('[RubroModal onSave] error en dispatch:', e);
            }
          }}
        />
      )}
    </>
  );
}