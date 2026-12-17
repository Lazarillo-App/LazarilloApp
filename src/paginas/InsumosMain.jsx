/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
// src/paginas/InsumosMain.jsx

import useCelular from '@/componentes/base/useCelular';
import { showAlert } from '../servicios/appAlert';
import { showPrompt } from '../servicios/appPrompt';
import { showConfirm } from '../servicios/appConfirm';
import MarcarRevisionDialog from '../componentes/MarcarRevisionDialog';
import React, { useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef } from 'react';
import InsumosSidebar from '../componentes/InsumosSidebar.jsx';
import InsumosTable from '../componentes/InsumosTable.jsx';
import InsumoGroupModal from '../componentes/InsumoGroupModal.jsx';
import Buscador from '../componentes/Buscador.jsx';
import { BusinessesAPI } from '../servicios/apiBusinesses';
import {
  insumosList,
  insumoGroupsList,
  insumoGroupCreate,
  insumoGroupUpdate,
  insumoGroupDelete,
  insumosRubrosList,
  insumoGroupAddMultipleItems,
  insumoGroupRemoveItem,
  insumoGroupCreateOrMove,
  insumoDeleteManual,
} from '../servicios/apiInsumos';
import { applyMutation } from '../utils/groupMutations';
import {
  ensureTodoInsumos,
  getExclusionesInsumos,
  ensureDiscontinuadosInsumos,
  ensureElaboradosInsumos,
  ensureTop20Insumos,
} from '../servicios/apiInsumosTodo';
import { esTodoGroup, esDiscontinuadosGroup, esElaboradosGroup, esTop20Group, esInsumoElaborado, esNuevosInsumos, NUEVOS_INS_ID, NUEVOS_INS_CANTIDAD, esARevisarInsumos, esVistaAutoInsumos, A_REVISAR_INS_ID, REVISAR_MIN_PCT, REVISAR_MIN_PESOS } from '@/utils/insumoGruposEspeciales';
import {
  notifyGroupRenamed,
  notifyGroupDeleted,
  notifyGroupMovedToDivision,
  notifyGroupFavoriteChanged,
} from '../servicios/notifyGroupActions';
import { useActiveBusiness, useBusiness } from '../context/BusinessContext';
import { useOrganization } from '../context/OrganizationContext';
import { Snackbar, Alert, Menu, MenuItem, Button, CircularProgress, Tooltip, Divider } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import { usePersistUiActions } from '@/hooks/usePersistUiActions';
import { lastNDaysUntilYesterday, daysByMode } from '../utils/fechas';
import SalesPickerIcon from '../componentes/SalesPickerIcon';
import { useFirstDate } from '../hooks/useFirstDate';
import { purchasesSync, purchasesList, purchasesDownloadCsv, purchasesDownloadCsvByIds, buildComprasMap, purchasesRanking } from '../servicios/apiPurchases';
import ComprasActionsMenu from '../componentes/ComprasActionsMenu.jsx';
import UploadComprasModal from '../componentes/UploadComprasModal.jsx';
import UploadInsumosModal from '../componentes/UploadInsumosModal.jsx';
import UploadInsumosRubrosModal from '../componentes/UploadInsumosRubrosModal.jsx';
import SucursalSelector from '@/componentes/SucursalSelector';
import InsumoListToolbar from '@/componentes/InsumoListToolbar';
import { useInsumoLists } from '@/hooks/useInsumoLists';
import { useBranch } from '@/hooks/useBranch';
import { BASE } from '@/servicios/apiBase';
import RecetaModal from '../componentes/RecetaModal';
import { InsumoNuevoModal, ArticuloNuevoModal } from '../componentes/configuracion/ABMModals';
import EditarItemModal from '../componentes/EditarItemModal';
import UploadArticulosModal from '../componentes/UploadArticulosModal';
import ConsumoPorRecetaModal from '../componentes/ConsumoPorRecetaModal';
import { useGlobalSearchOptions } from '@/hooks/useGlobalSearchOptions';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useInsumosRubros, useInsumosList, useInsumoGroups } from '@/hooks/useInsumos';
import { useAccess } from '@/context/AccessContext';
import { useBarraGestion, useRegistrarBarra } from '@/context/BarraGestionContext';
import ReactDOM from 'react-dom';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';
import { usePasosHeader } from '@/componentes/asistente/pasosHeader';
import { useAbrirGuia, useSectorGuia, pasosDelSector } from '@/componentes/asistente/guias';
import '../css/global.css';
import '../css/theme-layout.css';
import '../css/TablaArticulos.css';

const getFavKey = (bizId) => `favInsumoGroupId_${bizId || 'default'}`;

const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (s) => normalize(s).split(' ').filter(Boolean);

function scoreMatch(nombre, query) {
  const q = normalize(query);
  if (!q) return { tier: 999, pos: 999, len: 999 };
  const qTokens = tokenize(q);
  const tokens = tokenize(nombre);
  let bestExactPos = 999;
  for (const qt of qTokens) {
    const pos = tokens.findIndex((t) => t === qt);
    if (pos !== -1) bestExactPos = Math.min(bestExactPos, pos);
  }
  if (bestExactPos !== 999) return { tier: 0, pos: bestExactPos, len: tokens[bestExactPos]?.length ?? 999 };
  let bestPrefixPos = 999;
  for (const qt of qTokens) {
    const pos = tokens.findIndex((t) => t.startsWith(qt));
    if (pos !== -1) bestPrefixPos = Math.min(bestPrefixPos, pos);
  }
  if (bestPrefixPos !== 999) return { tier: 1, pos: bestPrefixPos, len: tokens[bestPrefixPos]?.length ?? 999 };
  const hay = normalize(nombre);
  const idx = hay.indexOf(q);
  if (idx !== -1) return { tier: 2, pos: idx, len: q.length };
  return { tier: 999, pos: 999, len: 999 };
}

export default function InsumosMain() {
  const biz = useBusiness() || {};
  const { businessId } = useActiveBusiness();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Vista Operación, Fase 4: Staff solo ve elaborados, sin gestión.
  const { isStaff, veMontos = true } = useAccess() || {};

  // ── Listas de insumos + modo selección ────────────────────────────────────
  // NOTA: se inicializan con valores vacíos, se recargan después de resolvedBizId
  const [insumoSelectionMode, setInsumoSelectionMode] = useState(null);
  const [selectedInsumoIds, setSelectedInsumoIds] = useState(new Set());
  const [insumoListSaving, setInsumoListSaving] = useState(false);

  const toggleInsumoMode = (mode) => {
    setInsumoSelectionMode(mode);
    if (!mode) setSelectedInsumoIds(new Set());
  };

  const toggleInsumoSelected = (id) => {
    setSelectedInsumoIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearInsumoSelection = () => setSelectedInsumoIds(new Set());

  const { activeBranchId, activeBranch, branches: allBranches, rawBranches } = useBranch() || {};
  const [firstDateKey, setFirstDateKey] = useState(0);
  const { activeBranchFilter } = useBranch() || {};
  const effectiveBranchIdForFirst = activeBranchFilter?.mode === 'branch'
    ? activeBranchFilter.branchId
    : activeBranchFilter?.mode === 'main' ? 'main' : null;
  const { firstDate: firstDateCompras, loadingFirst: loadingFirstCompras } =
    useFirstDate(businessId, 'purchases', effectiveBranchIdForFirst, firstDateKey);
  const [recetaInsumoModal, setRecetaInsumoModal] = useState(null);
  // «A revisar»: detalle de «Según recetas» por receta (Diego 17/12/2026). { insumo, consumo }
  const [consumoRecetasModal, setConsumoRecetasModal] = useState(null);
  const [recetaConsumo, setRecetaConsumo] = useState(null);  // receta abierta desde el detalle por receta

  // Ojito «solo con compras»: arranca ACTIVO la primera vez; después recuerda la última
  // elección (apagado o prendido) en este navegador (Diego 11/11).
  const [soloConCompras, setSoloConCompras] = useState(() => {
    try {
      const v = localStorage.getItem('insumosFiltroConCompras');
      return v == null ? true : v === 'true';
    } catch { return true; }
  });

  // Insumo pedido desde el buscador, un link (/i/…) o una notificación: se ve aunque el ojito lo
  // oculte por no tener compras en el período (Diego 07/12/2026, CHAQUETA COCINERO no aparecía).
  const [verAunqueSinCompras, setVerAunqueSinCompras] = useState(null);

  const toggleSoloConCompras = useCallback(() => {
    setSoloConCompras(prev => {
      const next = !prev;
      try { localStorage.setItem('insumosFiltroConCompras', String(next)); } catch { }
      return next;
    });
  }, []);

  const handleOpenRecetaElaborado = useCallback((insumo, opts = {}) => {
    setRecetaInsumoModal({ ...insumo, ...opts });
  }, []);

  useEffect(() => {
    if (rangoCompras?.mode === 'all' && firstDateCompras) {
      setRangoCompras(prev => ({ ...prev, from: firstDateCompras }));
    }
  }, [firstDateCompras]); // eslint-disable-line react-hooks/exhaustive-deps
  const { rootBusiness, organization } = useOrganization();
  // resolvedBizId: usar el principal de la org solo si el negocio activo pertenece a ella
  // Si es un negocio independiente (fuera de la org), usar su propio ID
  const activeInOrg = (organization?.businesses || []).some(
    b => String(b.id) === String(businessId)
  );
  const resolvedBizId = (rootBusiness?.id && activeInOrg)
    ? String(rootBusiness.id)
    : businessId;
  
  const {
    activeDivisionId,
    activeDivisionInsumoGroupIds,
    assignedInsumoGroupIds,
    isMainDivision,
    activeDivisionName,
    refetchAssignedInsumoGroups,
  } = biz;

  const { activeBusiness, activeSubnegocio } = biz;

  const businessName = useMemo(() => {
    if (activeSubnegocio?.nombre) return `${activeBusiness?.nombre || 'Negocio'} › ${activeSubnegocio.nombre}`;
    return activeBusiness?.nombre || null;
  }, [activeBusiness, activeSubnegocio]);

  useEffect(() => {
    if (!businessId) return;
    try { localStorage.setItem('activeBusinessId', String(businessId)); } catch { }
  }, [businessId]);

  // ── Listas de insumos — usar businessId del negocio activo ──────────────
  const activeBizIdNum = Number(businessId);
  const validBizId = Number.isFinite(activeBizIdNum) && activeBizIdNum > 0 ? activeBizIdNum : null;
  const { opciones: opcionesGlobales } = useGlobalSearchOptions(businessId, resolvedBizId);
  const {
    lists: insumoLists,
    createList: _createInsumoList,
    deleteList: deleteInsumoList,
    addItems: addInsumoListItems,
    activeListId: activeInsumoListId,
    activeListItems: activeInsumoListItems,
    selectList: selectInsumoList,
    clearList: clearInsumoList,
  } = useInsumoLists(validBizId);

  const handleCreateInsumoList = async (name, ids) => {
    setInsumoListSaving(true);
    try {
      await _createInsumoList(name, ids);
      notify?.(`✅ Lista "${name}" creada con ${ids?.length || 0} insumo${ids?.length !== 1 ? 's' : ''}`);
    } catch (e) {
      console.error('[handleCreateInsumoList]', e);
      notify?.(`Error al crear lista: ${e.message}`, 'error');
    } finally { setInsumoListSaving(false); }
  };

  const handleAddToInsumoList = async (listId, ids) => {
    if (!ids?.length) return;
    setInsumoListSaving(true);
    try { await addInsumoListItems(listId, ids); }
    finally { setInsumoListSaving(false); }
  };

  /* ── Estado básico ── */
  const [rubroSeleccionado, setRubroSeleccionado] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [allInsumos, setAllInsumos] = useState([]);

  // "Top por gasto" dentro de la pestaña Compras: saltar a otro insumo sin
  // cerrar el modal. Si está en allInsumos (lo normal) usa esa fila completa;
  // si no, arma una fila mínima con lo que ya trae el ranking (id/nombre/unidad).
  const saltarAInsumo = useCallback((item) => {
    if (!item?.id) return;
    const real = allInsumos.find((ins) => Number(ins.id) === Number(item.id));
    const base = real || { id: Number(item.id), nombre: item.nombre, unidad_med: item.unidad_med, precio_ref: 0 };
    setRecetaInsumoModal({ ...base, initialTab: 'compras', saltarSelector: true });
  }, [allInsumos]);
  const [rubrosMap, setRubrosMap] = useState(new Map());
  const [rubrosIdMap, setRubrosIdMap] = useState(new Map()); // id interno → rubroInfo

  // Mapa inverso: nombre del rubro → info { codigo, nombre, es_elaborador }
  // Necesario porque los insumos pueden traer rubro_codigo con el ID interno de la BD
  // en vez del código Maxi. Con este mapa se resuelve el código real desde el nombre.
  const rubroNombreToInfo = useMemo(() => {
    const m = new Map();
    rubrosMap.forEach((info) => {
      if (info?.nombre) m.set(String(info.nombre), info);
    });
    return m;
  }, [rubrosMap]);

  /* ── Agrupaciones ── */
  const [groups, setGroups] = useState([]);
  const [groupsActiveBiz, setGroupsActiveBiz] = useState([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [favoriteGroupId, setFavoriteGroupId] = useState(null);
  const [todoGroupId, setTodoGroupId] = useState(null);
  // Agrupación fija "Elaborados" — igual patrón que todoGroupId/discontinuados:
  // fila real en backend, membresía calculada (ver esInsumoElaborado), nunca
  // asignada a mano.
  const [elaboradosGroupId, setElaboradosGroupId] = useState(null);
  // Agrupación fija "Top 20" — misma mecánica que Elaborados (fila real,
  // membresía calculada en frontend a partir del ranking de compras del
  // período elegido en `rangoCompras`), pero sin ningún ícono de gestión.
  const [top20GroupId, setTop20GroupId] = useState(null);
  const [excludedIds, setExcludedIds] = useState(new Set());

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupModalInitialGroupId, setGroupModalInitialGroupId] = useState(null);
  const [groupModalInsumo, setGroupModalInsumo] = useState(null);
  const [groupModalRubroLabel, setGroupModalRubroLabel] = useState(null);

  const [jumpToInsumoId, setJumpToInsumoId] = useState(null);
  const [selectedInsumoId, setSelectedInsumoId] = useState(null);
  const [searchText, setSearchText] = useState('');
  // Filtro de un momento (Diego 03/12/2026): el aviso «recetas sin costo» de Artículos trae acá solo los
  // insumos sin precio de esas recetas. Viaja por sessionStorage ('filtroInsumos' = {ids, titulo}) y se
  // saca con «Ver todos». No se guarda en ningún lado.
  const leerFiltroTemp = () => {
    try {
      const v = JSON.parse(sessionStorage.getItem('filtroInsumos') || 'null');
      return v && Array.isArray(v.ids) && v.ids.length ? { ids: new Set(v.ids.map(Number)), titulo: v.titulo || 'Filtrados' } : null;
    } catch { return null; }
  };
  const [filtroTemp, setFiltroTemp] = useState(leerFiltroTemp);
  useEffect(() => {
    const h = () => setFiltroTemp(leerFiltroTemp());
    window.addEventListener('insumos:filtro', h);
    return () => window.removeEventListener('insumos:filtro', h);
  }, []);
  const quitarFiltroTemp = () => { try { sessionStorage.removeItem('filtroInsumos'); } catch { /* */ } setFiltroTemp(null); };
  const [snack, setSnack] = useState({ open: false, msg: '', type: 'success' });
  const [uploadComprasOpen, setUploadComprasOpen] = useState(false);
  const [uploadInsumosOpen, setUploadInsumosOpen] = useState(false);
  const [agregarMenuAnchor, setAgregarMenuAnchor] = useState(null);
  const [uploadRubrosOpen, setUploadRubrosOpen] = useState(false);
  const [recetasElaborados, setRecetasElaborados] = useState({});
  const [nuevoInsumoOpen, setNuevoInsumoOpen] = useState(false);
  // Guía «Crear un insumo» de Anthony: abre el alta y arranca el paso a paso (Diego 14/11/2026).
  useAbrirGuia('crear_insumo', () => setNuevoInsumoOpen(true));
  // Insumo a editar — EditarItemModal (navegación ‹ ›, buscador, selectores
  // con buscador), en reemplazo del modo edición de InsumoNuevoModal. El modo
  // alta de InsumoNuevoModal (nuevoInsumoOpen) sigue sin tocarse.
  const [insumoEditando, setInsumoEditando] = useState(null);
  // Lista tal como la ve el usuario (agrupada por rubro, ordenada), reportada
  // hacia arriba por InsumosTable porque ese orden se arma adentro de ella.
  const [insumosOrdenados, setInsumosOrdenados] = useState([]);
  // Todo el negocio para el buscador del modal (mismo mapeo que
  // InsumosTable.itemsOrdenados); los que están en la vista usan su fila.
  const todosInsumosParaEditModal = useMemo(() => {
    const enVista = new Map(insumosOrdenados.map((x) => [String(x.id), x]));
    return (allInsumos || []).map((d) => enVista.get(String(d.id)) || {
      ...d,
      rubro: d.rubro_nombre || d.rubroNombre || d.rubro || '',
      unidad: d.unidad_med || d.unidad || '',
      precio: d.precio_ref ?? d.precio ?? '',
    });
  }, [allInsumos, insumosOrdenados]);
  const [rubrosParaEditModalInsumo, setRubrosParaEditModalInsumo] = useState([]);
  const [agrupacionesParaEditModalInsumo, setAgrupacionesParaEditModalInsumo] = useState([]);
  useEffect(() => {
    if (!insumoEditando || !resolvedBizId) return;
    const token = localStorage.getItem('token') || '';
    const headers = { Authorization: `Bearer ${token}`, 'X-Business-Id': String(resolvedBizId) };
    fetch(`${BASE}/insumos/maxi/rubros`, { headers })
      .then((r) => r.json()).catch(() => ({}))
      .then((d) => setRubrosParaEditModalInsumo((d?.items || []).map((r) => r.nombre)));
    fetch(`${BASE}/insumos/groups`, { headers })
      .then((r) => r.json()).catch(() => ({}))
      .then((d) => {
        const n = (s) => String(s || '').trim().toLowerCase();
        const items = (d?.data || [])
          .filter((g) => {
            const gn = n(g.nombre);
            if (['todo', 'sin agrupacion', 'sin agrupación', 'sin agrupar', 'sin grupo'].includes(gn)) return false;
            if (gn.includes('discontinu')) return false;
            return true;
          })
          .map((g) => ({ id: g.id, nombre: g.nombre }));
        setAgrupacionesParaEditModalInsumo(items);
      });
  }, [insumoEditando, resolvedBizId]);

  // A qué agrupación pertenece HOY el insumo (buscando en groups, no en la
  // vista actual: el código-link puede abrirse desde cualquier filtro).
  const agrupacionActualDeInsumo = useCallback((insumoId) => {
    for (const g of (groups || [])) {
      const items = g.items || g.insumos || [];
      if (items.some((i) => Number(i.id ?? i) === Number(insumoId))) return g.nombre;
    }
    return null;
  }, [groups]);

  const guardarEdicionInsumo = useCallback(async (datos) => {
    const idNum = Number(datos.id);
    await fetch(`${BASE}/insumos/${idNum}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        'X-Business-Id': String(resolvedBizId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nombre: datos.nombre,
        rubro: datos.rubro,
        unidadMed: datos.unidad || 'u',
        precioRef: datos.precio ?? null,
      }),
    });

    const agrupacionOriginal = agrupacionActualDeInsumo(idNum);
    const agrupacionNueva = (datos.agrupacion || '').trim();
    if (agrupacionNueva && agrupacionNueva !== agrupacionOriginal) {
      await insumoGroupCreateOrMove(agrupacionNueva, [idNum], resolvedBizId);
    }

    setInsumoEditando(null);
    window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: idNum } }));
  }, [resolvedBizId, agrupacionActualDeInsumo]);
  const [revisionMasivaOpen, setRevisionMasivaOpen] = useState(false);
  useEffect(() => {
    const abrir = (e) => {
      const d = e.detail || {};
      if (d.tipo !== 'insumo') return;
      setRecetaInsumoModal({ id: Number(d.id), nombre: d.nombre || '', precio_ref: 0 });
    };
    window.addEventListener('revision:abrir', abrir);
    return () => window.removeEventListener('revision:abrir', abrir);
  }, []);
  // Botón "+ Agregar" unificado: desde Insumos también se puede crear/cargar
  // artículos directo, sin tener que ir a la pantalla de Menú primero.
  const [agregarArticuloOpen, setAgregarArticuloOpen] = useState(false);
  const [uploadArticulosOpen, setUploadArticulosOpen] = useState(false);

  usePersistUiActions(businessId);

  const handleAfterToggleElaboradoBulk = useCallback((ids, nuevoValor) => {
    const idSet = new Set(ids.map(Number));
    setAllInsumos((prev) =>
      prev.map((ins) =>
        idSet.has(Number(ins.id))
          ? { ...ins, es_elaborado: nuevoValor }
          : ins
      )
    );
  }, []);

  /* ── Compras ── */
  const RANGO_COMPRAS_KEY = 'lazarillo:rangoCompras';

  // El período de compras vive en la barra única (BarraGestionContext): no se
  // pierde ni se recarga al pasar a Menú y volver. Separado del de ventas.
  const barraGestion = useBarraGestion();
  const rangoCompras = barraGestion.rangoCompras;
  const setRangoCompras = barraGestion.setRangoCompras;

  // El KPI de food cost lo dibuja la barra única (BarraGestion).

  const handleRangoComprasChange = useCallback((nuevoRango) => {
    setRangoCompras(nuevoRango);
    try { localStorage.setItem(RANGO_COMPRAS_KEY, JSON.stringify(nuevoRango)); } catch { }
  }, []);

  const [comprasMap, setComprasMap] = useState(new Map());
  const [comprasLoading, setComprasLoading] = useState(false);
  const [comprasMapByBranch, setComprasMapByBranch] = useState({});
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const rangoComprasRef = useRef(rangoCompras);
  useEffect(() => { rangoComprasRef.current = rangoCompras; }, [rangoCompras]);

  useEffect(() => {
    if (!firstDateCompras) return;
    // Solo actualizar el from si el modo activo ES histórico
    if (rangoComprasRef.current?.mode === 'all') {
      setRangoCompras(prev => {
        const next = { ...prev, from: firstDateCompras };
        try { localStorage.setItem(RANGO_COMPRAS_KEY, JSON.stringify(next)); } catch { }
        return next;
      });
    }
  }, [firstDateCompras]);

  // ── Compras principales (columna "Compras ($)") ──
  useEffect(() => {
    if (!businessId || !rangoCompras?.from || !rangoCompras?.to) return;
    let cancelled = false;
    setComprasLoading(true);

    const filter = activeBranchFilter;
    let branch_id = null;

    if (filter?.mode === 'main') {
      branch_id = 'none'; // solo registros sin branch_id
    } else if (filter?.mode === 'branch') {
      branch_id = filter.branchId; // solo esa sucursal
    }
    // mode === 'all' → branch_id = null → trae todo sumado

    purchasesList(businessId, {
      from: rangoCompras.from,
      to: rangoCompras.to,
      limit: 10000,
      branch_id,
    })
      .then((res) => {
        if (cancelled) return;
        setComprasMap(buildComprasMap(res?.data ?? []));
      })
      .catch((e) => {
        if (cancelled) return;
        console.warn('[InsumosMain] compras load error:', e.message);
        setComprasMap(new Map());
      })
      .finally(() => { if (!cancelled) setComprasLoading(false); });

    return () => { cancelled = true; };
  }, [businessId, rangoCompras, activeBranchFilter]);

  // ── Compras por sucursal (columnas extra) — solo en modo "Todas" ──
  useEffect(() => {
    // Solo mostrar columnas extra cuando está en modo "Todas"
    if (activeBranchFilter?.mode !== 'all') {
      setComprasMapByBranch({});
      return;
    }
    const branches = rawBranches || []; // solo sucursales reales, sin principal
    if (branches.length === 0 || !businessId || !rangoCompras?.from || !rangoCompras?.to) {
      setComprasMapByBranch({});
      return;
    }
    let cancelled = false;
    Promise.all(
      branches.map(async (branch) => {
        try {
          const res = await purchasesList(businessId, {
            from: rangoCompras.from,
            to: rangoCompras.to,
            limit: 10000,
            branch_id: branch.id,
          });
          return { branchId: branch.id, map: buildComprasMap(res?.data ?? []) };
        } catch {
          return { branchId: branch.id, map: new Map() };
        }
      })
    ).then(results => {
      if (cancelled) return;
      const byBranch = {};
      results.forEach(({ branchId, map }) => { byBranch[branchId] = map; });
      setComprasMapByBranch(byBranch);
    });
    return () => { cancelled = true; };
  }, [rawBranches, businessId, rangoCompras, activeBranchFilter]);

  useEffect(() => {
    if (!resolvedBizId) return;
    const token = localStorage.getItem('token') || '';
    fetch(`${BASE}/businesses/${resolvedBizId}/recetas-elaborados`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Business-Id': String(resolvedBizId),
      },
    })
      .then(r => r.json())
      .then(d => { if (d?.ok && d?.data) setRecetasElaborados(d.data); })
      .catch(() => { });
  }, [resolvedBizId, reloadKey]);

  /* ── Callbacks ── */
  const notify = useCallback((msg, type = 'success') => setSnack({ open: true, msg, type }), []);
  // Antes reloadKey por sí solo disparaba el refetch completo (estaba en el array de
  // deps del efecto de carga). Ahora ese efecto lee de hooks cacheados, así que
  // forceRefresh también tiene que invalidar esas queries explícitamente — reloadKey
  // sigue existiendo porque el efecto de "ensure grupos especiales" todavía depende de él.
  const forceRefresh = useCallback(() => {
    setReloadKey((k) => k + 1);
    const rBiz = Number(resolvedBizId) || 0;
    queryClient.invalidateQueries({ queryKey: ['insumos-rubros', rBiz] });
    queryClient.invalidateQueries({ queryKey: ['insumos-list'] }); // todas las páginas/filtros de este negocio
    queryClient.invalidateQueries({ queryKey: ['insumo-groups', rBiz] });
    if (businessId && String(businessId) !== String(resolvedBizId)) {
      queryClient.invalidateQueries({ queryKey: ['insumo-groups', Number(businessId) || 0] });
      queryClient.invalidateQueries({ queryKey: ['insumos-rubros', Number(businessId) || 0] }); // nombres propios del subnegocio
    }
  }, [resolvedBizId, businessId, queryClient]);
  const onMutateGroups = useCallback((action) => setGroups((prev) => applyMutation(prev, action)), []);
  const lastManualPickRef = useRef(0);
  const markManualPick = () => { lastManualPickRef.current = Date.now(); };

  /**
   * Optimistic removal: saca el insumo de allInsumos al instante para que
   * desaparezca de la vista actual (no-elaborados ↔ elaborados) sin esperar
   * el reload completo del catálogo. El setReloadKey() subsiguiente (que viene
   * de onReloadCatalogo en InsumoAccionesMenu) reconcilia el estado con el servidor.
   */
  const handleAfterToggleElaborado = useCallback((insumoId) => {
    setAllInsumos((prev) => prev.filter((ins) => Number(ins.id) !== Number(insumoId)));
  }, []);

  const handleSyncCompras = useCallback(async () => {
    if (!businessId || !rangoCompras?.from || !rangoCompras?.to) return;
    setSyncing(true);
    try {
      const res = await purchasesSync(businessId, { from: rangoCompras.from, to: rangoCompras.to });
      notify('Compras sincronizadas: ' + (res.inserted ?? 0) + ' nuevas, ' + (res.updated ?? 0) + ' actualizadas', 'success');
      const list = await purchasesList(businessId, { from: rangoCompras.from, to: rangoCompras.to, limit: 10000 });
      setComprasMap(buildComprasMap(list?.data ?? []));
    } catch (e) {
      notify('Error al sincronizar: ' + e.message, 'error');
    } finally { setSyncing(false); }
  }, [businessId, rangoCompras, notify]);

  const handleDownloadCompras = useCallback(async () => {
    if (!businessId || !rangoCompras?.from || !rangoCompras?.to) return;
    setDownloading(true);
    try {
      await purchasesDownloadCsv(businessId, { from: rangoCompras.from, to: rangoCompras.to });
    } catch (e) {
      notify('Error al descargar: ' + e.message, 'error');
    } finally { setDownloading(false); }
  }, [businessId, rangoCompras, notify]);

  // Reporte de costo/precio sugerido/margen para listas de insumos ELABORADOS
  // (tienen receta propia, nunca se compran → el CSV de compras siempre les da
  // vacío). Mismos 3 datos que muestra el pie del modal de receta del
  // elaborado: costo por porción (o total si no tiene rendimiento en lotes de
  // más de 1), precio sugerido, y el % objetivo con el que se calculó.
  const generarReporteElaborados = useCallback((ids, listName) => {
    const porId = new Map((allInsumos || []).map(i => [Number(i.id), i]));
    const esc = (v) => {
      if (v == null) return '';
      const s = String(v);
      return s.includes(';') || s.includes('"') || s.includes('\n')
        ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const fmtNum = (n) => Number(n || 0).toFixed(2).replace('.', ',');

    const headers = ['Código', 'Nombre', 'Unidad', 'Costo', 'Precio sugerido', 'Margen objetivo (%)'];
    const lines = [headers.join(';')];
    for (const id of ids) {
      const ins = porId.get(Number(id));
      const rec = recetasElaborados[String(id)];
      if (!ins || !rec) continue;
      const porciones = Number(rec.porciones) || 1;
      const costo = porciones > 0 ? Number(rec.costoTotal) / porciones : Number(rec.costoTotal);
      const codigo = ins.codigo_maxi || ins.codigo_mostrar || `INS-${id}`;
      lines.push([
        esc(codigo),
        esc(ins.nombre),
        esc(ins.unidad_med || ''),
        fmtNum(costo),
        fmtNum(rec.precioSugerido),
        fmtNum(rec.porcentajeVenta),
      ].join(';'));
    }

    const bom = '﻿';
    const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const safeName = (listName || 'lista').replace(/[^a-zA-Z0-9_\-áéíóúüñÁÉÍÓÚÜÑ ]/g, '').trim();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `costos_${safeName}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    showAlert(`✓ Reporte de costos de "${listName}" descargado`, 'success');
  }, [allInsumos, recetasElaborados]);

  // ── Descarga de compras por lista de insumos ──────────────────────────────
  const handleDownloadList = useCallback(async (listId, listName) => {
    if (!businessId) {
      showAlert('No hay negocio activo para descargar.', 'warning');
      return;
    }
    try {
      // Obtener los insumo_ids de la lista
      const { httpBiz } = await import('@/servicios/apiBusinesses');
      const res = await httpBiz(`/insumo-lists/${listId}/items`, {}, businessId);
      const ids = (res?.items || []).map(i => Number(i.insumo_id)).filter(n => n > 0);

      if (ids.length === 0) {
        showAlert(`La lista "${listName}" no tiene insumos.`, 'warning');
        return;
      }

      // Lista de insumos ELABORADOS (tienen receta propia): no se compran, el
      // CSV de compras siempre daría vacío. Reporte de costo/margen en su lugar.
      const todosElaborados = ids.every(id => recetasElaborados[String(id)]);
      if (todosElaborados) {
        generarReporteElaborados(ids, listName);
        return;
      }

      if (!rangoCompras?.from || !rangoCompras?.to) {
        showAlert('No hay periodo activo para descargar.', 'warning');
        return;
      }

      const branchId = activeBranchFilter?.mode === 'branch'
        ? activeBranchFilter.branchId
        : activeBranchFilter?.mode === 'main' ? 'none' : null;

      const blob = await purchasesDownloadCsvByIds(businessId, {
        from: rangoCompras.from,
        to: rangoCompras.to,
        insumoIds: ids,
        branchId,
      });

      if (!blob || blob.size === 0) {
        showAlert('No hay compras en el periodo seleccionado para esta lista.', 'info');
        return;
      }

      const safeName = (listName || 'lista').replace(/[^a-zA-Z0-9_\-áéíóúüñÁÉÍÓÚÜÑ ]/g, '').trim();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `compras_${safeName}_${rangoCompras.from}_a_${rangoCompras.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showAlert(`✓ Compras de "${listName}" descargadas`, 'success');
    } catch (err) {
      console.error('handleDownloadList insumos error:', err);
      showAlert(`Error al descargar: ${err.message || err}`, 'error');
    }
  }, [businessId, rangoCompras, activeBranchFilter, recetasElaborados, generarReporteElaborados]);

  /* ── Favorita ── */
  useEffect(() => {
    const key = getFavKey(resolvedBizId);
    if (Number.isFinite(Number(favoriteGroupId))) localStorage.setItem(key, String(favoriteGroupId));
    else localStorage.removeItem(key);
  }, [favoriteGroupId, resolvedBizId]);

  useEffect(() => {
    const bid = resolvedBizId;
    setFavoriteGroupId(null);
    if (!bid) return;
    (async () => {
      try {
        const res = await BusinessesAPI.getFavoriteGroup(bid, { scope: 'insumo' });
        const favIdFromDb = Number(res?.favoriteGroupId);
        if (Number.isFinite(favIdFromDb) && favIdFromDb > 0) {
          setFavoriteGroupId(favIdFromDb);
        } else {
          const localFav = Number(localStorage.getItem(getFavKey(bid)));
          setFavoriteGroupId(Number.isFinite(localFav) && localFav > 0 ? localFav : null);
        }
      } catch {
        const localFav = Number(localStorage.getItem(getFavKey(bid)));
        setFavoriteGroupId(Number.isFinite(localFav) ? localFav : null);
      }
    })();
  }, [resolvedBizId]);

  /* ── Discontinuados POR NEGOCIO ── */
  const discontinuadosGroupId = useMemo(() => {
    const g = (groupsActiveBiz || []).find(esDiscontinuadosGroup);
    return g ? Number(g.id) : null;
  }, [groupsActiveBiz]);

  const discontinuadosIds = useMemo(() => {
    const disc = (groupsActiveBiz || []).find(esDiscontinuadosGroup);
    if (!disc) return new Set();
    const items = disc?.items || disc?.insumos || [];
    return new Set(items.map((it) => Number(it.insumo_id ?? it.id)).filter((n) => Number.isFinite(n) && n > 0));
  }, [groupsActiveBiz]);

  /* ── Base de insumos ── */
  const baseAll = useMemo(() => allInsumos || [], [allInsumos]);
  const baseActivos = useMemo(() => baseAll.filter((i) => !discontinuadosIds.has(Number(i.id))), [baseAll, discontinuadosIds]);
  const baseInactivos = useMemo(() => baseAll.filter((i) => discontinuadosIds.has(Number(i.id))), [baseAll, discontinuadosIds]);

  /* ── Grupos filtrados por división ── */
  const isSubnegocio = useMemo(
    () => resolvedBizId && businessId && String(resolvedBizId) !== String(businessId),
    [resolvedBizId, businessId]
  );

  const groupsScoped = useMemo(() => {
    if (isSubnegocio) return groups || [];
    if (isMainDivision) {
      const assignedSet = new Set(assignedInsumoGroupIds || []);
      return (groups || []).filter((g) => {
        if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esElaboradosGroup(g) || esTop20Group(g)) return true;
        return !assignedSet.has(Number(g?.id));
      });
    }
    const activeSet = new Set(activeDivisionInsumoGroupIds || []);
    return (groups || []).filter((g) => {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esElaboradosGroup(g) || esTop20Group(g)) return true;
      return activeSet.has(Number(g?.id));
    });
  }, [groups, isSubnegocio, isMainDivision, activeDivisionInsumoGroupIds, assignedInsumoGroupIds]);

  // id → rubro (normalizado), para cruzar membresía de agrupaciones por rubro.
  const rubroPorInsumoId = useMemo(() => {
    const m = new Map();
    (allInsumos || []).forEach((i) => {
      const id = Number(i?.id);
      if (!Number.isFinite(id)) return;
      const rubro = String(i?.rubro_nombre || i?.rubroNombre || i?.rubro || '').trim().toLowerCase();
      if (rubro) m.set(id, rubro);
    });
    return m;
  }, [allInsumos]);

  // Para cada rubro (normalizado): en qué agrupaciones reales ya tiene insumos
  // hoy, y cuántos — usado por "Mover a…" en Sin Agrupación para mover directo
  // si el rubro vive en una sola, o abrir el selector si está repartido.
  const repartoPorRubro = useMemo(() => {
    const out = new Map();
    for (const g of (groupsScoped || [])) {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esElaboradosGroup(g) || esTop20Group(g)) continue;
      const counts = new Map();
      (g.items || g.insumos || []).forEach((it) => {
        const id = Number(it?.insumo_id ?? it?.id);
        const rubro = rubroPorInsumoId.get(id);
        if (!rubro) return;
        counts.set(rubro, (counts.get(rubro) || 0) + 1);
      });
      counts.forEach((count, rubro) => {
        if (!out.has(rubro)) out.set(rubro, []);
        out.get(rubro).push({ groupId: g.id, nombre: g.nombre ?? g.name, count });
      });
    }
    return out;
  }, [groupsScoped, rubroPorInsumoId]);

  /* ── Recarga principal — cacheada (React Query) ──
     Antes esto era un único useEffect que, en CADA montaje (cada navegación de vuelta a
     /insumos), volvía a pedir rubros + los 2000+ insumos + grupos desde cero. Ahora las
     4 lecturas puras van por hooks cacheados (useInsumosRubros/useInsumosList/
     useInsumoGroups) que llegan instantáneo desde cache en la segunda visita; lo que
     "asegura" el grupo especial (ensureTodoInsumos/ensureDiscontinuadosInsumos — create-
     if-missing, no es lectura pura) sigue como efecto aparte más abajo. */
  const isSubneg = !!(businessId && String(businessId) !== String(resolvedBizId));
  const resolvedBizIdNum = Number(resolvedBizId) || 0;
  const businessIdNum = Number(businessId) || 0;

  const { data: rubrosData } = useInsumosRubros(resolvedBizIdNum);
  // Subnegocio: nombres PROPIOS de rubro (Diego 11/11: renombrar en Container FC no debe
  // cambiar el Bar). Los insumos y los códigos son los del principal; solo cambia el nombre.
  const { data: rubrosLocalData } = useInsumosRubros(isSubneg ? businessIdNum : 0);
  const { data: insumosListData, isFetching: insumosListFetching } = useInsumosList({
    page: 1, limit: 999999, search: '', bizIdOverride: resolvedBizIdNum,
  });
  const { data: groupsData, isFetching: groupsFetching } = useInsumoGroups(resolvedBizIdNum);
  const { data: groupsActiveBizData } = useInsumoGroups(isSubneg ? businessIdNum : 0);
  // El catálogo y las agrupaciones son dos queries separadas que pueden
  // resolver en momentos distintos — mientras CUALQUIERA de las dos está
  // recargando, el resumen de "Sin Agrupación" puede calcular un número
  // transitorio incorrecto. Se pasa a InsumosTable para que recién muestre
  // el aviso cuando las dos terminaron, no después de un tiempo fijo.
  const catalogoRecargando = insumosListFetching || groupsFetching;

  // useLayoutEffect (no useEffect): corre sincrónico ANTES del pintado del
  // navegador — con useEffect, cada montaje (cambiar de pestaña, volver con el
  // buscador global) pintaba un frame con los arrays vacíos y recién después
  // los llenaba, el "pestañeo" que se nota al navegar entre Artículos/Insumos.
  // Con datos ya en caché (React Query) esto deja el cambio de pantalla
  // instantáneo, sin ese frame intermedio vacío.
  useLayoutEffect(() => {
    if (!businessId) {
      setAllInsumos([]); setGroups([]); setGroupsActiveBiz([]); setRubrosMap(new Map()); setRubrosIdMap(new Map());
      setSelectedGroupId(null); setRubroSeleccionado(null);
      return;
    }
    // codigo → nombre propio del subnegocio (solo rubros reales con código numérico)
    const nombresLocales = new Map();
    if (isSubneg && rubrosLocalData) {
      (rubrosLocalData?.items || rubrosLocalData?.data || []).forEach((r) => {
        if (r?.origen === 'manual' || r?.codigo == null || !String(r?.nombre || '').trim()) return;
        nombresLocales.set(String(r.codigo), String(r.nombre).trim());
      });
    }
    if (rubrosData) {
      const items = rubrosData?.items || rubrosData?.data || [];
      const map = new Map();
      const idMap = new Map(); // id → info (por si insumos usan ID interno)
      items.forEach((rubro) => {
        const codigo = String(rubro.codigo);
        const info = { codigo: rubro.codigo, nombre: nombresLocales.get(codigo) || rubro.nombre || String(codigo), es_elaborador: rubro.es_elaborador === true };
        map.set(codigo, info);
        if (rubro.id != null) idMap.set(String(rubro.id), info);
      });
      setRubrosMap(map);
      setRubrosIdMap(idMap);
    }
    if (groupsData) {
      const list = Array.isArray(groupsData?.data) ? groupsData.data : Array.isArray(groupsData) ? groupsData : [];
      setGroups(list);
      if (selectedGroupId && !esVistaAutoInsumos(selectedGroupId) && !list.some((g) => Number(g.id) === Number(selectedGroupId))) {
        setSelectedGroupId(null); setRubroSeleccionado(null);
      }
    }
    if (insumosListData) {
      const dataAll = Array.isArray(insumosListData?.data) ? insumosListData.data : [];
      setAllInsumos(nombresLocales.size
        ? dataAll.map((i) => {
          const local = nombresLocales.get(String(i?.rubro_codigo ?? i?.rubro ?? ''));
          return local ? { ...i, rubro_nombre: local } : i;
        })
        : dataAll);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, rubrosData, groupsData, insumosListData, rubrosLocalData, isSubneg]);

  useLayoutEffect(() => {
    if (!businessId) return;
    const list = groupsActiveBizData
      ? (Array.isArray(groupsActiveBizData?.data) ? groupsActiveBizData.data : Array.isArray(groupsActiveBizData) ? groupsActiveBizData : [])
      : (Array.isArray(groupsData?.data) ? groupsData.data : Array.isArray(groupsData) ? groupsData : []);
    setGroupsActiveBiz(list);
  }, [businessId, groupsActiveBizData, groupsData]);

  /* ── Asegurar grupos especiales (Todo / Discontinuados) + exclusiones ──
     Create-if-missing con side-effects — no es lectura pura, se mantiene como efecto
     imperativo aparte, con su propio guard de carrera para cambios rápidos de negocio. */
  const ensureRunRef = useRef(0);
  useEffect(() => {
    if (!businessId) { setTodoGroupId(null); setElaboradosGroupId(null); setTop20GroupId(null); setExcludedIds(new Set()); return; }
    const runId = ++ensureRunRef.current;
    let isCancelled = false;
    const safe = (fn) => { if (isCancelled || ensureRunRef.current !== runId) return; fn(); };

    (async () => {
      try {
        try { await ensureDiscontinuadosInsumos(resolvedBizId); } catch { }
        if (isSubneg) {
          try { await ensureDiscontinuadosInsumos(businessId); } catch { }
        }
        try {
          const elabGroup = await ensureElaboradosInsumos(resolvedBizId);
          if (isSubneg) { try { await ensureElaboradosInsumos(businessId); } catch { } }
          safe(() => setElaboradosGroupId(elabGroup?.id || null));
        } catch { }
        try {
          const top20Group = await ensureTop20Insumos(resolvedBizId);
          if (isSubneg) { try { await ensureTop20Insumos(businessId); } catch { } }
          safe(() => setTop20GroupId(top20Group?.id || null));
        } catch { }
        const todoGroup = await ensureTodoInsumos(resolvedBizId);
        if (isCancelled || ensureRunRef.current !== runId) return;
        safe(() => setTodoGroupId(todoGroup?.id || null));
        // Por si ensureTodoInsumos/ensureDiscontinuadosInsumos/ensureElaboradosInsumos
        // crearon un grupo nuevo: invalidar para que useInsumoGroups lo traiga sin
        // depender de un reload completo.
        queryClient.invalidateQueries({ queryKey: ['insumo-groups', Number(resolvedBizId) || 0] });
        if (isSubneg) queryClient.invalidateQueries({ queryKey: ['insumo-groups', Number(businessId) || 0] });
        if (todoGroup?.id) {
          const exclusiones = await getExclusionesInsumos(resolvedBizId, todoGroup.id);
          if (isCancelled || ensureRunRef.current !== runId) return;
          const ids = (exclusiones || []).filter((e) => e.scope === 'insumo').map((e) => Number(e.ref_id)).filter(Boolean);
          safe(() => setExcludedIds(new Set(ids)));
        }
      } catch (e) {
        if (isCancelled || ensureRunRef.current !== runId) return;
        console.error('[ensure grupos especiales] Error:', e);
      }
    })();
    return () => { isCancelled = true; };
  }, [businessId, resolvedBizId, isSubneg, reloadKey, queryClient]);

  // Helper: resuelve el rubroInfo correcto dado un insumo.
  // Nivel 1: busca por código Maxi en rubrosMap.
  // Nivel 2: busca por ID interno en rubrosIdMap (cuando rubro_codigo es un ID de BD).
  // Nivel 3: busca por nombre del rubro si el insumo lo trae.
  const resolveRubroInfo = useCallback((ins) => {
    const codigoCrudo = String(ins?.rubro_codigo || ins?.rubro || '');
    if (codigoCrudo) {
      const porCodigo = rubrosMap.get(codigoCrudo);
      if (porCodigo) return porCodigo;
      // Puede ser un ID interno
      const porId = rubrosIdMap.get(codigoCrudo);
      if (porId) return porId;
    }
    // Fallback: buscar por nombre si el insumo lo trae
    const nombreCrudo = String(ins?.rubro_nombre || ins?.rubroNombre || '');
    if (nombreCrudo) {
      const porNombre = rubroNombreToInfo.get(nombreCrudo);
      if (porNombre) return porNombre;
    }
    return null;
  }, [rubrosMap, rubrosIdMap, rubroNombreToInfo]);

  /* ── IDs sin agrupación ── */
  const activeIdSet = useMemo(() => new Set(baseActivos.map((i) => Number(i.id)).filter(Number.isFinite)), [baseActivos]);
  const inactiveIdSet = useMemo(() => new Set(baseInactivos.map((i) => Number(i.id)).filter(Number.isFinite)), [baseInactivos]);
  const idsEnOtras = useMemo(() => new Set(
    (groups || []).filter((g) => !esTodoGroup(g) && !esDiscontinuadosGroup(g))
      .flatMap((g) => (g.items || g.insumos || []).map((i) => Number(i.insumo_id ?? i.id)))
      .filter((n) => Number.isFinite(n) && n > 0)
  ), [groups]);

  // Map id→insumo para no hacer .find() dentro de cada loop de abajo.
  const insumoById = useMemo(() => {
    const m = new Map();
    baseAll.forEach((ins) => { const id = Number(ins?.id); if (Number.isFinite(id)) m.set(id, ins); });
    return m;
  }, [baseAll]);

  // Membresía de la agrupación fija "Elaborados" — calculada (igual que Sin
  // agrupación), nunca asignada a mano. Un elaborado vive SOLO acá: se resta
  // de cualquier otra agrupación real y de "Sin agrupación" más abajo.
  const idsElaboradosActivos = useMemo(() => {
    const res = new Set();
    activeIdSet.forEach((id) => { const ins = insumoById.get(id); if (ins && esInsumoElaborado(ins, resolveRubroInfo)) res.add(id); });
    return res;
  }, [activeIdSet, insumoById, resolveRubroInfo]);

  const idsElaboradosInactivos = useMemo(() => {
    const res = new Set();
    inactiveIdSet.forEach((id) => { const ins = insumoById.get(id); if (ins && esInsumoElaborado(ins, resolveRubroInfo)) res.add(id); });
    return res;
  }, [inactiveIdSet, insumoById, resolveRubroInfo]);

  // Ranking de compras del período elegido en `rangoCompras` — fuente de la
  // membresía de "Top 20". Se recalcula solo al cambiar de negocio o de rango
  // (no depende de la agrupación seleccionada). limit:40 de margen para que,
  // tras excluir discontinuados/elaborados, sigan quedando hasta 20 reales.
  const [top20RankingRaw, setTop20RankingRaw] = useState([]);
  useEffect(() => {
    if (!businessId || !rangoCompras?.from || !rangoCompras?.to) { setTop20RankingRaw([]); return; }
    let cancel = false;
    // Mismo scoping que el efecto de comprasMap de arriba: compras viven en
    // el negocio raíz (businessId), filtradas por la misma sucursal activa.
    const filter = activeBranchFilter;
    let branch_id = null;
    if (filter?.mode === 'main') branch_id = 'none';
    else if (filter?.mode === 'branch') branch_id = filter.branchId;
    (async () => {
      try {
        const res = await purchasesRanking(businessId, { from: rangoCompras.from, to: rangoCompras.to, branch_id, limit: 40 });
        if (cancel) return;
        setTop20RankingRaw(Array.isArray(res?.items) ? res.items : []);
      } catch (e) {
        if (!cancel) setTop20RankingRaw([]);
      }
    })();
    return () => { cancel = true; };
  }, [businessId, rangoCompras?.from, rangoCompras?.to, activeBranchFilter]);

  const idsTop20Insumos = useMemo(() => {
    const out = [];
    for (const it of top20RankingRaw) {
      const id = Number(it?.id);
      if (!Number.isFinite(id)) continue;
      if (discontinuadosIds.has(id)) continue;
      if (idsElaboradosActivos.has(id)) continue;
      out.push(id);
    }
    return new Set(out.slice(0, 20));
  }, [top20RankingRaw, discontinuadosIds, idsElaboradosActivos]);
  // Puesto de cada uno (el Set conserva el orden del ranking).
  const puestosTop20Insumos = useMemo(
    () => new Map([...idsTop20Insumos].map((id, k) => [id, k + 1])),
    [idsTop20Insumos]);

  // «Nuevos» (Diego 07/12/2026): los últimos dados de alta, sin la carga inicial. La lista la arma el
  // servidor (40, del más nuevo al más viejo); acá se queda con los primeros 10 activos de este negocio.
  const [nuevosInsRaw, setNuevosInsRaw] = useState([]);
  const [nuevosInsTick, setNuevosInsTick] = useState(0);
  useEffect(() => {
    const h = () => setNuevosInsTick((t) => t + 1);
    window.addEventListener('insumos:updated', h);
    return () => window.removeEventListener('insumos:updated', h);
  }, []);
  useEffect(() => {
    if (!resolvedBizId) { setNuevosInsRaw([]); return; }
    let cancel = false;
    fetch(`${BASE}/businesses/${resolvedBizId}/nuevos`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(resolvedBizId) },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancel) setNuevosInsRaw(Array.isArray(d?.insumos) ? d.insumos : []); })
      .catch(() => { });
    return () => { cancel = true; };
  }, [resolvedBizId, nuevosInsTick, baseAll.length]);
  // id → { alta, sinCompras }, en orden (del más nuevo al más viejo). «Sin compras»: nunca se compró
  // (los elaborados no se compran: no se marcan).
  const altasNuevosIns = useMemo(() => {
    const porId = new Map(baseActivos.map((i) => [Number(i.id), i]));
    const m = new Map();
    for (const r of nuevosInsRaw) {
      const id = Number(r?.id);
      const ins = porId.get(id);
      if (!ins) continue;
      const sinCompras = !idsElaboradosActivos.has(id) && ins.precio_ultima_compra == null;
      m.set(id, { alta: r.alta, sinCompras });
      if (m.size >= NUEVOS_INS_CANTIDAD) break;
    }
    return m;
  }, [nuevosInsRaw, baseActivos, idsElaboradosActivos]);
  const idsNuevosIns = useMemo(() => new Set(altasNuevosIns.keys()), [altasNuevosIns]);
  const nuevosInsResumen = useMemo(() => ({
    n: altasNuevosIns.size,
    sinCompras: [...altasNuevosIns.values()].filter((x) => x.sinCompras).length,
  }), [altasNuevosIns]);

  // «A revisar» (Diego 16/12/2026, #236): comprado vs según recetas, cada insumo en su ciclo de compra. Se
  // pide recién al entrar (el cálculo tarda unos segundos) y queda guardado mientras se navega.
  const [revisarPedido, setRevisarPedido] = useState(false);
  useEffect(() => { if (esARevisarInsumos(selectedGroupId)) setRevisarPedido(true); }, [selectedGroupId]);
  useEffect(() => { setRevisarPedido(esARevisarInsumos(selectedGroupId)); }, [resolvedBizId]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: consumoData, isFetching: consumoCargando } = useQuery({
    enabled: !!resolvedBizId && revisarPedido,
    queryKey: ['insumosConsumo', resolvedBizId],
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    queryFn: async () => {
      const r = await fetch(`${BASE}/businesses/${resolvedBizId}/gestion/insumos/consumo`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(resolvedBizId) },
      });
      if (!r.ok) throw new Error(`consumo ${r.status}`);
      return r.json();
    },
  });
  const consumoRevisar = useMemo(() => {
    const m = new Map();
    for (const r of consumoData?.insumos || []) {
      if (r.estado !== 'ok') continue;
      if (Math.abs(r.diferencia_pct ?? 0) < REVISAR_MIN_PCT || Math.abs(r.diferencia_pesos ?? 0) < REVISAR_MIN_PESOS) continue;
      m.set(Number(r.insumo_id), r);
    }
    return m;
  }, [consumoData]);
  const idsRevisar = useMemo(() => new Set(consumoRevisar.keys()), [consumoRevisar]);
  const revisarResumen = useMemo(() => ({
    n: consumoRevisar.size, cargando: consumoCargando && !consumoData,
  }), [consumoRevisar, consumoCargando, consumoData]);

  const idsSinAgrupActivos = useMemo(() => {
    const res = new Set();
    activeIdSet.forEach((id) => { if (!excludedIds.has(id) && !idsEnOtras.has(id) && !idsElaboradosActivos.has(id)) res.add(id); });
    return res;
  }, [activeIdSet, excludedIds, idsEnOtras, idsElaboradosActivos]);

  const idsSinAgrupInactivos = useMemo(() => {
    const res = new Set();
    inactiveIdSet.forEach((id) => { if (!excludedIds.has(id) && !idsEnOtras.has(id) && !idsElaboradosInactivos.has(id)) res.add(id); });
    return res;
  }, [inactiveIdSet, excludedIds, idsEnOtras, idsElaboradosInactivos]);

  /* ── Vista y tabla ── */
  const selectedGroup = useMemo(() => {
    const id = Number(selectedGroupId);
    if (!Number.isFinite(id) || id <= 0) return null;
    return (groupsScoped || []).find((g) => Number(g.id) === id) || null;
  }, [selectedGroupId, groupsScoped]);

  const isDiscView = useMemo(() => selectedGroup ? esDiscontinuadosGroup(selectedGroup) : false, [selectedGroup]);
  const isElaboradosView = useMemo(
    () => !!elaboradosGroupId && Number(selectedGroupId) === Number(elaboradosGroupId),
    [elaboradosGroupId, selectedGroupId]
  );
  const isTop20View = useMemo(
    () => !!top20GroupId && Number(selectedGroupId) === Number(top20GroupId),
    [top20GroupId, selectedGroupId]
  );

  const sidebarBase = useMemo(() => {
    if (isDiscView) return (baseAll || []).filter((i) => discontinuadosIds.has(Number(i.id)));
    return baseActivos;
  }, [isDiscView, baseAll, baseActivos, discontinuadosIds]);

  const visibleIds = useMemo(() => {
    if (!selectedGroupId) return null;
    if (esNuevosInsumos(selectedGroupId)) return idsNuevosIns;
    if (esARevisarInsumos(selectedGroupId)) return idsRevisar;
    const gId = Number(selectedGroupId);
    const g = groupsScoped.find((x) => Number(x.id) === gId);
    if (!g) return null;
    // Discontinuados: bypass intacto, muestra todo lo que tenga asignado sin
    // distinción elaborado/no-elaborado.
    if (esDiscontinuadosGroup(g)) return discontinuadosIds;
    // Elaborados: universo global calculado, cruza cualquier agrupación real.
    if (esElaboradosGroup(g)) return isDiscView ? idsElaboradosInactivos : idsElaboradosActivos;
    // Top 20: ranking de compras del período — siempre activos, no tiene
    // vista "inactiva" (un discontinuado nunca entra acá).
    if (esTop20Group(g)) return idsTop20Insumos;
    if (todoGroupId && gId === Number(todoGroupId)) return isDiscView ? idsSinAgrupInactivos : idsSinAgrupActivos;
    // Agrupación real cualquiera: igual que siempre, menos los elaborados —
    // un insumo elaborado ya no debe aparecer acá aunque el backend lo tenga
    // asignado (vive únicamente en "Elaborados").
    const baseSet = isDiscView ? inactiveIdSet : activeIdSet;
    const elaboradosSet = isDiscView ? idsElaboradosInactivos : idsElaboradosActivos;
    const s = new Set();
    (g.items || g.insumos || []).forEach((it) => {
      const id = Number(it.insumo_id ?? it.id);
      if (Number.isFinite(id) && baseSet.has(id) && !elaboradosSet.has(id)) s.add(id);
    });
    return s;
  }, [selectedGroupId, groupsScoped, todoGroupId, isDiscView, activeIdSet, inactiveIdSet,
      idsSinAgrupActivos, idsSinAgrupInactivos, idsElaboradosActivos, idsElaboradosInactivos,
      idsTop20Insumos, discontinuadosIds, idsNuevosIns, idsRevisar]);

  const filteredBase = useMemo(() => {
    const hasActiveList = activeInsumoListId && activeInsumoListItems instanceof Set && activeInsumoListItems.size > 0;

    // Si hay lista activa, filtrar desde TODOS los insumos activos, no solo los de la agrupación
    const baseForFilter = hasActiveList ? baseActivos : sidebarBase;
    // Si hay lista activa de insumos → mostrar todos los insumos de la lista
    // ignorando el filtro de agrupación/visibleIds
    const effectiveIds = hasActiveList ? activeInsumoListItems : visibleIds;

    // El filtrado elaborados/no-elaborados ya queda resuelto en `visibleIds`
    // (la agrupación fija "Elaborados" tiene su propio set global calculado,
    // y cualquier otra agrupación ya viene sin elaborados) — no hace falta un
    // post-filtro por vista acá.
    const base = !effectiveIds ? baseForFilter : (baseForFilter || []).filter((ins) => {
      const id = Number(ins?.id);
      if (!Number.isFinite(id) || !effectiveIds.has(id)) return false;
      if (!isDiscView && discontinuadosIds.has(id)) return false;
      return true;
    });

    return base;
  }, [sidebarBase, baseActivos, visibleIds, isDiscView, discontinuadosIds, activeInsumoListId, activeInsumoListItems]);

  // El "ojito" (soloConCompras, solo tiene sentido en No elaborados) filtra
  // filas en la tabla — antes el árbol de rubros del sidebar no se enteraba,
  // así que un rubro que se quedaba sin ningún insumo con compras seguía
  // apareciendo entero (con su conteo completo, ignorando el filtro).
  // Excepción del ojito: un insumo dado de alta hace poco (DIAS_INSUMO_NUEVO) se ve
  // aunque todavía no tenga compras — si no, el que se acaba de agregar desaparecía.
  const DIAS_INSUMO_NUEVO = 30;
  const pasaOjito = useCallback((insumo) => {
    if (verAunqueSinCompras != null && Number(insumo?.id) === verAunqueSinCompras) return true;
    const c = comprasMap.get(Number(insumo?.id));
    if (c && (Number(c.neto ?? 0) + Number(c.iva ?? 0)) > 0) return true;
    const alta = new Date(insumo?.created_at || insumo?.createdAt || 0).getTime();
    return Number.isFinite(alta) && alta > 0 && (Date.now() - alta) <= DIAS_INSUMO_NUEVO * 86400000;
  }, [comprasMap, verAunqueSinCompras]);

  const rubrosTreeBase = useMemo(() => {
    // «Nuevos»: el ojito no aplica (justamente muestra lo que todavía no se compró).
    if (!(soloConCompras && !isElaboradosView) || esVistaAutoInsumos(selectedGroupId)) return filteredBase;
    return filteredBase.filter(pasaOjito);
  }, [filteredBase, soloConCompras, isElaboradosView, pasaOjito, selectedGroupId]);

  const rubrosTree = useMemo(() => {
    if (!rubrosTreeBase.length) return [];
    const map = new Map();
    rubrosTreeBase.forEach((insumo) => {
      let rubroNombre, rubroCodigo, esElaborador;

      if (rubrosMap.size > 0) {
        // Con mapa de rubros (viene de Maxi): cruzar por código numérico
        const info = resolveRubroInfo(insumo);
        rubroNombre = info?.nombre || String(insumo.rubro || '') || 'Sin rubro';
        rubroCodigo = info?.codigo ?? String(insumo.rubro || '');
        esElaborador = info?.es_elaborador === true;
      } else {
        // Sin mapa (insumos manuales): usar el campo rubro como texto directo
        rubroNombre = String(insumo.rubro || '').trim() || 'Sin rubro';
        rubroCodigo = rubroNombre;
        esElaborador = false;
      }

      if (!map.has(rubroNombre)) {
        map.set(rubroNombre, { nombre: rubroNombre, codigo: rubroCodigo, es_elaborador: esElaborador, insumos: [] });
      }
      map.get(rubroNombre).insumos.push(insumo);
    });
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [rubrosTreeBase, rubrosMap, resolveRubroInfo]);

  const tableRows = useMemo(() => {
    const base = filteredBase || [];
    const codigoSel = rubroSeleccionado?.codigo;
    if (codigoSel == null) return base;
    return base.filter((i) => {
      if (rubrosMap.size > 0) {
        // Con mapa: cruzar por código numérico
        const info = resolveRubroInfo(i);
        const codigoReal = info?.codigo ?? String(i?.rubro || '');
        return String(codigoReal) === String(codigoSel);
      } else {
        // Sin mapa: comparar por texto directo del campo rubro
        return String(i?.rubro || '').trim() === String(codigoSel);
      }
    });
  }, [filteredBase, rubroSeleccionado, rubrosMap, resolveRubroInfo]);

  const tableRowsFiltrados = useMemo(() => {
    if (filtroTemp) return (baseAll || []).filter((i) => filtroTemp.ids.has(Number(i?.id)));
    if (!soloConCompras || esVistaAutoInsumos(selectedGroupId)) return tableRows;
    return tableRows.filter(pasaOjito);
  }, [tableRows, soloConCompras, pasaOjito, filtroTemp, baseAll, selectedGroupId]);

  const navRecetaInsumo = useMemo(() => {
    const idx = tableRowsFiltrados.findIndex((r) => Number(r.id) === Number(recetaInsumoModal?.id));
    return { prev: idx > 0, next: idx >= 0 && idx < tableRowsFiltrados.length - 1 };
  }, [tableRowsFiltrados, recetaInsumoModal?.id]);

  const navegarRecetaInsumo = useCallback((dir) => {
    const idx = tableRowsFiltrados.findIndex((r) => Number(r.id) === Number(recetaInsumoModal?.id));
    if (idx === -1) return;
    const next = tableRowsFiltrados[dir === 'prev' ? idx - 1 : idx + 1];
    // Preservar la pestaña forzada (ej. "uso") al navegar con las flechas del
    // modal — sin esto, pasar al siguiente insumo volvía a la cascada Receta/Compras.
    if (next) setRecetaInsumoModal({
      ...next,
      initialTab: recetaInsumoModal?.initialTab || null,
      saltarSelector: recetaInsumoModal?.saltarSelector || false,
    });
  }, [tableRowsFiltrados, recetaInsumoModal]);


  useEffect(() => {
    if (!rubroSeleccionado) return;
    if (!(rubrosTree || []).some((r) => String(r.codigo) === String(rubroSeleccionado.codigo))) setRubroSeleccionado(null);
  }, [rubrosTree, rubroSeleccionado]);

  const insumosGroupIndex = useMemo(() => {
    const byInsumoId = new Map();
    (groupsScoped || []).forEach((g) => {
      if (esTodoGroup(g) || esDiscontinuadosGroup(g) || esElaboradosGroup(g) || esTop20Group(g)) return;
      (g.items || g.insumos || []).forEach((item) => {
        const id = Number(item.insumo_id ?? item.id);
        if (!Number.isFinite(id)) return;
        if (!byInsumoId.has(id)) byInsumoId.set(id, new Set());
        byInsumoId.get(id).add(Number(g.id));
      });
    });
    return { byInsumoId };
  }, [groupsScoped]);

  /* ── Autoselección ── */
  const selectedGroupIdRef = useRef(selectedGroupId);
  useEffect(() => { selectedGroupIdRef.current = selectedGroupId; }, [selectedGroupId]);
  const selectedGroupRef = useRef(selectedGroup);
  useEffect(() => { selectedGroupRef.current = selectedGroup; }, [selectedGroup]);
  const groupsScopedRef = useRef(groupsScoped);
  useEffect(() => { groupsScopedRef.current = groupsScoped; }, [groupsScoped]);

  // Última agrupación elegida, por negocio (pedido de Diego, 02/11): al
  // volver, Insumos abre donde lo dejaste. Se restaura una vez, apenas están
  // las agrupaciones, y recién después se empieza a guardar.
  const ultimaAgrupKey = `lazarillo:ultimaAgrup:insumos:${businessId || 'default'}`;
  const ultimaRestauradaRef = useRef(false);
  useEffect(() => { ultimaRestauradaRef.current = false; }, [businessId]);
  useEffect(() => {
    if (!ultimaRestauradaRef.current) return;
    const id = Number(selectedGroupId);
    if (!Number.isFinite(id) || id <= 0) return;
    try { localStorage.setItem(ultimaAgrupKey, String(id)); } catch { /* sin storage */ }
  }, [selectedGroupId, ultimaAgrupKey]);

  useEffect(() => {
    // Staff queda fijo en "Elaborados" vía su propio efecto dedicado, más
    // abajo — este no debe pisarlo con la autoselección normal.
    if (isStaff) return;
    const todoId = todoGroupId;
    const todoEmpty = idsSinAgrupActivos.size === 0;

    const currentGroups = groupsScopedRef.current || [];
    if (!currentGroups.length) return;
    const currentSelId = selectedGroupIdRef.current;
    // «Nuevos» es una vista virtual (no está en groupsScoped): elegida, se respeta.
    if (esVistaAutoInsumos(currentSelId)) return;
    const currentSel = selectedGroupRef.current;

    // Primera vez que están las agrupaciones: abrir la última elegida.
    if (!ultimaRestauradaRef.current) {
      ultimaRestauradaRef.current = true;
      let ultimaId = null;
      try { ultimaId = Number(localStorage.getItem(ultimaAgrupKey)) || null; } catch { /* sin storage */ }
      if (ultimaId && (currentGroups.some((g) => Number(g?.id) === ultimaId) || Number(todoId) === ultimaId)) {
        if (Number(currentSelId) !== ultimaId) {
          markManualPick();
          setSelectedGroupId(ultimaId);
          setRubroSeleccionado(null);
        }
        return;
      }
    }
    // Si el usuario ELIGIÓ Discontinuados a mano (hace poco), no lo sacamos de ahí.
    // Pero si "cayó" en Discontinuados solo porque este efecto corrió ANTES de que
    // los datos reales (favorita, sin-agrupación) terminaran de cargar, no debe
    // quedar bloqueado ahí para siempre — por eso el guard usa la misma ventana de
    // "pick manual reciente" que ya usa el resto de este efecto, no un bloqueo total.
    if (currentSel && (esDiscontinuadosGroup(currentSel) || esTop20Group(currentSel)) && (Date.now() - lastManualPickRef.current < 5000)) return;

    // ── Sin Agrupación tiene insumos ──
    if (!todoEmpty && todoId) {
      // Guard: no interferir si el usuario eligió manualmente otro grupo
      if (Date.now() - lastManualPickRef.current < 5000) return;
      // No interferir si ya hay un grupo válido seleccionado que no es TODO
      if (currentSel && !esTodoGroup(currentSel)) return;
      if (!currentSelId || Number(currentSelId) !== Number(todoId)) {
        setSelectedGroupId(Number(todoId));
        setRubroSeleccionado(null);
      }
      return;
    }

    // ── Sin Agrupación vacío: ir a favorita o primera agrupación ──
    // Acá NO aplicamos el guard de tiempo — el vaciado es un evento concreto
    // y queremos navegar inmediatamente a la favorita
    if (currentSel && !esTodoGroup(currentSel)) return; // ya está en otra agrupación, no tocar

    if (favoriteGroupId) {
      const fav = currentGroups.find((g) => Number(g?.id) === Number(favoriteGroupId));
      if (fav) {
        if (!currentSelId || Number(currentSelId) !== Number(favoriteGroupId)) {
          setSelectedGroupId(fav.id);
          setRubroSeleccionado(null);
        }
      } else {
        setFavoriteGroupId(null);
      }
      return;
    }

    if (currentGroups.length > 0) {
      // Discontinuados/Elaborados/Top 20 nunca deben quedar como destino
      // automático — solo se llega ahí por elección explícita del usuario.
      const firstGroup = currentGroups.find((g) => !esDiscontinuadosGroup(g) && !esElaboradosGroup(g) && !esTop20Group(g)) || currentGroups[0];
      if (!currentSelId || Number(currentSelId) !== Number(firstGroup.id)) {
        setSelectedGroupId(firstGroup.id);
        setRubroSeleccionado(null);
      }
    }
  }, [businessId, todoGroupId, idsSinAgrupActivos.size, favoriteGroupId, isStaff, groupsScoped.length, ultimaAgrupKey]);

  // Staff (Vista Operación) siempre fijo en la agrupación fija "Elaborados",
  // sin pasar por el Select (que de todos modos no ve) ni por la
  // autoselección normal de arriba.
  useEffect(() => {
    if (!isStaff) return;
    if (!Number.isFinite(Number(elaboradosGroupId)) || Number(elaboradosGroupId) <= 0) return;
    if (Number(selectedGroupId) !== Number(elaboradosGroupId)) {
      setSelectedGroupId(Number(elaboradosGroupId));
      setRubroSeleccionado(null);
    }
  }, [isStaff, elaboradosGroupId, selectedGroupId]);

  useEffect(() => {
    if (!rubroSeleccionado) return;
    if (!(rubrosTree || []).some((r) => r.nombre === rubroSeleccionado.nombre)) setRubroSeleccionado(null);
  }, [rubrosTree, rubroSeleccionado]);

  /* ── Buscador ── */
  const insumosSearchOptions = useMemo(() => {
    if (!baseAll.length) return [];
    const options = baseAll.map((ins) => {
      const id = Number(ins.id);
      if (!Number.isFinite(id)) return null;
      const nombre = (ins.nombre || '').trim() || `INS-${id}`;
      // ✅ Incluir código Maxirest para búsqueda por código
      const codigoMaxi = ins.codigo_maxi || ins.codigo_mostrar || ins.codigo || '';
      return {
        id,
        nombre,
        codigo: String(codigoMaxi).trim(), // campo que Buscador.jsx indexa como _codigo
        _search: normalize(nombre),
        rubro_codigo: ins.rubro_codigo || ins.rubro || '',
      };
    }).filter(Boolean);
    const q = searchText || '';
    if (!q.trim()) return options.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
    return options.sort((a, b) => {
      const sa = scoreMatch(a.nombre, q); const sb = scoreMatch(b.nombre, q);
      if (sa.tier !== sb.tier) return sa.tier - sb.tier;
      if (sa.pos !== sb.pos) return sa.pos - sb.pos;
      if (sa.len !== sb.len) return sa.len - sb.len;
      return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
    });
  }, [baseAll, searchText]);

  const focusInsumo = useCallback((rawId, preferGroupId = null, opts = {}) => {
    const id = Number(rawId);
    if (!Number.isFinite(id) || id <= 0) return;
    const insumo = (baseAll || []).find((x) => Number(x?.id) === id) || null;
    const groupsSet = insumosGroupIndex.byInsumoId.get(id) || new Set();
    const allGroups = groupsScoped || [];
    let targetGroupId = null;
    // Un elaborado SIEMPRE salta a la agrupación fija "Elaborados", sin
    // importar a qué agrupación real esté asignado en backend — mismo
    // criterio canónico que decide su membresía en visibleIds.
    if (insumo && esInsumoElaborado(insumo, resolveRubroInfo) && Number.isFinite(Number(elaboradosGroupId)) && Number(elaboradosGroupId) > 0) {
      targetGroupId = Number(elaboradosGroupId);
    } else {
      if (preferGroupId != null) { const prefNum = Number(preferGroupId); if (Number.isFinite(prefNum) && allGroups.some((g) => Number(g.id) === prefNum)) targetGroupId = prefNum; }
      if (!targetGroupId && groupsSet.size > 0) { for (const gid of groupsSet) { const n = Number(gid); if (Number.isFinite(n) && n > 0) { targetGroupId = n; break; } } }
      if (!targetGroupId && Number.isFinite(Number(todoGroupId)) && Number(todoGroupId) > 0) targetGroupId = Number(todoGroupId);
    }
    const shouldChangeGroup = !opts.stay && targetGroupId && (!selectedGroupId || Number(selectedGroupId) !== Number(targetGroupId));
    if (shouldChangeGroup) { markManualPick(); setSelectedGroupId(targetGroupId); setRubroSeleccionado(null); } else { setRubroSeleccionado(null); }
    setVerAunqueSinCompras(id);
    setSelectedInsumoId(id); setJumpToInsumoId(id);
    setTimeout(() => setJumpToInsumoId(null), 1400);
  }, [baseAll, groupsScoped, insumosGroupIndex, todoGroupId, elaboradosGroupId, selectedGroupId, resolveRubroInfo]);

    useEffect(() => {
    if (!businessId) return;
    if (!baseAll?.length) return;
    try {
      const pendiente = sessionStorage.getItem('pendingFocusInsumo');
      if (!pendiente) return;
      const id = Number(pendiente);
      if (!Number.isFinite(id)) { sessionStorage.removeItem('pendingFocusInsumo'); return; }
      // Solo consumir el pendiente cuando el insumo YA existe en la lista Y los índices
      // están listos; si no, dejar el flag para el próximo ciclo (evita el focus a medias
      // que dejaba el insumo sin marcar y obligaba a repetir desde la hoja de insumos).
      const existe = (baseAll || []).some(x => Number(x?.id) === id);
      const indicesListos = !!insumosGroupIndex?.byInsumoId && (rubrosMap?.size ?? 0) > 0;
      if (!existe || !indicesListos) return;
      focusInsumo(id);
      sessionStorage.removeItem('pendingFocusInsumo');
    } catch { }
  }, [businessId, baseAll, focusInsumo, insumosGroupIndex, rubrosMap]);

  // Igual que el pickup de sessionStorage de arriba, pero para cuando YA estás en esta
  // página — ahí navigate('/insumos') no remonta nada, así que ese efecto nunca corre.
  // Usado por el botón "Ir al insumo" de las notificaciones (NotificationsPanel.jsx).
  useEffect(() => {
    const handler = (e) => {
      const id = Number(e?.detail?.id);
      if (Number.isFinite(id)) {
        try { sessionStorage.removeItem('pendingFocusInsumo'); } catch { }
        focusInsumo(id);
      }
    };
    window.addEventListener('focus:pendingInsumo', handler);
    return () => window.removeEventListener('focus:pendingInsumo', handler);
  }, [focusInsumo]);

  const handleSelectGroupId = useCallback((rawId) => {
    const n = Number(rawId);
    markManualPick();
    setSelectedGroupId(Number.isFinite(n) && (n > 0 || n === NUEVOS_INS_ID || n === A_REVISAR_INS_ID) ? n : null);
    setRubroSeleccionado(null);
  }, []);

  /* ── Favorita ── */
  const handleToggleFavorite = useCallback(async (groupId) => {
    try {
      const newFav = favoriteGroupId === groupId ? null : groupId;
      const group = (groupsScoped || []).find((g) => Number(g.id) === Number(groupId));
      await BusinessesAPI.saveFavoriteGroup(resolvedBizId, newFav, { scope: 'insumo', divisionId: activeDivisionId });
      setFavoriteGroupId(newFav);
      notifyGroupFavoriteChanged({ businessId: resolvedBizId, groupId: Number(groupId), groupName: group?.nombre || '', isFavorite: !!newFav, divisionId: activeDivisionId, scope: 'insumo' });
      notify(newFav ? 'Agrupación marcada como favorita' : 'Favorita removida', 'success');
    } catch { notify('Error al guardar favorita', 'error'); }
  }, [resolvedBizId, favoriteGroupId, groupsScoped, activeDivisionId, notify]);

  /* ── CRUD grupos ── */
  const handleEditGroup = useCallback(async (group) => {
    const actual = String(group?.nombre || '');
    const nuevo = await showPrompt('Nuevo nombre de la agrupación:', actual);
    if (nuevo == null) return;
    const trimmed = nuevo.trim();
    if (!trimmed || trimmed === actual) return;
    try {
      await insumoGroupUpdate(resolvedBizId, group.id, { nombre: trimmed });
      notifyGroupRenamed({ businessId: resolvedBizId, groupId: Number(group.id), oldName: actual, newName: trimmed, scope: 'insumo' });
      const res = await insumoGroupsList(resolvedBizId);
      setGroups(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
      notify('Agrupación renombrada', 'success');
    } catch (e) { notify(e.message || 'Error al renombrar agrupación', 'error'); }
  }, [resolvedBizId, notify]);

  const handleDeleteGroup = useCallback(async (group) => {
    if (!await showConfirm(`¿Eliminar la agrupación "${group.nombre}"?`, { danger: true })) return;
    try {
      // Capturar IDs antes de borrar para que el undo pueda restaurar la composición
      const items = group.items || group.insumos || [];
      const itemIds = items.map((it) => Number(it.insumo_id ?? it.id)).filter((n) => Number.isFinite(n) && n > 0);
      await insumoGroupDelete(resolvedBizId, group.id);
      notifyGroupDeleted({ businessId: resolvedBizId, groupId: Number(group.id), groupName: group.nombre, itemCount: items.length, itemIds, scope: 'insumo' });
      if (selectedGroupId && Number(selectedGroupId) === Number(group.id)) setSelectedGroupId(null);
      if (favoriteGroupId && Number(favoriteGroupId) === Number(group.id)) setFavoriteGroupId(null);
      const res = await insumoGroupsList(resolvedBizId);
      setGroups(Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);
      notify('Agrupación eliminada', 'success');
    } catch (e) { notify(e.message || 'Error al eliminar agrupación', 'error'); }
  }, [resolvedBizId, favoriteGroupId, notify, selectedGroupId]);

  const handleRenameGroup = useCallback(async (group) => {
    if (!group || esDiscontinuadosGroup(group) || esTop20Group(group)) return null;
    const currentName = String(group.nombre || '');
    const isTodo = esTodoGroup(group);
    const nuevo = await showPrompt(
      isTodo ? 'Nombre para la nueva agrupación (los insumos sin agrupación se moverán aquí):' : 'Nuevo nombre para la agrupación:',
      isTodo ? '' : currentName
    );
    if (nuevo == null) return null;
    const nombre = nuevo.trim();
    if (!nombre || (!isTodo && nombre === currentName)) return null;

    try {
      if (isTodo) {
        // ── Calcular IDs frescos desde el estado actual, no del closure ──
        const idsActivos = Array.from(activeIdSet).filter((id) => !excludedIds.has(id) && !idsEnOtras.has(id));
        const ids = idsActivos.map(Number).filter((n) => Number.isFinite(n) && n > 0);

        if (!ids.length) { showAlert('No hay insumos en "Sin agrupación" para capturar.', 'warning'); return null; }

        const res = await insumoGroupCreateOrMove(nombre, ids, resolvedBizId);
        const createdId = Number(res?.id || res?.groupId || res?.insumoGroupId || res?.insumo_group?.id);

        // Refetch y esperar lista actualizada
        const resGroups = await insumoGroupsList(resolvedBizId);
        const list = Array.isArray(resGroups?.data) ? resGroups.data : Array.isArray(resGroups) ? resGroups : [];
        setGroups(list);

        // Encontrar el grupo recién creado
        const nuevoGroup =
          (Number.isFinite(createdId) && createdId > 0 ? list.find((g) => Number(g.id) === createdId) : null) ||
          list.find((g) => String(g.nombre || '').toLowerCase() === nombre.toLowerCase()) ||
          null;

        if (nuevoGroup) {
          markManualPick();
          setSelectedGroupId(Number(nuevoGroup.id));
          setRubroSeleccionado(null);
        }

        notify(`Agrupación "${nombre}" creada a partir de "Sin agrupación".`, 'success');
        return null;

      } else {
        await insumoGroupUpdate(resolvedBizId, group.id, { nombre });
        const resGroups = await insumoGroupsList(resolvedBizId);
        setGroups(Array.isArray(resGroups?.data) ? resGroups.data : Array.isArray(resGroups) ? resGroups : []);
        notify('Nombre de agrupación actualizado.', 'success');
        return { newName: nombre };
      }
    } catch (e) { notify(e.message || 'Error al renombrar agrupación', 'error'); return null; }
  }, [notify, activeIdSet, excludedIds, idsEnOtras, resolvedBizId]);

  const handleOpenGroupModalForInsumo = useCallback((insumo) => {
    setGroupModalInsumo(insumo || null); setGroupModalRubroLabel(null); setGroupModalInitialGroupId(null); setGroupModalOpen(true);
  }, []);

  const handleOpenGroupModalForRubro = useCallback((rubroLabel) => {
    setGroupModalInsumo(null); setGroupModalRubroLabel(rubroLabel || null); setGroupModalInitialGroupId(null); setGroupModalOpen(true);
  }, []);

  const loadGroups = useCallback(async () => {
    if (!resolvedBizId) return;
    setGroupsLoading(true);
    try {
      const isSubneg = businessId && String(businessId) !== String(resolvedBizId);
      const [res, resActiveBiz] = await Promise.all([
        insumoGroupsList(resolvedBizId),
        isSubneg ? insumoGroupsList(businessId) : Promise.resolve(null),
      ]);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setGroups(list);
      const listActiveBiz = resActiveBiz ? (Array.isArray(resActiveBiz?.data) ? resActiveBiz.data : Array.isArray(resActiveBiz) ? resActiveBiz : []) : list;
      setGroupsActiveBiz(listActiveBiz);
    } catch { setGroups([]); setGroupsActiveBiz([]); } finally { setGroupsLoading(false); }
  }, [resolvedBizId, businessId]);

  const handleCloseGroupModal = useCallback(async (didSave = false) => {
    setGroupModalOpen(false); setGroupModalInsumo(null); setGroupModalRubroLabel(null); setGroupModalInitialGroupId(null);
    if (didSave) { await loadGroups(); forceRefresh(); }
  }, [loadGroups, forceRefresh]);

  /* ── Undo ── */
  useEffect(() => {
    const onUndo = async (e) => {
      const ui = e?.detail;
      if (!ui || ui.scope !== 'insumo') return;
      if (businessId && ui.businessId && Number(ui.businessId) !== Number(businessId)) return;
      const kind = ui.kind;
      const payload = ui.payload || {};
      const ids = (payload?.ids || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      // ── Undo RENAME: restaurar el nombre anterior ─────────────────────────
      if (kind === 'group_rename') {
        const groupId = Number(payload.groupId);
        const oldName = payload.oldName;
        if (!Number.isFinite(groupId) || !oldName) return;
        try {
          await insumoGroupUpdate(resolvedBizId, groupId, { nombre: oldName });
          await loadGroups();
          notify(`✅ Nombre restaurado: "${oldName}"`, 'info');
        } catch {
          notify('❌ No se pudo deshacer el renombrado', 'error');
        }
        return;
      }

      // ── Undo DELETE: recrear el grupo y reagregar items ───────────────────
      if (kind === 'group_delete') {
        const groupName = payload.groupName;
        const itemIds = (payload.itemIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
        if (!groupName) return;
        try {
          const res = await insumoGroupCreate(resolvedBizId, { nombre: groupName });
          const newId = Number(res?.data?.id ?? res?.id);
          if (Number.isFinite(newId) && itemIds.length) {
            await insumoGroupAddMultipleItems(newId, itemIds, resolvedBizId);
          }
          await loadGroups();
          forceRefresh();
          notify(`✅ Agrupación "${groupName}" restaurada con ${itemIds.length} insumo${itemIds.length !== 1 ? 's' : ''}`, 'info');
        } catch {
          notify('❌ No se pudo deshacer la eliminación', 'error');
        }
        return;
      }

      // ── Undo FAVORITE: invertir el estado ────────────────────────────────
      if (kind === 'group_favorite_set' || kind === 'group_favorite_unset') {
        const groupId = Number(payload.groupId);
        const wasMarked = payload.isFavorite === true; // true si se marcó, false si se desmarcó
        if (!Number.isFinite(groupId)) return;
        try {
          const newFav = wasMarked ? null : groupId;
          await BusinessesAPI.saveFavoriteGroup(resolvedBizId, newFav, {
            scope: 'insumo',
            divisionId: payload.divisionId ?? activeDivisionId,
          });
          setFavoriteGroupId(newFav);
          notify(newFav ? '✅ Favorita restaurada' : '✅ Favorita removida', 'info');
        } catch {
          notify('❌ No se pudo deshacer', 'error');
        }
        return;
      }
      if (kind === 'discontinue') {
        const prev = payload?.undo?.payload?.prev || payload?.prev || {};
        const discId = Number(prev.discontinuadosGroupId ?? discontinuadosGroupId);
        if (!ids.length || !Number.isFinite(discId) || discId <= 0) return;
        try {
          if (prev.wasInDiscontinuados) await insumoGroupAddMultipleItems(discId, ids, businessId);
          else await Promise.allSettled(ids.map((id) => insumoGroupRemoveItem(discId, id, businessId)));
          await loadGroups(); forceRefresh(); notify('✅ Deshacer aplicado', 'info');
        } catch { notify('❌ No se pudo deshacer', 'error'); }
        return;
      }
      if (kind === 'move') {
        const prev = payload?.undo?.payload?.prev || payload?.prev || {};
        const fromGroupId = Number(prev.fromGroupId); const toGroupId = Number(prev.toGroupId);
        if (!ids.length || !Number.isFinite(fromGroupId) || !Number.isFinite(toGroupId)) return;
        try {
          for (const id of ids) {
            await insumoGroupRemoveItem(toGroupId, id, resolvedBizId);
            await insumoGroupAddMultipleItems(fromGroupId, [id], resolvedBizId);
          }
          await loadGroups(); forceRefresh(); notify('✅ Insumo(s) movido(s) de vuelta', 'info');
        } catch { notify('❌ Error al deshacer movimiento', 'error'); }
      }
    };
    window.addEventListener('ui:undo', onUndo);
    return () => window.removeEventListener('ui:undo', onUndo);
  }, [businessId, discontinuadosGroupId, loadGroups, forceRefresh, notify, resolvedBizId, forceRefresh]);

  /* ── Refrescar cuando se actualiza un insumo desde otro lado (ej. rename en RecetaModal) ── */
  useEffect(() => {
    const handler = () => forceRefresh();
    window.addEventListener('insumos:updated', handler);
    return () => window.removeEventListener('insumos:updated', handler);
  }, [forceRefresh]);

  const titulo = useMemo(() => {
    // Los insumos son globales: ni el negocio (ya está en el header) ni la
    // sucursal van en el título.
    const base = 'Insumos';
    if (!isMainDivision && activeDivisionName) return `${base} › ${activeDivisionName}`;
    return base;
  }, [businessName, isMainDivision, activeDivisionName]);

  // Alto real de la barra superior — medido, no asumido (mismo criterio que
  // ArticulosMain.jsx: calc(100vh - Npx) no siempre coincide con la pantalla
  // real, sobre todo con el zoom global de la app).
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

  // ── Barra única (BarraGestion): buscador y acciones de esta página ──
  const celular = useCelular();

  useRegistrarBarra('insumos', {
    placeholder: 'Buscar insumos, artículos…',
    opciones: opcionesGlobales,
    value: searchText,
  }, {
    onBuscar: (v) => setSearchText(v || ''),
    onPick: (opt) => {
      const id = Number(opt?.id);
      if (!Number.isFinite(id)) return;
      setSearchText('');
      if (opt?.tipo === 'articulo') {
        try { sessionStorage.setItem('pendingFocusArticulo', String(id)); } catch { }
        navigate('/menu');
        // Si Artículos ya está montado (queda vivo), no remonta: avisarle.
        setTimeout(() => window.dispatchEvent(new CustomEvent('focus:pendingArticulo', { detail: { id } })), 60);
      } else {
        focusInsumo(id);
      }
    },
    agregar: (tipo) => {
      if (tipo === 'insumo') setNuevoInsumoOpen(true);
      else if (tipo === 'loteInsumos') setUploadInsumosOpen(true);
      else if (tipo === 'articulo') setAgregarArticuloOpen(true);
      else if (tipo === 'loteArticulos') setUploadArticulosOpen(true);
    },
    importar: () => setUploadComprasOpen(true),
  });

  // "Importar compras" elegido desde Menú: la barra navega hasta acá y deja
  // la acción pendiente.
  useEffect(() => {
    if (barraGestion.accionPendiente !== 'importarCompras') return;
    barraGestion.setAccionPendiente(null);
    setUploadComprasOpen(true);
  }, [barraGestion.accionPendiente]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Recorrido de Anthony la primera vez en la tabla de insumos (10/11) ── */
  const tourSidebarRef = useRef(null);
  const tourTablaRef = useRef(null);
  // "+ Agregar" vive en la barra de GestionLayout: se lo busca en el DOM.
  const tourAgregarRef = useMemo(() => ({ get current() { return document.querySelector('[data-tour="barra-agregar"]'); } }), []);
  // Marcar, Listas y Pendientes (Diego 14/11/2026: faltaban en la guía).
  const tourMarcarRef = useMemo(() => ({ get current() { return document.querySelector('[data-tour="insumos-marcar"]'); } }), []);
  const tourListasRef = useMemo(() => ({ get current() { return document.querySelector('[data-tour="insumos-tab-listas"]'); } }), []);
  const tourPendientesRef = useMemo(() => ({ get current() { return document.querySelector('[data-tour="insumos-tab-pendientes"]'); } }), []);
  // Botones del header y de la barra (Diego 14/11/2026), antes del último paso («+ Agregar»).
  const pasosHeaderIns = usePasosHeader({ conBarra: true });
  const sectorIns = useSectorGuia('tabla_insumos');
  const pasosIns = pasosDelSector([
    { k: 'tabla', s: 'tabla', ref: tourTablaRef, t: <>Estos son tus <b>insumos</b>: lo que comprás para cocinar. De cada uno ves la unidad, el <b>precio</b> (se actualiza solo con tus compras), en cuántas recetas se usa y cuánto compraste en el período.</> },
    { k: 'sidebar', s: 'lateral', ref: tourSidebarRef, t: <>Acá los ves por grupo: <b>Elaborados</b> son los que preparás vos con su propia receta (una salsa, una masa), <b>Top 20</b> los que más comprás, <b>Nuevos</b> los últimos 10 dados de alta, <b>A revisar</b> los que se compran de más o de menos contra lo que piden las recetas (cada uno en su ciclo de compra), y también las agrupaciones que armes. Para que uno sea elaborado, simplemente <b>cargale su receta</b>.</> },
    { k: 'marcar', s: 'tabla', ref: tourMarcarRef, t: <>Con esta casilla <b>marcás</b> insumos para trabajarlos juntos: guardarlos en una <b>lista</b> o mandarlos <b>a revisión</b>. Tildándola acá arriba marcás todos los que ves.</> },
    { k: 'listas', s: 'lateral', ref: tourListasRef, t: <>En <b>Listas</b> quedan los grupos de insumos que guardaste (por ejemplo, lo que le pedís a un proveedor), para volver a encontrarlos con un clic.</> },
    { k: 'pendientes', s: 'lateral', ref: tourPendientesRef, t: <>En <b>Pendientes</b> ves los cambios que propone tu equipo y esperan tu OK, y lo que se mandó a revisión.</> },
    ...pasosHeaderIns,
    { k: 'agregar', s: 'barra', ref: tourAgregarRef, t: <>Con <b>+ Agregar</b> sumás un insumo nuevo, o muchos juntos desde un archivo. ¿Cargamos el primero ahora? <b>Te acompaño paso a paso.</b></> },
  ], sectorIns);
  const recInsumos = useRecorrido(
    'tabla_insumos', pasosIns.length,
    // Espera a que lleguen los insumos: si no, la guía arrancaba sobre la tabla vacía (Diego 14/11/2026).
    !isStaff && !!businessId && barraGestion.paginaActiva === 'insumos' && insumosListData !== undefined
      && !nuevoInsumoOpen && !insumoEditando && !recetaInsumoModal && !consumoRecetasModal && !groupModalOpen
      && !uploadInsumosOpen && !uploadComprasOpen && !uploadRubrosOpen,
    // «Hacerlo ahora» solo si el último paso es «+ Agregar» (por sector puede terminar en otro).
    { siguiente: pasosIns[pasosIns.length - 1]?.k === 'agregar' ? { id: 'crear_insumo', label: 'Cargar un insumo ahora' } : undefined },
  );
  const pasoIns = pasosIns[recInsumos.paso - 1];

  /* ── Render ── */
  // La misma barra de agrupaciones/rubros: al costado en la compu, compacta arriba de la lista en el celular.
  const renderSidebar = (compacto) => (
          <InsumosSidebar
            compacto={compacto}
            staff={!!isStaff}
            rubros={rubrosTree}
            rubroSeleccionado={rubroSeleccionado}
            setRubroSeleccionado={setRubroSeleccionado}
            businessId={resolvedBizId}
            originalBusinessId={businessId}
            groups={groupsScoped}
            groupsLoading={groupsLoading}
            selectedGroupId={selectedGroupId}
            onSelectGroupId={handleSelectGroupId}
            favoriteGroupId={favoriteGroupId}
            onSetFavorite={isStaff ? undefined : handleToggleFavorite}
            onEditGroup={isStaff ? undefined : handleEditGroup}
            onDeleteGroup={isStaff ? undefined : handleDeleteGroup}
            onRenameGroup={isStaff ? undefined : handleRenameGroup}
            todoGroupId={todoGroupId}
            elaboradosGroupId={elaboradosGroupId}
            top20GroupId={top20GroupId}
            nuevosResumen={nuevosInsResumen}
            revisarResumen={revisarResumen}
            idsSinAgrupCount={idsSinAgrupActivos.size}
            onMutateGroups={onMutateGroups}
            onRefetch={loadGroups}
            notify={notify}
            visibleIds={visibleIds}
            rubrosMap={rubrosMap}
            onReloadCatalogo={forceRefresh}
            forceRefresh={forceRefresh}
            onCreateGroupFromRubro={isStaff ? undefined : handleOpenGroupModalForRubro}
            discontinuadosGroupId={discontinuadosGroupId}
            onManualPick={markManualPick}
            activeDivisionId={activeDivisionId}
            activeDivisionGroupIds={activeDivisionInsumoGroupIds}
            assignedGroupIds={assignedInsumoGroupIds}
            refetchAssignedGroups={refetchAssignedInsumoGroups}
            onDownloadList={handleDownloadList}
            onDeleteList={deleteInsumoList}
            insumoLists={insumoLists}
            activeInsumoListId={activeInsumoListId}
            onSelectInsumoList={selectInsumoList}
            onClearInsumoList={clearInsumoList}
            idsSinAgrupCount={idsSinAgrupActivos.size}
            idsSinAgrupSet={idsSinAgrupActivos}
            idsElaboradosSet={idsElaboradosActivos}
            idsTop20Set={idsTop20Insumos}
            comprasMap={comprasMap}
          />
  );

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 16,
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
      overflow: 'hidden',
    }}>
      {/* La barra (período, sucursal, buscador, food cost, Ventas/Compras,
          + Agregar) vive en GestionLayout y no se desmonta al cambiar de
          página; acá solo van los botones propios de Insumos. */}
      {barraGestion.slotEl && barraGestion.paginaActiva === 'insumos' && ReactDOM.createPortal(
        <>
          {!isStaff && insumoSelectionMode && (
            <Button size="small" variant="outlined" color="warning" onClick={() => setRevisionMasivaOpen(true)} sx={{ ml: 1 }}>
              Marcar a revisión
            </Button>
          )}
          {!isStaff && (
            <InsumoListToolbar
              selectionMode={insumoSelectionMode}
              selectedIds={selectedInsumoIds}
              onToggleMode={toggleInsumoMode}
              onClearSelection={clearInsumoSelection}
              saving={insumoListSaving}
              existingLists={insumoLists}
              onCreateList={handleCreateInsumoList}
              onAddToList={handleAddToInsumoList}
              onDeleteList={deleteInsumoList}
              onDownloadList={handleDownloadList}
              insumoLists={insumoLists}
              activeInsumoListId={activeInsumoListId}
              onSelectInsumoList={selectInsumoList}
            />
          )}
        </>,
        barraGestion.slotEl,
      )}

      {/* "Insumos" ya está marcado en el menú de arriba: el título solo
          aparece si hay una división activa (para saber en cuál estás). */}
      {!isMainDivision && activeDivisionName && (
        <h2 style={{ margin: 0, padding: '0 8px', flexShrink: 0 }}>
          {titulo}
        </h2>
      )}

      {filtroTemp && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: celular ? '0 12px 8px' : '0 0 8px', padding: '8px 12px',
          borderRadius: 10, background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: 13.5, flexShrink: 0 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{filtroTemp.titulo}</b>{` · ${tableRowsFiltrados.length} insumo${tableRowsFiltrados.length === 1 ? '' : 's'}. Tocá cada uno y cargale el precio.`}
          </span>
          <button type="button" onClick={quitarFiltroTemp}
            style={{ height: celular ? 44 : 32, padding: '0 14px', borderRadius: 8, border: '1px solid #f59e0b', background: '#fff',
              color: '#92400e', fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            Ver todos ✕
          </button>
        </div>
      )}
      <div className="lz-sectores" style={{ display: 'grid', gridTemplateColumns: celular ? '1fr' : '280px 1fr', gap: 0, alignItems: 'start', borderRadius: 12, overflow: 'hidden', flex: 1, minHeight: 0, boxShadow: '0 1px 4px rgba(0,0,0,.08)' }}>
        {!celular && (
        <div ref={tourSidebarRef} className="hide-scrollbar" style={{ borderRight: '1px solid #eee', background: '#fafafa', height: '100%', overflowY: 'auto', overflowX: 'hidden' }}>
          {renderSidebar(false)}
        </div>
        )}

        <div id="insumos-scroll" ref={tourTablaRef} style={{ background: '#fff', height: '100%', overflow: 'hidden' }}>
          <InsumosTable
            celular={celular}
            arribaCelular={celular ? renderSidebar(true) : null}
            puestosTop20={puestosTop20Insumos}
            altasNuevos={altasNuevosIns}
            consumoRevisar={consumoRevisar}
            sinPrecioRevisar={consumoData?.sinPrecio || null}
            onOpenConsumoRecetas={(insumo, consumo) => setConsumoRecetasModal({ insumo, consumo })}
            branches={veMontos && activeBranchFilter?.mode === 'all' ? (rawBranches || []) : []}
            comprasMapByBranch={comprasMapByBranch}
            rows={tableRowsFiltrados}
            loading={false}
            onEdit={() => { }}
            // El código abre el modal completo del insumo en su pestaña FICHA (Diego 11/11/2026);
            // antes abría "Editar insumo" (EditarItemModal) solo con los datos.
            onOpenEditModal={(ins) => handleOpenRecetaElaborado(ins, { initialTab: 'ficha', saltarSelector: true })}
            onItemsOrdenados={setInsumosOrdenados}
            onDelete={() => { }}
            noBusiness={!businessId}
            isStaff={isStaff}
            businessId={resolvedBizId}
            originalBusinessId={businessId}
            groups={groupsScoped}
            repartoPorRubro={repartoPorRubro}
            catalogoRecargando={catalogoRecargando}
            selectedGroupId={selectedGroupId}
            discontinuadosGroupId={discontinuadosGroupId}
            elaboradosGroupId={elaboradosGroupId}
            top20GroupId={top20GroupId}
            onOpenGroupModalForInsumo={isStaff ? undefined : handleOpenGroupModalForInsumo}
            onCreateGroupFromRubro={isStaff ? undefined : handleOpenGroupModalForRubro}
            rubrosMap={rubrosMap}
            onRefetch={loadGroups}
            onMutateGroups={onMutateGroups}
            notify={notify}
            todoGroupId={todoGroupId}
            idsSinAgrup={Array.from(idsSinAgrupActivos)}
            onReloadCatalogo={forceRefresh}
            forceRefresh={forceRefresh}
            jumpToInsumoId={jumpToInsumoId}
            selectedInsumoId={selectedInsumoId}
            visibleIds={visibleIds}
            rubroSeleccionado={rubroSeleccionado}
            comprasMap={comprasMap}
            comprasLoading={comprasLoading}
            rangoCompras={rangoCompras}
            businesses={organization?.businesses || []}
            onAfterToggleElaborado={isStaff ? undefined : handleAfterToggleElaborado}
            onAfterToggleElaboradoBulk={isStaff ? undefined : handleAfterToggleElaboradoBulk}
            onOpenRecetaElaborado={handleOpenRecetaElaborado}
            recetasElaborados={recetasElaborados}
            soloConCompras={soloConCompras}
            onToggleSoloConCompras={toggleSoloConCompras}
            selectionMode={isStaff ? null : insumoSelectionMode}
            selectedInsumoIds={selectedInsumoIds}
            onToggleInsumo={isStaff ? undefined : toggleInsumoSelected}
            allowSelect={!isStaff}
            onToggleMode={isStaff ? undefined : toggleInsumoMode}
          />
        </div>
      </div>

      <InsumoGroupModal
        open={groupModalOpen}
        originRubroLabel={groupModalRubroLabel}
        onClose={handleCloseGroupModal}
        insumo={groupModalInsumo}
        businessId={resolvedBizId}
        groups={groupsScoped}
        initialGroupId={groupModalInitialGroupId}
        onGroupsReload={loadGroups}
        rubrosMap={rubrosMap}
        allInsumos={allInsumos}
      />
      <UploadInsumosModal
        open={uploadInsumosOpen}
        onClose={() => setUploadInsumosOpen(false)}
        businessId={resolvedBizId}
        onSuccess={() => {
          setUploadInsumosOpen(false);
          forceRefresh();
          // insumos:recargar no tiene NINGÚN listener en toda la app (evento
          // muerto) — ni esta misma tabla ni el buscador global se enteraban
          // de una carga masiva. insumos:updated sí lo escuchan ambos.
          window.dispatchEvent(new CustomEvent('insumos:updated'));
        }}
      />

      <UploadInsumosRubrosModal
        open={uploadRubrosOpen}
        onClose={() => setUploadRubrosOpen(false)}
        businessId={resolvedBizId}
        onSuccess={() => { forceRefresh(); window.dispatchEvent(new CustomEvent('insumos:updated')); }}
      />

      <UploadComprasModal
        open={uploadComprasOpen}
        onClose={() => setUploadComprasOpen(false)}
        businessId={businessId}
        onSuccess={() => {
          setUploadComprasOpen(false);
          setFirstDateKey(k => k + 1); // ← fuerza refetch de firstDate
          if (!businessId || !rangoCompras?.from || !rangoCompras?.to) return;
          setComprasLoading(true);
          purchasesList(businessId, {
            from: rangoCompras.from,
            to: rangoCompras.to,
            limit: 10000,
            branch_id: activeBranchId ?? null,
          })
            .then((res) => setComprasMap(buildComprasMap(res?.data ?? [])))
            .catch(() => setComprasMap(new Map()))
            .finally(() => setComprasLoading(false));
        }}
      />

      <MarcarRevisionDialog
        open={revisionMasivaOpen}
        onClose={() => setRevisionMasivaOpen(false)}
        businessId={resolvedBizId}
        titulo={selectedInsumoIds.size ? `Marcar ${selectedInsumoIds.size} insumo(s) a revisión` : 'Marcar todos los insumos visibles a revisión'}
        items={(selectedInsumoIds.size ? [...selectedInsumoIds] : tableRowsFiltrados.map((r) => r.id)).map((id) => ({ tipo: 'insumo', id: Number(id) }))}
        onDone={() => { setSelectedInsumoIds(new Set()); }}
      />

      <InsumoNuevoModal
        open={nuevoInsumoOpen}
        onClose={() => setNuevoInsumoOpen(false)}
        businessId={resolvedBizId}
        onCreated={() => {
          forceRefresh();
          // forceRefresh solo invalida la caché de ESTA tabla — sin el evento
          // global, el buscador (useGlobalSearchOptions) no se enteraba de que
          // hay un insumo nuevo hasta recargar la página.
          window.dispatchEvent(new CustomEvent('insumos:updated'));
        }}
      />

      {!!insumoEditando && (
        <EditarItemModal
          open
          tipo="insumo"
          items={insumosOrdenados}
          todos={todosInsumosParaEditModal}
          itemId={insumoEditando?.id}
          agrupaciones={agrupacionesParaEditModalInsumo}
          rubros={rubrosParaEditModalInsumo}
          onClose={() => setInsumoEditando(null)}
          onNavegar={(id) => setInsumoEditando((prev) => ({ ...(prev || {}), id }))}
          onGuardar={async (datos) => {
            await guardarEdicionInsumo(datos);
            forceRefresh();
          }}
          // Igual que InsumoAccionesMenu: solo se puede borrar un insumo
          // manual (no sincronizado con Maxi) — si no es manual, onBorrar
          // queda undefined y el botón directamente no aparece.
          onBorrar={
            String(insumosOrdenados.find((x) => String(x.id) === String(insumoEditando?.id))?.origen || '').toLowerCase() === 'manual'
              ? async (id) => {
                  const ok = await showConfirm(`¿Seguro que querés eliminar este insumo? Esta acción no se puede deshacer.`, { danger: true });
                  if (!ok) return;
                  await insumoDeleteManual(Number(id), resolvedBizId);
                  setInsumoEditando(null);
                  forceRefresh();
                  window.dispatchEvent(new CustomEvent('insumos:updated'));
                }
              : undefined
          }
        />
      )}

      {/* ── Botón "+ Agregar" unificado: crear/cargar artículos sin salir de Insumos ── */}
      <ArticuloNuevoModal
        open={agregarArticuloOpen}
        onClose={() => setAgregarArticuloOpen(false)}
        businessId={businessId}
        onCreated={() => {
          window.dispatchEvent(new CustomEvent('articulos:updated'));
          window.dispatchEvent(new Event('business:synced'));
        }}
      />
      <UploadArticulosModal
        open={uploadArticulosOpen}
        onClose={() => setUploadArticulosOpen(false)}
        businessId={businessId}
      />

      {consumoRecetasModal && (
        <ConsumoPorRecetaModal
          open={!!consumoRecetasModal}
          onClose={() => setConsumoRecetasModal(null)}
          businessId={resolvedBizId}
          insumo={consumoRecetasModal.insumo}
          consumo={consumoRecetasModal.consumo}
          hasta={consumoData?.hasta || null}
          onAbrirReceta={(r) => setRecetaConsumo({ id: r.article_id, nombre: r.nombre })}
        />
      )}

      {recetaConsumo && (
        <RecetaModal
          open
          onClose={() => setRecetaConsumo(null)}
          articulo={recetaConsumo}
          // Igual que en Artículos: la receta es del local activo y los insumos, del negocio raíz.
          businessId={businessId}
          activeBizId={businessId}
          insumosBizId={resolvedBizId}
          recetasElaborados={recetasElaborados}
          onSaved={() => {}}
        />
      )}

      {recetaInsumoModal && (
        <RecetaModal
          open={!!recetaInsumoModal}
          onClose={() => setRecetaInsumoModal(null)}
          modoInsumo={true}
          saltarSelector={!!isStaff || !!recetaInsumoModal.saltarSelector}
          initialTab={recetaInsumoModal.initialTab || null}
          onNavigate={navegarRecetaInsumo}
          canNavigate={navRecetaInsumo}
          onSaltarAInsumo={saltarAInsumo}
          articulo={{
            id: recetaInsumoModal.id,
            nombre: recetaInsumoModal.nombre,
            precio: recetaInsumoModal.precio_ref || recetaInsumoModal.precio || 0,
          }}
          businessId={resolvedBizId}
          activeBizId={businessId}
          getRecetaUrl={`${BASE}/businesses/${resolvedBizId}/insumos/${recetaInsumoModal.id}/receta`}
          saveRecetaUrl={`${BASE}/businesses/${resolvedBizId}/insumos/${recetaInsumoModal.id}/receta`}
          // ✅ Reemplazar el onSaved del RecetaModal en InsumosMain:
          onSaved={(saved) => {
            if (!saved.deleted) {
              // Actualizar el insumo en la lista local
              setAllInsumos(prev => prev.map(ins =>
                Number(ins.id) === Number(recetaInsumoModal.id)
                  ? {
                    ...ins,
                    es_elaborado: true,
                    tiene_receta: true,
                    costo_receta: saved.costo_por_porcion,
                    precio_ref: saved.costo_por_porcion,
                  }
                  : ins
              ));
              // Actualizar el mapa de recetas elaborados inmediatamente
              setRecetasElaborados(prev => ({
                ...prev,
                [String(recetaInsumoModal.id)]: {
                  costoTotal: saved.costo_total ?? (saved.costo_por_porcion * (saved.porciones || 1)),
                  porciones: saved.porciones || 1,
                  precioSugerido: saved.precio_sugerido ?? 0,
                },
              }));
            }
            if (saved.deleted) {
              setAllInsumos(prev => prev.map(ins =>
                Number(ins.id) === Number(recetaInsumoModal.id)
                  ? { ...ins, tiene_receta: false, costo_receta: 0 }
                  : ins
              ));
              // Sacar del mapa
              setRecetasElaborados(prev => {
                const next = { ...prev };
                delete next[String(recetaInsumoModal.id)];
                return next;
              });
            }
            setRecetaInsumoModal(null);
          }}
        />
      )}

      <Snackbar open={snack.open} autoHideDuration={3000} onClose={() => setSnack((s) => ({ ...s, open: false }))} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
        <Alert onClose={() => setSnack((s) => ({ ...s, open: false }))} severity={snack.type} sx={{ width: '100%' }}>
          {snack.msg}
        </Alert>
      </Snackbar>

      {recInsumos.visible && pasoIns && (
        <SpotlightTour key={pasoIns.k} targetRef={pasoIns.ref} pose={recInsumos.paso === 1 ? 'presenta' : 'senala'} placement="bottom"
          {...recInsumos.props(recInsumos.paso)} text={pasoIns.t} />
      )}
    </div>
  );
}