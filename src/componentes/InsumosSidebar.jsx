/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-unused-vars */
// src/componentes/InsumosSidebar.jsx

import PendientesPanel from './PendientesPanel';
import { usePendientesCount, marcarPendientesVistos } from '@/hooks/usePendientesCount';
import React, { useMemo, useCallback, useState, useEffect } from 'react';
import {
  FormControl, InputLabel, Select, MenuItem,
  IconButton, Tooltip, Box, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DownloadIcon from '@mui/icons-material/Download';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';

import InsumoRubroAccionesMenu from './InsumoRubroAccionesMenu';
import AssignGroupToDivisionModal from './AssignGroupToDivisionModal';
import { notifyGroupMovedToDivision } from '../servicios/notifyGroupActions';

import { assignInsumoGroupToDivision as assignInsumoGroupToDivisionAPI } from '@/servicios/apiDivisions';
import { showConfirm } from '@/servicios/appConfirm';
import { downwardMenuProps } from '@/utils/menuProps';
import { esTodoGroup, esDiscontinuadosGroup, esElaboradosGroup, esTop20Group, grupoNuevosInsumos, esNuevosInsumos, grupoARevisarInsumos, esARevisarInsumos, esVistaAutoInsumos } from '@/utils/insumoGruposEspeciales';
import { nombreAgrupacionVisible, estiloAgrupacion } from '@/utils/agrupacionNombre';
import { useAccess } from '@/context/AccessContext';

const safeId = (insumo) => {
  const raw = insumo?.id ?? insumo?.insumo_id ?? insumo?.codigo;
  const id = Number(raw);
  return Number.isFinite(id) && id > 0 ? id : null;
};

const fmtCurrency = (v) => {
  try {
    const n = Number(v || 0);
    if (!Number.isFinite(n)) return '';
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return String(v || '');
  }
};

const resolveInsumoMonto = (insumo, metaById) => {
  if (!insumo) return 0;

  const monto = Number(
    insumo?.total_gastos_periodo ??
    insumo?.total_gastos ??
    insumo?.importe_total ??
    insumo?.monto ??
    0
  );
  if (Number.isFinite(monto) && monto !== 0) return monto;

  const qty = Number(insumo?.unidades_compradas ?? insumo?.total_unidades ?? 0);
  const precio = Number(insumo?.precio_ref ?? insumo?.precio ?? 0);
  if (Number.isFinite(qty) && Number.isFinite(precio)) return qty * precio;

  if (metaById && typeof metaById.get === 'function') {
    const id = safeId(insumo);
    if (Number.isFinite(id)) {
      const meta = metaById.get(id);
      if (meta) {
        const metaMonto = Number(meta.total_gastos_periodo ?? meta.total_gastos ?? meta.importe_total ?? 0);
        if (Number.isFinite(metaMonto) && metaMonto !== 0) return metaMonto;
        const metaQty = Number(meta.unidades_compradas ?? meta.total_unidades ?? 0);
        const metaPrecio = Number(meta.precio ?? 0);
        if (Number.isFinite(metaQty) && Number.isFinite(metaPrecio)) return metaQty * metaPrecio;
      }
    }
  }

  return 0;
};

function InsumosSidebar({
  // Celular (Diego 20/11/2026): solo dos desplegables — Agrupación y Rubro — arriba de la lista.
  compacto = false,
  staff = false,
  rubros = [],
  rubroSeleccionado,
  setRubroSeleccionado,

  businessId,
  originalBusinessId,

  groups = [],
  groupsLoading,
  selectedGroupId,
  onSelectGroupId,

  favoriteGroupId,
  onSetFavorite,
  onEditGroup,
  onDeleteGroup,
  onRenameGroup,

  todoGroupId,
  elaboradosGroupId = null,
  top20GroupId = null,
  nuevosResumen = null, // «Nuevos» (07/12/2026): { n, sinCompras }
  revisarResumen = null, // «A revisar» (16/12/2026): { n, deMas, deMenos, cargando }
  idsSinAgrupCount,

  onMutateGroups,
  onRefetch,
  notify,

  visibleIds,
  rubrosMap,
  onReloadCatalogo,
  forceRefresh,
  onCreateGroupFromRubro,

  discontinuadosGroupId = null,

  onManualPick,

  // Nuevo: descarga y eliminación de listas
  onDownloadList,
  onDeleteList,
  insumoLists = [],
  activeInsumoListId = null,
  onSelectInsumoList,
  metaById,

  activeDivisionId,
  activeDivisionGroupIds = [],
  assignedGroupIds = [],
  refetchAssignedGroups,
  onClearInsumoList,
  idsSinAgrupSet,
  idsElaboradosSet,
  idsTop20Set,
  comprasMap,
}) {
  // Staff sin permiso «ver precio» no ve plata en el lateral (usuaria 23/11/2026; igual que InsumosTable).
  const { veMontos = true } = useAccess() || {};
  const rubrosSafe = Array.isArray(rubros) ? rubros : [];
  const loading = groupsLoading;

  const [divisionModalOpen, setDivisionModalOpen] = useState(false);
  const [groupToMove, setGroupToMove] = useState(null);

  const divisionNum =
    activeDivisionId === null || activeDivisionId === undefined || activeDivisionId === ''
      ? null
      : Number(activeDivisionId);

  const isMainDivision =
    divisionNum === null || !Number.isFinite(divisionNum) || divisionNum <= 0;

  /* ── Select de grupos ── */
  const opcionesSelect = useMemo(() => {
    const arr = (Array.isArray(groups) ? groups : []).filter(Boolean);
    if (!arr.length) return [];

    const todoIdNum = Number(todoGroupId);
    const todo = Number.isFinite(todoIdNum) ? arr.find((g) => Number(g.id) === todoIdNum) : null;

    const elabIdNum = Number(elaboradosGroupId);
    const elaborados = Number.isFinite(elabIdNum) ? arr.find((g) => Number(g.id) === elabIdNum) : null;

    const top20IdNum = Number(top20GroupId);
    const top20 = Number.isFinite(top20IdNum) ? arr.find((g) => Number(g.id) === top20IdNum) : null;

    const discontinuados = arr.filter(esDiscontinuadosGroup);
    const discIds = new Set(discontinuados.map((g) => Number(g.id)));

    const assignedSet = new Set((assignedGroupIds || []).map(Number));
    const activeSet = new Set((activeDivisionGroupIds || []).map(Number));

    const middle = arr.filter((g) => {
      const idNum = Number(g?.id);
      if (!Number.isFinite(idNum) || idNum <= 0) return false;
      if (todo && idNum === Number(todo.id)) return false;
      if (elaborados && idNum === Number(elaborados.id)) return false;
      if (top20 && idNum === Number(top20.id)) return false;
      if (discIds.has(idNum)) return false;
      if (isMainDivision) return !assignedSet.has(idNum);
      return activeSet.has(idNum);
    });
    // Ordenar por monto de compras descendente (mayor monto primero)
    if (comprasMap && typeof comprasMap.get === 'function') {
      const montoDeGrupo = (g) => {
        let m = 0;
        for (const it of (g.items || g.insumos || [])) {
          const id = Number(it?.id ?? it?.insumo_id ?? it);
          if (!Number.isFinite(id) || id <= 0) continue;
          const c = comprasMap.get(id);
          if (c) m += Number(c.neto ?? 0) + Number(c.iva ?? 0);
        }
        return m;
      };
      middle.sort((a, b) => montoDeGrupo(b) - montoDeGrupo(a));
    }

    // Mismo orden que Menú: Top 20 → Sin agrupación → Elaborados → las del
    // negocio (por monto) → Discontinuados, al final de todo.
    const ordered = [];
    if (isMainDivision && top20) ordered.push(top20);
    // «Nuevos» (Diego 07/12/2026): los últimos 10 dados de alta, vista virtual.
    if (isMainDivision && !staff) { ordered.push(grupoNuevosInsumos); ordered.push(grupoARevisarInsumos); }
    if (isMainDivision && todo) ordered.push(todo);
    if (isMainDivision && elaborados) ordered.push(elaborados);
    ordered.push(...middle);
    if (isMainDivision) ordered.push(...discontinuados);
    return ordered;
  }, [groups, todoGroupId, elaboradosGroupId, top20GroupId, assignedGroupIds, activeDivisionGroupIds, isMainDivision, idsSinAgrupCount, comprasMap, staff]);

  const selectedGroupValue = useMemo(() => {
    const idsOpciones = opcionesSelect.map((g) => Number(g.id));
    const actualId = selectedGroupId ? Number(selectedGroupId) : null;
    if (actualId != null && idsOpciones.includes(actualId)) return actualId;
    const todoIdNum = Number(todoGroupId);
    if (Number.isFinite(todoIdNum) && idsOpciones.includes(todoIdNum)) return todoIdNum;
    return '';
  }, [opcionesSelect, selectedGroupId, todoGroupId]);

  useEffect(() => {
    const opts = Array.isArray(opcionesSelect) ? opcionesSelect : [];

    if (!opts.length) {
      if (selectedGroupId) {
        onSelectGroupId?.(null);
        setRubroSeleccionado?.(null);
      }
      return;
    }

    const currentId = selectedGroupId != null ? Number(selectedGroupId) : null;

    if (currentId === null) {
      const todoIdNum = Number(todoGroupId);
      const todoOpt = Number.isFinite(todoIdNum) ? opts.find(o => Number(o.id) === todoIdNum) : null;
      const next = (isMainDivision && todoOpt) ? todoOpt : (opts[0] || null);
      if (next) {
        onSelectGroupId?.(Number(next.id));
        setRubroSeleccionado?.(null);
      }
      return;
    }

    const exists = opts.some(o => Number(o.id) === currentId);
    if (exists) return;

    const todoIdNum = Number(todoGroupId);
    const todoOpt = Number.isFinite(todoIdNum) ? opts.find(o => Number(o.id) === todoIdNum) : null;
    const next = (isMainDivision && todoOpt) ? todoOpt : (opts[0] || null);
    if (next) {
      onSelectGroupId?.(Number(next.id));
      setRubroSeleccionado?.(null);
      onManualPick?.();
    }
  }, [opcionesSelect, selectedGroupId, onSelectGroupId, setRubroSeleccionado, onManualPick, isMainDivision, todoGroupId]);

  /* ── ActiveIds ── */
  const activeIds = useMemo(() => {
    const isTodoSelected = todoGroupId && Number(selectedGroupId) === Number(todoGroupId);
    const isElabSelected = elaboradosGroupId && Number(selectedGroupId) === Number(elaboradosGroupId);
    const isTop20Selected = top20GroupId && Number(selectedGroupId) === Number(top20GroupId);

    // "Elaborados"/"Top 20" (igual que Sin-agrupación): su membresía se calcula, no
    // viene de `group.items` — si `visibleIds` da un Set vacío (negocio sin
    // elaborados/compras todavía) no hay que caer al fallback de abajo, que buscaría
    // en items y mostraría algo incorrecto.
    if (isTodoSelected || isElabSelected || isTop20Selected || esVistaAutoInsumos(selectedGroupId)) {
      return visibleIds instanceof Set ? visibleIds : new Set();
    }

    if (visibleIds && visibleIds.size) return visibleIds;

    if (!selectedGroupId) return null;

    const grupoSeleccionado = (groups || []).find((g) => Number(g.id) === Number(selectedGroupId));
    if (!grupoSeleccionado) return null;

    const items = grupoSeleccionado?.items || grupoSeleccionado?.insumos || [];
    if (!items.length) return new Set();

    return new Set(
      items
        .map((item) => Number(item.insumo_id ?? item.id))
        .filter((n) => Number.isFinite(n) && n > 0)
    );
  }, [visibleIds, selectedGroupId, groups, todoGroupId, elaboradosGroupId, top20GroupId]);

  /* ── Catálogo rubros ── */
  const catalogRubros = useMemo(() => {
    if (!rubrosMap || typeof rubrosMap.get !== 'function') return [];
    const arr = [];
    for (const [codigo, info] of rubrosMap.entries()) {
      const codigoNum = Number(codigo);
      if (!Number.isFinite(codigoNum)) continue;
      arr.push({ codigo: codigoNum, nombre: info?.nombre || String(codigoNum), insumos: [] });
    }
    arr.sort((a, b) =>
      String(a.nombre).localeCompare(String(b.nombre), 'es', { sensitivity: 'base', numeric: true })
    );
    return arr;
  }, [rubrosMap]);

  // ── Helpers para totales de compras (por insumo, por agrupación, por negocio) ──
  const getComprasAmount = useCallback((id) => {
    if (!comprasMap || typeof comprasMap.get !== 'function') return 0;
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) return 0;
    const c = comprasMap.get(n);
    if (!c) return 0;
    return Number(c.neto ?? 0) + Number(c.iva ?? 0);
  }, [comprasMap]);

  // Total del negocio activo en el periodo (denominador del % por agrupación)
  const totalNegocioCompras = useMemo(() => {
    if (!comprasMap || typeof comprasMap.get !== 'function') return 0;
    let total = 0;
    for (const [, v] of comprasMap.entries()) {
      if (v) total += Number(v.neto ?? 0) + Number(v.iva ?? 0);
    }
    return total;
  }, [comprasMap]);

  // Total de compras por agrupación (para mostrar en el Select)
  const comprasPorAgrupacion = useMemo(() => {
    const m = new Map();
    if (!comprasMap || typeof comprasMap.get !== 'function') return m;
    const todoIdNum = Number(todoGroupId);
    const elabIdNum = Number(elaboradosGroupId);
    const top20IdNum = Number(top20GroupId);

    for (const g of opcionesSelect || []) {
      if (esDiscontinuadosGroup(g)) continue;

      let ids;
      if (Number.isFinite(todoIdNum) && Number(g.id) === todoIdNum) {
        // Sin Agrupación: los IDs vienen calculados desde InsumosMain
        ids = Array.from(idsSinAgrupSet || []);
      } else if (Number.isFinite(elabIdNum) && Number(g.id) === elabIdNum) {
        // Elaborados: ídem, membresía calculada, no viene de g.items
        ids = Array.from(idsElaboradosSet || []);
      } else if (Number.isFinite(top20IdNum) && Number(g.id) === top20IdNum) {
        // Top 20: ídem, membresía calculada (ranking de compras), no viene de g.items
        ids = Array.from(idsTop20Set || []);
      } else if (esVistaAutoInsumos(g)) {
        // «Nuevos» / «A revisar»: no se muestra monto (no son agrupaciones de gasto).
        continue;
      } else {
        const items = g.items || g.insumos || [];
        ids = items.map(it => Number(it.insumo_id ?? it.id)).filter(n => Number.isFinite(n) && n > 0);
      }

      let total = 0;
      for (const id of ids) {
        const c = comprasMap.get(id);
        if (c) total += Number(c.neto ?? 0) + Number(c.iva ?? 0);
      }
      m.set(Number(g.id), total);
    }
    return m;
  }, [opcionesSelect, comprasMap, todoGroupId, idsSinAgrupSet, elaboradosGroupId, idsElaboradosSet, top20GroupId, idsTop20Set]);

  /* ── Tree por rubro — el filtro elaborados/no-elaborados ya viene resuelto desde InsumosMain ── */
  const treeByRubro = useMemo(() => {
    const isTodoSelected = todoGroupId && Number(selectedGroupId) === Number(todoGroupId);
    const keepEmpty = activeIds === null && !isTodoSelected;

    let baseRubros = keepEmpty ? catalogRubros : rubrosSafe;

    if (keepEmpty && rubrosSafe.length) {
      const byCodigo = new Map(rubrosSafe.map((r) => [Number(r.codigo), r]));
      baseRubros = catalogRubros.map((r) => {
        const real = byCodigo.get(Number(r.codigo));
        return real
          ? { ...r, ...real, insumos: Array.isArray(real.insumos) ? real.insumos : [] }
          : { ...r, insumos: [] };
      });
    } else {
      baseRubros = (baseRubros || []).map((r) => ({
        ...r,
        insumos: Array.isArray(r?.insumos) ? r.insumos : [],
      }));
    }

    // El filtro por elaborados/no-elaborados ya lo aplica InsumosMain en
    // filteredBase (que es lo que llega acá como `rubros`/`activeIds`), ya no
    // hace falta un filtro aparte por `vista` ni siquiera cuando keepEmpty.
    const rubrosFiltrados = baseRubros;

    const pruned = rubrosFiltrados.map((rubro) => {
      const insumos = Array.isArray(rubro?.insumos) ? rubro.insumos : [];
      if (!activeIds) return rubro;
      const filtered = insumos.filter((insumo) => {
        const id = safeId(insumo);
        return id != null && activeIds.has(id);
      });
      return { ...rubro, insumos: filtered };
    });

    const finalRubros = pruned.filter((rubro) => {
      if (keepEmpty) return true;
      return (rubro?.insumos?.length || 0) > 0;
    });

    const withMonto = finalRubros.map((rubro) => {
      let comprasMonto = 0;
      (rubro.insumos || []).forEach((insumo) => {
        const id = safeId(insumo);
        if (id != null) comprasMonto += getComprasAmount(id);
      });
      return { ...rubro, __ventasMonto: comprasMonto };
    });

    withMonto.sort((a, b) => {
      if ((b.__ventasMonto || 0) !== (a.__ventasMonto || 0)) return (b.__ventasMonto || 0) - (a.__ventasMonto || 0);
      return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base', numeric: true });
    });

    return withMonto;
  }, [catalogRubros, rubrosSafe, rubrosMap, activeIds, metaById, todoGroupId, selectedGroupId, getComprasAmount]);

  const totalGrupoCompras = useMemo(
    () => (treeByRubro || []).reduce((acc, r) => acc + (r.__ventasMonto || 0), 0),
    [treeByRubro]
  );

  const handleGroupChange = useCallback(
    (event) => {
      const idSel = Number(event.target.value);
      onSelectGroupId?.(idSel);
      setRubroSeleccionado?.(null);
      onManualPick?.();
    },
    [onSelectGroupId, setRubroSeleccionado, onManualPick]
  );

  const handleRubroClick = useCallback(
    (rubro) => {
      const isActive = rubroSeleccionado?.codigo === rubro?.codigo;
      setRubroSeleccionado?.(isActive ? null : rubro);
    },
    [rubroSeleccionado, setRubroSeleccionado]
  );

  const countInsumosRubro = (rubro) => (Array.isArray(rubro?.insumos) ? rubro.insumos.length : 0);
  const montoInsumosRubro = (rubro) => rubro?.__ventasMonto ?? 0;

  const isTodoView =
    todoGroupId && selectedGroupId && Number(selectedGroupId) === Number(todoGroupId);

  /* ── Modal asignación división ── */
  const handleMoveGroupToDivision = useCallback((group) => {
    setGroupToMove(group);
    setDivisionModalOpen(true);
  }, []);

  const handleDivisionAssign = useCallback(
    async (divisionId) => {
      if (!groupToMove) return;
      try {
        await assignInsumoGroupToDivisionAPI({
          businessId,
          insumoGroupId: Number(groupToMove.id),
          divisionId: divisionId === 'principal' ? null : Number(divisionId),
        });

        const divisionName = divisionId === 'principal' ? 'División Principal' : `División ${divisionId}`;
        notifyGroupMovedToDivision({
          businessId,
          groupId: Number(groupToMove.id),
          groupName: groupToMove.nombre,
          divisionId: divisionId === 'principal' ? null : Number(divisionId),
          divisionName,
          scope: 'insumo',
        });

        notify?.(`Agrupación "${groupToMove.nombre}" movida correctamente`, 'success');
        await refetchAssignedGroups?.();
        await onRefetch?.();
        setDivisionModalOpen(false);
        setGroupToMove(null);
      } catch (err) {
        console.error('[InsumosSidebar] ❌ Error asignando insumo_group:', err);
        notify?.(err?.message || 'Error al asignar agrupación', 'error');
      }
    },
    [groupToMove, businessId, notify, refetchAssignedGroups, onRefetch]
  );

  const rubroNombreToCodigoMaxi = useMemo(() => {
    const m = new Map();
    if (rubrosMap && typeof rubrosMap.get === 'function') {
      for (const [codigo, info] of rubrosMap.entries()) {
        if (info?.nombre) m.set(String(info.nombre), String(codigo));
      }
    }
    return m;
  }, [rubrosMap]);

  const [activeTab, setActiveTab] = useState('agrupaciones');
  const pendientesN = usePendientesCount(businessId);
  useEffect(() => { if (activeTab === 'pendientes' && businessId) marcarPendientesVistos(businessId); }, [activeTab, businessId]);

  if (compacto) {
    const campo = { height: 44, borderRadius: '12px', bgcolor: '#fff', fontSize: 13, fontWeight: 600 };
    return (
      <div style={{ display: 'flex', gap: 8, minWidth: 0 }}>
        {!staff && (
          <FormControl size="small" sx={{ flex: 1, minWidth: 0 }}>
            <InputLabel sx={{ fontSize: 11 }}>Agrupación</InputLabel>
            <Select label="Agrupación" value={selectedGroupValue} onChange={handleGroupChange} sx={campo}
              renderValue={(value) => { const g = opcionesSelect.find((x) => Number(x.id) === Number(value)); return g ? nombreAgrupacionVisible(g) : 'Sin agrupación'; }}
              MenuProps={downwardMenuProps()}>
              {opcionesSelect.map((g) => (
                <MenuItem key={g.id} value={Number(g.id)} sx={{ minHeight: 44 }}>
                  {/* Mismo formato que en la compu (Diego 14/12/2026). */}
                  <span style={estiloAgrupacion({ top20: esTop20Group(g) || esVistaAutoInsumos(g), sistema: esTodoGroup(g) || esElaboradosGroup(g), discontinuados: esDiscontinuadosGroup(g) })}>{nombreAgrupacionVisible(g)}</span>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <FormControl size="small" sx={{ flex: staff ? 1 : '0 0 42%', minWidth: 0 }}>
          <InputLabel shrink sx={{ fontSize: 11 }}>Rubro</InputLabel>
          <Select label="Rubro" notched displayEmpty sx={campo}
            value={rubroSeleccionado ? String(rubroSeleccionado.codigo ?? rubroSeleccionado.nombre ?? '') : ''}
            onChange={(e) => {
              const v = e.target.value;
              setRubroSeleccionado?.(v === '' ? null : (treeByRubro.find((r) => String(r.codigo ?? r.nombre ?? '') === v) || null));
            }}
            renderValue={(v) => (v === '' ? 'Todos' : (treeByRubro.find((r) => String(r.codigo ?? r.nombre ?? '') === v)?.nombre || rubroSeleccionado?.nombre || v))}
            MenuProps={downwardMenuProps()}>
            <MenuItem value="" sx={{ minHeight: 44 }}>Todos</MenuItem>
            {treeByRubro.map((r) => (
              <MenuItem key={String(r.codigo ?? r.nombre)} value={String(r.codigo ?? r.nombre ?? '')} sx={{ minHeight: 44 }}>{r.nombre || 'Sin rubro'}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </div>
    );
  }

  return (
    <div className="sidebar">
      <div style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: '#fafafa', padding: '10px 10px 6px',
        borderBottom: '1px solid #eee', marginBottom: 4,
      }}>
        {/* Pestañas: staff = Agrupaciones + Pendientes; admin/owner = + Listas */}
        <div className="lz-tabs">
          {[
            { id: 'agrupaciones', label: 'Agrupaciones', onClick: () => { setActiveTab('agrupaciones'); onClearInsumoList?.(); } },
            ...(!staff ? [{ id: 'listas', label: <>Listas {insumoLists && insumoLists.length > 0 && <span style={{ opacity: 0.7 }}>({insumoLists.length})</span>}</>, onClick: () => setActiveTab('listas') }] : []),
            { id: 'pendientes', label: <>Pendientes {pendientesN > 0 && <span style={{ marginLeft: 4, background: '#d97706', color: '#fff', borderRadius: 10, padding: '0 6px', fontSize: '0.66rem' }}>{pendientesN}</span>}</>, onClick: () => setActiveTab('pendientes') },
          ].map((t, idx, arr) => {
            const activo = activeTab === t.id;
            return (
              <button
                key={t.id}
                data-tour={`insumos-tab-${t.id}`}
                onClick={t.onClick}
                className={activo ? 'on' : undefined}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {activeTab === 'pendientes' && <PendientesPanel businessId={businessId} />}

        {/* ── Panel Listas ─────────────────────────────────────── */}
        {activeTab === 'listas' && (
          <div style={{ marginBottom: 8 }}>
            {(!insumoLists || insumoLists.length === 0) ? (
              <div style={{
                padding: '10px 12px', fontSize: '0.78rem', color: '#94a3b8',
                background: '#f8fafc', borderRadius: 8, border: '1px dashed #e2e8f0',
                textAlign: 'center', lineHeight: 1.5,
              }}>
                No hay listas guardadas.<br />
                <span style={{ fontSize: '0.72rem' }}>Seleccioná insumos y usá el botón "Lista".</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {insumoLists.map(list => {
                  const isActive = activeInsumoListId === list.id;
                  return (
                    <div
                      key={list.id}
                      onClick={() => onSelectInsumoList?.(isActive ? null : list.id)}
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
                        <Tooltip title="Descargar compras de esta lista">
                          <IconButton
                            size="small"
                            onClick={(e) => { e.stopPropagation(); onDownloadList(list.id, list.name); }}
                            sx={{ opacity: 0.4, '&:hover': { opacity: 1 }, flexShrink: 0 }}
                          >
                            <DownloadIcon fontSize="inherit" color="primary" />
                          </IconButton>
                        </Tooltip>
                      )}
                      {onDeleteList && (
                        <Tooltip title="Eliminar lista">
                          <IconButton
                            size="small"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (await showConfirm(`¿Eliminar "${list.name}"?`, { danger: true })) onDeleteList(list.id);
                            }}
                            sx={{ opacity: 0.4, '&:hover': { opacity: 1 }, flexShrink: 0 }}
                          >
                            <DeleteIcon fontSize="inherit" color="error" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Panel Agrupaciones (select + toggle elaborados) — sigue
             adentro del bloque fijo de arriba, junto con el toggle
             Agrupaciones/Listas; lo que scrollea es solo la lista de
             rubros de más abajo. ── */}
        {activeTab === 'agrupaciones' && (
        <>
          {!staff && <FormControl size="small" fullWidth sx={{ mb: 1, mt: 1 }}>
            <InputLabel>Agrupaciones</InputLabel>
            <Select
              label="Agrupaciones"
              sx={{ fontWeight: '500' }}
              value={selectedGroupValue}
              onChange={handleGroupChange}
              renderValue={(value) => {
                const g = opcionesSelect.find((x) => Number(x.id) === Number(value));
                return g ? nombreAgrupacionVisible(g) : 'Sin agrupación';
              }}
              MenuProps={downwardMenuProps()}
            >
              {opcionesSelect.map((g) => {
                const monto = comprasPorAgrupacion.get(Number(g.id)) || 0;
                const pct = totalNegocioCompras > 0 && monto > 0
                  ? (monto / totalNegocioCompras * 100)
                  : null;
                return (
                  <MenuItem key={g.id} value={Number(g.id)}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 8 }}>
                      <span style={estiloAgrupacion({
                        top20: esTop20Group(g) || esVistaAutoInsumos(g),
                        sistema: esTodoGroup(g) || esElaboradosGroup(g),
                        discontinuados: esDiscontinuadosGroup(g),
                      })}>
                        {nombreAgrupacionVisible(g)}
                        {esTodoGroup(g) && isMainDivision && idsSinAgrupCount > 0 && (
                          <span style={{ opacity: 0.6, fontSize: '0.85em' }}> ({idsSinAgrupCount})</span>
                        )}
                        {veMontos && monto > 0 && !esDiscontinuadosGroup(g) && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--color-primary)', marginLeft: 6, fontWeight: 600, fontStyle: 'normal' }}>
                            {fmtCurrency(monto)}
                            {pct != null && (
                              <span style={{ color: '#6b7280', fontWeight: 500 }}> ({pct.toFixed(1).replace('.', ',')}%)</span>
                            )}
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
                          const isElab = esElaboradosGroup(g);
                          const isTop20 = esTop20Group(g);

                          if (isDisc || isTop20 || esVistaAutoInsumos(g)) return null;

                          if (isElab) {
                            // Su contenido se calcula (igual que Sin agrupación), no se
                            // asigna a mano — por eso no tiene ni "editar membresía" ni
                            // renombrar/eliminar (perdería el matching por nombre). Sí
                            // tiene sentido marcarla favorita, como cualquier otra.
                            return (
                              onSetFavorite && (
                                <Tooltip title={Number(favoriteGroupId) === Number(g.id) ? 'Quitar como favorita' : 'Marcar como favorita'} disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); onSetFavorite(g.id); }}>
                                    {Number(favoriteGroupId) === Number(g.id) ? (
                                      <StarIcon fontSize="inherit" color="warning" />
                                    ) : (
                                      <StarBorderIcon fontSize="inherit" />
                                    )}
                                  </IconButton>
                                </Tooltip>
                              )
                            );
                          }

                          if (isTodo) {
                            return (
                              isMainDivision && onRenameGroup && (
                                <Tooltip title='Convertir "Sin agrupación" en nueva agrupación' disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); onRenameGroup(g); }}>
                                    <EditIcon fontSize="inherit" />
                                  </IconButton>
                                </Tooltip>
                              )
                            );
                          }

                          return (
                            <>
                              {onSetFavorite && (
                                <Tooltip title={Number(favoriteGroupId) === Number(g.id) ? 'Quitar como favorita' : 'Marcar como favorita'} disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton size="small" onClick={(e) => { e.stopPropagation(); onSetFavorite(g.id); }}>
                                    {Number(favoriteGroupId) === Number(g.id) ? (
                                      <StarIcon fontSize="inherit" color="warning" />
                                    ) : (
                                      <StarBorderIcon fontSize="inherit" />
                                    )}
                                  </IconButton>
                                </Tooltip>
                              )}

                              {onEditGroup && (
                                <Tooltip title="Renombrar agrupación" disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const oldName = g.nombre;
                                      const handleRename = async () => {
                                        const result = await onEditGroup(g);
                                        if (result && result.newName && result.newName !== oldName) {
                                          try {
                                            window.dispatchEvent(new CustomEvent('ui:action', {
                                              detail: {
                                                businessId, kind: 'group_rename', scope: 'insumo',
                                                title: 'Agrupación renombrada',
                                                message: `"${oldName}" → "${result.newName}"`,
                                                createdAt: new Date().toISOString(),
                                                payload: { groupId: Number(g.id), oldName, newName: result.newName },
                                              },
                                            }));
                                          } catch (err) {
                                            console.warn('[InsumosSidebar] Error emitiendo notificación:', err);
                                          }
                                        }
                                      };
                                      handleRename();
                                    }}
                                  >
                                    <EditIcon fontSize="inherit" />
                                  </IconButton>
                                </Tooltip>
                              )}

                              {onDeleteGroup && (
                                <Tooltip title="Eliminar agrupación" disableInteractive placement="bottom" slotProps={{ popper: { popperOptions: { modifiers: [{ name: "flip", enabled: false }, { name: "offset", options: { offset: [0, 8] } }] } } }}>
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      try {
                                        window.dispatchEvent(new CustomEvent('ui:action', {
                                          detail: {
                                            businessId, kind: 'group_delete', scope: 'insumo',
                                            title: 'Agrupación eliminada',
                                            message: `"${g.nombre}" fue eliminada.`,
                                            createdAt: new Date().toISOString(),
                                            payload: { groupId: Number(g.id), groupName: g.nombre },
                                          },
                                        }));
                                      } catch (err) {
                                        console.warn('[InsumosSidebar] Error emitiendo notificación:', err);
                                      }
                                      onDeleteGroup(g);
                                    }}
                                  >
                                    <DeleteIcon fontSize="inherit" color="error" />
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
          </FormControl>}
        </>
        )}
      </div>

      {/* ── Lista de rubros/subrubros — esta sí scrollea; el select y el
           toggle de arriba quedan fijos dentro del bloque sticky. ── */}
      {/* Top 20: lista simple, sin rubros que navegar (pedido de Diego, 02/11). */}
      {activeTab === 'agrupaciones' && top20GroupId && Number(selectedGroupId) === Number(top20GroupId) && (
        <div style={{ padding: '4px 14px 8px', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.45 }}>
          Los 20 insumos con más gasto en compras ($) en el período elegido arriba.
        </div>
      )}
      {activeTab === 'agrupaciones' && esNuevosInsumos(selectedGroupId) && (
        <div style={{ padding: '4px 14px 8px', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.45 }}>
          Los últimos {nuevosResumen?.n || 10} insumos dados de alta, del más nuevo al más viejo. Se arma solo; la carga inicial no cuenta.
          {nuevosResumen?.sinCompras > 0 && (
            <div style={{ marginTop: 6 }}><b style={{ color: '#c2410c' }}>{nuevosResumen.sinCompras}</b> todavía sin compras.</div>
          )}
        </div>
      )}
      {activeTab === 'agrupaciones' && esARevisarInsumos(selectedGroupId) && (
        <div style={{ padding: '4px 14px 8px', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.45 }}>
          Lo comprado contra lo que piden las recetas, cada insumo en su ciclo de compra (semanal, quincenal, mensual…). De mayor a menor diferencia en pesos.
          {revisarResumen?.cargando && <div style={{ marginTop: 6 }}>Calculando…</div>}
          {!revisarResumen?.cargando && revisarResumen?.n > 0 && (
            <div style={{ marginTop: 6 }}>
              <b style={{ color: '#c2410c' }}>{revisarResumen.n}</b> insumos para revisar.
            </div>
          )}
          {!revisarResumen?.cargando && revisarResumen && revisarResumen.n === 0 && (
            <div style={{ marginTop: 6 }}>Nada para revisar por ahora. Un insumo se mide desde su tercera compra, cuando ya se sabe cada cuánto se repone.</div>
          )}
        </div>
      )}
      {activeTab === 'agrupaciones' && !(top20GroupId && Number(selectedGroupId) === Number(top20GroupId)) && !esVistaAutoInsumos(selectedGroupId) && (
        <>
          <ul className="sidebar-draggable-list">
            {loading && <li style={{ opacity: 0.7 }}>Cargando rubros…</li>}

            {!loading &&
              treeByRubro.map((rubro) => {
                const keyStr = String(rubro?.codigo || rubro?.nombre || 'sin-codigo');
                const active = rubroSeleccionado?.codigo === rubro?.codigo;
                const count = countInsumosRubro(rubro);
                const monto = montoInsumosRubro(rubro);

                return (
                  <li
                    key={keyStr}
                    className={active ? 'categoria-activa' : ''}
                    title={rubro.nombre}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, userSelect: 'none' }}
                  >
                    <div
                      onClick={() => handleRubroClick(rubro)}
                      style={{
                        display: 'flex', justifyContent: 'space-between',
                        alignItems: 'center', gap: 8, cursor: 'pointer',
                        flex: 1, width: '100%', minWidth: 0,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                        <span className="icono" />
                        <span style={{ wordBreak: 'break-word', lineHeight: 1.3 }}>
                          {rubro.nombre}
                        </span>
                      </span>
                      {veMontos && typeof monto === 'number' && monto > 0 && (
                        <div style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
                          opacity: 0.75, flexShrink: 0,
                        }}>
                          <small style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                            {fmtCurrency(monto)}
                          </small>
                          {totalGrupoCompras > 0 && (
                            <span style={{ color: 'black', fontSize: '0.65rem', fontWeight: 600 }}>
                              {(monto / totalGrupoCompras * 100).toFixed(1).replace('.', ',')}%
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <InsumoRubroAccionesMenu
                      rubroLabel={rubro.nombre}
                      rubroCodigo={(() => {
                        if (rubrosMap && typeof rubrosMap.get === 'function') {
                          for (const [codigo, info] of rubrosMap.entries()) {
                            if (info?.nombre === rubro.nombre) return String(codigo);
                          }
                        }
                        return rubro.codigo != null ? String(rubro.codigo) : '';
                      })()}
                      isElaborado={rubro.es_elaborador === true}
                      insumoIds={(rubro.insumos || []).map((i) => safeId(i)).filter(Boolean)}
                      groups={groups}
                      selectedGroupId={selectedGroupId}
                      discontinuadosGroupId={discontinuadosGroupId}
                      onRefetch={onRefetch}
                      notify={notify}
                      onMutateGroups={onMutateGroups}
                      onCreateGroupFromRubro={onCreateGroupFromRubro}
                      todoGroupId={todoGroupId}
                      isTodoView={isTodoView}
                      onReloadCatalogo={onReloadCatalogo}
                      onAfterRubroUpdate={onRefetch}
                      fromSidebar
                      businessId={originalBusinessId || businessId}
                    />
                  </li>);
              })}

            {!loading && treeByRubro.length === 0 && (
              <li style={{ opacity: 0.7 }}>
                {selectedGroupId &&
                  (groups || []).find((g) => Number(g.id) === Number(selectedGroupId)) &&
                  esDiscontinuadosGroup((groups || []).find((g) => Number(g.id) === Number(selectedGroupId)))
                  ? 'No hay rubros discontinuados.'
                  : 'No hay rubros en esta agrupación.'}
              </li>
            )}
          </ul>

          {divisionModalOpen && (
            <AssignGroupToDivisionModal
              open={divisionModalOpen}
              group={groupToMove}
              businessId={businessId}
              currentDivisionId={activeDivisionId ?? null}
              onClose={() => { setDivisionModalOpen(false); setGroupToMove(null); }}
              onAssign={handleDivisionAssign}
            />
          )}
        </>)}
    </div>
  );
}

export default React.memo(InsumosSidebar);