/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useMemo, useCallback, useState } from 'react';
import { nombreAgrupacionVisible, estiloAgrupacion } from '@/utils/agrupacionNombre';
import { grupoVendenPoco, esVendenPocoGroup, VENDEN_POCO_ID, grupoARevisar, esARevisarGroup, A_REVISAR_ID, grupoNuevos, esNuevosGroup, NUEVOS_ID, MOTIVOS_A_REVISAR } from '@/utils/articuloGruposEspeciales';
import Top20Panel from './Top20Panel';
import VendenPocoPanel from './VendenPocoPanel';
import ARevisarPanel from './ARevisarPanel';
import NuevosPanel from './NuevosPanel';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  ToggleButtonGroup,
  ToggleButton,
  IconButton,
  Tooltip,
} from '@mui/material';

import SubrubroAccionesMenu from './SubrubroAccionesMenu';
import PendientesPanel from './PendientesPanel';
import { usePendientesCount, marcarPendientesVistos } from '@/hooks/usePendientesCount';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import AddBusinessIcon from '@mui/icons-material/AddBusiness';
import ListAltIcon from '@mui/icons-material/ListAlt';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import '../css/SidebarCategorias.css';
import { Button } from '@mui/material';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import { assignAgrupacionToDivision as assignAgrupacionToDivisionAPI } from '@/servicios/apiDivisions';
import { BusinessesAPI } from '@/servicios/apiBusinesses';
import { downwardMenuProps } from '@/utils/menuProps';

const norm = (s) => String(s || '').trim().toLowerCase();
const groupLabel = (g) => String(g?.name ?? g?.nombre ?? '').trim();

const esTodoGroup = (g) => {
  const n = norm(groupLabel(g));
  return (
    n === 'todo' ||
    n === 'sin agrupacion' ||
    n === 'sin agrupación' ||
    n === 'sin agrupar' ||
    n === 'sin grupo'
  );
};

const esDiscontinuadosGroup = (g) => {
  const n = norm(groupLabel(g));
  return n === 'discontinuados' || n === 'descontinuados';
};

const esPromoGroup = (g) => {
  const n = norm(groupLabel(g));
  return n === 'promociones';
};

const esTop20Group = (g) => {
  const n = norm(groupLabel(g));
  return n === 'top 20';
};
// Top 20 y «Venden poco»: vistas automáticas por ventas, sin gestión manual.
const esVistaVentas = (g) => esTop20Group(g) || esVendenPocoGroup(g) || esARevisarGroup(g) || esNuevosGroup(g);

const labelAgrup = (g) => groupLabel(g);
// Lo que se ve en la lista (no el nombre guardado): ver utils/agrupacionNombre.js
const labelVisible = (g) => nombreAgrupacionVisible(g);

const safeId = (a) => {
  const raw =
    a?.article_id ?? a?.articulo_id ?? a?.articuloId ??
    a?.idArticulo ?? a?.id ?? a?.codigo ?? a?.code;
  const id = Number(raw);
  // id !== 0 — acepta negativos (artículos manuales)
  return Number.isFinite(id) && id !== 0 ? id : null;
};

const fmtCurrency = (v) => {
  try {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) return '';
    return new Intl.NumberFormat('es-AR', {
      style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
    }).format(n);
  } catch { return String(v || ''); }
};

const fmt = (v, decimals = 1) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n === 0) return '';
  return n.toFixed(decimals).replace('.', ',');
};

const resolveArticuloMonto = (art, getAmountForId, metaById) => {
  const id = safeId(art);
  if (Number.isFinite(Number(id)) && getAmountForId) {
    const m = Number(getAmountForId(Number(id)) || 0);
    if (Number.isFinite(m)) return m;
  }
  const v = art?.ventas_monto ?? art?.ventasMonto ?? art?.ventas_total ??
    art?.ventasTotal ?? art?.monto ?? art?.amount ?? 0;
  const n = Number(v);
  if (Number.isFinite(n)) return n;
  const qty = Number(art?.qty ?? art?.cantidad ?? art?.ventas_u ?? 0);
  const precio = Number(metaById?.get?.(id)?.precio ?? art?.precio ?? 0);
  if (Number.isFinite(qty) && Number.isFinite(precio)) return qty * precio;
  return 0;
};

// ── Modo sidebar: 'agrupaciones' | 'listas'
const SIDEBAR_MODE_KEY = 'lazarillo:sidebarMode';

function SidebarCategorias({
  // Celular (Diego 20/11/2026): solo dos desplegables — Agrupación y Rubro — arriba de la lista.
  compacto = false,
  resumenTop20 = null,
  resumenVendenPoco = null,
  resumenARevisar = null,
  // Celular, «A revisar» (Diego 15/12/2026): qué motivo se ve (null = todos).
  motivoRevisar = null,
  onMotivoRevisar = null,
  resumenNuevos = null,
  categorias = [],
  setCategoriaSeleccionada,
  agrupaciones = [],
  agrupacionSeleccionada,
  setAgrupacionSeleccionada,
  setFiltroBusqueda,
  setBusqueda,
  categoriaSeleccionada,
  todoGroupId,
  todoIds,
  todoCountOverride = {},
  visibleIds,
  onManualPick,
  listMode = 'by-subrubro',
  staff = false,
  onChangeListMode,
  priceConfig = { byAgrupacion: {} },
  globalCostoIdeal = 30,
  onPriceConfigSave,
  agrupacionArticuloIds = [],
  favoriteGroupId,
  onSetFavorite,
  onEditGroup,
  onDeleteGroup,
  onRenameGroup,
  metaById,
  getAmountForId,
  soloConVentas = false,
  onMutateGroups,
  onRefetch,
  notify,
  onCreateSubBusiness,
  businessId,
  activeDivisionId,
  activeDivisionAgrupacionIds = [],
  assignedAgrupacionIds = [],
  refetchAssignedAgrupaciones,
  // ── NUEVO: listas ──
  lists = [],
  activeListId = null,
  onSelectList,        // (listId) => void
  onDeleteList,        // (listId) => void
  onDownloadList,      // (listId, listName) => void
  totalBizAmount = 0,
  visibleSubrubro = null,
}) {
  const categoriasSafe = Array.isArray(categorias) ? categorias : [];
  const loading = categoriasSafe.length === 0;

  const [divisionModalOpen, setDivisionModalOpen] = useState(false);
  const [groupToMove, setGroupToMove] = useState(null);
  const [selectOpen, setSelectOpen] = useState(false);
  const pendientesN = usePendientesCount(businessId);
  const [localListMode, setLocalListMode] = useState(staff ? 'by-subrubro' : listMode);
  const [loadingPrefs, setLoadingPrefs] = useState(false);

  // ── NUEVO: modo sidebar (agrupaciones / listas)
  const [sidebarMode, setSidebarMode] = useState(() => {
    if (staff) return 'agrupaciones';
    try { return localStorage.getItem(SIDEBAR_MODE_KEY) || 'agrupaciones'; } catch { return 'agrupaciones'; }
  });

  useEffect(() => { if (sidebarMode === 'pendientes' && businessId) marcarPendientesVistos(businessId); }, [sidebarMode, businessId]);

  const handleSidebarMode = useCallback((mode) => {
    if (!mode) return;
    setSidebarMode(mode);
    try { localStorage.setItem(SIDEBAR_MODE_KEY, mode); } catch { }
    // Al cambiar a agrupaciones, deseleccionar lista activa
    if (mode === 'agrupaciones') onSelectList?.(null);
  }, [onSelectList]);

  const divisionNum =
    activeDivisionId === null || activeDivisionId === undefined || activeDivisionId === ''
      ? null : Number(activeDivisionId);
  const isMainDivision =
    divisionNum === null || !Number.isFinite(divisionNum) || divisionNum <= 0;

  /* ===================== Opciones select agrupaciones ===================== */
  const opcionesSelect = useMemo(() => {
    const arr = (Array.isArray(agrupaciones) ? agrupaciones : []).filter(Boolean);
    if (!arr.length) return [];
    const todoIdNum = Number(todoGroupId);
    const todo = Number.isFinite(todoIdNum) ? arr.find((g) => Number(g.id) === todoIdNum) : null;
    const discontinuados = arr.filter(esDiscontinuadosGroup);
    const discIds = new Set(discontinuados.map((g) => Number(g.id)));
    const promo = arr.find(esPromoGroup) || null;
    const promoId = promo ? Number(promo.id) : null;
    const top20 = arr.find(esTop20Group) || null;
    const top20Id = top20 ? Number(top20.id) : null;
    const assignedSet = new Set((assignedAgrupacionIds || []).map(Number));
    const activeSet = new Set((activeDivisionAgrupacionIds || []).map(Number));
    const middle = arr.filter((g) => {
      const idNum = Number(g?.id);
      if (!Number.isFinite(idNum) || idNum <= 0) return false;
      if (todo && idNum === Number(todo.id)) return false;
      if (discIds.has(idNum)) return false;
      if (promoId != null && idNum === promoId) return false;
      if (top20Id != null && idNum === top20Id) return false;
      if (isMainDivision) return !assignedSet.has(idNum);
      return activeSet.has(idNum);
    });
    // Ordenar por monto de ventas descendente (mayor monto primero)
    if (getAmountForId) {
      const montoDeAgrup = (g) => {
        let m = 0;
        for (const a of (g.articulos || [])) {
          const id = Number(a?.id ?? a?.articulo_id);
          if (Number.isFinite(id)) m += getAmountForId(id) || 0;
        }
        return m;
      };
      middle.sort((a, b) => montoDeAgrup(b) - montoDeAgrup(a));
    }
    // Staff (usuaria 27/11/2026: «el desplegable de agrupaciones sí debe verlo, así tenga solo 1»):
    // «Todos» (todo lo que puede ver) + las agrupaciones con artículos suyos. El servidor ya le manda solo
    // esas (o todas, si es jefe de cocina); sin Top 20, promociones ni discontinuados.
    if (staff) {
      const conArts = middle.filter((g) => (g.articulos?.length || 0) > 0 || (g.app_articles_ids?.length || 0) > 0);
      const todosOpt = todo || (Number.isFinite(todoIdNum) ? { id: todoIdNum, nombre: 'TODO', articulos: [] } : null);
      return todosOpt ? [todosOpt, ...conArts] : conArts;
    }
    const todoCount = todo ? (todoCountOverride[todo.id] ?? todo.articulos?.length ?? 0) : 0;
    // Mismo orden que Insumos: Top 20 → Sin agrupación → Promociones → las del
    // negocio (por monto) → Discontinuados, al final de todo.
    const ordered = [];
    if (top20) ordered.push(top20);
    // «Venden poco» va justo debajo del Top 20 (vista virtual, Diego 11/11).
    if (top20) ordered.push(grupoVendenPoco);
    // «A revisar» (Diego 30/11, #167): recetas/costos sospechosos, también virtual.
    ordered.push(grupoARevisar);
    // «Nuevos» (Diego 07/12/2026): los últimos 10 dados de alta, también virtual.
    ordered.push(grupoNuevos);
    if (isMainDivision && todo) ordered.push(todo);
    if (isMainDivision && promo) ordered.push(promo);
    ordered.push(...middle);
    if (isMainDivision) ordered.push(...discontinuados);
    return ordered;
  }, [agrupaciones, todoGroupId, todoCountOverride, assignedAgrupacionIds, activeDivisionAgrupacionIds, isMainDivision, getAmountForId, staff]);
  // Para el staff, «Todo» se llama «Todos»: son todos los artículos que puede ver, no «sin agrupación».
  const labelVis = (g) => (staff && esTodoGroup(g) ? 'Todos' : labelVisible(g));
  const selectedAgrupValue = useMemo(() => {
    const idsOpciones = opcionesSelect.map((g) => Number(g.id));
    const actualId = agrupacionSeleccionada ? Number(agrupacionSeleccionada.id) : null;
    if (actualId != null && idsOpciones.includes(actualId)) return actualId;
    const todoIdNum = Number(todoGroupId);
    if (Number.isFinite(todoIdNum) && idsOpciones.includes(todoIdNum)) return todoIdNum;
    return '';
  }, [opcionesSelect, agrupacionSeleccionada, todoGroupId]);

  useEffect(() => {
    // Con una lista activa (pestaña Listas), agrupacionSeleccionada=null es
    // intencional (lo pone onSelectList al elegir la lista) — sin este guard,
    // este efecto lo pisaba enseguida con una agrupación "por defecto" (TODO /
    // favorita / la primera), igual que los otros dos efectos de autoselección
    // que ya tienen este mismo guard en ArticulosMain.jsx.
    if (activeListId) return;
    if (staff) {
      // Sin selector para elegir otra cosa (está oculto para Staff) — la
      // autoselección va siempre a "Todo" (todos los rubros permitidos de su
      // sector, directo), nunca se queda pegada en una agrupación puntual vieja
      // ni en la favorita del owner.
      if (agrupacionSeleccionada && esTodoGroup(agrupacionSeleccionada)) return;
      // Ahora el staff elige agrupación (27/11/2026): si la elegida está en su lista, se respeta.
      if (agrupacionSeleccionada && (opcionesSelect || []).some((o) => Number(o.id) === Number(agrupacionSeleccionada.id))) return;
      const todoIdNum = Number(todoGroupId);
      const todoOpt = (opcionesSelect || []).find((g) => esTodoGroup(g)) || (Number.isFinite(todoIdNum)
        ? (agrupaciones || []).find((g) => Number(g?.id) === todoIdNum)
        : null);
      const fallback = todoOpt || (Array.isArray(opcionesSelect) ? opcionesSelect[0] : null) || null;
      if (fallback) {
        setAgrupacionSeleccionada?.(fallback);
        setCategoriaSeleccionada?.(null);
        setFiltroBusqueda?.('');
        setBusqueda?.('');
        onManualPick?.();
      }
      return;
    }
    const opts = Array.isArray(opcionesSelect) ? opcionesSelect : [];
    const currentId = agrupacionSeleccionada ? Number(agrupacionSeleccionada.id) : null;
    const existsInRaw = currentId != null &&
      (agrupaciones || []).some(g => Number(g.id) === currentId);
    if (existsInRaw) return;
    if (!opts.length) {
      if (agrupacionSeleccionada) {
        setAgrupacionSeleccionada?.(null);
        setCategoriaSeleccionada?.(null);
        setFiltroBusqueda?.('');
        setBusqueda?.('');
        onManualPick?.();
      }
      return;
    }
    const exists = currentId != null && opts.some(o => Number(o.id) === currentId);
    if (exists) return;
    const todoIdNum = Number(todoGroupId);
    const todoOpt = Number.isFinite(todoIdNum) ? opts.find(o => Number(o.id) === todoIdNum) : null;
    const favOpt = favoriteGroupId
      ? opts.find(o => Number(o.id) === Number(favoriteGroupId)) : null;
    const todoCount = todoOpt
      ? (todoCountOverride?.[todoOpt.id] ?? todoOpt.articulos?.length ?? 0) : 0;
    const next = (isMainDivision && todoOpt && todoCount > 0)
      ? todoOpt : (favOpt || opts[0] || null);
    setAgrupacionSeleccionada?.(next);
    setCategoriaSeleccionada?.(null);
    setFiltroBusqueda?.('');
    setBusqueda?.('');
    onManualPick?.();
  }, [opcionesSelect, agrupaciones, agrupacionSeleccionada, setAgrupacionSeleccionada,
    isMainDivision, todoGroupId, favoriteGroupId, setCategoriaSeleccionada,
    setFiltroBusqueda, setBusqueda, onManualPick, activeListId, staff]);

  useEffect(() => { setCategoriaSeleccionada?.(null); }, [divisionNum]);

  const activeIds = useMemo(() => {
    const g = agrupacionSeleccionada;
    // Staff: «Todo» = todo lo que puede ver (ya filtrado por sus áreas en el servidor), no «sin agrupación».
    if (staff && g && esTodoGroup(g)) return null;
    if (g && (esTodoGroup(g) || esVistaVentas(g))) {
      // Igual que "Sin agrupación": membresía calculada, no viene de
      // `g.articulos` (que para estas agrupaciones fijas siempre está vacío)
      // sino de `visibleIds` — sin esto, el árbol de rubros/subrubros del
      // costado quedaba vacío al elegir "Top 20".
      return visibleIds instanceof Set ? visibleIds : new Set();
    }
    if (!g) return null;
    const gActual = (agrupaciones || []).find((x) => Number(x?.id) === Number(g?.id));
    const arr = Array.isArray(gActual?.articulos) ? gActual.articulos : [];
    const appIds = Array.isArray(gActual?.app_articles_ids) ? gActual.app_articles_ids : [];
    const s = new Set();
    arr.forEach((a) => { const id = safeId(a); if (id != null) s.add(id); });
    appIds.forEach(id => { const n = Number(id); if (n > 0) s.add(n); });
    return s;
  }, [agrupaciones, agrupacionSeleccionada, visibleIds, staff]);

  useEffect(() => {
    if (!agrupacionSeleccionada) return;
    const g = (agrupaciones || []).find((x) => Number(x?.id) === Number(agrupacionSeleccionada.id));
    if (!g) return;
    const changed =
      groupLabel(g) !== groupLabel(agrupacionSeleccionada) ||
      (Array.isArray(g.articulos) ? g.articulos.length : 0) !==
      (Array.isArray(agrupacionSeleccionada.articulos) ? agrupacionSeleccionada.articulos.length : 0);
    if (changed) setAgrupacionSeleccionada?.(g);
  }, [agrupaciones, agrupacionSeleccionada, setAgrupacionSeleccionada]);

  useEffect(() => { setLocalListMode(listMode); }, [listMode]);

  const handleListModeChange = useCallback((newMode) => {
    if (!newMode) return;
    setLocalListMode(newMode);
    onChangeListMode?.(newMode);
  }, [onChangeListMode]);

  /* ========================== Árbol según modo ========================== */
  // Si activeIds no intersecta con el árbol (árbol aún cargando), no filtrar
  const activeIdsIntersectsTree = useMemo(() => {
    if (!activeIds || activeIds.size === 0) return false;
    for (const sub of categoriasSafe) {
      for (const c of (sub.categorias || [])) {
        for (const a of (c.articulos || [])) {
          if (activeIds.has(safeId(a))) return true;
        }
      }
    }
    return false;
  }, [activeIds, categoriasSafe]);

  // El "ojito" (soloConVentas, en TablaArticulos) filtra filas de la tabla —
  // sin esto, un subrubro que se quedaba sin ningún artículo con ventas seguía
  // apareciendo entero acá (el sidebar no se enteraba del filtro).
  const pasaFiltroArticulo = useCallback((a) => {
    const id = safeId(a);
    if (activeIds && (id == null || !activeIds.has(id))) return false;
    if (soloConVentas && resolveArticuloMonto(a, getAmountForId, metaById) <= 0) return false;
    return true;
  }, [activeIds, soloConVentas, getAmountForId, metaById]);

  const treeBySubrubro = useMemo(() => {
    if (!activeIds && !soloConVentas) return categoriasSafe;
    if (activeIds && !activeIdsIntersectsTree) return [];
    const pruned = categoriasSafe
      .map((sub) => {
        const cats = Array.isArray(sub?.categorias) ? sub.categorias : [];
        const keepCategorias = cats
          .map((c) => {
            const arts = (Array.isArray(c?.articulos) ? c.articulos : []).filter(pasaFiltroArticulo);
            return { ...c, articulos: arts };
          })
          .filter((c) => (Array.isArray(c.articulos) ? c.articulos.length : 0) > 0);
        return { ...sub, categorias: keepCategorias };
      })
      .filter((sub) => {
        let total = 0;
        for (const c of sub?.categorias || []) total += c?.articulos?.length || 0;
        return total > 0;
      });
    const withVentas = pruned.map((sub) => {
      let ventasMonto = 0;
      for (const c of sub?.categorias || [])
        for (const art of c?.articulos || [])
          ventasMonto += resolveArticuloMonto(art, getAmountForId, metaById);
      return { ...sub, __ventasMonto: ventasMonto };
    });
    withVentas.sort((a, b) => {
      if (b.__ventasMonto !== a.__ventasMonto) return b.__ventasMonto - a.__ventasMonto;
      return String(a.subrubro).localeCompare(String(b.subrubro), 'es', { sensitivity: 'base', numeric: true });
    });
    return withVentas;
  }, [categoriasSafe, activeIds, activeIdsIntersectsTree, soloConVentas, pasaFiltroArticulo, getAmountForId, metaById]);

  const treeByCategoria = useMemo(() => {
    const catMap = new Map();
    for (const sub of categoriasSafe) {
      for (const c of sub?.categorias || []) {
        const catName = String(c?.categoria || 'Sin categoría');
        const arts = Array.isArray(c?.articulos) ? c.articulos : [];
        if (!catMap.has(catName)) catMap.set(catName, []);
        catMap.get(catName).push(...arts);
      }
    }
    const out = [];
    for (const [catName, arts] of catMap.entries()) {
      let filtered = (activeIds && !activeIdsIntersectsTree) ? [] : arts.filter(pasaFiltroArticulo);
      if (filtered.length > 0) {
        let ventasMonto = 0;
        for (const art of filtered) ventasMonto += resolveArticuloMonto(art, getAmountForId, metaById);
        out.push({ subrubro: catName, categorias: [{ categoria: catName, articulos: filtered }], __ventasMonto: ventasMonto });
      }
    }
    out.sort((a, b) => {
      if (b.__ventasMonto !== a.__ventasMonto) return b.__ventasMonto - a.__ventasMonto;
      return String(a.subrubro).localeCompare(String(b.subrubro), 'es', { sensitivity: 'base', numeric: true });
    });
    return out;
  }, [categoriasSafe, activeIds, activeIdsIntersectsTree, pasaFiltroArticulo, getAmountForId, metaById]);

  const todoVacio = !staff && agrupacionSeleccionada && esTodoGroup(agrupacionSeleccionada) &&
    !(activeIds instanceof Set && activeIds.size > 0);
  const listaParaMostrar = todoVacio ? [] :
    (localListMode === 'by-categoria' ? treeByCategoria : treeBySubrubro);

  const agrupMonto = useMemo(
    () => (listaParaMostrar || []).reduce((acc, sub) => acc + (sub.__ventasMonto || 0), 0),
    [listaParaMostrar]
  );

  // Total de ventas solo de agrupaciones reales (excluye Sin Agrupación y Discontinuados)
  // Es el denominador correcto para que cada agrupación muestre su % dentro del negocio activo
  const totalAgrupacionesAmount = useMemo(() => {
    if (!getAmountForId) return totalBizAmount;
    let total = 0;
    for (const g of opcionesSelect || []) {
      // Sin Agrupación SÍ cuenta como agrupación. Solo excluimos Discontinuados.
      if (esDiscontinuadosGroup(g)) continue;
      if (esTodoGroup(g) && todoIds instanceof Set) {
        for (const id of todoIds) total += getAmountForId(Number(id)) || 0;
      } else {
        for (const a of (g.articulos || [])) {
          const id = Number(a?.id ?? a?.articulo_id);
          if (Number.isFinite(id)) total += getAmountForId(id) || 0;
        }
      }
    }
    return total > 0 ? total : totalBizAmount;
  }, [opcionesSelect, getAmountForId, totalBizAmount, todoIds]);

  useEffect(() => {
    if (!categoriaSeleccionada) return;
    const stillVisible = listaParaMostrar.some(
      (sub) => sub?.subrubro === categoriaSeleccionada?.subrubro &&
        (sub?.categorias || []).some((c) => (c?.articulos?.length || 0) > 0)
    );
    if (!stillVisible) setCategoriaSeleccionada?.(null);
  }, [listaParaMostrar, categoriaSeleccionada, setCategoriaSeleccionada]);

  const handleAgrupacionChange = useCallback((event) => {
    const val = event.target.value;
    const idSel = Number(val);
    const seleccionada = idSel === VENDEN_POCO_ID ? grupoVendenPoco
      : idSel === A_REVISAR_ID ? grupoARevisar
      : idSel === NUEVOS_ID ? grupoNuevos
      : ((agrupaciones || []).find((g) => Number(g?.id) === idSel) || null);
    setAgrupacionSeleccionada?.(seleccionada);
    setFiltroBusqueda?.('');
    setCategoriaSeleccionada?.(null);
    setBusqueda?.('');
    onManualPick?.();
  }, [agrupaciones, setAgrupacionSeleccionada, setFiltroBusqueda, setCategoriaSeleccionada, setBusqueda, onManualPick]);

  const handleCategoriaClick = useCallback((subItem) => {
    setCategoriaSeleccionada?.(categoriaSeleccionada?.subrubro === subItem?.subrubro ? null : subItem);
    setFiltroBusqueda?.('');
    setBusqueda?.('');
  }, [categoriaSeleccionada, setCategoriaSeleccionada, setFiltroBusqueda, setBusqueda]);

  const countArticulosSub = (sub) => {
    let total = 0;
    for (const c of sub?.categorias || []) total += c?.articulos?.length || 0;
    return total;
  };

  const montoArticulosSub = (sub) => {
    let total = 0;
    for (const c of sub?.categorias || [])
      for (const art of c?.articulos || [])
        total += resolveArticuloMonto(art, getAmountForId, metaById);
    return total;
  };

  const handleCreateSubBusiness = useCallback((agrupacion) => {
    onCreateSubBusiness?.(agrupacion);
  }, [onCreateSubBusiness]);

  const handleDivisionAssign = useCallback(async (divisionId) => {
    if (!groupToMove) return;
    try {
      await assignAgrupacionToDivisionAPI({
        businessId, agrupacionId: Number(groupToMove.id),
        divisionId: divisionId === 'principal' ? null : Number(divisionId),
      });
      const divisionName = divisionId === 'principal' ? 'División Principal' : `División ${divisionId}`;
      try {
        window.dispatchEvent(new CustomEvent('ui:action', {
          detail: {
            businessId, kind: 'group_move_division', scope: 'articulo',
            title: 'Agrupación movida a división',
            message: `"${labelAgrup(groupToMove)}" → ${divisionName}`,
            createdAt: new Date().toISOString(),
            payload: { groupId: Number(groupToMove.id), groupName: labelAgrup(groupToMove), divisionId: divisionId === 'principal' ? null : Number(divisionId), divisionName },
          },
        }));
      } catch { }
      notify?.(`Agrupación "${labelAgrup(groupToMove)}" movida correctamente`, 'success');
      await refetchAssignedAgrupaciones?.();
      await onRefetch?.();
      setDivisionModalOpen(false);
      setGroupToMove(null);
    } catch (err) {
      notify?.(err?.message || 'Error al asignar agrupación', 'error');
    }
  }, [groupToMove, businessId, notify, refetchAssignedAgrupaciones, onRefetch]);

  if (compacto) {
    const campo = { height: 44, borderRadius: '12px', bgcolor: '#fff', fontSize: 13, fontWeight: 600 };
    const etiqueta = { fontSize: 11 };
    const verRubros = !esVistaVentas(agrupacionSeleccionada);
    const rubros = (listaParaMostrar || []).filter((sub) => (sub?.categorias || []).some((c) => (c?.articulos?.length || 0) > 0));
    const nombreRubro = (sub) => {
      const vacio = !String(sub?.subrubro || '').trim() || /^sin (subrubro|rubro|categor[ií]a)$/i.test(String(sub?.subrubro).trim());
      return vacio ? (localListMode === 'by-categoria' ? 'Sin subrubro' : 'Sin rubro') : String(sub.subrubro);
    };
    return (
      <div style={{ display: 'flex', gap: 8, minWidth: 0 }}>
        {(
          <FormControl size="small" sx={{ flex: 1, minWidth: 0 }} data-tour="art-agrupacion">
            <InputLabel sx={etiqueta}>Agrupación</InputLabel>
            <Select label="Agrupación" value={selectedAgrupValue} onChange={handleAgrupacionChange} sx={campo}
              renderValue={(value) => { const g = opcionesSelect.find((x) => String(x.id) === String(value)); return g ? labelVis(g) : (staff ? 'Todos' : 'Sin agrupación'); }}
              MenuProps={downwardMenuProps()}>
              {opcionesSelect.map((g) => (
                <MenuItem key={g.id} value={g._virtual ? g.id : Number(g.id)} sx={{ minHeight: 44 }}>
                  {/* Mismo formato que en la compu (Diego 14/12/2026): vistas automáticas en negrita + cursiva. */}
                  <span style={estiloAgrupacion({ top20: esVistaVentas(g), sistema: esTodoGroup(g) || esPromoGroup(g), discontinuados: esDiscontinuadosGroup(g) })}>{labelVis(g)}</span>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        {verRubros && (
          <FormControl size="small" sx={{ flex: '0 0 42%', minWidth: 0 }} data-tour="art-rubro">
            <InputLabel shrink sx={etiqueta}>{localListMode === 'by-categoria' ? 'Subrubro' : 'Rubro'}</InputLabel>
            <Select label={localListMode === 'by-categoria' ? 'Subrubro' : 'Rubro'} notched displayEmpty sx={campo}
              value={categoriaSeleccionada ? String(categoriaSeleccionada.subrubro ?? '') : ''}
              onChange={(e) => {
                const v = e.target.value;
                const sub = rubros.find((x) => String(x.subrubro ?? '') === v) || null;
                setCategoriaSeleccionada?.(v === '' ? null : sub);
                setFiltroBusqueda?.(''); setBusqueda?.('');
              }}
              renderValue={(v) => (v === '' ? 'Todos' : nombreRubro(rubros.find((x) => String(x.subrubro ?? '') === v) || { subrubro: v }))}
              MenuProps={downwardMenuProps()}>
              <MenuItem value="" sx={{ minHeight: 44 }}>Todos</MenuItem>
              {rubros.map((sub) => (
                <MenuItem key={String(sub.subrubro ?? '')} value={String(sub.subrubro ?? '')} sx={{ minHeight: 44 }}>{nombreRubro(sub)}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        {/* «A revisar» en el celular (Diego 15/12/2026: «¿dónde está?»): en la compu cada motivo es un bloque
            con su título; acá se elige el motivo en lugar del rubro, con cuántos hay de cada uno. */}
        {esARevisarGroup(agrupacionSeleccionada) && onMotivoRevisar && (
          <FormControl size="small" sx={{ flex: '0 0 46%', minWidth: 0 }}>
            <InputLabel shrink sx={etiqueta}>Motivo</InputLabel>
            <Select label="Motivo" notched displayEmpty sx={campo}
              value={motivoRevisar || ''}
              onChange={(e) => onMotivoRevisar(e.target.value || null)}
              renderValue={(v) => (v ? MOTIVOS_A_REVISAR[v] : `Todos (${resumenARevisar?.n || 0})`)}
              MenuProps={downwardMenuProps()}>
              <MenuItem value="" sx={{ minHeight: 44 }}>Todos ({resumenARevisar?.n || 0})</MenuItem>
              {Object.keys(MOTIVOS_A_REVISAR).filter((k) => (resumenARevisar?.porMotivo?.[k] || 0) > 0).map((k) => (
                <MenuItem key={k} value={k} sx={{ minHeight: 44 }}>{MOTIVOS_A_REVISAR[k]} ({resumenARevisar.porMotivo[k]})</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </div>
    );
  }

  return (
    <div className="sidebar">
      {/* ── Controles fijos ── */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: '#fafafa', padding: '10px 10px 6px',
        borderBottom: '1px solid #eee', marginBottom: 4,
      }}>
        {/* ── Pestañas del sidebar: staff = Agrupaciones + Pendientes; admin/owner = + Listas ── */}
        <div className="lz-tabs">
          {[
            { id: 'agrupaciones', label: 'Agrupaciones' },
            ...(!staff ? [{ id: 'listas', label: <>Listas {lists.length > 0 && <span style={{ opacity: 0.7 }}>({lists.length})</span>}</> }] : []),
            { id: 'pendientes', label: <>Pendientes {pendientesN > 0 && <span style={{ marginLeft: 4, background: '#d97706', color: '#fff', borderRadius: 10, padding: '0 6px', fontSize: '0.66rem' }}>{pendientesN}</span>}</> },
          ].map((t, idx, arr) => {
            const activo = sidebarMode === t.id;
            return (
              <button
                key={t.id}
                data-tour={`art-tab-${t.id}`}
                onClick={() => handleSidebarMode(t.id)}
                className={activo ? 'on' : undefined}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {sidebarMode === 'pendientes' && <PendientesPanel businessId={businessId} />}

        {/* ── Select de agrupaciones (solo en modo agrupaciones) ──
            Para Staff no se muestra: elegir agrupación primero era un paso de más, y
            encima podía mostrar agrupaciones sin ningún producto visible para su
            sector. Un efecto más abajo lo deja siempre en "Todo" (todos los rubros
            permitidos de su sector, directo, sin ese paso). */}
        {sidebarMode === 'agrupaciones' && (
          <FormControl size="small" fullWidth sx={{ mb: 1 }} data-tour="art-agrupacion">
            <InputLabel>Agrupaciones</InputLabel>
            <Select
              label="Agrupaciones"
              sx={{ fontWeight: '500' }}
              open={selectOpen}
              onOpen={() => setSelectOpen(true)}
              onClose={() => setSelectOpen(false)}
              value={selectedAgrupValue}
              onChange={handleAgrupacionChange}
              renderValue={(value) => {
                const g = opcionesSelect.find((x) => String(x.id) === String(value));
                return g ? labelVis(g) : (staff ? 'Todos' : 'Sin agrupación');
              }}
              MenuProps={downwardMenuProps()}
            >
              {opcionesSelect.map((g) => {
                const isTodo = esTodoGroup(g);
                let gMonto = 0;
                if (getAmountForId) {
                  if (isTodo && todoIds instanceof Set) {
                    for (const id of todoIds) {
                      gMonto += getAmountForId(Number(id)) || 0;
                    }
                  } else {
                    const gArts = (g.articulos || []);
                    gMonto = gArts.reduce((acc, a) => {
                      const id = Number(a?.id ?? a?.articulo_id);
                      return acc + (Number.isFinite(id) ? (getAmountForId(id) || 0) : 0);
                    }, 0);
                  }
                }
                const gPct = totalAgrupacionesAmount > 0 && gMonto > 0 && !esDiscontinuadosGroup(g)
                  ? (gMonto / totalAgrupacionesAmount * 100).toFixed(1).replace('.', ',')
                  : null;
                return (
                  <MenuItem key={g.id} value={g._virtual ? g.id : Number(g.id)}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 }}>
                      <span style={estiloAgrupacion({
                        top20: esVistaVentas(g),
                        sistema: esTodoGroup(g) || esPromoGroup(g),
                        discontinuados: esDiscontinuadosGroup(g),
                      })}>
                        {labelVis(g)}
                        {!staff && gMonto > 0 && !esDiscontinuadosGroup(g) && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--color-primary)', marginLeft: 6, fontWeight: 600, fontStyle: 'normal' }}>
                            {fmtCurrency(gMonto)}
                            {gPct && <span style={{ color: 'var(--color-text-secondary, #6b7280)', fontWeight: 500 }}> ({gPct}%)</span>}
                          </span>
                        )}
                      </span>
                      <span
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        {(() => {
                          const isTodo = esTodoGroup(g);
                          const isDisc = esDiscontinuadosGroup(g);
                          const isPromo = esPromoGroup(g);
                          const isTop20 = esVistaVentas(g);
                          if (isDisc || isPromo || isTop20) return null;
                          if (isTodo) {
                            return onRenameGroup && (
                              <Tooltip title='' disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                <IconButton size="small" onClick={(e) => { e.stopPropagation(); onRenameGroup(g); }}>
                                  <EditIcon fontSize="inherit" />
                                </IconButton>
                              </Tooltip>
                            );
                          }
                          return (
                            <>
                              {onSetFavorite && (
                                <Tooltip title={Number(favoriteGroupId) === Number(g.id) ? 'Quitar como favorita' : 'Marcar como favorita'} disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => {
                                    e.stopPropagation();
                                    const isFavorite = Number(favoriteGroupId) !== Number(g.id);
                                    try {
                                      window.dispatchEvent(new CustomEvent('ui:action', {
                                        detail: {
                                          businessId, kind: isFavorite ? 'group_favorite_set' : 'group_favorite_unset',
                                          scope: 'articulo', title: isFavorite ? 'Marcada como favorita' : 'Desmarcada como favorita',
                                          message: `"${labelAgrup(g)}"`, createdAt: new Date().toISOString(),
                                          payload: { groupId: Number(g.id), groupName: labelAgrup(g), isFavorite },
                                        },
                                      }));
                                    } catch { }
                                    onSetFavorite(g.id);
                                  }}>
                                    {Number(favoriteGroupId) === Number(g.id) ? <StarIcon fontSize="inherit" color="warning" /> : <StarBorderIcon fontSize="inherit" />}
                                  </IconButton>
                                </Tooltip>
                              )}
                              {onEditGroup && (
                                <Tooltip title="Renombrar agrupación" disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => {
                                    e.stopPropagation();
                                    const oldName = labelAgrup(g);
                                    const handleRename = async () => {
                                      const result = await onEditGroup(g);
                                      if (result?.newName && result.newName !== oldName) {
                                        try {
                                          window.dispatchEvent(new CustomEvent('ui:action', {
                                            detail: {
                                              businessId, kind: 'group_rename', scope: 'articulo',
                                              title: 'Agrupación renombrada', message: `"${oldName}" → "${result.newName}"`,
                                              createdAt: new Date().toISOString(),
                                              payload: { groupId: Number(g.id), oldName, newName: result.newName },
                                            },
                                          }));
                                        } catch { }
                                      }
                                    };
                                    handleRename();
                                  }}>
                                    <EditIcon fontSize="inherit" />
                                  </IconButton>
                                </Tooltip>
                              )}
                              {onDeleteGroup && (
                                <Tooltip title="" disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <span>
                                    <IconButton size="small" onClick={(e) => {
                                      e.stopPropagation();
                                      try {
                                        window.dispatchEvent(new CustomEvent('ui:action', {
                                          detail: {
                                            businessId, kind: 'group_delete', scope: 'articulo',
                                            title: 'Agrupación eliminada', message: `"${labelAgrup(g)}" fue eliminada.`,
                                            createdAt: new Date().toISOString(),
                                            payload: { groupId: Number(g.id), groupName: labelAgrup(g) },
                                          },
                                        }));
                                      } catch { }
                                      onDeleteGroup(g);
                                    }}>
                                      <DeleteIcon fontSize="inherit" color="error" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              )}
                              {!staff && !isTodo && !isDisc && (
                                <Tooltip title="Crear sub-negocio con esta agrupación" disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => {
                                    setSelectOpen(false);
                                    e.stopPropagation();
                                    handleCreateSubBusiness(g);
                                  }}>
                                    <AddBusinessIcon fontSize="inherit" />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </>
                          );
                        })()}
                      </span>
                    </div>
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
        )}

        {/* ── Select de listas (solo en modo listas) ── */}
        {sidebarMode === 'listas' && (
          <div style={{ marginBottom: 8 }}>
            {lists.length === 0 ? (
              <div style={{
                padding: '10px 12px', fontSize: '0.78rem', color: '#94a3b8',
                background: '#f8fafc', borderRadius: 8, border: '1px dashed #e2e8f0',
                textAlign: 'center', lineHeight: 1.5,
              }}>
                No hay listas guardadas.<br />
                <span style={{ fontSize: '0.72rem' }}>Seleccioná artículos y usá el botón "Lista".</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {lists.map(list => {
                  const isActive = activeListId === list.id;
                  return (
                    <div
                      key={list.id}
                      onClick={() => onSelectList?.(isActive ? null : list.id)}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
                        background: isActive ? 'color-mix(in srgb, var(--color-primary) 12%, transparent)' : 'transparent',
                        border: isActive ? '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)' : '1px solid transparent',
                        transition: 'all 0.12s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span style={{
                          width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                          background: list.color || 'var(--color-primary)',
                        }} />
                        <span style={{
                          fontSize: '0.82rem', fontWeight: isActive ? 600 : 500,
                          color: isActive ? 'var(--color-primary)' : '#374151',
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                          {list.name}
                        </span>
                        {list.item_count > 0 && (
                          <span style={{ fontSize: '0.68rem', color: '#94a3b8', flexShrink: 0 }}>
                            ({list.item_count})
                          </span>
                        )}
                      </div>
                      {onDownloadList && (
                        <IconButton
                          size="small"
                          aria-label="Descargar ventas de esta lista"
                          onClick={(e) => { e.stopPropagation(); onDownloadList(list.id, list.name); }}
                          sx={{ opacity: 0.4, '&:hover': { opacity: 1 }, flexShrink: 0 }}
                        >
                          <DownloadIcon fontSize="inherit" color="primary" />
                        </IconButton>
                      )}
                      {onDeleteList && (
                        <IconButton
                          size="small"
                          aria-label="Eliminar lista"
                          onClick={(e) => { e.stopPropagation(); onDeleteList(list.id); }}
                          sx={{ opacity: 0.4, '&:hover': { opacity: 1 }, flexShrink: 0 }}
                        >
                          <DeleteIcon fontSize="inherit" color="error" />
                        </IconButton>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Top 20: lista simple, sin divisiones (pedido de Diego, 02/11) — no
            hay rubros que navegar; en su lugar, qué es el Top 20. */}
        {sidebarMode === 'agrupaciones' && esTop20Group(agrupacionSeleccionada) && (
          <Top20Panel datos={resumenTop20} />
        )}
        {sidebarMode === 'agrupaciones' && esVendenPocoGroup(agrupacionSeleccionada) && (
          <VendenPocoPanel datos={resumenVendenPoco} />
        )}
        {sidebarMode === 'agrupaciones' && esARevisarGroup(agrupacionSeleccionada) && (
          <ARevisarPanel datos={resumenARevisar} />
        )}
        {sidebarMode === 'agrupaciones' && esNuevosGroup(agrupacionSeleccionada) && (
          <NuevosPanel datos={resumenNuevos} />
        )}

        {/* ── Toggle Rubro/SubRubro (solo en modo agrupaciones) ── */}
        {sidebarMode === 'agrupaciones' && !staff && !esVistaVentas(agrupacionSeleccionada) && (
          <div style={{ padding: '2px 0 6px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <ToggleButtonGroup
              data-tour="art-rubro"
              size="small" exclusive value={localListMode}
              onChange={(_, val) => handleListModeChange(val)}
              disabled={loadingPrefs}
            >
              <ToggleButton value="by-subrubro">Rubro</ToggleButton>
              <ToggleButton value="by-categoria">SubRubro</ToggleButton>
            </ToggleButtonGroup>
          </div>
        )}
      </div>

      {/* ── Lista de rubros/subrubros (solo en modo agrupaciones) ── */}
      {sidebarMode === 'agrupaciones' && !esVistaVentas(agrupacionSeleccionada) && (
        <ul className="sidebar-draggable-list">
          {loading && <li style={{ opacity: 0.7 }}>Cargando {localListMode === 'by-categoria' ? 'categorías' : 'subrubros'}…</li>}
          {!loading && listaParaMostrar.map((sub) => {
            // Vacío: en la vista RUBRO falta el rubro y en SUBRUBRO falta el subrubro (Diego 16/11/2026: decía al revés).
            // (el servidor ya los manda como «Sin subrubro» / «Sin categoría»: se renombran igual).
            const vacio = !String(sub?.subrubro || '').trim() || /^sin (subrubro|rubro|categor[ií]a)$/i.test(String(sub?.subrubro).trim());
            const keyStr = vacio ? (localListMode === 'by-categoria' ? 'Sin subrubro' : 'Sin rubro') : String(sub.subrubro);
            const active = categoriaSeleccionada?.subrubro === sub?.subrubro;
            const monto = montoArticulosSub(sub);
            const isScrollVisible = !active && visibleSubrubro &&
              norm(sub?.subrubro || '') === norm(visibleSubrubro || '');
            const articuloIdsRaw = (sub?.categorias || []).flatMap((c) => c?.articulos || []).map((a) => safeId(a)).filter(Boolean);
            const articuloIds = (activeIds instanceof Set && activeIds.size > 0)
              ? articuloIdsRaw.filter(id => activeIds.has(id)) : articuloIdsRaw;
            const subNormMenu = String(sub?.subrubro || '').trim().toLowerCase();
            const isTodoActual = esTodoGroup(agrupacionSeleccionada);
            const todosArticulosParaMenu = isTodoActual ? categoriasSafe
              : localListMode === 'by-categoria'
                ? categoriasSafe.map((node) => {
                  const cats = (node?.categorias || []).filter(c => String(c?.categoria || '').trim().toLowerCase() === subNormMenu);
                  if (!cats.length) return null;
                  return { ...node, categorias: cats };
                }).filter(Boolean)
                : [sub];

            return (
              <li key={keyStr}
                className={[active ? 'categoria-activa' : ''].join(' ').trim()}
                title={keyStr}
                style={{
                  userSelect: 'none',
                  borderLeft: isScrollVisible ? '3px solid var(--color-primary)' : '3px solid transparent',
                  background: isScrollVisible ? 'color-mix(in srgb, var(--color-primary) 6%, transparent)' : undefined,
                  transition: 'background 0.2s, border-left 0.2s',
                }}
              >
                {/* Fila principal — toda clickeable */}
                <div
                  onClick={() => handleCategoriaClick(sub)}
                  style={{
                    display: 'flex', justifyContent: 'space-between',
                    alignItems: 'center', gap: 8, cursor: 'pointer',
                    flex: 1, width: '100%',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                    <span className="icono" />
                    <span style={{ wordBreak: 'break-word', lineHeight: 1.3 }}>
                      {keyStr}
                    </span>
                  </span>

                  {/* Monto + % apilados verticalmente */}
                  {!staff && typeof monto === 'number' && monto > 0 && (
                    <div style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
                      opacity: 0.75, flexShrink: 0,
                    }}>
                      <small style={{ fontSize: '0.72 rem', fontWeight: 600 }}>
                        {fmtCurrency(monto)}
                      </small>
                      {agrupMonto > 0 && (
                        <span style={{
                          color: 'black',
                          fontSize: '0.65rem', fontWeight: 600,
                        }}>
                          {fmt(monto / agrupMonto * 100)}%
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Botones siempre en su propia fila */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
                  <SubrubroAccionesMenu
                    subrubro={sub?.subrubro}
                    articuloIds={articuloIds}
                    businessId={businessId}
                    todosArticulos={todosArticulosParaMenu}
                    agrupaciones={agrupaciones}
                    agrupacionSeleccionada={agrupacionSeleccionada}
                    todoGroupId={todoGroupId}
                    isTodo={esTodoGroup(agrupacionSeleccionada)}
                    onMutateGroups={onMutateGroups}
                    onRefetch={onRefetch}
                    notify={notify}
                    baseById={metaById}
                    treeMode={localListMode === 'by-categoria' ? 'cat-first' : 'sr-first'}
                    allowedIds={!esTodoGroup(agrupacionSeleccionada) && activeIds instanceof Set && activeIds.size > 0 ? activeIds : null}
                  />
                </div>
              </li>
            );
          })}
          {!loading && listaParaMostrar.length === 0 && (
            <li style={{ opacity: 0.7 }}>
              {agrupacionSeleccionada && /discontinuad/i.test(groupLabel(agrupacionSeleccionada) || '')
                ? 'No hay Rubros/Subrubros discontinuados.'
                : 'No hay Rubros/Subrubros en esta agrupación.'}
            </li>
          )}
        </ul>
      )}

      {/* ── En modo listas: mensaje de ayuda cuando hay lista activa ── */}
      {sidebarMode === 'listas' && activeListId && (
        <div style={{ padding: '8px 12px', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.5 }}>
          Mostrando artículos de la lista seleccionada.
          <br />
          <span
            onClick={() => onSelectList?.(null)}
            style={{ color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Ver todos
          </span>
        </div>
      )}
    </div>
  );
}

export default React.memo(SidebarCategorias);