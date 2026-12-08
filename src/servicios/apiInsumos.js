// src/servicios/apiInsumos.js
/**
 * 🔥 API CLIENT PARA INSUMOS
 * Espejo exacto de la estructura de Artículos/Agrupaciones
 * Fecha: 2026-01-29
 */

import { BASE } from './apiBase';
import { getActiveBusinessId } from './apiBusinesses';

// ==================== HELPERS ====================

function authHeaders(bizId) {
  const token = localStorage.getItem('token') || '';
  const bidRaw = bizId ?? getActiveBusinessId() ?? localStorage.getItem('activeBusinessId') ?? '';
  const bidNum = Number(bidRaw);
  const bid = Number.isFinite(bidNum) && bidNum > 0 ? bidNum : '';
  
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (bid) h['X-Business-Id'] = String(bid);
  
  return h;
}

function qs(params = {}) {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    u.append(k, String(v));
  });
  const s = u.toString();
  return s ? `?${s}` : '';
}

// ==================== NUEVOS ENDPOINTS (OPTIMIZADOS) ====================

/**
 * 🆕 GET /api/insumos/tree-view
 * Vista de árbol para sidebar (Elaborados/No Elaborados + Rubros)
 */
export const insumosTreeView = async (bizId) => {
  const url = `${BASE}/insumos/tree-view`;
  const res = await fetch(url, { headers: authHeaders(bizId) });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Error al obtener vista de árbol');
  }
  
  return res.json();
};

/**
 * 🆕 GET /api/insumos/stats
 * Estadísticas para dashboard y badges
 */
export const insumosStats = async (bizId) => {
  const url = `${BASE}/insumos/stats`;
  const res = await fetch(url, { headers: authHeaders(bizId) });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Error al obtener estadísticas');
  }
  
  return res.json();
};

// ==================== CRUD INSUMOS ====================

/**
 * GET /api/insumos
 * Lista insumos con filtros avanzados (ahora con datos enriquecidos)
 */
export const insumosList = async (bizId, params = {}) => {
  const queryString = qs(params);
  const url = `${BASE}/insumos${queryString}`;
  
  const res = await fetch(url, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error al listar insumos');
  }
  
  return data;
};

/**
 * POST /api/insumos
 * Crea un insumo manual
 */
export const insumoCreate = async (payload) => {
  const url = `${BASE}/insumos`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error al crear insumo');
  }
  
  return data;
};

/**
 * PUT /api/insumos/:id
 * Actualiza un insumo
 */
export const insumoUpdate = async (id, payload, bizId) => {
  const url = `${BASE}/insumos/${id}`;
  
  const res = await fetch(url, {
    method: 'PUT',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error al actualizar insumo');
  }
  
  return data;
};

// POST /api/insumos/:id/costo-manual/deshacer — saca el costo cargado a mano: vuelve al de las
// compras o, si no tiene, al precio de antes. Devuelve { ok, precio_ref, deCompras }.
export const insumoDeshacerCostoManual = async (id, bizId) => {
  const res = await fetch(`${BASE}/insumos/${id}/costo-manual/deshacer`, {
    method: 'POST',
    headers: authHeaders(bizId),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error((data && data.error) || 'No se pudo deshacer el costo manual');
    err.status = res.status;
    throw err;
  }
  return data;
};

// Recargo % del costo (Diego 19/11/2026): a un insumo o a todos los que se le compran a su proveedor.
const jsonOErr = async (res, msg) => {
  const data = await res.json().catch(() => null);
  if (!res.ok) { const err = new Error((data && data.error) || msg); err.status = res.status; throw err; }
  return data;
};
// GET /api/insumos/:id/recargo-alcance → { proveedor: {id, nombre} | null, insumos: [{id, nombre, precio}] }
export const insumoRecargoAlcance = async (id, bizId) =>
  jsonOErr(await fetch(`${BASE}/insumos/${id}/recargo-alcance`, { headers: authHeaders(bizId) }), 'No se pudo buscar el proveedor');
// POST /api/insumos/recargo { insumoId, pct, alcance: 'insumo' | 'proveedor' } → { items: [{id, antes, despues}] }
export const insumoRecargo = async ({ insumoId, pct, alcance }, bizId) =>
  jsonOErr(await fetch(`${BASE}/insumos/recargo`, {
    method: 'POST', headers: authHeaders(bizId), body: JSON.stringify({ insumoId, pct, alcance }),
  }), 'No se pudo aplicar el recargo');
// POST /api/insumos/costo-manual/deshacer-lote { ids } — el «Deshacer ›» de un recargo a varios insumos.
export const insumosDeshacerCostoManualLote = async (ids, bizId) =>
  jsonOErr(await fetch(`${BASE}/insumos/costo-manual/deshacer-lote`, {
    method: 'POST', headers: authHeaders(bizId), body: JSON.stringify({ ids }),
  }), 'No se pudo deshacer');

/**
 * DELETE /api/insumos/:id
 * Discontinúa un insumo (soft delete)
 */
export const insumoDelete = async (id, bizId) => {
  const url = `${BASE}/insumos/${id}`;
  
  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error al eliminar insumo');
  }
  
  return data;
};

// DELETE /insumos/:id/manual — borrado REAL, solo manuales
export const insumoDeleteManual = async (id, bizId) => {
  const url = `${BASE}/insumos/${id}/manual`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(bizId),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || `Error ${res.status}`);
  }
  return res.json().catch(() => ({ ok: true }));
};

// ==================== BULK OPERATIONS ====================

/**
 * POST /api/insumos/bulk
 * Carga masiva JSON
 */
export const insumosBulkJSON = async (items) => {
  const url = `${BASE}/insumos/bulk`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(items),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error en bulk JSON');
  }
  
  return data;
};

/**
 * POST /api/insumos/bulk-csv
 * Carga masiva CSV
 */
export const insumosBulkCSV = async (file) => {
  const url = `${BASE}/insumos/bulk-csv`;
  const fd = new FormData();
  fd.append('file', file);
  
  const headers = authHeaders();
  delete headers['Content-Type']; // Dejar que el browser setee boundary
  
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: fd,
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error en bulk CSV');
  }
  
  return data;
};

/**
 * POST /api/insumos/admin/cleanup-null
 * Limpia insumos con datos nulos/duplicados
 */
export const insumosCleanup = async () => {
  const url = `${BASE}/insumos/admin/cleanup-null`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error en cleanup');
  }
  
  return data;
};

// ==================== MAXI SYNC ====================

/**
 * POST /api/insumos/maxi-sync
 * Sincroniza insumos desde Maxi
 */
export const insumosSyncMaxi = async (bizId) => {
  const url = `${BASE}/insumos/maxi-sync`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al sincronizar insumos');
  }
  
  return data;
};

/**
 * GET /api/insumos/maxi
 * Lista insumos sincronizados desde Maxi
 */
export const insumosListMaxi = async (bizId) => {
  const url = `${BASE}/insumos/maxi`;
  
  const res = await fetch(url, {
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok) {
    throw new Error((data && data.error) || 'Error al listar insumos Maxi');
  }
  
  return data;
};

// ==================== RUBROS MAXI ====================

/**
 * GET /api/insumos/maxi/rubros
 * Lista rubros de insumos
 */
export const insumosRubrosList = async (businessId) => {
  const url = `${BASE}/insumos/maxi/rubros`;
  
  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(businessId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al listar rubros de insumos');
  }
  
  return data;
};

/**
 * POST /api/insumos/maxi/rubros/sync
 * Sincroniza rubros desde Maxi
 */
export const insumosRubrosSync = async (bizId) => {
  const url = `${BASE}/insumos/maxi/rubros/sync`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al sincronizar rubros de insumos');
  }
  
  return data;
};

/**
 * PATCH /api/insumos/maxi/rubros/:codigo
 * Actualiza campos de un rubro (ej: es_elaborador)
 */
export const insumosRubroUpdate = async (codigo, payload, bizId) => {
  const url = `${BASE}/insumos/maxi/rubros/${encodeURIComponent(codigo)}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al actualizar rubro');
  }

  return data;
};

// ==================== AGRUPACIONES (GROUPS) ====================

/**
 * GET /api/insumos/groups
 * Lista agrupaciones de insumos
 */
export const insumoGroupsList = async (bizId) => {
  const url = `${BASE}/insumos/groups`;
  
  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al listar agrupaciones de insumos');
  }
  
  return data;
};

/**
 * GET /api/insumos/groups/:id
 * Obtiene una agrupación por ID
 */
export const insumoGroupGetOne = async (bizId, id) => {
  // Permitir firma vieja: insumoGroupGetOne(id)
  if (id === undefined) {
    id = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups/${id}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(bizId),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al obtener agrupación');
  }

  return data;
};

/**
 * POST /api/insumos/groups
 * Crea una nueva agrupación
 */
export const insumoGroupCreate = async (bizId, payload) => {
  // Permitir firma vieja: insumoGroupCreate(payload)
  if (payload === undefined) {
    payload = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups`;

  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al crear agrupación');
  }

  return data;
};

/**
 * PUT /api/insumos/groups/:id
 * Actualiza una agrupación
 */
export const insumoGroupUpdate = async (bizId, id, payload) => {
  // Permitir firma vieja: insumoGroupUpdate(id, payload)
  if (payload === undefined) {
    payload = id;
    id = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups/${id}`;

  const res = await fetch(url, {
    method: 'PUT',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al actualizar agrupación');
  }

  return data;
};

/**
 * DELETE /api/insumos/groups/:id
 * Elimina una agrupación
 */
export const insumoGroupDelete = async (bizId, id) => {
  // Permitir firma vieja: insumoGroupDelete(id)
  if (id === undefined) {
    id = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups/${id}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(bizId),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al eliminar agrupación');
  }

  return data;
};

// ==================== ITEMS DENTRO DE AGRUPACIONES ====================

/**
 * POST /api/insumos/groups/:id/items
 * Agrega un insumo a una agrupación
 */
export const insumoGroupAddItem = async (groupId, insumoId, bizId) => {
  const url = `${BASE}/insumos/groups/${groupId}/items`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ insumoId }),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al agregar insumo');
  }
  
  return data;
};

/**
 * POST /api/insumos/groups/:id/items/bulk
 * Agrega múltiples insumos a una agrupación
 */
export const insumoGroupAddMultipleItems = async (groupId, insumoIds, bizId) => {
  const url = `${BASE}/insumos/groups/${groupId}/items/bulk`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ insumoIds }),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || `Error ${res.status}: ${data?.error || 'unknown'}`);
  }
  
  return data;
};

/**
 * DELETE /api/insumos/groups/:id/items/:insumoId
 * Quita un insumo de una agrupación
 */
export const insumoGroupRemoveItem = async (groupId, insumoId, bizId) => {
  const url = `${BASE}/insumos/groups/${groupId}/items/${insumoId}`;
  
  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(bizId),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al quitar insumo');
  }
  
  return data;
};

/**
 * PUT /api/insumos/groups/:id/items
 * Reemplaza todos los items de una agrupación
 */
export const insumoGroupReplaceItems = async (groupId, insumoIds, bizId) => {
  const url = `${BASE}/insumos/groups/${groupId}/items`;
  
  const res = await fetch(url, {
    method: 'PUT',
    headers: authHeaders(bizId),
    body: JSON.stringify({ insumoIds }),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al reemplazar items');
  }
  
  return data;
};

// ==================== EXCLUSIONES ====================

/**
 * GET /api/insumos/groups/:id/exclusions
 * Obtiene exclusiones de una agrupación
 */
export const insumoGroupGetExclusions = async (bizId, groupId) => {
  // Permitir firma vieja: insumoGroupGetExclusions(groupId)
  if (groupId === undefined) {
    groupId = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups/${groupId}/exclusions`;

  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(bizId),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al obtener exclusiones');
  }

  return data;
};

/**
 * POST /api/insumos/groups/:id/exclusions
 * Agrega exclusiones a una agrupación
 */
export const insumoGroupAddExclusions = async (bizId, groupId, exclusions) => {
  // Permitir firma vieja: insumoGroupAddExclusions(groupId, exclusions)
  if (exclusions === undefined) {
    exclusions = groupId;
    groupId = bizId;
    bizId = undefined;
  }

  const url = `${BASE}/insumos/groups/${groupId}/exclusions`;

  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ exclusions }),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al agregar exclusiones');
  }

  return data;
};

/**
 * DELETE /api/insumos/groups/:id/exclusions
 * Quita exclusiones de una agrupación
 */
export const insumoGroupRemoveExclusions = async (bizId, groupId, ids, scope = 'insumo') => {
  // Permitir firma vieja: insumoGroupRemoveExclusions(groupId, ids, scope)
  if (ids === undefined) {
    // llamada vieja con (groupId, ids, scope)
    ids = groupId;
    groupId = bizId;
    bizId = undefined;
  } else if (Array.isArray(groupId) && typeof ids === 'string') {
    // (groupId, ids, scope) edge raro, ignoramos
  }

  const url = `${BASE}/insumos/groups/${groupId}/exclusions`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: authHeaders(bizId),
    body: JSON.stringify({ ids, scope }),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al quitar exclusiones');
  }

  return data;
};

// ==================== CREATE OR MOVE ====================

/**
 * POST /api/insumos/groups/create-or-move
 * Crea una agrupación o mueve insumos a una existente
 */
export const insumoGroupCreateOrMove = async (nombre, ids, bizId) => {
  const url = `${BASE}/insumos/groups/create-or-move`;
  
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ nombre, ids }),
  });
  
  const data = await res.json().catch(() => null);
  
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al crear/mover agrupación');
  }

  return data;
};

/**
 * POST /api/insumos/group-rules
 * Guarda la regla persistente rubro→agrupación: la próxima vez que un
 * insumo de ese rubro llegue por sync de Maxi (y no esté ya en otra
 * agrupación), se asigna solo a `groupId` — ver autoAssignNewInsumos.js.
 */
export const insumoGroupRuleUpsert = async (rubroCodigo, groupId, esElaborador, bizId) => {
  const url = `${BASE}/insumos/group-rules`;

  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ rubro_codigo: rubroCodigo, group_id: groupId, es_elaborador: !!esElaborador }),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al guardar la regla de rubro');
  }

  return data;
};

/**
 * PATCH /api/insumos/:id/elaborado
 * Marca o desmarca un insumo como elaborado
 */
export const toggleInsumoElaborado = async (insumoId, esElaborado, bizId) => {
  const url = `${BASE}/insumos/${insumoId}/elaborado`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: authHeaders(bizId),
    body: JSON.stringify({ es_elaborado: esElaborado }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || 'Error al actualizar insumo');
  }
  return data;
};

/**
 * POST /api/insumos/elaborado/bulk
 * Marca o desmarca múltiples insumos como elaborados
 */
export const toggleInsumosElaboradosBulk = async (insumoIds, esElaborado, bizId) => {
  const url = `${BASE}/insumos/elaborado/bulk`;
  const res = await fetch(url, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ insumo_ids: insumoIds, es_elaborado: esElaborado }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.error || 'Error al actualizar insumos en bulk');
  }
  return data;
};

// ── Equivalencias de insumo ──
// { coincidencias: true } → cada equivalencia trae las recetas que usan exactamente esa medida.
export const insumoEquivalenciasList = async (insumoId, bizId, { coincidencias = false } = {}) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/equivalencias${coincidencias ? '?coincidencias=1' : ''}`, {
    headers: authHeaders(bizId),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al listar equivalencias');
  }
  return data;
};

export const insumoEquivalenciaCreate = async (insumoId, payload, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/equivalencias`, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al crear equivalencia');
  }
  return data;
};

// Pasa esos renglones de receta (cantidad exacta) a «1 <equivalencia>» sin cambiar su costo.
export const insumoEquivalenciaAplicar = async (insumoId, eqId, itemIds, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/equivalencias/${eqId}/aplicar`, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify({ itemIds }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'No se pudo reemplazar en las recetas');
  }
  return data;
};

export const insumoEquivalenciaUpdate = async (insumoId, eqId, payload, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/equivalencias/${eqId}`, {
    method: 'PUT',
    headers: authHeaders(bizId),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al actualizar equivalencia');
  }
  return data;
};

export const insumoEquivalenciaDelete = async (insumoId, eqId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/equivalencias/${eqId}`, {
    method: 'DELETE',
    headers: authHeaders(bizId),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) {
    throw new Error((data && data.error) || 'Error al eliminar equivalencia');
  }
  return data;
};

export const insumoComprasList = async (insumoId, bizId) => {
  const url = `${BASE}/insumos/${insumoId}/compras`;
  const res = await fetch(url, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && data.error) || 'Error al listar compras');
  return data;
};

// ── Mermas de insumo ──
export const insumoMermasList = async (insumoId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al listar mermas');
  return data;
};

// ── Uso del insumo (recetas donde aparece) ──
export const insumoUsoList = async (insumoId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data;
};

// Reasigna la(s) merma(s) de UN ítem puntual (una fila de la pestaña Uso), sin
// reabrir la receta — puede ser más de una combinada (mismo criterio que el
// multi-select de "avanzadas" en el editor). mermaIds=[] limpia la selección.
export const insumoUsoCambiarMerma = async (insumoId, itemId, mermaIds, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso/${itemId}/merma`, {
    method: 'PUT', headers: authHeaders(bizId), body: JSON.stringify({ mermaIds: Array.isArray(mermaIds) ? mermaIds : [] }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al cambiar la merma');
  return data;
};

// Corrige la cantidad de UN ítem puntual (una fila de la pestaña Uso), sin
// reabrir la receta — mismo criterio que insumoUsoCambiarMerma.
export const insumoUsoCambiarCantidad = async (insumoId, itemId, cantidad, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso/${itemId}/cantidad`, {
    method: 'PUT', headers: authHeaders(bizId), body: JSON.stringify({ cantidad: Number(cantidad) }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al cambiar la cantidad');
  return data;
};

// Saca el insumo de una o varias recetas (filas de la pestaña Uso) de un
// plumazo — itemIds puede traer uno solo o varios, mismo endpoint para ambos.
export const insumoUsoQuitar = async (insumoId, itemIds, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso/quitar`, {
    method: 'POST', headers: authHeaders(bizId), body: JSON.stringify({ itemIds: Array.isArray(itemIds) ? itemIds : [itemIds] }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al quitar el insumo de la receta');
  return data;
};

// Discontinúa recetas desde la pestaña Uso: [{ owner_id, es_elaborado, business_id }] (Diego 07/12/2026).
export const insumoUsoDiscontinuar = async (insumoId, recetas, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso/discontinuar`, {
    method: 'POST', headers: authHeaders(bizId), body: JSON.stringify({ recetas }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'No se pudo discontinuar');
  return data;
};

// Resumen liviano para el tooltip de la columna "Uso": top N recetas que usan
// este insumo, ordenadas por venta del artículo (las de un elaborado sin venta
// propia quedan al final). No reemplaza la pestaña "Uso" completa.
export const insumoUsoResumen = async (insumoId, bizId, { limit = 5 } = {}) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/uso-resumen?limit=${limit}`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data;
};

export const insumoGet = async (id, bizId) => {
  const res = await fetch(`${BASE}/insumos/${id}`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data;
};

export const insumoMermaCreate = async (insumoId, payload, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas`, { method: 'POST', headers: authHeaders(bizId), body: JSON.stringify(payload) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al crear merma');
  return data;
};

export const insumoMermaUpdate = async (insumoId, mermaId, payload, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas/${mermaId}`, { method: 'PUT', headers: authHeaders(bizId), body: JSON.stringify(payload) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al actualizar merma');
  return data;
};
// reemplazoId (opcional): las recetas que tenían esta merma pasan a esa otra merma del insumo
export const insumoMermaDelete = async (insumoId, mermaId, bizId, reemplazoId = null) => {
  const qs = reemplazoId != null ? `?reemplazoId=${encodeURIComponent(reemplazoId)}` : '';
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas/${mermaId}${qs}`, { method: 'DELETE', headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al eliminar merma');
  return data;
};

// Recetas activas que tienen elegida esta merma (para avisar antes de borrarla)
export const insumoMermaUso = async (insumoId, mermaId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas/${mermaId}/uso`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al consultar el uso de la merma');
  return data;
};

export const insumoDesperdicioOverride = async (insumoId, pct, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/desperdicio-override`, {
    method: 'PUT', headers: authHeaders(bizId), body: JSON.stringify({ pct })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al guardar desperdicio');
  return data;
};

export const insumoReemplazarPreview = async (insumoId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/reemplazar-preview`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al calcular preview');
  return data;
};
export const insumoReemplazar = async (insumoId, nuevoInsumoId, bizId, recetaIds = null) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/reemplazar`, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify(recetaIds ? { nuevoInsumoId, recetaIds } : { nuevoInsumoId })
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al reemplazar');
  return data;
};

export const insumoMermaAplicarPreview = async (insumoId, mermaId, bizId) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas/${mermaId}/aplicar-preview`, { headers: authHeaders(bizId) });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al calcular preview');
  return data;
};
export const insumoMermaAplicar = async (insumoId, mermaId, bizId, recetaIds = null) => {
  const res = await fetch(`${BASE}/insumos/${insumoId}/mermas/${mermaId}/aplicar`, {
    method: 'POST',
    headers: authHeaders(bizId),
    body: JSON.stringify(recetaIds ? { recetaIds } : {})
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.ok === false)) throw new Error((data && data.error) || 'Error al aplicar merma');
  return data;
};

// ==================== EXPORTS ====================

export default {
  // Tree & Stats
  insumosTreeView,
  insumosStats,
  
  // CRUD
  insumosList,
  insumoCreate,
  insumoUpdate,
  insumoDelete,
  
  // Bulk
  insumosBulkJSON,
  insumosBulkCSV,
  insumosCleanup,
  
  // Maxi
  insumosSyncMaxi,
  insumosListMaxi,
  insumosRubrosList,
  insumosRubroUpdate,
  insumosRubrosSync,
  
  // Agrupaciones
  insumoGroupsList,
  insumoGroupGetOne,
  insumoGroupCreate,
  insumoGroupUpdate,
  insumoGroupDelete,
  insumoGroupRuleUpsert,

  // Items
  insumoGroupAddItem,
  insumoGroupAddMultipleItems,
  insumoGroupRemoveItem,
  insumoGroupReplaceItems,
  
  // Exclusiones
  insumoGroupGetExclusions,
  insumoGroupAddExclusions,
  insumoGroupRemoveExclusions,
  
  // Create or Move
  insumoGroupCreateOrMove,

  // Elaborados
  toggleInsumoElaborado,
  toggleInsumosElaboradosBulk,
};

