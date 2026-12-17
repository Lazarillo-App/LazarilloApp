/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
// src/componentes/RecetaModal/index.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Modal principal de receta/promoción. Antes vivía como un único archivo de
// ~6300 líneas (RecetaModal.jsx); se separó en esta carpeta por responsabilidad:
//  - helpers.js       → constantes y funciones puras (unidades, formato, orden)
//  - calcCosto.js     → cálculo de costo de un ítem (única fuente de verdad,
//                       usada acá y en ItemRow — antes estaba duplicada en ambos)
//  - useFotoUploadQR  → hook de subida de fotos por QR (compartido por los
//                       modales de notas, antes duplicado)
//  - un archivo por subcomponente (ItemRow, NotasModal, TabMermaInsumo, etc.)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';
import {
  Modal, Box, Typography, TextField, Button, IconButton,
  Alert, CircularProgress, Divider, Chip, Tooltip,
  InputAdornment, Select, MenuItem, FormControl,
  Checkbox, Stack, Dialog, DialogTitle, DialogContent,
  DialogActions, DialogContentText,
  ToggleButton, ToggleButtonGroup, Slider, Popover, InputBase,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RemoveIcon from '@mui/icons-material/Remove';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import VisibilityIcon from '@mui/icons-material/Visibility';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import SaveIcon from '@mui/icons-material/Save';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import ImageIcon from '@mui/icons-material/Image';
import SortIcon from '@mui/icons-material/Sort';
import {
  insumosList,
  insumoGet,
  insumoEquivalenciasList,
  insumoMermasList,
  insumoUpdate,
  insumoUsoList,
} from '@/servicios/apiInsumos';
import { BASE } from '@/servicios/apiBase';
import { useConfig } from '@/context/ConfigContext';
import { useOrganization } from '@/context/OrganizationContext';
import ExcluirListasModal from '../ExcluirListasModal';
import { createOrMoveAgrupacion } from '@/servicios/apiAgrupaciones';
import { PromocionesAPI, BusinessesAPI } from '@/servicios/apiBusinesses';
import { sanitizeDecimal, parseDecimal } from '@/utils/decimales';
import PanelGemelos from './PanelGemelos';
import BloqueRendimiento from './BloqueRendimiento';
import DescripcionArticulo from './DescripcionArticulo';
import { aplicarRedondeo } from '@/utils/redondeoUtils';
import { mapConLimite } from '@/utils/mapConLimite';

import { PRIMARY, ON_PRIMARY, canonicalUnit, normalizarUnidadGuardada, resolverUnidadConEquivalencia, ordenarInsumosBusqueda, fmt, colorForList, opcionesUnidadItem, unidadesValidasElaborado } from './helpers';
import { calcCostoUnitarioItem } from './calcCosto';
import FilaResultadoInsumo from './FilaResultadoInsumo';
import NotasModal from './NotasModal';
import EditorFotoModal from './EditorFotoModal';
import VistaPreviaFotoModal from './VistaPreviaFotoModal';
import VistaCocinaModal from './VistaCocinaModal';
import ItemRow from './ItemRow';
import PieCostos from './PieCostos';
import { BotonesReceta, RecorridoReceta, DialogosReceta, usePasosReceta } from './AccionesReceta';
import ModalReemplazarInsumo from './ModalReemplazarInsumo';
import TabMermaInsumo from './TabMermaInsumo';
import CostoPreferidoSelector from './CostoPreferidoSelector';
import TabComprasInsumo from './TabComprasInsumo';
import { RankingChip } from '../ComprasMiniDetalleModal';
import { useRankingPorGasto } from '@/hooks/useRankingPorGasto';
import TabEquivalenciasInsumo from './TabEquivalenciasInsumo';
import TabFichaInsumo from './TabFichaInsumo';
import TabUsoInsumo from './TabUsoInsumo';
import SelectorInsumo from './SelectorInsumo';
import { useAccess } from '@/context/AccessContext';
import { marcarARevision } from '@/servicios/apiRecetaProposals';
import { showAlert } from '@/servicios/appAlert';
import SelectorRevisor from '../SelectorRevisor';
import { downwardMenuProps } from '@/utils/menuProps';
import EditarItemModal from '@/componentes/EditarItemModal';
import AvisoPosArticulo from './AvisoPosArticulo';
import CopiarLinkArticulo from '@/componentes/CopiarLinkArticulo';
import { codigoPosArticulo } from '@/utils/codigoArticulo';
import { showConfirm } from '@/servicios/appConfirm';
import useCelular from '@/componentes/base/useCelular';
import AgregarIngredienteCelular from './AgregarIngredienteCelular';
import RecetaConsultaCelular from './RecetaConsultaCelular';
import ComprasInsumoCelular from './ComprasInsumoCelular';
import RecetaServicio from './RecetaServicio';
import { coincidePalabras } from '@/utils/buscarTexto';

/* ════════════════════════════════════════
   MODAL PRINCIPAL
════════════════════════════════════════ */
export default function RecetaModal({
  open, onClose, articulo, businessId, onSaved: onSavedProp, costoObjetivoExterno,
  insumosBizId = null,
  recetasElaborados = {},
  esElaborado = false,
  esPromo = false,
  modoPromoNueva = false,
  getRecetaUrl = null,
  saveRecetaUrl = null,
  calcPrecioPorLista = null,
  onPriceConfigSave = null,
  onNavigate = null,
  canNavigate = { prev: false, next: false },
  // ⓘ del encabezado: abre la ficha del artículo («Editar artículo») encima del modal (Diego 12/11/2026).
  onVerFicha = null,
  // Pestaña FICHA del artículo (Diego 19/11/2026, igual que en insumos): las props de
  // EditarItemModal (items, todos, rubros, listas, agrupaciones, onGuardar, onBorrar…).
  // Sin esto el artículo no tiene pestañas y la ⓘ abre la ficha aparte, como antes.
  fichaArticulo = null,
  // "Top por gasto" dentro de la pestaña Compras (solo modoInsumo): saltar a
  // otro insumo sin cerrar el modal. Recibe la fila del ranking {id, nombre, unidad_med}.
  onSaltarAInsumo = null,
  priceConfig = { byArticle: {}, byRubro: {}, byAgrupacion: {} },
  allArticulos = [],
  promoIds = new Set(),
  promoGroupIds = new Set(),   // artículos que VIVEN en la agrupación Promociones (movidos antes del 11/11)
  priceLists = [],
  priceListsByList = {},
  // Nuevo precio tal como lo ve la tabla en este momento (lo recién tipeado o lo guardado).
  // priceListsByList se recarga recién después de guardar y volver a pedir todo, así que el modal
  // abierto enseguida mostraba el precio viejo (Diego 19/11/2026).
  precioManualDe = null,
  modoInsumo = false,
  saltarSelector = false,   // cascada / tabla artículos: abrir directo sin la vista de 4 opciones
  initialTab = null,        // buscador (lupa) del header: preservar la pestaña desde la que se buscó
  activeBizId = null,       // sucursal REALMENTE activa (para Compras: businessId acá puede ser
                             // el negocio raíz cuando modoInsumo, que no es donde se registró la compra)
}) {
  // Al guardar o borrar una receta, el consumo «Según recetas» de Insumos › A revisar
  // (y su detalle por receta) se calculan de nuevo con la receta actual. Antes quedaban
  // en caché hasta 10 minutos y parecía que el cambio no impactaba (Diego 17/12/2026).
  const queryClient = useQueryClient();
  const invalidarConsumo = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['insumosConsumo'] });
    queryClient.invalidateQueries({ queryKey: ['insumoConsumoRecetas'] });
  }, [queryClient]);
  const onSaved = useCallback((...args) => {
    invalidarConsumo();
    return onSavedProp?.(...args);
  }, [invalidarConsumo, onSavedProp]);
  // Negocio donde REALMENTE viven los insumos. En setups de agrupaciones/franquicias,
  // TablaArticulos pasa `insumosBizId` (negocio raíz) distinto de `businessId` (la
  // sucursal de la receta actual) — los insumos, sus equivalencias, mermas y su propia
  // receta (si es elaborado) viven bajo `insumosBizId`. Usar `businessId` a secas para
  // esas llamadas las scopea mal: el fetch vuelve vacío sin error (no hay excepción que
  // avisar) y el ítem "pierde" silenciosamente su equivalencia/merma en cada carga.
  const insumoBizId = insumosBizId || businessId;
  // Sucursal donde mostrar/filtrar COMPRAS por default: las compras son transacciones
  // por sucursal, no catálogo de insumo — a diferencia de insumoBizId (que SÍ debe ser
  // el negocio raíz), acá corresponde la sucursal realmente activa cuando se conoce.
  const comprasBizId = activeBizId || businessId;
  const { allBusinesses } = useOrganization() || {};
  const [receta, setReceta] = useState(null);
  const [tab, setTab] = useState('receta');
  // Pestañas del artículo: 'receta' | 'ficha'. Se abre en la que pidió la tabla (código → ficha,
  // nombre → receta) y se mantiene al pasar con ‹ › a otro artículo.
  const [tabArt, setTabArt] = useState(articulo?.__tab || 'receta');
  useEffect(() => { if (articulo?.__tab) setTabArt(articulo.__tab); }, [articulo?.id, articulo?.__tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const conPestanasArt = !modoInsumo && !!fichaArticulo && !modoPromoNueva && articulo?.id != null;
  const verFicha = conPestanasArt && tabArt === 'ficha';
  // Celular: la receta del artículo/promo es solo de consulta (Diego 20/11/2026). RecetaConsultaCelular.jsx
  const celular = useCelular();
  const fichaSucioRef = useRef(false);
  const onFichaSucio = useCallback((v) => { fichaSucioRef.current = v; }, []);
  // Estado y acciones de la ficha: sus botones van en el MISMO pie que la receta (Diego 19/11/2026).
  const [fichaCtl, setFichaCtl] = useState(null);
  const puedeDejarFicha = useCallback(async () => {
    if (!verFicha || !fichaSucioRef.current) return true;
    const ok = await showConfirm('Tenés cambios sin guardar en la ficha. ¿Descartarlos y continuar?', { danger: true, confirmText: 'Descartar' });
    if (ok) fichaSucioRef.current = false;
    return ok;
  }, [verFicha]);
  // Foto en el header (propuesta 11/11/2026): artículo/promo siempre; insumo solo en su pestaña Receta.
  const [fotoChica, setFotoChica] = useState(false); // 'merma' | 'receta' | 'compras' | 'equivalencias' — solo aplica si modoInsumo
  // Selector previo: null = mostrar selector (solo en modoInsumo), true = ya eligió, mostrar modal
  const [entradaElegida, setEntradaElegida] = useState(!modoInsumo || saltarSelector);
  // Celular: también la receta de un elaborado se ve en modo consulta (Diego 30/11/2026).
  const consultaCel = celular && (verFicha || !modoInsumo || ((tab === 'receta' || tab === 'compras') && entradaElegida));
  // Rango de la pestaña Compras: por defecto los últimos 5 años, pero el botón
  // "📅 Fechas" del detalle puede pisarlo con un rango puntual — se mantiene
  // mientras el modal sigue abierto (incluso saltando de insumo vía el ranking
  // "Top por gasto"), y se limpia recién al cerrar.
  const comprasRangoDefault = useMemo(() => {
    const hoy = new Date();
    const to = hoy.toISOString().slice(0, 10);
    const from = `${hoy.getFullYear() - 5}-01-01`;
    return { from, to };
  }, []);
  const [comprasRangoOverride, setComprasRangoOverride] = useState(null);
  const comprasRango = comprasRangoOverride || comprasRangoDefault;
  useEffect(() => {
    if (!open) setComprasRangoOverride(null);
  }, [open]);
  const { ranking: comprasRanking, loading: comprasRankingLoading } = useRankingPorGasto({
    businessId: comprasBizId,
    rango: comprasRango,
    insumoId: articulo?.id,
    habilitado: modoInsumo && tab === 'compras' && entradaElegida && !!onSaltarAInsumo,
  });
  const [recetaConfirmada, setRecetaConfirmada] = useState(false);
  const [reemplazarModalOpen, setReemplazarModalOpen] = useState(false);
  const [reemplazarAviso, setReemplazarAviso] = useState(false);
  const [nombre, setNombre] = useState('');
  const [fichaArt, setFichaArt] = useState(null); // GET /articles/:id (lo trae DescripcionArticulo) → ⓘ del encabezado
  useEffect(() => { setFichaArt(null); }, [articulo?.id]);
  const fmtPrecio = (v) => `$${Number(v || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;
  const [rendimiento, setRendimiento] = useState(1);
  const [rendimientoUnidad, setRendimientoUnidad] = useState('porcion');
  const [rendimientoPeso, setRendimientoPeso] = useState(null);
  const [unidadPeso, setUnidadPeso] = useState(null);
  // Minimizado por default (confunde si siempre está a la vista); null = todavía sin
  // tocar por el usuario → se auto-abre solo si la receta YA tiene un rendimiento
  // distinto del default (1 porción, sin equivalente) — se resetea con cada receta.
  const [rendimientoManualOpen, setRendimientoManualOpen] = useState(null);
  // Leer config global del contexto — se actualiza automáticamente sin fetch propio
  const appConfig = useConfig();
  const { isStaff, veMontos = true } = useAccess() || {};
  // Marcar a revisión: modo con checks por ingrediente y nota al final
  const [marcarModo, setMarcarModo] = useState(false);
  const [marcarSel, setMarcarSel] = useState(() => new Set());
  const [notaRev, setNotaRev] = useState('');
  const [enviandoRev, setEnviandoRev] = useState(false);
  const [asignadoRev, setAsignadoRev] = useState(null);
  const toggleMarcar = (supplyId) => setMarcarSel((prev) => {
    const n = new Set(prev); const k = String(supplyId);
    if (n.has(k)) n.delete(k); else n.add(k);
    return n;
  });
  const salirMarcar = () => { setMarcarModo(false); setMarcarSel(new Set()); setNotaRev(''); };
  const enviarRevision = async () => {
    if (!notaRev.trim()) { showAlert('Escribí una nota para quien lo tiene que revisar', 'error'); return; }
    const items = marcarSel.size
      ? [...marcarSel].map((id) => ({ tipo: 'insumo', id: Number(id) }))
      : [{ tipo: modoInsumo ? 'insumo' : 'articulo', id: Number(articulo?.id) }];
    setEnviandoRev(true);
    try {
      // Ingredientes tildados: la marca va sobre ESTA receta (cómo se usan acá).
      const origen = marcarSel.size ? { tipo: modoInsumo ? 'insumo' : 'articulo', id: Number(articulo?.id) } : null;
      const r = await marcarARevision(businessId, items, notaRev.trim(), asignadoRev, origen);
      showAlert(`Marcado a revisión: ${r.marcados} elemento(s)`, 'success');
      salirMarcar();
    } catch (e) {
      showAlert(e.message || 'No se pudo marcar a revisión', 'error');
    } finally { setEnviandoRev(false); }
  };
  const [openSearchIdx, setOpenSearchIdx] = useState(null);
  // Panel "avanzadas" (Merma/Pedido/Secreto/Tipo) de cada ingrediente — un solo
  // índice abierto a la vez: al abrir uno nuevo, el anterior se cierra solo.
  const [openAdvancedIdx, setOpenAdvancedIdx] = useState(null);
  const [pctCostoIdeal, setPctCostoIdeal] = useState(30);
  // Receta de tipo Servicio (Diego 20/11/2026): sin insumos, el costo lo calcula el servidor (RecetaServicio.jsx).
  const [servicioMode, setServicioMode] = useState(false);
  const [servicioCosto, setServicioCosto] = useState(null);
  // Edición directa del % objetivo con doble click, al lado de la barrita
  const [editandoObjetivo, setEditandoObjetivo] = useState(false);
  const [objetivoDraft, setObjetivoDraft] = useState('');
  // Edición directa del precio sugerido ($) con doble click
  const [editandoPrecioSugerido, setEditandoPrecioSugerido] = useState(false);
  const [precioSugeridoDraft, setPrecioSugeridoDraft] = useState('');
  // globalConfigObjetivo viene del contexto global, no de un fetch local
  const globalConfigObjetivo = esElaborado
    ? (appConfig.insumosCostoIdeal ?? 30)
    : (appConfig.articulosCostoIdeal ?? 30);
  const [items, setItems] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);
  const bodyRef = useRef(null);
  const [newItemIndex, setNewItemIndex] = useState(null);
  const [insumos, setInsumos] = useState([]);
  const alertaSemanas = appConfig.comprasAlertaSemanas ?? 4;
  // Por defecto ordenado por costo (el más caro arriba) — para detectar rápido
  // un monto fuera de lugar apenas se abre la receta, sin tener que acordarse
  // de tocar el botón de orden cada vez.
  const [sortByCosto, setSortByCosto] = useState(true);

  // Notas y foto de la receta
  const [notas, setNotas] = useState('');
  const [notasUpdatedAt, setNotasUpdatedAt] = useState(null); // fecha última edición de notas
  const [foto, setFoto] = useState(null);   // base64 o URL (compat: primera del array)
  const [fotos, setFotos] = useState([]);   // array de fotos (hasta 6)

  // Preparación: método de cocción/servicio, temperatura, tiempo y pasos reordenables.
  // Reemplaza al viejo textarea único de "notas" en el modal de notas (NotasModal).
  const [metodoCoccion, setMetodoCoccion] = useState('');
  const [temperatura, setTemperatura] = useState('');
  const [tiempoMin, setTiempoMin] = useState('');
  const [pasos, setPasos] = useState([]);
  const [almacenamientoFreezer, setAlmacenamientoFreezer] = useState('');
  const [almacenamientoHeladera, setAlmacenamientoHeladera] = useState('');
  // Regla de precio de la promo (Diego 11/11/2026): 'margen' (costo ÷ objetivo, como siempre),
  // 'off' (% off sobre la venta sin promo) o 'nxm' (llevás N, pagás M). En 'off' y 'nxm' el precio
  // sale solo y queda atado al de sus artículos; no se edita a mano.
  const [promoRegla, setPromoRegla] = useState('margen');
  // Para cuántos comensales es el plato (Diego 20/11/2026): «te queda» se mide por comensal.
  const [comensales, setComensales] = useState(1);
  // Para cuántos rinde SUGERIDO (Diego 15/12/2026: «sugerencia, y en la receta hasta tanto se corrija»): si
  // no está cargado y es un plato para compartir, el servidor sugiere por precio. Se muestra como
  // sugerido y no se guarda hasta que alguien lo cambie.
  const [comensalesSugerido, setComensalesSugerido] = useState(false);
  const cambiarComensales = (n) => { setComensales(n); setComensalesSugerido(false); };
  const [promoOffPct, setPromoOffPct] = useState('');
  const [promoLlevas, setPromoLlevas] = useState('');
  const [promoPagas, setPromoPagas] = useState('');
  // Precio individual de los artículos de la promo editado desde el modal (Diego 11/11/2026: «cambio
  // desde acá el precio de la Heineken y voy viendo cómo queda la promo, y al revés»). { [articleId]: precio }.
  // Al guardar se graba como nuevo precio de ese artículo.
  const [preciosArticuloPromo, setPreciosArticuloPromo] = useState({});

  // Base de la receta (articles/:id/receta o insumos/:id/receta, según el modo) —
  // misma resolución que ya usa handleSave para postUrl. Se reutiliza para
  // construir la URL de /observaciones sin duplicar la lógica de modoInsumo.
  const recetaBaseUrl = saveRecetaUrl || getRecetaUrl
    || (articulo?.id ? `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta` : null);

  const [loading, setLoading] = useState(false);
  // Propuesta abierta de esta receta: lo no aprobado se muestra en gris y editable
  const [propuestaAbierta, setPropuestaAbierta] = useState(null);
  const propMergedRef = useRef(null);
  useEffect(() => {
    if (!propuestaAbierta || loading || propMergedRef.current === propuestaAbierta.id) return;
    propMergedRef.current = propuestaAbierta.id;
    // Una marca de revisión no trae cambios: no hay nada que mezclar. Sin este
    // corte, con items vacíos se tachaban TODOS los ingredientes como «quitados».
    if (!propuestaAbierta.tieneContenido) return;
    const key = (x) => String(x.supply_id ?? x.supplyId ?? x.insumo_id ?? x.insumoId ?? '');
    const pmap = new Map((propuestaAbierta.items || []).map((p) => [key(p), p]));
    setItems((prev) => {
      const out = prev.map((it) => {
        const p = pmap.get(String(it.supplyId));
        if (!p) return it;
        const cant = Number(p.cantidad);
        return cant && cant !== Number(it.cantidad) ? { ...it, cantidad: cant, pendiente: true } : it;
      });
      const propIds = new Set([...pmap.keys()]);
      for (const it of out) {
        if (!propIds.has(String(it.supplyId)) && it.supplyId) Object.assign(it, { quitado: true, pendiente: true });
      }
      const existentes = new Set(prev.map((it) => String(it.supplyId)));
      for (const p of propuestaAbierta.items || []) {
        const k = key(p);
        if (!k || existentes.has(k)) continue;
        out.push({
          esArticulo: false, supplyId: Number(k), supplyNombre: p.supply_nombre ?? p.supplyNombre ?? `Insumo ${k}`,
          supplyMedida: p.unidad ?? 'u', precioRefDB: 0, codigoMaxi: '', unidad: p.unidad ?? 'u',
          cantidad: Number(p.cantidad) || 1, tipoCosto: 'total', ultimaCompra: null, costoUnitario: 0,
          notas: '', observaciones: p.observaciones ?? '', pendiente: true,
        });
      }
      return out;
    });
  }, [propuestaAbierta, loading]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [insumosLoading, setInsumosLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  // Vista Operación, Fase 3: cuando quien guarda es Staff, el backend no
  // aplica el cambio — lo deja como propuesta a revisión. Mensaje distinto
  // al de "guardado" para que quede claro que no se tocó la receta real.
  const [pendingApproval, setPendingApproval] = useState(false);

  // Sub-modales
  const [notasModalOpen, setNotasModalOpen] = useState(false);
  // Recorrido de Anthony la primera vez en la receta de un artículo (10/11): resumen, agregar
  // ingrediente, cantidad y unidad, foto y paso a paso, guardar. No en insumos ni para el staff.
  const recResumenRef = useRef(null);
  const recAgregarRef = useRef(null);
  const recIngredientesRef = useRef(null);
  const recFotoRef = useRef(null);
  const recGuardarRef = useRef(null);
  // Guía ampliada (Diego 15/11/2026: faltaban el paso a paso y su foto, las promociones, las vinculaciones,
  // el rendimiento, la merma…): los pasos se arman en usePasosReceta (AccionesReceta.jsx), solo los que se ven.
  const pasosReceta = usePasosReceta({ open: open && !modoInsumo && !loading, recResumenRef, recAgregarRef, recIngredientesRef, recFotoRef, recGuardarRef });
  const rec = useRecorrido('receta', pasosReceta.length, open && !modoInsumo && !loading && !notasModalOpen && !isStaff);
  const [previewFotoOpen, setPreviewFotoOpen] = useState(false);
  const [editarFotoSrc, setEditarFotoSrc] = useState(null); // foto en edición desde el preview
  const [cocinaModalOpen, setCocinaModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [verCostosExtra, setVerCostosExtra] = useState(false); // insumos: mostrar sugerido + % costo (solo vista)

  const [soloConCompras, setSoloConCompras] = useState(() => {
    try { return localStorage.getItem('receta_solo_con_compras') === '1'; } catch { return false; }
  });
  const toggleSoloConCompras = useCallback(() => {
    setSoloConCompras(prev => {
      const next = !prev;
      try { localStorage.setItem('receta_solo_con_compras', next ? '1' : '0'); } catch { }
      return next;
    });
  }, []);

  const artNombre = articulo?.nombre || '';
  // Nuevo precio del artículo común, puesto desde el pie (escrito o con + / −). Diego 11/11/2026: el
  // objetivo no cambia y el nuevo precio pasa a ser el actual (se guarda como «nuevo precio», el mismo
  // de la columna de la tabla).
  const [precioNuevoProd, setPrecioNuevoProd] = useState(null);
  useEffect(() => { setPrecioNuevoProd(null); }, [open, articulo?.id]);
  const precioManualTabla = precioManualDe ? Number(precioManualDe(articulo?.id)) : NaN;
  const precioManualGuardado = precioManualTabla > 0
    ? precioManualTabla
    : (Number(priceListsByList?._base?.byArticle?.[String(articulo?.id)]?.precioManual) || 0);
  const precioActual = Number(precioNuevoProd) > 0
    ? Number(precioNuevoProd)
    : (precioManualGuardado > 0 ? precioManualGuardado : Number(articulo?.precio || 0));

  const [localRecetasElaborados, setLocalRecetasElaborados] = useState(recetasElaborados);
  const recetasElabRef = useRef(recetasElaborados);

  const [excluirOpen, setExcluirOpen] = useState(false);

  useEffect(() => {
    const prev = JSON.stringify(recetasElabRef.current);
    const next = JSON.stringify(recetasElaborados);
    if (prev !== next) {
      recetasElabRef.current = recetasElaborados;
      setLocalRecetasElaborados(recetasElaborados);
    }
  }, [recetasElaborados]);

  // ── Estados para panel de gemelos (artículos que comparten esta receta) ──
  const [gemelosGroup, setGemelosGroup] = useState(null);
  const [gemelosLoading, setGemelosLoading] = useState(false);
  const [gemelosOpen, setGemelosOpen] = useState(false);
  const [gemelosSearch, setGemelosSearch] = useState('');
  const [gemelosResults, setGemelosResults] = useState([]);
  const [gemelosSearching, setGemelosSearching] = useState(false);
  const gemelosSearchRef = useRef(null);
  const gemelosPanelRef = useRef(null);
  const [elaboradosStack, setElaboradosStack] = useState([]);

  const skipAutoSaveRef = useRef(false);

  // Cascada sin límite de niveles: cada insumo elaborado que se abre desde otro apila un
  // nivel más (no reemplaza al anterior) — necesario para poder ir bajando varios niveles
  // arreglando de a uno y volver a subir sin perder por dónde veníamos. autoSave() ya corre
  // antes de cada llamada a pushElaborado (ver cada onClick/onOpenRecetaElaborado), así que
  // lo que estaba editado en el nivel de arriba queda guardado antes de bajar un nivel más.
  // Fila desde la que se tocó "+ Crear merma": la merma nueva queda aplicada ahí al volver.
  // Se reaplica (60 s) si la receta se recarga del servidor antes de guardarse, y se guarda sola.
  const mermaPendienteRef = useRef(null);   // { supplyId, index, antes:Set, nuevaId, hasta }
  const [guardarMermaPendiente, setGuardarMermaPendiente] = useState(0);
  const aplicarMermaPendiente = (lista) => {
    const pend = mermaPendienteRef.current;
    if (!pend?.nuevaId || Date.now() > pend.hasta) return lista;
    let idx = (lista[pend.index] && String(lista[pend.index].supplyId) === pend.supplyId)
      ? pend.index
      : lista.findIndex(it => String(it.supplyId) === pend.supplyId);
    if (idx < 0) return lista;
    const it = lista[idx];
    const ya = Array.isArray(it.mermaIds) && it.mermaIds.length === 1 && Number(it.mermaIds[0]) === pend.nuevaId;
    if (ya) return lista;
    const copia = lista.slice();
    copia[idx] = { ...it, mermaIds: [pend.nuevaId], mermaId: pend.nuevaId };
    setGuardarMermaPendiente(t => t + 1);
    return copia;
  };
  // Lo mismo con «+ Crear equivalencia» (Diego 11/11/2026): la equivalencia nueva pasa a ser la
  // unidad de esa fila (reemplaza la que tenía) y se guarda sola (mismo disparador que la merma).
  const eqPendienteRef = useRef(null);   // { supplyId, index, antes:Set(nombres), nueva, hasta }
  const aplicarEqPendiente = (lista) => {
    const pend = eqPendienteRef.current;
    if (!pend?.nueva || Date.now() > pend.hasta) return lista;
    const idx = (lista[pend.index] && String(lista[pend.index].supplyId) === pend.supplyId)
      ? pend.index
      : lista.findIndex(it => String(it.supplyId) === pend.supplyId);
    if (idx < 0 || lista[idx].unidad === pend.nueva) return lista;
    const copia = lista.slice();
    // La cantidad se pasa a la unidad nueva (75 gr → 1 «dip y medio» de 75 gr), así el costo no cambia.
    const FAM = { gr: ['p', 1], kg: ['p', 1000], ml: ['v', 1], lt: ['v', 1000], u: ['u', 1] };
    const tam = (u) => {
      const eq = pend.eq && String(pend.eq.nombre).toLowerCase() === String(u || '').toLowerCase() ? pend.eq : null;
      const b = FAM[canonicalUnit(eq ? eq.unidad : u)];
      return b ? { f: b[0], v: (eq ? Number(eq.contenido) || 0 : 1) * b[1] } : null;
    };
    const a = tam(lista[idx].unidad), b = tam(pend.nueva);
    const cant = Number(lista[idx].cantidad);
    const cantidad = a && b && a.f === b.f && b.v > 0 && Number.isFinite(cant)
      ? Math.round((cant * a.v / b.v) * 1000) / 1000 : lista[idx].cantidad;
    copia[idx] = { ...lista[idx], unidad: pend.nueva, cantidad };
    // Una sola vez: después llegan más avisos del insumo (el «Reemplazar en las recetas que
    // usan esa medida», la recarga tras guardar) y volver a convertir partía la cantidad de
    // nuevo (1 media porción → 0,004). FALLA Diego 12/11/2026, reproducida en Negocio DEMO.
    eqPendienteRef.current = null;
    setGuardarMermaPendiente(t => t + 1);
    return copia;
  };

  const pushElaborado = useCallback((item) => {
    setElaboradosStack(prev => [...prev, item]);
  }, []);

  const popElaborado = useCallback(() => {
    setElaboradosStack(prev => prev.slice(0, -1));
  }, []);

  /**
   * Jerarquía de costo objetivo (de mayor a menor prioridad):
   *  1. costoObjetivoExterno  — viene de la tabla (artículo > rubro > agrupación)
   *  2. globalConfigObjetivo  — definido en Configuración — pisa el guardado en receta
   *  3. rec.porcentaje_venta  — guardado individualmente en la receta
   *  4. 30                    — fallback final
   *
   * El global de Config tiene prioridad sobre el guardado en receta porque cuando
   * el usuario cambia el global quiere que aplique a TODAS las recetas.
   */
  const costoObjetivoExternoRef = useRef(costoObjetivoExterno);
  useEffect(() => { costoObjetivoExternoRef.current = costoObjetivoExterno; }, [costoObjetivoExterno]);

  const resolveObjetivo = useCallback((recPct) => {
    const externo = costoObjetivoExternoRef.current;
    // Para artículos: respetar el externo (viene de la tabla)
    if (!esElaborado && externo != null) return Number(externo);
    // Para elaborados (y artículos sin externo): individual > global > 30
    if (recPct != null && Number(recPct) > 0) return Number(recPct);
    if (globalConfigObjetivo != null) return Number(globalConfigObjetivo);
    return 30;
  }, [globalConfigObjetivo, esElaborado]);

  // Confirma un nuevo % de costo objetivo — mismo guardado que ya hacían el
  // TextField "Costo Objetivo" de arriba y el onChangeCommitted de la barrita
  // (ahora también usado por los botones +/- y la edición con doble click).
  const commitObjetivo = useCallback((val) => {
    const num = Math.max(0, Math.min(150, Math.round(Number(val) || 0)));
    setPctCostoIdeal(num);
    if (!num || !articulo?.id) return;
    costoObjetivoExternoRef.current = num;
    onPriceConfigSave?.({
      scope: 'articulo',
      scopeId: String(articulo.id),
      objetivo: num,
    });
    try { window.dispatchEvent(new CustomEvent('objetivo:changed', { detail: { articleId: articulo.id, objetivo: num } })); } catch { }
  }, [articulo?.id, onPriceConfigSave]);

  // Cuando cambia costoObjetivoExterno desde la tabla, aplicarlo inmediatamente
  // Inicializa el objetivo mostrado con el externo SOLO al abrir el modal.
  // Después, los cambios en la receta mandan (no re-pisar con el externo viejo).
  useEffect(() => {
    if (!open) return;
    if (esElaborado) return;
    if (costoObjetivoExterno != null) {
      setPctCostoIdeal(Number(costoObjetivoExterno));
      costoObjetivoExternoRef.current = Number(costoObjetivoExterno);
    }
  }, [open, esElaborado]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Cargar gemelos al abrir + función reutilizable ── */
  const loadGemelosGroup = useCallback(() => {
    if (!businessId || !articulo?.id || esElaborado || promoMode) return;
    setGemelosLoading(true);
    const token = localStorage.getItem('token') || '';
    // POST …/auto: si hay artículos con la receta idéntica, los vincula solos (Diego 12/11)
    // y devuelve el grupo de receta igual que GET by-article.
    return fetch(`${BASE}/businesses/${businessId}/article-links/by-article/${articulo.id}/auto`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
    })
      .then(r => r.json())
      .then(d => {
        const group = d?.group || null;
        // Solo nos interesan los grupos de tipo "receta" en este modal.
        // Las vinculaciones por precio se gestionan desde la tabla.
        if (group && group.syncRecipe === false) {
          setGemelosGroup(null);
          return;
        }
        setGemelosGroup(group);
      })
      .catch(() => setGemelosGroup(null))
      .finally(() => setGemelosLoading(false));
  }, [businessId, articulo?.id, esElaborado, esPromo]);

  useEffect(() => {
    if (!open) return;
    loadGemelosGroup();
  }, [open, loadGemelosGroup]);

  useEffect(() => {
    if (!gemelosOpen) return;
    // gemelosPanelRef está en el wrapper que incluye el HEADER colapsable, no solo el
    // panel expandido — si solo envolviera el panel, clickear el propio header (para
    // cerrarlo) contaba como "afuera": este handler lo cerraba por mousedown, y el
    // onClick del header lo volvía a abrir un instante después (toggle sobre el estado
    // ya cerrado) — el resultado neto era que nunca se cerraba clickeando la flecha.
    const handleClickOutside = (e) => {
      if (gemelosPanelRef.current && !gemelosPanelRef.current.contains(e.target)) {
        setGemelosOpen(false);
        setGemelosResults([]);
        setGemelosSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [gemelosOpen]);

  // ── Lupa: buscar artículo/insumo y abrir en cascada ──
  const [lupaAnchor, setLupaAnchor] = useState(null);
  const [lupaQuery, setLupaQuery] = useState('');
  const [lupaResults, setLupaResults] = useState([]);
  const [lupaLoading, setLupaLoading] = useState(false);
  const lupaInputRef = useRef(null);
  // El Popover de MUI le gana la carrera al autoFocus del TextField (mismo
  // problema que el campo "rubro nuevo" en ABMModals.jsx) — forzar el foco
  // después de que el propio Popover termine su manejo de foco.
  useEffect(() => {
    if (!lupaAnchor) return;
    const t = setTimeout(() => lupaInputRef.current?.focus(), 80);
    return () => clearTimeout(t);
  }, [lupaAnchor]);

  const buscarLupa = useCallback(async (q) => {
    if (!q || !q.trim()) { setLupaResults([]); return; }
    setLupaLoading(true);
    const term = q.trim().toLowerCase();
    try {
      const token = localStorage.getItem('token') || '';
      // Insumos: filtrar en memoria sobre `insumos` (ya cargado completo al abrir el
      // modal — línea ~549). Antes volvía a pedir la lista COMPLETA de insumos al
      // backend en cada letra tipeada, lo que hacía que los resultados de esta misma
      // búsqueda "cargaran lento por etapas" en vez de aparecer al instante.
      const insumosItems = ordenarInsumosBusqueda(
        insumos.filter(i =>
          // Solo en un elaborado el insumo es «él mismo»; en un artículo los ids son de otra tabla.
          (!(modoInsumo || esElaborado) || Number(i.id) !== Number(articulo?.id)) && (
            coincidePalabras(i.nombre, term) ||
            String(i.id).includes(term) ||
            String(i.codigo_maxi || i.codigo_mostrar || '').toLowerCase().includes(term)
          )
        )
      )
        .slice(0, 20)
        .map(i => ({ ...i, esArticulo: false }));   // objeto completo, no pelado

      // Artículos: búsqueda server-side (ya incluye código de artículo)
      const articlesRes = await fetch(
        `${BASE}/businesses/${businessId}/articles/search?q=${encodeURIComponent(q)}`,
        { headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) } }
      ).then(r => r.json()).catch(() => null);

      const articulosItems = Array.isArray(articlesRes?.items)
        ? articlesRes.items
          .filter(a => Number(a.id) !== Number(articulo?.id))
          .slice(0, 20)
          .map(a => ({ id: a.id, nombre: a.nombre, esArticulo: true }))
        : [];

      setLupaResults([...insumosItems, ...articulosItems]);
    } catch {
      setLupaResults([]);
    } finally {
      setLupaLoading(false);
    }
  }, [businessId, insumos, articulo?.id, modoInsumo, esElaborado]);

  // Botón compartido "Receta / Compras" (selector de entrada) y resolución automática
  // en cascada: MISMO criterio en los dos lugares — antes el selector usaba
  // costo_efectivo_origen (pensado para saber qué costo confiar, no si HAY receta; un
  // insumo sin receta pero con costo_preferido='elaboracion' seteado de una época en
  // que sí la tuvo quedaba mandando a "Receta" mostrando "no tiene receta" a pesar de
  // tener compras) mientras que la cascada ya usaba tiene_receta/es_elaborado
  // directamente. Se unifica acá para que ambos caminos naveguen igual.
  const resolverTabRecetaCompras = useCallback((insData) => {
    if (!insData) return 'receta';
    const tieneCompras = Number(insData.cantidad_compras) > 0;
    const tieneReceta = insData.tiene_receta === true || insData.es_elaborado === true;
    if (tieneCompras && tieneReceta) {
      // Ambos: el modificado más reciente gana.
      const fCompra = insData.fecha_ultima_compra ? new Date(insData.fecha_ultima_compra).getTime() : 0;
      const fReceta = insData.receta_updated_at ? new Date(insData.receta_updated_at).getTime() : 0;
      return fReceta >= fCompra ? 'receta' : 'compras';
    }
    if (tieneCompras) return 'compras';
    return 'receta';   // solo receta, o nada
  }, []);

  // Recuerda para qué artículo ya resolvimos el tab inicial en esta apertura, para no
  // volver a navegar cada vez que `insumos` se refresca por otro motivo (ej. cambiar una
  // merma) mientras el usuario ya está navegando manualmente entre tabs.
  // `tabResuelto` (estado, no ref) además gatea el render: mientras se resuelve el tab
  // en el caso cascada (modoInsumo+saltarSelector), no se pinta contenido de ningún tab
  // — antes se veía primero "receta" (vacío) y recién después saltaba a "compras".
  const tabResueltoParaRef = useRef(null);
  // Rendimiento/Equivalente TAL COMO se cargaron (de un insumo elaborado) — para saber,
  // al guardar, si este cambio puede romper la unidad de otras recetas que usan este
  // insumo como ingrediente (ver aviso en handleSave).
  const rendimientoCargadoRef = useRef({ rendimientoUnidad: 'porcion', rendimientoPeso: null, unidadPeso: null });
  // Aviso "esto rompe N recetas" antes de guardar — modal propio (no window.confirm) para
  // que mantenga el estilo de la app. confirmRompeResolveRef guarda el resolve de la
  // Promise que handleSave queda esperando hasta que el usuario elige Aceptar/Cancelar.
  const [confirmRompeRotos, setConfirmRompeRotos] = useState(null);
  const confirmRompeResolveRef = useRef(null);
  const confirmarRompeUnidades = useCallback((rotos) => new Promise((resolve) => {
    confirmRompeResolveRef.current = resolve;
    setConfirmRompeRotos(rotos);
  }), []);
  const resolverConfirmRompe = useCallback((ok) => {
    confirmRompeResolveRef.current?.(ok);
    confirmRompeResolveRef.current = null;
    setConfirmRompeRotos(null);
  }, []);
  const [tabResuelto, setTabResuelto] = useState(true);
  // Lee el tab ACTUAL sin ser dependencia del efecto de abajo (si lo fuera, un
  // click manual en una pestaña re-disparía esta resolución y la pisaría).
  const tabRef = useRef(tab);
  useEffect(() => { tabRef.current = tab; }, [tab]);
  // true mientras no se resolvió ningún insumo todavía en esta apertura del
  // modal — una vez resuelto el primero, cualquier cambio de artículo que
  // llegue es navegación (flechas del header), no una apertura nueva.
  const primeraResolucionRef = useRef(true);
  useEffect(() => {
    if (!open) { tabResueltoParaRef.current = null; primeraResolucionRef.current = true; return; }
    if (tabResueltoParaRef.current === articulo?.id) return; // ya resuelto para este artículo

    // Navegando con las flechas del header: nunca volver a mostrar el selector.
    // Merma/Equivalencias/Uso son "pegajosas" — se mantiene la misma pestaña sin
    // importar el insumo siguiente; Receta/Compras siguen resolviéndose en
    // cascada según si el insumo siguiente tiene receta o compras cargadas.
    if (modoInsumo && !primeraResolucionRef.current) {
      setEntradaElegida(true);
      const tabActual = tabRef.current;
      if (tabActual === 'receta' || tabActual === 'compras') {
        const insData = insumos.find(i => String(i.id) === String(articulo?.id));
        if (insData) {
          setTab(resolverTabRecetaCompras(insData));
          tabResueltoParaRef.current = articulo?.id;
          setTabResuelto(true);
          setRecetaConfirmada(false);
        } else {
          setTabResuelto(false); // todavía no sabemos a qué tab ir — no pintar nada
        }
      } else {
        tabResueltoParaRef.current = articulo?.id;
        setTabResuelto(true);
        setRecetaConfirmada(false);
      }
      return;
    }

    setEntradaElegida(!modoInsumo || saltarSelector);
    // Buscador (lupa) del header: se abrió desde una pestaña puntual (ej. Merma) → se
    // mantiene esa misma pestaña en el insumo destino, en vez de re-adivinar Receta/Compras.
    const TABS_VALIDOS = ['ficha', 'receta', 'merma', 'compras', 'equivalencias', 'uso'];
    if (modoInsumo && saltarSelector && TABS_VALIDOS.includes(initialTab)) {
      setTab(initialTab);
      tabResueltoParaRef.current = articulo?.id;
      primeraResolucionRef.current = false;
      setTabResuelto(true);
      setRecetaConfirmada(false);
      return;
    }
    // Si se salta el selector en modo insumo (cascada), resolver el tab igual que "Receta / Compras"
    if (modoInsumo && saltarSelector) {
      const insData = insumos.find(i => String(i.id) === String(articulo?.id));
      // Guard anti-parpadeo: no resolver hasta tener el insumo cargado.
      // Sin esto, la 1ra pasada corre con `insumos` vacío y cae en 'receta',
      // luego llega la lista y salta a 'compras' (parpadeo visible).
      if (insData) {
        setTab(resolverTabRecetaCompras(insData));
        tabResueltoParaRef.current = articulo?.id;
        primeraResolucionRef.current = false;
        setTabResuelto(true);
      } else {
        setTabResuelto(false); // todavía no sabemos a qué tab ir — no pintar nada
      }
    } else {
      tabResueltoParaRef.current = articulo?.id;
      primeraResolucionRef.current = false;
      setTabResuelto(true);
    }
    setRecetaConfirmada(false);
  }, [open, modoInsumo, saltarSelector, insumos, articulo?.id, initialTab, resolverTabRecetaCompras]);

  const [todosArticulos, setTodosArticulos] = useState([]);

  const buscarGemelos = useCallback(async (q) => {
    if (!q || !q.trim()) { setGemelosResults([]); return; }
    setGemelosSearching(true);
    try {
      const token = localStorage.getItem('token') || '';
      const res = await fetch(
        `${BASE}/businesses/${businessId}/articles/search?q=${encodeURIComponent(q)}`,
        { headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) } }
      );
      const d = await res.json();
      const lista = (d?.items || [])
        .filter(a => Number(a.id) !== Number(articulo?.id));
      setGemelosResults(lista);
    } catch (e) {
      console.error('[buscarGemelos]', e.message);
      setGemelosResults([]);
    } finally {
      setGemelosSearching(false);
    }
  }, [businessId, articulo?.id]);

  const agregarGemelo = useCallback(async (targetArticleId) => {
    if (!businessId || !articulo?.id) return;
    const token = localStorage.getItem('token') || '';
    const headers = {
      Authorization: `Bearer ${token}`,
      'X-Business-Id': String(businessId),
      'Content-Type': 'application/json'
    };

    try {
      if (gemelosGroup?.groupId) {
        await fetch(`${BASE}/businesses/${businessId}/article-links/${gemelosGroup.groupId}/members`, {
          method: 'POST', headers,
          body: JSON.stringify({ articleId: targetArticleId }),
        });
      } else {
        const r = await fetch(`${BASE}/businesses/${businessId}/article-links`, {
          method: 'POST', headers,
          body: JSON.stringify({
            articleIds: [articulo.id, targetArticleId],
            syncRecipe: true,    // ← gemelos de receta
            syncObjetivo: false, // ← objetivo separado por artículo
            syncPrecio: false,   // ← precio separado por artículo
          }),
        });
        const d = await r.json();
        if (!r.ok && r.status === 409 && d?.existingGroup?.groupId) {
          await fetch(`${BASE}/businesses/${businessId}/article-links/${d.existingGroup.groupId}/members`, {
            method: 'POST', headers,
            body: JSON.stringify({ articleId: targetArticleId }),
          });
        }
      }

      // Si ya tiene receta guardada → propagar al nuevo gemelo
      if (receta) {
        fetch(
          `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta/propagate`,
          { method: 'POST', headers }
        ).catch(e => console.warn('[agregarGemelo] propagate falló:', e.message));
      }

    } catch (e) { console.error('[agregarGemelo]', e.message); }

    // Recargar grupo
    try {
      const r2 = await fetch(`${BASE}/businesses/${businessId}/article-links/by-article/${articulo.id}`, {
        headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
      });
      const d2 = await r2.json();
      if (d2?.group) setGemelosGroup(d2.group);
    } catch { }

    // Notificar a la tabla para que refresque los íconos de vinculación
    try { window.dispatchEvent(new CustomEvent('article:links-changed')); } catch { }
    onSaved?.({ article_id: articulo.id, _gemelo_added: targetArticleId });

  }, [businessId, articulo?.id, gemelosGroup, receta, onSaved]);

  const quitarGemelo = useCallback(async (targetArticleId) => {
    if (!businessId || !gemelosGroup) return;
    const token = localStorage.getItem('token') || '';
    try {
      const res = await fetch(`${BASE}/businesses/${businessId}/article-links/${gemelosGroup.groupId}/members/${targetArticleId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
      });
      const data = await res.json().catch(() => null);

      // Borrar la receta del artículo desvinculado — salvo que se haya vinculado solo
      // (receta idéntica): esa receta era suya y la conserva (Diego 12/11).
      if (!data?.eraAuto) {
        await fetch(`${BASE}/businesses/${businessId}/articles/${targetArticleId}/receta`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
        }).catch(e => console.warn('[quitarGemelo] no se pudo borrar receta:', e.message));
      }

      // Con 2 miembros, sacar a uno borra el grupo entero en el backend (queda un
      // solo miembro = ya no hay vínculo). Sin chequear `groupDeleted`, el otro
      // miembro seguía mostrado localmente como "vinculado" a un grupo que ya no
      // existe en la base — quedaba "a medias" (visible acá, invisible para
      // cualquier sincronización real, que lee siempre de la base).
      if (data?.groupDeleted) {
        setGemelosGroup(null);
      } else {
        setGemelosGroup(prev => prev ? {
          ...prev,
          members: prev.members.filter(m => Number(m.article_id) !== Number(targetArticleId)),
        } : null);
      }
      try { window.dispatchEvent(new CustomEvent('article:links-changed')); } catch { }
    } catch (e) { console.error('[quitarGemelo]', e.message); }
  }, [businessId, gemelosGroup]);

  const actualizarObjetivoGemelo = useCallback(async (targetArticleId, pctObjetivo) => {
    if (!businessId || !gemelosGroup || !onPriceConfigSave) return;
    const val = pctObjetivo != null ? Number(pctObjetivo) : null;
    try {
      // Guardar en article_price_config (misma fuente que usa la tabla principal
      // y el modal del gemelo cuando edita su Costo Objetivo).
      onPriceConfigSave({
        scope: 'articulo',
        scopeId: String(targetArticleId),
        objetivo: val,
      });
      // Optimistic update sobre el panel
      setGemelosGroup(prev => prev ? {
        ...prev,
        members: prev.members.map(m =>
          Number(m.article_id) === Number(targetArticleId)
            ? { ...m, pct_objetivo: val }
            : m
        ),
      } : null);
      try { window.dispatchEvent(new CustomEvent('article:links-changed')); } catch { }
    } catch (e) { console.error('[actualizarObjetivoGemelo]', e.message); }
  }, [businessId, gemelosGroup, onPriceConfigSave]);

  const handleElegirEntrada = useCallback((opcion) => {
    if (opcion === 'reemplazar') {
      setReemplazarModalOpen(true);
      return;
    }
    // Botón compartido "Receta / Compras": dirigir según lo que tenga el insumo
    // (mismo criterio que la resolución automática en cascada — ver resolverTabRecetaCompras)
    if (opcion === 'receta') {
      const insData = insumos.find(i => String(i.id) === String(articulo?.id));
      setTab(resolverTabRecetaCompras(insData));
    } else {
      setTab(opcion);   // merma, equivalencias
    }
    setEntradaElegida(true);
  }, [insumos, articulo?.id, resolverTabRecetaCompras]);

  /* ── Cargar insumos ── */
  // Costo POR LOCAL: si el local de esta receta (businessId) compró el insumo, se costea con el
  // precio de SUS compras (costos_locales, lo calcula el servidor con la config de costeo), igual
  // que el servidor al guardar el costo de la receta. Si no, queda precio_ref (el del grupo).
  // Con bonificación aceptada manda precio_ref (ya es el costo real), igual que en el servidor.
  const conPrecioDelLocal = useCallback((ins) => {
    const loc = ins?.costos_locales?.[String(businessId)];
    if (loc == null || !(Number(loc) > 0) || ins.bonif_aceptada === true) return ins;
    return { ...ins, precio_ref: Number(loc), precio_ref_grupo: ins.precio_ref };
  }, [businessId]);

  useEffect(() => {
    if (!open || !businessId) return;
    setInsumosLoading(true);
    insumosList(insumosBizId || businessId, { limit: 99999 })
      .then(resp => {
        const lista = Array.isArray(resp?.data) ? resp.data : Array.isArray(resp?.insumos) ? resp.insumos : [];
        setInsumos(lista.map(conPrecioDelLocal));
      })
      .catch(() => setError('No se pudieron cargar los insumos'))
      .finally(() => setInsumosLoading(false));
  }, [open, businessId]);

  // Escuchar cambios de costo_preferido (desde el selector en el popup de compras)
  // y actualizar el insumo en memoria para que el cálculo refresque al instante.
  useEffect(() => {
    const handler = (e) => {
      const { insumoId, costoPreferido } = e.detail || {};
      if (!insumoId) return;
      setInsumos(prev => prev.map(i => {
        if (String(i.id) !== String(insumoId)) return i;
        let origen;
        if (costoPreferido) {
          origen = costoPreferido;
        } else {
          const fCompra = i.fecha_ultima_compra ? new Date(i.fecha_ultima_compra).getTime() : 0;
          const fReceta = i.receta_updated_at ? new Date(i.receta_updated_at).getTime() : 0;
          const tieneReceta = fReceta > 0;
          const tieneCompra = fCompra > 0;
          origen = !tieneReceta ? 'compra'
            : !tieneCompra ? 'elaboracion'
              : (fCompra > fReceta ? 'compra' : 'elaboracion');
        }
        return { ...i, costo_preferido: costoPreferido, costo_efectivo_origen: origen };
      }));
    };
    window.addEventListener('insumo:costo-preferido-changed', handler);
    return () => window.removeEventListener('insumo:costo-preferido-changed', handler);
  }, []);

  // Detección automática de promo: si hay al menos un ítem-artículo, es promo
  const esPromoDetectada = useMemo(
    () => items.some(it => Number(it.articleRefId) && Number(it.articleRefId) !== 0),
    [items]
  );
  const esPromoEfectiva = esPromo || esPromoDetectada;
  // Estado editable del switch Producto/Promoción. Inicializa según el estado real.
  // Solo se PERSISTE al Guardar; el autoSave no convierte tipo.
  const [promoMode, setPromoMode] = useState(esPromoEfectiva);
  const [confirmarDesactivar, setConfirmarDesactivar] = useState(false);
  // Se prende al activar el switch en un artículo COMÚN (no vive en Promociones):
  // el artículo se auto-agrega como primer componente y al guardar se crea la promo (flujo v1).
  const [convertirEnPromo, setConvertirEnPromo] = useState(false);
  // Resincronizar cuando cambia el artículo o su condición de promo (al abrir otro modal).
  // Mientras el usuario está armando una promo a mano (convertirEnPromo), esPromoDetectada
  // puede pasar por `false` momentáneamente (ej. borró el componente auto-agregado para
  // poner otro) — no hay que pisarle el switch a "Producto" en ese instante intermedio.
  useEffect(() => {
    if (convertirEnPromo) return;
    setPromoMode(esPromoEfectiva);
  }, [esPromoEfectiva, convertirEnPromo]);
  // Al abrir otro artículo, resetear el flag de conversión a promo
  useEffect(() => { setConvertirEnPromo(false); }, [articulo?.id, open]);
  const [listaSinPromo, setListaSinPromo] = useState(null); // null = principal/favorita

  // Color de la lista activa para la columna "$ Sin Promo"
  const colorSinPromo = useMemo(() => {
    if (!listaSinPromo) return '#7c3aed';  // principal → violeta por defecto
    const idx = (priceLists || []).findIndex(l => String(l.id) === String(listaSinPromo));
    return idx >= 0 ? colorForList(priceLists[idx], idx) : '#7c3aed';
  }, [listaSinPromo, priceLists]);

  // Grid de la tabla de ingredientes: en promo suma la columna "$ sin promo"
  const gridIngredientes = promoMode
    ? '20px 1.8fr 68px 66px 80px 90px 28px 1fr 28px 28px'   // +90px para $ sin promo
    : '20px 1.8fr 68px 66px 80px 28px 1fr 28px 28px';

  const getPrecioSinPromo = useCallback((articleRefId) => {
    if (!articleRefId) return null;
    const editado = Number(preciosArticuloPromo[String(articleRefId)]);
    if (editado > 0) return editado;
    const art = (allArticulos || []).find(a => Number(a.id ?? a.articulo_id) === Number(articleRefId));
    if (!art) return 0;
    // Precio base (lista principal): nuevo precio si se definió en la tabla, sino el precio de venta
    // El nuevo precio (precio_manual) vive en priceConfig.byArticle — la misma fuente
    // que usa la columna "Nuevo precio" de la tabla. priceListsByList._base venía incompleto.
    // Nuevo precio de la lista principal (precio_manual) si se definió; sino, precio de venta.
    const baseEntry = priceListsByList?._base?.byArticle?.[String(articleRefId)];
    const deTabla = precioManualDe ? Number(precioManualDe(articleRefId)) : NaN;
    const nuevoPrecio = deTabla > 0 ? deTabla : Number(baseEntry?.precioManual ?? baseEntry?.precio_manual);
    const precioBase = nuevoPrecio > 0 ? nuevoPrecio : (Number(art?.precio) || 0);
    // Si hay otra lista elegida, aplicar su ajuste
    if (listaSinPromo && calcPrecioPorLista) {
      const r = calcPrecioPorLista(
        precioBase,
        Number(articleRefId),
        art.subrubro ?? art.categoria ?? null,   // rubroKey
        null,                                     // agrupacionId (no aplica acá)
        listaSinPromo
      );
      return Number(r?.precio) || precioBase;
    }
    return precioBase;
  }, [allArticulos, listaSinPromo, calcPrecioPorLista, priceListsByList, preciosArticuloPromo, precioManualDe]);

  /* ── Cargar receta ── */
  useEffect(() => {
    if (!open || !businessId) return;
    setRendimientoManualOpen(null); // re-evaluar auto-open para esta receta/artículo
    // ── Modo promo nueva: no hay receta que cargar; reset + precarga del componente ──
    if (modoPromoNueva) {
      setNombre('');
      setRendimiento(1);
      setError('');
      setSuccess(false);
      setLoading(false);
      const comp = articulo?.componentePrecargado;
      if (comp) {
        const costoArt = Number(comp.costo) || Number(comp.costoTotal) || Number(comp.precio) || 0;
        setItems([{
          esArticulo: true,
          articleRefId: Number(comp.id ?? comp.articulo_id),
          supplyId: null,
          supplyNombre: comp.nombre,
          supplyMedida: 'u',
          precioRefDB: costoArt,
          codigoMaxi: comp.codigo || comp.codigo_maxi || '',
          unidad: 'u',
          cantidad: 1,
          tipoCosto: 'total',
          ultimaCompra: null,
        }]);
      } else {
        setItems([]);
      }
      return;
    }
    if (!articulo?.id) return;
    // Si el usuario navega rápido (flechas ◀▶) a otro artículo antes de que esta carga
    // termine, `cancelled` evita que la respuesta VIEJA (que puede resolver después de
    // la nueva) pise el estado con la receta de un artículo que ya no es el que se
    // está mostrando — mezclando ingredientes/notas de dos artículos distintos.
    let cancelled = false;
    setLoading(true);
    setError('');
    setSuccess(false);
    const fetchUrl = getRecetaUrl || `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta`;
    const token = localStorage.getItem('token') || '';
    fetch(fetchUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Business-Id': String(businessId),
        'Content-Type': 'application/json',
      },
    })
      .then(r => r.json())
      .then(json => {
        // El endpoint de elaborados devuelve { ok, receta, insumos_costo_ideal }
        // globalConfigObjetivo ya viene del ConfigContext — no necesitamos sobreescribir
        if (json?.insumos_costo_ideal && esElaborado && costoObjetivoExterno == null) {
          const pct = Number(json.insumos_costo_ideal);
          setPctCostoIdeal(prev => prev === 30 ? pct : prev);
        }
        setPropuestaAbierta(json?.propuesta_abierta || null);
        const rec = json?.receta ?? json ?? null;
        return rec;
      })
      .then(rec => {
        if (cancelled) return;
        setReceta(rec);
        setServicioMode(!!rec?.servicio);
        setServicioCosto(null);
        if (rec) {
          // El nombre que se muestra es el del artículo/insumo (el de la tabla), no el guardado en la receta:
          // si difieren, el modal mostraba uno que la tabla no tenía (Diego 12/11/2026, promo #571).
          setNombre(artNombre || rec.nombre);
          setRendimiento(Number(rec.porciones) || Number(rec.rendimiento) || 1);
          setRendimientoUnidad(rec.rendimiento_unidad || 'porcion');
          setRendimientoPeso(rec.rendimiento_peso != null ? Number(rec.rendimiento_peso) : null);
          setUnidadPeso(rec.unidad_peso || null);
          rendimientoCargadoRef.current = {
            rendimientoUnidad: rec.rendimiento_unidad || 'porcion',
            rendimientoPeso: rec.rendimiento_peso != null ? Number(rec.rendimiento_peso) : null,
            unidadPeso: rec.unidad_peso || null,
          };
          setPctCostoIdeal(resolveObjetivo(rec.porcentaje_venta));
          setNotas(rec.notas || '');
          setNotasUpdatedAt(rec.notas_updated_at || rec.notasUpdatedAt || null);
          setFoto(rec.foto || null);
          setFotos(Array.isArray(rec.fotos) && rec.fotos.length
            ? rec.fotos
            : (rec.foto ? [rec.foto] : [])); // compat: si no hay array, usa la foto single
          setMetodoCoccion(rec.metodo_coccion || '');
          setTemperatura(rec.temperatura != null ? String(rec.temperatura) : '');
          setTiempoMin(rec.tiempo_min != null ? String(rec.tiempo_min) : '');
          setPasos(Array.isArray(rec.pasos) ? rec.pasos : []);
          setAlmacenamientoFreezer(rec.almacenamiento_freezer || '');
          setAlmacenamientoHeladera(rec.almacenamiento_heladera || '');
          setPromoRegla(['off', 'nxm'].includes(rec.promo_regla) ? rec.promo_regla : 'margen');
          {
            const sug = Number(rec.comensales) > 1 ? 0 : Number(rec.comensales_sugerido) || 0;
            setComensales(Math.min(10, Math.max(1, sug || Number(rec.comensales) || 1)));
            setComensalesSugerido(sug > 1);
          }
          setPreciosArticuloPromo({});
          setPromoOffPct(rec.promo_off_pct != null ? String(Number(rec.promo_off_pct)) : '');
          setPromoLlevas(rec.promo_llevas != null ? String(rec.promo_llevas) : '');
          setPromoPagas(rec.promo_pagas != null ? String(rec.promo_pagas) : '');
          setItems(aplicarEqPendiente(aplicarMermaPendiente((rec.items || []).map(it => {
            const supplyMedidaRaw = it.supply_medida || it.unidad || 'u';
            const supplyMedida = canonicalUnit(supplyMedidaRaw);
            const unidadOriginal = it.unidad || supplyMedidaRaw;
            const unidad = normalizarUnidadGuardada(unidadOriginal);
            const esArt = it.article_ref_id != null && Number(it.article_ref_id) !== 0;
            return {
              esArticulo: esArt,
              articleRefId: esArt ? Number(it.article_ref_id) : null,
              supplyId: it.supply_id,
              supplyNombre: it.supply_nombre || it.nombre_insumo_maxi,
              supplyMedida,
              precioRefDB: Number(it.precio_ref_db) || Number(it.supply_precio_base) || Number(it.costo_unitario) || 0,
              codigoMaxi: it.codigo_maxi_insumo || it.codigo_maxi || '',
              cantidad: Number(it.cantidad || 0),
              unidad,
              // Guardamos el valor CRUDO tal cual vino de la DB, antes de canonicalUnit —
              // si el insumo tiene una equivalencia definida literalmente "unidad" (o
              // "docena", etc.), normalizarUnidadGuardada ya la colapsó a "u" (por el alias
              // físico) sin saber todavía que existía esa equivalencia. La pasada de "healing"
              // de más abajo (cuando llegan las equivalencias reales) necesita este valor
              // original para poder recuperar el match, no el ya mangleado.
              unidadOriginal,
              ultimaCompra: it.ultima_compra || null,
              merma: it.merma !== false,
              mermaId: it.merma_id ?? null,
              mermaIds: Array.isArray(it.merma_ids) && it.merma_ids.length
                ? it.merma_ids.map(Number)
                : (it.merma_id != null ? [Number(it.merma_id)] : []),
              pedido: it.pedido !== false,
              secreto: it.secreto === true,
              tipoCosto: it.tipo_costo || 'total',
              observaciones: it.observaciones || '',
              fotosUrls: (() => {
                const arr = it.fotos_urls || it.fotosUrls;
                if (Array.isArray(arr)) return arr.filter(Boolean);
                const legacy = it.foto_url || it.fotoUrl;
                return legacy ? [legacy] : [];
              })(),
              updatedAt: it.updated_at || it.updatedAt || null,
            };
          }))));

          // Costos de sub-recetas (elaborados) en una sola llamada; si falla, se piden de a 4
          const elaboradosIds = (rec.items || [])
            .filter(it => it.tipo_costo !== 'nulo')
            .map(it => it.supply_id)
            .filter(Boolean);

          if (elaboradosIds.length > 0) {
            const token = localStorage.getItem('token') || '';
            const headers = { Authorization: `Bearer ${token}`, 'X-Business-Id': String(insumoBizId), 'Content-Type': 'application/json' };
            const aMapa = (recetasPorId) => {
              const mapa = {};
              Object.entries(recetasPorId || {}).forEach(([id, data]) => { mapa[id] = data; });
              return mapa;
            };
            const aplicar = (mapa) => {
              if (cancelled || Object.keys(mapa).length === 0) return;
              setLocalRecetasElaborados(prev => ({ ...prev, ...mapa }));
            };
            fetch(`${BASE}/insumos/batch-recetas`, {
              method: 'POST', headers, body: JSON.stringify({ ids: elaboradosIds }),
            })
              .then(r => r.json())
              .then(d => { if (!d?.ok) throw new Error('batch'); aplicar(aMapa(d.recetas)); })
              .catch(() => {
                mapConLimite(elaboradosIds, id =>
                  fetch(`${BASE}/businesses/${insumoBizId}/insumos/${id}/receta`, { headers })
                    .then(r => r.json())
                    .then(d => {
                      const r = d?.receta;
                      if (!r) return null;
                      return [String(id), {
                        costoTotal: Number(r.costo_total) || 0,
                        porciones: Number(r.porciones) || 1,
                        precioSugerido: Number(d.precio_sugerido) || 0,
                        rendimientoUnidad: r.rendimiento_unidad || 'porcion',
                        rendimientoPeso: r.rendimiento_peso != null ? Number(r.rendimiento_peso) : null,
                        unidadPeso: r.unidad_peso || null,
                      }];
                    })
                    .catch(() => null)
                ).then(results => {
                  const mapa = {};
                  results.filter(Boolean).forEach(([id, data]) => { mapa[id] = data; });
                  aplicar(mapa);
                });
              });
          }

          // Equivalencias y mermas de todos los ingredientes en una sola llamada (antes eran 2 por ingrediente)
          const supplyIdsConEq = [...new Set((rec.items || []).map(it => it.supply_id).filter(Boolean))];
          if (supplyIdsConEq.length > 0) {
            const token = localStorage.getItem("token") || "";
            fetch(`${BASE}/insumos/batch-detalle`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, "X-Business-Id": String(insumoBizId), "Content-Type": "application/json" },
              body: JSON.stringify({ ids: supplyIdsConEq }),
            })
              .then(r => r.json())
              .then(d => {
                if (cancelled || !d?.ok) return;
                const eqMap = d.equivalencias || {};
                const mermaMap = d.mermas || {};
                setItems(prev => prev.map(it => {
                  if (!it.supplyId) return it;
                  const patch = {};
                  const eqsFrescas = eqMap[String(it.supplyId)];
                  if (eqsFrescas) {
                    patch.equivalencias = eqsFrescas;
                    // Usar unidadOriginal (cruda, tal cual la DB): ver comentario de la versión anterior.
                    patch.unidad = resolverUnidadConEquivalencia(it.unidadOriginal ?? it.unidad, eqsFrescas, it.supplyMedida);
                  }
                  if (mermaMap[String(it.supplyId)]) patch.mermas = mermaMap[String(it.supplyId)];
                  return Object.keys(patch).length ? { ...it, ...patch } : it;
                }));
              })
              .catch(e => console.warn("[RecetaModal] fallo batch-detalle", e));
          }
        } else {
          setNombre(artNombre);
          // Insumo ELABORADO nuevo (todavía sin receta propia): el rendimiento por default
          // arranca en la MISMA unidad física en la que se compra/vende el insumo (kg/gr/
          // lt/ml), en vez de "porción" siempre — así el lote rinde directo en esa unidad,
          // sin necesitar ningún Equivalente para poder usarlo por peso en otra receta.
          // Esto es justo lo que faltaba en recetas viejas con el insumo en kg pero
          // rindiendo en "unidad" sin Equivalente (ver el caso de Suprema al vacío).
          // Si el insumo es "u"/porción (no física), sigue arrancando en "porción".
          const unidadBaseInsumo = canonicalUnit(articulo?.unidad_med || articulo?.medida || '');
          const rendimientoUnidadDefault = (modoInsumo || esElaborado) && ['kg', 'gr', 'lt', 'ml'].includes(unidadBaseInsumo)
            ? unidadBaseInsumo
            : 'porcion';
          setRendimiento(1);
          setRendimientoUnidad(rendimientoUnidadDefault);
          setRendimientoPeso(null);
          setUnidadPeso(null);
          rendimientoCargadoRef.current = { rendimientoUnidad: rendimientoUnidadDefault, rendimientoPeso: null, unidadPeso: null };
          setPctCostoIdeal(resolveObjetivo(null));
          setNotas('');
          setNotasUpdatedAt(null);
          setFoto(null);
          setFotos([]);
          setMetodoCoccion('');
          setTemperatura('');
          setTiempoMin('');
          setPasos([]);
          setPromoRegla('margen'); setPromoOffPct(''); setPromoLlevas(''); setPromoPagas('');
          setItems([]);
        }
      })
      .catch(() => { if (!cancelled) setError('No se pudo cargar la receta'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, businessId, articulo?.id, modoPromoNueva, reloadTick]);

  // Refresca un insumo puntual (mermas, equivalencias, envase, costo, fecha de compra,
  // receta_*) sin recargar toda la lista: trae el insumo fresco del backend y lo mezcla
  // en `insumos`. Se usa cuando un modal anidado en cascada (merma/equivalencias/compras
  // de un insumo o insumo elaborado) cambia algo y hay que reflejarlo en este nivel.
  const refrescarInsumoPuntual = useCallback(async (insumoId) => {
    if (insumoId == null || !businessId) return;
    try {
      const r = await insumoGet(insumoId, insumoBizId);
      const fresh = r?.data;
      if (fresh) {
        // costos_locales/precio_ref_grupo viejos no sobreviven a la mezcla: si quedaban, el precio del
        // local de antes tapaba el nuevo (costo manual) hasta reabrir el modal (Diego 19/11/2026).
        setInsumos(prev => prev.map(i => String(i.id) === String(insumoId)
          ? conPrecioDelLocal({ ...i, precio_ref_grupo: undefined, costos_locales: null, ...fresh })
          : i));
      }
    } catch { /* refresco best-effort: si falla, el usuario puede reabrir el modal */ }
  }, [businessId, insumoBizId]);

  // Refresh en cascada: si un insumo (o insumo elaborado) usado como ingrediente cambió
  // algo en un modal anidado — receta, merma, equivalencia, envase, compra/bonificación —
  // refrescar tanto el insumo (chips/badges) como, si este modal lo usa, la receta entera
  // (la propagación de costo ya persistió en DB).
  useEffect(() => {
    const onCostoChanged = (e) => {
      const changedId = e?.detail?.insumoId;
      if (changedId == null) return;
      refrescarInsumoPuntual(changedId);
      setItems(prev => {
        const loUsa = prev.some(it => String(it.supplyId) === String(changedId));
        if (loUsa) setReloadTick(t => t + 1);
        return prev;   // no muta items acá, solo dispara el reload
      });
    };
    window.addEventListener('receta-elaborado:costo-changed', onCostoChanged);
    return () => window.removeEventListener('receta-elaborado:costo-changed', onCostoChanged);
  }, [refrescarInsumoPuntual]);

  // Recargo a todo un proveedor (Diego 19/11/2026): de los insumos que cambiaron, se refrescan solo
  // los que usa esta receta (los demás no se ven acá; el listado se actualiza al reabrir).
  useEffect(() => {
    const onLote = (e) => {
      const ids = new Set((e?.detail?.insumoIds || []).map(String));
      if (!ids.size) return;
      setItems(prev => {
        prev.forEach(it => { if (it.supplyId != null && ids.has(String(it.supplyId))) refrescarInsumoPuntual(it.supplyId); });
        return prev;
      });
    };
    window.addEventListener('insumos:costos-lote', onLote);
    return () => window.removeEventListener('insumos:costos-lote', onLote);
  }, [refrescarInsumoPuntual]);

  /* ── Enriquecer items con data fresca de insumos ── */
  useEffect(() => {
    if (!insumos.length) return;
    setItems(prev => prev.map(it => {
      if (!it.supplyId) return it;
      const ins = insumos.find(i => String(i.id) === String(it.supplyId));
      if (!ins) return it;
      return {
        ...it,
        ultimaCompra: ins.fecha_ultima_compra
          ? { precio: ins.precio_ultima_compra, fecha: ins.fecha_ultima_compra }
          : it.ultimaCompra,
        precioRefDB: Number(ins.precio_ref) || it.precioRefDB || 0,
        // Sin esto, renombrar el insumo no se veía reflejado en una receta que
        // ya lo tenía cargado como ingrediente y estaba abierta (ItemRow pinta
        // supplyNombre directo, nunca busca el nombre en `insumos`).
        supplyNombre: (ins.nombre || '').trim() || it.supplyNombre,
      };
    }));
  }, [insumos]);

  /* ── usedSupplyIds ── */
  const usedSupplyIds = useMemo(() =>
    new Map(items.map((it, idx) => [String(it.supplyId), idx]).filter(([id]) => id !== 'undefined' && id !== 'null')),
    [items]
  );

  // El mismo insumo puede ir más de una vez (Diego 12/11/2026: 20 g con mamadera para decorar y 50 g
  // en un dip aparte); cada renglón con su cantidad y su observación. Ya no se bloquea el guardado.
  const hasDuplicates = false;

  // ── Ítems con "unidad rota": la unidad guardada ya no es una opción válida para su
  // insumo/elaborado (ej. se corrigió el rendimiento de una sub-receta y la unidad con la
  // que este ingrediente estaba cargado dejó de existir). Mismo criterio que ItemRow (ver
  // opcionesUnidadItem en helpers.js) — repetido acá para: (a) sacarlos del costo total en
  // vez de sumar un número calculado con una unidad que ya no es la que corresponde, y
  // (b) bloquear Guardar hasta que se elijan de nuevo, en vez de dejar la receta guardada
  // con un ingrediente a medio definir.
  const itemsConUnidadRota = useMemo(() => items.filter(it => {
    if (!it.supplyId && !it.articleRefId) return false;
    const insumoData = it.supplyId ? insumos.find(i => String(i.id) === String(it.supplyId)) : null;
    const elabData = it.supplyId ? localRecetasElaborados[String(it.supplyId)] : null;
    return !opcionesUnidadItem(it, insumoData, elabData).esValida;
  }), [items, insumos, localRecetasElaborados]);

  //* ── Costo de un ítem: única fuente de verdad (calcCostoUnitarioItem, compartida con
  //   ItemRow). Antes esta lógica estaba duplicada acá con ligeras diferencias respecto a
  //   la fila (ítems-artículo con tipoCosto "sugerido" daban un número distinto, y el
  //   desperdicio global por defecto mientras la config no cargó también difería: 0% acá
  //   vs 5% en la fila). Unificado, ambos leen exactamente lo mismo. ── */
  const calcCostoItem = useCallback((it) => {
    const cant = Number(it.cantidad) || 0;
    return cant * calcCostoUnitarioItem(it, {
      insumos,
      recetasElaborados: localRecetasElaborados,
      allArticulos,
      objetivoReceta: pctCostoIdeal,
      appConfigDesperdicio: appConfig.desperdicioGlobalPct ?? 5,
    });
  }, [insumos, localRecetasElaborados, allArticulos, pctCostoIdeal, appConfig.desperdicioGlobalPct]);

  // Items ordenados por costo descendente (opcional)
  const itemsOrdenados = useMemo(() => {
    if (!sortByCosto) return items;
    return [...items].sort((a, b) => calcCostoItem(b) - calcCostoItem(a));
  }, [items, sortByCosto, calcCostoItem]);

  const changeItem = useCallback((idx, partial) => {
    setItems(prev => {
      const arr = [...prev];
      arr[idx] = { ...arr[idx], ...partial };
      return arr;
    });
  }, []);

  const removeItem = useCallback((idx) => setItems(prev => prev.filter((_, i) => i !== idx)), []);

  const addItem = useCallback(() => {
    setItems(prev => {
      // Si la última fila no tiene insumo, no agregar otra — solo enfocar la búsqueda
      const last = prev[prev.length - 1];
      if (last && !last.supplyId && !last.articleRefId) {
        setNewItemIndex(prev.length - 1);
        setOpenSearchIdx(prev.length - 1);
        return prev;
      }
      const next = [...prev, {
        supplyId: null, supplyNombre: '', supplyMedida: 'u',
        cantidad: 1,
        unidad: 'u', costoUnitario: '',
        merma: true, pedido: true, tipoCosto: 'total',
        ultimaCompra: null, observaciones: '', updatedAt: null,
      }];
      setNewItemIndex(next.length - 1);
      setOpenSearchIdx(next.length - 1);
      return next;
    });

    // Scroll al final para que el dropdown del search recién abierto sea visible
    requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTo({
          top: bodyRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });
  }, []);

  // ── Agregar un item-artículo (para promos) ──
  const addArticleItem = useCallback(() => {
    setItems(prev => {
      const last = prev[prev.length - 1];
      if (last && !last.supplyId && !last.articleRefId) {
        setNewItemIndex(prev.length - 1);
        setOpenSearchIdx(prev.length - 1);
        return prev;
      }
      const next = [...prev, {
        esArticulo: true,
        articleRefId: null, supplyId: null,
        supplyNombre: '', supplyMedida: 'u',
        cantidad: 1,
        unidad: 'u', costoUnitario: '',
        merma: true, pedido: true, tipoCosto: 'total',
        ultimaCompra: null, observaciones: '', updatedAt: null,
      }];
      setNewItemIndex(next.length - 1);
      setOpenSearchIdx(next.length - 1);
      return next;
    });
    requestAnimationFrame(() => {
      if (bodyRef.current) {
        bodyRef.current.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
      }
    });
  }, []);

  /* ── Cálculos ── */
  const costoTotal = useMemo(() =>
    items.reduce((acc, it) => acc + (itemsConUnidadRota.includes(it) ? 0 : calcCostoItem(it)), 0),
    [items, calcCostoItem, itemsConUnidadRota]);

  // El costo de un elaborado SIEMPRE se expresa por litro o por kilo, nunca por
  // mL/gr — más allá de en qué unidad se haya cargado el rendimiento del lote
  // (ver mismo criterio en costoRecetaService.js, backend). Un rendimiento de
  // "400 ml" divide por 0.4 (litros), no por 400 — si no, el costo quedaba 1000
  // veces más chico del real y parecía "por mL" en vez de "por L".
  const unidadCanonicaRend = (rendimientoUnidad === 'ml' || rendimientoUnidad === 'lt') ? 'lt'
    : (rendimientoUnidad === 'gr' || rendimientoUnidad === 'kg') ? 'kg'
    : rendimientoUnidad;
  const divisorRendCanonico = useMemo(() => {
    const raw = Number(rendimiento) || 1;
    if (rendimientoUnidad === 'ml' || rendimientoUnidad === 'gr') return raw / 1000;
    return raw;
  }, [rendimiento, rendimientoUnidad]);

  // Label para el cuadro "Costo / unidad" según el rendimiento del lote
  const labelPorUnidad = useMemo(() => {
    const unidadStr = {
      porcion: 'porción',
      media_porcion: 'media porción',
      u: 'unidad',
      lt: 'litro',
      kg: 'kilo',
    }[unidadCanonicaRend] || 'porción';
    return `Costo / ${unidadStr} (÷${fmt(divisorRendCanonico)})`;
  }, [divisorRendCanonico, unidadCanonicaRend]);

  // El bloque "Rendimiento del lote" confunde si siempre está a la vista — se muestra
  // minimizado salvo que la receta ya tenga un rendimiento distinto del default (1
  // porción, sin equivalente) o el usuario lo haya abierto a mano. Es solo una cuestión
  // de visibilidad: rendimiento/rendimientoUnidad/rendimientoPeso no cambian, así que
  // el cálculo de costo (costoXRendimiento, divisorRendCanonico, etc. más abajo) no se ve afectado.
  const rendimientoNoDefault = Number(rendimiento) !== 1 || rendimientoUnidad !== 'porcion' || rendimientoPeso != null;
  const rendimientoOpen = rendimientoManualOpen != null ? rendimientoManualOpen : rendimientoNoDefault;

  // ── Detección de cambios reales desde la última carga/guardado ──
  // Antes, autoSave (al cambiar de tab o navegar con las flechas ←/→ entre recetas)
  // guardaba SIEMPRE que hubiera contenido, aunque no se hubiera tocado nada — el
  // "Guardando…" tardaba y la mayoría de las veces no había ningún cambio real.
  // Esta es una "firma" liviana de los campos que el usuario puede editar a mano
  // (no el costoUnitario calculado, que puede moverse solo por precios externos sin
  // que el usuario haya cambiado nada de la receta en sí).
  const buildDirtySnapshot = useCallback(() => JSON.stringify({
    nombre: nombre || '',
    rendimiento: Number(rendimiento) || 1,
    rendimientoUnidad,
    rendimientoPeso: rendimientoPeso ?? null,
    unidadPeso: unidadPeso ?? null,
    notas: notas || '',
    notasUpdatedAt: notasUpdatedAt || null,
    foto: foto || null,
    fotos: fotos || [],
    metodoCoccion: metodoCoccion || '',
    temperatura: temperatura !== '' ? Number(temperatura) : null,
    tiempoMin: tiempoMin !== '' ? Number(tiempoMin) : null,
    pasos: pasos || [],
    almacenamientoFreezer: almacenamientoFreezer || '',
    almacenamientoHeladera: almacenamientoHeladera || '',
    pctCostoIdeal,
    // El sugerido no cuenta como cambio: no se guarda hasta que alguien lo toque (Diego 15/12/2026).
    comensales: comensalesSugerido ? 1 : comensales,
    items: items
      .filter(it => it.supplyId || it.articleRefId)
      .map(it => ({
        supplyId: it.supplyId ?? null,
        articleRefId: it.articleRefId ?? null,
        cantidad: Number(it.cantidad) || 0,
        unidad: it.unidad || 'u',
        tipoCosto: it.tipoCosto || 'total',
        merma: it.merma !== false,
        pedido: it.pedido !== false,
        secreto: it.secreto === true,
        mermaIds: Array.isArray(it.mermaIds) ? it.mermaIds.map(Number) : (it.mermaId != null ? [Number(it.mermaId)] : []),
        observaciones: it.observaciones || '',
        fotosUrls: Array.isArray(it.fotosUrls) ? it.fotosUrls : [],
      })),
  }), [nombre, rendimiento, rendimientoUnidad, rendimientoPeso, unidadPeso, notas, notasUpdatedAt, foto, fotos, metodoCoccion, temperatura, tiempoMin, pasos, almacenamientoFreezer, almacenamientoHeladera, pctCostoIdeal, comensales, comensalesSugerido, items]);

  const pristineSnapshotRef = useRef(null);
  // Lo último que se autoguardó sin cerrar (keepOpen: cambio de pestaña, flechas, cascada).
  // Ese guardado no avisa al padre; si después se cierra «sin cambios», se avisa con esto
  // para que la tabla / el tablero refresquen (Diego 12/11/2026: borraba un ingrediente, se
  // autoguardaba y al cerrar no se actualizaba la pantalla de atrás).
  const autoguardadoSinAvisarRef = useRef(null);
  // Bump-only: fuerza a re-evaluar hayCambiosSinGuardar DESPUÉS de que el efecto de
  // abajo actualiza pristineSnapshotRef — un ref no dispara re-render por sí solo, así
  // que sin esto, el primer render tras cargar/guardar comparaba el snapshot NUEVO
  // contra el pristine VIEJO (todavía no actualizado) y marcaba "hay cambios" por un
  // instante aunque no se tocó nada. useLayoutEffect (no useEffect) para que ese
  // segundo render pase ANTES de pintar — sin parpadeo del número en pantalla.
  const [pristineReady, setPristineReady] = useState(0);
  // Se recalcula cada vez que `receta` cambia (recién cargada/recargada) — en ese
  // punto items/nombre/etc. ya están actualizados en el mismo render.
  useLayoutEffect(() => {
    pristineSnapshotRef.current = receta ? buildDirtySnapshot() : null;
    setPristineReady(v => v + 1);
  }, [receta]);

  // Sin cambios desde la carga: el costo mostrado es el que quedó GUARDADO en la DB
  // (recetas.costo_total, calculado por el backend) — no el recálculo en vivo de acá.
  // Con la receta recién abierta, los dos deberían dar lo mismo; la diferencia real es
  // qué pasa si no coinciden por algún motivo (dato viejo, caché, bug) — ahí la tabla y
  // el modal deben mostrar EXACTAMENTE lo mismo, porque las dos leen el mismo origen.
  // El cálculo en vivo (costoTotal) se sigue usando para previsualizar MIENTRAS se edita
  // (antes de guardar) y para armar el payload que se manda al guardar.
  const hayCambiosSinGuardar = useMemo(() => {
    if (pristineSnapshotRef.current == null) return false;
    return buildDirtySnapshot() !== pristineSnapshotRef.current;
  }, [buildDirtySnapshot, pristineReady]);
  const costoTotalMostrado = useMemo(() => {
    if (servicioMode) return servicioCosto ?? Number(receta?.costo_total || 0);
    if (!hayCambiosSinGuardar && receta && receta.costo_total != null) {
      return Number(receta.costo_total);
    }
    return costoTotal;
  }, [hayCambiosSinGuardar, receta, costoTotal, servicioMode, servicioCosto]);

  // El costo guardado en la DB (el que se muestra arriba cuando no hay cambios, para
  // que coincida con la tabla) puede quedar VIEJO sin que nadie edite nada acá: si un
  // INGREDIENTE (una sub-receta/elaborado) cambió de precio o de rendimiento después de
  // la última vez que se guardó ESTA receta, el recálculo en vivo (costoTotal) ya lo
  // refleja pero el costo_total guardado no, y antes eso no se avisaba — "Costo total"
  // mostraba el número viejo sin ninguna marca de que ya no es el real (justo lo que
  // pasó con Tacómetro: cada ingrediente, revisado uno por uno, daba bien, pero el
  // total de arriba seguía siendo el guardado de antes de corregir Bondiola/Crema Ácida).
  const costoGuardadoDesactualizado = useMemo(() => {
    if (servicioMode) return false;
    if (hayCambiosSinGuardar || !receta || receta.costo_total == null) return false;
    const guardado = Number(receta.costo_total) || 0;
    const tolerancia = Math.max(1, guardado * 0.01);
    return Math.abs(costoTotal - guardado) > tolerancia;
  }, [hayCambiosSinGuardar, receta, costoTotal, servicioMode]);

  // Divisor efectivo: si hay peso equivalente (unidad no medible), usar ese; sino el rendimiento
  // El divisor del costo SIEMPRE es la cantidad de rendimiento (no el peso equivalente),
  // ya canonicalizado a litro/kilo cuando el rendimiento se cargó en ml/gr (ver arriba).
  const costoXRendimiento = divisorRendCanonico > 0 ? costoTotalMostrado / divisorRendCanonico : 0;
  // Redondeado con el mismo criterio elegido en Configuración (múltiplo más cercano),
  // igual que los precios manuales/aumentos masivos en la tabla de artículos.
  // Venta sin promo: suma de los precios de venta de los componentes-artículo
  const ventaSinPromo = useMemo(() => {
    if (!promoMode) return 0;
    return items.reduce((acc, it) => {
      if (!it.articleRefId) return acc;
      const p = getPrecioSinPromo ? getPrecioSinPromo(it.articleRefId) : 0;
      return acc + (Number(p) || 0) * (Number(it.cantidad) || 0);
    }, 0);
  }, [items, promoMode, getPrecioSinPromo]);
  const precioSugeridoCrudo = pctCostoIdeal > 0 ? costoXRendimiento / (pctCostoIdeal / 100) : 0;
  const precioSugeridoMargen = precioSugeridoCrudo > 0
    ? aplicarRedondeo(precioSugeridoCrudo, appConfig.redondeoPrecios)
    : 0;
  // Promo con regla '% off' o 'llevás N, pagás M': el precio sale de la venta sin promo, no del margen.
  const reglaPromoActiva = promoMode && (promoRegla === 'off' || promoRegla === 'nxm') ? promoRegla : null;
  // Llevás N, pagás M: «llevás» ES la cantidad del artículo de la promo (de ahí sale el costo), así que
  // se muestran atados — cambiar uno cambia el otro (Diego 11/11/2026).
  const idxArticuloPromo = items.findIndex(it => it.articleRefId);
  const promoLlevasEf = promoRegla === 'nxm' && idxArticuloPromo >= 0
    ? String(Number(items[idxArticuloPromo].cantidad) || '')
    : promoLlevas;
  const cambiarLlevas = (v) => {
    setPromoLlevas(v);
    if (promoRegla === 'nxm' && idxArticuloPromo >= 0 && Number(v) > 0) {
      setItems(prev => prev.map((it, i) => (i === idxArticuloPromo ? { ...it, cantidad: Number(v) } : it)));
    }
  };
  const precioPorRegla = (() => {
    if (!reglaPromoActiva || !(ventaSinPromo > 0)) return 0;
    if (reglaPromoActiva === 'off') {
      const off = Number(promoOffPct);
      if (!(off > 0 && off < 100)) return 0;
      return aplicarRedondeo(ventaSinPromo * (1 - off / 100), appConfig.redondeoPrecios);
    }
    const n = Number(promoLlevasEf), m = Number(promoPagas);
    if (!(n > 0 && m > 0 && m <= n)) return 0;
    return aplicarRedondeo(ventaSinPromo * m / n, appConfig.redondeoPrecios);
  })();
  const etiquetaRegla = reglaPromoActiva === 'off'
    ? `${fmt(Number(promoOffPct) || 0, 0)}% off`
    : reglaPromoActiva === 'nxm' ? `${promoLlevasEf || 'N'}x${promoPagas || 'M'}` : null;
  const precioSugerido = reglaPromoActiva ? precioPorRegla : precioSugeridoMargen;

  // Precio de la promo y de su artículo, atados (solo % off y llevás N pagás M):
  //  - un solo artículo: mover el precio de la promo recalcula el del artículo (y al revés);
  //  - combo: mover el precio de la promo no toca los artículos, recalcula el % off; tope = venta sin promo.
  // El paso de + / − es el redondeo de Configuración.
  const pasoPrecio = Number(appConfig.redondeoPrecios) > 0 ? Number(appConfig.redondeoPrecios) : 100;
  const articulosDePromo = items.filter(it => it.articleRefId);
  const articuloUnicoPromo = articulosDePromo.length === 1 ? articulosDePromo[0] : null;
  const factorRegla = (() => {
    if (reglaPromoActiva === 'off') { const off = Number(promoOffPct); return off > 0 && off < 100 ? 1 - off / 100 : 0; }
    if (reglaPromoActiva === 'nxm') { const n = Number(promoLlevasEf), m = Number(promoPagas); return n > 0 && m > 0 && m <= n ? m / n : 0; }
    return 0;
  })();
  const precioArticuloUnico = articuloUnicoPromo ? Number(getPrecioSinPromo(articuloUnicoPromo.articleRefId)) || 0 : 0;
  const cambiarPrecioArticuloPromo = (articleRefId, precio) => {
    const v = aplicarRedondeo(Number(precio) || 0, appConfig.redondeoPrecios);
    if (!(v > 0)) return;
    setPreciosArticuloPromo(prev => ({ ...prev, [String(articleRefId)]: v }));
  };
  const fijarPrecioPromo = (precio) => {
    let v = Number(precio) || 0;
    if (!(v > 0) || !reglaPromoActiva) return;
    if (articuloUnicoPromo) {
      const cant = Number(articuloUnicoPromo.cantidad) || 0;
      if (!(cant > 0) || !(factorRegla > 0)) return;
      cambiarPrecioArticuloPromo(articuloUnicoPromo.articleRefId, v / (cant * factorRegla));
    } else if (reglaPromoActiva === 'off' && ventaSinPromo > 0) {
      v = Math.min(v, ventaSinPromo);   // un combo no puede costar más que sus artículos sueltos
      const off = (1 - v / ventaSinPromo) * 100;
      setPromoOffPct(String(Math.round(off * 10) / 10));
    }
  };
  // Con un solo artículo el paso se da en el precio del artículo (si no, el redondeo del artículo puede
  // devolver la promo al mismo precio y el botón «no hace nada»); en un combo, en el precio de la promo.
  const ajustarPrecioPromo = (signo) => (articuloUnicoPromo
    ? cambiarPrecioArticuloPromo(articuloUnicoPromo.articleRefId, precioArticuloUnico + signo * pasoPrecio)
    : fijarPrecioPromo((precioSugerido || 0) + signo * pasoPrecio));
  // Editar el precio sugerido "al revés": el usuario tipea el $ que quiere vender y
  // se despeja qué % de costo implica — mismo guardado que la barrita (commitObjetivo).
  // Artículo común: el precio que se escribe (cualquier importe) o se mueve con + / − (paso = redondeo)
  // queda como nuevo precio; se guarda enseguida, con una pausa para no mandar un guardado por clic.
  const esArticuloComun = !promoMode && !modoInsumo;
  const guardarNuevoPrecioTimer = useRef(null);
  const fijarPrecioNuevoProd = (precio) => {
    const v = Math.round(Number(precio) || 0);
    if (!(v > 0) || !articulo?.id) return;
    setPrecioNuevoProd(v);
    clearTimeout(guardarNuevoPrecioTimer.current);
    guardarNuevoPrecioTimer.current = setTimeout(() => {
      try { onPriceConfigSave?.({ scope: 'articulo', scopeId: String(articulo.id), precioManual: v }); } catch { }
    }, 700);
  };
  const ajustarPrecioProd = (signo) => {
    const base = Number(precioNuevoProd) > 0 ? Number(precioNuevoProd) : (precioSugerido || precioActual || 0);
    fijarPrecioNuevoProd(aplicarRedondeo(base + signo * pasoPrecio, appConfig.redondeoPrecios));
  };
  const commitPrecioSugerido = (val) => {
    const precio = Number(val);
    if (reglaPromoActiva) { fijarPrecioPromo(precio); return; }
    if (esArticuloComun) { fijarPrecioNuevoProd(precio); return; }
    if (!(precio > 0) || !(costoXRendimiento > 0)) return;
    commitObjetivo((costoXRendimiento / precio) * 100);
  };
  const pctCostoActual = precioActual > 0 ? (costoXRendimiento / precioActual) * 100 : null;
  const estaPorDebajo = precioActual > 0 && precioSugerido > 0 && precioActual < precioSugerido;

  const sugeridoExcedeVenta = promoMode && ventaSinPromo > 0 && precioSugerido > ventaSinPromo;

  const handleSave = async ({ keepOpen = false, itemsOverride = null } = {}) => {
    setError('');
    setPendingApproval(false);

    // Sin cambios reales desde la última carga/guardado: no hay nada que mandar al
    // backend. keepOpen (autoSave/flechas) → no-op total. Si no, cerrar como si
    // hubiera guardado (no hay nada pendiente). EXCEPTO si el costo guardado quedó
    // desactualizado (algún ingrediente cambió de precio desde afuera) — ahí SÍ hay
    // algo real para guardar aunque ningún campo se haya tocado a mano: el
    // costo_total nuevo. Sin esta excepción, clickear "Guardar" frente al aviso de
    // "el costo guardado no coincide" no hacía nada (el snapshot de campos daba
    // igual) y el aviso quedaba ahí para siempre.
    // itemsOverride (deshacer la promo) siempre guarda: sin esto el snapshot daba «sin cambios» y no hacía nada.
    if (!itemsOverride && !modoPromoNueva && !convertirEnPromo && pristineSnapshotRef.current != null && !costoGuardadoDesactualizado) {
      const snapshotActual = buildDirtySnapshot();
      if (snapshotActual === pristineSnapshotRef.current) {
        if (!keepOpen) {
          if (autoguardadoSinAvisarRef.current) {
            const aviso = autoguardadoSinAvisarRef.current;
            autoguardadoSinAvisarRef.current = null;
            onSaved?.(aviso);
          }
          onClose?.();
        }
        return;
      }
    }

    // ── Modo promo nueva: crear artículo-promo vía endpoint dedicado ──
    // «Convertir en promo» un artículo que YA existe no crea otro: arma la promo sobre ese mismo artículo
    // (rama de abajo, PUT). Antes hacía POST y quedaba un artículo manual duplicado con el mismo nombre
    // (Diego 12/11/2026: «crear una promo duplicaba el producto»).
    if (modoPromoNueva || (convertirEnPromo && !articulo?.id)) {
      if (!nombre.trim()) { setError('Poné un nombre para la promoción'); return; }
      // Mismo nombre que un artículo que ya existe = duplicado (así quedaron 3 «Merienda kidspark alfajor negro»).
      const yaExiste = (allArticulos || []).find(a => String(a.nombre || '').trim().toLowerCase() === nombre.trim().toLowerCase());
      if (yaExiste) {
        setError(`Ya existe «${String(yaExiste.nombre).trim()}» (#${yaExiste.id ?? yaExiste.articulo_id}). Para que sea promo, abrí ese artículo y pasalo a Promoción; si es otra promo, cambiale el nombre.`);
        return;
      }
      const comps = items
        .filter(it => Number(it.articleRefId) && Number(it.articleRefId) !== 0)
        .filter(it => Number(it.articleRefId) !== Number(articulo?.id))   // nunca la promo dentro de sí misma
        .map(it => ({
          articleId: Number(it.articleRefId),
          cantidad: Number(it.cantidad) || 1,
          unidad: it.unidad || 'u',
        }));
      const insus = items
        .filter(it => it.supplyId && !it.articleRefId)
        .map(it => ({
          insumoId: Number(it.supplyId),
          cantidad: Number(it.cantidad) || 1,
          unidad: it.unidad || 'u',
        }));
      if (comps.length < 1) { setError('Agregá al menos un artículo a la promoción'); return; }
      setSaving(true);
      try {
        const token = localStorage.getItem('token') || '';
        const res = await fetch(`${BASE}/businesses/${businessId}/promociones`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Business-Id': String(businessId),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nombre: nombre.trim(),
            componentes: comps,
            insumos: insus,
            porcentajeVenta: pctCostoIdeal,
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d?.error || d?.message || `Error ${res.status}`);
        }
        setSuccess(true);
        try { window.dispatchEvent(new CustomEvent('articulos:updated')); } catch { }
        onSaved?.({ __promoCreated: true });
        if (!keepOpen) setTimeout(() => onClose?.(), 600);
      } catch (e) {
        setError(e.message || 'No se pudo crear la promoción');
      } finally {
        setSaving(false);
      }
      return;
    }

    // ── Editar una promo YA EXISTENTE (agregar/quitar/ajustar componentes) ──
    // Antes esta rama no existía: esPromo nunca se chequeaba acá (solo en
    // handleDelete), así que guardar una promo ya creada caía en el guardado
    // genérico de receta de más abajo — que no actualiza la promo real, por
    // eso los cambios no quedaban guardados.
    // Con itemsOverride (deshacer la promo → producto) NO: tiene que ir al guardado común, que deja
    // es_promo = FALSE. Antes esta rama lo agarraba igual y la volvía a guardar como promo (Diego 11/11/2026:
    // «si quiero deshacer la promo no me deja»).
    if ((esPromo || convertirEnPromo) && articulo?.id && !itemsOverride) {
      const comps = items
        .filter(it => Number(it.articleRefId) && Number(it.articleRefId) !== 0)
        .filter(it => Number(it.articleRefId) !== Number(articulo.id))   // nunca la promo dentro de sí misma
        .map(it => ({
          articleId: Number(it.articleRefId),
          cantidad: Number(it.cantidad) || 1,
          unidad: it.unidad || 'u',
        }));
      const insus = items
        .filter(it => it.supplyId && !it.articleRefId)
        .map(it => ({
          insumoId: Number(it.supplyId),
          cantidad: Number(it.cantidad) || 1,
          unidad: it.unidad || 'u',
        }));
      if (comps.length < 1) { setError('La promoción necesita al menos un artículo componente'); return; }
      setSaving(true);
      try {
        const token = localStorage.getItem('token') || '';
        const res = await fetch(`${BASE}/businesses/${businessId}/promociones/${articulo.id}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Business-Id': String(businessId),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nombre: (nombre || artNombre || '').trim(),
            componentes: comps,
            insumos: insus,
            porcentajeVenta: pctCostoIdeal,
            comensales: comensalesSugerido ? 1 : comensales,
          }),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d?.error || d?.message || `Error ${res.status}`);
        }
        // El PUT de la promo solo renombra la receta: el nombre del ARTÍCULO (el que muestra la tabla)
        // se cambia aparte, igual que en un producto (Diego 12/11/2026: «cambié el nombre y no impactó en la tabla»).
        const nombrePromoNuevo = (nombre || '').trim();
        if (nombrePromoNuevo && nombrePromoNuevo !== (artNombre || '').trim()) {
          const rn = await fetch(`${BASE}/businesses/${businessId}/articles/${articulo.id}`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId), 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre: nombrePromoNuevo }),
          });
          if (!rn.ok) {
            const d = await rn.json().catch(() => ({}));
            throw new Error('La promoción se guardó, pero no se pudo cambiar el nombre: ' + (d?.message || d?.error || `Error ${rn.status}`));
          }
        }
        setSuccess(true);
        try { window.dispatchEvent(new CustomEvent('articulos:updated')); } catch { }
        onSaved?.({ __promoUpdated: true, article_id: articulo.id });
        if (!keepOpen) setTimeout(() => onClose?.(), 600);
      } catch (e) {
        setError(e.message || 'No se pudo actualizar la promoción');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Filtrar filas vacías: vale si tiene insumo (supplyId) o artículo (articleRefId)
    const itemsBase = itemsOverride || items;
    const itemsValidos = itemsBase.filter(it => it.supplyId || it.articleRefId);
    const tieneContenido = itemsValidos.length > 0 || notas || foto || fotos.length > 0 || pctCostoIdeal !== 30 || servicioMode; if (!tieneContenido && !itemsOverride) { setError('Agregá al menos un ingrediente'); return; }
    if (hasDuplicates) { setError('Hay ingredientes duplicados'); return; }
    // No guardar con un ingrediente a medio definir: si su unidad ya no es válida (la
    // sub-receta/equivalente de ese insumo cambió), hay que elegirle una unidad de nuevo
    // antes de poder guardar — igual que un ingrediente recién agregado no cuenta hasta
    // que se le define cantidad y unidad.
    if (itemsConUnidadRota.length > 0 && !itemsOverride) {
      setError(`Hay ${itemsConUnidadRota.length} ingrediente(s) con una unidad que ya no es válida — elegí otra unidad en ${itemsConUnidadRota.length === 1 ? 'esa fila' : 'esas filas'} (quedaron marcadas en naranja) antes de guardar.`);
      return;
    }

    // ── Esto es la receta propia de un insumo ELABORADO y cambié su rendimiento/
    // Equivalente: si eso deja sin una unidad válida a ingredientes de OTRAS recetas
    // que usan este insumo, avisar ANTES de guardar — quien edita tiene que saber qué
    // está rompiendo. No se arregla solo ni se bloquea para siempre: la receta rota
    // queda marcada (ver itemsConUnidadRota) para que la revisen cuando la abran.
    if ((modoInsumo || esElaborado) && articulo?.id && !itemsOverride) {
      const antes = rendimientoCargadoRef.current;
      const cambioRendimiento = antes.rendimientoUnidad !== rendimientoUnidad
        || Number(antes.rendimientoPeso || 0) !== Number(rendimientoPeso || 0)
        || (antes.unidadPeso || '') !== (unidadPeso || '');
      if (cambioRendimiento) {
        try {
          const r = await insumoUsoList(articulo.id, insumoBizId);
          const usos = Array.isArray(r?.uso) ? r.uso : [];
          const opcionesAntes = unidadesValidasElaborado(antes);
          const opcionesNuevas = unidadesValidasElaborado({ rendimientoUnidad, rendimientoPeso, unidadPeso });
          // Solo avisar por ingredientes que ESTE cambio deja inválidos — no por los
          // que ya estaban rotos de antes (ej. un ingrediente en "gr" sobre un
          // rendimiento que ya rendía en volumen). Sin esto, cambiar de unidad sin
          // tocar la familia (ml→lt, gr→kg — mismas opciones válidas) disparaba la
          // misma alarma que una ruptura real, por una inconsistencia que no tenía
          // nada que ver con el cambio que se acababa de hacer.
          const rotos = usos.filter(u => {
            if (!u.unidad) return false;
            const u_u = canonicalUnit(u.unidad);
            const eraValida = opcionesAntes.includes(u_u);
            const esValidaAhora = opcionesNuevas.includes(u_u);
            return eraValida && !esValidaAhora;
          });
          if (rotos.length > 0) {
            const ok = await confirmarRompeUnidades(rotos);
            if (!ok) return;
          }
        } catch { /* si falla este chequeo, no bloquear el guardado por eso */ }
      }
    }

    const itemsOrdenados = [...itemsValidos].sort((a, b) => calcCostoItem(b) - calcCostoItem(a));
    setItems(itemsOrdenados);

    const payload = {
      nombre: nombre || artNombre,
      porciones: Math.max(0.001, Number(rendimiento) || 1),
      porcentajeVenta: pctCostoIdeal,
      rendimientoUnidad,
      rendimientoPeso,
      unidadPeso,
      notas,
      notasUpdatedAt: notasUpdatedAt || null,
      foto,
      fotos,
      metodoCoccion,
      temperatura: temperatura !== '' ? Number(temperatura) : null,
      tiempoMin: tiempoMin !== '' ? Number(tiempoMin) : null,
      pasos,
      almacenamientoFreezer,
      almacenamientoHeladera,
      ...(!modoInsumo ? { comensales: comensalesSugerido ? 1 : comensales } : {}),
      ...(promoMode ? {
        promoRegla,
        promoOffPct: promoRegla === 'off' ? Number(promoOffPct) || null : null,
        promoLlevas: promoRegla === 'nxm' ? Number(promoLlevasEf) || null : null,
        promoPagas: promoRegla === 'nxm' ? Number(promoPagas) || null : null,
      } : {}),
      items: itemsOrdenados.map(it => {
        let precioRefDbItem = Number(it.precioRefDB) || 0;
        // ── Costo unitario CON merma: derivado de calcCostoItem (única fuente de verdad
        //    del costo en vivo). calcCostoItem devuelve cant × precioU, así que dividimos
        //    por la cantidad para obtener el unitario que se persiste. Antes se recalculaba
        //    aparte sin factorMerma → recetas.costo_total quedaba sin merma. ──
        const cantItem = Number(it.cantidad) || 0;
        const costoItemTotal = calcCostoItem(it);
        let costoUnitario = cantItem > 0 ? costoItemTotal / cantItem : 0;
        // Ingrediente-elaborado: el costo ya se calcula SIEMPRE en vivo (ver calcCosto.js),
        // así que lo que se persiste tiene que ser ese valor en vivo — nunca lo que haya
        // quedado en it.precioRefDB de cuando se agregó. Si no se pisa acá, cada guardado
        // reescribía el precio congelado viejo en la DB sin que nadie lo tocara.
        const insumoDataItem = it.supplyId ? insumos.find(i => String(i.id) === String(it.supplyId)) : null;
        const esElaboradoItem = !!it.supplyId
          && insumoDataItem?.costo_efectivo_origen !== 'compra'
          && !!localRecetasElaborados[String(it.supplyId)];
        if (it.articleRefId || esElaboradoItem) {
          precioRefDbItem = costoUnitario;
        }
        return {
          supplyId: it.supplyId,
          articleRefId: it.articleRefId ?? null,
          cantidad: Number(it.cantidad) || 0,
          unidad: it.unidad || 'u',
          precioRefDb: precioRefDbItem,
          costoUnitario,
          merma: it.merma !== false,
          mermaId: Array.isArray(it.mermaIds) && it.mermaIds.length
            ? Number(it.mermaIds[0])
            : (it.mermaId ?? null),
          mermaIds: Array.isArray(it.mermaIds)
            ? it.mermaIds.map(Number)
            : (it.mermaId != null ? [Number(it.mermaId)] : []),
          pedido: it.pedido !== false,
          secreto: it.secreto === true,
          tipoCosto: it.tipoCosto || 'total',
          observaciones: it.observaciones || '',
          fotosUrls: Array.isArray(it.fotosUrls) ? it.fotosUrls : (it.fotoUrl ? [it.fotoUrl] : []),
          updatedAt: it.updatedAt || new Date().toISOString(),
        };
      }),
    };

    setSaving(true);
    try {
      const postUrl = saveRecetaUrl || `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta`;
      const token = localStorage.getItem('token') || '';
      const res = await fetch(postUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Business-Id': String(businessId),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || d?.error || `Error ${res.status}`);
      }
      const json = await res.json();

      // Staff: no se aplicó nada, queda como propuesta — cortar acá antes de
      // cualquier efecto secundario (renombrar, mover a Promociones, etc.) que
      // asume que la receta real cambió.
      if (json?.pending) {
        setPendingApproval(true);
        setSaving(false);
        if (!keepOpen) setTimeout(() => onClose?.(), 1800);
        return;
      }

      const saved = json?.receta ?? json;
      setReceta(saved);
      // Quedó idéntica a la receta de otros artículos → se vincularon solos: mostrarlos.
      if (json?.autoVinculo) {
        loadGemelosGroup();
        try { window.dispatchEvent(new CustomEvent('article:links-changed')); } catch { }
      }
      setSuccess(true);

      // Promo atada (% off o llevás N pagás M): su nuevo precio es el que sale de la regla, directo
      // (Diego 11/11/2026: «cambia, no propone, están atados»).
      if (reglaPromoActiva && precioPorRegla > 0 && articulo?.id) {
        try {
          // Primero los artículos cuyo precio se cambió desde la promo, después la promo.
          Object.entries(preciosArticuloPromo).forEach(([id, precio]) => {
            if (Number(precio) > 0) onPriceConfigSave?.({ scope: 'articulo', scopeId: String(id), precioManual: Number(precio) });
          });
          onPriceConfigSave?.({ scope: 'articulo', scopeId: String(articulo.id), precioManual: precioPorRegla });
        } catch { /* el guardado de la receta ya está hecho */ }
      }

      // Avisar SIEMPRE que se guardó la receta de un insumo/elaborado (cambie o no
      // el nombre) — sin esto, la tabla de Insumos (InsumosMain.jsx) solo refrescaba
      // cuando además se renombraba, así que el costo y el estado "elaborado" quedaban
      // desactualizados en la tabla hasta recargar la página entera.
      if (modoInsumo || esElaborado) {
        try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: articulo.id } })); } catch { }
      }

      // ── Si cambió el nombre, renombrar también el artículo/insumo ──
      const nombreNuevo = (nombre || '').trim();
      if (nombreNuevo && nombreNuevo !== (artNombre || '').trim() && articulo?.id) {
        try {
          if (modoInsumo || esElaborado) {
            // Insumo (elaborado o no)
            await insumoUpdate(articulo.id, { nombre: nombreNuevo }, insumosBizId || businessId);
          } else {
            // Artículo (incluye promos)
            const renameRes = await fetch(`${BASE}/businesses/${businessId}/articles/${articulo.id}`, {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${token}`,
                'X-Business-Id': String(businessId),
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ nombre: nombreNuevo }),
            });
            if (!renameRes.ok) {
              const d = await renameRes.json().catch(() => ({}));
              throw new Error(d?.message || d?.error || `Error ${renameRes.status}`);
            }
          }
          try {
            window.dispatchEvent(new CustomEvent('articulos:updated'));
            // Con detail.insumoId: sin esto, el listener compartido de RecetaModal
            // (mismo handler que insumo:equivalencias-changed) no tiene forma de
            // saber a qué insumo aplica y no hace nada — quedaba el nombre viejo
            // en cualquier otra receta que lo usa como ingrediente y ya está abierta.
            window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: articulo.id } }));
          } catch { }
        } catch (e) {
          console.warn('[rename] no se pudo actualizar el nombre:', e.message);
          setError('La receta se guardó, pero no se pudo actualizar el nombre del ' + (modoInsumo || esElaborado ? 'insumo' : 'artículo') + '.');
        }
      }

      // ── Promo: el artículo se queda en su agrupación (Diego 11/11: antes se MOVÍA a
      //    "Promociones"). Promociones es un resumen que lista las promos estén donde estén.
      try { window.dispatchEvent(new CustomEvent('receta:saved', { detail: { articleId: articulo?.id } })); } catch { }

      // ← Propagar a gemelos si los hay
      if (gemelosGroup?.members?.length > 1) {
        fetch(
          `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta/propagate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'X-Business-Id': String(businessId),
              'Content-Type': 'application/json',
            },
          }
        ).catch(e => console.warn('[handleSave] propagate falló:', e.message));
      }

      // En autoguardado (keepOpen) no propagamos onSaved: el padre refetchea/cierra
      // y desmonta el modal en medio de la edición. Solo propagamos al guardar de verdad
      // (lo autoguardado se avisa al cerrar: ver autoguardadoSinAvisarRef).
      const avisoGuardado = {
          ...saved,
          article_id: articulo.id,
          costo_total: saved?.costo_total ?? costoTotal,
          costo_por_porcion: saved?.costo_unitario ?? costoXRendimiento,
          precio_sugerido: json?.precio_sugerido ?? precioSugerido,
          porciones: Math.max(1, Number(rendimiento) || 1),
      };
      if (keepOpen) { autoguardadoSinAvisarRef.current = avisoGuardado; invalidarConsumo(); }
      if (!keepOpen) {
        autoguardadoSinAvisarRef.current = null;
        onSaved?.({
          ...saved,
          article_id: articulo.id,
          // El backend ya recalculó y persistió costo_total/costo_unitario (recalcularCostoReceta)
          // antes de responder acá — usar ESE valor, no el recálculo en vivo del modal, para que
          // lo que se muestra en la tabla apenas se guarda sea el mismo dato que quedó en la DB.
          costo_total: saved?.costo_total ?? costoTotal,
          costo_por_porcion: saved?.costo_unitario ?? costoXRendimiento,
          precio_sugerido: json?.precio_sugerido ?? precioSugerido,
          porciones: Math.max(1, Number(rendimiento) || 1),
        });
        setTimeout(() => onClose(), 1200);
      }
    } catch (err) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  /* ── Borrar receta ── */
  const handleDelete = async () => {
    setConfirmDelete(false);
    setDeleting(true);
    setError('');
    try {
      const token = localStorage.getItem('token') || '';

      // Promo: desarmar todo (receta, artículo-promo, agrupación) vía endpoint dedicado
      if (esPromo) {
        const res = await fetch(`${BASE}/businesses/${businessId}/promociones/${articulo.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d?.error || d?.message || `Error ${res.status}`);
        }
        try {
          window.dispatchEvent(new CustomEvent('articulos:updated'));
          window.dispatchEvent(new CustomEvent('insumos:updated'));
        } catch { }
        onSaved?.({ article_id: articulo.id, deleted: true });
        onClose();
        return;
      }

      // En modo insumo la receta vive en insumo_id, no en article_id
      const deleteUrl = modoInsumo
        ? `${BASE}/businesses/${businessId}/insumos/${articulo.id}/receta`
        : `${BASE}/businesses/${businessId}/articles/${articulo.id}/receta`;
      const res = await fetch(deleteUrl, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Business-Id': String(businessId),
        },
      });
      // Si tira 404, la receta no existe a nivel article_id (lo más común: este
      // artículo es gemelo y la receta real vive en otro miembro del grupo).
      // Seguimos con la auto-desvinculación: el efecto para el usuario es el mismo.
      if (!res.ok && !(res.status === 404 && !modoInsumo)) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d?.message || `Error ${res.status}`);
      }
      // Sacar el artículo del grupo de gemelos (autodesvinculación).
      // El resto de gemelos mantiene su receta igual — consistente con "quitar de vinculación" en la tabla.
      if (!modoInsumo && gemelosGroup?.groupId) {
        try {
          await fetch(
            `${BASE}/businesses/${businessId}/article-links/${gemelosGroup.groupId}/members/${articulo.id}`,
            { method: 'DELETE', headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) } }
          );
          try { window.dispatchEvent(new CustomEvent('article:links-changed')); } catch { }
        } catch (e) {
          console.warn('[handleDelete] no se pudo autodesvincular:', e.message);
        }
      }
      // Notificar al padre que la receta fue borrada (costoTotal=0)
      onSaved?.({
        article_id: articulo.id,
        costo_total: 0,
        costo_por_porcion: 0,
        precio_sugerido: 0,
        porciones: 1,
        deleted: true,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Error al borrar la receta');
    } finally {
      setDeleting(false);
    }
  };

  const handleClose = useCallback(async () => {
    if (saving || deleting) return;
    if (!(await puedeDejarFicha())) return;
    // La bandera solo protege el autoguardado PUNTUAL disparado justo después de un
    // reemplazo de insumo (para no pisar con estado viejo lo que el reemplazo ya
    // escribió). Antes, al cerrar con la bandera prendida se salteaba el guardado
    // para siempre en el resto de la sesión — cualquier edición hecha después del
    // reemplazo se perdía sin aviso al cerrar. Ahora solo se consume acá y se sigue
    // el flujo normal (que ya sabe no hacer nada si de verdad no hay cambios).
    if (skipAutoSaveRef.current) skipAutoSaveRef.current = false;
    const tieneContenido = items.length > 0 || notas || foto;
    // Un ítem "incompleto" es el que no tiene NI supplyId NI articleRefId (fila sin
    // terminar de elegir insumo/artículo) — antes esto exigía supplyId siempre, así
    // que en cualquier promo (sus componentes-artículo usan articleRefId, con
    // supplyId null a propósito) esta condición daba falso y nunca guardaba al cerrar.
    if (tieneContenido && !hasDuplicates && !items.some(it => !it.supplyId && !it.articleRefId)) {
      await handleSave();
    } else {
      if (autoguardadoSinAvisarRef.current) {
        const aviso = autoguardadoSinAvisarRef.current;
        autoguardadoSinAvisarRef.current = null;
        onSaved?.(aviso);
      }
      onClose();
    }
  }, [saving, deleting, items, notas, foto, hasDuplicates, handleSave, puedeDejarFicha]);

  const handleCancel = useCallback(() => {
    if (saving || deleting) return;
    onClose();
  }, [saving, deleting, onClose]);

  // ── Autoguardado sin cerrar: reusa handleSave con keepOpen, respetando los guards.
  // Se dispara al cambiar de pestaña (saliendo de "receta") y al abrir una receta hija en cascada.
  const autoSave = useCallback(async () => {
    if (saving || deleting) return;
    // Se consume acá (una sola vez): protege únicamente el autoguardado disparado
    // justo después de un reemplazo de insumo, no todos los que vengan después.
    if (skipAutoSaveRef.current) { skipAutoSaveRef.current = false; return; }
    if (modoPromoNueva || convertirEnPromo) return;  // promo en creación: aún sin datos válidos
    if (modoInsumo && tab !== 'receta') return;  // merma/equivalencias/compras guardan por su cuenta
    const tieneContenido = items.length > 0 || notas || foto;
    // Mismo criterio que handleClose: incompleto = sin supplyId NI articleRefId.
    if (tieneContenido && !hasDuplicates && !items.some(it => !it.supplyId && !it.articleRefId)) {
      await handleSave({ keepOpen: true });
    }
  }, [saving, deleting, modoInsumo, tab, items, notas, foto, hasDuplicates, handleSave, modoPromoNueva]);

  // Lo que se edita desde el celular (comensales y cantidades, Diego 30/11/2026) se guarda solo, sin
  // botón Guardar: el tick cambia en el mismo render que el dato, así autoSave ya lo ve.
  const [guardarCelTick, setGuardarCelTick] = useState(0);
  // Agregar o quitar ingredientes desde el celular (Diego 01/12/2026). El ingrediente se arma con la misma
  // cuenta que el buscador de la compu (ItemRow.selectInsumo): costo por unidad, unidad y la merma default.
  const [agregarCelOpen, setAgregarCelOpen] = useState(false);
  const agregarIngredienteCel = async ({ ins, cantidad, unidad }) => {
    const base = { merma: true, pedido: true, tipoCosto: 'total', observaciones: '', updatedAt: null, cantidad, unidad };
    let nuevo;
    if (ins._tipo === 'articulo') {
      nuevo = { ...base, esArticulo: true, articleRefId: Number(ins.id), supplyId: null, supplyNombre: ins.nombre, supplyMedida: 'u',
        precioRefDB: Number(ins.costoTotal) || Number(ins.precio) || 0, codigoMaxi: ins.codigo || ins.codigo_maxi || '', ultimaCompra: null };
    } else {
      const precioRef = Number(ins.precio_ref) || Number(ins.precio_promedio_periodo) || Number(ins.precio_promedio)
        || Number(ins.precio_ultima_compra) || Number(ins.precio_ultimo) || Number(ins.precio) || 0;
      let medida = canonicalUnit(ins.unidad_med || ins.medida || 'u');
      let costoUnidad = precioRef;
      const rendU = canonicalUnit(ins.receta_rend_unidad || '');
      const peso = Number(ins.receta_rend_peso) || 0;
      const uPeso = canonicalUnit(ins.receta_unidad_peso || '');
      if (ins.receta_rend_unidad) {
        if (['kg', 'gr', 'lt', 'ml', 'l'].includes(rendU)) medida = rendU;
        else if (peso > 0 && uPeso && canonicalUnit(unidad) !== 'u') { medida = uPeso; costoUnidad = precioRef / peso; }
        else medida = 'u';   // por unidad: el costo es el de una porción (precio_ref)
      }
      nuevo = { ...base, supplyId: ins.id, supplyNombre: ins.nombre, supplyMedida: medida, precioRefDB: costoUnidad,
        codigoMaxi: ins.codigo_maxi || ins.codigo_mostrar || '',
        ultimaCompra: ins.fecha_ultima_compra ? { precio: ins.precio_ultima_compra, fecha: ins.fecha_ultima_compra } : null };
      try {
        const r = await insumoMermasList(ins.id, insumoBizId);
        const mermas = Array.isArray(r?.data) ? r.data : [];
        const def = mermas.find(m => m.es_default);
        nuevo = { ...nuevo, mermas, mermaIds: def ? [def.id] : [],
          desperdicioPct: ins.desperdicio_pct_override != null ? Number(ins.desperdicio_pct_override) : null };
      } catch { /* sin mermas: queda como en la compu si falla */ }
    }
    setItems(prev => [...prev.filter(it => it.supplyId || it.articleRefId), nuevo]);
    setGuardarCelTick(t => t + 1);
  };
  useEffect(() => {
    if (guardarCelTick) autoSave();
  }, [guardarCelTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Merma creada desde una fila y aplicada al volver: se guarda sola (si no, la recarga de la
  // receta desde el servidor la pisaba y la fila volvía a "No").
  useEffect(() => {
    if (!guardarMermaPendiente) return;
    autoSave();
  }, [guardarMermaPendiente]); // eslint-disable-line react-hooks/exhaustive-deps

  const abrirDesdeLupa = useCallback(async (item) => {
    setLupaAnchor(null);
    setLupaQuery('');
    setLupaResults([]);
    await autoSave(); // guardar el modal actual antes de abrir en cascada
    pushElaborado({
      id: item.id,
      nombre: item.nombre,
      esArticulo: item.esArticulo,
      precio: 0,
      // Buscar desde una pestaña puntual (ej. Merma) y saltar a otro insumo debería
      // mantenerte en esa misma sección, no siempre reabrir en Receta/Compras.
      initialTab: (modoInsumo && !item.esArticulo) ? tab : null,
    });
  }, [autoSave, pushElaborado, modoInsumo, tab]);

  // ── Desactivar promo (switch Promoción → Producto), ya confirmado por el usuario ──
  const desactivarPromo = useCallback(async () => {
    const artId = Number(articulo?.id);
    try {
      setSaving(true);
      if (artId < 0) {
        // v1: promo manual (ID negativo) → eliminar por completo
        await PromocionesAPI.eliminar(businessId, artId);
        window.dispatchEvent(new CustomEvent('articulos:updated'));
        skipAutoSaveRef.current = true;
        onSaved?.({ __promoDeleted: true, article_id: artId });
        onClose();
        return;
      }
      // v2: artículo (ID positivo) en Promociones → degradar a producto.
      // Guardar la receta SIN items-artículo → backend marca es_promo=FALSE.
      const soloInsumos = items.filter(it => !(it.articleRefId != null && Number(it.articleRefId) !== 0));
      await handleSave({ keepOpen: true, itemsOverride: soloInsumos });
      // Devolver el dueño a su agrupación de origen si llegó a Promociones por el switch
      // (tiene fromGroupName); si ya vivía en Promociones desde siempre (sin origen), pasa
      // a "Sin Agrupación" como un artículo común — nunca se queda pegado en Promociones.
      // Desde el 11/11 una promo no se mueve de su agrupación: solo se reubica si quedó
      // viviendo en "Promociones" por la lógica vieja.
      if (promoGroupIds.has(artId)) {
        const origen = articulo?.fromGroupName && String(articulo.fromGroupName).trim();
        try {
          await createOrMoveAgrupacion(businessId, { nombre: origen || 'Sin Agrupación', ids: [artId] });
        } catch (e) {
          console.warn('[desactivarPromo] no se pudo mover a destino:', e.message);
        }
      }
      window.dispatchEvent(new CustomEvent('articulos:updated'));
      setPromoMode(false);
      skipAutoSaveRef.current = true;
      onSaved?.({ __promoDowngraded: true, article_id: artId });
      onClose();
    } catch (err) {
      console.error('[desactivarPromo]', err);
      setError(err.message || 'No se pudo deshacer la promoción');
    } finally {
      setSaving(false);
    }
  }, [articulo, businessId, items, handleSave, onSaved, onClose]);

  const articuloIdNum = Number(articulo?.id);
  const hayListasNoFavoritas = useMemo(
    () => !esElaborado && (priceLists || []).some(l => !l.is_favorite),
    [priceLists, esElaborado]
  );

  const exclusionesCount = useMemo(() => {
    if (!articuloIdNum || !priceLists?.length) return 0;
    const baseEntry = priceListsByList?._base?.byArticle?.[String(articuloIdNum)];
    if (baseEntry?.excluido) return priceLists.filter(l => !l.is_favorite).length;
    let n = 0;
    for (const l of priceLists) {
      if (l.is_favorite) continue;
      const entry = priceListsByList?.[l.id]?.byArticle?.[String(articuloIdNum)];
      if (entry?.excluido) n++;
    }
    return n;
  }, [articuloIdNum, priceLists, priceListsByList]);

  // Cuando ocurre un reemplazo de insumo, evitar que el autoguardado al cerrar
  // pise el cambio hecho en la DB (afecta a todos los RecetaModal abiertos en cascada).
  useEffect(() => {
    const handler = () => { skipAutoSaveRef.current = true; };
    window.addEventListener('insumo:reemplazado', handler);
    return () => window.removeEventListener('insumo:reemplazado', handler);
  }, []);

  // Refrescar equivalencias de un item cuando cambian en el modal del insumo (cascada).
  // Cubre crear/editar/borrar; si se borraron todas, el item queda con equivalencias vacías.
  // También refresca el insumo (envase, precio, etc.) para que chips/badges no queden stale.
  useEffect(() => {
    const handler = (e) => {
      const insId = e?.detail?.insumoId;
      if (!insId || !businessId) return;
      refrescarInsumoPuntual(insId);
      insumoEquivalenciasList(insId, insumoBizId)
        .then(r => {
          const eqs = Array.isArray(r?.data) ? r.data : [];
          // Equivalencia creada con «+ Crear equivalencia» desde una fila: la primera nueva
          // queda como unidad de esa fila (una sola vez, válido 60 s).
          const pend = eqPendienteRef.current;
          if (pend && pend.supplyId === String(insId) && !pend.nueva) {
            const nueva = eqs.find(e => e?.nombre && !pend.antes.has(e.nombre));
            if (nueva) { pend.nueva = nueva.nombre; pend.eq = nueva; pend.hasta = Date.now() + 60000; }
          }
          setItems(prev => aplicarEqPendiente(prev.map(it => {
            if (String(it.supplyId) !== String(insId)) return it;
            return {
              ...it,
              equivalencias: eqs,
              unidad: resolverUnidadConEquivalencia(it.unidad, eqs, it.supplyMedida),
            };
          })));
        })
        .catch(() => { });
    };
    window.addEventListener('insumo:equivalencias-changed', handler);
    window.addEventListener('insumos:updated', handler);
    return () => {
      window.removeEventListener('insumo:equivalencias-changed', handler);
      window.removeEventListener('insumos:updated', handler);
    };
  }, [businessId, refrescarInsumoPuntual]);

  // Mermas de un insumo cambiadas en el modal anidado (cascada): refrescar el insumo y
  // la lista de mermas cacheada en los items que lo usan, para que el factor de merma
  // (y por lo tanto el costo de línea) se recalcule con los datos nuevos.
  useEffect(() => {
    const handler = (e) => {
      const insId = e?.detail?.insumoId;
      if (!insId || !businessId) return;
      refrescarInsumoPuntual(insId);
      insumoMermasList(insId, insumoBizId)
        .then(r => {
          const mermas = Array.isArray(r?.data) ? r.data : [];
          const existe = new Set(mermas.map(m => Number(m.id)));
          // Merma creada con "+ Crear merma" desde una fila: queda aplicada en esa fila
          // (reemplaza la que tenía). Solo la primera nueva y una sola vez.
          const pend = mermaPendienteRef.current;
          if (pend && pend.supplyId === String(insId) && !pend.nuevaId) {
            const nueva = mermas.find(m => !pend.antes.has(Number(m.id)));
            if (nueva) { pend.nuevaId = Number(nueva.id); pend.hasta = Date.now() + 60000; }
          }
          setItems(prev => aplicarMermaPendiente(prev.map((it) => {
            if (String(it.supplyId) !== String(insId)) return it;
            // Una merma borrada no puede quedar elegida en la fila: si no, se seguía viendo
            // (con su factor) y al guardar la receta fallaba la base (merma_id inexistente).
            const ids = Array.isArray(it.mermaIds) ? it.mermaIds : (it.mermaId != null ? [it.mermaId] : []);
            const validos = ids.map(Number).filter(id => existe.has(id));
            return { ...it, mermas, mermaIds: validos, mermaId: validos[0] ?? null };
          })));
        })
        .catch(() => { });
    };
    window.addEventListener('insumo:mermas-changed', handler);
    return () => window.removeEventListener('insumo:mermas-changed', handler);
    // insumoBizId: los insumos pueden vivir en otro negocio de la organización; sin esta
    // dependencia la lista se pedía al negocio equivocado y la fila quedaba con mermas viejas.
  }, [businessId, insumoBizId, refrescarInsumoPuntual]);

  // Navegación por teclado: ← anterior, → siguiente.
  // Solo si el foco NO está en un input/textarea/select (para no interferir al escribir).
  // Tampoco si hay algo abierto ENCIMA de este modal (un insumo en cascada, notas, vista
  // cocina, reemplazar insumo, preview/editor de foto): el listener vive en `window` y no
  // lo bloquea ningún backdrop, así que sin este guard las flechas saltaban de artículo
  // en el modal de FONDO mientras el de encima seguía abierto — mezclando qué receta
  // corresponde a qué modal.
  const hayOverlayEncima = elaboradosStack.length > 0 || notasModalOpen || cocinaModalOpen
    || reemplazarModalOpen || previewFotoOpen || !!editarFotoSrc || excluirOpen;
  useEffect(() => {
    if (!open || !onNavigate || hayOverlayEncima) return;
    const handler = async (e) => {
      // No navegar si se está escribiendo en un campo
      const t = e.target;
      const tag = (t?.tagName || '').toLowerCase();
      const editable = tag === 'input' || tag === 'textarea' || tag === 'select' || t?.isContentEditable;
      if (editable) return;
      if (e.key === 'ArrowLeft' && canNavigate.prev) {
        e.preventDefault();
        await autoSave();
        onNavigate('prev');
      } else if (e.key === 'ArrowRight' && canNavigate.next) {
        e.preventDefault();
        await autoSave();
        onNavigate('next');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onNavigate, canNavigate, autoSave, hayOverlayEncima]);

  const fotoEnHeader = !modoInsumo || (entradaElegida && tab === 'receta');

  // Ingredientes-insumo de esta receta, en su orden, para las flechas del insumo abierto desde acá.
  const insumosDeLaReceta = (() => {
    const vistos = new Set();
    return (items || []).filter(it => it.supplyId && !it.articleRefId)
      .map(it => ({ id: Number(it.supplyId), nombre: it.supplyNombre || '' }))
      .filter(x => (vistos.has(x.id) ? false : (vistos.add(x.id), true)));
  })();


  // Pie de costos visible (misma condición de antes, ahora con nombre para usarla también en el footer).
  const pieVisible = !(modoInsumo && !entradaElegida)
    && !(loading || (modoInsumo && saltarSelector && !tabResuelto))
    && !(modoInsumo && ['ficha', 'merma', 'compras', 'equivalencias', 'uso'].includes(tab))
    && !(modoInsumo && Number(insumos.find(i => String(i.id) === String(articulo?.id))?.cantidad_compras) > 0 && items.length === 0 && !recetaConfirmada);
  // PR 2 del pie (Diego 10/11): en ARTÍCULOS los botones van en la misma franja que los costos y
  // desaparece el renglón del footer. Elaborado, promo, staff y el modo «Marcar» quedan como estaban.
  const accionesEnPie = pieVisible && esArticuloComun && !isStaff && !marcarModo;
  const botonesReceta = (enPie = false) => (
    <BotonesReceta
      enPie={enPie} receta={receta} promoMode={promoMode} modoPromoNueva={modoPromoNueva}
      saving={saving} deleting={deleting} loading={loading} hasDuplicates={hasDuplicates}
      onBorrar={() => setConfirmDelete(true)} onCancel={handleCancel} onSave={() => handleSave()} guardarRef={recGuardarRef}
    />
  );

  return (
    <>
      <Modal open={open} onClose={handleClose}>
        <Box sx={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: { xs: '99vw', sm: '98vw', md: 'min(1240px, 98vw)' },
          maxWidth: '1340px',
          maxHeight: '94vh',
          minHeight: 'min(94vh, calc(60vh + 140px))',
          // Artículo con pestañas: alto fijo, así el encabezado y el pie no se mueven al pasar de FICHA a RECETA.
          ...(conPestanasArt ? { height: 'min(94vh, 860px)' } : {}),
          // Celular (solo consulta): pantalla completa.
          ...(consultaCel ? { top: 0, left: 0, transform: 'none', width: '100vw', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh', minHeight: 0, borderRadius: 0 } : {}),
          bgcolor: 'background.paper',
          borderRadius: 2, boxShadow: 24,
          display: 'flex', flexDirection: 'column', outline: 'none', overflow: 'hidden',
        }}>

          {/* ── HEADER ── */}
          {!consultaCel && <Box sx={{
            px: 3, py: 1.5,
            // Foto en el header (propuesta 11/11): deja lugar a la izquierda para la foto que baja al cuerpo
            ...(fotoEnHeader ? { pl: '172px', minHeight: 72, boxSizing: 'border-box' } : {}),
            // zIndex 4: por encima del encabezado fijo de las tablas del cuerpo (z 2–3). Con 2, el
            // desplegable del ranking de compras quedaba tapado por la cabecera de la tabla (FALLA 12/11).
            position: 'relative', zIndex: 4,
            bgcolor: PRIMARY, color: ON_PRIMARY,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            // `gap` asegura un mínimo entre los 3 grupos (nombre, pestañas,
            // iconos) aunque el ancho se agote y space-between no tenga más
            // espacio sobrante para repartir — antes quedaban pegados.
            gap: 2,
            // Celular: las pestañas FICHA / RECETA bajan a su propio renglón (antes se salían de la pantalla).
            ...(conPestanasArt ? { flexWrap: { xs: 'wrap', md: 'nowrap' }, rowGap: 1 } : {}),
            flexShrink: 0,
          }}>
            <Stack direction="row" alignItems="flex-start" spacing={1.5}>
              {/* Flecha anterior — a la izquierda del nombre (con foto en el header van pegadas al nombre, más abajo) */}
              {onNavigate && !fotoEnHeader && (
                <IconButton size="small" sx={{ p: 0.25, mt: '-2px', color: 'inherit', opacity: canNavigate.prev ? 1 : 0.3 }}
                  disabled={!canNavigate.prev}
                  onClick={async () => { if (!(await puedeDejarFicha())) return; await autoSave(); onNavigate('prev', modoInsumo ? tab : undefined); }}>
                  <KeyboardArrowLeftIcon />
                </IconButton>
              )}

              {fotoEnHeader ? (
                <Box sx={{ minWidth: { xs: 0, sm: modoInsumo ? 150 : 260 }, flex: 1 }}>
                  <Stack direction="row" alignItems="center" spacing={0.5} sx={{ lineHeight: 1.2 }}>
                    <Typography variant="caption" sx={{ opacity: 0.85, fontWeight: 700, letterSpacing: 0.6, lineHeight: 1.2 }}>
                      {modoInsumo ? 'INSUMO' : promoMode ? 'PROMOCIÓN' : conPestanasArt ? 'ARTÍCULO' : 'RECETA'}{articulo?.id ? ` · #${modoInsumo ? articulo.id : codigoPosArticulo(articulo.id, articulo)}` : ''}
                    </Typography>
                    {/* ⓘ Ficha del artículo (Diego 12/11/2026): cómo se llama en el POS, rubro y precio; al tocarla abre la ficha. */}
                    {!modoInsumo && articulo?.id && (
                      <Tooltip arrow placement="bottom-start" title={
                        <Box sx={{ fontSize: 12, lineHeight: 1.5, p: 0.25 }}>
                          {Number(articulo.id) > 0 ? (<>
                            <div>En el POS: <b>{fichaArt?.nombre_maxi || fichaArt?.nombre_original || fichaArt?.nombre || artNombre}</b></div>
                            <div>Código POS: <b>{fichaArt?.codigo_pos || codigoPosArticulo(articulo.id, articulo)}</b></div>
                          </>) : <div>Artículo creado en Lazarillo (no está en el POS)</div>}
                          {fichaArt && (fichaArt.rubro || fichaArt.subrubro) && <div>Rubro: <b>{[fichaArt.rubro, fichaArt.subrubro].filter(Boolean).join(' › ')}</b></div>}
                          {fichaArt && fichaArt.precio != null && <div>Precio de lista: <b>{fmtPrecio(fichaArt.precio)}</b></div>}
                          {(onVerFicha || conPestanasArt) && <div style={{ marginTop: 4, opacity: 0.8 }}>Tocá para abrir la ficha</div>}
                        </Box>}>
                        <IconButton size="small" onClick={conPestanasArt ? async () => { await autoSave(); setTabArt('ficha'); } : onVerFicha ? () => onVerFicha(articulo.id) : undefined}
                          sx={{ p: '1px', color: 'inherit', opacity: 0.85, cursor: onVerFicha ? 'pointer' : 'default', '&:hover': { opacity: 1 } }}>
                          <InfoOutlinedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    )}
                    {/* 📋 Link único del artículo o insumo (Diego 07/12/2026): copia código + nombre + link. */}
                    {articulo?.id && <CopiarLinkArticulo id={articulo.id} nombre={artNombre} tipo={modoInsumo ? 'insumo' : 'articulo'} size={14} dataTour="rec-copiar" />}
                  </Stack>
                  {/* El nombre se edita acá (ya no hay campo «Nombre» en el cuerpo). Las flechas ‹ › van pegadas
                      al nombre (Diego 12/11): antes la › quedaba al final del encabezado y la ‹ corría la descripción. */}
                  <Stack direction="row" alignItems="center" sx={{ ml: onNavigate ? '-4px' : 0, maxWidth: '100%' }}>
                  {onNavigate && (
                    <IconButton size="small" sx={{ p: 0.25, color: 'inherit', opacity: canNavigate.prev ? 1 : 0.3, flexShrink: 0 }}
                      disabled={!canNavigate.prev}
                      onClick={async () => { if (!(await puedeDejarFicha())) return; await autoSave(); onNavigate('prev', modoInsumo ? tab : undefined); }}>
                      <KeyboardArrowLeftIcon />
                    </IconButton>
                  )}
                  <Box sx={{ display: 'inline-grid', minWidth: 0, maxWidth: '100%',
                    // ancho = el del texto (truco del span espejo), así la › queda pegada al nombre
                    '&::after': { content: 'attr(data-v)', gridArea: '1 / 1', visibility: 'hidden', whiteSpace: 'pre', fontWeight: 800, fontSize: '1.2rem', pr: '2px', overflow: 'hidden' } }}
                    data-v={(nombre || artNombre || ' ') + (modoInsumo ? ' × XX' : '')}>
                  <InputBase value={nombre} onChange={e => setNombre(e.target.value)} placeholder={artNombre}
                    inputProps={{ 'aria-label': 'Nombre' }}
                    sx={{ gridArea: '1 / 1', color: 'inherit', fontWeight: 800, fontSize: '1.2rem', width: '100%', minWidth: 120,
                      borderBottom: '1px dashed rgba(255,255,255,0.45)', '&:hover, &.Mui-focused': { borderBottomColor: '#fff' },
                      '& input': { p: 0, pb: '2px' }, '& input::placeholder': { color: 'inherit', opacity: 0.7 } }}
                    endAdornment={modoInsumo ? (() => {
                      const insData = insumos.find(i => String(i.id) === String(articulo?.id));
                      const u = insData?.unidad_med || insData?.medida || articulo?.unidad_med;
                      return u ? <Box component="span" sx={{ fontWeight: 800, whiteSpace: 'nowrap', ml: 1 }}>× {canonicalUnit(u).toUpperCase()}</Box> : null;
                    })() : null} />
                  </Box>
                  {onNavigate && (
                    <IconButton size="small" sx={{ p: 0.25, ml: 0.5, color: 'inherit', opacity: canNavigate.next ? 1 : 0.3, flexShrink: 0 }}
                      disabled={!canNavigate.next}
                      onClick={async () => { if (!(await puedeDejarFicha())) return; await autoSave(); onNavigate('next', modoInsumo ? tab : undefined); }}>
                      <KeyboardArrowRightIcon />
                    </IconButton>
                  )}
                  </Stack>
                  {/* Descripción del artículo (Diego 12/11) — DescripcionArticulo.jsx */}
                  {!modoInsumo && <DescripcionArticulo articulo={articulo} businessId={businessId} editable={!isStaff} onArticulo={setFichaArt} />}
                </Box>
              ) : (
              <Box sx={{ minWidth: 260 }}>
                <Typography variant="subtitle1" fontWeight={800} lineHeight={1.1}>
                  {modoInsumo
                    ? `${artNombre}${(() => {
                      const insData = insumos.find(i => String(i.id) === String(articulo?.id));
                      const u = insData?.unidad_med || insData?.medida || articulo?.unidad_med;
                      return u ? ` × ${canonicalUnit(u).toUpperCase()}` : '';
                    })()}`
                    : `${promoMode ? 'Promoción' : 'Receta'} — ${artNombre}`}
                </Typography>
                {articulo?.id && (
                  <Typography variant="caption" sx={{ opacity: 0.8 }}>#{articulo.id}</Typography>
                )}
              </Box>
              )}
              {/* Flecha siguiente — a la derecha del nombre */}
              {onNavigate && !fotoEnHeader && (
                <IconButton size="small" sx={{ p: 0.25, mt: '-2px', color: 'inherit', opacity: canNavigate.next ? 1 : 0.3 }}
                  disabled={!canNavigate.next}
                  onClick={async () => { if (!(await puedeDejarFicha())) return; await autoSave(); onNavigate('next', modoInsumo ? tab : undefined); }}>
                  <KeyboardArrowRightIcon />
                </IconButton>
              )}
            </Stack>
            {conPestanasArt && (
              <Stack direction="row" spacing={0.5} sx={{ alignSelf: 'flex-end', order: { xs: 3, md: 0 }, width: { xs: '100%', md: 'auto' }, justifyContent: 'center', mb: { xs: -1.5, md: 0 } }}>
                {[{ id: 'ficha', label: 'FICHA' }, { id: 'receta', label: 'RECETA' }].map(t => (
                  <Box key={t.id}
                    onClick={async () => {
                      if (t.id === tabArt) return;
                      if (t.id === 'ficha') await autoSave();
                      else if (!(await puedeDejarFicha())) return;
                      setTabArt(t.id);
                    }}
                    sx={{
                      px: 1.75, py: 0.9, borderRadius: '8px 8px 0 0',
                      bgcolor: tabArt === t.id ? 'background.paper' : 'rgba(255,255,255,0.25)',
                      color: tabArt === t.id ? PRIMARY : ON_PRIMARY,
                      fontWeight: 800, fontSize: '0.72rem', letterSpacing: 0.4,
                      cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
                    }}>
                    {t.label}
                  </Box>
                ))}
              </Stack>
            )}
            {modoInsumo && entradaElegida && (
              <Stack direction="row" alignItems="center" spacing={1} sx={{ alignSelf: 'flex-end' }}>
                {tab === 'compras' && onSaltarAInsumo && veMontos && (
                  <RankingChip
                    ranking={comprasRanking}
                    loading={comprasRankingLoading}
                    activeInsumoId={articulo?.id}
                    onPick={onSaltarAInsumo}
                    variant="onPrimary"
                  />
                )}
                <Stack direction="row" spacing={0.5}>
                {[
                  { id: 'ficha', label: 'FICHA' },   // datos del insumo + envases (Diego 11/11/2026)
                  { id: 'receta', label: 'RECETA' },
                  { id: 'compras', label: 'COMPRAS' },
                  { id: 'merma', label: 'MERMA' },   // después de Compras (Diego 11/11/2026)
                  // Equivalencias y Uso van en una sola pestaña (Diego 11/11/2026). 'uso' sigue valiendo como id.
                  { id: 'equivalencias', label: 'USO' },
                ].map(t => (
                  <Box
                    key={t.id}
                    onClick={async () => { if (tab === 'receta') await autoSave(); setTab(t.id); }}
                    sx={{
                      px: 1.75, py: 0.9,
                      borderRadius: '8px 8px 0 0',
                      bgcolor: (tab === t.id || (t.id === 'equivalencias' && tab === 'uso')) ? 'background.paper' : 'rgba(255,255,255,0.25)',
                      color: (tab === t.id || (t.id === 'equivalencias' && tab === 'uso')) ? PRIMARY : ON_PRIMARY,
                      fontWeight: 800, fontSize: '0.72rem', letterSpacing: 0.4,
                      cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
                    }}
                  >
                    {t.label}
                  </Box>
                ))}
                </Stack>
              </Stack>
            )}
            {/* Todo a 32 px: Marcar medía 29 y los íconos 30/34 (revisión de alineación 11/11/2026) */}
            <Stack direction="row" alignItems="center" spacing={0.5} sx={{ '& .MuiIconButton-root': { width: 32, height: 32 } }}>
              {!isStaff && !promoMode && (
                <Button size="small" data-tour="rec-marcar" onClick={() => (marcarModo ? salirMarcar() : setMarcarModo(true))}
                  // En FICHA queda oculto pero ocupa su lugar: así las pestañas no se corren al cambiar.
                  sx={{ color: 'inherit', textTransform: 'none', fontWeight: 700, border: '1px solid rgba(255,255,255,0.5)', minWidth: 0, px: 1, py: 0, height: 32, visibility: verFicha ? 'hidden' : 'visible' }}>
                  {marcarModo ? 'Listo' : 'Marcar'}
                </Button>
              )}
              {/* Lupa: buscar y abrir en cascada (artículo o insumo según contexto) */}
              <Tooltip title={modoInsumo ? 'Buscar insumo' : 'Buscar artículo'}>
                <IconButton
                  size="small"
                  data-tour="rec-buscar"
                  onClick={(e) => setLupaAnchor(e.currentTarget)}
                  sx={{ color: 'inherit', opacity: 0.85, '&:hover': { opacity: 1 } }}
                >
                  <SearchIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {/* Botón exclusión de descuentos */}
              {hayListasNoFavoritas && (
                <Tooltip title="Excluir de listas de precios">
                  <IconButton
                    size="small"
                    onClick={() => setExcluirOpen(true)}
                    sx={{
                      color: 'inherit',
                      opacity: exclusionesCount > 0 ? 1 : 0.7,
                      '&:hover': { opacity: 1 }
                    }}
                  >
                    <LocalOfferIcon fontSize="small" />
                    {exclusionesCount > 0 && (
                      <Box sx={{
                        position: 'absolute', top: 2, right: 2, width: 8, height: 8,
                        borderRadius: '50%', bgcolor: '#fbbf24', border: '1px solid #fff',
                      }} />
                    )}
                  </IconButton>
                </Tooltip>
              )}

              {/* Vista Cocina */}
              <Tooltip title="Vista Cocina">
                <IconButton size="small" data-tour="rec-cocina" onClick={() => setCocinaModalOpen(true)}
                  sx={{ color: 'inherit', opacity: 0.85, '&:hover': { opacity: 1 } }}>
                  <VisibilityIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <IconButton onClick={handleClose} size="small" sx={{ color: 'inherit' }}>
                <CloseIcon />
              </IconButton>
            </Stack>
          </Box>}

          {/* Foto que arranca en el header (artículo/promo, y la receta del insumo); al bajar la lista se achica */}
          {!consultaCel && fotoEnHeader && entradaElegida && (<>
                    {/* Columna izquierda: FOTO — en artículo/promo sube y arranca en el header */}
                    <Box
                      ref={recFotoRef}
                                            onClick={() => setNotasModalOpen(true)}
                      sx={{
                        display: 'flex', flexDirection: 'column', gap: 0.5,
                        cursor: 'pointer',
                        position: 'absolute', top: fotoChica ? 8 : 14, left: fotoChica ? 92 : 24, width: fotoChica ? 56 : 132, zIndex: 5,
                        transition: 'all .2s ease',
                        '& > div:first-of-type': { bgcolor: '#fff', border: '3px solid #fff', boxShadow: '0 4px 14px rgba(0,0,0,0.18)' },
                        '& > .MuiTypography-root': { display: fotoChica ? 'none' : undefined },
                        // Chica: solo la imagen o el ícono, sin el texto de adentro
                        '& .MuiTypography-caption': { display: fotoChica ? 'none' : undefined },
                      }}
                    >
                      <Box sx={{
                        position: 'relative', width: '100%', aspectRatio: '1 / 1',
                        borderRadius: 1.5, overflow: 'hidden',
                        border: '1px solid', borderColor: 'divider',
                        bgcolor: `${PRIMARY}08`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        '&:hover': { borderColor: PRIMARY },
                        transition: 'border-color 0.15s',
                      }}>
                        {foto ? (
                          <img src={foto} alt="Foto receta" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                        ) : (
                          <Box sx={{ textAlign: 'center', px: 1 }}>
                            <ImageIcon sx={{ fontSize: 32, color: `${PRIMARY}80` }} />
                            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.65rem', mt: 0.5 }}>
                              Foto del producto
                            </Typography>
                          </Box>
                        )}
                      </Box>
                      <Typography variant="caption" sx={{ textAlign: 'center', color: 'text.disabled', fontSize: '0.62rem' }}>
                        {foto ? 'Tocá la foto para editar' : 'Tocá para agregar foto'}
                      </Typography>
                    </Box>

          </>)}
          {consultaCel && (
            <RecetaConsultaCelular
              tipo={modoInsumo ? (tab === 'compras' ? 'INSUMO · COMPRAS' : 'ELABORADO') : promoMode ? 'PROMOCIÓN' : 'ARTÍCULO'} id={articulo?.id} nombre={artNombre} loading={loading}
              cuerpo={verFicha ? (
                <EditarItemModal open embebido consultaCelular tipo="articulo" itemId={articulo.id} {...fichaArticulo} />
              ) : modoInsumo && tab === 'compras' ? (() => {
                const insC = insumos.find(i => String(i.id) === String(articulo?.id));
                return (
                  <ComprasInsumoCelular insumoId={articulo?.id} bizId={comprasBizId} rango={comprasRango}
                    unidad={canonicalUnit(insC?.unidad_med || 'u')} costoActual={Number(conPrecioDelLocal(insC || {})?.precio_ref) || 0}
                    manualDesde={insC?.precio_manual_at || null} />
                );
              })() : null}
              pie={verFicha ? 'Solo consulta. La ficha se edita desde la compu.' : modoInsumo && tab === 'compras' ? 'Solo consulta. Las compras se cargan desde la compu.' : undefined}
              elaborado={modoInsumo ? {
                costoLote: costoTotalMostrado, porUnidad: costoXRendimiento, rinde: Number(rendimiento) || 1,
                unidad: ({ porcion: 'porción', media_porcion: 'media porción', u: 'unidad', lt: 'litro', kg: 'kilo' })[unidadCanonicaRend] || 'porción',
              } : null}
              items={items.filter(it => it.supplyId || it.articleRefId).map((it, i) => ({
                key: `${it.articleRefId ?? ''}-${it.supplyId ?? ''}-${i}`,
                // Tocar un ingrediente navega (Diego 30/11/2026): artículo de una promo o elaborado → su
                // receta; insumo comprado → sus compras. Usa la misma pila de modales que la compu.
                onClick: () => {
                  if (it.articleRefId) {
                    const artId = Number(it.articleRefId);
                    const art = (allArticulos || []).find(a => Number(a.id ?? a.articulo_id) === artId);
                    pushElaborado({ id: artId, nombre: it.supplyNombre || art?.nombre || `#${artId}`, precio: Number(art?.precio) || 0, esArticulo: true });
                    return;
                  }
                  if (!it.supplyId) return;
                  const ins = insumos.find(x => String(x.id) === String(it.supplyId));
                  const esElab = !!localRecetasElaborados?.[String(it.supplyId)] || ins?.es_elaborado === true;
                  pushElaborado({ id: it.supplyId, nombre: it.supplyNombre, precio: ins?.precio_ref || 0, initialTab: esElab ? 'receta' : 'compras' });
                },
                destino: it.articleRefId ? 'receta' : (localRecetasElaborados?.[String(it.supplyId)] ? 'receta' : 'compras'),
                onQuitar: isStaff || items.filter(x => x.supplyId || x.articleRefId).length < 2 ? null : () => {
                  setItems(prev => prev.filter(x => x !== it));
                  setGuardarCelTick(t => t + 1);
                },
                onCantidad: isStaff ? null : (n) => {
                  const idx = items.indexOf(it);
                  if (idx < 0 || !(Number(n) > 0)) return;
                  changeItem(idx, { cantidad: Number(n) });
                  setGuardarCelTick(t => t + 1);
                },
                nombre: it.supplyNombre, cantidad: it.cantidad, unidad: it.unidad,
                costo: itemsConUnidadRota.includes(it) ? 0 : calcCostoItem(it),
                sinPromo: promoMode && it.articleRefId ? (Number(getPrecioSinPromo(it.articleRefId)) || 0) * (Number(it.cantidad) || 0) : 0,
              }))}
              costoTotal={costoTotal} costoPorcion={costoXRendimiento}
              precioActual={precioActual} pctCostoActual={pctCostoActual} pctObjetivo={Number(pctCostoIdeal) || 0}
              precioObjetivo={precioSugerido} promo={promoMode} ventaSinPromo={ventaSinPromo} comensales={comensales} comensalesSugerido={comensalesSugerido}
              onComensales={isStaff || modoInsumo ? null : (n) => { cambiarComensales(n); setGuardarCelTick(t => t + 1); }}
              canNavigate={canNavigate} onNavigate={onNavigate} onClose={handleClose}
              onAgregar={isStaff ? null : () => setAgregarCelOpen(true)}
              conFicha={conPestanasArt} onFicha={() => setTabArt('ficha')} onReceta={() => setTabArt('receta')}
              tabActiva={verFicha ? 'ficha' : 'receta'}
            />
          )}
          {consultaCel && agregarCelOpen && (
            <AgregarIngredienteCelular open onClose={() => setAgregarCelOpen(false)} onAgregar={agregarIngredienteCel}
              insumos={insumos} articulos={allArticulos} conArticulos={promoMode || modoPromoNueva} excluirArticuloId={articulo?.id}
              excluirInsumoId={(modoInsumo || esElaborado) ? articulo?.id : null} />
          )}
          {/* Artículo creado en Lazarillo: sin código del POS, o sin elegir qué nombre queda al vincular
              (Diego 07/12/2026). En la Ficha lo resuelve el campo «Cód. del POS». */}
          {conPestanasArt && !verFicha && !consultaCel && Number(articulo?.id) < 0 && (
            <AvisoPosArticulo articuloId={articulo.id} onIrFicha={() => setTabArt('ficha')} />
          )}
          {/* ── BODY ── */}
          {/* minHeight 0: el cuerpo es lo que cede si no entra todo, así el pie y los botones
              siempre quedan a la vista. El alto mínimo de antes (cuerpo 60vh, que incluía el pie)
              ahora lo pone el Paper, para que el modal no cambie de alto entre recetas. */}
          {verFicha && !consultaCel && (
            <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <EditarItemModal open embebido tipo="articulo" itemId={articulo.id}
                {...fichaArticulo} onSucio={onFichaSucio} onEstado={setFichaCtl} />
            </Box>
          )}
          {/* La receta queda montada (oculta) mientras se ve la ficha: al volver está igual. */}
          <Box ref={bodyRef} onScroll={(e) => { const c = e.currentTarget.scrollTop > 24; if (c !== fotoChica) setFotoChica(c); }} sx={{ flex: 1, overflowY: 'auto', p: 2.5, minHeight: 0, display: (verFicha || consultaCel) ? 'none' : undefined }}>
            {modoInsumo && !entradaElegida ? (
              <SelectorInsumo nombre={artNombre} insumoId={articulo?.id} onElegir={handleElegirEntrada} />
            ) : loading || (modoInsumo && saltarSelector && !tabResuelto) ? (
              // Mientras no sabemos a qué tab ir (cascada modoInsumo+saltarSelector),
              // no pintar ningún contenido — antes se veía primero "Receta" (vacío)
              // y recién después saltaba a "Compras" (parpadeo visible).
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress />
              </Box>
            ) : modoInsumo && tab === 'ficha' ? (
              <TabFichaInsumo
                insumoId={articulo?.id}
                businessId={insumoBizId}
                insumoData={insumos.find(i => String(i.id) === String(articulo?.id)) || articulo}
              />
            ) : modoInsumo && tab === 'merma' ? (
              <TabMermaInsumo
                insumoId={articulo?.id}
                businessId={insumoBizId}
                insumoData={insumos.find(i => String(i.id) === String(articulo?.id)) || articulo}
                desperdicioGlobalPct={appConfig.desperdicioGlobalPct ?? 5}
                todosInsumos={insumos}
              />
            ) : modoInsumo && tab === 'compras' ? (
              <TabComprasInsumo
                insumoId={articulo?.id}
                businessId={insumoBizId}
                activeBizId={comprasBizId}
                businesses={allBusinesses || []}
                insumoData={insumos.find(i => String(i.id) === String(articulo?.id))}
                rango={comprasRango}
                onCambiarRango={setComprasRangoOverride}
              />
) : modoInsumo && (tab === 'equivalencias' || tab === 'uso') ? (
              // Dos columnas: medidas a la izquierda, dónde se usa a la derecha (Diego 11/11/2026: los
              // campos a lo ancho de todo el modal quedaban demasiado anchos).
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 6fr)' }, gap: 3, alignItems: 'start' }}>
              <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Medidas</Typography>
              <TabEquivalenciasInsumo
                insumoId={articulo?.id}
                businessId={insumoBizId}
                insumoData={insumos.find(i => String(i.id) === String(articulo?.id)) || articulo}
                recetaInfo={{
                  esElaborado: true,
                  costoTotal,
                  cantidad: Number(rendimiento) || 1,
                  rendimientoPeso: Number(rendimientoPeso) || 0,
                  unidadPeso: unidadPeso || 'gr',
                  rendimientoUnidad,
                }}
              />
              </Box>
              <Box sx={{ minWidth: 0, borderLeft: { md: '1px solid' }, borderColor: { md: 'divider' }, pl: { md: 3 } }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>Dónde se usa</Typography>
              <TabUsoInsumo
                insumoId={articulo?.id}
                businessId={insumoBizId}
                insumoData={insumos.find(i => String(i.id) === String(articulo?.id)) || articulo}
                desperdicioGlobalPct={appConfig.desperdicioGlobalPct ?? 5}
                onReemplazar={() => setReemplazarModalOpen(true)}
                onAbrirReceta={async (u) => {
                  if (!u?.owner_id) return;
                  await autoSave();
                  pushElaborado(
                    u.es_elaborado
                      ? { id: u.owner_id, nombre: u.nombre, precio: 0, initialTab: 'receta' }
                      : { id: u.owner_id, nombre: u.nombre, precio: 0, esArticulo: true }
                  );
                }}
              />
              </Box>
              </Box>
            ) : (() => {
              // Cartel de advertencia: insumo con compras que aún no tiene receta
              const insDat = insumos.find(i => String(i.id) === String(articulo?.id));
              const tieneCompras = Number(insDat?.cantidad_compras) > 0;
              const tieneReceta = items.length > 0;   // ya hay ingredientes cargados
              const mostrarCartel = modoInsumo && tieneCompras && !tieneReceta && !recetaConfirmada;
              if (mostrarCartel) {
                return (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6, px: 3, textAlign: 'center', gap: 2 }}>
                    <WarningAmberIcon sx={{ fontSize: 48, color: 'warning.main' }} />
                    <Typography variant="h6" fontWeight={800}>Este insumo tiene compras registradas</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460 }}>
                      Si cargás una receta, su costo pasará a calcularse por elaboración cuando la receta sea más reciente que la última compra. Podés cambiar el criterio en cualquier momento desde el aviso de costo.
                    </Typography>
                    <Button
                      variant="contained"
                      onClick={() => setRecetaConfirmada(true)}
                      sx={{ bgcolor: PRIMARY, color: ON_PRIMARY, mt: 1, '&:hover': { bgcolor: PRIMARY, filter: 'brightness(0.9)' } }}
                    >
                      Entendido, continuar
                    </Button>
                  </Box>
                );
              }
              return (
                <>
                  {/* ── Datos generales con foto ── */}
                  <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: fotoEnHeader ? '132px 1fr' : '150px 1fr' },
                    gap: 2, mb: 2,
                    alignItems: 'stretch',
                  }}>
                    {!fotoEnHeader ? (<>
                    {/* Columna izquierda: FOTO — en artículo/promo sube y arranca en el header */}
                    <Box
                      onClick={() => setNotasModalOpen(true)}
                      sx={{
                        display: 'flex', flexDirection: 'column', gap: 0.5,
                        cursor: 'pointer',
                      }}
                    >
                      <Box sx={{
                        position: 'relative', width: '100%', aspectRatio: '1 / 1',
                        borderRadius: 1.5, overflow: 'hidden',
                        border: '1px solid', borderColor: 'divider',
                        bgcolor: `${PRIMARY}08`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        '&:hover': { borderColor: PRIMARY },
                        transition: 'border-color 0.15s',
                      }}>
                        {foto ? (
                          <img src={foto} alt="Foto receta" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                        ) : (
                          <Box sx={{ textAlign: 'center', px: 1 }}>
                            <ImageIcon sx={{ fontSize: 32, color: `${PRIMARY}80` }} />
                            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.65rem', mt: 0.5 }}>
                              Foto del producto
                            </Typography>
                          </Box>
                        )}
                      </Box>
                      <Typography variant="caption" sx={{ textAlign: 'center', color: 'text.disabled', fontSize: '0.62rem' }}>
                        {foto ? 'Tocá la foto para editar' : 'Tocá para agregar foto'}
                      </Typography>
                    </Box>

                    </>) : <Box sx={{ minHeight: 84 }} />}
                    {/* Columna derecha: nombre + rendimiento + objetivo */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {modoInsumo && (() => {
                        const insDat = insumos.find(i => String(i.id) === String(articulo?.id));
                        const tieneCompras = Number(insDat?.cantidad_compras) > 0;
                        if (!tieneCompras) return null;  // sin compras no hay decisión de costo
                        return (
                          <CostoPreferidoSelector
                            insumoId={articulo?.id}
                            businessId={insumoBizId}
                            costoPreferido={insDat?.costo_preferido ?? null}
                            origenEfectivo={insDat?.costo_efectivo_origen}
                            variant="aviso"
                          />
                        );
                      })()}
                      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                        {!fotoEnHeader ? <TextField
                          label={promoMode ? "Nombre" : "Nombre"}
                          value={nombre}
                          onChange={e => setNombre(e.target.value)}
                          placeholder={artNombre}
                          size="small"
                          sx={{ flex: 1, '& .MuiOutlinedInput-root': { height: 40 } }}
                        /> : null}
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                        {promoMode && !isStaff && (() => {
                    // Regla de precio de la promo (Diego 11/11/2026). Va en el lugar del rendimiento del lote (una promo no tiene rendimiento — Diego 11/11/2026); alto 40 como esa fila.
                    const campo = (val, set, w, title) => (
                      <TextField size="small" value={val} title={title}
                        onChange={(e) => set(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.'))}
                        inputProps={{ inputMode: 'decimal', style: { textAlign: 'center', padding: '5px 6px', fontWeight: 700 } }}
                        sx={{ width: w, '& .MuiOutlinedInput-root': { height: 40 } }} />
                    );
                    const unSoloArticulo = items.filter(it => it.articleRefId).length;
                    return (
                      <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" sx={{ flex: 1, minWidth: 260, rowGap: 1 }}>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ letterSpacing: '0.04em' }}>
                          REGLA DE PRECIO
                        </Typography>
                        <ToggleButtonGroup exclusive size="small" value={promoRegla}
                          onChange={(_, v) => v && setPromoRegla(v)}
                          sx={{ '& .MuiToggleButton-root': { height: 40, px: 1.5, textTransform: 'none', fontSize: 13, fontWeight: 600 } }}>
                          <ToggleButton value="off">% off</ToggleButton>
                          <ToggleButton value="nxm">Llevás N, pagás M</ToggleButton>
                          <ToggleButton value="margen">Margen</ToggleButton>
                        </ToggleButtonGroup>
                        {promoRegla === 'off' && (
                          <Stack direction="row" alignItems="center" spacing={0.75}>
                            {campo(promoOffPct, setPromoOffPct, 64, '% de descuento sobre la venta sin promo')}
                            <Typography variant="body2" color="text.secondary">% off sobre la venta sin promo</Typography>
                          </Stack>
                        )}
                        {promoRegla === 'nxm' && (
                          <Stack direction="row" alignItems="center" spacing={0.75}>
                            <Typography variant="body2" color="text.secondary">Llevás</Typography>
                            {campo(promoLlevasEf, cambiarLlevas, 52, 'Unidades que se llevan (es la cantidad del artículo: de ahí sale el costo)')}
                            <Typography variant="body2" color="text.secondary">pagás</Typography>
                            {campo(promoPagas, setPromoPagas, 52, 'Unidades que se pagan')}
                          </Stack>
                        )}
                        {promoRegla === 'margen' && (
                          <Typography variant="body2" color="text.secondary">Precio = costo ÷ objetivo (también se escribe el precio con doble clic)</Typography>
                        )}
                        {reglaPromoActiva && !(ventaSinPromo > 0) && (
                          <Typography variant="caption" sx={{ color: 'warning.dark', fontWeight: 600, width: '100%' }}>
                            Para que tome el precio, los ingredientes tienen que ser artículos (no insumos): de ahí sale la venta sin promo.
                          </Typography>
                        )}
                        {promoRegla === 'nxm' && unSoloArticulo > 1 && (
                          <Typography variant="caption" sx={{ color: 'warning.dark', fontWeight: 600, width: '100%' }}>
                            «Llevás N, pagás M» es para un solo artículo: con varios, usá % off.
                          </Typography>
                        )}
                      </Stack>
                    );
                        })()}
                        {/* ── Rendimiento del lote (BloqueRendimiento.jsx) ── sin él en un servicio (Diego 23/11/2026) */}
                        {!servicioMode && <BloqueRendimiento
                          isStaff={isStaff}
                          promoMode={promoMode}
                          rendimiento={rendimiento}
                          rendimientoNoDefault={rendimientoNoDefault}
                          rendimientoOpen={rendimientoOpen}
                          rendimientoPeso={rendimientoPeso}
                          rendimientoUnidad={rendimientoUnidad}
                          setRendimiento={setRendimiento}
                          setRendimientoManualOpen={setRendimientoManualOpen}
                          setRendimientoPeso={setRendimientoPeso}
                          setRendimientoUnidad={setRendimientoUnidad}
                          setUnidadPeso={setUnidadPeso}
                          unidadPeso={unidadPeso}
                        />}
                  {/* ── Panel de gemelos — entre datos generales e ingredientes (PanelGemelos.jsx) ── */}
                  {!servicioMode && <PanelGemelos
                    actualizarObjetivoGemelo={actualizarObjetivoGemelo}
                    agregarGemelo={agregarGemelo}
                    articulo={articulo}
                    autoSave={autoSave}
                    buscarGemelos={buscarGemelos}
                    esElaborado={esElaborado}
                    gemelosGroup={gemelosGroup}
                    gemelosLoading={gemelosLoading}
                    gemelosOpen={gemelosOpen}
                    gemelosPanelRef={gemelosPanelRef}
                    gemelosResults={gemelosResults}
                    gemelosSearch={gemelosSearch}
                    gemelosSearchRef={gemelosSearchRef}
                    gemelosSearching={gemelosSearching}
                    isStaff={isStaff}
                    promoMode={promoMode}
                    pushElaborado={pushElaborado}
                    quitarGemelo={quitarGemelo}
                    setGemelosOpen={setGemelosOpen}
                    setGemelosResults={setGemelosResults}
                    setGemelosSearch={setGemelosSearch}
                  />}

                        {!modoInsumo && (
                          <ToggleButtonGroup
                            data-tour="rec-tipo"
                            value={servicioMode ? 'servicio' : promoMode ? 'promo' : 'producto'}
                            exclusive
                            size="small"
                            onChange={(e, val) => {
                              if (val == null) return;               // no permitir deseleccionar
                              // Servicio (Diego 20/11/2026): sin insumos; el costo sale de Tu canasta del local.
                              if (val === 'servicio') {
                                if (servicioMode) return;
                                if (promoMode) { setError('Para que sea un servicio, primero pasalo a Producto.'); return; }
                                if (items.length > 0) { setError('Un servicio no lleva ingredientes: sacalos primero para pasarlo a Servicio.'); return; }
                                setError(''); setServicioMode(true); return;
                              }
                              if (servicioMode) {
                                const token = localStorage.getItem('token') || '';
                                fetch(`${BASE}/businesses/${businessId}/servicios/${articulo.id}`, {
                                  method: 'DELETE', headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(businessId) },
                                }).then(async (r) => {
                                  const d = await r.json().catch(() => ({}));
                                  if (!r.ok) { setError(d?.message || d?.error || `Error ${r.status}`); return; }
                                  setServicioMode(false); setServicioCosto(null);
                                  setReceta((prev) => (prev ? { ...prev, servicio: null, costo_total: 0 } : prev));
                                  try { window.dispatchEvent(new CustomEvent('articulos:updated')); } catch { /* sin tabla */ }
                                  if (val === 'promo') setPromoMode(true);
                                }).catch((e) => setError(e.message));
                                return;
                              }
                              const quierePromo = val === 'promo';
                              if (quierePromo === promoMode) return;  // sin cambio
                              if (quierePromo) {
                                setPromoMode(true);                   // activar: sin confirmación
                                const artId = Number(articulo?.id);
                                const viveEnPromo = promoIds.has(artId);
                                // Artículo común → se convierte en promo. Ya NO se agrega a sí mismo como componente
                                // (Diego 11/11/2026: «eso no lo debe hacer más»): la promo se arma con los artículos
                                // que se elijan.
                                if (!viveEnPromo && artId !== 0 && !Number.isNaN(artId)) {
                                  setConvertirEnPromo(true);
                                  // Nombre por defecto: el del artículo principal
                                  if (!nombre.trim()) setNombre(artNombre);
                                }
                              } else {
                                setConfirmarDesactivar(true);         // desactivar: pedir confirmación
                              }
                            }}
                            disabled={saving || deleting}
                            sx={{ flexShrink: 0 }}
                          >
                            <ToggleButton
                              value="producto"
                              sx={{ px: 1.5, height: 40, fontSize: '0.7rem', fontWeight: 700 }}
                            >
                              Producto
                            </ToggleButton>
                            <ToggleButton value="promo" sx={{ px: 1.5, height: 40, fontSize: '0.7rem', fontWeight: 700 }}>
                              Promoción
                            </ToggleButton>
                            <ToggleButton value="servicio" sx={{ px: 1.5, height: 40, fontSize: '0.7rem', fontWeight: 700 }}>
                              Servicio
                            </ToggleButton>
                          </ToggleButtonGroup>
                        )}
                        {/* Costo objetivo */}
                        <TextField
                          label="Costo Objetivo"
                          type="text"
                          inputMode="decimal"
                          value={pctCostoIdeal}
                          onChange={e => setPctCostoIdeal(parseDecimal(e.target.value))}
                          onBlur={(e) => commitObjetivo(e.target.value)}
                          size="small"
                          inputProps={{ min: 0, max: 150 }}
                          InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                          // Artículo y promo: el objetivo se edita en el pie, abajo del costo real (Diego 11/11/2026).
                          sx={{ width: 124, flexShrink: 0, display: isStaff || !modoInsumo ? 'none' : undefined, '& .MuiOutlinedInput-root': { height: 40 } }}
                        />
                      </Box>
                    </Box>
                  </Box>

                  {servicioMode ? (
                    <RecetaServicio businessId={businessId} articulo={articulo} allArticulos={allArticulos}
                      soloLectura={isStaff} objetivoPct={pctCostoIdeal} onCosto={setServicioCosto} />
                  ) : (<>{/* receta con ingredientes */}
                  <Divider sx={{ mb: 1.5 }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        Ingredientes ({items.length})
                      </Typography>                    <Tooltip title={sortByCosto ? 'Orden manual' : 'Ordenar por costo'}>
                        <IconButton size="small" onClick={() => setSortByCosto(v => !v)}
                          sx={{ p: '2px', color: sortByCosto ? PRIMARY : 'text.disabled' }}>
                          <SortIcon sx={{ fontSize: 14 }} /> {/* importar SortIcon */}
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Divider>

                  {/* ── Header columnas ── */}
                  <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: gridIngredientes,
                    gap: '4px', px: 0.5, mb: 0.5,
                    alignItems: 'end',   // en promo "$ Sin Promo" ocupa 2 renglones: los demás títulos se apoyan abajo
                  }}>
                    {(promoMode
                      ? ['', 'Ingrediente', 'Cantidad', 'Unidad', !veMontos ? '' : '$ Costo Total', !veMontos ? '' : '__SIN_PROMO__', '', 'Observaciones', '', '']
                      : ['', 'Ingrediente', 'Cantidad', 'Unidad', !veMontos ? '' : '$ Costo Total', '', 'Observaciones', '', '']
                    ).map((col, i) => {
                      if (col === '__SIN_PROMO__') {
                        const listaActiva = listaSinPromo
                          ? (priceLists || []).find(l => String(l.id) === String(listaSinPromo))
                          : (priceLists || []).find(l => l.is_favorite);
                        return (
                          <Select
                            key={i}
                            size="small"
                            value={listaSinPromo ?? '_base'}
                            onChange={e => setListaSinPromo(e.target.value === '_base' ? null : e.target.value)}
                            variant="standard"
                            disableUnderline
                            renderValue={() => (
                              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.1 }}>
                                <Box component="span" sx={{ fontSize: '0.68rem', fontWeight: 700, color: 'text.secondary' }}>
                                  $ Sin Promo
                                </Box>
                                <Box component="span" sx={{ fontSize: '0.62rem', fontWeight: 700, color: colorSinPromo }}>
                                  {listaActiva?.name || listaActiva?.nombre || 'Principal'} ▾
                                </Box>
                              </Box>
                            )}
                            MenuProps={{
                              marginThreshold: null,
                              anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
                              transformOrigin: { vertical: 'top', horizontal: 'center' },
                              slotProps: { paper: { style: { maxHeight: '50vh' } } },
                              TransitionProps: {
                                onEntered: (paperEl) => {
                                  try {
                                    const rect = paperEl.getBoundingClientRect();
                                    const available = window.innerHeight - rect.top - 8;
                                    if (available > 0 && rect.height > available) {
                                      paperEl.style.maxHeight = `${available}px`;
                                    }
                                  } catch { /* no-op */ }
                                },
                              },
                            }}
                            sx={{
                              '& .MuiSelect-select': { py: 0, pr: '0 !important', textAlign: 'center' },
                              '& .MuiSvgIcon-root': { display: 'none' },   // la flechita va pegada a la lista (centrada), no en el borde
                            }}
                          >
                            <MenuItem value="_base" sx={{ fontSize: '0.75rem', fontWeight: 700 }}>
                              {(priceLists || []).find(l => l.is_favorite)?.name || 'Principal'}
                            </MenuItem>
                            {(priceLists || []).filter(l => !l.is_favorite).map((l) => {
                              const idxReal = (priceLists || []).findIndex(x => String(x.id) === String(l.id));
                              const c = colorForList(l, idxReal);
                              return (
                                <MenuItem key={l.id} value={l.id} sx={{ fontSize: '0.75rem', fontWeight: 700, color: c }}>
                                  {l.name}
                                </MenuItem>
                              );
                            })}
                          </Select>
                        );
                      }
                      return (
                        <Typography key={i} variant="caption" color="text.secondary"
                          fontWeight={700} sx={{ fontSize: '0.68rem', textAlign: 'center' }}>
                          {col}
                        </Typography>
                      );
                    })}
                  </Box>

                  {hasDuplicates && (
                    <Alert severity="error" sx={{ mb: 1, py: 0.5 }}>Hay ingredientes duplicados</Alert>
                  )}

                  {items.length === 0 ? (
                    <Box ref={recIngredientesRef} sx={{
                      py: 4, textAlign: 'center',
                      border: '2px dashed', borderColor: 'divider', borderRadius: 1.5, mb: 1.5,
                    }}>
                      <Typography variant="body2" color="text.secondary">
                        Sin ingredientes. Hacé click en "Agregar ingrediente".
                      </Typography>
                    </Box>
                  ) : (
                    <Box ref={recIngredientesRef} sx={{ mb: 1.5 }}>
                      {itemsOrdenados.map((item, i) => {
                        const realIndex = items.indexOf(item); // índice real en el array original
                        // Marcado a revisión desde esta receta (Aprobaciones): la fila se resalta.
                        const aRevisar = !!item.supplyId && (propuestaAbierta?.revisar || []).some((x) => Number(x) === Number(item.supplyId));
                        return (
                          <Stack key={realIndex} direction="row" alignItems="center" spacing={0.5}
                            sx={aRevisar ? { bgcolor: '#eaf7fd', boxShadow: 'inset 3px 0 0 #5BC2EA', borderRadius: 1 } : undefined}>
                            {marcarModo && (
                              <Checkbox size="small" disabled={!item.supplyId} checked={!!item.supplyId && marcarSel.has(String(item.supplyId))}
                                onChange={() => toggleMarcar(item.supplyId)} sx={{ p: 0.5 }} />
                            )}
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <ItemRow
                              item={item}
                              index={realIndex}
                              gridTemplate={gridIngredientes}
                              esPromo={promoMode || modoPromoNueva}
                              excluirInsumoId={(modoInsumo || esElaborado) ? articulo?.id : null}
                              getPrecioSinPromo={getPrecioSinPromo}
                              colorSinPromo={colorSinPromo}
                              objetivoReceta={pctCostoIdeal}
                              onChange={(idx, partial) => {
                                changeItem(idx, partial);
                                if (newItemIndex === idx) setNewItemIndex(null);
                              }}
                              onRemove={removeItem}
                              onOpenRecetaElaborado={async (it) => {
                                await autoSave(); // guardar la receta padre antes de bajar en cascada
                                // Item-artículo (promo): abrir receta del artículo componente
                                if (it.esArticulo || it.articleRefId) {
                                  const artId = Number(it.articleRefId);
                                  const art = (allArticulos || []).find(a => Number(a.id ?? a.articulo_id) === artId);
                                  pushElaborado({
                                    id: artId,
                                    nombre: it.supplyNombre || art?.nombre || `#${artId}`,
                                    precio: Number(art?.precio) || 0,
                                    esArticulo: true,
                                  });
                                  return;
                                }
                                const ins = insumos.find(i => String(i.id) === String(it.supplyId));
                                pushElaborado({
                                  id: it.supplyId,
                                  nombre: it.supplyNombre,
                                  precio: ins?.precio_ref || ins?.precio || 0,
                                });
                              }}
                              onCrearMerma={async (it) => {
                                // Recordar la fila: la merma que se cree allá queda aplicada acá al volver
                                mermaPendienteRef.current = {
                                  supplyId: String(it.supplyId),
                                  index: realIndex,
                                  antes: new Set((it.mermas || []).map(m => Number(m.id))),
                                  nuevaId: null, hasta: 0,
                                };
                                await autoSave(); // guardar la receta antes de bajar al insumo
                                const ins = insumos.find(i => String(i.id) === String(it.supplyId));
                                pushElaborado({
                                  id: it.supplyId,
                                  nombre: it.supplyNombre,
                                  precio: ins?.precio_ref || ins?.precio || 0,
                                  initialTab: 'merma',
                                });
                              }}
                              onCrearEquivalencia={async (it) => {
                                // Recordar la fila: la equivalencia que se cree allá queda como su unidad al volver
                                eqPendienteRef.current = {
                                  supplyId: String(it.supplyId),
                                  index: realIndex,
                                  antes: new Set((it.equivalencias || []).map(e => e?.nombre).filter(Boolean)),
                                  nueva: null, hasta: 0,
                                };
                                // Las de la fila pueden no estar cargadas todavía: se toman las del servidor
                                // para no confundir una equivalencia vieja con la nueva.
                                try {
                                  const r = await insumoEquivalenciasList(it.supplyId, insumoBizId);
                                  (Array.isArray(r?.data) ? r.data : []).forEach(e => e?.nombre && eqPendienteRef.current?.antes.add(e.nombre));
                                } catch { /* sigue con las de la fila */ }
                                await autoSave(); // guardar la receta antes de bajar al insumo
                                const ins = insumos.find(i => String(i.id) === String(it.supplyId));
                                pushElaborado({
                                  id: it.supplyId,
                                  nombre: it.supplyNombre,
                                  precio: ins?.precio_ref || ins?.precio || 0,
                                  initialTab: 'equivalencias',
                                });
                              }}
                              insumos={insumos}
                              usedSupplyIds={usedSupplyIds}
                              alertaSemanas={alertaSemanas}
                              autoOpenSearch={newItemIndex === realIndex}
                              recetasElaborados={localRecetasElaborados}
                              allArticulos={allArticulos}
                              articuloId={articulo?.id}
                              businessId={businessId}
                              insumosBizId={insumoBizId}
                              searchOpen={openSearchIdx === realIndex}
                              onSearchOpen={() => setOpenSearchIdx(realIndex)}
                              onSearchClose={() => setOpenSearchIdx(null)}
                              advancedOpen={openAdvancedIdx === realIndex}
                              onAdvancedOpen={() => setOpenAdvancedIdx(realIndex)}
                              onAdvancedClose={() => setOpenAdvancedIdx(f => f === realIndex ? null : f)}
                              soloConCompras={soloConCompras}
                              onToggleSoloConCompras={toggleSoloConCompras}
                              appConfigDesperdicio={appConfig.desperdicioGlobalPct ?? 5}
                              precioVenta={precioActual}
                              rendimiento={rendimiento}
                              onInsumoCreated={(nuevo) => {
                                setInsumos(prev => [nuevo, ...prev]);
                                // Sin esto, un insumo creado desde el buscador de
                                // ingredientes de una receta no aparecía en la
                                // tabla de Insumos ni en el buscador global hasta
                                // recargar la página — nada avisaba fuera de este modal.
                                try { window.dispatchEvent(new CustomEvent('insumos:updated')); } catch { }
                              }}
                            />
                            </Box>
                          </Stack>
                        );
                      })}
                    </Box>
                  )}

                  {/* Marcada a revisión: a diferencia de una propuesta real de un Staff
                      (que sí trae un cambio concreto esperando aprobación), esto es solo
                      un flag de "alguien pidió revisar esto" — se puede seguir editando
                      normal, nunca se borra nada, y al guardar la marca se resuelve sola. */}
                  {propuestaAbierta && !propuestaAbierta.tieneContenido && (
                    <Box sx={{
                      display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, p: 1, px: 1.5,
                      bgcolor: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 1.5,
                      color: '#1e3a8a', fontSize: '0.82rem',
                    }}>
                      <span>🔎</span>
                      <span>
                        {propuestaAbierta.revisar?.length
                          ? <>Hay que <strong>revisar cómo se usa</strong> {propuestaAbierta.revisar.length === 1 ? 'el ingrediente resaltado' : `los ${propuestaAbierta.revisar.length} ingredientes resaltados`} en esta receta</>
                          : <>Esta receta está <strong>marcada para revisión</strong></>}
                        {propuestaAbierta.asignadoA ? ` (asignada a ${propuestaAbierta.asignadoA})` : ''}
                        {propuestaAbierta.adminComment ? ` — "${propuestaAbierta.adminComment}"` : ''}.
                        {' '}Se puede editar normal; al guardar, la marca se resuelve sola.
                      </span>
                    </Box>
                  )}

                  {itemsConUnidadRota.length > 0 && (
                    <Box sx={{
                      display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, p: 1, px: 1.5,
                      bgcolor: '#fff7ed', border: '1px solid #fdba74', borderRadius: 1.5,
                      color: '#9a3412', fontSize: '0.82rem',
                    }}>
                      <span>⚠</span>
                      <span>
                        {itemsConUnidadRota.length === 1
                          ? '1 ingrediente quedó con una unidad que ya no es válida'
                          : `${itemsConUnidadRota.length} ingredientes quedaron con una unidad que ya no es válida`}
                        {' '}(se ve en naranja más abajo) — probablemente cambió la receta de ese insumo. No cuentan en el costo total hasta que les elijas una unidad de nuevo y guardes.
                      </span>
                    </Box>
                  )}

                  <Stack direction="row" spacing={1} sx={{ mb: 2.5 }}>
                    <Button
                      ref={recAgregarRef}
                      startIcon={insumosLoading ? <CircularProgress size={14} /> : <AddIcon />}
                      onClick={addItem}
                      size="small"
                      disabled={insumosLoading}
                      variant="outlined"
                      sx={{ borderColor: PRIMARY, color: PRIMARY }}
                    >
                      Agregar ingrediente
                    </Button>

                  </Stack>

                  <Divider sx={{ mb: 2 }} />
                  </>)}

                  {costoGuardadoDesactualizado && veMontos && (
                    <Box sx={{
                      display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, p: 1, px: 1.5,
                      bgcolor: '#fff7ed', border: '1px solid #fdba74', borderRadius: 1.5,
                      color: '#9a3412', fontSize: '0.82rem',
                    }}>
                      <span>⚠</span>
                      <span>
                        El costo guardado (${fmt(Number(receta?.costo_total) || 0)}) no coincide con el cálculo
                        actual (${fmt(costoTotal)}) — algún ingrediente (una sub-receta) cambió de precio o de
                        rendimiento desde la última vez que se guardó esta receta. Guardá de nuevo para
                        actualizarlo.
                      </span>
                    </Box>
                  )}

                  {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
                  {success && <Alert severity="success" sx={{ mb: 1.5 }}>¡Receta guardada!</Alert>}
                  {pendingApproval && (
                    <Alert severity="info" sx={{ mb: 1.5 }}>
                      Enviado a revisión — un admin lo tiene que aprobar antes de que se aplique.
                    </Alert>
                  )}
                </>
              );
            })()}
          </Box>

          {/* Pie de costos fijo (no scrollea con los ingredientes): solo donde antes se veía, la receta;
              no en Merma/Compras/Equivalencias/Uso, ni cargando, ni en el selector o el cartel del insumo. */}
          {pieVisible && !consultaCel && (
            <Box ref={recResumenRef} sx={{ flexShrink: 0 }}>
            <PieCostos
              esServicio={servicioMode}
              modoInsumo={modoInsumo}
              verCostosExtra={verCostosExtra}
              setVerCostosExtra={setVerCostosExtra}
              rendimientoPeso={rendimientoPeso}
              rendimiento={rendimiento}
              rendimientoUnidad={rendimientoUnidad}
              costoTotalMostrado={costoTotalMostrado}
              labelPorUnidad={labelPorUnidad}
              costoXRendimiento={costoXRendimiento}
              unidadPeso={unidadPeso}
              isStaff={isStaff}
              promoMode={promoMode}
              ventaSinPromo={ventaSinPromo}
              etiquetaRegla={etiquetaRegla}
              onAjustarPrecioPromo={reglaPromoActiva ? ajustarPrecioPromo : null}
              onAjustarPrecio={esArticuloComun ? ajustarPrecioProd : null}
              precioEsNuevo={esArticuloComun && Number(precioNuevoProd) > 0}
              precioSugeridoObjetivo={precioSugerido}
              onObjetivoMovido={esArticuloComun ? () => setPrecioNuevoProd(null) : null}
              articuloPromo={reglaPromoActiva && articuloUnicoPromo ? {
                nombre: articuloUnicoPromo.supplyNombre || articuloUnicoPromo.nombre || 'Artículo',
                precio: precioArticuloUnico,
                editado: Number(preciosArticuloPromo[String(articuloUnicoPromo.articleRefId)]) > 0,
                onCambiar: (v) => cambiarPrecioArticuloPromo(articuloUnicoPromo.articleRefId, v),
                paso: pasoPrecio,
              } : null}
              colorSinPromo={colorSinPromo}
              editandoObjetivo={editandoObjetivo}
              setEditandoObjetivo={setEditandoObjetivo}
              objetivoDraft={objetivoDraft}
              setObjetivoDraft={setObjetivoDraft}
              commitObjetivo={commitObjetivo}
              pctCostoIdeal={pctCostoIdeal}
              setPctCostoIdeal={setPctCostoIdeal}
              cambiarObjetivo={(v) => { if (esArticuloComun) setPrecioNuevoProd(null); setPctCostoIdeal(parseDecimal(v)); }}
              editandoPrecioSugerido={editandoPrecioSugerido}
              setEditandoPrecioSugerido={setEditandoPrecioSugerido}
              precioSugeridoDraft={precioSugeridoDraft}
              setPrecioSugeridoDraft={setPrecioSugeridoDraft}
              commitPrecioSugerido={commitPrecioSugerido}
              precioSugerido={esArticuloComun && Number(precioNuevoProd) > 0 ? Number(precioNuevoProd) : precioSugerido}
              sugeridoExcedeVenta={sugeridoExcedeVenta}
              precioActual={precioActual}
              estaPorDebajo={estaPorDebajo}
              pctCostoActual={pctCostoActual}
              comensales={comensales}
              comensalesSugerido={comensalesSugerido}
              onComensales={isStaff ? null : cambiarComensales}
              acciones={verFicha ? (
                <BotonesReceta enPie receta={!!fichaCtl?.puedeBorrar} saving={!!fichaCtl?.guardando} deleting={false} loading={!fichaCtl}
                  hasDuplicates={!fichaCtl || fichaCtl.faltan || !fichaCtl.sucio}
                  onSave={() => fichaCtl?.guardar()} onCancel={() => fichaCtl?.descartar()} onBorrar={() => fichaCtl?.borrar()} />
              ) : accionesEnPie ? botonesReceta(true) : null}
            />
            </Box>
          )}

          {marcarModo && (
            <Box sx={{ px: 3, py: 1.25, borderTop: '1px solid', borderColor: 'divider', bgcolor: '#fff8e6', display: 'flex', gap: 1.5, alignItems: 'center' }}>
              <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                {marcarSel.size ? `${marcarSel.size} ingrediente(s) marcados` : 'Sin ingredientes marcados: se marca la receta entera'}
              </Typography>
              <SelectorRevisor businessId={businessId} value={asignadoRev} onChange={setAsignadoRev} minWidth={160} />
              <TextField size="small" fullWidth placeholder="Nota para quien lo revisa…" value={notaRev} onChange={(e) => setNotaRev(e.target.value)} />
              <Button variant="contained" color="warning" size="small" disabled={enviandoRev || !notaRev.trim()} onClick={enviarRevision} sx={{ whiteSpace: 'nowrap' }}>
                {enviandoRev ? 'Enviando…' : 'Enviar'}
              </Button>
            </Box>
          )}
          {/* ── FOOTER ── (en artículos los botones van en el pie de costos) */}
          {!accionesEnPie && !verFicha && !consultaCel && <Box sx={{
            px: 3, py: 1.5, borderTop: '1px solid', borderColor: 'divider',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexShrink: 0, bgcolor: 'background.paper',
          }}>
            <Stack direction="row" spacing={1} alignItems="center">
            </Stack>
            {!(modoInsumo && tab !== 'receta') && botonesReceta()}
          </Box>}
        </Box >
      </Modal >

      <RecorridoReceta rec={rec} pasos={pasosReceta} />

      {/* ── Modal notas + foto ── */}
      {
        notasModalOpen && (
          <NotasModal
            notas={notas}
            foto={foto}
            fotos={fotos}
            notasUpdatedAt={notasUpdatedAt}
            articuloId={articulo?.id}
            businessId={businessId}
            esElaborado={esElaborado}  // ← agregar
            nombreProducto={nombre || artNombre || ''}
            metodoCoccion={metodoCoccion}
            temperatura={temperatura}
            tiempoMin={tiempoMin}
            pasos={pasos}
            almacenamientoFreezer={almacenamientoFreezer}
            almacenamientoHeladera={almacenamientoHeladera}
            observacionesUrl={recetaBaseUrl ? `${recetaBaseUrl}/observaciones` : null}
            recetaExiste={!!receta?.id}
            onSave={(n, fArr, ts, prep) => {
              setNotas(n);
              setFotos(fArr);                        // array de fotos
              setFoto(fArr[0] || null);              // compat: `foto` = primera del array
              if (ts) setNotasUpdatedAt(ts);
              if (prep) {
                setMetodoCoccion(prep.metodoCoccion ?? '');
                setTemperatura(prep.temperatura ?? '');
                setTiempoMin(prep.tiempoMin ?? '');
                setPasos(Array.isArray(prep.pasos) ? prep.pasos : []);
                setAlmacenamientoFreezer(prep.almacenamientoFreezer ?? '');
                setAlmacenamientoHeladera(prep.almacenamientoHeladera ?? '');
              }
            }}
            onClose={() => setNotasModalOpen(false)}
          />
        )
      }

      {previewFotoOpen && foto && (
        <VistaPreviaFotoModal
          foto={foto}
          onEditar={() => { setEditarFotoSrc(foto); setPreviewFotoOpen(false); }}
          onQuitar={() => { setFoto(null); setPreviewFotoOpen(false); }}
          onClose={() => setPreviewFotoOpen(false)}
        />
      )}
      {editarFotoSrc && (
        <EditorFotoModal
          imagenSrc={editarFotoSrc}
          onConfirmar={(recortada) => { setFoto(recortada); setEditarFotoSrc(null); }}
          onCancelar={() => setEditarFotoSrc(null)}
        />
      )}

      {/* ── Vista Cocina ── */}
      {
        cocinaModalOpen && (
          <VistaCocinaModal
            nombre={nombre || artNombre}
            rendimiento={rendimiento}
            items={items}
            notas={notas}
            foto={foto}
            onClose={() => setCocinaModalOpen(false)}
          />
        )
      }

      {reemplazarModalOpen && (
        <ModalReemplazarInsumo
          insumoId={articulo?.id}
          insumoNombre={artNombre}
          businessId={insumoBizId}
          insumos={insumos}
          onClose={() => setReemplazarModalOpen(false)}
          alertaSemanas={alertaSemanas}
          onReemplazado={(r) => {
            setReemplazarModalOpen(false);
            // Avisar a TODOS los RecetaModal abiertos (cascada) que no autoguarden
            try { window.dispatchEvent(new CustomEvent('insumo:reemplazado')); } catch { }
            skipAutoSaveRef.current = true;
            setElaboradosStack([]);
            try { window.dispatchEvent(new CustomEvent('articulos:updated')); } catch { }
            try { window.dispatchEvent(new CustomEvent('recetas:bulk-deleted')); } catch { }
            try { window.dispatchEvent(new CustomEvent('insumos:updated')); } catch { }
            onClose();
          }}
        />
      )}

      <DialogosReceta
        confirmRompeRotos={confirmRompeRotos} resolverConfirmRompe={resolverConfirmRompe}
        confirmDelete={confirmDelete} setConfirmDelete={setConfirmDelete} handleDelete={handleDelete} deleting={deleting} artNombre={artNombre}
        confirmarDesactivar={confirmarDesactivar} setConfirmarDesactivar={setConfirmarDesactivar} desactivarPromo={desactivarPromo} articulo={articulo}
        reemplazarAviso={reemplazarAviso} setReemplazarAviso={setReemplazarAviso}
      />

      {/* Popover de búsqueda de la lupa */}
      <Popover
        open={Boolean(lupaAnchor)}
        anchorEl={lupaAnchor}
        onClose={() => { setLupaAnchor(null); setLupaQuery(''); setLupaResults([]); }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 340, maxHeight: 420, p: 1.5 } }}
      >
        <TextField
          fullWidth
          size="small"
          autoFocus
          inputRef={lupaInputRef}
          placeholder={modoInsumo ? 'Buscar insumo…' : 'Buscar artículo…'}
          value={lupaQuery}
          onChange={(e) => { setLupaQuery(e.target.value); buscarLupa(e.target.value); }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
        />
        <Box sx={{ mt: 1, maxHeight: 330, overflowY: 'auto' }}>
          {lupaLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}><CircularProgress size={20} /></Box>
          ) : lupaResults.length === 0 ? (
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', textAlign: 'center', py: 2 }}>
              {lupaQuery.trim() ? 'Sin resultados' : 'Escribí para buscar'}
            </Typography>
          ) : (
            lupaResults.map(item => (
              item.esArticulo ? (
                // Artículo: render simple (no tiene los campos de insumo)
                <Box
                  key={`a-${item.id}`}
                  onClick={() => abrirDesdeLupa(item)}
                  sx={{
                    px: 1.5, py: 0.75, borderRadius: 1, cursor: 'pointer',
                    borderBottom: '1px solid', borderColor: 'divider',
                    '&:hover': { bgcolor: 'action.hover' },
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  }}
                >
                  <Typography variant="body2" fontWeight={600} sx={{ fontSize: '0.8rem' }}>{item.nombre}</Typography>
                  <Chip label="Artículo" size="small"
                    sx={{ height: 16, fontSize: 9, bgcolor: '#7c3aed15', color: '#7c3aed' }} />
                </Box>
              ) : (
                // Insumo: misma fila que el buscador de ingredientes (costo, colores, badges)
                <FilaResultadoInsumo
                  key={`i-${item.id}`}
                  ins={item}
                  alertaSemanas={alertaSemanas}
                  onClick={() => abrirDesdeLupa(item)}
                />
              )
            ))
          )}
        </Box>
      </Popover>

      <ExcluirListasModal
        open={excluirOpen}
        onClose={() => setExcluirOpen(false)}
        bizId={businessId}
        lists={priceLists}
        byList={priceListsByList}
        scope="articulo"
        scopeIds={articuloIdNum ? [articuloIdNum] : []}
        scopeLabel={artNombre}
        notify={(msg) => { /* opcional */ }}
      />

      {
        elaboradosStack.map((elaborado, stackIdx) => (
          <RecetaModal
            key={`elaborado-${elaborado.id}-${stackIdx}`}
            open={true}
            esElaborado={!elaborado.esArticulo}  // ← false si es artículo gemelo
            modoInsumo={!elaborado.esArticulo}
            initialTab={elaborado.initialTab || null}
            activeBizId={comprasBizId}
            saltarSelector
            // "Top por gasto" dentro de este nivel anidado (insumo abierto desde
            // un ingrediente de la receta de un artículo): reemplaza ESTE nivel
            // de la pila por el insumo elegido, en vez de apilar uno nuevo — el
            // key de abajo incluye el id, así que cambiarlo remonta limpio el
            // modal ya en la pestaña Compras, igual que el salto de nivel
            // superior en InsumosMain.jsx (ver `saltarAInsumo`).
            // ‹ › en el insumo abierto desde la receta: recorren los ingredientes-insumo de ESTA receta,
            // manteniendo la pestaña en la que estás (Diego 12/11/2026).
            onNavigate={elaborado.esArticulo ? undefined : (dir, tabActual) => {
              const lista = insumosDeLaReceta;
              const idx = lista.findIndex(x => Number(x.id) === Number(elaborado.id));
              const sig = lista[dir === 'prev' ? idx - 1 : idx + 1];
              if (idx === -1 || !sig) return;
              setElaboradosStack((prev) => {
                const next = prev.slice();
                next[stackIdx] = { id: sig.id, nombre: sig.nombre, precio: 0, initialTab: tabActual || elaborado.initialTab || null };
                return next;
              });
            }}
            canNavigate={(() => {
              const idx = insumosDeLaReceta.findIndex(x => Number(x.id) === Number(elaborado.id));
              return { prev: idx > 0, next: idx >= 0 && idx < insumosDeLaReceta.length - 1 };
            })()}
            onSaltarAInsumo={(item) => {
              if (!item?.id) return;
              setElaboradosStack((prev) => {
                const next = prev.slice();
                next[stackIdx] = { id: Number(item.id), nombre: item.nombre, precio: 0, initialTab: 'compras' };
                return next;
              });
            }}
            costoObjetivoExterno={elaborado.pctObjetivo != null ? Number(elaborado.pctObjetivo) : globalConfigObjetivo}
            onClose={() => {
              if (stackIdx === elaboradosStack.length - 1) {
                popElaborado();
                // Red de seguridad: refrescar el insumo aunque el cambio hecho adentro
                // (merma/equivalencia/compra) no haya disparado su evento correspondiente.
                if (!elaborado.esArticulo) {
                  refrescarInsumoPuntual(elaborado.id);
                  // Mismo evento que dispara onSaved: este onClose es la única vía de
                  // salida cuando el nivel anidado se cierra sin pasar por onSaved (ej.
                  // con la "X" en vez del botón Guardar, tras haber guardado adentro) —
                  // sin esto, el padre quedaba con el costo viejo del ítem hasta cerrar y
                  // reabrir TODO el modal.
                  try {
                    window.dispatchEvent(new CustomEvent('receta-elaborado:costo-changed', {
                      detail: { insumoId: elaborado.id }
                    }));
                  } catch { }
                }
                // Si estamos cerrando el último del stack, refrescar gemelos del modal base
                // para reflejar cambios de objetivo individuales
                if (elaboradosStack.length === 1) {
                  loadGemelosGroup();
                }
              }
            }}
            articulo={elaborado}
            businessId={elaborado.esArticulo ? businessId : insumoBizId}
            insumosBizId={insumoBizId}
            getRecetaUrl={
              elaborado.esArticulo
                ? `${BASE}/businesses/${businessId}/articles/${elaborado.id}/receta`
                : `${BASE}/businesses/${insumoBizId}/insumos/${elaborado.id}/receta`
            }
            saveRecetaUrl={
              elaborado.esArticulo
                ? `${BASE}/businesses/${businessId}/articles/${elaborado.id}/receta`
                : `${BASE}/businesses/${insumoBizId}/insumos/${elaborado.id}/receta`
            }
            recetasElaborados={localRecetasElaborados}
            priceLists={priceLists}
            priceListsByList={priceListsByList}
            precioManualDe={precioManualDe}
            onSaved={(saved) => {
              popElaborado();
              // Avisar a los modales padre que este elaborado cambió su costo,
              // para que recarguen sus items (propagación ya persistida en DB).
              try {
                window.dispatchEvent(new CustomEvent('receta-elaborado:costo-changed', {
                  detail: { insumoId: elaborado.id }
                }));
              } catch { }
              // Refrescar gemelos del modal base si era el último
              if (elaboradosStack.length === 1) {
                loadGemelosGroup();
              }
              // Receta borrada: sacar del mapa para que deje de figurar como elaborado
              if (saved?.costo_total === 0 && saved?.costo_por_porcion === 0) {
                setLocalRecetasElaborados(prev => {
                  const next = { ...prev };
                  delete next[String(elaborado.id)];
                  return next;
                });
                // Sin receta: vuelve a ser insumo simple, el costo sale de la compra
                setInsumos(prev => prev.map(i =>
                  String(i.id) === String(elaborado.id)
                    ? { ...i, es_elaborado: false, tiene_receta: false, costo_efectivo_origen: 'compra' }
                    : i
                ));
                setItems(prev => prev.map(it =>
                  String(it.supplyId) === String(elaborado.id)
                    ? { ...it, _refreshed: Date.now() }
                    : it
                ));
                return;
              }
              if (saved?.costo_total != null || saved?.costo_por_porcion != null) {
                const costoTotal = saved.costo_total ?? (saved.costo_por_porcion * (saved.porciones || 1));
                const porciones = saved.porciones || 1;
                const precioSugerido = saved.precio_sugerido || 0;
                setLocalRecetasElaborados(prev => ({
                  ...prev,
                  [String(elaborado.id)]: {
                    costoTotal, porciones, precioSugerido,
                    rendimientoPeso: saved.rendimiento_peso != null ? Number(saved.rendimiento_peso) : (prev[String(elaborado.id)]?.rendimientoPeso ?? null),
                    unidadPeso: saved.unidad_peso || prev[String(elaborado.id)]?.unidadPeso || null,
                    rendimientoUnidad: saved.rendimiento_unidad || prev[String(elaborado.id)]?.rendimientoUnidad || 'porcion',
                  },
                }));
                // La receta recién guardada es lo más nuevo: el origen pasa a elaboración
                setInsumos(prev => prev.map(i =>
                  String(i.id) === String(elaborado.id)
                    ? { ...i, es_elaborado: true, tiene_receta: true, costo_efectivo_origen: 'elaboracion' }
                    : i
                ));
                setItems(prev => prev.map(it =>
                  String(it.supplyId) === String(elaborado.id)
                    ? { ...it, _refreshed: Date.now() }
                    : it
                ));
              }
            }}
          />
        ))
      }
    </>
  );
}
