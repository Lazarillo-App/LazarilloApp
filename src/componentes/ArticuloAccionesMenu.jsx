/* eslint-disable no-unused-vars */
/* eslint-disable no-empty */
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import SpotlightTour from './SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';
import { useAbrirGuia } from '@/componentes/asistente/guias';
import {
  IconButton, Menu, MenuItem, ListItemIcon, ListItemText,
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, Typography, Box, CircularProgress,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DriveFileMoveIcon from '@mui/icons-material/DriveFileMove';
import UndoIcon from '@mui/icons-material/Undo';
import GroupAddIcon from '@mui/icons-material/GroupAdd';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import VisibilityIcon from '@mui/icons-material/Visibility';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import { emitUiAction } from '@/servicios/uiEvents';
import { httpBiz, BusinessesAPI } from '../servicios/apiBusinesses';
import { addExclusiones } from '../servicios/apiAgrupacionesTodo';
import AgrupacionCreateModal from './AgrupacionCreateModal';
import { downwardMenuProps } from '@/utils/menuProps';
import { useOrganization } from '../context/OrganizationContext';
import { useBusiness } from '../context/BusinessContext';
import { obtenerAgrupaciones, moveItemsBetweenGroups } from '../servicios/apiAgrupaciones';
import ExcluirListasModal from './ExcluirListasModal';
import { SX_BOTON_2L, LineaDestino } from './ChipNegocio';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import OutlinedFlagIcon from '@mui/icons-material/OutlinedFlag';
import MarcarRevisionDialog from './MarcarRevisionDialog';
import { useAccess } from '@/context/AccessContext';
import MoverRubroDialog from './MoverRubroDialog';

const getNum = (v) => Number(v ?? 0);
const norm = (s) => String(s || '').trim().toLowerCase();

const isDiscontinuadosGroup = (g) => {
  const n = norm(g?.nombre);
  return n === 'discontinuados' || n === 'descontinuados';
};
const esTodoGroup = (g) => {
  const n = norm(g?.nombre);
  return n === 'todo' || n === 'sin agrupacion' || n === 'sin agrupación' ||
    n === 'sin agrupar' || n === 'sin grupo';
};
const esTop20Group = (g) => norm(g?.nombre) === 'top 20';

const safeUUID = () => {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch { }
  return `ui_${Date.now()}_${Math.random().toString(16).slice(2)}`;
};

const toBizId = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const mapRowToArticle = (row) => {
  const raw = row?.raw || {};
  const id = Number(row?.id ?? raw?.id ?? raw?.articulo_id ?? raw?.codigo ?? raw?.codigoArticulo);
  return {
    id,
    nombre: row?.nombre ?? raw?.nombre ?? raw?.descripcion ?? `#${id}`,
    categoria: row?.categoria ?? raw?.categoria ?? raw?.rubro ?? 'Sin categoría',
    subrubro: row?.subrubro ?? raw?.subrubro ?? raw?.subRubro ?? 'Sin subrubro',
    precio: Number(row?.precio ?? raw?.precio ?? raw?.precioVenta ?? raw?.importe ?? 0),
  };
};

const buildTree = (flatList = []) => {
  const bySub = new Map();
  for (const a of flatList) {
    if (!Number.isFinite(a?.id)) continue;
    const sub = a.subrubro || 'Sin subrubro';
    const cat = a.categoria || 'Sin categoría';
    if (!bySub.has(sub)) bySub.set(sub, new Map());
    const byCat = bySub.get(sub);
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push({ id: a.id, nombre: a.nombre, precio: a.precio, categoria: cat, subrubro: sub });
  }
  const tree = [];
  for (const [subrubro, byCat] of bySub.entries()) {
    const categorias = [];
    for (const [categoria, articulos] of byCat.entries()) categorias.push({ categoria, articulos });
    categorias.sort((a, b) => String(a.categoria).localeCompare(String(b.categoria), 'es', { sensitivity: 'base', numeric: true }));
    tree.push({ subrubro, categorias });
  }
  tree.sort((a, b) => String(a.subrubro).localeCompare(String(b.subrubro), 'es', { sensitivity: 'base', numeric: true }));
  return tree;
};

// ── Hook: carga agrupaciones de un negocio dado ──────────────────────────────
function useAgrupacionesBiz(bizId) {
  const [agrupaciones, setAgrupaciones] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const id = Number(bizId);
    if (!Number.isFinite(id) || id <= 0) { setAgrupaciones([]); return; }
    let alive = true;
    setLoading(true);
    obtenerAgrupaciones(id).then(({ list }) => {
      if (!alive) return;
      const reales = (list || []).filter(g => !esTodoGroup(g) && !isDiscontinuadosGroup(g) && !esTop20Group(g));
      setAgrupaciones(reales);
    }).catch(() => {
      if (alive) setAgrupaciones([]);
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, [bizId]);

  return { agrupaciones, loading };
}

// ── Modal unificado "Mover a…" con selector de sub-negocio ──────────────────
function MoverAModal({
  open, onClose,
  tituloExtra = '',
  agrupacionesLocales = [],
  currentGroupId = null,
  allBusinesses = [],
  activeBizId,
  onConfirm,
  isMoving = false,
}) {
  const [selectedBizId, setSelectedBizId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');

  const negocios = useMemo(() => {
    return (allBusinesses || []).filter(b => Number(b.id) > 0);
  }, [allBusinesses]);

  const isSameBiz = Number(selectedBizId) === Number(activeBizId);
  const { agrupaciones: agrupacionesExternas, loading: loadingExt } = useAgrupacionesBiz(
    !isSameBiz && selectedBizId ? selectedBizId : null
  );

  const agrupacionesMostrar = useMemo(() => {
    if (!selectedBizId) return [];
    if (isSameBiz) {
      return (agrupacionesLocales || []).filter(g => Number(g.id) !== currentGroupId);
    }
    return agrupacionesExternas;
  }, [selectedBizId, isSameBiz, agrupacionesLocales, agrupacionesExternas, currentGroupId]);

  useEffect(() => { setSelectedGroupId(''); }, [selectedBizId]);

  useEffect(() => {
    if (open) {
      setSelectedBizId(String(activeBizId || ''));
      setSelectedGroupId('');
    }
  }, [open, activeBizId]);

  useEffect(() => {
    if (negocios.length === 1 && !selectedBizId) {
      setSelectedBizId(String(negocios[0].id));
    }
  }, [negocios, selectedBizId]);

  const handleConfirm = useCallback(async () => {
    if (!selectedGroupId) return;
    const bizId = Number(selectedBizId);
    const groupId = Number(selectedGroupId);
    const grupo = agrupacionesMostrar.find(g => Number(g.id) === groupId);
    const realBizId = Number(grupo?.business_id) || bizId;
    await onConfirm({ bizId: realBizId, groupId, groupNombre: grupo?.nombre || '' });
  }, [selectedBizId, selectedGroupId, agrupacionesMostrar, onConfirm]);

  const showBizSelect = negocios.length > 1;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>
        Mover {tituloExtra} a…
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>

        {showBizSelect && (
          <TextField
            select
            SelectProps={{ native: true }}
            label="Negocio"
            value={selectedBizId}
            onChange={e => setSelectedBizId(e.target.value)}
            fullWidth
            size="small"
          >
            <option value="" disabled>Seleccionar negocio…</option>
            {negocios.map(b => (
              <option key={b.id} value={b.id}>
                {b.nombre || b.name || `Negocio #${b.id}`}
                {Number(b.id) === Number(activeBizId) ? ' (actual)' : ''}
              </option>
            ))}
          </TextField>
        )}

        {selectedBizId && (
          loadingExt ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', fontSize: '0.82rem' }}>
              <CircularProgress size={14} /> Cargando agrupaciones…
            </Box>
          ) : (
            <TextField
              select
              SelectProps={{ native: true }}
              label=""
              value={selectedGroupId}
              onChange={e => setSelectedGroupId(e.target.value)}
              fullWidth
              size="small"
              disabled={agrupacionesMostrar.length === 0}
              helperText={agrupacionesMostrar.length === 0 ? 'Este negocio no tiene agrupaciones disponibles' : ''}
            >
              <option value="" disabled>Seleccionar agrupación…</option>
              {agrupacionesMostrar.map(g => (
                <option key={g.id} value={g.id}>{g.nombre}</option>
              ))}
            </TextField>
          )
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={isMoving}>Cancelar</Button>
        <Button
          onClick={handleConfirm}
          variant="contained"
          disabled={!selectedGroupId || isMoving || loadingExt}
        >
          {isMoving ? 'Moviendo…' : 'Mover'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Componente principal
// ════════════════════════════════════════════════════════════════════════════
function ArticuloAccionesMenu({
  articulo,
  onCrearPromo,
  esPromo = false,
  agrupaciones = [],
  idsAsignadosGlobal = null,
  agrupacionSeleccionada,
  todoGroupId,
  isTodo = false,
  onRefetch,
  onAfterMutation,
  notify,
  onGroupCreated,
  todosArticulos = [],
  loading = false,
  onMutateGroups,
  baseById,
  onDiscontinuadoChange,
  treeMode = false,
  businessId,
  rootBizId: rootBizIdProp = null,
  allowedIds,
  priceLists = [],
  priceListsByList = {},
  rubrosDisponibles = [],
    accionesOcultas = [],
  onEditar,
  // En qué agrupaciones reales ya tiene artículos el rubro de ESTE artículo
  // hoy — [{groupId, nombre, count}]. Solo tiene sentido en Sin Agrupación:
  // si hay una única, el botón inline mueve directo; si no, abre el selector.
  reparto = undefined,
}) {
  // ── Estado UI ──────────────────────────────────────────────────────────────
  const [anchorEl, setAnchorEl] = useState(null);
  const [dlgMoverOpen, setDlgMoverOpen] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [openCrearAgr, setOpenCrearAgr] = useState(false);
  const [preselect, setPreselect] = useState(null);
  const [dlgReactivarOpen, setDlgReactivarOpen] = useState(false);
  const [origenReactivar, setOrigenReactivar] = useState(null);
  const [excluirOpen, setExcluirOpen] = useState(false);
  const [dlgEliminarOpen, setDlgEliminarOpen] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [dlgMoverRubroOpen, setDlgMoverRubroOpen] = useState(false);
  const [movingRubro, setMovingRubro] = useState(null); // clave `${toId}|${rubro}` mientras mueve

  const [treeLocal, setTreeLocal] = useState([]);
  const [loadingLocal, setLoadingLocal] = useState(false);
  const loadedRef = useRef(false);

  const { rootBusiness, allBusinesses, organization } = useOrganization() || {};
  const { items: bizItems } = useBusiness() || {};

  const haveExternalTree = Array.isArray(todosArticulos) && todosArticulos.length > 0;
  const effectiveTree = haveExternalTree ? todosArticulos : treeLocal;
  const effectiveLoading = haveExternalTree ? !!loading : loadingLocal;

  const open = Boolean(anchorEl);
  const handleOpen = useCallback((e) => setAnchorEl(e.currentTarget), []);
  const handleClose = useCallback(() => setAnchorEl(null), []);
  // Guía «Acciones de un artículo» de Anthony: abre el menú ⋮ de la primera fila (Diego 14/11/2026).
  const btnMenuRef = useRef(null);
  useAbrirGuia('menu_accion', () => {
    const b = btnMenuRef.current;
    if (!b?.isConnected || !b.offsetParent) return false; // fila oculta: que la abra otra
    setAnchorEl(b);
    return true;
  }, true, 900);

  // ── Derivados básicos del artículo ─────────────────────────────────────────
  const articuloIdNum = getNum(articulo?.id);

  // Solo los artículos manuales (id negativo) se pueden eliminar
  const esManual = Number.isFinite(articuloIdNum) && articuloIdNum < 0;

  const articuloDisplayName = useMemo(() => {
    if (!articulo) return `Artículo #${articuloIdNum || ''}`;
    const raw = articulo.raw || {};
    return articulo.nombre || raw.nombre || raw.descripcion || `Artículo #${articuloIdNum || ''}`;
  }, [articulo, articuloIdNum]);

  // ── BizIds resueltos ───────────────────────────────────────────────────────
  const effectiveBusinessIdRaw =
    businessId ?? localStorage.getItem('activeBusinessId') ??
    localStorage.getItem('effectiveBusinessId') ?? null;
  const effectiveBusinessId = toBizId(effectiveBusinessIdRaw);

  const realActiveBizId = toBizId(
    localStorage.getItem('activeBusinessId') ??
    localStorage.getItem('effectiveBusinessId') ?? businessId
  );

  const rootBizIdFromContext = rootBusiness?.id ? Number(rootBusiness.id) : null;
  const rootBizId = rootBizIdProp || rootBizIdFromContext || null;

  const agrupBizId = realActiveBizId || rootBizId || effectiveBusinessId;
  const discBizId = rootBizId || agrupBizId;

  // ── Agrupaciones derivadas ─────────────────────────────────────────────────
  const currentGroupId = agrupacionSeleccionada?.id ? Number(agrupacionSeleccionada.id) : null;

  const discontinuadosGroup = useMemo(
    () => (agrupaciones || []).find((g) => isDiscontinuadosGroup(g)),
    [agrupaciones]
  );
  const discontinuadosId = discontinuadosGroup ? Number(discontinuadosGroup.id) : null;

  const isInDiscontinuados = useMemo(() => {
    if (!Number.isFinite(articuloIdNum) || !discontinuadosId) return false;
    const g = (agrupaciones || []).find((gg) => Number(gg.id) === discontinuadosId);
    const arts = Array.isArray(g?.articulos) ? g.articulos : [];
    return arts.some((a) => Number(a?.id) === articuloIdNum);
  }, [agrupaciones, articuloIdNum, discontinuadosId]);

  const agrupacionesLocalesParaMover = useMemo(() => {
    return (agrupaciones || []).filter(g => !isDiscontinuadosGroup(g) && !esTop20Group(g));
  }, [agrupaciones]);

  // ── Handlers básicos ───────────────────────────────────────────────────────
  const openMover = useCallback(() => {
    handleClose();
    setTimeout(() => setDlgMoverOpen(true), 0);
  }, [handleClose]);
  const closeMover = useCallback(() => setDlgMoverOpen(false), []);

  // El modal de edición ahora vive una sola vez en TablaArticulos.jsx
  // (EditarItemModal, con navegación ‹ › sobre la lista filtrada/ordenada
  // completa) — acá solo se avisa qué artículo abrir, igual que ya hace el
  // código-como-link. Antes este menú abría su PROPIA copia de
  // ArticuloNuevoModal, scopeada a un solo artículo, lo que dejaba el menú
  // ⋮ y el código abriendo dos modales distintos.
  const abrirEditarArticulo = useCallback(() => {
    handleClose();
    onEditar?.(articulo);
  }, [handleClose, onEditar, articulo]);

  const pushUi = useCallback((payload) => {
    try {
      emitUiAction({
        actionId: safeUUID(), businessId: effectiveBusinessId,
        createdAt: new Date().toISOString(), ...payload,
      });
    } catch { }
  }, [effectiveBusinessId]);

  const rubroActual = useMemo(() => {
    const raw = articulo?.raw || {};
    return (articulo?.subrubro ?? raw.subrubro ?? '').trim();
  }, [articulo]);

  const openMoverRubro = useCallback(() => {
    handleClose();
    setTimeout(() => setDlgMoverRubroOpen(true), 0);
  }, [handleClose]);

  // Origen = la agrupación donde el artículo está guardado. La vista elegida puede no
  // tenerlo (Promociones es un resumen, Diego 11/11): entonces se busca su agrupación real.
  const origenMover = useMemo(() => {
    const contiene = (g) => {
      const ids = [
        ...(Array.isArray(g?.articulos) ? g.articulos : []).map((a) => Number(a?.id ?? a?.articulo_id)),
        ...(Array.isArray(g?.app_articles_ids) ? g.app_articles_ids : []).map(Number),
      ];
      return ids.includes(articuloIdNum);
    };
    const esVista = (g) => esTop20Group(g) || norm(g?.nombre) === 'promociones' || Number(g?.id) < 0;
    const sel = (agrupaciones || []).find((g) => Number(g.id) === currentGroupId);
    if (sel && !esVista(sel) && contiene(sel)) return { id: currentGroupId, nombre: sel.nombre || '' };
    const real = (agrupaciones || []).find((g) => !esVista(g) && contiene(g));
    if (real) return { id: Number(real.id), nombre: real.nombre || '' };
    return Number.isFinite(currentGroupId) ? { id: currentGroupId, nombre: sel?.nombre || '' } : null;
  }, [agrupaciones, currentGroupId, articuloIdNum]);

  // Cantidad de artículos por rubro (para el modal de mover).
  const conteosRubro = useMemo(() => {
    const m = new Map();
    for (const g of (agrupaciones || [])) {
      for (const a of (g?.articulos || [])) {
        const r = String(a?.subrubro || '').trim();
        if (!r) continue;
        const k = `${Number(g.id)}|${r}`;
        m.set(k, (m.get(k) || 0) + 1);
      }
    }
    return m;
  }, [agrupaciones]);

  const moverARubro = useCallback(async (toId, destinoRaw) => {
    const destino = String(destinoRaw || '').trim();
    if (!destino || !Number.isFinite(Number(toId))) return;
    const fromId = origenMover?.id;
    if (!Number.isFinite(fromId)) {
      notify?.('No se pudo determinar la agrupación de origen', 'error');
      return;
    }
    setMovingRubro(`${Number(toId)}|${destino}`);
    try {
      // moveItemsBetweenGroups mueve el artículo a la agrupación destino (toId) y,
      // con subrubro, reescribe el rubro (UI) en las 3 capas: maxi_articles (fuente de
      // verdad, no toca subrubro_maxi → sync respeta), jsonb de la agrupación y agrupacion_articulos.
      const r = await moveItemsBetweenGroups(effectiveBusinessId, fromId, {
        toId: Number(toId),
        ids: [articuloIdNum],
        subrubro: destino,
      });
      // moved 0 = el artículo no estaba en la agrupación de origen: no se movió nada.
      if (r && r.moved === 0) {
        notify?.('No se pudo mover: el artículo no está en esa agrupación', 'error');
        return;
      }
      notify?.(`Movido a "${destino}"`, 'success');
      window.dispatchEvent(new CustomEvent('articulos:updated'));
      onAfterMutation?.([articuloIdNum]);
      setDlgMoverRubroOpen(false);
    } catch (e) {
      console.error('MOVER_RUBRO_ARTICULO_ERROR', e);
      notify?.('No se pudo mover el rubro', 'error');
    } finally {
      setMovingRubro(null);
    }
  }, [origenMover, articuloIdNum, effectiveBusinessId, notify, onAfterMutation]);

  // ── Negocios filtrados para el modal Mover ─────────────────────────────────
  const negociosFiltrados = useMemo(() => {
    const activoNum = Number(businessId) || Number(agrupBizId);

    if (organization?.id && organization?.businesses?.length > 0) {
      const orgIds = new Set(organization.businesses.map(b => Number(b.id)));
      if (orgIds.has(activoNum)) {
        return organization.businesses.filter(b => Number(b.id) > 0);
      }
    }

    const fuente = Array.isArray(bizItems) ? bizItems : [];
    const activo = fuente.find(b => Number(b.id) === activoNum);
    return activo ? [activo] : [{ id: activoNum, nombre: 'Negocio actual', name: 'Negocio actual' }];
  }, [organization, bizItems, businessId, agrupBizId]);

  const getAgrupBizId = useCallback((_agrupacion) => {
    return realActiveBizId || rootBizId || effectiveBusinessId;
  }, [realActiveBizId, rootBizId, effectiveBusinessId]);

  // ── Discontinuar / Reactivar ───────────────────────────────────────────────
  async function toggleDiscontinuado() {
    const idNum = articuloIdNum;
    if (!Number.isFinite(idNum)) return;

    try {
      if (!isInDiscontinuados) {
        // DISCONTINUAR
        let resolvedDiscId = discontinuadosId;
        if (!resolvedDiscId) {
          const res = await httpBiz('/agrupaciones/create-or-move', {
            method: 'POST', body: { nombre: 'Discontinuados', ids: [idNum] },
          }, agrupBizId);
          resolvedDiscId = res?.id ? Number(res.id) : null;
        } else {
          await httpBiz(`/agrupaciones/${resolvedDiscId}/articulos`, {
            method: 'PUT', body: {
              articulos: [{
                id: idNum,
                fromGroupId: currentGroupId ?? null,
                fromGroupName: agrupacionSeleccionada?.nombre ?? null,
                fromBizId: agrupBizId ?? null,
              }]
            },
          }, discBizId);
        }

        if (currentGroupId && currentGroupId !== resolvedDiscId) {
          try {
            await httpBiz(`/agrupaciones/${currentGroupId}/articulos`, {
              method: 'DELETE', body: { ids: [idNum] },
            }, agrupBizId);
          } catch (e) {
            console.warn('[discontinuar] No se pudo quitar del origen:', e.message);
          }
        }

        if (resolvedDiscId) {
          onMutateGroups?.({ type: 'append', groupId: resolvedDiscId, articulos: [{ id: idNum }], baseById });
          if (currentGroupId && currentGroupId !== resolvedDiscId) {
            onMutateGroups?.({ type: 'remove', groupId: currentGroupId, ids: [idNum] });
          }
        }

        pushUi({
          kind: 'discontinue', scope: 'articulo',
          title: `⛔ ${articuloDisplayName} discontinuado`,
          message: `"${articuloDisplayName}" → Discontinuados.`,
          payload: {
            ids: [idNum],
            discontinuadosGroupId: Number(resolvedDiscId ?? discontinuadosId),
            undo: {
              payload: {
                prev: {
                  fromGroupId: currentGroupId ?? null,
                  fromBizId: agrupBizId ?? null,
                  fromGroupName: agrupacionSeleccionada?.nombre ?? null,
                  discontinuadosGroupId: Number(resolvedDiscId ?? discontinuadosId),
                  wasInDiscontinuados: false,
                },
              },
            },
          },
        });

        onDiscontinuadoChange?.(idNum, true, { stay: true });
        onAfterMutation?.([idNum]);
        return;

      } else {
        // REACTIVAR
        let origenData = null;
        try {
          const res = await httpBiz(
            `/agrupaciones/articulos/origenes`,
            { method: 'POST', body: { ids: [idNum] } },
            discBizId
          );
          origenData = res?.origenes?.[idNum] ?? res?.origenes?.[String(idNum)] ?? null;
        } catch (e) {
          console.warn('[reactivar] No se pudo obtener origen:', e.message);
        }
        setOrigenReactivar({
          fromGroupId: origenData?.groupId ?? null,
          fromGroupName: origenData?.groupName ?? null,
          fromBizId: origenData?.bizId ?? null,
          fromBizName: origenData?.bizName ?? null,
        });

        handleClose();
        setTimeout(() => setDlgReactivarOpen(true), 0);
        return;
      }
    } catch (e) {
      console.error('TOGGLE_DISCONTINUADO_ERROR', e);
      notify?.('No se pudo cambiar el estado de discontinuado', 'error');
      onRefetch?.();
    } finally {
      handleClose();
    }
  }

  async function ejecutarReactivar() {
    const idNum = articuloIdNum;
    if (!Number.isFinite(idNum) || !Number.isFinite(discontinuadosId)) return;

    const { fromGroupId, fromBizId } = origenReactivar || {};

    try {
      await httpBiz(`/agrupaciones/${discontinuadosId}/articulos/${idNum}`, {
        method: 'DELETE',
      }, discBizId);

      if (fromGroupId && fromBizId) {
        try {
          await httpBiz(`/agrupaciones/${fromGroupId}/articulos`, {
            method: 'PUT', body: { ids: [idNum] },
          }, fromBizId);
        } catch (e2) {
          console.warn('[ejecutarReactivar] No se pudo agregar al grupo origen:', e2.message);
        }
      }

      onMutateGroups?.({ type: 'remove', groupId: discontinuadosId, ids: [idNum] });
      if (fromGroupId) {
        onMutateGroups?.({ type: 'append', groupId: fromGroupId, articulos: [{ id: idNum }], baseById });
      }

      pushUi({
        kind: 'info', scope: 'articulo',
        title: `✅ ${articuloDisplayName} reactivado`,
        message: fromGroupId
          ? `"${articuloDisplayName}" volvió a "${origenReactivar?.fromGroupName ?? 'su agrupación'}".`
          : `"${articuloDisplayName}" volvió a estar disponible.`,
        payload: {
          ids: [idNum], discontinuadosGroupId: Number(discontinuadosId),
          prev: {
            fromGroupId: fromGroupId ?? null, fromBizId: fromBizId ?? null,
            discontinuadosGroupId: Number(discontinuadosId), wasInDiscontinuados: true,
          },
        },
      });

      onDiscontinuadoChange?.(idNum, false, { stay: true });
    } catch (e) {
      console.error('REACTIVAR_ERROR', e);
      notify?.('No se pudo reactivar el artículo', 'error');
    } finally {
      setDlgReactivarOpen(false);
    }
  }

  async function ejecutarEliminar() {
    if (!esManual || !Number.isFinite(articuloIdNum)) return;
    setEliminando(true);
    try {
      await BusinessesAPI.deleteManualArticle(effectiveBusinessId, articuloIdNum);
      notify?.(`"${articuloDisplayName}" eliminado`, 'success');
      pushUi({
        kind: 'article_delete', scope: 'articulo',
        title: 'Artículo eliminado',
        message: `"${articuloDisplayName}" (#${articuloIdNum}) fue eliminado.`,
        payload: { articleId: articuloIdNum },
      });
      window.dispatchEvent(new CustomEvent('articulos:updated'));
    } catch (e) {
      console.error('ELIMINAR_ERROR', e);
      notify?.('No se pudo eliminar el artículo. ' + (e?.message || ''), 'error');
    } finally {
      setEliminando(false);
      setDlgEliminarOpen(false);
    }
  }

  // ── Mover a otro negocio/agrupación ────────────────────────────────────────
  async function ejecutarMover({ bizId: toBizId, groupId: toId, groupNombre }) {
    const idNum = articuloIdNum;

    const fromId = isInDiscontinuados
      ? discontinuadosId
      : (!isTodo && currentGroupId ? Number(currentGroupId) : null);

    const isSameBiz = Number(toBizId) === Number(agrupBizId);

    if (isSameBiz && fromId && fromId === toId) {
      notify?.('El artículo ya está en esa agrupación', 'info');
      onAfterMutation?.([idNum]);
      return closeMover();
    }

    setIsMoving(true);
    try {
      if (isSameBiz) {
        const destGroup = (agrupaciones || []).find((g) => Number(g.id) === toId);
        const fromGroup = (agrupaciones || []).find((g) => Number(g.id) === fromId);
        const fromIsDisc = fromId != null && fromId === discontinuadosId;
        const fromBizIdLocal = fromIsDisc ? discBizId : getAgrupBizId(fromGroup);
        const toBizIdLocal = getAgrupBizId(destGroup);

        if (fromId) {
          try {
            await httpBiz(`/agrupaciones/${fromId}/move-items`, {
              method: 'POST', body: { toId, ids: [idNum] },
            }, fromBizIdLocal);
          } catch {
            await httpBiz(`/agrupaciones/${toId}/articulos`, {
              method: 'PUT', body: { ids: [idNum] },
            }, toBizIdLocal);
            try {
              await httpBiz(`/agrupaciones/${fromId}/articulos/${idNum}`, { method: 'DELETE' }, fromBizIdLocal);
            } catch { }
          }
          onMutateGroups?.({ type: 'move', fromId, toId, ids: [idNum], baseById });
        } else {
          await httpBiz(`/agrupaciones/${toId}/articulos`, {
            method: 'PUT', body: { ids: [idNum] },
          }, agrupBizId);
          onMutateGroups?.({ type: 'append', groupId: toId, articulos: [{ id: idNum }], baseById });
        }

      } else {
        await httpBiz('/agrupaciones/move-cross-biz', {
          method: 'POST',
          body: { articleIds: [idNum], toGroupId: toId, toBizId },
        }, agrupBizId);

        if (fromId) {
          onMutateGroups?.({ type: 'remove', groupId: fromId, ids: [idNum] });
        }
      }

      notify?.(`Artículo movido a "${groupNombre}"`, 'success');
      pushUi({
        kind: 'move', scope: 'articulo', title: 'Artículo movido',
        message: `Movido a "${groupNombre}".`,
        payload: { ids: [idNum], fromId, toId, toBizId },
      });

      onAfterMutation?.([idNum]);
    } catch (e) {
      console.error('MOVER_ERROR', e);
      notify?.('No se pudo mover el artículo', 'error');
      onRefetch?.();
    } finally {
      setIsMoving(false);
      closeMover();
    }
  }

  // ── Quitar de agrupación actual ────────────────────────────────────────────
  async function quitarDeActual() {
    const idNum = articuloIdNum;
    if (isTodo && todoGroupId) {
      try {
        await addExclusiones(todoGroupId, [{ scope: 'articulo', ref_id: idNum }]);
        notify?.(`Artículo #${idNum} ocultado de TODO`, 'success');
        pushUi({ kind: 'info', scope: 'articulo', title: 'Artículo excluido', message: `Artículo #${idNum} oculto de TODO.`, payload: { ids: [idNum], todoGroupId: Number(todoGroupId) } });
        onMutateGroups?.({ type: 'excludeFromTodo', ids: [idNum] });
        onAfterMutation?.([idNum]);
      } catch (e) {
        notify?.('No se pudo quitar de TODO', 'error');
        onRefetch?.();
      } finally { handleClose(); }
      return;
    }
    if (!currentGroupId) return;
    try {
      const sinAgrupBizId = rootBizId || agrupBizId;
      await httpBiz('/agrupaciones/create-or-move', {
        method: 'POST', body: { nombre: 'Sin Agrupación', ids: [idNum] },
      }, sinAgrupBizId);
      notify?.(`Artículo quitado de "${agrupacionSeleccionada?.nombre}"`, 'success');
      pushUi({ kind: 'info', scope: 'articulo', title: 'Artículo removido', message: `Quitado de "${agrupacionSeleccionada?.nombre}".`, payload: { ids: [idNum], fromGroupId: currentGroupId } });
      onMutateGroups?.({ type: 'remove', groupId: currentGroupId, ids: [idNum] });
      onAfterMutation?.([idNum]);
    } catch (e) {
      notify?.('No se pudo quitar el artículo', 'error');
      onRefetch?.();
    } finally { handleClose(); }
  }

  // ── Lazy load del árbol para AgrupacionCreateModal ─────────────────────────
  // Bloqueado si ya está en una agrupación real de ESTE negocio, o en una de
  // cualquier otro negocio de la org (idsAsignadosGlobal) — sin esto último, un
  // artículo ya agrupado en un subnegocio aparecía como disponible acá.
  const isArticuloBloqueadoCreate = useMemo(() => {
    const esTodo = (g) => { const n = norm(g?.nombre); return n === 'todo' || n === 'sin agrupacion' || n === 'sin agrupación' || n === 'sin agrupar' || n === 'sin grupo'; };
    const assigned = new Set();
    (agrupaciones || []).filter((g) => !esTodo(g) && !isDiscontinuadosGroup(g))
      .forEach((g) => (g.articulos || []).forEach((a) => { const n = Number(a?.id); if (Number.isFinite(n)) assigned.add(String(n)); }));
    if (idsAsignadosGlobal) {
      for (const n of idsAsignadosGlobal) assigned.add(String(n));
    }
    return (art) => assigned.has(String(art?.id));
  }, [agrupaciones, idsAsignadosGlobal]);

  useEffect(() => {
    if (!openCrearAgr || haveExternalTree || loading || loadedRef.current) return;
    let alive = true;
    (async () => {
      try {
        setLoadingLocal(true);
        const bizId = localStorage.getItem('activeBusinessId');
        if (!bizId) { setTreeLocal([]); return; }
        const res = await BusinessesAPI.articlesFromDB(bizId);
        const flat = (res?.items || []).map(mapRowToArticle).filter((a) => Number.isFinite(a.id));
        if (alive) { setTreeLocal(buildTree(flat)); loadedRef.current = true; }
      } catch { if (alive) setTreeLocal([]); }
      finally { if (alive) setLoadingLocal(false); }
    })();
    return () => { alive = false; };
  }, [openCrearAgr, haveExternalTree, loading]);

  // ── Listas de precios: contador de exclusiones ─────────────────────────────
  const exclusionesCount = useMemo(() => {
    if (!articuloIdNum || !priceLists?.length) return 0;
    let n = 0;
    const baseEntry = priceListsByList?._base?.byArticle?.[String(articuloIdNum)];
    if (baseEntry?.excluido) return priceLists.filter(l => !l.is_favorite).length;
    for (const l of priceLists) {
      if (l.is_favorite) continue;
      const entry = priceListsByList?.[l.id]?.byArticle?.[String(articuloIdNum)];
      if (entry?.excluido) n++;
    }
    return n;
  }, [articuloIdNum, priceLists, priceListsByList]);

  const hayListasNoFavoritas = useMemo(
    () => (priceLists || []).some(l => !l.is_favorite),
    [priceLists]
  );

    // Acciones que el contexto de uso decide no mostrar (la carta oculta
  // "Quitar de esta agrupación" y "Crear promoción").
  const ocultas = useMemo(() => new Set(accionesOcultas || []), [accionesOcultas]);

  // Recorrido de Anthony la primera vez que se abre el menú (10/11): una frase por opción, solo de
  // las opciones que se ven para este artículo.
  // Marcar para revisión desde la tabla (Diego 07/12/2026: «sumá en los ⋮ la función de marcar para
  // revisión como está dentro de la receta»). Marca el artículo entero, con nota y a quién le toca.
  const { isStaff } = useAccess() || {};
  const [marcarOpen, setMarcarOpen] = useState(false);
  const refsMenu = { marcar: useRef(null), editar: useRef(null), rubro: useRef(null), promo: useRef(null), discontinuar: useRef(null),
    quitar: useRef(null), mover: useRef(null), crearAgr: useRef(null), excluir: useRef(null), eliminar: useRef(null) };
  const pasosMenu = [
    { k: 'editar', t: <>Cambiás el <b>nombre</b>, el <b>precio</b>, el rubro o el código del artículo.</> },
    ...(!isStaff ? [{ k: 'marcar', t: <><b>Marcar para revisión</b>: le dejás una nota a quien tiene que revisar la receta y le llega el aviso.</> }] : []),
    { k: 'rubro', t: <>Lo pasás a otro <b>rubro o subrubro</b>, que es la categoría de la carta.</> },
    ...(!esPromo && !ocultas.has('crearPromo') ? [{ k: 'promo', t: <>Armás una <b>promo</b> a partir de este artículo (un 2x1, un combo) con su propio costo.</> }] : []),
    { k: 'discontinuar', t: <>Si ya no lo vendés, lo <b>sacás de la vista</b> sin borrarlo. Lo podés reactivar cuando quieras.</> },
    // En «Sin agrupación» la opción está apagada («Ya está en Sin agrupación»): no se explica.
    ...(!ocultas.has('quitarDeAgrupacion') && !isTodo ? [{ k: 'quitar', t: <>Lo sacás de la <b>agrupación</b> que estás mirando; el artículo sigue existiendo.</> }] : []),
    { k: 'mover', t: <>Lo pasás a otra de tus <b>agrupaciones</b> (los grupos que armás para ordenar y analizar).</> },
    { k: 'crearAgr', t: <>Creás una <b>agrupación nueva</b> que arranca con este artículo.</> },
    ...(hayListasNoFavoritas ? [{ k: 'excluir', t: <>Hacés que este artículo <b>no aparezca</b> en las listas de precios que elijas.</> }] : []),
    ...(esManual ? [{ k: 'eliminar', t: <>Lo <b>borrás del todo</b>. Solo está en los artículos que creaste a mano.</> }] : []),
  ];
  const recMenu = useRecorrido('menu_accion', pasosMenu.length, open);
  const pasoMenu = pasosMenu[recMenu.paso - 1];

  const moverInlineDirecto = useCallback(() => {
    if (!Array.isArray(reparto) || reparto.length !== 1) return;
    ejecutarMover({ bizId: reparto[0].bizId ?? agrupBizId, groupId: Number(reparto[0].groupId), groupNombre: reparto[0].nombre });
  }, [reparto, agrupBizId]);

  return (
    <>
      {isTodo && Array.isArray(reparto) && (
        reparto.length === 1 ? (
          <Button
            size="small" variant="outlined" color="success"
            onClick={moverInlineDirecto}
            disabled={isMoving}
            sx={SX_BOTON_2L}
          >
            <span>→ Mover a</span>
            <LineaDestino nombre={reparto[0].nombre} bizNombre={reparto[0].bizNombre} />
          </Button>
        ) : (
          <Button
            size="small" variant="outlined" color="warning"
            onClick={openMover}
            sx={SX_BOTON_2L}
          >
            <span>{reparto.length > 1 ? '⚠ Elegir' : '⚠ Artículo'}</span>
            <span>{reparto.length > 1 ? 'agrupación' : 'sin agrupar'}</span>
          </Button>
        )
      )}
      <IconButton size="small" onClick={handleOpen} ref={btnMenuRef} data-tour="art-acciones">
        <MoreVertIcon fontSize="small" />
      </IconButton>

      <Menu open={open} onClose={handleClose} anchorEl={anchorEl}>
        <MenuItem ref={refsMenu.editar} onClick={abrirEditarArticulo}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Editar artículo</ListItemText>
        </MenuItem>
        {!isStaff && (
          <MenuItem ref={refsMenu.marcar} onClick={() => { handleClose(); setTimeout(() => setMarcarOpen(true), 0); }}>
            <ListItemIcon><OutlinedFlagIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Marcar para revisión…</ListItemText>
          </MenuItem>
        )}
        <MenuItem ref={refsMenu.rubro} onClick={openMoverRubro}>
          <ListItemIcon><DriveFileMoveIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Mover a otro rubro…</ListItemText>
        </MenuItem>
        {!esPromo && !ocultas.has('crearPromo') && (
          <MenuItem ref={refsMenu.promo} onClick={() => { handleClose(); setTimeout(() => onCrearPromo?.(articulo), 0); }}>
            <ListItemIcon><LocalOfferIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Crear promoción</ListItemText>
          </MenuItem>
        )}
        <MenuItem ref={refsMenu.discontinuar} onClick={toggleDiscontinuado}>
          <ListItemIcon>{isInDiscontinuados ? <VisibilityIcon fontSize="small" /> : <VisibilityOffIcon fontSize="small" />}</ListItemIcon>
          <ListItemText>{isInDiscontinuados ? 'Reactivar (quitar de Discontinuados)' : 'Discontinuar'}</ListItemText>
        </MenuItem>
        {!ocultas.has('quitarDeAgrupacion') && (
          <MenuItem ref={refsMenu.quitar} onClick={quitarDeActual} disabled={isTodo}>
            <ListItemIcon><UndoIcon fontSize="small" /></ListItemIcon>
            <ListItemText>{isTodo ? 'Ya está en Sin agrupación' : 'Quitar de esta agrupación'}</ListItemText>
          </MenuItem>
        )}
        <MenuItem ref={refsMenu.mover} onClick={openMover}>
          <ListItemIcon><DriveFileMoveIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Mover a otra agrupación…</ListItemText>
        </MenuItem>
        <MenuItem ref={refsMenu.crearAgr} onClick={() => {
          handleClose();
          if (!Number.isFinite(articuloIdNum)) return;
          setPreselect({ articleIds: [articuloIdNum], fromGroupId: !isTodo && currentGroupId ? Number(currentGroupId) : null, todoGroupId: isTodo && todoGroupId ? Number(todoGroupId) : null, allowAssigned: true });
          setOpenCrearAgr(true);
        }}>
          <ListItemIcon><GroupAddIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{`Crear agrupación a partir de "${articuloDisplayName}"`}</ListItemText>
        </MenuItem>
        {hayListasNoFavoritas && (
          <MenuItem ref={refsMenu.excluir} onClick={() => { handleClose(); setTimeout(() => setExcluirOpen(true), 0); }}>
            <ListItemIcon><LocalOfferIcon fontSize="small" /></ListItemIcon>
            <ListItemText>
              Excluir de listas
              {exclusionesCount > 0 && (
                <Typography component="span" variant="caption" sx={{ ml: 1, color: '#f59e0b', fontWeight: 700 }}>
                  ({exclusionesCount})
                </Typography>
              )}
            </ListItemText>
          </MenuItem>
        )}
        {esManual && (
          <MenuItem
            ref={refsMenu.eliminar}
            onClick={() => { handleClose(); setTimeout(() => setDlgEliminarOpen(true), 0); }}
            sx={{ color: 'error.main' }}
          >
            <ListItemIcon><DeleteOutlineIcon fontSize="small" color="error" /></ListItemIcon>
            <ListItemText>Eliminar artículo</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {recMenu.visible && pasoMenu && (
        <SpotlightTour key={pasoMenu.k} targetRef={refsMenu[pasoMenu.k]} pose={recMenu.paso === 1 ? 'presenta' : 'senala'} placement="bottom"
          text={pasoMenu.t} {...recMenu.props(recMenu.paso)} />
      )}

      {marcarOpen && (
        <MarcarRevisionDialog open onClose={() => setMarcarOpen(false)} businessId={effectiveBusinessId}
          items={[{ tipo: 'articulo', id: articuloIdNum }]} titulo={`Marcar para revisión: ${articuloDisplayName}`} />
      )}

      {/* ── Modal unificado "Mover a…" ── */}
      <MoverAModal
        open={dlgMoverOpen}
        onClose={closeMover}
        tituloExtra={`artículo #${articuloIdNum}`}
        agrupacionesLocales={agrupacionesLocalesParaMover}
        currentGroupId={currentGroupId}
        allBusinesses={negociosFiltrados}
        activeBizId={Number(businessId) || Number(agrupBizId)}
        onConfirm={ejecutarMover}
        isMoving={isMoving}
      />

      {/* ── Diálogo de reactivación ── */}
      <Dialog open={dlgReactivarOpen} onClose={() => setDlgReactivarOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Reactivar artículo</DialogTitle>
        <DialogContent>
          <Typography variant="body1" gutterBottom>
            ¿Reactivar <strong>{articuloDisplayName}</strong>?
          </Typography>

          {origenReactivar?.fromBizName || origenReactivar?.fromGroupName ? (
            <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1.5, bgcolor: 'action.hover', border: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.secondary" display="block" gutterBottom>Origen detectado:</Typography>
              {origenReactivar?.fromBizName && (
                <Typography variant="body2">🏢 <strong>Negocio:</strong> {origenReactivar.fromBizName}</Typography>
              )}
              {origenReactivar?.fromGroupName && (
                <Typography variant="body2">📁 <strong>Agrupación:</strong> {origenReactivar.fromGroupName}</Typography>
              )}
            </Box>
          ) : (
            <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1.5, bgcolor: '#fffbeb', border: '1px solid #fbbf24' }}>
              <Typography variant="body2" color="text.secondary">
                ⚠️ No se encontró un origen registrado. El artículo quedará en Sin Agrupación.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" size="small" onClick={ejecutarReactivar} sx={{ flex: 1, minWidth: 140, textTransform: 'none' }}>
            {origenReactivar?.fromGroupName
              ? `Reactivar en origen`
              : 'Reactivar (sin agrupación)'}
          </Button>
          <Button
            variant="outlined" size="small"
            sx={{ flex: 1, minWidth: 140, textTransform: 'none' }}
            onClick={() => {
              setDlgReactivarOpen(false);
              setTimeout(() => setDlgMoverOpen(true), 0);
            }}
          >
            Mover a otro lugar…
          </Button>
          <Button variant="text" size="small" color="inherit" sx={{ textTransform: 'none' }}
            onClick={() => setDlgReactivarOpen(false)}>
            Cancelar
          </Button>
        </DialogActions>
      </Dialog>

      <AgrupacionCreateModal
        open={openCrearAgr}
        onClose={() => setOpenCrearAgr(false)}
        mode="create"
        preselect={preselect}
        todosArticulos={effectiveTree}
        loading={effectiveLoading}
        isArticuloBloqueado={isArticuloBloqueadoCreate}
        onCreated={(nombreCreado, newId, articulos) => {
          notify?.(`Agrupación "${nombreCreado}" creada`, 'success');
          pushUi({ kind: 'group_create', scope: 'articulo', title: 'Agrupación creada', message: `"${nombreCreado}" desde artículo #${articuloIdNum}.`, payload: { groupId: Number(newId), groupName: nombreCreado } });

          const movingIds = (Array.isArray(articulos) ? articulos : []).map(a => Number(a?.id)).filter(Number.isFinite);
          const todoGrpId = preselect?.todoGroupId;
          const fromGrpId = preselect?.fromGroupId ? Number(preselect.fromGroupId) : null;

          onMutateGroups?.({ type: 'create', id: Number(newId), nombre: nombreCreado, articulos: Array.isArray(articulos) ? articulos : [] });

          if (isTodo && todoGrpId && movingIds.length) {
            onMutateGroups?.({ type: 'remove', groupId: Number(todoGrpId), ids: movingIds });
          } else if (!isTodo && fromGrpId && movingIds.length) {
            onMutateGroups?.({ type: 'remove', groupId: fromGrpId, ids: movingIds });
          }

          onGroupCreated?.(nombreCreado, newId, articulos);
          onRefetch?.();
        }}
        existingNames={(agrupaciones || []).map((g) => String(g?.nombre || '')).filter(Boolean)}
        treeMode={treeMode}
        groupName={articuloDisplayName}
        businessId={effectiveBusinessId}
        allowedIds={allowedIds || null}
      />

      <ExcluirListasModal
        open={excluirOpen}
        onClose={() => setExcluirOpen(false)}
        bizId={effectiveBusinessId}
        lists={priceLists}
        byList={priceListsByList}
        scope="articulo"
        scopeIds={Number.isFinite(articuloIdNum) ? [articuloIdNum] : []}
        scopeLabel={articuloDisplayName}
        notify={notify}
      />

      {/* ── Mover a otro rubro (MoverRubroDialog.jsx) ── */}
      <MoverRubroDialog
        open={dlgMoverRubroOpen}
        onClose={() => setDlgMoverRubroOpen(false)}
        articuloNombre={articuloDisplayName}
        rubroActual={rubroActual}
        origen={origenMover}
        rubros={rubrosDisponibles}
        conteos={conteosRubro}
        movingKey={movingRubro}
        onMover={moverARubro}
      />

      {/* ── Diálogo de confirmación de eliminación ── */}
      <Dialog open={dlgEliminarOpen} onClose={() => !eliminando && setDlgEliminarOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Eliminar artículo</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            ¿Seguro que querés eliminar <strong>{articuloDisplayName}</strong>? Esta acción no se puede deshacer.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlgEliminarOpen(false)} disabled={eliminando}>Cancelar</Button>
          <Button onClick={ejecutarEliminar} variant="contained" color="error" disabled={eliminando}>
            {eliminando ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>

    </>
  );
}

export default React.memo(ArticuloAccionesMenu);