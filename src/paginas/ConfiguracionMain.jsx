/* eslint-disable react-refresh/only-export-components */
/* eslint-disable no-unused-vars */
/* eslint-disable no-empty */
// src/paginas/ConfiguracionMain.jsx
// Shell liviano — la lógica de cada tab vive en su propio componente
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useOrganization } from '@/context/OrganizationContext';
import { useSearchParams } from 'react-router-dom';
import { syncAll, isMaxiConfigured } from '@/servicios/syncService';
import { ensureTodo } from '../servicios/apiAgrupacionesTodo';
import {
  Box, Stack, Typography, Tabs, Tab, Snackbar, Alert,
  CircularProgress, FormControl, InputLabel, Select, MenuItem,
  Button, Grid, Avatar, Chip, Paper, Skeleton, IconButton, Tooltip, Badge,
  Switch, FormControlLabel,
} from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import PublicIcon from '@mui/icons-material/Public';
import BusinessIcon from '@mui/icons-material/Business';
import HistoryIcon from '@mui/icons-material/History';
import GroupsIcon from '@mui/icons-material/Groups';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import CableIcon from '@mui/icons-material/Cable';
import SaveIcon from '@mui/icons-material/Save';
import AddIcon from '@mui/icons-material/Add';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import { useAuth } from '@/context/AuthContext';
import { useActiveBusiness, useBusiness } from '../context/BusinessContext';
import { BusinessesAPI, RecetasAPI, PriceConfigAPI } from '../servicios/apiBusinesses';
import { showConfirm } from '../servicios/appConfirm';
import { BASE } from '../servicios/apiBase';
import { getRedondeoConfig, saveRedondeoConfig } from '../utils/redondeoUtils';
import BusinessCreateModal from '../componentes/BusinessCreateModal';
import BusinessEditModal from '../componentes/BusinessEditModal';
import SyncDialog from '../componentes/SyncDialog';
import OrgDashboard from '../componentes/OrgDashboard';
import BusinessCard from '../componentes/BusinessCard';
import SucursalesSection from '../componentes/SucursalesSection';
import RecetaModal from '../componentes/RecetaModal';
import UploadInsumosModal from '../componentes/UploadInsumosModal';
import UploadArticulosModal from '../componentes/UploadArticulosModal';
import { useAccess } from '@/context/AccessContext';
import { useNormalizarNombres } from '@/hooks/useNormalizarNombres';
// Sub-tabs extraídos
import ConfigArticulosTab from '../componentes/configuracion/ConfigArticulosTab';
import ConfigInsumosTab from '../componentes/configuracion/ConfigInsumosTab';
import ImportarExportarDatos from '../componentes/configuracion/ImportarExportarDatos';
import ConfigHistorialTab from '../componentes/configuracion/ConfigHistorialTab';
import SectoresTab from '../componentes/configuracion/SectoresTab';
import AprobacionesTab from '../componentes/configuracion/AprobacionesTab';
import ConexionesTab from '../componentes/configuracion/ConexionesTab';
import { listarPropuestas } from '@/servicios/apiRecetaProposals';
import { TabPanel, SectionCard } from '../componentes/configuracion/configHelpers';
import EncabezadoPagina from '@/componentes/base/EncabezadoPagina';
import { cargarFuentes } from '@/componentes/ui/temaDiego';
import { sxPagina, sxPestanas, estiloTituloPagina } from '@/componentes/ui/estiloPantalla';
import { ArticuloNuevoModal, InsumoNuevoModal } from '../componentes/configuracion/ABMModals';
import '../css/global.css';
import '../css/theme-layout.css';
import { downwardMenuProps } from '@/utils/menuProps';
import SpotlightTour from '@/componentes/SpotlightTour';
import { usePasosHeader } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia, pasosDelSector, useAbrirGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';

export { getRedondeoConfig, saveRedondeoConfig };

export default function ConfiguracionMain() {
  const { businessId } = useActiveBusiness();
  const { isOwner, isAdmin, puedeVer = () => true } = useAccess() || {};
  // Roles a medida: Conexiones es un permiso propio. Con Conexiones y sin Configuración,
  // la pantalla muestra solo Conexiones.
  const verConexiones = puedeVer('conexiones');
  const soloConexiones = !puedeVer('configuracion') && verConexiones;
  // El admin gestiona el negocio igual que el owner (editar, sucursales, crear
  // sub-negocio/organización) — la única excepción es invitar a otro admin, que
  // se controla aparte en teamController. Borrar un negocio queda exclusivo del
  // owner (irreversible, confirmado explícitamente).
  const puedeGestionarNegocio = isOwner || isAdmin;
  // «Config sin uso» (Diego 15/12/2026): lo que dejó de usarse (importar/exportar a mano, gestión
  // de artículos, ventas e insumos, aviso al crear) sale de la vista de los clientes y queda en
  // una pestaña que solo ven los super usuarios (value 8).
  const { user: usuarioAuth } = useAuth() || {};
  const esSuper = usuarioAuth?.es_superusuario === true;

  // Badge de la pestaña "Aprobaciones" — cuántas propuestas de Staff están
  // pendientes, sin necesidad de entrar a la pestaña para enterarse.
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  useEffect(() => {
    if (!businessId || !puedeGestionarNegocio) return;
    let alive = true;
    listarPropuestas(businessId).then((list) => {
      if (alive) setPendingProposalsCount(list.length);
    }).catch(() => {});
    return () => { alive = false; };
  }, [businessId, puedeGestionarNegocio]);
  const [searchParams, setSearchParams] = useSearchParams();
  const themeColor = 'var(--color-primary, #3b82f6)';
  useEffect(() => { cargarFuentes(); }, []);

  // ── Tabs ──
  // Al cambiar de negocio la pantalla se desmonta un instante (se recargan los permisos)
  // y perdía la pestaña: se recuerda en sessionStorage (por pestaña del navegador).
  const leerPantalla = (clave) => {
    try { const v = Number(sessionStorage.getItem(`lz-config-${clave}`)); return Number.isFinite(v) && v >= 0 ? v : 0; }
    catch { return 0; }
  };
  const tabDesdeParam = (raw) => {
    if (raw === 'conexiones') return 7;
    const t = Number(raw);
    return raw != null && Number.isFinite(t) && t >= 0 && t <= 8 ? t : null;
  };
  const [tab, setTab] = useState(() => {
    const t = tabDesdeParam(searchParams.get('tab'));
    if (t != null) return t;
    // Sin pestaña recordada arranca en General, que es la primera (Diego 15/12/2026)
    let guardada = null;
    try { guardada = sessionStorage.getItem('lz-config-tab'); } catch { /* sin storage */ }
    if (guardada == null) return 2;
    const g = leerPantalla('tab');
    return g <= 8 ? g : 2;
  });
  // Si ya está abierta y llega otro ?tab= (ej. desde un aviso de aprobación o IA), cambia de pestaña
  useEffect(() => {
    const t = tabDesdeParam(searchParams.get('tab'));
    // Sin ?tab= no se toca (Number(null) daba 0 y mandaba siempre a la primera pestaña)
    if (t != null) setTab(t);
  }, [searchParams]);
  useAbrirGuia('ia_cliente', () => { if (!verConexiones) return false; setTab(7); }, verConexiones);
  useAbrirGuia('waitry_conexion', () => { if (!verConexiones) return false; setTab(7); }, verConexiones);
  useEffect(() => {
    try {
      sessionStorage.setItem('lz-config-tab', String(tab));
    } catch { /* sin storage: arranca en la primera pestaña */ }
  }, [tab]);
  // Si la pestaña recordada no existe en este negocio (otro rol), vuelve a la primera
  useEffect(() => {
    if (tab >= 4 && !puedeGestionarNegocio) setTab(2);
    else if (tab === 7 && !verConexiones) setTab(2);
    else if (tab === 8 && !esSuper) setTab(2);
  }, [tab, puedeGestionarNegocio, verConexiones, esSuper]);

  // ── Config global ──
  const [config, setConfig] = useState({
    articulos_costo_ideal: '', insumos_costo_ideal: '',
    compras_alerta_semanas: '', ventas_alerta_dias: '',
    divisa: '', precio_costeo_insumos: 'ultima_compra', costo_con_impuestos: true, redondeo_precios: null,
    desperdicio_global_pct: '',
    notificar_alta_articulo_insumo: true,
  });

  const [configLoading, setConfigLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [snack, setSnack] = useState({ open: false, msg: '', sev: 'success' });

  // ── Normalizar nombres (artículos + insumos, todo el negocio) ──
  const { formato: normalizarFormato, setFormato: setNormalizarFormato, normalizando, normalizar: normalizarNombresBase } = useNormalizarNombres(businessId);

  // ── Modales ABM ──
  const [showNuevoArticulo, setShowNuevoArticulo] = useState(false);
  const [showNuevoInsumo, setShowNuevoInsumo] = useState(false);
  const [showUploadInsumos, setShowUploadInsumos] = useState(false);
  const [showUploadArticulos, setShowUploadArticulos] = useState(false);

  // ── Alertas insumos ──
  const [alertasInsumos, setAlertasInsumos] = useState([]);
  const [alertasLoading, setAlertasLoading] = useState(false);
  const [alertasTotal, setAlertasTotal] = useState(0);
  // Rubros de los insumos usados en recetas (para elegir cuáles no alertan)
  const [alertasRubros, setAlertasRubros] = useState([]);
  const [alertaExpanded, setAlertaExpanded] = useState(null);
  const [recetaModalData, setRecetaModalData] = useState(null);

  // ── Org ──
  const { organization, organizations, allBusinesses } = useOrganization() || {};
  const {
    removeBusinessFromState, loading: businessesLoading,
    activeId, selectBusiness, items, active, refetchBusinesses,
  } = useBusiness() || {};
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState({ open: false, title: '', message: '' });
  const showNotice = (title, message) => setNotice({ open: true, title, message });
  const closeNotice = () => setNotice(s => ({ ...s, open: false }));

  const notify = useCallback((msg, sev = 'success') => {
    setSnack({ open: true, msg, sev });
    setTimeout(() => setSnack(s => ({ ...s, open: false })), 3500);
  }, []);

  // Cambia el nombre real de TODOS los artículos e insumos del negocio al
  // formato elegido — no es reversible con un click, así que pide confirmación
  // explícita (ver useNormalizarNombres). En artículos de MaxiRest queda
  // protegido de la próxima sync (mismo criterio que renombrar uno a mano);
  // en insumos no hace falta ese truco porque la sync de insumos nunca vuelve
  // a tocar el nombre.
  const normalizarNombres = useCallback(async () => {
    try {
      const r = await normalizarNombresBase();
      if (!r) return; // canceló la confirmación
      notify(`Listo — ${r.articulos} artículo(s) y ${r.insumos} insumo(s) actualizados`);
    } catch (e) {
      notify('Error al normalizar: ' + (e.message || e), 'error');
    }
  }, [normalizarNombresBase, notify]);

  // ── Cargar configuración ──
  useEffect(() => {
    if (!businessId) return;
    setConfigLoading(true);
    (async () => {
      try {
        const token = localStorage.getItem('token') || '';
        const res = await fetch(`${BASE}/businesses/${businessId}/config`, {
          headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
        });
        const d = await res.json().catch(() => ({}));
        const cfg = d?.config || {};
        const localRedondeo = getRedondeoConfig(businessId);
        setConfig({
          articulos_costo_ideal: String(cfg.articulos_costo_ideal ?? ''),
          insumos_costo_ideal: String(cfg.insumos_costo_ideal ?? ''),
          compras_alerta_semanas: String(cfg.compras_alerta_semanas ?? ''),
          ventas_alerta_dias: String(cfg.ventas_alerta_dias ?? ''),
          divisa: String(cfg.divisa ?? ''),
          precio_costeo_insumos: cfg.precio_costeo_insumos || 'ultima_compra',
          costo_con_impuestos: cfg.costo_con_impuestos !== false,
          desperdicio_global_pct: String(cfg.desperdicio_global_pct ?? ''),
          // Si DB devuelve null, usar localStorage como fallback
          redondeo_precios: cfg.redondeo_precios ?? localRedondeo?.valor ?? null,
          redondeo_mostrar_modal: cfg.redondeo_mostrar_modal ?? localRedondeo?.mostrarModal ?? true,
          notificar_alta_articulo_insumo: cfg.notificar_alta_articulo_insumo ?? true,
          alertas_rubros_excluidos: Array.isArray(cfg.alertas_rubros_excluidos) ? cfg.alertas_rubros_excluidos.map(String) : [],
        });
        if (cfg.redondeo_precios !== undefined) {
          const local = getRedondeoConfig(businessId);
          // Siempre sincronizar el valor de DB al localStorage,
          // preservando la preferencia de mostrarModal del usuario
          saveRedondeoConfig(businessId, cfg.redondeo_precios, local?.mostrarModal ?? true);
        }
      } catch { /* silencioso */ }
      finally { setConfigLoading(false); }
    })();
  }, [businessId]);

  useEffect(() => {
    const onConfigUpdated = (e) => {
      const { key, value } = e?.detail || {};
      if (key === 'redondeo_precios') {
        setConfig(c => ({ ...c, redondeo_precios: value }));
      }
      if (key === 'redondeo_mostrar_modal') {
        setConfig(c => ({ ...c, redondeo_mostrar_modal: value }));
      }
      if (key === 'notificar_alta_articulo_insumo') {
        setConfig(c => ({ ...c, notificar_alta_articulo_insumo: value }));
      }
    };
    window.addEventListener('config:updated', onConfigUpdated);
    return () => window.removeEventListener('config:updated', onConfigUpdated);
  }, []);

  // ── Undo de costo_ideal desde notificaciones ──
  React.useEffect(() => {
    const onUndo = async (e) => {
      const d = e?.detail;
      if (d?.kind !== 'objetivo_change' || !d?.undo?.configKey) return;
      const { configKey, val } = d.undo;
      if (!['articulos_costo_ideal', 'insumos_costo_ideal'].includes(configKey)) return;
      try {
        await BusinessesAPI.update(businessId, { props: { [configKey]: val ?? null } });
        setConfig(c => ({ ...c, [configKey]: val != null ? String(val) : '' }));
        notify(`Costo ideal restaurado${val != null ? ` a ${val}%` : ' (sin valor)'}`);
      } catch (e) { notify('Error al deshacer: ' + e.message, 'error'); }
    };
    window.addEventListener('ui:undo', onUndo);
    return () => window.removeEventListener('ui:undo', onUndo);
  }, [businessId, notify]);

  useEffect(() => {
    if (tab !== 1 || !businessId) return;
    setAlertasLoading(true);
    RecetasAPI.getAlertas(Number(businessId))
      .then(res => { setAlertasInsumos(res?.insumos || []); setAlertasTotal(res?.total || 0); setAlertasRubros(res?.rubrosEnRecetas || []); })
      .catch(() => setAlertasInsumos([]))
      .finally(() => setAlertasLoading(false));
  }, [tab, businessId]);

  // ── Rubros de insumo que no generan la alerta de compras (se guarda al elegir) ──
  const saveRubrosExcluidos = useCallback(async (lista) => {
    if (!businessId) return;
    const limpia = [...new Set((lista || []).map(String))];
    setConfig(c => ({ ...c, alertas_rubros_excluidos: limpia }));
    setSaving(s => ({ ...s, alertas_rubros_excluidos: true }));
    try {
      await BusinessesAPI.update(businessId, { props: { alertas_rubros_excluidos: limpia } });
      const res = await RecetasAPI.getAlertas(Number(businessId)).catch(() => null);
      if (res) {
        setAlertasInsumos(res.insumos || []);
        setAlertasTotal(res.total || 0);
        setAlertasRubros(res.rubrosEnRecetas || []);
      }
      notify('Rubros sin alerta guardados');
    } catch (e) {
      notify('Error al guardar: ' + (e.message || e), 'error');
    } finally {
      setSaving(s => ({ ...s, alertas_rubros_excluidos: false }));
    }
  }, [businessId, notify]);

  // ── Guardar config ──
  const saveConfig = useCallback(async (key) => {
    if (!businessId) return;
    setSaving(s => ({ ...s, [key]: true }));
    try {
      const token = localStorage.getItem('token') || '';
      const prevRes = await fetch(`${BASE}/businesses/${businessId}/config`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
      }).then(r => r.json()).catch(() => ({}));
      const valAnterior = prevRes?.config?.[key] ?? null;

      await BusinessesAPI.update(businessId, { props: { [key]: Number(config[key]) } });

      // Si es costo_ideal de artículos → limpiar todos los overrides de objetivo
      // para que el global sea el único valor vigente en toda la tabla
      if (key === 'articulos_costo_ideal') {
        await PriceConfigAPI.save(businessId, {
          scope: 'global',
          pisarTodo: true,
        }).catch(e => console.warn('[saveConfig] No se pudieron limpiar overrides:', e.message));
      }
      // Si es costo_ideal de insumos → propagar a todos los insumos elaborados
      // (el porcentajeVenta guardado en cada receta elaborada se actualiza)
      if (key === 'insumos_costo_ideal') {
        const token = localStorage.getItem('token') || '';
        await fetch(`${BASE}/businesses/${businessId}/recetas-elaborados/reset-objetivo`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ porcentajeVenta: Number(config[key]) }),
        }).catch(e => console.warn('[saveConfig] No se pudo propagar objetivo elaborados:', e.message));
      }

      notify('Configuración guardada — objetivo aplicado a todos los artículos');

      if (key === 'articulos_costo_ideal' || key === 'insumos_costo_ideal') {
        const isArticulos = key === 'articulos_costo_ideal';
        window.dispatchEvent(new CustomEvent('ui:action', {
          detail: {
            kind: 'objetivo_change',
            title: `🎯 Costo ideal global ${config[key]}% (${isArticulos ? 'artículos' : 'insumos'})`,
            message: `Objetivo global actualizado${valAnterior != null ? ` (antes: ${valAnterior}%)` : ''}. Todos los overrides limpiados.`,
            createdAt: new Date().toISOString(),
            undoable: true,
            payload: { configKey: key, val: Number(config[key]), valAnterior, businessId },
            undo: { configKey: key, val: valAnterior, businessId },
          },
        }));
      }

      window.dispatchEvent(new CustomEvent('config:updated', { detail: { key, value: Number(config[key]) } }));
    } catch (e) {
      notify('Error al guardar: ' + (e.message || e), 'error');
    } finally {
      setSaving(s => ({ ...s, [key]: false }));
    }
  }, [businessId, config, notify]);

  const handleToggleMostrarModal = useCallback(async (mostrar) => {
    setConfig(c => ({ ...c, redondeo_mostrar_modal: mostrar }));
    try {
      await BusinessesAPI.update(businessId, { props: { redondeo_mostrar_modal: mostrar } });
      saveRedondeoConfig(businessId, config.redondeo_precios, mostrar);
      window.dispatchEvent(new CustomEvent('config:updated', {
        detail: { key: 'redondeo_mostrar_modal', value: mostrar }
      }));
    } catch (e) { notify('Error al guardar preferencia', 'error'); }
  }, [businessId, config.redondeo_precios, notify]);

  const handleToggleNotificarAlta = useCallback(async (activo) => {
    setConfig(c => ({ ...c, notificar_alta_articulo_insumo: activo }));
    try {
      await BusinessesAPI.update(businessId, { props: { notificar_alta_articulo_insumo: activo } });
      window.dispatchEvent(new CustomEvent('config:updated', {
        detail: { key: 'notificar_alta_articulo_insumo', value: activo }
      }));
    } catch (e) { notify('Error al guardar preferencia', 'error'); }
  }, [businessId, notify]);

  const saveConfigCosteo = useCallback(async () => {
    if (!businessId) return;
    setSaving(s => ({ ...s, precio_costeo: true }));
    try {
      const token = localStorage.getItem('token') || '';
      await fetch(`${BASE}/businesses/${businessId}/config-costeo`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ modo: config.precio_costeo_insumos, con_impuestos: config.costo_con_impuestos !== false }),
      });
      notify('Configuración de precio de costeo guardada');
      window.dispatchEvent(new CustomEvent('config:costeo:changed', { detail: { modo: config.precio_costeo_insumos } }));
      window.dispatchEvent(new CustomEvent('config:updated', { detail: { key: 'costo_con_impuestos', value: config.costo_con_impuestos !== false } }));
    } catch (e) {
      notify('Error al guardar: ' + (e.message || e), 'error');
    } finally {
      setSaving(s => ({ ...s, precio_costeo: false }));
    }
  }, [businessId, config.precio_costeo_insumos, config.costo_con_impuestos, notify]);

  const saveRedondeo = useCallback(async () => {
    if (!businessId) return;
    setSaving(s => ({ ...s, redondeo: true }));
    try {
      await BusinessesAPI.update(businessId, {
        props: {
          redondeo_precios: config.redondeo_precios,
          redondeo_mostrar_modal: config.redondeo_mostrar_modal ?? true,
        }
      });
      saveRedondeoConfig(businessId, config.redondeo_precios, config.redondeo_mostrar_modal ?? true);

      // ← agregar estos dos dispatches
      window.dispatchEvent(new CustomEvent('config:updated', {
        detail: { key: 'redondeo_precios', value: config.redondeo_precios }
      }));
      window.dispatchEvent(new CustomEvent('config:updated', {
        detail: { key: 'redondeo_mostrar_modal', value: config.redondeo_mostrar_modal ?? true }
      }));

      notify(config.redondeo_precios ? `Redondeo a $${config.redondeo_precios} guardado` : 'Redondeo desactivado');
    } catch (e) {
      notify('Error al guardar: ' + (e.message || e), 'error');
    } finally {
      setSaving(s => ({ ...s, redondeo: false }));
    }
  }, [businessId, config.redondeo_precios, config.redondeo_mostrar_modal, notify]);

  // ── Equivalencias (abre UploadInsumosModal con tipo) ──
  const abrirEquivalencias = useCallback((tipo) => {
    if (tipo === 'insumos') setShowUploadInsumos(true);
    if (tipo === 'articulos') setShowUploadArticulos(true);
    if (tipo === 'ventas') setShowUploadArticulos(true); // TODO: modal ventas
    if (tipo === 'compras') setShowUploadInsumos(true);  // TODO: modal compras
  }, []);

  // ── Org helpers ──
  const activeBiz = active || null;
  const list = Array.isArray(items) ? items : [];
  // Solo cuentan las organizaciones que realmente se muestran como bloque propio
  // (2+ negocios) — una organización de un solo negocio no se renderiza aparte,
  // así que ese negocio tiene que seguir apareciendo en "Mis locales".
  const orgBizIds = new Set(
    (organizations || []).filter(o => (o.businesses || []).length > 1)
      .flatMap(o => (o.businesses || []).map(b => String(b.id)))
  );
  const outsideOrg = orgBizIds.size > 0 ? list.filter(b => !orgBizIds.has(String(b.id))) : list;

  const onCreateComplete = async (biz) => {
    setShowCreate(false);
    const bizId = Number(biz?.id);
    if (!Number.isFinite(bizId) || bizId <= 0) { await refetchBusinesses?.(); return; }
    await refetchBusinesses?.();
    if (biz.created_from !== 'from_group') {
      try {
        const maxiOk = await isMaxiConfigured(bizId);
        if (maxiOk) {
          showNotice('Sincronizando datos', 'Iniciando sincronización automática…');
          const result = await syncAll(bizId, { onProgress: () => { } });
          if (result?.ok) {
            showNotice('Sincronización completa', 'Artículos e insumos sincronizados correctamente');
            try { await ensureTodo(bizId); } catch { }
          }
        } else {
          showNotice('Negocio creado', 'Configurá las credenciales de Maxi para habilitar la sincronización automática');
        }
      } catch { showNotice('Error', 'No se pudo completar la sincronización automática'); }
    } else {
      showNotice('Sub-negocio creado', `"${biz.name}" fue creado correctamente.`);
    }
    try { window.dispatchEvent(new CustomEvent('business:created', { detail: { id: bizId } })); } catch { }
  };

  const handleDeleteBusiness = async (biz) => {
    const id = biz?.id;
    if (!id) return;
    const name = biz?.name || `#${id}`;
    if (!(await showConfirm(`¿Eliminar el local "${name}"? Esta acción no se puede deshacer.`, { danger: true }))) return;
    try {
      const isActive = Number(activeId) === Number(id);
      await BusinessesAPI.remove(id);
      removeBusinessFromState?.(id);
      if (isActive) {
        const businesses = await BusinessesAPI.listMine();
        if (businesses?.length > 0) {
          await BusinessesAPI.setActive(businesses[0].id);
          window.dispatchEvent(new CustomEvent('business:switched', { detail: { bizId: businesses[0].id } }));
          showNotice('Listo', `Local eliminado. Ahora activo: "${businesses[0].name}"`);
        } else {
          localStorage.removeItem('activeBusinessId');
          await selectBusiness?.(null);
          showNotice('Listo', 'Local eliminado.');
        }
      } else {
        showNotice('Listo', `Local "${name}" eliminado`);
      }
      await refetchBusinesses?.();
      window.dispatchEvent(new CustomEvent('business:deleted', { detail: { id } }));
    } catch (e) {
      showNotice('Error', e?.message || 'No se pudo eliminar el local');
    }
  };

  /* ── Recorrido de Anthony la primera vez (10/11): una frase por pestaña, solo las que se ven. ── */
  const refsTabs = { art: useRef(null), ins: useRef(null), gral: useRef(null), org: useRef(null), con: useRef(null), hist: useRef(null), sect: useRef(null), aprob: useRef(null) };
  const pasosHeaderConfig = usePasosHeader();
  const sectorConfig = useSectorGuia('configuracion');
  const pasosTabs = pasosDelSector([
    { k: 'gral', t: <><b>General</b>: moneda y formato de los nombres.</> },
    { k: 'art', t: <><b>Artículos y ventas</b>: el % de costo ideal de tus recetas, las listas de precios, el redondeo al aplicar aumentos y el aviso cuando dejan de llegar ventas.</> },
    { k: 'ins', t: <><b>Insumos y compras</b>: el costo ideal y el desperdicio de los elaborados, qué precio se usa para costear y las alertas, por ejemplo cuando un insumo pasa semanas sin compra.</> },
    { k: 'org', t: <><b>Organización</b>: tus locales y sucursales.</> },
    ...(puedeGestionarNegocio && verConexiones ? [{ k: 'con', t: <><b>Conexiones</b>: para conectar tu sistema de ventas (MaxiRest) y que los datos lleguen solos.</> }] : []),
    ...(puedeGestionarNegocio ? [
      { k: 'hist', t: <><b>Historial de actividad</b>: quién cambió qué y cuándo (recetas, precios, insumos, equipo).</> },
      { k: 'sect', t: <><b>Sectores</b>: armá sectores como Barra, Cocina o Salón para que cada persona del staff vea solo las recetas de su sector.</> },
      { k: 'aprob', t: <><b>Aprobaciones</b>: los cambios que propone tu staff, como una receta o discontinuar algo. Los aprobás o rechazás desde acá.</> },
    ] : []),
    // Botones del header (Diego 14/11/2026), solo los que se ven.
    ...pasosHeaderConfig,
  ].map((p) => ({ ...p, s: p.s || 'pestanas' })), sectorConfig);
  const recConfig = useRecorrido('configuracion', pasosTabs.length,
    !configLoading && !soloConexiones && !showNuevoArticulo && !showNuevoInsumo && !showUploadInsumos && !showUploadArticulos && !showCreate);
  const pasoTab = pasosTabs[recConfig.paso - 1];

  // ── RENDER ──
  return (
    <Box sx={sxPagina}>
    <Box className="zoom-reset" sx={{ maxWidth: 1400, mx: 'auto', p: { xs: 1.5, md: 3 } }}>

      {/* Estilo de las pantallas nuevas (usuaria 04/12/2026): título Sora, pestañas redondeadas, tarjetas suaves */}
      <EncabezadoPagina titulo="Configuración" bajada="Artículos, insumos, el negocio, las conexiones y quién hace qué." estiloTitulo={estiloTituloPagina} />
      {recConfig.visible && pasoTab && (
        <SpotlightTour key={pasoTab.k} targetRef={pasoTab.ref || refsTabs[pasoTab.k]} pose={recConfig.paso === 1 ? 'presenta' : 'senala'} placement="bottom"
          text={pasoTab.t} {...recConfig.props(recConfig.paso)} />
      )}

      {soloConexiones ? (
        <ConexionesTab businessId={businessId} themeColor={themeColor} />
      ) : configLoading ? (
        <Stack alignItems="center" py={6}>
          <CircularProgress />
          <Typography variant="body2" color="text.secondary" mt={1}>Cargando configuración…</Typography>
        </Stack>
      ) : (
        <>
          <Tabs
            key={puedeGestionarNegocio ? 'full' : 'basic'}
            value={tab}
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            onChange={(_, v) => { setTab(v); setSearchParams({}, { replace: true }); }}
            sx={sxPestanas}
          >
            {/* General va primero (Diego 15/12/2026). Cada pestaña lleva su value fijo: los ?tab= no cambian. */}
            <Tab ref={refsTabs.gral} value={2} icon={<PublicIcon fontSize="small" />} iconPosition="start" label="General" />
            <Tab ref={refsTabs.art} value={0} icon={<RestaurantMenuIcon fontSize="small" />} iconPosition="start" label="Artículos y ventas" />
            <Tab ref={refsTabs.ins} value={1} icon={<ShoppingCartIcon fontSize="small" />} iconPosition="start" label="Insumos y compras" />
            <Tab ref={refsTabs.org} value={3} icon={<BusinessIcon fontSize="small" />} iconPosition="start" label="Organización" />
            {/* Conexiones (kit vinculado sin Drive, Diego 08/11/2026): va al lado de Organización pero
                con value 7, así no cambian los ?tab= de las pestañas que ya existían (4, 5, 6). */}
            {puedeGestionarNegocio && verConexiones && (
              <Tab ref={refsTabs.con} value={7} icon={<CableIcon fontSize="small" />} iconPosition="start" label="Conexiones" />
            )}
            {puedeGestionarNegocio && (
              <Tab ref={refsTabs.hist} value={4} icon={<HistoryIcon fontSize="small" />} iconPosition="start" label="Historial de actividad" />
            )}
            {puedeGestionarNegocio && (
              <Tab ref={refsTabs.sect} value={5} icon={<GroupsIcon fontSize="small" />} iconPosition="start" label="Sectores" />
            )}
            {puedeGestionarNegocio && (
              <Tab
                ref={refsTabs.aprob}
                value={6}
                icon={
                  <Badge badgeContent={pendingProposalsCount} color="warning" max={99}>
                    <FactCheckIcon fontSize="small" />
                  </Badge>
                }
                iconPosition="start"
                label="Aprobaciones"
              />
            )}
            {esSuper && (
              <Tab value={8} icon={<Inventory2OutlinedIcon fontSize="small" />} iconPosition="start" label="Config sin uso" />
            )}
          </Tabs>

          {/* TAB 0 — ARTÍCULOS Y VENTAS */}
          <TabPanel value={tab} index={0}>
            <ConfigArticulosTab
              config={config} setConfig={setConfig}
              saving={saving}
              saveConfig={saveConfig}
              saveRedondeo={saveRedondeo}
              allBusinesses={allBusinesses}
              businessId={businessId}
              onNuevoArticulo={() => setShowNuevoArticulo(true)}
              onUploadArticulos={() => setShowUploadArticulos(true)}
              abrirEquivalencias={abrirEquivalencias}
              themeColor={themeColor}
              mostrarModalRedondeo={config.redondeo_mostrar_modal ?? true}
              onToggleMostrarModal={handleToggleMostrarModal}
            />
          </TabPanel>

          {/* TAB 1 — INSUMOS Y COMPRAS */}
          <TabPanel value={tab} index={1}>
            <ConfigInsumosTab
              config={config} setConfig={setConfig}
              saving={saving}
              saveConfig={saveConfig}
              saveConfigCosteo={saveConfigCosteo}
              businessId={businessId}
              allBusinesses={allBusinesses}
              alertasInsumos={alertasInsumos}
              alertasLoading={alertasLoading}
              alertasTotal={alertasTotal}
              alertaExpanded={alertaExpanded}
              setAlertaExpanded={setAlertaExpanded}
              setAlertasLoading={setAlertasLoading}
              setAlertasInsumos={setAlertasInsumos}
              setAlertasTotal={setAlertasTotal}
              alertasRubros={alertasRubros}
              setAlertasRubros={setAlertasRubros}
              saveRubrosExcluidos={saveRubrosExcluidos}
              onNuevoInsumo={() => setShowNuevoInsumo(true)}
              onUploadInsumos={() => setShowUploadInsumos(true)}
              onOpenReceta={rec => setRecetaModalData({ id: rec.articleId, nombre: rec.nombre })}
              abrirEquivalencias={abrirEquivalencias}
              RecetasAPI={RecetasAPI}
              themeColor={themeColor}
            />
          </TabPanel>

          {/* TAB 2 — GENERAL */}
          <TabPanel value={tab} index={2}>
            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard icon={<PublicIcon />} title="Moneda del negocio" accent>
                  <Stack spacing={2}>
                    <Typography variant="body2" color="text.secondary">
                      Define la moneda principal de este negocio. Impacta en precios, reportes y cálculos.
                    </Typography>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <FormControl size="small" sx={{ width: 200 }}>
                        <InputLabel>Moneda</InputLabel>
                        <Select MenuProps={downwardMenuProps()} value={config.divisa || ''} label="Moneda"
                          onChange={e => setConfig(c => ({ ...c, divisa: e.target.value }))}>
                          {[
                            { code: 'ARS', label: 'ARS — Peso argentino' },
                            { code: 'USD', label: 'USD — Dólar' },
                            { code: 'EUR', label: 'EUR — Euro' },
                            { code: 'BRL', label: 'BRL — Real brasileño' },
                            { code: 'CLP', label: 'CLP — Peso chileno' },
                            { code: 'PEN', label: 'PEN — Sol peruano' },
                            { code: 'UYU', label: 'UYU — Peso uruguayo' },
                            { code: 'MXN', label: 'MXN — Peso mexicano' },
                            { code: 'COP', label: 'COP — Peso colombiano' },
                          ].map(({ code, label }) => (
                            <MenuItem key={code} value={code}>{label}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      <Button variant="contained" size="small"
                        startIcon={saving.divisa ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
                        disabled={!!saving.divisa}
                        onClick={async () => {
                          if (!config.divisa) return;
                          setSaving(s => ({ ...s, divisa: true }));
                          try {
                            await BusinessesAPI.update(businessId, { props: { divisa: config.divisa } });
                            window.dispatchEvent(new CustomEvent('config:divisa:changed', { detail: { divisa: config.divisa, businessId } }));
                            notify('Moneda guardada');
                          } catch (e) {
                            notify('Error: ' + (e.message || e), 'error');
                          } finally {
                            setSaving(s => ({ ...s, divisa: false }));
                          }
                        }}
                        sx={{ bgcolor: themeColor, '&:hover': { filter: 'brightness(0.9)', bgcolor: themeColor } }}>
                        {saving.divisa ? 'Guardando…' : 'Guardar'}
                      </Button>
                    </Stack>
                  </Stack>
                </SectionCard>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard icon={<TuneIcon />} title="Normalizar nombres">
                  <Stack spacing={2}>
                    <Typography variant="body2" color="text.secondary">
                      Pasa el nombre de <b>todos</b> los artículos, insumos, rubros y subrubros de este negocio
                      al formato elegido (por ejemplo, si tenés algunos en MAYÚSCULA y otros mezclados). En lo
                      que viene de MaxiRest, el cambio queda protegido: la próxima sincronización no lo va a pisar.
                    </Typography>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <FormControl size="small" sx={{ width: 240 }}>
                        <InputLabel>Formato</InputLabel>
                        <Select MenuProps={downwardMenuProps()} value={normalizarFormato} label="Formato"
                          onChange={e => setNormalizarFormato(e.target.value)}>
                          <MenuItem value="titulo">Título (Primera mayúscula)</MenuItem>
                          <MenuItem value="mayuscula">MAYÚSCULA</MenuItem>
                        </Select>
                      </FormControl>
                      <Button variant="contained" size="small"
                        startIcon={normalizando ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
                        disabled={normalizando}
                        onClick={normalizarNombres}
                        sx={{ bgcolor: themeColor, '&:hover': { filter: 'brightness(0.9)', bgcolor: themeColor } }}>
                        {normalizando ? 'Normalizando…' : 'Normalizar ahora'}
                      </Button>
                    </Stack>
                  </Stack>
                </SectionCard>
              </Grid>

            </Grid>
          </TabPanel>

          {/* TAB 3 — ORGANIZACIÓN */}
          <TabPanel value={tab} index={3}>
            {(() => {
              const me = (() => { try { return JSON.parse(localStorage.getItem('user') || 'null') || {}; } catch { return {}; } })();
              const meName = [me?.firstName, me?.lastName].filter(Boolean).join(' ') || me?.name || 'Usuario';
              const userInitials = meName.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
              const orgBizIds = new Set(
                (organizations || []).filter(o => (o.businesses || []).length > 1)
                  .flatMap(o => (o.businesses || []).map(b => String(b.id)))
              );
              const outsideOrg = orgBizIds.size > 0
                ? (items || []).filter(b => !orgBizIds.has(String(b.id)))
                : (items || []);

              return (
                <Box sx={{ maxWidth: 900, mx: 'auto' }}>
                  {isOwner && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                      <button
                        onClick={() => setShowCreate(true)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 6,
                          padding: '10px 18px', borderRadius: 10, border: 'none',
                          background: 'var(--color-primary, #3b82f6)',
                          color: '#fff', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                        }}>
                        + Nuevo negocio
                      </button>
                    </div>
                  )}

                  {/* ── La organización del NEGOCIO ACTIVO con sus negocios (tablero #101, 17/11/2026).
                      Antes se dibujaban todas las del usuario: con Negocio DEMO activo aparecía
                      CONTENEDORES con sus QR, y un super usuario con soporte veía las de cada cliente.
                      Las demás se eligen desde el selector de negocios. ── */}
                  {(organizations || []).filter(o => (o.businesses || []).length > 1 && organization?.id != null && o.id === organization.id).map((org) => (
                    <Paper key={org.id} variant="outlined" sx={{ borderRadius: 2, mb: 3, overflow: 'hidden' }}>
                      <Stack direction="row" alignItems="center" spacing={1}
                        sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <BusinessIcon sx={{ color: themeColor, fontSize: 18 }} />
                        <Typography variant="subtitle2" fontWeight={700}>
                          Mi organización — {org.name || 'Sin nombre'}
                        </Typography>
                        {organization?.id === org.id && (
                          <Chip size="small" label="Activa" color="success" variant="outlined"
                            sx={{ height: 18, fontSize: '0.62rem' }} />
                        )}
                      </Stack>
                      <Box sx={{ p: 2 }}>
                        <OrgDashboard compact org={org} onSelectBusiness={async (biz) => {
                          try { await selectBusiness?.(biz.id); } catch { }
                        }} />
                      </Box>
                    </Paper>
                  ))}

                  {/* ── Mis locales (fuera de org) ── */}
                  {!(outsideOrg.length === 0 && orgBizIds.size > 0) && (
                    <Paper variant="outlined" sx={{ borderRadius: 2, mb: 3, overflow: 'hidden' }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between"
                        sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <BusinessIcon sx={{ color: themeColor, fontSize: 18 }} />
                          <Typography variant="subtitle2" fontWeight={700}>Mis locales</Typography>
                          {outsideOrg.length > 0 && (
                            <Chip size="small" label={outsideOrg.length}
                              sx={{ fontSize: '0.65rem', height: 18, bgcolor: `${themeColor}18`, color: themeColor, fontWeight: 700 }} />
                          )}
                        </Stack>
                      </Stack>
                      <Box sx={{ p: 2 }}>
                        {businessesLoading ? (
                          <Stack spacing={1.5}>{[1, 2].map(n => <Skeleton key={n} variant="rounded" height={80} />)}</Stack>
                        ) : outsideOrg.length === 0 ? (
                          <Box sx={{ border: '1px dashed #e5e7eb', borderRadius: 2, p: 3, textAlign: 'center' }}>
                            <Typography variant="body2" color="text.secondary">Aún no tenés locales. Creá el primero.</Typography>
                          </Box>
                        ) : (
                          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: '1fr' }}>
                            {outsideOrg.map(biz => (
                              <BusinessCard key={biz.id} biz={biz} activeId={activeId}
                                onSetActive={async (id) => { await selectBusiness?.(id); }}
                                onEdit={puedeGestionarNegocio ? setEditing : null}
                                onDelete={isOwner ? handleDeleteBusiness : null}
                                canEdit={puedeGestionarNegocio}
                                showNotice={(msg) => showNotice('Aviso', msg)} />
                            ))}
                          </Box>
                        )}
                      </Box>
                    </Paper>
                  )}

                  {/* ── Sucursales ── */}
                  {activeId && puedeGestionarNegocio && (
                    <Paper variant="outlined" sx={{ borderRadius: 2, mb: 3, overflow: 'hidden' }}>
                      <Stack direction="row" alignItems="center" spacing={1}
                        sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <BusinessIcon sx={{ color: themeColor, fontSize: 18 }} />
                        <Typography variant="subtitle2" fontWeight={700}>
                          Sucursales
                          {active?.name && (
                            <Typography component="span" variant="caption" color="text.secondary" ml={0.75}>
                              de {active.name}
                            </Typography>
                          )}
                        </Typography>
                      </Stack>
                      <Box sx={{ p: 2 }}>
                        <SucursalesSection />
                      </Box>
                    </Paper>
                  )}

                </Box>
              );
            })()}
          </TabPanel>

          {/* TAB 7 — CONEXIONES (owner/admin): PC vinculadas y descarga del kit */}
          {puedeGestionarNegocio && verConexiones && (
            <TabPanel value={tab} index={7}>
              <ConexionesTab businessId={businessId} themeColor={themeColor} />
            </TabPanel>
          )}

          {/* TAB 4 — HISTORIAL DE ACTIVIDAD (owner/admin) */}
          {puedeGestionarNegocio && (
            <TabPanel value={tab} index={4}>
              <ConfigHistorialTab businessId={businessId} />
            </TabPanel>
          )}

          {/* TAB 5 — SECTORES (owner/admin) — Vista Operación */}
          {puedeGestionarNegocio && (
            <TabPanel value={tab} index={5}>
              <SectoresTab businessId={businessId} themeColor={themeColor} />
            </TabPanel>
          )}

          {/* TAB 6 — APROBACIONES (owner/admin) — Vista Operación, Fase 3 */}
          {puedeGestionarNegocio && (
            <TabPanel value={tab} index={6}>
              <AprobacionesTab
                businessId={businessId}
                onCountChange={setPendingProposalsCount}
                onAbrirReceta={(p) => {
                  const esElaborado = !!p.insumo_id;
                  const id = esElaborado ? p.insumo_id : p.article_id;
                  if (!id) return;
                  const nombre = p.payload_after?.nombre || p.receta_nombre_actual
                    || p.insumo_nombre || p.articulo_nombre || '';
                  setRecetaModalData({ id, nombre, esElaborado, sinReceta: !!p.sinReceta });
                }}
              />
            </TabPanel>
          )}
          {/* TAB 8 — CONFIG SIN USO (solo super usuarios, Diego 15/12/2026) */}
          {esSuper && (
            <TabPanel value={tab} index={8}>
              <Alert severity="info" sx={{ mb: 2.5 }}>
                Solo la ven los super usuarios. Es lo que los clientes ya no usan (los datos llegan solos del kit o del POS); queda acá por si hace falta subir o bajar algo puntual.
              </Alert>
              <Typography sx={{ fontFamily: 'Sora, sans-serif', fontWeight: 700, fontSize: '1.1rem', mb: 1.5 }}>Artículos y ventas</Typography>
              <ImportarExportarDatos tipo="ventas" businessId={businessId} themeColor={themeColor} />
              <ConfigArticulosTab
                sinUso
                config={config} setConfig={setConfig}
                saving={saving}
                saveConfig={saveConfig}
                saveRedondeo={saveRedondeo}
                allBusinesses={allBusinesses}
                businessId={businessId}
                onNuevoArticulo={() => setShowNuevoArticulo(true)}
                onUploadArticulos={() => setShowUploadArticulos(true)}
                abrirEquivalencias={abrirEquivalencias}
                themeColor={themeColor}
                mostrarModalRedondeo={config.redondeo_mostrar_modal ?? true}
                onToggleMostrarModal={handleToggleMostrarModal}
              />
              <Typography sx={{ fontFamily: 'Sora, sans-serif', fontWeight: 700, fontSize: '1.1rem', mt: 5, mb: 1.5 }}>Insumos y compras</Typography>
              <ImportarExportarDatos tipo="compras" businessId={businessId} themeColor={themeColor} />
              <ConfigInsumosTab
                sinUso
                config={config} setConfig={setConfig}
                saving={saving}
                saveConfig={saveConfig}
                saveConfigCosteo={saveConfigCosteo}
                businessId={businessId}
                allBusinesses={allBusinesses}
                alertasInsumos={alertasInsumos}
                alertasLoading={alertasLoading}
                alertasTotal={alertasTotal}
                alertaExpanded={alertaExpanded}
                setAlertaExpanded={setAlertaExpanded}
                setAlertasLoading={setAlertasLoading}
                setAlertasInsumos={setAlertasInsumos}
                setAlertasTotal={setAlertasTotal}
                alertasRubros={alertasRubros}
                setAlertasRubros={setAlertasRubros}
                saveRubrosExcluidos={saveRubrosExcluidos}
                onNuevoInsumo={() => setShowNuevoInsumo(true)}
                onUploadInsumos={() => setShowUploadInsumos(true)}
                onOpenReceta={rec => setRecetaModalData({ id: rec.articleId, nombre: rec.nombre })}
                abrirEquivalencias={abrirEquivalencias}
                RecetasAPI={RecetasAPI}
                themeColor={themeColor}
              />
              <Typography sx={{ fontFamily: 'Sora, sans-serif', fontWeight: 700, fontSize: '1.1rem', mt: 5, mb: 1.5 }}>General</Typography>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <SectionCard icon={<NotificationsActiveIcon />} title="Notificaciones" accent>
                    <Stack spacing={1}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={config.notificar_alta_articulo_insumo ?? true}
                            onChange={e => handleToggleNotificarAlta(e.target.checked)}
                          />
                        }
                        label="Avisar al crear un artículo o insumo"
                      />
                      <Typography variant="body2" color="text.secondary">
                        Muestra una notificación con la opción de "Ir al artículo/insumo" apenas lo das de alta manualmente.
                      </Typography>
                    </Stack>
                  </SectionCard>
                </Grid>
              </Grid>
            </TabPanel>
          )}
        </>
      )}

      {/* ── Snackbar ── */}
      <Snackbar open={snack.open} autoHideDuration={3500}
        onClose={() => setSnack(s => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack.sev} onClose={() => setSnack(s => ({ ...s, open: false }))}
          sx={{ width: '100%' }}>
          {snack.msg}
        </Alert>
      </Snackbar>

      {/* ── Modales ── */}
      <BusinessCreateModal open={showCreate} onClose={() => setShowCreate(false)} onCreateComplete={onCreateComplete} />
      <BusinessEditModal
        open={!!editing} business={editing}
        onClose={() => setEditing(null)}
        onSaved={async () => {
          setEditing(null);
          await refetchBusinesses?.();
          try { window.dispatchEvent(new Event('business:updated')); } catch { }
        }}
      />
      <SyncDialog open={notice.open} title={notice.title} message={notice.message} onClose={closeNotice} />

      <UploadInsumosModal
        open={showUploadInsumos}
        onClose={() => setShowUploadInsumos(false)}
        businessId={businessId}
        tipo="insumos"
        onSuccess={() => { setShowUploadInsumos(false); notify('Insumos importados correctamente'); }}
      />

      <UploadArticulosModal
        open={showUploadArticulos}
        onClose={() => setShowUploadArticulos(false)}
        businessId={businessId}
        onSuccess={() => { notify('Importación completada'); window.dispatchEvent(new CustomEvent('articulos:updated')); }}
      />

      <InsumoNuevoModal
        open={showNuevoInsumo}
        onClose={() => setShowNuevoInsumo(false)}
        businessId={businessId}
        onCreated={ins => { notify(`Insumo "${ins.nombre}" creado — SKU: ${ins.codigo_maxi}`); window.dispatchEvent(new CustomEvent('insumos:updated')); }}
      />

      <ArticuloNuevoModal
        open={showNuevoArticulo}
        onClose={() => setShowNuevoArticulo(false)}
        businessId={businessId}
        onCreated={art => {
          notify(`Artículo "${art.name}" creado con SKU provisorio`);
          window.dispatchEvent(new CustomEvent('articulos:updated'));
          // También business:synced: es lo único que invalida el árbol/agrupaciones
          // cacheados con React Query en ArticulosMain — sin esto, un alta hecha desde
          // acá no aparecía agrupada hasta recargar la página.
          window.dispatchEvent(new Event('business:synced'));
        }}
      />

      {recetaModalData && (
        <RecetaModal
          open={true}
          onClose={() => setRecetaModalData(null)}
          articulo={recetaModalData}
          businessId={businessId}
          activeBizId={businessId}
          recetasElaborados={{}}
          onSaved={() => setRecetaModalData(null)}
          {...(recetaModalData.esElaborado ? {
            modoInsumo: true,
            saltarSelector: true,
            // Insumo comprado (sin receta propia): abre en Compras, como desde el resto de la app.
            initialTab: recetaModalData.sinReceta ? 'compras' : 'receta',
            getRecetaUrl: `${BASE}/businesses/${businessId}/insumos/${recetaModalData.id}/receta`,
            saveRecetaUrl: `${BASE}/businesses/${businessId}/insumos/${recetaModalData.id}/receta`,
          } : {})}
        />
      )}
    </Box>
    </Box>
  );
}