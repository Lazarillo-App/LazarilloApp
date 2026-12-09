/* eslint-disable no-empty */
/* eslint-disable react-refresh/only-export-components */
// src/context/AccessContext.jsx
//
// Provee al frontend la lista de negocios accesibles y el rol efectivo
// del usuario en cada uno. Reemplaza la lectura de `user.role` legacy.
//
// Uso típico:
//   const { businessesAccessibles, currentRole, canDo } = useAccess();
//   if (canDo('manage_team')) { ... }

import React, {
  createContext, useCallback, useContext,
  useEffect, useMemo, useRef, useState,
} from 'react';

import { useAuth } from './AuthContext';
import { useBusiness } from './BusinessContext';
import { MeAPI } from '../servicios/apiMe';
import { setVistaPrevia } from '../servicios/vistaPrevia';
import { invalidateHttpCache } from '../servicios/apiBusinesses';
import { queryClient } from '../lib/reactQueryClient';
import { esOculto } from '@/gestion/ocultosRol';

const AccessCtx = createContext(null);
const SIN_PERMISOS = Object.freeze({});

export const useAccess = () => useContext(AccessCtx);

// Matriz mínima de permisos por rol. Se puede expandir sin tocar el resto del front.
const PERMISSIONS = {
  owner: new Set([
    'manage_team', 'invite_admin', 'invite_staff',
    'create_business', 'update_organization', 'delete_business',
    'manage_articles', 'manage_insumos', 'manage_recetas', 'manage_agrupaciones',
    'manage_listas', 'view_sales', 'view_purchases', 'view_audit',
    'manage_branches', 'manage_settings',
  ]),
  admin: new Set([
    'manage_team', 'invite_staff', 'invite_admin',
    'manage_articles', 'manage_insumos', 'manage_recetas', 'manage_agrupaciones',
    'manage_listas', 'view_sales', 'view_purchases', 'view_audit',
    'manage_branches', 'manage_settings',
  ]),
  staff: new Set([
    'view_sales', 'view_purchases',
    'manage_articles', 'manage_insumos',  // configurable, por ahora amplio
  ]),
};

export function AccessProvider({ children }) {
  const { isLogged, booting } = useAuth();
  const { activeId, activeBusinessId } = useBusiness() || {};

  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState(null);

  // Carga inicial de /me/access
  const refetch = useCallback(async () => {
    if (!isLogged) { setData(null); return; }
    setLoading(true); setError(null);
    try {
      const res = await MeAPI.getAccess();
      setData(res || null);
    } catch (e) {
      console.error('[AccessContext] error:', e);
      setError(e?.message || 'error_loading_access');
    } finally {
      setLoading(false);
    }
  }, [isLogged]);

  useEffect(() => {
    if (booting) return;
    refetch();
  }, [booting, isLogged, refetch]);

  // Refrescar cuando cambia el negocio activo o pasan eventos relevantes
  useEffect(() => {
    const onRefresh = () => refetch();
    window.addEventListener('business:switched', onRefresh);
    window.addEventListener('business:created',  onRefresh);
    window.addEventListener('business:deleted',  onRefresh);
    window.addEventListener('team:changed',      onRefresh);
    return () => {
      window.removeEventListener('business:switched', onRefresh);
      window.removeEventListener('business:created',  onRefresh);
      window.removeEventListener('business:deleted',  onRefresh);
      window.removeEventListener('team:changed',      onRefresh);
    };
  }, [refetch]);

  // Limpiar al logout
  useEffect(() => {
    const onLogout = () => setData(null);
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  // ─── derivados ───
  const businesses = data?.businesses || [];
  const currentBizId = Number(activeId || activeBusinessId || data?.active_business_id || 0);

  const currentBusiness = useMemo(
    () => businesses.find(b => Number(b.id) === currentBizId) || null,
    [businesses, currentBizId]
  );

  // "Ver como" (solo el dueño): { id, nombre, rol: 'admin'|'staff', permisos }. No se guarda:
  // se apaga al recargar o al cambiar de negocio.
  const [verComo, setVerComoState] = useState(null);
  const rolReal = currentBusiness?.role || null;
  const verComoActivo = rolReal === 'owner' && verComo ? verComo : null;
  const asignacionVista = useRef(null);
  const setVerComo = useCallback((v) => {
    // Primero el header (X-Ver-Como) y después el estado: lo que se pida de nuevo ya sale bien.
    setVistaPrevia(!!v, v?.assignmentId || null);
    // Con una persona los datos cambian (sus sectores): se descarta lo cacheado al entrar o salir.
    if ((asignacionVista.current || null) !== (v?.assignmentId || null)) {
      asignacionVista.current = v?.assignmentId || null;
      invalidateHttpCache();
      try { queryClient.invalidateQueries(); } catch { /* sin react-query */ }
    }
    setVerComoState(v);
  }, []);
  useEffect(() => {
    const salir = () => { setVerComoState(null); setVistaPrevia(false); asignacionVista.current = null; };
    window.addEventListener('business:switched', salir);
    window.addEventListener('auth:logout', salir);
    return () => { window.removeEventListener('business:switched', salir); window.removeEventListener('auth:logout', salir); };
  }, []);
  useEffect(() => { if (verComo && rolReal !== 'owner') { setVerComoState(null); setVistaPrevia(false); } }, [verComo, rolReal]);

  const currentRole = verComoActivo ? verComoActivo.rol : rolReal;     // 'owner' | 'admin' | 'staff' | null
  const currentAlias = currentBusiness?.alias || null;

  // Rol MÁS ALTO entre todos los negocios accesibles (owner > admin > staff).
  // Se usa para vistas globales como el Perfil, que no deben cambiar según el negocio activo.
  const highestRole = useMemo(() => {
    const rank = { owner: 3, admin: 2, staff: 1 };
    let best = null, bestRank = 0;
    for (const b of businesses) {
      const r = b?.role;
      if (r && rank[r] > bestRank) { best = r; bestRank = rank[r]; }
    }
    return best; // 'owner' | 'admin' | 'staff' | null
  }, [businesses]);

  const canDo = useCallback((permission) => {
    const set = PERMISSIONS[currentRole];
    if (!set) return false;
    return set.has(permission);
  }, [currentRole]);

  // Rol a medida del negocio activo (solo admins). null = sin límites.
  const permisos = verComoActivo ? (verComoActivo.permisos || null) : (currentBusiness?.permisos || null);
  const puedeVer = useCallback((seccion, modo = 'ver') => {
    if (!permisos) return true;
    const m = permisos.secciones?.[seccion];
    if (!m) return false;
    return modo === 'ver' || m === 'editar';
  }, [permisos]);
  const oculto = useCallback((clave) => !!permisos && esOculto(permisos.ocultos, clave), [permisos]);

  const isOwner = currentRole === 'owner';
  const isAdmin = currentRole === 'admin';
  const isStaff = currentRole === 'staff';
  // Jefe de cocina: subrol de Staff (Diego 11/11/2026). Ve precios y % de costo y da el OK a su equipo.
  // Con «Ver como › Jefe de cocina» el dueño ve la vista del jefe (Diego 11/11/2026).
  // Permisos de Staff (Diego 11/11/2026): por defecto restringidos; el dueño los habilita por subrol
  // en Roles. Clave → ¿lo puede este staff? (admin/dueño siempre true). Ver como usa los del rol elegido.
  const staffPermisos = (verComoActivo ? verComoActivo.permisosStaff : currentBusiness?.staffPermisos) || SIN_PERMISOS;
  const staffPuede = useCallback((clave) => !isStaff || !!staffPermisos[clave], [isStaff, staffPermisos]);
  // Jefe: el subrol que da el OK a los cambios de su equipo (ej. Jefe de cocina).
  const isJefe = isStaff && !!staffPermisos.aprobar_equipo;
  // Es estación fija de cocina (compu de cocina en vivo, sin precios ni edición de tareas).
  const esPantallaCocina = isStaff && !!staffPermisos.es_pantalla_cocina;
  // Es de cocina: dueño/admin siempre; el staff con «Es de cocina», «Estación cocina» o que sea jefe.
  const esCocina = !isStaff || !!staffPermisos.es_cocina || esPantallaCocina || isJefe;
  // Montos en plata (costos, precios, totales): dueño y admin siempre; el staff solo con
  // «Ver el precio de venta» (ej. jefe de cocina). Usuaria 10/11: el staff común no ve plata.
  const veMontos = !isStaff || !!staffPermisos.ver_precio;
  const subrolNombre = isStaff ? (verComoActivo ? verComoActivo.subrol || null : currentBusiness?.subrol || null) : null;

  // Setear negocio activo en backend + disparar evento
  const switchToBusiness = useCallback(async (bizId) => {
    await MeAPI.setActiveBusiness(Number(bizId));
    try {
      window.dispatchEvent(new CustomEvent('business:switched', { detail: { id: Number(bizId) } }));
    } catch {}
    return bizId;
  }, []);

  const value = useMemo(() => ({
    loading,
    error,
    refetch,
    user: data?.user || null,
    businesses,
    organizations: data?.organizations || [],
    activeBusinessId: data?.active_business_id ?? null,
    suggestedActiveBusinessId: data?.suggested_active_business_id ?? null,
    needsSelector: !!data?.needs_selector,
    currentBusiness,
    currentRole,
    highestRole,
    currentAlias,
    canDo,
    isOwner,
    isAdmin,
    isStaff,
    isJefe,
    esCocina,
    esPantallaCocina,
    veMontos,
    staffPuede,
    subrolNombre,
    switchToBusiness,
    permisos,
    puedeVer,
    oculto,
    rolReal,
    verComo: verComoActivo,
    setVerComo,
  }), [
    loading, error, refetch, data,
    businesses, currentBusiness, currentRole, highestRole, currentAlias,
    canDo, isOwner, isAdmin, isStaff, isJefe, esCocina, esPantallaCocina, staffPuede, subrolNombre, switchToBusiness,
    permisos, puedeVer, oculto, rolReal, verComoActivo, setVerComo,
  ]);

  return <AccessCtx.Provider value={value}>{children}</AccessCtx.Provider>;
}