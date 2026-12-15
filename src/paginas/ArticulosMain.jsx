/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
import { showAlert } from '../servicios/appAlert';
import { showPrompt } from '../servicios/appPrompt';
import { showConfirm } from '../servicios/appConfirm';
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { useAbrirGuia, guiaPedida, VER_GUIA } from '@/componentes/asistente/guias';
import { useOrganization } from '../context/OrganizationContext';
import TablaArticulos from '../componentes/TablaArticulos';
import SidebarCategorias from '../componentes/SidebarCategorias';
import SalesPickerIcon from '../componentes/SalesPickerIcon';
import { lastNDaysUntilYesterday, daysByMode } from '../utils/fechas';
import { useBusiness } from '../context/BusinessContext';
import { BusinessesAPI, httpBiz, RecetasAPI, PriceConfigAPI } from "../servicios/apiBusinesses";
import { BASE, api } from "../servicios/apiBase";
import { applyCreateGroup, applyAppend, applyRemove, applyMove } from '../utils/groupMutations';
import { obtenerAgrupaciones, actualizarAgrupacion, eliminarAgrupacion } from "../servicios/apiAgrupaciones";
import { esTodoGroup, esDiscontinuadosGroup as isDiscontinuadosGroup, esTop20Group, esPromoGroup, esVendenPocoGroup, esARevisarGroup, esVistaVentas, motivoARevisar, DIAS_SIN_VENTAS, esNuevosGroup, NUEVOS_CANTIDAD, A_REVISAR_ID, grupoARevisar } from '../utils/articuloGruposEspeciales';
import { ensureTop20 } from '../servicios/apiAgrupacionesTodo';
import { emitGroupsChanged } from "../utils/groupsBus";
import { buildAgrupacionesIndex, findGroupsForQuery } from '../servicios/agrupacionesIndex';
import { Snackbar, Alert, Box, Button, Dialog, DialogTitle, DialogContent, DialogActions, Typography, Stack, Menu, MenuItem, Divider, Tooltip } from '@mui/material';
import { emitUiAction, emitUiUndo } from '../servicios/uiEvents';
import { DeslizarCelular } from '@/componentes/base/ListaCelular';
import { clearVentasCache } from '../servicios/apiVentas';
import { downloadVentasCSV } from '../servicios/apiVentas';
import VentasActionsMenu from '../componentes/VentasActionsMenu';
import { useSalesData, getVentasFromMap } from '../hooks/useSalesData';
import { ventasPorMesConUnidades } from '../hooks/useFoodCostKpi';
import { useFirstDate } from '../hooks/useFirstDate';
import UploadCSVModal from '../componentes/UploadCSVModal';
import UploadArticulosModal from '../componentes/UploadArticulosModal';
import UploadInsumosModal from '../componentes/UploadInsumosModal';
import { ArticuloNuevoModal, InsumoNuevoModal } from '../componentes/configuracion/ABMModals';
import Buscador from '@/componentes/Buscador';
import SubBusinessCreateModal from '../componentes/SubBusinessCreateModal';
import ReactDOM from 'react-dom';
import instructionImage1 from '../assets/brand/maxirest-menu.jpeg';
import instructionImage2 from '../assets/brand/maxirest-config.jpeg';
import {
  notifyGroupRenamed,
  notifyGroupDeleted,
  notifyGroupMovedToDivision,
  notifyGroupFavoriteChanged,
  notifyGroupCreated,
} from '../servicios/notifyGroupActions';
import { saveRedondeoConfig, getRedondeoConfig, aplicarRedondeo } from '@/utils/redondeoUtils';
import { useArticleSelection } from '@/hooks/useArticleSelection';
import SelectionToolbar from '@/componentes/SelectionToolbar';
import { usePersistUiActions } from '@/hooks/usePersistUiActions';
import SucursalSelector from '@/componentes/SucursalSelector';
import ArticleListSelector from '../componentes/ArticleListSelector';
import PriceListConfigModal from '../componentes/PriceListConfigModal';
import KpiFoodCost, { kpiGeneralSemilla } from '@/componentes/KpiFoodCost';
import useCelular from '@/componentes/base/useCelular';
import { purchasesFoodCost, purchasesFoodCostMonthly } from '@/servicios/apiPurchases';
import { useArticleLists } from '../hooks/useArticleLists';
import { useBranch } from '@/hooks/useBranch';
import LinkAddMembersModal from '../componentes/LinkAddMembersModal';
import { useGlobalSearchOptions } from '@/hooks/useGlobalSearchOptions';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { getPreciosPorSucursal } from '@/servicios/apiMaxiPriceLists';
import { qk, STALE } from '@/lib/reactQueryClient';
import { useArticleCostsAndConfig } from '@/hooks/useArticleCostsAndConfig';
import { useAgrupacionesQuery } from '@/hooks/useAgrupacionesQuery';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import VistaCartaMenu from '../componentes/VistaCartaMenu';
import { useAccess } from '@/context/AccessContext';
import { useBarraGestion, useRegistrarBarra } from '@/context/BarraGestionContext';
import '../css/global.css';
import '../css/theme-layout.css';

// ✅ CAMBIO 1: Favorita ahora es por negocio
const getFavKey = (bizId) => `favGroupId_${bizId || 'default'}`;
// Última agrupación que quedó elegida, por negocio (pedido de Diego, 02/11:
// al volver, Artículos abre donde lo dejaste, no en Sin agrupación/favorita).
const ultimaAgrupKey = (bizId) => `lazarillo:ultimaAgrup:menu:${bizId || 'default'}`;
const leerUltimaAgrup = (bizId) => {
  try { const n = Number(localStorage.getItem(ultimaAgrupKey(bizId))); return Number.isFinite(n) && n > 0 ? n : null; } catch { return null; }
};
// Vista automática pedida desde otra pantalla (las noticias del Inicio abren «A revisar», Diego 10/12/2026).
const leerVistaPedida = () => { try { return sessionStorage.getItem('pendingAgrupacionVista'); } catch { return null; } };
const VIEW_KEY = 'lazarillo:ventasViewMode';

const norm = (s) => String(s || '').trim().toLowerCase();

const getArtId = (a) => {
  const raw =
    a?.article_id ??
    a?.articulo_id ??
    a?.articuloId ??
    a?.idArticulo ??
    a?.id ??
    a?.codigo ??
    a?.code;

  const id = Number(raw);
  // id !== 0 — acepta negativos (artículos manuales)
  return Number.isFinite(id) && id !== 0 ? id : null;
};

const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isRealTodoGroup = (g, todoId) => {
  if (!g) return false;
  if (!Number.isFinite(Number(todoId))) return false;
  return Number(g.id) === Number(todoId);
};

// Fallback por nombre para cuando todoGroupId aún no está seteado
const esTodoGroupByName = (g) => {
  if (!g) return false;
  const n = String(g.nombre || g.name || '').trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
  return n === 'todo' || n === 'sin agrupacion' || n === 'sin agrupar' || n === 'sin grupo';
};

// ¿Se lee letra blanca sobre este color? Contraste WCAG ≥ 3 (botones con texto en negrita).
const contrastaConBlanco = (color) => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color || '').trim());
  if (!m) return false;
  const hex = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const lin = (i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  return 1.05 / (L + 0.05) >= 3;
};

export default function ArticulosMain(props) {
  const {
    syncVersion: syncVersionProp = 0,
    activeBizId: activeBizIdProp = '',
  } = props;

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Vista Operación, Fase 4: columnas/controles restringidos para Staff.
  const { isStaff } = useAccess() || {};
  const {
    activeDivisionId,
    activeDivisionAgrupacionIds,
    assignedAgrupacionIds,
    refetchAssignedAgrupaciones,
  } = useBusiness();

  const [syncVersion, setSyncVersion] = useState(0);
  const [categorias, setCategorias] = useState([]);
  const [agrupaciones, setAgrupaciones] = useState([]);
  const [agrupacionSeleccionada, setAgrupacionSeleccionada] = useState(null);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null);
  const [discoOrigenById, setDiscoOrigenById] = useState({});
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [activeIds, setActiveIds] = useState(new Set());
  const [reloadKey, setReloadKey] = useState(0);
  const [recetasCostos, setRecetasCostos] = useState({});
  const [recetasElaborados, setRecetasElaborados] = useState({}); // ← agregar acá
  const [addMembersModal, setAddMembersModal] = useState(null);
  // Unidades: Todo / Ventas / Stock (Diego 17/11/2026, pendiente #109). Se recuerda por navegador.
  const [unidadesModo, setUnidadesModoState] = useState(() => {
    // Por defecto Todo (ventas + salidas de stock), Diego 17/11/2026.
    try { const v = localStorage.getItem('lz-unidades-modo'); return ['todo', 'ventas', 'stock'].includes(v) ? v : 'todo'; } catch { return 'todo'; }
  });
  const setUnidadesModo = useCallback((v) => {
    setUnidadesModoState(v);
    try { localStorage.setItem('lz-unidades-modo', v); } catch { /* sin almacenamiento */ }
  }, []);
  const [soloConVentas, setSoloConVentas] = useState(() => {
    try { return localStorage.getItem('articulos_solo_con_ventas') === '1'; } catch { return false; }
  });
  const toggleSoloConVentas = useCallback(() => {
    setSoloConVentas(prev => {
      const next = !prev;
      try { localStorage.setItem('articulos_solo_con_ventas', next ? '1' : '0'); } catch { }
      return next;
    });
  }, []);

  // ── Price config save con confirmación y deshacer ──
  const [dlgConfirm, setDlgConfirm] = useState(null);
  const prevConfigRef = React.useRef(null); // backup para deshacer  // { [articleId]: { costoTotal, porciones } }
  const [priceConfig, setPriceConfig] = useState({ byArticle: {}, byRubro: {}, byAgrupacion: {} });
  const [globalCostoIdeal, setGlobalCostoIdeal] = useState(30); // default 30%, se pisa con el de /config
  // Estado de sincronización — se activa con sync:start y se apaga con sync:completed
  // Al montar, verificar si hay un sync en curso (puede haberse iniciado antes de navegar aquí)
  const [isSyncing, setIsSyncing] = useState(() => {
    try {
      const bizId = localStorage.getItem('activeBusinessId');
      return bizId ? sessionStorage.getItem(`lazarillo:syncing:${bizId}`) === '1' : false;
    } catch { return false; }
  });
  const [syncMsg, setSyncMsg] = useState(() =>
    (() => { try { const b = localStorage.getItem('activeBusinessId'); return b && sessionStorage.getItem(`lazarillo:syncing:${b}`) === '1' ? 'Sincronizando con MaxiRest…' : ''; } catch { return ''; } })()
  );
  const [favoriteGroupId, setFavoriteGroupId] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [agregarMenuAnchor, setAgregarMenuAnchor] = useState(null);
  const [agregarArticuloOpen, setAgregarArticuloOpen] = useState(false);
  // Guía «Crear un artículo» de Anthony: abre el alta y arranca el paso a paso (Diego 14/11/2026).
  useAbrirGuia('crear_articulo', () => setAgregarArticuloOpen(true));
  const [uploadArticulosOpen, setUploadArticulosOpen] = useState(false);
  const [uploadArticulosMode, setUploadArticulosMode] = useState('articulos'); // 'articulos' | 'rubros'
  // Botón "+ Agregar" unificado: desde Menú también se puede crear/cargar
  // insumos directo, sin tener que ir a la pantalla de Insumos primero.
  const [agregarInsumoOpen, setAgregarInsumoOpen] = useState(false);
  const [uploadInsumosOpen, setUploadInsumosOpen] = useState(false);
  const [subBizModalOpen, setSubBizModalOpen] = useState(false);
  const [groupForSubBiz, setGroupForSubBiz] = useState(null);
  const [alertaVentas, setAlertaVentas] = useState(null);
  const [orgNameModalOpen, setOrgNameModalOpen] = useState(false);
  const [orgNameInput, setOrgNameInput] = useState('');
  const [orgNameSaving, setOrgNameSaving] = useState(false);
  const [ventasOverrides, setVentasOverrides] = useState(() => new Map());
  const [searchText, setSearchText] = useState('');
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const { activeBusinessId, setActiveBusiness } = useBusiness();
  const activeBizId = String(activeBusinessId || '');
  // ¿Ya se restauró la última agrupación de este negocio? (ver ultimaAgrupKey)
  const ultimaRestauradaRef = useRef(false);
  useEffect(() => { ultimaRestauradaRef.current = false; }, [activeBizId]);
  const showMiss = useCallback((msg) => { setMissMsg(msg); setMissOpen(true); }, []);
  const {
    selectionMode, selectedIds, saving: selectionSaving,
    toggleMode, toggleSelected, selectAll, clearSelection,
    lists, loadingLists, activeListId, activeListItems, activeListItemDetails,
    createList, addToExistingList, deleteList, selectList,
    linkGroups, linkByArticleId, createLink, deleteLink, removeMemberFromLink, addArticlesToLink,
    editingGroup, startEditLink, saveEditLink,
  } = useArticleSelection({
    bizId: activeBizId,
    notify: showMiss,
  });

  const [priceListsConfigOpen, setPriceListsConfigOpen] = useState(false);

  const {
    lists: priceLists,
    byList: priceListsByList,
    currentList: currentPriceList,
    currentListId: currentPriceListId,
    setCurrentList: setCurrentPriceList,
    isFavoriteActive: isPriceListFavorite,
    calcPrecio: calcPrecioPorLista,
    reload: reloadPriceLists,
  } = useArticleLists(activeBizId);

  const { activeBranchId, activeBranch, activeBranchFilter, branches: allBranches, rawBranches } = useBranch() || {};

  // Inicializar rango con valores reales desde el inicio
  const RANGO_KEY = 'lazarillo:rangoVentas';

  // El período de ventas vive en la barra única (BarraGestionContext) para que
  // no se pierda ni se recargue al pasar a Insumos y volver.
  const barraGestion = useBarraGestion();
  const rango = barraGestion.rangoVentas;
  const setRango = barraGestion.setRangoVentas;

  const periodo = useMemo(() => {
    if (rango.from && rango.to) {
      return { from: rango.from, to: rango.to };
    }
    return lastNDaysUntilYesterday(daysByMode(rango.mode || '7'));
  }, [rango]);

  useEffect(() => {
    clearSelection();
    toggleMode(null);
  }, [activeBizId]);

  // Precio según la lista del POS de cada sucursal (Diego 23/11/2026): con una sucursal, su lista;
  // con «Todas», ponderado por las unidades vendidas en el período. null = el negocio no tiene
  // listas por sucursal y queda el precio de siempre.
  const sucursalPrecios = activeBranchFilter?.mode === 'main' ? 'main'
    : activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId : 'all';
  // Costo de los servicios en la sucursal del chip (Diego 23/11/2026): con «Todas», la suma de las dos.
  const { data: costosServicios = null } = useQuery({
    enabled: Number(activeBizId) > 0,
    queryKey: ['serviciosCostos', Number(activeBizId), String(sucursalPrecios)],
    queryFn: async () => {
      const r = await fetch(`${BASE}/businesses/${Number(activeBizId)}/servicios/costos?sucursal=${encodeURIComponent(String(sucursalPrecios))}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(activeBizId) },
      });
      const j = await r.json().catch(() => ({}));
      return r.ok ? (j.costos || {}) : null;
    },
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
  const recetasCostosVista = useMemo(() => {
    if (!costosServicios || !Object.keys(costosServicios).length) return recetasCostos;
    const out = { ...recetasCostos };
    for (const [k, v] of Object.entries(costosServicios)) out[k] = { ...(recetasCostos[k] || {}), ...v };
    return out;
  }, [recetasCostos, costosServicios]);
  const { data: preciosSucursal = null } = useQuery({
    enabled: Number(activeBizId) > 0,
    queryKey: ['preciosSucursal', Number(activeBizId), String(sucursalPrecios), sucursalPrecios === 'all' ? periodo.from : null, sucursalPrecios === 'all' ? periodo.to : null],
    queryFn: () => getPreciosPorSucursal(Number(activeBizId), { sucursal: sucursalPrecios, from: periodo.from, to: periodo.to }),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });

  useEffect(() => {
  }, [activeBranchFilter]);

  const periodoRef = useRef(periodo);
  const sidebarScrollRef = useRef(null);   // para preservar scroll del sidebar
  useEffect(() => {
    periodoRef.current = periodo;
  }, [periodo]);

  // Alto real de la barra superior — medido, no asumido: la variable CSS
  // --navbar-height puede no coincidir exactamente (cambia por media query, o
  // con el zoom global de la app) y eso dejaba un espacio sin usar abajo del
  // todo en sidebar/tabla.
  const [navHeight, setNavHeight] = useState(86);
  useEffect(() => {
    const el = document.querySelector('.MuiAppBar-root');
    if (!el || typeof ResizeObserver === 'undefined') return;
    const recalcular = () => setNavHeight(el.getBoundingClientRect().height || 86);
    recalcular();
    const ro = new ResizeObserver(recalcular);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Limpiar overrides al cambiar de negocio para evitar que
  // los valores del negocio anterior se sumen al nuevo
  useEffect(() => {
    setVentasOverrides(new Map());
  }, [activeBizId]);

  // Ventas por sucursal — solo cuando hay 2+ sucursales
  const [ventasMapByBranch, setVentasMapByBranch] = React.useState({});
  useEffect(() => {
    // Columnas paralelas por sucursal deshabilitadas — la columna "Ventas $" ya
    // muestra el total sumado en modo "todas". Si más adelante se reactiva,
    // recuperar el fetch paralelo del historial de git.
    setVentasMapByBranch({});
  }, [allBranches, activeBizId, periodo.from, periodo.to, syncVersion]);

  const { rootBusiness, allBusinesses, updateOrg, organization, refetchOrg } = useOrganization();
  usePersistUiActions(activeBizId);

  // Ventas por servicio del POS (Diego 04/12/2026): Todos / Salón / Take away / Delivery… según el
  // PDV. Las opciones salen de lo que vendió el negocio en el período; se recuerda por negocio.
  const branchVentas = activeBranchFilter?.mode === 'main' ? 'main'
    : activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId : null;
  const claveServicio = `articulos:servicio:${activeBizId}`;
  const [servicioVentas, setServicioVentasRaw] = React.useState(() => {
    try { return localStorage.getItem(claveServicio) || null; } catch { return null; }
  });
  useEffect(() => {
    try { setServicioVentasRaw(localStorage.getItem(claveServicio) || null); } catch { setServicioVentasRaw(null); }
  }, [claveServicio]);
  const setServicioVentas = (v) => {
    setServicioVentasRaw(v || null);
    try { if (v) localStorage.setItem(claveServicio, v); else localStorage.removeItem(claveServicio); } catch { /* */ }
  };
  const [serviciosVentas, setServiciosVentas] = React.useState([]);
  useEffect(() => {
    if (!activeBizId || !periodo.from || !periodo.to) { setServiciosVentas([]); return undefined; }
    let vivo = true;
    const qs = `from=${periodo.from}&to=${periodo.to}${branchVentas != null ? `&branch_id=${branchVentas}` : ''}`;
    httpBiz(`/sales/servicios?${qs}`, { method: 'GET' }, activeBizId)
      .then((r) => { if (vivo) setServiciosVentas(r?.disponible ? (r.servicios || []) : []); })
      .catch(() => { if (vivo) setServiciosVentas([]); });
    return () => { vivo = false; };
  }, [activeBizId, periodo.from, periodo.to, branchVentas, syncVersion]);
  // Si el servicio recordado no existe en este período/sucursal, se vuelve a Todos.
  const servicioEfectivo = servicioVentas && serviciosVentas.some((x) => x.nombre === servicioVentas) ? servicioVentas : null;

  const {
    ventasMap,
    ventasPorArticulo,
    isLoading: ventasLoading,
    error: ventasError,
    refetch: refetchVentas,
  } = useSalesData({
    unidades: unidadesModo,
    businessId: activeBizId,
    from: periodo.from,
    to: periodo.to,
    enabled: !!activeBizId && !!periodo.from && !!periodo.to,
    syncVersion,
    servicio: servicioEfectivo,
    // 'main' = solo principal (sin branch_id), null = todas (suma global), number = sucursal específica
    branchId: activeBranchFilter?.mode === 'main' ? 'main'
      : activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId
        : null,   // modo 'all' → suma total de todas las sucursales
  });

  // "Solo con ventas" (el ojito) no filtra cuando la sucursal/período no tiene
  // NINGUNA venta cargada (ej. FC San Justo sin ventas sincronizadas): antes
  // dejaba la tabla y el panel vacíos ("No hay artículos") aunque los
  // artículos son los mismos en todas las sucursales — ahora se ven con 0.
  const hayVentasEnVista = useMemo(() => {
    if (ventasLoading) return true;
    const m = ventasMap;
    if (!m) return false;
    if (m instanceof Map) return m.size > 0;
    return Object.keys(m).length > 0;
  }, [ventasMap, ventasLoading]);
  const soloConVentasEfectivo = soloConVentas && hayVentasEnVista;

  const [viewModeGlobal, setViewModeGlobal] = useState(() => {
    if (typeof window === 'undefined') return 'by-subrubro';
    const raw = localStorage.getItem(VIEW_KEY);
    return raw === 'by-categoria' ? 'by-categoria' : 'by-subrubro';
  });

  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, viewModeGlobal); } catch { }
  }, [viewModeGlobal]);

  const [viewModeByGroup, setViewModeByGroup] = useState({});

  // ✅ Cargar prefs por negocio con scope 'articulo' — limpiar antes para no mostrar prefs viejas
  useEffect(() => {
    setViewModeByGroup({}); // limpiar inmediatamente al cambiar negocio
    if (!activeBizId) return;

    (async () => {
      try {
        const resp = await BusinessesAPI.getViewPrefs(activeBizId, { scope: 'articulo' });
        const byGroup = resp?.byGroup || resp?.byArticuloGroup || {};
        setViewModeByGroup(byGroup);
      } catch (e) {
        setViewModeByGroup({});
      }
    })();
  }, [activeBizId]);

  // ✅ Al cambiar agrupación, aplicar la vista guardada para esa agrupación
  useEffect(() => {
    const gId = Number(agrupacionSeleccionada?.id);
    if (!Number.isFinite(gId) || gId <= 0) return;
    const saved = viewModeByGroup[gId] || viewModeByGroup[String(gId)];
    if (saved === 'by-subrubro' || saved === 'by-categoria') {
      setViewModeGlobal(saved);
    }
  }, [agrupacionSeleccionada?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChangeListMode = useCallback(
    (mode) => {
      setViewModeGlobal(mode);
      try { localStorage.setItem(VIEW_KEY, mode); } catch { }

      const g = agrupacionSeleccionada;
      const bid = activeBizId;
      const groupId = Number(g?.id);

      if (bid && Number.isFinite(groupId) && groupId > 0) {
        setViewModeByGroup((prev) => ({
          ...prev,
          [groupId]: mode,
        }));

        BusinessesAPI.saveViewPref(bid, {
          agrupacionId: groupId,
          viewMode: mode,
          scope: 'articulo', // ✅ scope explícito para no mezclar con insumos
        }).catch((e) => {
          console.error('saveViewPref error', e);
        });
      }
    },
    [agrupacionSeleccionada, activeBizId]
  );

  // Cambiar el viewMode de UNA agrupación por id (usado desde la carta).
  // Escribe en la misma fuente que la tabla (business_view_prefs) → ambas vistas en sync.
  const setViewModeParaAgrupacion = useCallback((agrupacionId, mode) => {
    const bid = activeBizId;
    const groupId = Number(agrupacionId);
    if (!bid || !Number.isFinite(groupId) || groupId <= 0) return;
    if (mode !== 'by-subrubro' && mode !== 'by-categoria') return;
    setViewModeByGroup((prev) => ({ ...prev, [groupId]: mode }));
    BusinessesAPI.saveViewPref(bid, {
      agrupacionId: groupId,
      viewMode: mode,
      scope: 'articulo',
    }).catch((e) => console.error('saveViewPref (carta) error', e));
  }, [activeBizId]);

  // Renombrar un artículo desde la carta (nombre real, protegido de MaxiRest).
  const onRenombrarArticulo = useCallback(async (articleId, nombre) => {
    const bid = activeBizId;
    const nom = String(nombre || '').trim();
    if (!bid || !Number.isFinite(Number(articleId)) || !nom) return false;
    try {
      await BusinessesAPI.updateArticle(bid, Number(articleId), { nombre: nom });
      // Refrescar árbol para que carta + tabla muestren el nombre nuevo.
      window.dispatchEvent(new CustomEvent('articulos:updated'));
      return true;
    } catch (e) {
      console.error('[onRenombrarArticulo]', e.message);
      return false;
    }
  }, [activeBizId]);

  const getGroupItemsRaw = (g) => {
    if (!g) return [];
    // Combinar articulos JSONB (objetos) + app_articles_ids (array de IDs numericos)
    const fromJsonb = Array.isArray(g.articulos) ? g.articulos
      : Array.isArray(g.items) ? g.items
        : Array.isArray(g.data) ? g.data
          : [];
    const fromAppIds = Array.isArray(g.app_articles_ids)
      ? g.app_articles_ids.map(id => ({ id: Number(id) })).filter(a => Number.isFinite(a.id) && a.id !== 0)
      : [];
    if (!fromAppIds.length) return fromJsonb;
    // Combinar sin duplicar: app_articles_ids tiene precedencia (tiene IDs reales)
    const seenIds = new Set(fromAppIds.map(a => a.id));
    const extra = fromJsonb.filter(a => {
      const id = Number(a?.id ?? a?.articulo_id);
      return Number.isFinite(id) && id !== 0 && !seenIds.has(id);
    });
    return [...fromAppIds, ...extra];
  };

  const agIndex = useMemo(() => buildAgrupacionesIndex(agrupaciones || []), [agrupaciones]);

  const [missMsg, setMissMsg] = useState('');
  const [missOpen, setMissOpen] = useState(false);

  const lastManualPickRef = useRef(0);
  const markManualPick = useCallback(() => { lastManualPickRef.current = Date.now(); }, []);

  const [orgAssignedIds, setOrgAssignedIds] = React.useState(null);
  const [orgGroups, setOrgGroups] = React.useState(null);
  // Señal real de "agrupaciones todavía cargando" — usada para congelar el
  // aviso de Sin Agrupación mientras tanto (ver TablaArticulos), en vez de
  // un timer fijo que igual parpadeaba.
  const [agrupacionesLoading, setAgrupacionesLoading] = React.useState(false);

  const handleRangoChange = useCallback((nuevoRango) => {
    setRango(nuevoRango);
    try { localStorage.setItem(RANGO_KEY, JSON.stringify(nuevoRango)); } catch { }
  }, []);

  // branchId efectivo para firstDate
  const effectiveBranchIdForFirst = activeBranchFilter?.mode === 'branch'
    ? activeBranchFilter.branchId
    : activeBranchFilter?.mode === 'main'
      ? 'main'
      : null; // 'all' → primera fecha global

  // Primera fecha histórica de ventas — específica por negocio
  const { firstDate: firstDateVentas, loadingFirst: loadingFirstVentas } =
    useFirstDate(activeBizId, 'sales', effectiveBranchIdForFirst);

  // Si el rango activo es "Histórico" y cambia el negocio/firstDate, actualizar el from automáticamente
  useEffect(() => {
    if (rango.mode === 'all' && firstDateVentas) {
      setRango(prev => ({ ...prev, from: firstDateVentas }));
    }
  }, [firstDateVentas]); // eslint-disable-line react-hooks/exhaustive-deps

  const refetchAgrupaciones = React.useCallback(async () => {
    // Guardar scroll del sidebar antes del refetch y restaurarlo después
    const scrollEl = sidebarScrollRef.current;
    const savedScroll = scrollEl ? scrollEl.scrollTop : 0;

    if (!activeBizId) {
      setAgrupaciones([]);
      setOrgAssignedIds(null);
      setOrgGroups(null);
      return [];
    }

    setAgrupacionesLoading(true);
    try {
      const { list, orgAssignedIds: assigned, orgGroups: otrosGrupos } = await obtenerAgrupaciones(activeBizId, activeDivisionId ?? null);

      // Filtrar agrupaciones movidas a otro negocio
      const filtered = (list || []).filter(ag => !ag.moved_to_business_id);

      if (Array.isArray(filtered)) setAgrupaciones(filtered);
      setOrgAssignedIds(assigned);
      setOrgGroups(otrosGrupos);
      // Mantener la cache de React Query sincronizada con este refresco explícito,
      // para que una futura navegación de vuelta a /menu no la pise con el snapshot viejo.
      queryClient.setQueryData(
        qk.agrupaciones(Number(activeBizId) || 0, activeDivisionId ?? null),
        { filtered, orgAssignedIds: assigned, orgGroups: otrosGrupos }
      );

      // Restaurar scroll después de que React aplique los cambios al DOM
      if (scrollEl && savedScroll > 0) {
        requestAnimationFrame(() => {
          if (sidebarScrollRef.current) sidebarScrollRef.current.scrollTop = savedScroll;
        });
      }

      return filtered || [];
    } catch (e) {
      console.error('[ArticulosMain] ❌ Error cargando agrupaciones:', e);
      setAgrupaciones([]);
      setOrgAssignedIds(null);
      setOrgGroups(null);
      return [];
    } finally {
      setAgrupacionesLoading(false);
    }
  }, [activeBizId, activeDivisionId, queryClient]);

  // Recarga `categorias` directamente desde el árbol de artículos del backend.
  // En vista carta la tabla (que normalmente arma `categorias` vía onCategoriasLoaded)
  // NO está montada, así que las acciones de la carta no pueden refrescar el rubro
  // vía reloadKey. Esta función lo hace sin depender de la tabla, replicando la
  // normalización de handleCategoriasLoaded.
  const recargarCategorias = React.useCallback(async () => {
    if (!activeBizId) return;
    try {
      const { tree } = await BusinessesAPI.articlesTree(activeBizId);
      // invalidateQueries por sí solo NO alcanza acá: la Tabla no está montada
      // mientras estás en Vista Diseño (refetchOnMount está en false globalmente,
      // ver reactQueryClient.js, a propósito para no re-pedir todo en cada cambio
      // de pestaña), así que invalidar sin un observer activo solo marca la query
      // como "vieja" pero no la vuelve a pedir — y al volver a la Tabla, como no
      // refetchea al montar, seguía sirviendo el snapshot cacheado de antes. Por
      // eso hay que escribir el dato fresco DIRECTO en la caché (mismo patrón que
      // ya usa refetchAgrupaciones con qk.agrupaciones más abajo).
      queryClient.setQueryData(qk.articlesTree(Number(activeBizId) || 0), tree || []);
      const normalizadas = (tree || []).map((sub) => ({
        ...sub,
        categorias: (sub.categorias || []).map((cat) => ({
          ...cat,
          articulos: (cat.articulos || []).map((a) => {
            const idCanonico = getArtId(a);
            return { ...a, article_id: idCanonico, id: idCanonico ?? a.id };
          }),
        })),
      }));
      setCategorias(normalizadas);
    } catch (e) {
      console.warn('[recargarCategorias] falló:', e.message);
    }
  }, [activeBizId, queryClient]);

  useEffect(() => {
    setAgrupacionSeleccionada(null);
    setCategoriaSeleccionada(null);
    setFiltroBusqueda('');
    setSearchText('');
    // Ya NO se limpia `categorias` acá: ahora llega cacheada (React Query) por
    // negocio — la propia key del caché aísla los datos de cada negocio, así que
    // limpiarla a mano en cada montaje solo lograba pisar (con una carrera) el dato
    // recién poblado por el efecto de TablaArticulos cuando la cache ya estaba tibia.
  }, [activeBizId]);

  // Agrupaciones cacheadas (React Query) — antes este efecto llamaba a
  // refetchAgrupaciones() sin caché en CADA montaje (cada navegación de vuelta a
  // /menu volvía a pedir todo). refetchAgrupaciones sigue existiendo tal cual para
  // refrescos explícitos (crear/borrar/mover grupo, etc.) y además sincroniza esta
  // misma cache al final, así una futura navegación ve el dato actualizado.
  const activeBizIdNum = Number(activeBizId) || 0;
  const { data: agrupacionesData } = useAgrupacionesQuery(activeBizIdNum, activeDivisionId ?? null);
  useEffect(() => {
    if (!activeBizId) { setAgrupaciones([]); setOrgAssignedIds(null); setOrgGroups(null); return; }
    if (!agrupacionesData) return;
    setAgrupaciones(agrupacionesData.filtered || []);
    setOrgAssignedIds(agrupacionesData.orgAssignedIds);
    setOrgGroups(agrupacionesData.orgGroups ?? null);
  }, [activeBizId, agrupacionesData]);

  // Agrupaciones de los otros negocios de la org, con un nombre corto del negocio
  // para mostrar al lado del destino: las palabras que no comparte con el negocio
  // activo ("CONTAINER FC" visto desde "CONTAINER BAR" → "FC").
  const orgGroupsUI = useMemo(() => {
    if (!Array.isArray(orgGroups) || !orgGroups.length) return null;
    const activo = (allBusinesses || []).find((b) => String(b.id) === String(activeBizId));
    const palabrasActivo = new Set(String(activo?.name || '').toUpperCase().split(/\s+/).filter(Boolean));
    return orgGroups.map((g) => {
      const nombre = String(g.business_name || '').trim();
      const propias = nombre.toUpperCase().split(/\s+/).filter((w) => w && !palabrasActivo.has(w));
      return { ...g, business_short: propias.length ? propias.join(' ') : nombre };
    });
  }, [orgGroups, allBusinesses, activeBizId]);

  // ── Costos de receta y article-price-config, cacheados (React Query) ──
  // Cada negocio (principal o sub) tiene sus propias recetas y price_config. Antes
  // este efecto se re-ejecutaba sin caché en cada montaje; ahora llega instantáneo
  // desde cache en la segunda visita a /menu.
  const { data: costsConfigData } = useArticleCostsAndConfig(activeBizIdNum);
  useEffect(() => {
    if (!activeBizId || !costsConfigData) return;
    const { costosRes, configRes, elaboradosRes, configNegocio, alertaVentasRes } = costsConfigData;
    setRecetasCostos(costosRes?.costos || {});
    setRecetasElaborados(elaboradosRes?.data || {});
    setPriceConfig({
      byArticle: configRes?.byArticle || {},
      byRubro: configRes?.byRubro || {},
      byAgrupacion: configRes?.byAgrupacion || {},
    });
    if (configNegocio?.config?.articulos_costo_ideal) {
      setGlobalCostoIdeal(Number(configNegocio.config.articulos_costo_ideal));
    }
    if (configNegocio?.config?.redondeo_precios !== undefined) {
      // OJO: antes esto forzaba mostrarModal=true SIEMPRE, sin mirar lo que el
      // usuario eligió ("No volver a mostrar este aviso", acá mismo o en
      // Configuración > Artículos) — cada vez que este efecto corría (cualquier
      // refresco de datos de Menú) pisaba esa elección de vuelta a "mostrar".
      // Ahora respeta redondeo_mostrar_modal del negocio (o lo que ya había en
      // localStorage si el backend no lo tiene).
      const mostrarModal = configNegocio?.config?.redondeo_mostrar_modal
        ?? getRedondeoConfig(activeBizIdNum)?.mostrarModal
        ?? true;
      saveRedondeoConfig(activeBizIdNum, configNegocio.config.redondeo_precios, mostrarModal);
    }
    setAlertaVentas(alertaVentasRes || null);
    barraGestion.setAlertaVentas?.(alertaVentasRes || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBizId, costsConfigData]);

  // `reloadKey` es la señal genérica de "algo cambió afuera, refrescar todo" (sync de
  // MaxiRest terminada, botón Actualizar, etc.) — antes forzaba el refetch porque estaba
  // en el array de deps de los efectos de fetch; ahora que esos fetches están cacheados,
  // el bump de reloadKey pasa a invalidar las queries en vez de dispararlas directo.
  const isFirstReloadKeyRef = useRef(true);
  useEffect(() => {
    if (isFirstReloadKeyRef.current) { isFirstReloadKeyRef.current = false; return; }
    if (!activeBizIdNum) return;
    queryClient.invalidateQueries({ queryKey: qk.agrupaciones(activeBizIdNum, activeDivisionId ?? null) });
    queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(activeBizIdNum) });
    queryClient.invalidateQueries({ queryKey: qk.articlesTree(activeBizIdNum) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const handleRecetaSaved = useCallback(async (savedReceta) => {
    if (!savedReceta?.article_id) return;

    // Actualizar el artículo que se editó inmediatamente
    setRecetasCostos(prev => ({
      ...prev,
      [String(savedReceta.article_id)]: {
        costoTotal: savedReceta.costo_total,
        porciones: savedReceta.porciones || 1,
        tieneAlerta: savedReceta.tiene_alerta || false,
      },
    }));

    // Solo lo afectado (Diego 12/11): el artículo, sus gemelos (que el backend acaba de
    // actualizar via propagateRecipe) y las promos que lo usan. Se mezcla con lo que ya
    // está en pantalla: antes se pedían los costos de TODO el negocio en cada guardado.
    try {
      const bizId = Number(activeBizId);
      // + la config de precios (liviana): el modal puede haber guardado el objetivo.
      const [res, cfg] = await Promise.all([
        RecetasAPI.getCostos(bizId, { articleId: savedReceta.article_id }),
        PriceConfigAPI.getAll(bizId).catch(() => null),
      ]);
      if (res?.costos) {
        setRecetasCostos(prev => ({ ...prev, ...res.costos }));
        // Se mezcla en la caché en vez de invalidarla: invalidar volvía a pedir los costos de
        // TODO el negocio + elaborados + config + alertas justo después de guardar.
        queryClient.setQueryData(qk.articleCostsConfig(bizId), (old) => (old ? {
          ...old,
          costosRes: { ...(old.costosRes || {}), costos: { ...(old.costosRes?.costos || {}), ...res.costos } },
          ...(cfg ? { configRes: cfg } : {}),
        } : old));
        if (!cfg) queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(bizId) });
        return;
      }
    } catch (e) {
      console.warn('[handleRecetaSaved] refetch costos falló:', e.message);
    }
    // Si no se pudo pedir lo afectado: invalidar la cache para que una futura
    // navegación de vuelta a /menu no la pise con el snapshot viejo.
    queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(Number(activeBizId)) });
  }, [activeBizId, queryClient]);

  // ── Handler centralizado de guardado de price config ──
  // Cada llamada hace save + un GET-all completo y pisa el estado con la respuesta.
  // Si el usuario edita/borra el "nuevo precio" varias veces seguidas (cada blur
  // dispara una llamada de estas), dos llamadas quedan en vuelo a la vez y las
  // respuestas pueden volver DESORDENADAS — una más vieja que tarda más puede
  // resolver DESPUÉS que la más nueva y pisarle el resultado, dejando la tabla con
  // un estado anterior (el "a veces no lo hace" al borrar). priceConfigSaveSeqRef
  // descarta cualquier respuesta que no sea la del último guardado disparado.
  const priceConfigSaveSeqRef = useRef(0);
  // Promos atadas al precio de sus artículos (Diego 11/11/2026: «si cambio la Heineken, la promo
  // que la incluya se adapta al nuevo precio según la regla; cambia, no propone»). Después de guardar
  // el precio de uno o más artículos, se recalculan las promos con regla '% off' o 'llevás N, pagás M'
  // que los usan y se les guarda el nuevo precio. Mismo cálculo que el modal de receta: venta sin
  // promo = Σ cantidad × (nuevo precio del artículo o, si no tiene, su precio de venta).
  const metaByIdRef = useRef(null);
  const recalcularPromosAtadas = React.useCallback(async (bizId, byArticle, cambiados) => {
    if (!bizId || !cambiados?.size) return false;
    try {
      const token = localStorage.getItem('token') || '';
      const resp = await fetch(`${BASE}/businesses/${bizId}/promos-reglas`, {
        headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(bizId) },
      });
      const data = await resp.json().catch(() => ({}));
      const promos = (data?.promos || []).filter((p) => (p.componentes || []).some((c) => cambiados.has(Number(c.articleId))));
      if (!promos.length) return false;
      const redondeo = getRedondeoConfig(bizId)?.valor ?? null;
      const precioDe = (id) => {
        const manual = Number(byArticle?.[String(id)]?.precioManual);
        if (manual > 0) return manual;
        return Number(metaByIdRef.current?.get?.(Number(id))?.precio) || 0;
      };
      let guardadas = 0;
      for (const p of promos) {
        const venta = p.componentes.reduce((acc, c) => acc + precioDe(c.articleId) * (Number(c.cantidad) || 0), 0);
        if (!(venta > 0)) continue;
        let precio = 0;
        if (p.regla === 'off' && p.offPct > 0 && p.offPct < 100) precio = venta * (1 - p.offPct / 100);
        if (p.regla === 'nxm' && p.llevas > 0 && p.pagas > 0 && p.pagas <= p.llevas) precio = venta * p.pagas / p.llevas;
        precio = precio > 0 ? aplicarRedondeo(precio, redondeo) : 0;
        if (!(precio > 0)) continue;
        if (Number(byArticle?.[String(p.articleId)]?.precioManual) === precio) continue;
        await PriceConfigAPI.save(bizId, { scope: 'articulo', scopeId: String(p.articleId), precioManual: precio });
        guardadas++;
      }
      return guardadas > 0;
    } catch (e) {
      console.error('[recalcularPromosAtadas]', e);
      return false;
    }
  }, []);

  const handlePriceConfigSave = React.useCallback((body) => {
    const bizId = Number(activeBizId);
    const mySeq = ++priceConfigSaveSeqRef.current;

    // Optimista: reflejar el cambio YA en el estado local (precio nuevo, o
    // vaciado) sin esperar el guardar + volver a traer todo — antes la fila se
    // sentía "trabada" entre que se tipeaba/borraba y que la red resolvía.
    if (body?.scope === 'articulo' && body?.scopeId != null) {
      setPriceConfig(prev => {
        const byArticle = { ...(prev.byArticle || {}) };
        const key = String(body.scopeId);
        if (body._deleteManual) {
          delete byArticle[key];
        } else if (body.precioManual != null) {
          byArticle[key] = { ...(byArticle[key] || {}), precioManual: body.precioManual };
        }
        return { ...prev, byArticle };
      });
    }

    const doSave = async () => {
      try {
        await PriceConfigAPI.save(bizId, body);
        let r = await PriceConfigAPI.getAll(bizId);
        // Cambió el precio de un artículo: las promos atadas a él se recalculan.
        if (body?.scope === 'articulo' && body?.scopeId != null && (body.precioManual != null || body._deleteManual)) {
          const hubo = await recalcularPromosAtadas(bizId, r?.byArticle || {}, new Set([Number(body.scopeId)]));
          if (hubo) r = await PriceConfigAPI.getAll(bizId);
        }
        if (mySeq !== priceConfigSaveSeqRef.current) return; // superado por un guardado más nuevo
        setPriceConfig({
          byArticle: r?.byArticle || {},
          byRubro: r?.byRubro || {},
          byAgrupacion: r?.byAgrupacion || {},
        });
        queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(bizId) });
        // priceListsByList (useArticleLists) es una fuente de datos APARTE de priceConfig
        // — antes solo se refrescaba al cerrar el modal de config de listas de precios.
        // Sin esto, RecetaModal (que lee de ahí para "Venta sin promo") seguía mostrando
        // un precio manual ya borrado/editado en la tabla.
        reloadPriceLists?.();
      } catch (e) {
        console.error('[handlePriceConfigSave]', e);
      }
    };

    doSave();
  }, [activeBizId, setPriceConfig, queryClient, reloadPriceLists, recalcularPromosAtadas]);

  const handleBulkManualSave = React.useCallback(async (updates) => {
    const bizId = Number(activeBizId);
    if (!bizId || !updates?.length) return;

    // Separar updates reales (con valor) y deletes (precioManual === null)
    const realUpdates = [];
    const deletes = [];
    for (const u of updates) {
      const artId = Number(u.artId);
      if (!Number.isFinite(artId) || artId === 0) continue;
      if (u.precioManual == null) deletes.push({ artId });
      else realUpdates.push({ artId, precioManual: Number(u.precioManual) });
    }

    // Mismo guard de secuencia que handlePriceConfigSave (comparten el mismo
    // estado priceConfig) — sin esto, un guardado de rubro/agrupación en
    // vuelo podía resolver DESPUÉS de uno más nuevo (ej. borrar justo
    // después de tipear el %) y pisarle el resultado, el "necesito 2 clicks"
    // reportado en el botón ✕ de rubro/agrupación.
    const mySeq = ++priceConfigSaveSeqRef.current;

    // Optimista: reflejar YA el cambio en el estado local, igual que ya hace
    // handlePriceConfigSave para el caso individual.
    setPriceConfig(prev => {
      const byArticle = { ...(prev.byArticle || {}) };
      realUpdates.forEach(({ artId, precioManual }) => {
        const key = String(artId);
        byArticle[key] = { ...(byArticle[key] || {}), precioManual };
      });
      deletes.forEach(({ artId }) => { delete byArticle[String(artId)]; });
      return { ...prev, byArticle };
    });

    try {
      const token = localStorage.getItem('token') || '';
      await fetch(`${BASE}/businesses/${bizId}/article-price-config/bulk`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Business-Id': String(bizId),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ updates: realUpdates, deletes }),
      });
      let r = await PriceConfigAPI.getAll(bizId);
      // Promos atadas a los artículos que cambiaron de precio.
      const cambiados = new Set([...realUpdates, ...deletes].map(({ artId }) => Number(artId)));
      if (await recalcularPromosAtadas(bizId, r?.byArticle || {}, cambiados)) r = await PriceConfigAPI.getAll(bizId);
      if (mySeq !== priceConfigSaveSeqRef.current) return; // superado por un guardado más nuevo
      setPriceConfig({
        byArticle: r?.byArticle || {},
        byRubro: r?.byRubro || {},
        byAgrupacion: r?.byAgrupacion || {},
      });
      queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(bizId) });
      reloadPriceLists?.();
    } catch (e) {
      console.error('[handleBulkManualSave]', e);
    }
  }, [activeBizId, setPriceConfig, queryClient, reloadPriceLists, recalcularPromosAtadas]);

  // Escuchar ui:undo para restaurar el objetivo previo
  React.useEffect(() => {
    const onUndo = async (e) => {
      const d = e?.detail;
      if (d?.kind !== 'objetivo_update') return;
      const bizId = Number(activeBizId);
      const prevConfig = d?.payload?.prevConfig || prevConfigRef.current;
      if (!prevConfig) return;

      try {
        await PriceConfigAPI.remove(bizId, { scope: 'all' });
        const entries = [
          ...Object.entries(prevConfig.byArticle || {}).map(([id, v]) =>
            ({ scope: 'articulo', scopeId: id, objetivo: v.objetivo, precioManual: v.precioManual })),
          ...Object.entries(prevConfig.byRubro || {}).map(([id, v]) =>
            ({ scope: 'rubro', scopeId: id, objetivo: v.objetivo })),
          ...Object.entries(prevConfig.byAgrupacion || {}).map(([id, v]) =>
            ({ scope: 'agrupacion', scopeId: id, objetivo: v.objetivo })),
        ];
        await Promise.all(entries.map(e => PriceConfigAPI.save(bizId, e).catch(() => { })));
        const r = await PriceConfigAPI.getAll(bizId);
        setPriceConfig({
          byArticle: r?.byArticle || {},
          byRubro: r?.byRubro || {},
          byAgrupacion: r?.byAgrupacion || {},
        });
        queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(bizId) });
      } catch (err) {
        console.error('[undo objetivo_update]', err);
      }
    };
    window.addEventListener('ui:undo', onUndo);
    return () => window.removeEventListener('ui:undo', onUndo);
  }, [activeBizId, setPriceConfig, queryClient]);

  // Listener: refrescar costos de receta cuando se borren recetas masivamente
  // (por bulk delete o por desvinculación de gemelos de receta)
  useEffect(() => {
    if (!activeBizId) return;
    const handler = async () => {
      try {
        const bizId = Number(activeBizId);
        const res = await RecetasAPI.getCostos(bizId);
        if (res?.costos) setRecetasCostos(res.costos);
        queryClient.invalidateQueries({ queryKey: qk.articleCostsConfig(bizId) });
      } catch (e) {
        console.warn('[recetas:bulk-deleted listener] refetch falló:', e.message);
      }
    };
    window.addEventListener('recetas:bulk-deleted', handler);
    window.addEventListener('recetas:bulk-added', handler);
    // Crear/editar/borrar una merma recalcula en el servidor las recetas que la usan:
    // sin esto la tabla seguía mostrando el costo viejo hasta abrir y cerrar la receta.
    // Se piden SOLO los artículos afectados por ese insumo (directo o vía elaborados) y se
    // mezclan con lo que ya había — no se recarga la tabla entera (navegación fluida).
    const onMermas = async (e) => {
      const insumoId = Number(e?.detail?.insumoId);
      if (!Number.isFinite(insumoId) || insumoId <= 0) return handler();
      try {
        const res = await RecetasAPI.getCostos(Number(activeBizId), { insumoId });
        if (res?.costos) setRecetasCostos(prev => ({ ...prev, ...res.costos }));
      } catch (err) {
        console.warn('[insumo:mermas-changed] refetch parcial falló:', err.message);
      }
    };
    window.addEventListener('insumo:mermas-changed', onMermas);
    // Servicios (Diego 23/11/2026): al cambiar horas o costos de una ancla, el servidor recalcula
    // toda su familia; se piden solo esos artículos y se mezclan con lo que ya está en pantalla.
    const onServicio = async (e) => {
      queryClient.invalidateQueries({ queryKey: ['serviciosCostos', Number(activeBizId)] });
      const ids = (e?.detail?.ids || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      if (!ids.length) return;
      try {
        const res = await Promise.all(ids.map((articleId) => RecetasAPI.getCostos(Number(activeBizId), { articleId }).catch(() => null)));
        const costos = Object.assign({}, ...res.map((r) => r?.costos || {}));
        if (Object.keys(costos).length) {
          setRecetasCostos(prev => ({ ...prev, ...costos }));
          queryClient.setQueryData(qk.articleCostsConfig(Number(activeBizId)), (old) => (old ? {
            ...old, costosRes: { ...(old.costosRes || {}), costos: { ...(old.costosRes?.costos || {}), ...costos } },
          } : old));
        }
      } catch (err) {
        console.warn('[servicio:costos] refetch parcial falló:', err.message);
      }
    };
    window.addEventListener('servicio:costos', onServicio);
    return () => {
      window.removeEventListener('recetas:bulk-deleted', handler);
      window.removeEventListener('servicio:costos', onServicio);
      window.removeEventListener('recetas:bulk-added', handler);
      window.removeEventListener('insumo:mermas-changed', onMermas);
    };
  }, [activeBizId, queryClient]);

  // Agrupación fija "Top 20" — automática, sin gestión manual. Fila real en
  // backend (para que tenga un id y aparezca en el desplegable), membresía
  // calculada acá mismo a partir de ventasMap del período ya elegido arriba
  // (no un período propio — ver top20Ids más abajo).
  const [top20GroupId, setTop20GroupId] = useState(null);
  useEffect(() => {
    if (!activeBizId) { setTop20GroupId(null); return; }
    let cancel = false;
    (async () => {
      try {
        const top20 = await ensureTop20(activeBizId);
        if (cancel) return;
        setTop20GroupId(top20?.id || null);
        // Si la fila recién se creó, hace falta un refetch para que aparezca
        // en `agrupaciones` (el fetch normal no la va a traer hasta la
        // próxima carga si ya estaba en caché sin ella).
        await refetchAgrupaciones?.();
      } catch (e) {
        if (!cancel) setTop20GroupId(null);
      }
    })();
    return () => { cancel = true; };
  }, [activeBizId, refetchAgrupaciones]);

  const [todoInfo, setTodoInfo] = useState({
    todoGroupId: null,
    idsSinAgrupCount: 0,
    todoIds: new Set(),
  });

  const todoIdRef = useRef(null);
  useEffect(() => {
    todoIdRef.current = todoInfo?.todoGroupId ?? null;
  }, [todoInfo?.todoGroupId]);


  const handleTodoInfo = useCallback((info) => {
    const safe = info || {};
    const rawId = safe.todoGroupId;
    const todoGroupId = Number.isFinite(Number(rawId)) ? Number(rawId) : null;

    const idsSinAgrupArray = Array.isArray(safe.idsSinAgrup)
      ? safe.idsSinAgrup
      : [];

    const todoIdsSet = new Set(
      idsSinAgrupArray
        .map((v) => Number(v))
        // n !== 0 — acepta negativos (artículos manuales)
        .filter((n) => Number.isFinite(n) && n !== 0)
    );

    const idsSinAgrupCount = Number.isFinite(Number(safe.idsSinAgrupCount))
      ? Number(safe.idsSinAgrupCount)
      : todoIdsSet.size;

    // TablaArticulos llama a esto con un Set/array NUEVO en cada render (aunque
    // el contenido sea igual al anterior) — sin este chequeo, setTodoInfo
    // siempre disparaba un objeto distinto, lo que recalculaba `visibleIds`
    // (depende de todoInfo entero), eso volvía a TablaArticulos como prop
    // `visibleIds`, recalculaba `allArticulos`/`idsSinAgrup` ahí, y eso volvía
    // a llamar a onTodoInfo — un loop infinito real que trababa la navegación
    // ("Maximum update depth exceeded"). Bail out si el contenido es idéntico.
    setTodoInfo((prev) => {
      if (
        prev.todoGroupId === todoGroupId &&
        prev.idsSinAgrupCount === idsSinAgrupCount &&
        prev.todoIds.size === todoIdsSet.size &&
        [...prev.todoIds].every((id) => todoIdsSet.has(id))
      ) {
        return prev;
      }
      return {
        todoGroupId,
        idsSinAgrupCount,
        todoIds: todoIdsSet,
      };
    });
  }, []);

  useEffect(() => {
    window.__DEBUG_VENTAS_MAP = ventasMap;

    if (ventasMap && ventasMap.size > 0) {
    }
  }, [ventasMap]);

  // ✅ CAMBIO 2: Guardar/cargar favorita por negocio
  useEffect(() => {
    const key = getFavKey(activeBizId);
    if (Number.isFinite(Number(favoriteGroupId))) {
      localStorage.setItem(key, String(favoriteGroupId));
    } else {
      localStorage.removeItem(key);
    }
  }, [favoriteGroupId, activeBizId]);

  const mutateGroups = useCallback(async (action) => {
    setAgrupaciones(prev => {
      switch (action.type) {
        case 'create':
          return applyCreateGroup(prev, {
            id: action.id,
            nombre: action.nombre,
            articulos: action.articulos
          });
        case 'append':
          return applyAppend(prev, {
            groupId: action.groupId,
            articulos: action.articulos,
            baseById: action.baseById
          });
        case 'remove':
          return applyRemove(prev, {
            groupId: action.groupId,
            ids: action.ids
          });
        case 'move':
          return applyMove(prev, {
            fromId: action.fromId,
            toId: action.toId,
            ids: action.ids,
            baseById: action.baseById
          });
        default:
          return prev;
      }
    });

    // Actualizar orgAssignedIds optimistamente para que idsSinAgrup se recalcule
    // sin esperar el refetch del backend.
    // - create / append / move→toId: agregar IDs a orgAssignedIds
    // - remove / move→fromId (Sin Agrupación): NO tocar orgAssignedIds
    //   (quitar de orgAssignedIds haría que reaparezcan en Sin Agrupación si vienen de otro subnegocio)
    setOrgAssignedIds(prev => {
      if (!Array.isArray(prev)) return prev;
      let toAdd = [];
      if (action.type === 'create') {
        // n !== 0 — acepta negativos (artículos manuales)
        toAdd = (action.articulos || []).map(a => Number(a?.id ?? a)).filter(n => Number.isFinite(n) && n !== 0);
      } else if (action.type === 'append') {
        toAdd = (action.articulos || []).map(a => Number(a?.id ?? a)).filter(n => Number.isFinite(n) && n !== 0);
      } else if (action.type === 'move') {
        toAdd = (action.ids || []).map(Number).filter(n => Number.isFinite(n) && n !== 0);
      }
      if (!toAdd.length) return prev;
      const prevSet = new Set(prev);
      const newIds = toAdd.filter(id => !prevSet.has(id));
      return newIds.length ? [...prev, ...newIds] : prev;
    });

    try { emitGroupsChanged(action.type, { action }); } catch { }
  }, []);

  useEffect(() => {
    if (!activeBizId) return;
    refetchAgrupaciones();
  }, [activeBizId, reloadKey, refetchAgrupaciones]);

  // Cargar favorita por negocio desde backend o localStorage
  useEffect(() => {
    const bid = activeBizId;
    if (!bid) {
      setFavoriteGroupId(null);
      return;
    }

    // ✅ Resetear inmediatamente al cambiar de negocio para evitar selección cruzada
    setFavoriteGroupId(null);

    (async () => {
      try {
        const res = await BusinessesAPI.getFavoriteGroup(bid);
        const favIdFromDb = Number(res?.favoriteGroupId);
        if (Number.isFinite(favIdFromDb) && favIdFromDb > 0) {
          setFavoriteGroupId(favIdFromDb);
        } else {
          const key = getFavKey(bid);
          const localFav = Number(localStorage.getItem(key));
          setFavoriteGroupId(Number.isFinite(localFav) ? localFav : null);
        }
      } catch (e) {
        console.error('Error cargando favorita desde backend', e);
        const key = getFavKey(bid);
        const localFav = Number(localStorage.getItem(key));
        setFavoriteGroupId(Number.isFinite(localFav) ? localFav : null);
      }
    })();
  }, [activeBizId]);

  const handleDownloadVentasCsv = async ({
    businessIdOverride = null,
    branchId = null,
    articleIds = null,    // Set<number> | { listId: number } | null
    listId = null,
  } = {}) => {
    try {
      const bid = businessIdOverride ?? activeBizId;
      const { from: rawFrom, to: rawTo } = periodo || {};
      // Garantizar YYYY-MM-DD
      const from = rawFrom ? String(rawFrom).slice(0, 10) : null;
      const to = rawTo ? String(rawTo).slice(0, 10) : null;

      if (!bid || !from || !to) {
        showAlert('Falta negocio activo o rango de fechas para descargar el CSV.', 'warning');
        return;
      }

      // Si articleIds es un objeto con listId (lista no cargada en memoria),
      // necesitamos cargar sus IDs desde el backend antes de exportar
      let resolvedArticleIds = null;
      if (articleIds instanceof Set) {
        resolvedArticleIds = articleIds;
      } else if (articleIds?.listId) {
        // Cargar IDs de la lista desde el backend
        try {
          const { ListsAPI } = await import('@/hooks/useArticleSelection');
          const res = await ListsAPI.getItems(String(bid), articleIds.listId);
          const ids = new Set((res?.items || []).map(i => Number(i.article_id)).filter(n => n > 0));
          resolvedArticleIds = ids.size > 0 ? ids : null;
        } catch (e) {
          console.warn('[handleDownloadVentasCsv] No se pudieron cargar IDs de lista:', e.message);

        }
      }

      const blob = await downloadVentasCSV(bid, {
        from,
        to,
        branchId,
        articleIds: resolvedArticleIds,
        businessIdOverride: businessIdOverride ? Number(businessIdOverride) : null,
      });

      if (!blob || blob.size === 0) {
        showAlert('El CSV vino vacío.', 'warning');
        return;
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const branchSuffix = branchId ? `_suc${branchId}` : '';
      const listSuffix = resolvedArticleIds ? '_lista' : '';
      a.href = url;
      a.download = `ventas_${bid}${branchSuffix}${listSuffix}_${from}_a_${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error al descargar CSV de ventas', err);
      showAlert(`Error al descargar CSV de ventas: ${err.message || err}`, 'error');
    }
  };

  // ── Descarga de ventas de una lista desde el sidebar ─────────────────────
  const handleDownloadList = useCallback(async (listId, listName) => {
    const bid = activeBizId;
    if (!bid || !periodo.from || !periodo.to) {
      showAlert('No hay periodo activo para descargar.', 'warning');
      return;
    }
    try {
      const { ListsAPI } = await import('@/hooks/useArticleSelection');
      const res = await ListsAPI.getItems(String(bid), listId);
      const ids = new Set(
        (res?.items || []).map(i => Number(i.article_id)).filter(n => n > 0)
      );

      if (ids.size === 0) {
        showAlert(`La lista "${listName}" no tiene artículos.`, 'warning');
        return;
      }

      const branchId = activeBranchFilter?.mode === 'main' ? 'main'
        : activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId
          : null;

      const blob = await downloadVentasCSV(bid, {
        from: periodo.from,
        to: periodo.to,
        branchId,
        articleIds: ids,
      });

      if (!blob || blob.size === 0) {
        showAlert('No hay ventas en el periodo seleccionado para esta lista.', 'info');
        return;
      }

      const safeName = (listName || 'lista').replace(/[^a-zA-Z0-9_\-áéíóúüñÁÉÍÓÚÜÑ ]/g, '').trim();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ventas_${safeName}_${periodo.from}_a_${periodo.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      showAlert(`✓ Ventas de "${listName}" descargadas`, 'success');
    } catch (err) {
      console.error('handleDownloadList error:', err);
      showAlert(`Error al descargar la lista: ${err.message || err}`, 'error');
    }
  }, [activeBizId, periodo, activeBranchFilter, showAlert]);

  useEffect(() => {
    const onBizSynced = () => setReloadKey((k) => k + 1);

    // Borrar un subnegocio reasigna sus artículos a "Sin Agrupación" del principal en
    // toda la org — sin esto, agrupaciones/árbol/costos quedan cacheados con datos de
    // antes del borrado hasta que se recargue la página a mano.
    const onBizDeleted = () => setReloadKey((k) => k + 1);

    const onVentasUpdated = () => {
      setSyncVersion((v) => v + 1);
    };

    // Banner de sincronización en curso
    const onSyncStart = (e) => {
      setIsSyncing(true);
      setSyncMsg('Sincronizando artículos con MaxiRest…');
    };
    const onSyncProgress = (e) => {
      const msg = e?.detail?.msg || '';
      if (msg) setSyncMsg(msg);
    };
    const onSyncCompleted = () => {
      setIsSyncing(false);
      setSyncMsg('');
      // Refrescar agrupaciones y artículos al finalizar la sync
      setReloadKey((k) => k + 1);
    };

    // Al montar: si el sync ya terminó mientras navegábamos, forzar reload
    // (syncDone se escribe en syncservice al finalizar syncAll)
    try {
      const bizId = localStorage.getItem('activeBusinessId');
      if (bizId) {
        const doneTs = sessionStorage.getItem(`lazarillo:syncDone:${bizId}`);
        if (doneTs) {
          sessionStorage.removeItem(`lazarillo:syncDone:${bizId}`);
          // Pequeño delay para que el componente termine de montar antes del reload
          setTimeout(() => setReloadKey((k) => k + 1), 300);
        }
      }
    } catch { }

    window.addEventListener('business:synced', onBizSynced);
    window.addEventListener('business:deleted', onBizDeleted);
    window.addEventListener('ventas:updated', onVentasUpdated);
    window.addEventListener('sync:start', onSyncStart);
    window.addEventListener('sync:progress', onSyncProgress);
    window.addEventListener('sync:completed', onSyncCompleted);

    return () => {
      window.removeEventListener('business:synced', onBizSynced);
      window.removeEventListener('business:deleted', onBizDeleted);
      window.removeEventListener('ventas:updated', onVentasUpdated);
      window.removeEventListener('sync:start', onSyncStart);
      window.removeEventListener('sync:progress', onSyncProgress);
      window.removeEventListener('sync:completed', onSyncCompleted);
    };
  }, []);

  useEffect(() => {
    const handler = () => {
      console.log('[articulos:updated] refetch disparado');  // ← temporal
      refetchAgrupaciones().catch(e =>
        console.warn('[articulos:updated listener] refetch falló:', e.message)
      );
      recargarCategorias().catch(e =>
        console.warn('[articulos:updated listener] recargarCategorias falló:', e.message)
      );
    };
    window.addEventListener('articulos:updated', handler);
    return () => window.removeEventListener('articulos:updated', handler);
  }, [refetchAgrupaciones, recargarCategorias]);

  const activeBizRef = useRef(localStorage.getItem('activeBusinessId') || '');
  useEffect(() => {
    activeBizRef.current = activeBizId;
  }, [activeBizId]);

  useEffect(() => {
    if (!agrupacionSeleccionada) return;
    const gActual = (agrupaciones || []).find(g => Number(g.id) === Number(agrupacionSeleccionada.id));
    if (gActual && (
      gActual.nombre !== agrupacionSeleccionada.nombre ||
      (Array.isArray(gActual.articulos) ? gActual.articulos.length : 0) !==
      (Array.isArray(agrupacionSeleccionada.articulos) ? agrupacionSeleccionada.articulos.length : 0)
    )) {
      setAgrupacionSeleccionada(gActual);
    }
  }, [agrupaciones]);

  // Resetear categoriaSeleccionada SOLO cuando cambia el ID de la agrupacion
  // Usar ref para evitar que el efecto se dispare por re-renders del mismo objeto
  const prevAgrupacionIdRef = useRef(null);
  useEffect(() => {
    const newId = agrupacionSeleccionada?.id ?? null;
    if (String(newId) !== String(prevAgrupacionIdRef.current)) {
      prevAgrupacionIdRef.current = newId;
      setFiltroBusqueda('');
      setCategoriaSeleccionada(null);
      setActiveIds(new Set());
    }
  }, [agrupacionSeleccionada?.id]);

  useEffect(() => {
    if (!activeBizId) return;
    clearVentasCache();
    setSyncVersion(v => v + 1);
  }, [periodo.from, periodo.to, activeBizId, activeBranchFilter?.mode, activeBranchFilter?.branchId]);

  const handleCategoriasLoaded = useCallback((catsRaw) => {
    const normalizadas = (catsRaw || []).map((sub) => ({
      ...sub,
      categorias: (sub.categorias || []).map((cat) => ({
        ...cat,
        articulos: (cat.articulos || []).map((a) => {
          const idCanonico = getArtId(a);
          return {
            ...a,
            article_id: idCanonico,
            id: idCanonico ?? a.id,
          };
        }),
      })),
    }));

    setCategorias(normalizadas);
  }, []);

  const metaById = useMemo(() => {
    const m = new Map();
    (categorias || []).forEach(sub =>
      (sub.categorias || []).forEach(cat =>
        (cat.articulos || []).forEach(a => {
          const id = getArtId(a);
          if (id == null) return;
          m.set(id, {
            id,
            nombre: String(a.nombre ?? a.descripcion ?? `#${id}`),
            categoria: String(a.categoria ?? cat.categoria ?? 'Sin categoría'),
            subrubro: String(a.subrubro ?? sub.subrubro ?? 'Sin subrubro'),
            precio: Number(a.precio ?? 0),
            costo: Number(a.costo ?? 0),
          });
        })
      )
    );
    return m;
  }, [categorias]);
  metaByIdRef.current = metaById;

  const agrupacionesRich = useMemo(() => {
    return (agrupaciones || []).map(g => ({
      ...g,
      articulos: getGroupItemsRaw(g).map(a => {
        const id = getArtId(a);
        if (id == null) return null;
        const meta = metaById.get(id);
        return meta ? { ...a, ...meta, id } : { ...a, id };
      }).filter(Boolean),
    }));
  }, [agrupaciones, metaById]);

  // Guías «Receta de un artículo» y «Acciones de un artículo» (Diego 14/11/2026): en Top 20 /
  // vistas de ventas o Discontinuados no hay fila con menú ⋮ (o está vacía si no hubo ventas) y la
  // guía no arrancaba. Si la piden ahí, pasa a «Todos» para tener un artículo donde mostrarla.
  useEffect(() => {
    const irATodos = () => {
      const id = guiaPedida();
      if (id !== 'menu_accion' && id !== 'receta' && id !== 'tabla_articulos') return;
      const sel = agrupacionSeleccionada;
      // todoGroupId arranca en 0 hasta que la tabla lo informa: se busca también en las agrupaciones.
      const todoId = Number(todoInfo?.todoGroupId) || Number((agrupacionesRich || []).find(esTodoGroup)?.id) || null;
      if (todoId && (!sel || esVistaVentas(sel) || isDiscontinuadosGroup(sel))) {
        setAgrupacionSeleccionada({ id: Number(todoId), nombre: 'TODO', articulos: [] });
        setCategoriaSeleccionada(null);
        setFiltroBusqueda('');
      }
    };
    irATodos();
    window.addEventListener(VER_GUIA, irATodos);
    return () => window.removeEventListener(VER_GUIA, irATodos);
  // También al cambiar la agrupación: la vista guardada (Top 20) se restaura después de montar.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todoInfo?.todoGroupId, agrupacionSeleccionada?.id, agrupacionesRich]);

  const discGroup = useMemo(
    () => (agrupacionesRich || []).find(isDiscontinuadosGroup) || null,
    [agrupacionesRich]
  );

  /* ════════════ KPI de Food Cost (barra de filtros) ════════════
     Un artículo puede estar en más de una agrupación real (a diferencia del
     árbol de un solo padre que asume el componente) — se cuenta en la
     primera agrupación real que tenga (orden estable por id), excluyendo
     Todo/Sin agrupación/Discontinuados; si no está en ninguna, "Sin
     agrupación". Mismo criterio ya acordado para el lado de compras
     (insumos) en el backend (purchasesController.js: exports.foodCost). */
  const agrupacionDeArticuloFoodCost = useCallback((id) => {
    const gidSet = agIndex?.byArticleId?.get(Number(id));
    if (!gidSet || !gidSet.size) return 'Sin agrupación';
    const ids = [...gidSet].map(Number).sort((a, b) => a - b);
    for (const gid of ids) {
      const g = (agrupaciones || []).find((x) => Number(x.id) === gid);
      if (!g || esTodoGroup(g) || isDiscontinuadosGroup(g) || esTop20Group(g)) continue;
      return g.nombre || 'Sin agrupación';
    }
    return 'Sin agrupación';
  }, [agIndex, agrupaciones]);

  // Árbol rubro/subrubro por artículo, ya cargado para el sidebar — se arma
  // acá el array plano que necesita el KPI, sin pegarle al backend de nuevo.
  const itemsVentaFoodCost = useMemo(() => {
    const out = [];
    for (const sub of categorias || []) {
      const rubro = sub?.subrubro || 'Sin rubro';
      for (const cat of sub?.categorias || []) {
        const subrubro = cat?.categoria || 'Sin subrubro';
        for (const a of cat?.articulos || []) {
          const id = getArtId(a);
          if (id == null) continue;
          const { amount } = getVentasFromMap(ventasMap, id);
          if (!(amount > 0)) continue;
          out.push({
            id: String(id),
            nombre: a?.nombre || `#${id}`,
            agrupacion: agrupacionDeArticuloFoodCost(id),
            rubro,
            subrubro,
            importe: amount,
          });
        }
      }
    }
    return out;
  }, [categorias, ventasMap, agrupacionDeArticuloFoodCost]);

  const [itemsCompraFoodCost, setItemsCompraFoodCost] = useState([]);
  useEffect(() => {
    if (!activeBizId || !periodo?.from || !periodo?.to) { setItemsCompraFoodCost([]); return; }
    let vivo = true;
    const branchParam = activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId
      : activeBranchFilter?.mode === 'main' ? 'none'
      : 'all';
    purchasesFoodCost(activeBizId, { from: periodo.from, to: periodo.to, branch_id: branchParam })
      .then((items) => { if (vivo) setItemsCompraFoodCost((items || []).filter((i) => Math.abs(i.importe) >= 0.5)); })
      .catch(() => { if (vivo) setItemsCompraFoodCost([]); });
    return () => { vivo = false; };
  }, [activeBizId, periodo?.from, periodo?.to, activeBranchFilter]);

  // Evolución mes a mes para el gráfico de KpiFoodCost (prop `porMes`). Es
  // aparte del período filtrado de arriba: siempre mira los últimos 13 meses
  // terminando en el mes del período actual, para tener 12 meses de promedio
  // además del mes que se está mirando.
  // Antes era un useEffect que bajaba /sales/items de 13 meses (~48 mil filas
  // en el Bar) en CADA montaje y además se re-disparaba cuando llegaban
  // `categorias` y las agrupaciones (2-3 descargas por entrada a Menú, sin
  // caché). Ahora la descarga va cacheada (React Query) y ya agregada por
  // mes × artículo; el cruce con rubros/agrupaciones es un useMemo barato.
  const mesesFoodCostParams = useMemo(() => {
    if (!activeBizId) return null;
    const hoyISO = new Date().toISOString().slice(0, 10);
    const to = periodo?.to || hoyISO;
    const [toY, toM] = to.slice(0, 7).split('-').map(Number);
    const from = new Date(toY, toM - 1 - 12, 1).toISOString().slice(0, 10);
    const branchParam = activeBranchFilter?.mode === 'branch' ? activeBranchFilter.branchId
      : activeBranchFilter?.mode === 'main' ? 'none'
      : 'all';
    return { bizId: Number(activeBizId), from, to, branchParam };
  }, [activeBizId, periodo?.to, activeBranchFilter]);

  // Misma clave y misma descarga que el chip de food cost de la barra (useFoodCostKpi): una sola vez.
  const { data: ventasMesConUnidades } = useQuery({
    enabled: !!mesesFoodCostParams,
    queryKey: ['fcVentasMesU', mesesFoodCostParams?.bizId, mesesFoodCostParams?.from, mesesFoodCostParams?.to, mesesFoodCostParams?.branchParam],
    staleTime: STALE.SALES,
    gcTime: 30 * 60 * 1000,
    queryFn: () => {
      const { bizId, from, to, branchParam } = mesesFoodCostParams;
      return ventasPorMesConUnidades(bizId, from, to, branchParam);
    },
  });
  const ventasMesPorArticulo = ventasMesConUnidades?.importes; // 'YYYY-MM' -> { articleId: importe }

  const { data: comprasPorMesFoodCostData } = useQuery({
    enabled: !!mesesFoodCostParams,
    queryKey: ['fcComprasMes', mesesFoodCostParams?.bizId, mesesFoodCostParams?.from, mesesFoodCostParams?.to, mesesFoodCostParams?.branchParam],
    staleTime: STALE.SALES,
    gcTime: 30 * 60 * 1000,
    queryFn: () => {
      const { bizId, from, to, branchParam } = mesesFoodCostParams;
      return purchasesFoodCostMonthly(bizId, { from, to, branch_id: branchParam });
    },
  });
  const comprasPorMesFoodCost = activeBizId ? (comprasPorMesFoodCostData || []) : [];

  const ventasPorMesFoodCost = useMemo(() => {
    if (!activeBizId || !ventasMesPorArticulo) return [];
    return Object.entries(ventasMesPorArticulo).map(([mes, amounts]) => {
      const ventas = [];
      for (const sub of categorias || []) {
        const rubro = sub?.subrubro || 'Sin rubro';
        for (const cat of sub?.categorias || []) {
          const subrubro = cat?.categoria || 'Sin subrubro';
          for (const a of cat?.articulos || []) {
            const aid = getArtId(a);
            if (aid == null) continue;
            const amount = amounts[Number(aid)] || 0;
            if (!(amount > 0)) continue;
            ventas.push({
              id: String(aid), nombre: a?.nombre || `#${aid}`,
              agrupacion: agrupacionDeArticuloFoodCost(aid),
              rubro, subrubro, importe: amount,
            });
          }
        }
      }
      return { mes, ventas };
    });
  }, [activeBizId, ventasMesPorArticulo, categorias, agrupacionDeArticuloFoodCost]);

  // Un solo array {mes, ventas, compras} — la forma que espera KpiFoodCost.
  const porMesFoodCost = useMemo(() => {
    const byMes = new Map();
    ventasPorMesFoodCost.forEach(({ mes, ventas }) => {
      if (!byMes.has(mes)) byMes.set(mes, { mes, ventas: [], compras: [] });
      byMes.get(mes).ventas = ventas;
    });
    comprasPorMesFoodCost.forEach(({ mes, items }) => {
      if (!byMes.has(mes)) byMes.set(mes, { mes, ventas: [], compras: [] });
      byMes.get(mes).compras = items;
    });
    return [...byMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));
  }, [ventasPorMesFoodCost, comprasPorMesFoodCost]);

  const [kpisFoodCost, setKpisFoodCost] = useState([]);
  const kpisFoodCostLoadedRef = useRef(false);
  useEffect(() => {
    if (!activeBizId) return;
    kpisFoodCostLoadedRef.current = false;
    BusinessesAPI.getFoodCostKpis(activeBizId)
      .then((kpis) => { kpisFoodCostLoadedRef.current = true; setKpisFoodCost(kpis.length ? kpis : [kpiGeneralSemilla()]); })
      .catch(() => { kpisFoodCostLoadedRef.current = true; setKpisFoodCost([kpiGeneralSemilla()]); });
  }, [activeBizId]);

  const kpisFoodCostSaveTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(kpisFoodCostSaveTimerRef.current), []);
  const handleKpisFoodCostChange = useCallback((nuevos) => {
    setKpisFoodCost(nuevos);
    // No guardar antes de que termine de cargar lo que ya había (evitaría
    // pisar la config real con la semilla vacía en el primer render).
    if (!kpisFoodCostLoadedRef.current || !activeBizId) return;
    clearTimeout(kpisFoodCostSaveTimerRef.current);
    kpisFoodCostSaveTimerRef.current = setTimeout(() => {
      BusinessesAPI.update(activeBizId, { props: { food_cost_kpis: nuevos } })
        .catch((e) => console.error('[food-cost-kpis] error guardando:', e));
    }, 600);
  }, [activeBizId]);

  const periodoLabelFoodCost = useMemo(() => {
    if (!periodo?.from || !periodo?.to) return '';
    const f = (iso) => {
      const [y, m, d] = String(iso).split('-');
      return `${d}/${m}/${String(y).slice(2)}`;
    };
    return `${f(periodo.from)} — ${f(periodo.to)}`;
  }, [periodo?.from, periodo?.to]);

  // Datos del negocio para el encabezado de la carta (branding + contacto)
  const negocioCarta = useMemo(() => {
    const b = rootBusiness || {};
    const props = b.props || {};
    const branding = props.branding || {};
    const contact = props.contact || {};
    const social = props.social || {};
    return {
      nombre: b.name || '',
      logo: branding.logo_url || '',
      // Color de los botones activos de Diseño de carta (con letra blanca encima): el color del negocio
      // solo si contrasta con blanco. Comercio tiene el secundario casi blanco y los botones activos
      // quedaban invisibles (usuaria 26/11/2026) → se prueba el primario y, si tampoco, el marrón base.
      ink: [branding.secondary, branding.primary].find(contrastaConBlanco) || '#2a2320',
      telefono: contact.phone || '',
      web: contact.web || '',
      instagram: social.instagram || '',
      wifiNombre: props.wifi?.nombre || props.wifiNombre || '',
      wifiClave: props.wifi?.clave || props.wifiClave || '',
    };
  }, [rootBusiness]);

  const discIds = useMemo(() => {
    const s = new Set();
    if (!discGroup) return s;
    for (const art of getGroupItemsRaw(discGroup)) {
      const id = getArtId(art);
      if (id != null) s.add(id);
    }
    return s;
  }, [discGroup]);

  const [localDiscIds, setLocalDiscIds] = useState(() => new Set());
  const effectiveDiscIds = useMemo(() => {
    if (discIds.size > 0) return discIds;
    return localDiscIds;
  }, [discIds, localDiscIds]);

  // Top 20 (Diego 11/11: volvió al Top 20 después de probar el 80/20): los 20 artículos que
  // más facturaron en el período elegido arriba, sin discontinuados. Se calcula además la
  // letra A/B/C de cada artículo (A = hasta el 80 % del ingreso, B = 80–95 %, C = último 5 %)
  // y la curva acumulada que muestra el panel lateral.
  const rankingVentas = useMemo(() => {
    const pares = [];
    let total = 0;
    if (ventasMap && ventasMap.size) {
      // ventasMap trae cada artículo con clave numérica Y de texto — solo las numéricas.
      ventasMap.forEach((v, k) => {
        if (typeof k !== 'number') return;
        const amount = Number(v?.amount) || 0;
        if (amount <= 0) return;
        total += amount;
        if (!effectiveDiscIds.has(k)) pares.push([k, amount]);
      });
      // Las ventas sin artículo (id 0 de MaxiRest) también cuentan en el total (Diego 10/11).
      total += Number(ventasMap.get?.('__sinArticulo')?.amount) || 0;
    }
    pares.sort((a, b) => b[1] - a[1]);
    const abc = new Map();
    const acumulado = new Map();   // id → % acumulado del ingreso hasta ese artículo
    const curva = [];               // % acumulado por puesto (para el gráfico)
    let cum = 0;
    let nC = 0;
    for (const [id, amt] of pares) {
      const antes = total > 0 ? (cum / total) * 100 : 0;
      cum += amt;
      const pct = total > 0 ? (cum / total) * 100 : 0;
      const letra = antes < 80 ? 'A' : antes < 95 ? 'B' : 'C';
      if (letra === 'C') nC++;
      abc.set(id, letra);
      acumulado.set(id, pct);
      curva.push(pct);
    }
    const cuantosPara = (meta) => {
      const i = curva.findIndex((p) => p >= meta - 1e-9);
      return i >= 0 ? i + 1 : curva.length;
    };
    return { pares, total, abc, acumulado, curva, n50: cuantosPara(50), nUltimo5: nC, cuantosPara };
  }, [ventasMap, effectiveDiscIds]);

  const top20Ids = useMemo(
    () => new Set(rankingVentas.pares.slice(0, 20).map(([id]) => id)),
    [rankingVentas]);

  // «Venden poco» (Diego 11/11): los de letra C = suman el último 5 % del ingreso.
  // Solo los que vendieron en el período (pares ya excluye los que están en 0 y los discontinuados).
  const vendenPocoIds = useMemo(() => {
    const s = new Set();
    rankingVentas.abc.forEach((letra, id) => { if (letra === 'C') s.add(id); });
    return s;
  }, [rankingVentas]);

  // Números del panel lateral del Top 20. El % se calcula sobre los artículos que
  // VENDIERON en el período (los que están en 0 no cuentan, Diego 11/11).
  const resumenTop20 = useMemo(() => {
    const n = top20Ids.size;
    const monto = rankingVentas.pares.slice(0, n).reduce((acc, [, a]) => acc + a, 0);
    const conVentas = rankingVentas.pares.length;
    return {
      n,
      monto,
      pctIngreso: rankingVentas.total > 0 ? (monto / rankingVentas.total) * 100 : 0,
      conVentas,
      pctConVentas: conVentas > 0 ? (n / conVentas) * 100 : 0,
      n50: rankingVentas.n50,
      nUltimo5: rankingVentas.nUltimo5,
      curva: rankingVentas.curva,
    };
  }, [top20Ids, rankingVentas]);

  // «A revisar» (Diego 30/11, #167): artículos con la receta o el costo sospechoso. Mismo costo que la
  // tabla (receta ÷ porciones; si no tiene receta, el costo del POS) y mismo precio (el de la lista de la
  // sucursal elegida, si hay). Sin discontinuados. id → motivo ('supera' | 'alto' | 'sinCosto').
  // «Sin ventas en más de 90 días» (Diego 14/12/2026): lo vendido en los últimos 90 días, sin importar el
  // período elegido arriba, y las altas recientes (las de menos de 90 días no cuentan: no tuvieron tiempo).
  // Sin ninguna venta en esos 90 días (negocio nuevo o sin POS) no se marca nada.
  const [ventas90, setVentas90] = useState(null); // { vendidos: Set, recientes: Set }
  useEffect(() => {
    if (!activeBizId) { setVentas90(null); return; }
    let cancel = false;
    const hoy = new Date();
    const desde = new Date(hoy.getTime() - DIAS_SIN_VENTAS * 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    const h = { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(activeBizId) } };
    Promise.all([
      fetch(`${BASE}/businesses/${activeBizId}/sales/summary?from=${iso(desde)}&to=${iso(hoy)}`, h).then((r) => (r.ok ? r.json() : null)),
      fetch(`${BASE}/businesses/${activeBizId}/nuevos`, h).then((r) => (r.ok ? r.json() : null)),
    ]).then(([v, n]) => {
      if (cancel) return;
      const filas = Array.isArray(v) ? v : (Array.isArray(v?.items) ? v.items : []);
      const vendidos = new Set();
      for (const r of filas) {
        const id = Number(r.article_id ?? r.articuloId ?? r.articulo_id ?? r.id);
        // Las salidas de stock sin venta (stock_qty) también cuentan: el artículo se mueve (combos, consumo).
        if (Number.isFinite(id) && id !== 0 && ((Number(r.total_qty ?? r.qty) || 0) > 0 || (Number(r.total_amount ?? r.amount) || 0) > 0 || (Number(r.stock_qty) || 0) > 0)) vendidos.add(id);
      }
      const recientes = new Set((n?.articulos || [])
        .filter((x) => new Date(x.alta).getTime() > desde.getTime()).map((x) => Number(x.id)));
      setVentas90({ vendidos, recientes });
    }).catch(() => { if (!cancel) setVentas90(null); });
    return () => { cancel = true; };
  }, [activeBizId]);

  const aRevisar = useMemo(() => {
    const m = new Map();
    const conHistoria = ventas90 && ventas90.vendidos.size > 0;
    for (const [id, meta] of metaById) {
      if (effectiveDiscIds.has(id)) continue;
      if (conHistoria && !ventas90.vendidos.has(id) && !ventas90.recientes.has(id)) { m.set(id, 'sinVentas'); continue; }
      const rec = recetasCostosVista[String(id)] || recetasCostosVista[id];
      const costo = rec && Number(rec.costoTotal) > 0
        ? (Number(rec.porciones) > 1 ? rec.costoTotal / rec.porciones : Number(rec.costoTotal))
        : meta.costo;
      const pSucursal = Number(preciosSucursal?.precios?.[String(id)]) || 0;
      const precio = pSucursal > 0 ? pSucursal : meta.precio;
      const vendio = (Number(ventasMap?.get?.(id)?.amount) || 0) > 0;
      const motivo = motivoARevisar({ costo, precio, vendio });
      if (motivo) m.set(id, motivo);
    }
    return m;
  }, [metaById, effectiveDiscIds, recetasCostosVista, preciosSucursal, ventasMap, ventas90]);
  const aRevisarIds = useMemo(() => new Set(aRevisar.keys()), [aRevisar]);
  // Celular, «A revisar»: motivo elegido en el desplegable (null = todos). Diego 15/12/2026.
  const [motivoRevisar, setMotivoRevisar] = useState(null);
  const resumenARevisar = useMemo(() => {
    const porMotivo = { sinVentas: 0, supera: 0, alto: 0, sinCosto: 0 };
    let montoSinCosto = 0;
    for (const [id, mot] of aRevisar) {
      porMotivo[mot] += 1;
      if (mot === 'sinCosto') montoSinCosto += Number(ventasMap?.get?.(id)?.amount) || 0;
    }
    return { n: aRevisar.size, porMotivo, montoSinCosto, pctSinCosto: rankingVentas.total > 0 ? (montoSinCosto / rankingVentas.total) * 100 : 0 };
  }, [aRevisar, ventasMap, rankingVentas]);

  // Números del panel lateral de «Venden poco».
  const resumenVendenPoco = useMemo(() => {
    let monto = 0;
    for (const [id, a] of rankingVentas.pares) if (vendenPocoIds.has(id)) monto += a;
    return {
      n: vendenPocoIds.size,
      monto,
      pctIngreso: rankingVentas.total > 0 ? (monto / rankingVentas.total) * 100 : 0,
      conVentas: rankingVentas.pares.length,
    };
  }, [vendenPocoIds, rankingVentas]);

  // Modo organización: el principal solo tiene Sin Agrupacion/Discontinuados
  // y hay subnegocios creados (created_from === 'from_group')

  // ── Estado del switch tabla ↔ carta ──
  // Vista Diseño: vive en la URL (?vista=diseno) para que el desplegable
  // "Menú ▾" del header la pueda abrir desde cualquier pantalla.
  const locationMenu = useLocation();
  const vistaCarta = new URLSearchParams(locationMenu.search).get('vista') === 'diseno';
  const setVistaCarta = useCallback((v) => {
    navigate(v ? `${locationMenu.pathname}?vista=diseno` : locationMenu.pathname);
  }, [navigate, locationMenu.pathname]);

  // Aplana el árbol real de artículos al shape que consume la carta.
  // Cada artículo lleva su agrupación real (si pertenece a alguna) para el modo "por agrupación".
  const articulosParaCarta = useMemo(() => {
    // 1) Mapa articuloId -> nombre de agrupación (de las agrupaciones reales)
    const agrupDeArticulo = new Map();
    for (const g of agrupacionesRich || []) {
      if (esTodoGroup(g) || isDiscontinuadosGroup(g) || esTop20Group(g)) continue;
      for (const a of (g.articulos || [])) {
        const id = Number(a?.id ?? a?.article_id);
        if (Number.isFinite(id) && !agrupDeArticulo.has(id)) {
          agrupDeArticulo.set(id, g.nombre);
        }
      }
    }
    // 2) Aplanar categorias (árbol) a lista de artículos
    const out = [];
    for (const sub of categorias || []) {
      for (const cat of (sub.categorias || [])) {
        for (const a of (cat.articulos || [])) {
          const id = getArtId(a);
          if (id == null) continue;
          if (effectiveDiscIds.has(id)) continue; // no mostramos discontinuados en la carta
          // Si el artículo tiene "Nuevo precio" cargado (precioManual, la misma
          // columna que ve la Tabla), la carta debe mostrar ESE precio, no el
          // vigente — es el precio que se va a usar apenas se aplique.
          const precioManual = priceConfig?.byArticle?.[String(id)]?.precioManual;
          const precioEfectivo = precioManual != null && precioManual !== ''
            ? Number(precioManual)
            : Number(a.precio ?? 0);
          out.push({
            id,
            nombre: String(a.nombre ?? a.descripcion ?? '').trim(),
            precio: precioEfectivo,
            // En la UI, el "rubro" (sección grande) es el subrubro; la sub es la categoria.
            rubro: String(a.subrubro ?? sub.subrubro ?? '').trim(),
            sub: String(a.categoria ?? cat.categoria ?? '').trim(),
            agrupacion: agrupDeArticulo.get(id) || '',
            descripcion: a.descripcion || '',
            // true = la descripción viene tal cual de MaxiRest (no hay una
            // propia de Lazarillo): Vista Diseño la puede ocultar con su switch.
            descripcionMaxi: !a.descripcion_propia && !!a.descripcion_original,
          });
        }
      }
    }
    return out;
  }, [categorias, agrupacionesRich, effectiveDiscIds, priceConfig]);

  // Mapa nombre-agrupación → id, para que la carta resuelva el viewMode de cada
  // sección (los bloques por rubro/sub leen la misma preferencia que la tabla).
  const agrupIdByNombre = useMemo(() => {
    const m = {};
    for (const g of agrupacionesRich || []) {
      if (g?.nombre) m[String(g.nombre)] = Number(g.id);
    }
    return m;
  }, [agrupacionesRich]);

  const articuloIds = useMemo(
    () =>
      (agrupacionSeleccionada?.articulos || [])
        .map((a) => Number(a?.id ?? a?.articuloId))
        .filter(Number.isFinite),
    [agrupacionSeleccionada]
  );

  const ventasMapFiltrado = useMemo(() => {
    if (!agrupacionSeleccionada?.id) return ventasMap;
    const s = new Set(articuloIds);
    const out = new Map();
    ventasMap.forEach((v, k) => {
      if (s.has(Number(k))) out.set(Number(k), v);
    });
    return out;
  }, [ventasMap, agrupacionSeleccionada, articuloIds]);

  const getAmountForId = useCallback((id) => {
    const k = Number(id);
    if (!Number.isFinite(k) || k <= 0) return 0;

    try {
      const { qty, amount } = getVentasFromMap(ventasMap, k);
      if (Number.isFinite(Number(amount)) && Number(amount) !== 0) {
        return Number(amount);
      }
      const precio = metaById.get(k)?.precio ?? 0;
      return Number(qty || 0) * Number(precio || 0);
    } catch (e) {
      return 0;
    }
  }, [ventasMap, metaById]);

  const getQtyForId = useCallback(
    (id) => {
      const k = Number(id);
      if (!Number.isFinite(k) || k <= 0) return 0;
      const { qty } = getVentasFromMap(ventasMap, k);
      return Number(qty || 0);
    },
    [ventasMap]
  );

  const getGroupQty = useCallback(
    (g) => {
      const todoId = todoInfo?.todoGroupId ? Number(todoInfo.todoGroupId) : null;
      const esGrupoTodo = todoId && Number(g?.id) === todoId;

      if (esGrupoTodo) {
        const ids = todoInfo?.todoIds instanceof Set ? todoInfo.todoIds : new Set();
        let total = 0;
        for (const id of ids) total += getQtyForId(Number(id));
        return total;
      }

      const items = getGroupItemsRaw(g);
      if (!items.length) return 0;
      let total = 0;
      for (const a of items) {
        const id = Number(a?.id ?? a?.articuloId);
        total += getQtyForId(id);
      }
      return total;
    },
    [getQtyForId, todoInfo?.todoGroupId, todoInfo?.todoIds]
  );

  const getGroupAmount = useCallback(
    (g) => {
      // Si es el grupo TODO/Sin Agrupación, sumar solo los IDs realmente huérfanos
      const todoId = todoInfo?.todoGroupId ? Number(todoInfo.todoGroupId) : null;
      const esGrupoTodo = todoId && Number(g?.id) === todoId;

      if (esGrupoTodo) {
        const ids = todoInfo?.todoIds instanceof Set ? todoInfo.todoIds : new Set();
        let total = 0;
        for (const id of ids) {
          const amt = getAmountForId(Number(id));
          if (amt > 0) console.log('  → ID', id, '= $', amt);
          total += amt;
        }
        return Number(total || 0);
      }
    },
    [getAmountForId, todoInfo?.todoGroupId]
  );

  const agrupacionesOrdenadas = useMemo(() => {
    const list = Array.isArray(agrupacionesRich) ? [...agrupacionesRich] : [];

    const todoId = todoInfo?.todoGroupId ? Number(todoInfo.todoGroupId) : null;

    return list.sort((a, b) => {
      const ida = Number(a.id);
      const idb = Number(b.id);

      const isTodoA = todoId && ida === todoId;
      const isTodoB = todoId && idb === todoId;
      if (isTodoA && !isTodoB) return -1;
      if (!isTodoA && isTodoB) return 1;

      const discA = isDiscontinuadosGroup(a);
      const discB = isDiscontinuadosGroup(b);
      if (discA && !discB) return 1;
      if (!discA && discB) return -1;

      const ma = getGroupAmount(a);
      const mb = getGroupAmount(b);
      if (mb !== ma) return mb - ma;

      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    });
  }, [agrupacionesRich, todoInfo?.todoGroupId, getGroupAmount]);

  useEffect(() => {
    if (!agrupacionSeleccionada) return;
    const enriched = (agrupacionesRich || []).find(
      g => Number(g.id) === Number(agrupacionSeleccionada.id)
    );
    if (enriched) setAgrupacionSeleccionada(enriched);
  }, [agrupacionesRich]);

  useEffect(() => {
    if (!periodo?.from || !periodo?.to) return;
    setSyncVersion((v) => v + 1);
  }, [periodo?.from, periodo?.to]);


  const handleTotalResolved = useCallback((id, total) => {
    const key = Number(id);
    if (!Number.isFinite(key) || key <= 0) return;

    const qty = Number(total?.qty ?? total?.total ?? 0);
    const amount = Number(
      total?.amount ??
      total?.calcAmount ??
      total?.total_amount ??
      total?.totalAmount ??
      0
    );

    const qtyOk = Number.isFinite(qty) ? qty : 0;
    const amountOk = Number.isFinite(amount) ? amount : 0;

    if (qtyOk === 0 && amountOk === 0) return;

    setVentasOverrides(prev => {
      const next = new Map(prev);
      const prevVal = next.get(key) || {};
      if ((prevVal.qty ?? 0) === qtyOk && (prevVal.amount ?? 0) === amountOk) return prev;

      next.set(key, { ...prevVal, qty: qtyOk, amount: amountOk });
      return next;
    });
  }, []);


  const [jumpToId, setJumpToId] = useState(null);
  const [selectedArticleId, setSelectedArticleId] = useState(null);
  const pendingJumpRef = useRef(null);
  const jumpTriesRef = useRef(0);

  const tryJumpNow = useCallback((id) => {
    const container = document.getElementById('tabla-scroll');
    const row = document.querySelector(`[data-article-id="${id}"]`);
    if (!container || !row) return false;
    const top = row.offsetTop - container.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    row.classList.add('highlight-jump');
    setTimeout(() => row.classList.remove('highlight-jump'), 1400);
    return true;
  }, []);

  const scheduleJump = useCallback((id) => {
    pendingJumpRef.current = Number(id);
    jumpTriesRef.current = 0;
  }, []);

  const allIds = useMemo(() => {
    const out = [];
    for (const sub of categorias || []) {
      for (const cat of sub.categorias || []) {
        for (const a of cat.articulos || []) {
          const id = getArtId(a);
          if (id != null) out.push(id);
        }
      }
    }
    return out;
  }, [categorias]);

  const idsAsignados = useMemo(() => {
    const s = new Set();

    (agrupaciones || [])
      .filter(g => !isRealTodoGroup(g, todoInfo?.todoGroupId))
      .forEach(g => getGroupItemsRaw(g).forEach(a => {
        const id = getArtId(a);
        if (id != null) s.add(id);
      }));

    return s;
  }, [agrupaciones, todoInfo?.todoGroupId]);

  const todoIdsFromTree = useMemo(() => {
    const s = new Set();
    for (const id of allIds) {
      if (!idsAsignados.has(id)) {
        s.add(id);
      }
    }
    return s;
  }, [allIds, idsAsignados]);

  // Artículos cuya receta es una promo (para el resumen de la agrupación Promociones)
  const [promoIdsResumen, setPromoIdsResumen] = useState(() => new Set());
  const [promoIdsTick, setPromoIdsTick] = useState(0);
  useEffect(() => {
    if (!activeBizId) { setPromoIdsResumen(new Set()); return; }
    let cancel = false;
    RecetasAPI.getPromoIds(Number(activeBizId))
      .then(r => { if (!cancel) setPromoIdsResumen(new Set((r?.ids || []).map(Number))); })
      .catch(() => { });
    return () => { cancel = true; };
  }, [activeBizId, promoIdsTick]);

  // «Nuevos» (Diego 07/12/2026): los últimos dados de alta, sin la carga inicial. La lista la arma el
  // servidor (40, del más nuevo al más viejo); acá se queda con los primeros 10 que este negocio ve.
  const [nuevosRaw, setNuevosRaw] = useState([]);
  useEffect(() => {
    if (!activeBizId) { setNuevosRaw([]); return; }
    let cancel = false;
    fetch(`${BASE}/businesses/${activeBizId}/nuevos`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(activeBizId) },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancel) setNuevosRaw(Array.isArray(d?.articulos) ? d.articulos : []); })
      .catch(() => { });
    return () => { cancel = true; };
  }, [activeBizId, promoIdsTick]);
  // id → fecha de alta, en orden (del más nuevo al más viejo).
  const altasNuevos = useMemo(() => {
    const m = new Map();
    for (const r of nuevosRaw) {
      const id = Number(r?.id);
      if (!metaById.has(id) || effectiveDiscIds.has(id)) continue;
      m.set(id, r.alta);
      if (m.size >= NUEVOS_CANTIDAD) break;
    }
    return m;
  }, [nuevosRaw, metaById, effectiveDiscIds]);
  const nuevosIds = useMemo(() => new Set(altasNuevos.keys()), [altasNuevos]);
  const resumenNuevos = useMemo(() => {
    let sinReceta = 0;
    for (const id of altasNuevos.keys()) {
      const rec = recetasCostosVista[String(id)] || recetasCostosVista[id];
      if (!(rec && Number(rec.costoTotal) > 0)) sinReceta += 1;
    }
    return { n: altasNuevos.size, sinReceta };
  }, [altasNuevos, recetasCostosVista]);
  useEffect(() => {
    const h = () => setPromoIdsTick(t => t + 1);
    window.addEventListener('articulos:updated', h);
    window.addEventListener('receta:saved', h);
    return () => { window.removeEventListener('articulos:updated', h); window.removeEventListener('receta:saved', h); };
  }, []);

  const visibleIds = useMemo(() => {
    const sel = agrupacionSeleccionada;
    if (!sel) return null;

    // Promociones es un RESUMEN (Diego 11/11): muestra todas las promos estén donde estén
    // (receta con componentes = es_promo), más lo que ya viva en esa agrupación.
    if (esPromoGroup(sel)) {
      const s = new Set();
      const selFresh = (agrupaciones || []).find(g => Number(g.id) === Number(sel.id)) || sel;
      for (const a of getGroupItemsRaw(selFresh)) {
        const id = getArtId(a);
        if (id != null && !discIds.has(id)) s.add(id);
      }
      for (const id of promoIdsResumen) if (!discIds.has(id)) s.add(id);
      return s;
    }

    if (esTop20Group(sel)) {
      return top20Ids;
    }

    if (esVendenPocoGroup(sel)) {
      return vendenPocoIds;
    }

    if (esARevisarGroup(sel)) {
      // Celular: si eligió un motivo, solo esos.
      if (motivoRevisar) return new Set([...aRevisar].filter(([, m]) => m === motivoRevisar).map(([id]) => id));
      return aRevisarIds;
    }

    if (esNuevosGroup(sel)) {
      return nuevosIds;
    }

    if (isDiscontinuadosGroup(sel)) {
      return discIds;
    }

    const todoId = todoInfo?.todoGroupId;

    // Staff (usuaria 27/11/2026: «cargaron y desaparecieron»): para el staff «Todo» es TODO lo que puede ver.
    // El servidor ya le manda solo lo de sus áreas (o todo, si es jefe de cocina); para el resto «Todo» es
    // «sin agrupación», y en un negocio con todo agrupado eso daba vacío.
    if (isStaff && (isRealTodoGroup(sel, todoId) || esTodoGroupByName(sel))) return null;

    if (isRealTodoGroup(sel, todoId) || esTodoGroupByName(sel)) {
      const countFromBackend = todoInfo?.idsSinAgrupCount ?? -1;
      if (countFromBackend === 0) return new Set();

      const base =
        (todoInfo?.todoIds && todoInfo.todoIds.size)
          ? todoInfo.todoIds
          : todoIdsFromTree;

      const out = new Set();
      for (const id of base) {
        const n = Number(id);
        // n !== 0 — acepta negativos (artículos manuales)
        if (!Number.isFinite(n) || n === 0) continue;
        if (discIds.has(n)) continue;
        out.add(n);
      }
      return out;
    }

    const s = new Set();
    const selFresh = (agrupaciones || []).find(g => Number(g.id) === Number(sel.id)) || sel;
    const items = getGroupItemsRaw(selFresh);
    for (const a of items) {
      const id = getArtId(a);
      if (id == null) continue;
      if (discIds.has(id)) continue;
      s.add(id);
    }
    return s;
  }, [agrupacionSeleccionada, agrupaciones, todoInfo, todoIdsFromTree, discIds, top20Ids, vendenPocoIds, aRevisarIds, aRevisar, motivoRevisar, nuevosIds, promoIdsResumen, isStaff]);

  // Si hay lista activa en el sidebar → usar esos IDs como filtro
  const effectiveVisibleIds = useMemo(() => {
    if (activeListId && activeListItems instanceof Set && activeListItems.size > 0) {
      return activeListItems;
    }
    return visibleIds;
  }, [activeListId, activeListItems, visibleIds]);

  const focusArticle = useCallback(
    (rawId, preferGroupId = null) => {
      const id = Number(rawId);
      // id !== 0 — acepta negativos (artículos manuales)
      if (!Number.isFinite(id) || id === 0) return;

      const alreadyVisible = !visibleIds || visibleIds.has(id);

      const groupsSet = agIndex.byArticleId.get(id) || new Set();
      const allGroups = agrupacionesRich || [];

      let targetGroupId = null;

      if (preferGroupId != null) {
        const prefNum = Number(preferGroupId);
        if (Number.isFinite(prefNum)) {
          const exists = allGroups.some(g => Number(g.id) === prefNum);
          if (exists) {
            targetGroupId = prefNum;
          }
        }
      }

      const normN = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
      const esGlobalGroup = (gid) => {
        const g = allGroups.find(x => Number(x.id) === Number(gid));
        const n = normN(g?.nombre);
        return n === 'sin agrupacion' || n === 'discontinuados' || n === 'descontinuados';
      };

      // En focusArticle, reemplazar el bloque de resolución de targetGroupId:

      if (!targetGroupId) {
        if (groupsSet.size > 0) {
          let discGroupId = null;
          let todoGroupIdFound = null;
          let promoGroupIdFound = null;
          let realGroupId = null;

          for (const gid of groupsSet) {
            const n = Number(gid);
            if (!Number.isFinite(n)) continue;
            const g = allGroups.find(x => Number(x.id) === n);
            const nombre = normN(g?.nombre || '');
            if (nombre === 'discontinuados' || nombre === 'descontinuados') {
              discGroupId = n;
            } else if (nombre === 'sin agrupacion') {
              todoGroupIdFound = n;
            } else if (nombre === 'promociones') {
              // Un artículo que es componente de una promo sigue viviendo en su
              // agrupación de origen — buscar SU nombre debe llevar ahí, no a
              // Promociones (para eso se busca el nombre de la promo).
              promoGroupIdFound = n;
            } else {
              realGroupId = n; // guardar pero no romper el loop
            }
          }

          // Discontinuados tiene MÁXIMA prioridad; Promociones queda como
          // último recurso, debajo incluso de "Sin agrupación".
          targetGroupId = discGroupId ?? realGroupId ?? todoGroupIdFound ?? promoGroupIdFound ?? Number([...groupsSet][0]);
        } else if (alreadyVisible) {
          targetGroupId = agrupacionSeleccionada?.id ?? null;
        } else if (Number.isFinite(Number(todoInfo?.todoGroupId))) {
          targetGroupId = Number(todoInfo.todoGroupId);
        }
      }

      if (
        targetGroupId &&
        (!agrupacionSeleccionada || Number(agrupacionSeleccionada.id) !== Number(targetGroupId))
      ) {
        const targetGroup =
          allGroups.find(g => Number(g.id) === Number(targetGroupId)) ||
          { id: targetGroupId, nombre: 'TODO', articulos: [] };

        try { markManualPick(); } catch { }

        setAgrupacionSeleccionada(targetGroup);
        setCategoriaSeleccionada(null);
        setFiltroBusqueda('');
      }

      // Si hay un rubro elegido en la barra lateral y el artículo no está en él, se suelta el
      // rubro: si no, la tabla filtrada nunca muestra el artículo y el salto no llega
      // (Diego 12/11/2026). Si el artículo cambia de agrupación, el rubro ya se suelta abajo.
      if (categoriaSeleccionada && !(categoriaSeleccionada.categorias || [])
        .some((c) => (c.articulos || []).some((a) => Number(a?.article_id ?? a?.articulo_id ?? a?.articuloId ?? a?.id) === id))) {
        setCategoriaSeleccionada(null);
      }

      setSelectedArticleId(id);
      // Pasar siempre por null antes de volver a poner el mismo id: si ya
      // estábamos en ese artículo (buscarlo de nuevo, típico con un
      // componente de promo al que se vuelve seguido), setJumpToId(id) con
      // el mismo valor que ya tenía es un no-op para React — el salto/resalte
      // nunca se disparaba una segunda vez. Forzar el ciclo null→id
      // garantiza un cambio real de estado cada vez.
      setJumpToId(null);
      requestAnimationFrame(() => setJumpToId(id));
      scheduleJump(id);

      setTimeout(() => {
        setJumpToId(null);
      }, 800);
    },
    [
      visibleIds,
      agIndex,
      todoInfo?.todoGroupId,
      agrupacionSeleccionada,
      categoriaSeleccionada,
      agrupacionesRich,
      markManualPick,
      setAgrupacionSeleccionada,
      setCategoriaSeleccionada,
      setFiltroBusqueda,
      scheduleJump,
    ]
  );

  // Celular (Diego 14/12/2026): deslizar una fila la discontinúa al toque; abajo queda «Deshacer» unos
  // segundos (y el aviso en la campanita, que también deshace). Misma lógica que «Discontinuar» del ⋮.
  const [deshacer, setDeshacer] = useState(null); // { texto, detail }
  const discontinuarRapido = useCallback(async (rawId, nombre) => {
    const id = Number(rawId);
    if (!Number.isFinite(id) || id === 0) return;
    const rootBizId = rootBusiness?.id ? Number(rootBusiness.id) : Number(activeBizId);
    const nom = nombre || metaById.get(id)?.nombre || `#${id}`;
    // Su agrupación real (no las vistas, Sin agrupación ni Discontinuados): ahí vuelve si se deshace.
    const origen = (agrupacionesRich || []).find((g) => Number(g?.id) > 0
      && !esTodoGroup(g) && !isDiscontinuadosGroup(g) && !esTop20Group(g)
      && getGroupItemsRaw(g).some((a) => getArtId(a) === id)) || null;
    try {
      let discId = discGroup?.id ? Number(discGroup.id) : null;
      if (!discId) {
        const res = await httpBiz('/agrupaciones/create-or-move', { method: 'POST', body: { nombre: 'Discontinuados', ids: [id] } }, activeBizId);
        discId = res?.id ? Number(res.id) : null;
      } else {
        await httpBiz(`/agrupaciones/${discId}/articulos`, {
          method: 'PUT',
          body: { articulos: [{ id, fromGroupId: origen ? Number(origen.id) : null, fromGroupName: origen?.nombre ?? null, fromBizId: Number(activeBizId) || null }] },
        }, rootBizId);
      }
      if (origen) {
        try {
          await httpBiz(`/agrupaciones/${origen.id}/articulos`, { method: 'DELETE', body: { ids: [id] } }, activeBizId);
        } catch (e) { console.warn('[discontinuar rápido] no se pudo quitar del origen:', e.message); }
      }
      if (discId) {
        mutateGroups({ type: 'append', groupId: discId, articulos: [{ id }], baseById: metaById });
        if (origen) mutateGroups({ type: 'remove', groupId: Number(origen.id), ids: [id] });
      }
      const payload = {
        ids: [id],
        discontinuadosGroupId: Number(discId),
        undo: { payload: { prev: {
          fromGroupId: origen ? Number(origen.id) : null, fromBizId: Number(activeBizId) || null,
          fromGroupName: origen?.nombre ?? null, discontinuadosGroupId: Number(discId), wasInDiscontinuados: false,
        } } },
      };
      emitUiAction({
        businessId: Number(activeBizId), createdAt: new Date().toISOString(),
        kind: 'discontinue', scope: 'articulo',
        title: `⛔ ${nom} discontinuado`, message: `"${nom}" → Discontinuados.`, payload,
      });
      setDeshacer({ texto: `Discontinuado: ${nom}`, detail: { kind: 'discontinue', scope: 'articulo', payload } });
    } catch (e) {
      console.error('[discontinuar rápido]', e);
      showMiss('No se pudo discontinuar');
      refetchAgrupaciones().catch(() => { });
    }
  }, [rootBusiness, activeBizId, metaById, agrupacionesRich, discGroup, mutateGroups, showMiss, refetchAgrupaciones]);

  // Lo que reciben las listas del celular: no en Discontinuados (ya lo están) ni para el staff.
  const deslizarCel = useMemo(() => (isStaff || isDiscontinuadosGroup(agrupacionSeleccionada) ? null : {
    onDeslizar: (key, nombre) => discontinuarRapido(Number(key), nombre),
    texto: 'Discontinuar', color: '#dc2626', ayuda: 'Deslizá un artículo a un costado para discontinuarlo.',
  }), [isStaff, agrupacionSeleccionada, discontinuarRapido]);

  const handleDiscontinuadoChange = useCallback(
    async (rawId, isNowDiscontinuado, opts = {}) => {
      const id = Number(rawId);
      if (!Number.isFinite(id) || id === 0) return;

      try {
        await refetchAgrupaciones();
      } catch (e) {
        console.error('Error refrescando agrupaciones:', e);
      }

      // 🆕 Al reactivar: avisar a TablaArticulos para que saque el id de su Set local
      // `excludedIds` (sino el artículo queda excluido silenciosamente hasta F5)
      if (!isNowDiscontinuado) {
        try {
          window.dispatchEvent(new CustomEvent('articulos:include-back', { detail: { ids: [id] } }));
        } catch { /* */ }
      }

      if (isNowDiscontinuado) {
        showMiss(`Artículo discontinuado correctamente`);
      } else {
        showMiss(`Artículo reactivado correctamente`);
      }
    },
    [refetchAgrupaciones, showMiss]
  );

  useEffect(() => {
    const onUndo = async (ui) => {
      const kind = ui.detail.kind;
      const scope = ui.detail.scope;
      const payload = ui.detail.payload || {};

      if (kind !== 'discontinue' || scope !== 'articulo') return;

      const ids = payload?.ids || [];
      const prev = payload?.undo?.payload?.prev || {};
      const wasInDiscontinuados = prev.wasInDiscontinuados === true;
      const discontinuadosGroupId = Number(prev.discontinuadosGroupId);
      const fromGroupId = Number(prev.fromGroupId);

      // ✅ Los grupos de Discontinuados y los originales viven en el principal
      // Usar el rootBusinessId para las llamadas HTTP del UNDO
      const rootBizId = rootBusiness?.id ? Number(rootBusiness.id) : null;

      if (!ids.length) {
        showMiss('No hay artículos para deshacer');
        return;
      }

      try {
        if (wasInDiscontinuados) {
          if (!Number.isFinite(discontinuadosGroupId) || discontinuadosGroupId <= 0) {
            showMiss('No se encontró el grupo Discontinuados');
            return;
          }

          await httpBiz(`/agrupaciones/${discontinuadosGroupId}/articulos`, {
            method: 'PUT',
            body: { ids },
          }, rootBizId);

          mutateGroups({
            type: 'append',
            groupId: discontinuadosGroupId,
            articulos: ids.map(id => ({ id })),
            baseById: metaById,
          });

          const label = ids.length === 1 ? 'Artículo devuelto' : `${ids.length} artículos devueltos`;
          showMiss(`${label} a Discontinuados`);

        } else {
          if (!Number.isFinite(fromGroupId) || fromGroupId <= 0) {
            for (const id of ids) {
              try {
                await httpBiz(`/agrupaciones/${discontinuadosGroupId}/articulos/${id}`, {
                  method: 'DELETE',
                }, rootBizId);
              } catch (e) {
                console.error(`Error quitando ${id} de Discontinuados:`, e);
              }
            }

            mutateGroups({
              type: 'remove',
              groupId: discontinuadosGroupId,
              ids,
            });

            const label = ids.length === 1 ? 'Artículo reactivado' : `${ids.length} artículos reactivados`;
            showMiss(label);

          } else {
            await httpBiz(`/agrupaciones/${fromGroupId}/articulos`, {
              method: 'PUT',
              body: { ids },
            }, rootBizId);

            for (const id of ids) {
              try {
                await httpBiz(`/agrupaciones/${discontinuadosGroupId}/articulos/${id}`, {
                  method: 'DELETE',
                }, rootBizId);
              } catch { }
            }

            mutateGroups({
              type: 'move',
              fromId: discontinuadosGroupId,
              toId: fromGroupId,
              ids,
              baseById: metaById,
            });

            const label = ids.length === 1 ? 'Artículo devuelto' : `${ids.length} artículos devueltos`;
            showMiss(`${label} a su grupo original`);
          }
        }

        // ✅ Refetch diferido: dar tiempo a la escritura en backend antes de recargar
        // El estado ya se actualizó optimistamente con mutateGroups arriba
        setTimeout(() => { refetchAgrupaciones().catch(() => { }); }, 1200);

      } catch (error) {
        console.error('[UNDO discontinue] Error:', error);
        showMiss('Error al deshacer: ' + error.message);
      }
    };

    window.addEventListener('ui:undo', onUndo);
    return () => window.removeEventListener('ui:undo', onUndo);
  }, [
    activeBizId,
    showMiss,
    refetchAgrupaciones,
    mutateGroups,
    metaById,
    rootBusiness,
  ]);

  const handleDiscontinuarBloque = useCallback(
    async (idsRaw = []) => {
      const ids = (idsRaw || [])
        .map(Number)
        // n !== 0 — acepta negativos (artículos manuales)
        .filter(n => Number.isFinite(n) && n !== 0);

      if (!ids.length) return;

      if (!discGroup || !discGroup.id) {
        showAlert('No existe la agrupación "Discontinuados". Creala primero.', 'warning');
        return;
      }

      const ok = await showConfirm(
        `¿Marcar como DISCONTINUADOS ${ids.length} artículo(s) de este bloque?`
      );
      if (!ok) return;

      try {
        // Si discGroup es global (vive en el principal), usar su businessId
        const discBizId = discGroup.principal_business_id
          ? Number(discGroup.principal_business_id)
          : null;

        await httpBiz(`/agrupaciones/${discGroup.id}/articulos`, {
          method: 'PUT',
          body: { ids },
        }, discBizId);

        mutateGroups({
          type: 'append',
          groupId: Number(discGroup.id),
          articulos: ids.map(id => ({ id })),
          baseById: metaById,
        });

        showMiss(`Bloque discontinuado (${ids.length} artículo/s).`);
        // Sincronizar la carta: refrescar categorias/agrupaciones para que
        // effectiveDiscIds se actualice y el bloque desaparezca del diseño.
        window.dispatchEvent(new CustomEvent('articulos:updated'));
      } catch (e) {
        console.error('DISCONTINUAR_BLOQUE_ERROR', e);
        showAlert('No se pudo discontinuar el bloque.', 'error');
      }
    },
    [
      discGroup,
      mutateGroups,
      metaById,
      showMiss,
    ]
  );

  useEffect(() => {
    const id = Number(pendingJumpRef.current);
    // id !== 0 — acepta negativos (artículos manuales), mismo criterio que
    // visibleIds/focusArticle más arriba.
    if (!Number.isFinite(id) || id === 0) return;

    // timeoutId se reasigna en cada tick — el cleanup de abajo siempre cancela
    // el que esté pendiente en ESE momento (antes solo cancelaba el primero,
    // t0; cualquier setTimeout(tick, 80) programado después quedaba corriendo
    // "zombie" en paralelo con el de la búsqueda siguiente, y jumpTriesRef
    // nunca llegaba al tope de 25 porque se reseteaba a 1 en vez de
    // incrementarse — entre ambos bugs, dos saltos seguidos podían competir y
    // terminar en el artículo equivocado).
    let timeoutId;
    const tick = () => {
      if (tryJumpNow(id)) {
        pendingJumpRef.current = null;
        return;
      }
      jumpTriesRef.current += 1;
      if (jumpTriesRef.current > 25) {
        pendingJumpRef.current = null;
        return;
      }
      timeoutId = setTimeout(tick, 80);
    };

    timeoutId = setTimeout(tick, 40);
    return () => clearTimeout(timeoutId);
  }, [
    categorias,
    agrupacionSeleccionada,
    reloadKey,
    ventasMapFiltrado,
    tryJumpNow
  ]);

  const todoGroupId = todoInfo?.todoGroupId || null;

  const nameById = useMemo(() => {
    const m = new Map();
    (categorias || []).forEach(sub =>
      (sub.categorias || []).forEach(cat =>
        (cat.articulos || []).forEach(a => {
          const id = getArtId(a);
          if (id == null) return;
          m.set(id, String(a.nombre || '').trim());
        })
      )
    );
    return m;
  }, [categorias]);

  const catalogoPlano = useMemo(() => {
    const arr = [];
    (categorias || []).forEach(sub =>
      (sub.categorias || []).forEach(cat =>
        (cat.articulos || []).forEach(a => {
          const id = getArtId(a);
          if (id == null) return;
          arr.push({
            id,
            nombre: String(a.nombre || '').trim(),
            codigo: a?.sku || String(id),
          });
        })
      )
    );
    return arr;
  }, [categorias]);

  useEffect(() => {
    // No autoseleccionar "TODO" mientras hay una lista activa (pestaña Listas) —
    // si no, esto pisaba el agrupacionSeleccionada=null que pone onSelectList un
    // render después, resucitando el mismo filtro-intersección que se quería evitar.
    if (activeListId) return;
    const catsReady = Array.isArray(categorias) && categorias.length > 0;
    // Si hay una última agrupación guardada, esperar a restaurarla (si no,
    // se ve un instante Sin agrupación y después salta).
    if (!ultimaRestauradaRef.current && (leerUltimaAgrup(activeBizId) || leerVistaPedida())) return;
    if (!agrupacionSeleccionada && todoGroupId && catsReady) {
      setAgrupacionSeleccionada({ id: Number(todoGroupId), nombre: 'TODO', articulos: [] });
      setFiltroBusqueda('');
      setCategoriaSeleccionada(null);
    }
  }, [todoGroupId, agrupacionSeleccionada, categorias, activeListId, activeBizId]);

  // IDs que pertenecen al negocio activo.
  // orgAssignedIds = artículos asignados en agrupaciones de TODA la org (incluye otros subnegocios).
  // idsEnAgrupacionesLocales = artículos en las agrupaciones del negocio activo.
  // Un artículo pertenece a este negocio si:
  //   - está en sus agrupaciones locales, O
  //   - NO está asignado a ningún subnegocio (está en sin agrupar del principal)
  const idsNegocioActivo = useMemo(() => {
    const normNombre = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const esGlobal = (g) => {
      const n = normNombre(g?.nombre);
      return n === 'sin agrupacion' || n === 'discontinuados' || n === 'descontinuados';
    };

    const rootBizId = rootBusiness?.id ? Number(rootBusiness.id) : null;
    const isFromGroup = rootBizId && Number(activeBizId) !== rootBizId;

    const s = new Set();

    if (isFromGroup) {
      // SUBNEGOCIO: solo articulos de sus agrupaciones propias (excluye globales inyectados)
      // Lee tanto articulos JSONB como app_articles_ids
      for (const g of agrupaciones || []) {
        if (esGlobal(g)) continue;
        for (const a of getGroupItemsRaw(g)) {
          const id = getArtId(a);
          if (id != null) s.add(id);
        }
        const appIds = Array.isArray(g.app_articles_ids) ? g.app_articles_ids : [];
        for (const raw of appIds) { const n = Number(raw); if (n > 0) s.add(n); }
      }
      // Tambien incluir los de Sin Agrupacion y Discontinuados globales
      for (const g of agrupaciones || []) {
        if (!esGlobal(g)) continue;
        for (const a of getGroupItemsRaw(g)) {
          const id = getArtId(a);
          if (id != null) s.add(id);
        }
        const appIds = Array.isArray(g.app_articles_ids) ? g.app_articles_ids : [];
        for (const raw of appIds) { const n = Number(raw); if (n > 0) s.add(n); }
      }
      // UNIÓN, no "uno u otro": todoInfo.todoIds lo computa TablaArticulos con SU
      // propia lógica interna y puede quedar desactualizado para un artículo puntual
      // (no solo vacío del todo) — elegir uno de los dos descartaba por completo al
      // que solo apareciera en todoIdsFromTree (derivado del árbol, con los
      // manuales ya incluidos), aunque ese sí estuviera al día.
      for (const id of (todoInfo?.todoIds || [])) { const n = Number(id); if (n !== 0) s.add(n); }
      for (const id of todoIdsFromTree) { const n = Number(id); if (n !== 0) s.add(n); }
    } else {
      // PRINCIPAL: artículos propios = los del árbol que NO están asignados a subnegocios
      // "Asignados a subnegocios" = orgAssignedIds MENOS los que están en agrupaciones del propio principal
      if (Array.isArray(orgAssignedIds) && orgAssignedIds.length > 0) {
        // IDs en agrupaciones propias del principal (no globales)
        const enAgrupacionesPropias = new Set();
        for (const g of agrupaciones || []) {
          if (esGlobal(g)) continue;
          for (const a of getGroupItemsRaw(g)) {
            const id = getArtId(a);
            if (id != null) enAgrupacionesPropias.add(id);
          }
          const appIds = Array.isArray(g.app_articles_ids) ? g.app_articles_ids : [];
          for (const raw of appIds) { const n = Number(raw); if (n > 0) enAgrupacionesPropias.add(n); }
        }
        // Asignados a subnegocios = orgAssignedIds que NO están en las agrupaciones del principal
        const asignadosSoloASubnegocios = new Set(
          orgAssignedIds.map(Number).filter(n => n > 0 && !enAgrupacionesPropias.has(n))
        );
        for (const [id] of nameById.entries()) {
          if (!asignadosSoloASubnegocios.has(id)) s.add(id);
        }
      } else {
        // Sin org o sin datos: todos los articulos
        for (const [id] of nameById.entries()) s.add(id);
      }
    }

    return s;
  }, [agrupaciones, orgAssignedIds, todoInfo?.todoIds, todoIdsFromTree, nameById, activeBizId, rootBusiness]);

  // IDs de artículos de la agrupación seleccionada (para pasar al sidebar con el objetivo)
  const agrupacionArticuloIds = useMemo(() => {
    if (!agrupacionSeleccionada) return [];
    const ids = new Set();
    const arts = Array.isArray(agrupacionSeleccionada.articulos) ? agrupacionSeleccionada.articulos : [];
    for (const a of arts) {
      const id = Number(a?.id ?? a?.article_id ?? a);
      if (id > 0) ids.add(id);
    }
    const appIds = Array.isArray(agrupacionSeleccionada.app_articles_ids)
      ? agrupacionSeleccionada.app_articles_ids
      : [];
    for (const raw of appIds) { const n = Number(raw); if (n > 0) ids.add(n); }
    return Array.from(ids);
  }, [agrupacionSeleccionada]);

  // Opciones del buscador: todos los articulos de todas las agrupaciones del negocio activo
  const opcionesBuscador = useMemo(() => {
    const seen = new Set();
    const result = [];

    for (const g of agrupacionesRich || []) {
      for (const a of (g.articulos || [])) {
        const id = Number(a?.id);
        if (!id || seen.has(id)) continue;

        // ← CAMBIO: incluir si pertenece al negocio activo O si está en Discontinuados
        const esDiscontinuado = isDiscontinuadosGroup(g);
        if (!idsNegocioActivo.has(id) && !esDiscontinuado) continue;

        seen.add(id);
        const nombre = a?.nombre && !String(a.nombre).startsWith('#')
          ? String(a.nombre)
          : (metaById.get(id)?.nombre || nameById.get(id) || `#${id}`);
        result.push({ id, nombre, codigo: a?.sku || String(id) });
      }
    }

    // También incluir artículos de Sin Agrupación — UNIÓN de las dos fuentes (ver
    // mismo comentario en idsNegocioActivo más arriba: todoInfo.todoIds puede estar
    // desactualizado para un artículo puntual, no solo vacío).
    const sinAgrupIds = new Set([...(todoInfo?.todoIds || []), ...todoIdsFromTree]);
    for (const rawId of sinAgrupIds) {
      const id = Number(rawId);
      if (!id || seen.has(id)) continue;
      if (!idsNegocioActivo.has(id)) continue;
      seen.add(id);
      const nombre = metaById.get(id)?.nombre || nameById.get(id) || `#${id}`;
      result.push({ id, nombre, codigo: metaById.get(id)?.sku || String(id) });
    }

    return result;
  }, [agrupacionesRich, nameById, metaById, todoInfo?.todoIds, todoIdsFromTree, idsNegocioActivo]);

  // Pickup de focus pendiente cuando llegamos desde Insumos
  useEffect(() => {
    if (!activeBizId) return;
    if (!opcionesBuscador?.length) return;
    if (!agrupacionesRich?.length) return;
    try {
      const pendiente = sessionStorage.getItem('pendingFocusArticulo');
      if (!pendiente) return;
      const id = Number(pendiente);
      if (!Number.isFinite(id)) { sessionStorage.removeItem('pendingFocusArticulo'); return; }
      // Consumir el flag SOLO cuando el artículo ya está indexado en agIndex; si no,
      // focusArticle no encuentra su agrupación y cae en "sin agrupación". Dejar el flag
      // para el próximo ciclo (cuando agIndex se puble) evita ese salto en falso.
      const indexado = !!agIndex?.byArticleId && agIndex.byArticleId.has(id);
      const esOpcion = (opcionesBuscador || []).some(o => Number(o.id ?? o.value ?? o) === id);
      if (!indexado && !esOpcion) return;
      focusArticle(id);
      sessionStorage.removeItem('pendingFocusArticulo');
    } catch (e) { console.warn('[pendingFocusArticulo]', e); }
  }, [activeBizId, opcionesBuscador, agrupacionesRich, agIndex, focusArticle]);

  // Igual que el pickup de sessionStorage de arriba, pero para cuando YA estás en esta
  // página — ahí navigate('/menu') no remonta nada, así que ese efecto nunca corre.
  // Usado por el botón "Ir al artículo" de las notificaciones (NotificationsPanel.jsx).
  useEffect(() => {
    const handler = (e) => {
      const id = Number(e?.detail?.id);
      if (Number.isFinite(id)) {
        try { sessionStorage.removeItem('pendingFocusArticulo'); } catch { }
        focusArticle(id);
      }
    };
    window.addEventListener('focus:pendingArticulo', handler);
    return () => window.removeEventListener('focus:pendingArticulo', handler);
  }, [focusArticle]);

  // Buscador global: artículos + insumos
  const { rootBusiness: rootBizForSearch, organization: orgForSearch } = useOrganization();
  const activeInOrgForSearch = (orgForSearch?.businesses || []).some(
    b => String(b.id) === String(activeBizId)
  );

  const insumosBizIdForSearch = (rootBusiness?.id && (organization?.businesses || []).some(b => String(b.id) === String(activeBizId)))
    ? String(rootBusiness.id)
    : activeBizId;
  const { opciones: opcionesGlobales } = useGlobalSearchOptions(activeBizId, insumosBizIdForSearch);

  // Filtrar opciones del buscador global:
  //  - Artículos: solo los que están en agrupaciones del negocio activo
  //    (opcionesBuscador ya sale de agrupacionesRich, filtrado por negocio).
  //  - Insumos: siempre todos (globales por organización).
  const opcionesGlobalesFiltradas = useMemo(() => {
    if (!Array.isArray(opcionesGlobales)) return [];
    // Ids de artículos del negocio activo (de las agrupaciones ya filtradas)
    const idsDelNegocio = new Set((opcionesBuscador || []).map(o => Number(o.id ?? o.value ?? o)));
    return opcionesGlobales.filter(opt =>
      opt.tipo === 'insumo' ? true : idsDelNegocio.has(Number(opt.id))
    );
  }, [opcionesGlobales, opcionesBuscador]);

  const celular = useCelular();

  // ── Barra única (BarraGestion): buscador y acciones de esta página ──
  useRegistrarBarra('menu', {
    placeholder: 'Buscar artículos, insumos…',
    opciones: opcionesGlobalesFiltradas,
    value: searchText,
  }, {
    onBuscar: (v) => setSearchText(v || ''),
    onPick: (opt) => {
      const id = Number(opt?.id);
      if (!Number.isFinite(id)) return;
      setFiltroBusqueda('');
      setSearchText('');
      if (opt?.tipo === 'insumo') {
        // Cambio de página → navegar a Insumos con el id
        try { sessionStorage.setItem('pendingFocusInsumo', String(id)); } catch { }
        navigate('/insumos');
        // Si Insumos ya está montado (queda vivo), no remonta: avisarle.
        setTimeout(() => window.dispatchEvent(new CustomEvent('focus:pendingInsumo', { detail: { id } })), 60);
      } else {
        focusArticle(id);
      }
    },
    agregar: (tipo) => {
      if (tipo === 'articulo') setAgregarArticuloOpen(true);
      else if (tipo === 'loteArticulos') { setUploadArticulosMode('articulos'); setUploadArticulosOpen(true); }
      else if (tipo === 'insumo') setAgregarInsumoOpen(true);
      else if (tipo === 'loteInsumos') setUploadInsumosOpen(true);
    },
    importar: () => setUploadModalOpen(true),
  });

  // "Importar ventas" elegido desde Insumos: la barra navega hasta acá y deja
  // la acción pendiente.
  useEffect(() => {
    if (barraGestion.accionPendiente !== 'importarVentas') return;
    barraGestion.setAccionPendiente(null);
    setUploadModalOpen(true);
  }, [barraGestion.accionPendiente]); // eslint-disable-line react-hooks/exhaustive-deps

  const labelById = useMemo(() => {
    const m = new Map();
    (categorias || []).forEach(sub =>
      (sub.categorias || []).forEach(cat =>
        (cat.articulos || []).forEach(a => {
          const id = getArtId(a);
          if (id == null) return;
          m.set(id, String(a.nombre || '').trim());
        })
      )
    );
    return m;
  }, [categorias]);

  // Callbacks estables para SubBusinessCreateModal
  // Definidos con useCallback para evitar re-renders del modal que bloqueen los inputs
  const handleSubBizClose = useCallback(() => {
    setSubBizModalOpen(false);
    setGroupForSubBiz(null);
  }, []);

  const handleSubBizCreated = useCallback((newBiz) => {
    showMiss(`Sub-negocio "${newBiz.name}" creado`);
    setSubBizModalOpen(false);
    setGroupForSubBiz(prev => {
      if (prev?.id) {
        mutateGroups({ type: 'remove_group', groupId: Number(prev.id) });
      }
      return null;
    });
    refetchAgrupaciones();
  }, [showMiss, mutateGroups, refetchAgrupaciones]);

  const handleNeedOrgName = useCallback(() => {
    setOrgNameInput('');
    setOrgNameModalOpen(true);
  }, []);

  const handleGroupCreated = useCallback((nombre, id, articulos) => {
    mutateGroups({
      type: 'create',
      id: Number(id),
      nombre,
      articulos: Array.isArray(articulos) ? articulos : [],
    });
    setFiltroBusqueda('');
    setCategoriaSeleccionada(null);
  }, [mutateGroups]);

  // Editar vinculación (opción A): en vez de abrir el modal de búsqueda, entra al modo
  // selección con los miembros del grupo pre-marcados. Se agrega/quita sobre la tabla.
  const openAddMembers = useCallback((groupId) => {
    startEditLink(Number(groupId));
  }, [startEditLink]);

  const handleConfirmAddMembers = useCallback(async (articleIds) => {
    if (!addMembersModal?.groupId || !articleIds?.length) return;
    await addArticlesToLink(addMembersModal.groupId, articleIds);
    try { window.dispatchEvent(new CustomEvent('recetas:bulk-deleted')); } catch { }
  }, [addMembersModal, addArticlesToLink]);

  // Ref para leer agrupacionSeleccionada sin que sea una dep del efecto
  const agrupSelRef = useRef(agrupacionSeleccionada);
  useEffect(() => { agrupSelRef.current = agrupacionSeleccionada; }, [agrupacionSeleccionada]);

  // Guardar la agrupación que queda elegida — recién después de haber
  // restaurado la guardada (si no, la selección automática inicial la pisa).
  useEffect(() => {
    if (!ultimaRestauradaRef.current) return;
    const id = Number(agrupacionSeleccionada?.id);
    if (!Number.isFinite(id) || id <= 0) return;
    try { localStorage.setItem(ultimaAgrupKey(activeBizId), String(id)); } catch { /* sin storage */ }
  }, [agrupacionSeleccionada?.id, activeBizId]);

  // Selección inteligente: Sin Agrupación tiene prioridad AL CARGAR, luego no interrumpe
  useEffect(() => {
    // Con una lista activa (pestaña Listas), agrupacionSeleccionada=null es
    // intencional — no autoseleccionar nada por encima, mismo motivo que el
    // guard de la otra selección automática más abajo.
    if (activeListId) return;
    const todoId = todoInfo?.todoGroupId;
    const todoCount = todoInfo?.idsSinAgrupCount || 0;
    const todoEmpty = todoCount === 0;

    const catsReady = Array.isArray(categorias) && categorias.length > 0;
    const groupsReady = Array.isArray(agrupacionesRich) && agrupacionesRich.length > 0;
    if (!catsReady || !groupsReady) return;

    const currentSel = agrupSelRef.current;

    // Primera vez que están los datos: abrir la última agrupación elegida.
    if (!ultimaRestauradaRef.current) {
      ultimaRestauradaRef.current = true;
      if (leerVistaPedida() === String(A_REVISAR_ID)) {
        try { sessionStorage.removeItem('pendingAgrupacionVista'); } catch { /* sin almacenamiento */ }
        setAgrupacionSeleccionada(grupoARevisar);
        setCategoriaSeleccionada(null);
        setFiltroBusqueda('');
        return;
      }
      const ultimaId = leerUltimaAgrup(activeBizId);
      if (ultimaId) {
        const g = (agrupacionesRich || []).find((x) => Number(x?.id) === ultimaId)
          || (todoId && Number(todoId) === ultimaId ? { id: Number(todoId), nombre: 'TODO', articulos: [] } : null);
        if (g) {
          if (!currentSel || Number(currentSel.id) !== ultimaId) {
            setAgrupacionSeleccionada(g);
            setCategoriaSeleccionada(null);
            setFiltroBusqueda('');
          }
          return;
        }
      }
    }

    // Top 20 vacío (todavía no hay ventas) y ya hay artículos: se muestra "Todos" (negocio nuevo, 10/11).
    if (currentSel && esTop20Group(currentSel) && !ventasLoading && top20Ids.size === 0 && !todoEmpty && todoId) {
      setAgrupacionSeleccionada({ id: Number(todoId), nombre: 'TODO', articulos: [] });
      setCategoriaSeleccionada(null);
      setFiltroBusqueda('');
      return;
    }
    if (currentSel && (isDiscontinuadosGroup(currentSel) || esVistaVentas(currentSel))) return;

    // ── Si ya hay una agrupación real seleccionada y válida → no tocar ──
    // Esto evita que cualquier mutación que cambie agrupacionesRich fuerce
    // la navegación a Sin Agrupación mientras el usuario está trabajando.
    const selEsAgrupacionReal = currentSel &&
      !isDiscontinuadosGroup(currentSel) &&
      !esVistaVentas(currentSel) &&
      todoId && Number(currentSel.id) !== Number(todoId) &&
      (agrupacionesRich || []).some(g => Number(g.id) === Number(currentSel.id));

    if (selEsAgrupacionReal) return;

    // ── Sin Agrupación tiene artículos y no hay nada seleccionado → ir a TODO ──
    if (!todoEmpty && todoId) {
      const isTodoSelected = currentSel && Number(currentSel.id) === Number(todoId);
      if (!isTodoSelected) {
        setAgrupacionSeleccionada({ id: Number(todoId), nombre: 'TODO', articulos: [] });
        setCategoriaSeleccionada(null);
        setFiltroBusqueda('');
      }
      return;
    }

    // ── Sin Agrupación vacío → favorita o primera ──
    if (todoEmpty && favoriteGroupId) {
      const fav = (agrupacionesRich || []).find(
        (g) => Number(g?.id) === Number(favoriteGroupId)
      );

      if (fav) {
        const selExistsInList = currentSel &&
          (agrupacionesRich || []).some(g => Number(g.id) === Number(currentSel.id));

        if (!selExistsInList) {
          setAgrupacionSeleccionada(fav);
          setCategoriaSeleccionada(null);
          setFiltroBusqueda('');
        }
      } else {
        setFavoriteGroupId(null);
      }
    }
  }, [
    activeBizId,
    activeListId,
    todoInfo?.todoGroupId,
    todoInfo?.idsSinAgrupCount,
    favoriteGroupId,
    agrupacionesRich,
    categorias,
    top20Ids,
    ventasLoading,
    setAgrupacionSeleccionada,
    setCategoriaSeleccionada,
    setFiltroBusqueda,
  ]);

  const handleSetFavorite = useCallback((groupId) => {
    setFavoriteGroupId((prev) => {
      const prevNum = Number(prev);
      const nextNum = Number(groupId);

      const final = prevNum === nextNum ? null : nextNum;

      const bid =
        activeBizRef.current ||
        activeBizId ||
        localStorage.getItem('activeBusinessId') ||
        null;

      if (bid) {
        (async () => {
          try {
            await BusinessesAPI.saveFavoriteGroup(bid, final);
          } catch (e) {
            console.error('Error guardando favorita en backend', e);
          }
        })();
      }
      return final;
    });
  }, [activeBizId]);

  const handleDeleteGroup = useCallback(async (group) => {
    if (!group || !group.id) return;
    if (
      Number(group.id) === Number(todoInfo?.todoGroupId) ||
      isDiscontinuadosGroup(group) ||
      esTop20Group(group)
    ) {
      return;
    }
    const ok = await showConfirm(`¿Eliminar la agrupación "${group.nombre}"? Esta acción no se puede deshacer.`, { danger: true });
    if (!ok) return;

    try {
      await eliminarAgrupacion(group);

      // ✅ NO emitir aquí, SidebarCategorias ya lo hace

      await refetchAgrupaciones();
      if (Number(agrupacionSeleccionada?.id) === Number(group.id)) {
        setAgrupacionSeleccionada(null);
      }
    } catch (e) {
      console.error('Error al eliminar agrupación', e);
    }
  }, [todoInfo?.todoGroupId, refetchAgrupaciones, agrupacionSeleccionada]);

  const handleRenameGroup = useCallback(async (group) => {
    if (!group) return null;

    const currentName = String(group.nombre || '');
    const isTodo = esTodoGroup(group);
    const isDisc = isDiscontinuadosGroup(group);
    const isTop20 = esTop20Group(group);

    if (isDisc || isTop20) return null;

    const promptMsg = isTodo
      ? 'Nombre para la nueva agrupación (los artículos de "Sin Agrupación" se moverán aquí):'
      : 'Nuevo nombre para la agrupación:';

    const nuevo = await showPrompt(promptMsg, isTodo ? '' : currentName);
    if (nuevo == null) return null;
    const nombre = nuevo.trim();
    if (!nombre) return null;
    if (!isTodo && nombre === currentName) return null;

    try {
      if (isTodo) {
        const baseSet =
          todoInfo?.todoIds && todoInfo.todoIds.size
            ? todoInfo.todoIds
            : todoIdsFromTree;

        const ids = Array.from(baseSet)
          .map(Number)
          // n !== 0 — acepta negativos (artículos manuales)
          .filter((n) => Number.isFinite(n) && n !== 0);

        if (!ids.length) {
          showAlert('No hay artículos en "Sin agrupación" para capturar.', 'warning');
          return null;
        }

        const res = await httpBiz('/agrupaciones/create-or-move', {
          method: 'POST',
          body: {
            nombre,
            ids,
          },
        });

        const createdId = Number(
          res?.id || res?.groupId || res?.agrupacionId || res?.agrupacion?.id
        );

        const list = await refetchAgrupaciones();

        let nueva = null;
        if (Number.isFinite(createdId) && createdId > 0) {
          nueva = (list || []).find((g) => Number(g.id) === createdId) || null;
        }
        if (!nueva) {
          const wanted = nombre.toLowerCase();
          nueva =
            (list || []).find(
              (g) => String(g.nombre || '').toLowerCase() === wanted
            ) || null;
        }

        if (nueva) {
          try { markManualPick(); } catch { }
          setAgrupacionSeleccionada(nueva);
          setCategoriaSeleccionada(null);
          setFiltroBusqueda('');
        }

        // ✅ NO emitir aquí, SidebarCategorias ya lo hace
        showMiss(`Agrupación "${nombre}" creada a partir de "Sin agrupación".`);

        return null;

      } else {
        await actualizarAgrupacion(activeBizId, group.id, { nombre });
        await refetchAgrupaciones();
        showMiss('Nombre de agrupación actualizado.');

        // ✅ Devolver objeto para que SidebarCategorias emita
        return { newName: nombre };
      }
    } catch (e) {
      console.error('RENAME_GROUP_ERROR', e);
      showAlert('No se pudo renombrar la agrupación.', 'error');
      return null;
    }
  }, [
    activeBizId,
    todoInfo,
    todoIdsFromTree,
    refetchAgrupaciones,
    setAgrupacionSeleccionada,
    setCategoriaSeleccionada,
    setFiltroBusqueda,
    showMiss,
    markManualPick
  ]);

  const effectiveViewMode = useMemo(() => {
    const g = agrupacionSeleccionada;
    if (g?.id && viewModeByGroup) {
      // Buscar tanto por numero como por string por si las keys difieren
      const saved = viewModeByGroup[Number(g.id)] || viewModeByGroup[String(g.id)];
      if (saved === 'by-subrubro' || saved === 'by-categoria') return saved;
    }
    // Si el negocio no tiene rubros (o no tiene subrubros), arranca en la vista que sí tiene datos
    // (Diego 16/11/2026: en Renato todo decía «Sin rubro» y no veía los subrubros). Con los dos, como siempre.
    // En los datos, «subrubro» es el RUBRO que se ve y «categoria» el SUBRUBRO.
    const arbol = categorias || [];
    if (arbol.length) {
      // El árbol rellena los vacíos con «Sin subrubro» / «Sin categoría»: esos cuentan como vacíos.
      const conDato = (v) => { const t = String(v || '').trim(); return !!t && !/^sin (subrubro|rubro|categor[ií]a)$/i.test(t); };
      const hayRubro = arbol.some((sub) => conDato(sub?.subrubro));
      const haySub = arbol.some((sub) => (sub?.categorias || []).some((c) => conDato(c?.categoria)));
      if (!hayRubro && haySub) return 'by-categoria';
      if (hayRubro && !haySub) return 'by-subrubro';
    }
    return viewModeGlobal;
  }, [agrupacionSeleccionada, viewModeByGroup, viewModeGlobal, categorias]);

  const sidebarListMode = effectiveViewMode;
  const tableHeaderMode =
    effectiveViewMode === 'by-subrubro' ? 'cat-first' : 'sr-first';

  const modalTreeMode = 'cat-first';

  const filtroEfectivo = useMemo(
    () => (filtroBusqueda || ''),
    [filtroBusqueda]
  );

  const ventasPorArticuloMerged = useMemo(() => {
    const base = ventasMap || new Map();
    if (!ventasOverrides || ventasOverrides.size === 0) return base;

    const merged = new Map(base);
    for (const [id, ov] of ventasOverrides.entries()) {
      const prev = merged.get(id) || merged.get(String(id)) || {};
      merged.set(id, { ...prev, ...ov });
    }
    return merged;
  }, [ventasMap, ventasOverrides]);

  const bizCtx = useBusiness();
  useEffect(() => {
  }, [bizCtx?.activeBusinessId, activeBizId]);

  const handleRedondeoChange = useCallback(async (nuevoValor) => {
    saveRedondeoConfig(Number(activeBizId), nuevoValor, true);
    try {
      await BusinessesAPI.update(Number(activeBizId), { props: { redondeo_precios: nuevoValor } });
    } catch (e) {
      console.warn('[handleRedondeoChange] error al guardar en DB:', e.message);
    }
  }, [activeBizId]);

  // ── Vista carta a pantalla completa ──
  if (vistaCarta) {
    return (
      <div style={{ minHeight: '100vh', background: '#faf9f7', padding: '16px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <button
            onClick={() => setVistaCarta(false)}
            style={{
              border: '1px solid #d8d3ca', background: '#fff', borderRadius: 8,
              padding: '8px 16px', fontSize: 14, fontWeight: 600, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}>
            ← Volver a la tabla
          </button>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#2a2320' }}>
            Diseño de carta{activeBranch ? ` — ${activeBranch.name}` : ''}
          </h2>
          <div style={{ width: 140 }} />
        </div>
        <VistaCartaMenu
          // key por negocio: VistaCartaMenu inicializa un montón de estado local
          // (diseño, descripciones, contacto, etc.) desde las props SOLO en el
          // primer render — sin este key, cambiar de negocio quedándose en esta
          // vista actualizaba las props pero el componente seguía mostrando todo
          // lo del negocio anterior hasta ir a la tabla y volver (eso sí
          // desmontaba/remontaba, porque vistaCarta pasa por false en el medio).
          key={activeBizId}
          articulos={articulosParaCarta}
          negocio={negocioCarta}
          accent={negocioCarta.ink || '#7a1f3d'}
          cartaGuardada={rootBusiness?.props?.carta || null}
          viewModeByGroup={viewModeByGroup}
          agrupIdByNombre={agrupIdByNombre}
          onChangeViewMode={setViewModeParaAgrupacion}
          onRenombrarArticulo={onRenombrarArticulo}
          onGuardarCarta={async (carta) => {
            await BusinessesAPI.update(rootBusiness.id, { carta });
            if (typeof refetchOrg === 'function') await refetchOrg();
          }}
          /* ── Props para el menú de acciones reales (ArticuloAccionesMenu) en la carta ── */
          agrupaciones={agrupacionesOrdenadas}
          agrupacionSeleccionada={agrupacionSeleccionada}
          activeBizId={activeBizId}
          rootBizId={rootBusiness?.id ? Number(rootBusiness.id) : null}
          todoGroupId={todoInfo?.todoGroupId ?? null}
          onMutateGroups={mutateGroups}
          onGroupCreated={handleGroupCreated}
          onDiscontinuadoChange={handleDiscontinuadoChange}
          onAccionRefetch={refetchAgrupaciones}
          onAccionReload={() => setReloadKey(k => k + 1)}
          onAccionRecargarCategorias={recargarCategorias}
        />
      </div>
    );
  }

  // La misma barra de agrupaciones/rubros: al costado en la compu, compacta arriba de la lista en el celular.
  const renderSidebar = (compacto) => (
          <SidebarCategorias
            compacto={compacto}
            resumenTop20={resumenTop20}
            resumenVendenPoco={resumenVendenPoco}
            resumenARevisar={resumenARevisar}
            motivoRevisar={motivoRevisar}
            onMotivoRevisar={setMotivoRevisar}
            resumenNuevos={resumenNuevos}
            staff={!!isStaff}
            businessId={activeBizId}
            categorias={categorias}
            soloConVentas={soloConVentasEfectivo}
            categoriaSeleccionada={categoriaSeleccionada}
            setCategoriaSeleccionada={setCategoriaSeleccionada}
            agrupaciones={agrupacionesOrdenadas}
            agrupacionSeleccionada={agrupacionSeleccionada}
            setAgrupacionSeleccionada={setAgrupacionSeleccionada}
            setFiltroBusqueda={setFiltroBusqueda}
            setBusqueda={setFiltroBusqueda}
            todoGroupId={todoInfo.todoGroupId}
            todoIds={todoInfo.todoIds}
            todoCountOverride={
              todoInfo.todoGroupId ? { [todoInfo.todoGroupId]: todoInfo.idsSinAgrupCount } : {}
            }
            listMode={sidebarListMode}
            visibleIds={effectiveVisibleIds}
            lists={lists}
            activeListId={activeListId}
            onSelectList={(id) => {
              // Si quedaba una agrupación/rubro seleccionado de antes, el filtro de
              // la lista se aplicaba ADEMÁS de ese (intersección), no en su lugar —
              // una lista casi nunca coincide con un solo rubro, así que mostraba
              // "No hay artículos" aunque la lista tuviera items reales.
              setAgrupacionSeleccionada(null);
              setCategoriaSeleccionada(null);
              selectList(id);
            }}
            onDeleteList={deleteList}
            onDownloadList={handleDownloadList}
            onManualPick={markManualPick}
            onChangeListMode={handleChangeListMode}
            priceConfig={priceConfig}
            globalCostoIdeal={globalCostoIdeal}
            onPriceConfigSave={handlePriceConfigSave}
            agrupacionArticuloIds={agrupacionArticuloIds}
            favoriteGroupId={favoriteGroupId}
            onSetFavorite={isStaff ? undefined : handleSetFavorite}
            onEditGroup={isStaff ? undefined : handleRenameGroup}
            onDeleteGroup={isStaff ? undefined : handleDeleteGroup}
            onRenameGroup={isStaff ? undefined : handleRenameGroup}
            ventasMap={ventasMap}
            metaById={metaById}
            getAmountForId={getAmountForId}
            onMutateGroups={mutateGroups}
            onRefetch={refetchAgrupaciones}
            notify={showMiss}
            onCreateSubBusiness={isStaff ? undefined : (agrupacion) => {
              setGroupForSubBiz(agrupacion);
              setSubBizModalOpen(true);
            }}
            activeDivisionId={activeDivisionId}
            firstDate={firstDateVentas}
            loadingFirst={loadingFirstVentas}
            activeDivisionAgrupacionIds={activeDivisionAgrupacionIds}
            assignedAgrupacionIds={assignedAgrupacionIds}
            refetchAssignedAgrupaciones={refetchAssignedAgrupaciones}
          />
  );

  // Vista de organización: early return cuando el principal está vacío y hay subnegocios
  // La barra (período, sucursal, buscador, food cost, Ventas/Compras, + Agregar)
  // vive en GestionLayout y no se desmonta al cambiar de página; acá solo van
  // los botones propios de Menú, dibujados en el hueco de la barra.
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 16,
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      overflow: 'hidden',
    }}>
      {barraGestion.slotEl && barraGestion.paginaActiva === 'menu' && ReactDOM.createPortal(
        <>
          {!isStaff && (
            <SelectionToolbar
              selectionMode={selectionMode}
              selectedIds={selectedIds}
              saving={selectionSaving}
              existingLists={lists}
              onToggleMode={toggleMode}
              onClearSelection={clearSelection}
              onCreateList={createList}
              onAddToList={addToExistingList}
              onCreateLink={createLink}
              editingGroup={editingGroup}
              onSaveEditLink={saveEditLink}
              onDeleteList={deleteList}
              onDownloadList={handleDownloadList}
            />
          )}
        </>,
        barraGestion.slotEl,
      )}

      {isSyncing && (
        <div style={{ padding: '0 8px', flexShrink: 0 }}>
          <Alert
            severity="info"
            icon={false}
            sx={{
              mb: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              background: 'var(--color-primary, #1976d2)15',
              borderLeft: '3px solid var(--color-primary, #1976d2)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* Spinner simple sin importar CircularProgress extra */}
              <span style={{
                width: 14, height: 14, borderRadius: '50%',
                border: '2px solid var(--color-primary, #1976d2)',
                borderTopColor: 'transparent',
                animation: 'spin 0.8s linear infinite',
                display: 'inline-block',
              }} />
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
              <strong>Sincronización en curso</strong>
              {syncMsg && <span style={{ color: '#555', fontSize: '0.85em' }}>— {syncMsg}</span>}
            </span>
          </Alert>
        </div>
      )}

      <div className="lz-sectores" style={{
        display: 'grid', gridTemplateColumns: celular ? '1fr' : '280px 1fr', gap: 0, alignItems: 'start',
        borderRadius: 12, overflow: 'hidden', flex: 1, minHeight: 0,
        boxShadow: '0 1px 4px rgba(0,0,0,.08)'
      }}>
        {!celular && (
        <div
          ref={sidebarScrollRef}
          className="sidebar-scroll-wrap"
          style={{
            borderRight: '1px solid #eee', background: '#fafafa',
            height: '100%',
          }}>
          {renderSidebar(false)}
        </div>
        )}

        <div
          id="tabla-scroll"
          style={{ background: '#fff', height: '100%', overflow: 'hidden' }}>
          {/* Celular (Diego 14/12/2026): deslizar un artículo lo discontinúa; arriba queda «Deshacer». */}
          <DeslizarCelular.Provider value={deslizarCel}>
          <TablaArticulos
            preciosSucursal={preciosSucursal}
            celular={celular}
            arribaCelular={celular ? renderSidebar(true) : null}
            filtroServicio={{ servicios: serviciosVentas, servicio: servicioEfectivo, onServicio: setServicioVentas }}
            unidadesModo={unidadesModo}
            onUnidadesModo={setUnidadesModo}
            abcVentas={rankingVentas.abc}
            acumuladoVentas={rankingVentas.acumulado}
            motivosARevisar={aRevisar}
            altasNuevos={altasNuevos}
            isStaff={isStaff}
            branches={[]}
            ventasMapByBranch={{}}
            filtroBusqueda={''}
            agrupaciones={agrupacionesOrdenadas}
            agrupacionesLoading={agrupacionesLoading}
            orgAssignedIds={orgAssignedIds}
            orgGroups={orgGroupsUI}
            precioHeaderExtra={priceLists.length > 0 ? (
              <ArticleListSelector compact
                lists={priceLists}
                currentListId={currentPriceListId}
                onChange={setCurrentPriceList}
                onOpenConfig={() => setPriceListsConfigOpen(true)}
              />
            ) : null}
            agrupacionSeleccionada={agrupacionSeleccionada}
            setAgrupacionSeleccionada={setAgrupacionSeleccionada}
            categoriaSeleccionada={categoriaSeleccionada}
            setCategoriaSeleccionada={setCategoriaSeleccionada}
            refetchAgrupaciones={refetchAgrupaciones}
            fechaDesdeProp={periodo.from}
            fechaHastaProp={periodo.to}
            ventasPorArticulo={ventasPorArticuloMerged}
            ventasLoading={ventasLoading}
            onCategoriasLoaded={handleCategoriasLoaded}
            onIdsVisibleChange={setActiveIds}
            activeBizId={activeBizId}
            rootBizId={rootBusiness?.id ? Number(rootBusiness.id) : null}
            reloadKey={reloadKey}
            syncVersion={syncVersion}
            onTodoInfo={handleTodoInfo}
            onTotalResolved={handleTotalResolved}
            onGroupCreated={handleGroupCreated}
            onMutateGroups={mutateGroups}
            visibleIds={effectiveVisibleIds}
            listItemDetails={activeListId ? activeListItemDetails : null}
            favoriteGroupId={favoriteGroupId}
            onSetFavorite={isStaff ? undefined : handleSetFavorite}
            jumpToArticleId={jumpToId}
            selectedArticleId={selectedArticleId}
            onActualizar={() => setReloadKey(k => k + 1)}
            tableHeaderMode={tableHeaderMode}
            onDiscontinuadoChange={isStaff ? undefined : handleDiscontinuadoChange}
            modalTreeMode={modalTreeMode}
            onDiscontinuarBloque={isStaff ? undefined : handleDiscontinuarBloque}
            getAmountForId={getAmountForId}
            discIds={effectiveDiscIds}
            recetasCostos={recetasCostosVista}
            recetasElaborados={recetasElaborados}
            priceConfig={priceConfig}
            globalCostoIdeal={globalCostoIdeal}
            onPriceConfigSave={isStaff ? undefined : handlePriceConfigSave}
            onBulkManualSave={isStaff ? undefined : handleBulkManualSave}
            onSaved={handleRecetaSaved}
            selectionMode={isStaff ? null : selectionMode}
            selectedIds={selectedIds}
            onToggleSelected={isStaff ? undefined : toggleSelected}
            onSelectAll={isStaff ? undefined : selectAll}
            onToggleMode={isStaff ? undefined : toggleMode}
            linkByArticleId={linkByArticleId}
            nameById={nameById}
            onRemoveMemberFromLink={async (...args) => {
              const result = await removeMemberFromLink(...args);
              try { window.dispatchEvent(new CustomEvent('recetas:bulk-deleted')); } catch { }
              return result;
            }}
            onDeleteLink={async (...args) => {
              const result = await deleteLink(...args);
              try { window.dispatchEvent(new CustomEvent('recetas:bulk-deleted')); } catch { }
              return result;
            }}
            onAddMembersToLink={openAddMembers}
            editingGroup={editingGroup}
            onRedondeoChange={handleRedondeoChange}
            priceLists={priceLists}
            priceListsByList={priceListsByList}
            currentPriceListId={currentPriceListId}
            isPriceListFavorite={isPriceListFavorite}
            calcPrecioPorLista={calcPrecioPorLista}
            currentPriceList={currentPriceList}
            soloConVentas={soloConVentasEfectivo}
            onToggleSoloConVentas={toggleSoloConVentas}
          />
          </DeslizarCelular.Provider>
        </div>
      </div>
      <Snackbar
        open={missOpen}
        autoHideDuration={3500}
        onClose={() => setMissOpen(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert onClose={() => setMissOpen(false)} severity="info" sx={{ width: '100%' }}>
          {missMsg}
        </Alert>
      </Snackbar>

      {/* Celular: «Deshacer» después de discontinuar deslizando (Diego 14/12/2026). */}
      <Snackbar
        open={!!deshacer}
        autoHideDuration={7000}
        onClose={(_, motivo) => { if (motivo !== 'clickaway') setDeshacer(null); }}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{ zIndex: 2000 }}
      >
        <Alert severity="info" icon={false} sx={{ width: '100%', alignItems: 'center', bgcolor: '#15213E', color: '#fff' }}
          action={(
            <Button size="small" sx={{ color: '#5BC2EA', fontWeight: 700, minHeight: 44 }}
              onClick={() => { const d = deshacer?.detail; setDeshacer(null); if (d) emitUiUndo(d); }}>
              Deshacer
            </Button>
          )}>
          {deshacer?.texto}
        </Alert>
      </Snackbar>

      {/* ── Diálogo de confirmación — ¿pisar overrides manuales? ── */}
      <Dialog open={!!dlgConfirm} onClose={() => setDlgConfirm(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>
          Cambio de objetivo %
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1 }}>
            {dlgConfirm?.conOverride === dlgConfirm?.total
              ? `Los ${dlgConfirm?.total} artículos ya tienen objetivo % individual.`
              : `${dlgConfirm?.conOverride} de ${dlgConfirm?.total} artículos ya tienen objetivo % individual.`
            }
          </Typography>
          <Typography variant="body2" color="text.secondary">
            ¿A cuáles aplicar el nuevo objetivo?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, px: 2, pb: 2 }}>
          <Button
            onClick={() => { dlgConfirm?.doSave(false); setDlgConfirm(null); }}
            variant="contained"
            size="small"
            sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
          >
            Solo los que NO tienen objetivo individual ({(dlgConfirm?.total ?? 0) - (dlgConfirm?.conOverride ?? 0)} artículos)
          </Button>
          <Button
            onClick={() => { dlgConfirm?.doSave(true); setDlgConfirm(null); }}
            variant="outlined"
            size="small"
            sx={{ textTransform: 'none', justifyContent: 'flex-start' }}
          >
            Aplicar a todos (incluye los {dlgConfirm?.conOverride} con objetivo individual)
          </Button>
          <Button
            onClick={() => setDlgConfirm(null)}
            variant="text" size="small" color="inherit"
            sx={{ textTransform: 'none' }}
          >
            Cancelar
          </Button>
        </DialogActions>
      </Dialog>

      {/* El deshacer de objetivo_update se maneja desde el panel de notificaciones */}
      {/* ── Agregar artículo manual ── */}
      <ArticuloNuevoModal
        open={agregarArticuloOpen}
        onClose={() => setAgregarArticuloOpen(false)}
        businessId={activeBusinessId}
        onCreated={() => {
          // Si está en una vista que no puede mostrarlo (Top 20 = los que más facturaron, o
          // Discontinuados), pasa a "Todos" para que el artículo recién creado se vea (10/11).
          const sel = agrupSelRef.current;
          const todoId = todoInfo?.todoGroupId;
          if (todoId && (!sel || esVistaVentas(sel) || isDiscontinuadosGroup(sel))) {
            setAgrupacionSeleccionada({ id: Number(todoId), nombre: 'TODO', articulos: [] });
            setCategoriaSeleccionada(null);
            setFiltroBusqueda('');
          }
          // articulos:updated: lo escuchan TablaArticulos (refetch de la tabla)
          // y useGlobalSearchOptions (buscador global) — sin esto, un alta
          // manual desde el propio Menú no aparecía en ninguno de los dos
          // hasta recargar la página. business:synced sigue haciendo falta
          // para invalidar agrupaciones/árbol cacheado con React Query.
          window.dispatchEvent(new CustomEvent('articulos:updated'));
          window.dispatchEvent(new Event('business:synced'));
        }}
      />

      {/* ── Upload artículos / rubros ── */}
      <UploadArticulosModal
        open={uploadArticulosOpen}
        onClose={() => setUploadArticulosOpen(false)}
        businessId={activeBusinessId}
        initialMode={uploadArticulosMode}
      />

      {/* ── Botón "+ Agregar" unificado: crear/cargar insumos sin salir de Menú ── */}
      <InsumoNuevoModal
        open={agregarInsumoOpen}
        onClose={() => setAgregarInsumoOpen(false)}
        businessId={activeBusinessId}
        onCreated={() => {
          window.dispatchEvent(new CustomEvent('insumos:updated'));
        }}
      />
      <UploadInsumosModal
        open={uploadInsumosOpen}
        onClose={() => setUploadInsumosOpen(false)}
        businessId={activeBusinessId}
        onSuccess={() => {
          setUploadInsumosOpen(false);
          window.dispatchEvent(new CustomEvent('insumos:updated'));
        }}
      />

      <UploadCSVModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        businessId={activeBizId}
        onSuccess={() => {
          clearVentasCache();
          setSyncVersion(v => v + 1);
          showMiss('✅ Ventas importadas correctamente');
        }}
        instructionImage1={instructionImage1}
        instructionImage2={instructionImage2}
        activeBranchId={activeBranch?.id}
      />

      {/* Modal de creación de sub-negocio — aquí para evitar re-renders de SidebarCategorias */}
      <SubBusinessCreateModal
        open={subBizModalOpen}
        agrupacion={groupForSubBiz}
        onClose={handleSubBizClose}
        onCreated={handleSubBizCreated}
        onNeedOrgName={handleNeedOrgName}
      />

      {/* Modal de configuración de listas de precios */}
      <PriceListConfigModal
        open={priceListsConfigOpen}
        onClose={() => {
          setPriceListsConfigOpen(false);
          try { window.dispatchEvent(new Event('article-lists:updated')); } catch { /* */ }
        }}
        bizId={activeBizId}
        byList={priceListsByList}
        articleNameById={nameById}
      />

      {/* Modal para nombrar la organización — portal para escapar cualquier overflow/stacking */}
      {orgNameModalOpen && ReactDOM.createPortal(
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(10,12,16,.72)',
          backdropFilter: 'blur(6px)',
          display: 'grid', placeItems: 'center',
          zIndex: 100001,
        }}>
          <div style={{
            width: 'min(460px, 94vw)',
            background: '#fff',
            borderRadius: 18,
            padding: '32px 28px 24px',
            boxShadow: '0 8px 40px rgba(0,0,0,.22)',
            display: 'flex', flexDirection: 'column', gap: 16,
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🏢</div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                ¿Cómo se llama tu organización?
              </h3>
              <p style={{ margin: '8px 0 0', fontSize: '.88rem', color: '#666', lineHeight: 1.5 }}>
                Tu organización agrupa a todos tus negocios. Podés cambiar este nombre cuando quieras desde Perfil.
              </p>
            </div>
            <input
              type="text"
              value={orgNameInput}
              onChange={e => setOrgNameInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && orgNameInput.trim() && !orgNameSaving) {
                  (async () => {
                    setOrgNameSaving(true);
                    try { await updateOrg(orgNameInput.trim()); } catch { }
                    setOrgNameSaving(false);
                    setOrgNameModalOpen(false);
                  })();
                }
              }}
              placeholder={`Ej: ${organization?.name || 'Mi Grupo'}`}
              autoFocus
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '11px 14px', fontSize: '.95rem', fontWeight: 600,
                border: '2px solid #e0e0e5', borderRadius: 10, outline: 'none',
              }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
              <button
                onClick={() => setOrgNameModalOpen(false)}
                disabled={orgNameSaving}
                style={{ border: 'none', background: 'none', color: '#999', fontSize: '.85rem', cursor: 'pointer', padding: '8px 12px' }}>
                Omitir por ahora
              </button>
              <button
                disabled={orgNameSaving || !orgNameInput.trim()}
                onClick={async () => {
                  setOrgNameSaving(true);
                  try { await updateOrg(orgNameInput.trim()); } catch { }
                  setOrgNameSaving(false);
                  setOrgNameModalOpen(false);
                }}
                style={{
                  border: 'none', borderRadius: 10, padding: '11px 24px',
                  fontSize: '.88rem', fontWeight: 800, cursor: 'pointer',
                  background: '#1a1a2e', color: '#fff',
                  opacity: (orgNameSaving || !orgNameInput.trim()) ? .5 : 1,
                }}>
                {orgNameSaving ? 'Guardando…' : 'Guardar nombre'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      <LinkAddMembersModal
        open={!!addMembersModal}
        onClose={() => setAddMembersModal(null)}
        groupId={addMembersModal?.groupId}
        groupName={addMembersModal?.groupName}
        linkType={addMembersModal?.linkType}
        currentMemberIds={addMembersModal?.currentMemberIds || []}
        catalogo={catalogoPlano}
        linkByArticleId={linkByArticleId}
        onConfirm={handleConfirmAddMembers}
      />
    </div>
  );
}