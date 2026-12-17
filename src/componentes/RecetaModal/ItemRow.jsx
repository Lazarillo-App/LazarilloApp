/* eslint-disable react-hooks/exhaustive-deps */
// src/componentes/RecetaModal/ItemRow.jsx
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Box, Typography, TextField, IconButton, Tooltip, Chip,
  Select, MenuItem, Checkbox, InputAdornment,
  Popover, Button,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import SearchIcon from '@mui/icons-material/Search';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HistoryIcon from '@mui/icons-material/History';
import NotesIcon from '@mui/icons-material/Notes';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import TuneIcon from '@mui/icons-material/Tune';
import { insumoEquivalenciasList, insumoMermasList, insumoUpdate, insumoDeshacerCostoManual, insumoRecargoAlcance, insumoRecargo } from '@/servicios/apiInsumos';
import { codigoPosArticulo } from '@/utils/codigoArticulo';
import { coincidePalabras, palabrasDe } from '@/utils/buscarTexto';
import { sanitizeDecimal } from '@/utils/decimales';
import {
  PRIMARY, UNIDADES, TIPO_COSTO_OPTS, fmt, fmtDate, stepCantidad,
  canonicalUnit, getAlertaColor, opcionesUnidadItem, etiquetaUnidadRend, ETIQUETA_REND,
} from './helpers';
import { calcFactorMerma, calcCostoUnitarioItem } from './calcCosto';
import NotasItemModal from './NotasItemModal';
import { InsumoNuevoModal } from '@/componentes/configuracion/ABMModals';
import { downwardMenuProps } from '@/utils/menuProps';
import { useAccess } from '@/context/AccessContext';

/* ════════════════════════════════════════
   FILA DE INGREDIENTE
════════════════════════════════════════ */
/**
 * recetasElaborados: { [supplyId]: { costoTotal, porciones, precioSugerido } }
 * Permite que cuando un insumo es un "elaborado", el costo se tome de su receta.
 */
export default function ItemRow({
  item, index, onChange, onRemove,
  insumos, usedSupplyIds, alertaSemanas,
  autoOpenSearch, recetasElaborados = {},
  allArticulos = [],
  objetivoReceta = 30,
  articuloId,
  // Elaborado que se está costeando: no puede elegirse como ingrediente de sí mismo (Diego 17/12/2026).
  excluirInsumoId = null,
  businessId,
  insumosBizId,
  onOpenRecetaElaborado,
  onCrearMerma,
  onCrearEquivalencia,
  colorSinPromo = '#7c3aed',
  searchOpen,
  onSearchOpen,
  onSearchClose,
  advancedOpen,
  onAdvancedOpen,
  onAdvancedClose,
  gridTemplate = '20px 1.8fr 68px 66px 80px 28px 1fr 28px 28px',
  esPromo = false,
  getPrecioSinPromo = null,
  soloConCompras = false,
  onToggleSoloConCompras,
  appConfigDesperdicio = 5,
  precioVenta = 0,
  rendimiento = 1,
  onInsumoCreated,
}) {
  // Staff: nada con valores de plata (usuaria 10/11): sin $/unidad, sin costo de la línea, sin precios
  // en el buscador ni el tipo de costo. Cantidad, unidad, merma y notas quedan igual.
  const { veMontos = true } = useAccess() || {};
  const sinPlata = !veMontos;
  const [search, setSearch] = useState('');
  const [selectorEl, setSelectorEl] = useState(null);   // ancla del desplegable de búsqueda (Popover)
  const [crearInsumoOpen, setCrearInsumoOpen] = useState(false);
  const [editarInsumoOpen, setEditarInsumoOpen] = useState(false);
  // Insumo de la fila (no artículo ni promo) — lo edita el ícono de lápiz chico
  // que aparece junto al nombre (ver más abajo).
  const insumoDeFila = item.supplyId && !item.articleRefId && !item.esArticulo
    ? (insumos || []).find(i => String(i.id) === String(item.supplyId)) || null
    : null;
  // Precio manual cuando el insumo todavía no tiene ninguno (sin compras, ni
  // precio_ref cargado) — se guarda como el precio_ref del INSUMO, no solo de
  // esta fila, para que valga en cualquier receta que lo use.
  const [precioManualEdit, setPrecioManualEdit] = useState(false);
  const [precioManualVal, setPrecioManualVal] = useState('');
  const [precioManualSaving, setPrecioManualSaving] = useState(false);
  // Cambiar el costo del insumo desde la fila, tocando el «$X/u» (Diego 19/11/2026): queda como costo
  // manual del insumo (todas las recetas, todos los locales) hasta que entra una compra nueva.
  const [costoEl, setCostoEl] = useState(null);
  const [costoVal, setCostoVal] = useState('');
  const [costoSaving, setCostoSaving] = useState(false);
  const [costoError, setCostoError] = useState('');
  const guardarCostoInsumo = async () => {
    const raw = String(costoVal).replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
    const val = raw === '' ? NaN : Number(raw);
    if (!(val > 0)) { setCostoError('Poné un costo mayor a 0'); return; }
    setCostoSaving(true); setCostoError('');
    try {
      await insumoUpdate(item.supplyId, { precioRef: val }, insumosBizId || businessId);
      // Se ve al instante en la fila; el refresco del insumo lo confirma.
      onChange(index, { precioRefDB: val });
      try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: item.supplyId } })); } catch { /* noop */ }
      setCostoEl(null);
    } catch (e) {
      setCostoError(e?.message || 'No se pudo guardar');
    } finally {
      setCostoSaving(false);
    }
  };
  // Deshacer el costo manual: vuelve al de las compras (o al precio de antes si no tiene).
  const deshacerCostoInsumo = async () => {
    setCostoSaving(true); setCostoError('');
    try {
      const r = await insumoDeshacerCostoManual(item.supplyId, insumosBizId || businessId);
      if (Number(r?.precio_ref) > 0) onChange(index, { precioRefDB: Number(r.precio_ref) });
      try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: item.supplyId } })); } catch { /* noop */ }
      setCostoEl(null);
    } catch (e) {
      if (e?.status === 409) {
        try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: item.supplyId } })); } catch { /* noop */ }
      }
      setCostoError(e?.message || 'No se pudo deshacer');
    } finally {
      setCostoSaving(false);
    }
  };
  // Recargo % (Diego 19/11/2026): sube X % sobre el costo actual, a este insumo o a todos los que se
  // le compran a su proveedor (se pregunta antes de aplicar). Queda manual hasta la próxima compra.
  const [costoModo, setCostoModo] = useState('precio');      // 'precio' | 'recargo'
  const [costoBase, setCostoBase] = useState(0);             // costo actual al abrir
  const [recargoPct, setRecargoPct] = useState('');
  const [recargoAlcance, setRecargoAlcance] = useState(null); // null (sin elegir) | 'insumo' | 'proveedor'
  const [alcanceInfo, setAlcanceInfo] = useState(null);       // { loading } | { proveedor, insumos }
  const pctNum = (() => { const n = Number(String(recargoPct).replace(',', '.')); return Number.isFinite(n) ? n : NaN; })();
  const pctValido = Number.isFinite(pctNum) && pctNum !== 0 && pctNum > -95 && pctNum <= 1000;
  const irARecargo = () => {
    setCostoModo('recargo'); setCostoError('');
    if (alcanceInfo) return;
    setAlcanceInfo({ loading: true });
    insumoRecargoAlcance(item.supplyId, insumosBizId || businessId)
      .then((r) => setAlcanceInfo({ proveedor: r?.proveedor || null, insumos: r?.insumos || [] }))
      .catch(() => setAlcanceInfo({ proveedor: null, insumos: [], error: true }));
  };
  const aplicarRecargo = async () => {
    if (!pctValido) { setCostoError('Poné un porcentaje distinto de 0'); return; }
    if (!recargoAlcance) { setCostoError('Elegí a qué se lo aplico'); return; }
    setCostoSaving(true); setCostoError('');
    try {
      const r = await insumoRecargo({ insumoId: item.supplyId, pct: pctNum, alcance: recargoAlcance }, insumosBizId || businessId);
      const items = Array.isArray(r?.items) ? r.items : [];
      const propio = items.find((x) => String(x.id) === String(item.supplyId));
      if (propio) onChange(index, { precioRefDB: Number(propio.despues) });
      try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: item.supplyId } })); } catch { /* noop */ }
      const otros = items.map((x) => x.id).filter((id) => String(id) !== String(item.supplyId));
      if (otros.length) { try { window.dispatchEvent(new CustomEvent('insumos:costos-lote', { detail: { insumoIds: otros } })); } catch { /* noop */ } }
      setCostoEl(null);
    } catch (e) {
      setCostoError(e?.message || 'No se pudo aplicar el recargo');
    } finally {
      setCostoSaving(false);
    }
  };
  const [notasOpen, setNotasOpen] = useState(false);
  const showAdvanced = !!advancedOpen;
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const searchInputRef = useRef(null);
  const cantidadRef = useRef(null);
  const listRef = useRef(null);
  // Leemos directo del prop (el padre ya mantiene el mapa actualizado). Un estado local
  // acá desincronizaba: al completarse el fetch de porciones el prop cambia pero la copia
  // local se quedaba con porciones=1 hasta remontar, mostrando el costo total sin dividir.
  const localRecetasElaborados = recetasElaborados;

  const wasAutoOpened = useRef(autoOpenSearch && !item.supplyId && !item.articleRefId);

  // Si el search se cierra y no hay insumo seleccionado, eliminar la fila —
  // pero no mientras esté abierto el modal de "Crear insumo nuevo": ese es
  // una continuación del mismo flujo (el usuario está definiendo el insumo
  // que después va a quedar seleccionado), no un abandono de la búsqueda.
  useEffect(() => {
    if (!searchOpen && !crearInsumoOpen && wasAutoOpened.current && !item.supplyId && !item.articleRefId) {
      onRemove(index);
    }
    if (item.supplyId || item.articleRefId) {
      wasAutoOpened.current = false;
    }
  }, [searchOpen, crearInsumoOpen, item.supplyId, item.articleRefId, index, onRemove]);

  useEffect(() => {
    if (autoOpenSearch) {
      onSearchOpen();
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const handleClickOutside = (e) => {
      // Ignorar clicks en el dropdown o trigger de búsqueda, y también
      // cualquier click dentro de un Dialog/Modal abierto encima (ej. el de
      // "Crear insumo nuevo" con el checkbox de padrino) — ese modal se
      // porta fuera de este árbol del DOM, así que sin este chequeo un click
      // ahí se tomaba como "afuera", cerraba el search y (ver el efecto de
      // abajo) terminaba borrando toda la fila con el modal adentro.
      if (e.target.closest('[data-search-dropdown]') ||
        e.target.closest('[data-search-trigger]') ||
        e.target.closest('.MuiDialog-root, .MuiModal-root')) return;
      onSearchClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [searchOpen, onSearchClose]);

  useEffect(() => {
    if (focusedIndex < 0 || !listRef.current) return;
    const els = listRef.current.querySelectorAll('[data-option-index]');
    const el = els[focusedIndex];
    if (!el) return;

    const container = listRef.current;
    const elTop = el.offsetTop;
    const elBottom = elTop + el.offsetHeight;
    const containerTop = container.scrollTop;
    const containerBottom = containerTop + container.clientHeight;

    if (elBottom > containerBottom) {
      container.scrollTop = elBottom - container.clientHeight;
    } else if (elTop < containerTop) {
      container.scrollTop = elTop;
    }
  }, [focusedIndex]);

  // Repetir un insumo está permitido (otro renglón, otra cantidad u observación): ya no se marca en rojo.
  const isDuplicate = false;

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    // Por palabras sueltas, en cualquier orden y sin tildes: «pan molde» encuentra «Pan de molde blanco».
    const palabras = palabrasDe(q);

    // ── Buscador GENERAL: artículos + insumos juntos, con etiqueta _tipo ──
    // Artículos (excluyendo el propio dueño de la receta)
    let arts = !esPromo ? [] : (q
      ? allArticulos.filter(a =>
        coincidePalabras(a.nombre, palabras) ||
        String(a.id).includes(q) ||
        codigoPosArticulo(a.id, a).includes(q))
      : [...allArticulos])
      .filter(a => Number(a.id) !== Number(articuloId))
      .map(a => ({ ...a, _tipo: 'articulo' }));
    // Búsqueda numérica: priorizar coincidencia exacta de código en artículos
    if (q.length > 0 && /^\d+$/.test(q)) {
      arts.sort((a, b) => {
        const aCod = String(a.codigo_pos ?? a.codigo ?? a.codigo_maxi ?? codigoPosArticulo(a.id, a));
        const bCod = String(b.codigo_pos ?? b.codigo ?? b.codigo_maxi ?? codigoPosArticulo(b.id, b));
        const aExact = aCod === q;
        const bExact = bCod === q;
        if (aExact !== bExact) return aExact ? -1 : 1;
        const aStarts = aCod.startsWith(q);
        const bStarts = bCod.startsWith(q);
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
        return 0;
      });
    }

    let list = (q
      ? insumos.filter(i =>
        coincidePalabras(i.nombre, palabras) ||
        String(i.id).includes(q) ||
        String(i.codigo_maxi || '').includes(q)
      )
      : [...insumos])
      // Un elaborado no puede llevarse a sí mismo.
      .filter(i => excluirInsumoId == null || String(i.id) !== String(excluirInsumoId));

    // Filtro "solo con compras"
    if (soloConCompras) {
      list = list.filter(i => !!i.fecha_ultima_compra);
    }

    const esBusquedaNumerica = q.length > 0 && /^\d+$/.test(q);
    list.sort((a, b) => {
      // 0) Búsqueda por código: coincidencia exacta primero
      if (esBusquedaNumerica) {
        const aCod = String(a.codigo_maxi ?? a.codigo_mostrar ?? a.id ?? '');
        const bCod = String(b.codigo_maxi ?? b.codigo_mostrar ?? b.id ?? '');
        const aExact = aCod === q || String(a.id) === q;
        const bExact = bCod === q || String(b.id) === q;
        if (aExact !== bExact) return aExact ? -1 : 1;
        // Después, los que empiezan con esos dígitos
        const aStarts = aCod.startsWith(q);
        const bStarts = bCod.startsWith(q);
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
      }
      // 1) Siempre: los que tienen compras van primero (aunque el ojo esté off)
      const aCompra = !!a.fecha_ultima_compra;
      const bCompra = !!b.fecha_ultima_compra;
      if (aCompra !== bCompra) return aCompra ? -1 : 1;
      // 2) Entre los que tienen compras, más recientes/frecuentes primero
      if (aCompra && bCompra) {
        const aCnt = Number(a.cantidad_compras || 0);
        const bCnt = Number(b.cantidad_compras || 0);
        if (aCnt !== bCnt) return bCnt - aCnt;
      }
      // 3) Luego por precio asc, luego alfabético
      const aP = Number(a.precio_ref ?? a.precio_promedio ?? a.precio ?? 0);
      const bP = Number(b.precio_ref ?? b.precio_promedio ?? b.precio ?? 0);
      if (aP > 0 && bP > 0) return aP - bP;
      if (aP > 0) return -1;
      if (bP > 0) return 1;
      return (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' });
    });

    // Sin buscar nada todavía (recién se abrió el desplegable): el insumo que YA
    // está cargado en esta fila va primero, siempre — antes el orden dependía solo
    // de compras/precio y el insumo actual podía aparecer en cualquier lado (o ni
    // en los primeros 30), así que reabrir el buscador para "cambiar insumo" se
    // sentía random en vez de arrancar desde lo que ya estaba puesto.
    if (!q && item.supplyId) {
      const idx = list.findIndex(i => String(i.id) === String(item.supplyId));
      if (idx > 0) list = [list[idx], ...list.slice(0, idx), ...list.slice(idx + 1)];
    }

    // Etiquetar insumos y combinar: artículos primero, luego insumos
    const insumosTag = list.slice(0, 30).map(i => ({ ...i, _tipo: 'insumo' }));
    // "Crear insumo nuevo" siempre primero — no hace falta que la búsqueda
    // esté vacía de resultados para poder dar de alta uno.
    const crearOpcion = { _tipo: 'crear', id: '__crear_insumo__' };
    return [crearOpcion, ...arts.slice(0, 30), ...insumosTag];
  }, [insumos, search, soloConCompras, allArticulos, articuloId, esPromo, item.supplyId, excluirInsumoId]);

  // "Crear insumo nuevo" queda siempre primero en la lista, pero el foco por
  // defecto no debe caer ahí: si hay resultados reales, el índice 1 (el primer
  // resultado real) es el que gana con Enter sin navegar — igual que antes de
  // agregar la opción de crear. Solo si no hay ningún resultado real, Enter cae
  // directo en "crear".
  useEffect(() => {
    if (!search.trim()) { setFocusedIndex(-1); return; }
    setFocusedIndex(filtrados.length > 1 ? 1 : 0);
  }, [filtrados]);

  const selectInsumo = useCallback((ins) => {
    if (ins._tipo === 'crear') {
      setCrearInsumoOpen(true);
      return;
    }
    // Fila recién agregada (AGREGAR INGREDIENTE): al elegir el insumo, desplegar
    // de una el panel de avanzadas (Merma/Pedido/Tipo costo) de ESTA fila — antes
    // había que abrirlo a mano cada vez. Las filas ya existentes (edición) no se
    // tocan, solo la que se está agregando ahora.
    if (wasAutoOpened.current) onAdvancedOpen?.();
    // ── Modo artículo (promo): el "ins" es en realidad un artículo ──
    if (ins._tipo === 'articulo') {
      const costoArt = Number(ins.costoTotal) || Number(ins.precio) || 0;  // costo de producción: receta si tiene, sino precio
      onChange(index, {
        esArticulo: true,
        articleRefId: Number(ins.id),
        supplyId: null,
        supplyNombre: ins.nombre,
        supplyMedida: 'u',
        precioRefDB: costoArt,   // costo del artículo como precio de referencia
        codigoMaxi: ins.codigo || ins.codigo_maxi || '',
        unidad: 'u',
        ultimaCompra: null,
      });
      onSearchClose();
      setSearch('');
      setTimeout(() => cantidadRef.current?.focus(), 50);
      return;
    }

    // ── Costo/unidad del elaborado (precio_ref YA materializado en backend) ──
    // Regla:
    //  a) Rinde en peso/volumen directo (gr/kg/ml/lt): precio_ref es por esa unidad.
    //  b) Rinde en porcion/u CON equivalente medible (rendimiento_peso + unidad_peso):
    //     precarga cantidad = peso de 1 porcion, unidad = gr/ml, y costo/unidad = precio_ref / peso.
    //  c) Rinde en porcion/u SIN equivalente: elaborado normal, unidad 'u', costo = precio_ref directo.
    const precioRef = Number(ins.precio_ref)
      || Number(ins.precio_promedio_periodo)
      || Number(ins.precio_promedio)
      || Number(ins.precio_ultima_compra)
      || Number(ins.precio_ultimo)
      || Number(ins.precio)
      || 0;

    let unidadDB = canonicalUnit(ins.unidad_med || ins.medida || 'u');
    let costoUnidadDB = precioRef;   // costo por 1 unidad de supplyMedida
    let cantidadInicial = 1;

    const rendU = canonicalUnit(ins.receta_rend_unidad || '');
    const pesoPorcion = Number(ins.receta_rend_peso) || 0;
    const uPeso = canonicalUnit(ins.receta_unidad_peso || '');

    if (ins.receta_rend_unidad) {
      if (['kg', 'gr', 'lt', 'ml', 'l'].includes(rendU)) {
        // (a) rinde en peso/volumen: precio_ref ya es por esa unidad
        unidadDB = rendU;
        costoUnidadDB = precioRef;
      } else if (pesoPorcion > 0 && uPeso) {
        // (b) rinde en porcion/u CON equivalente: costo por unidad medible = precio_ref / peso_porcion
        unidadDB = uPeso;
        costoUnidadDB = precioRef / pesoPorcion;
        cantidadInicial = pesoPorcion;   // precarga el peso de 1 porcion
      } else {
        // (c) rinde en porcion/u SIN equivalente: elaborado normal
        unidadDB = 'u';
        costoUnidadDB = precioRef;
      }
    }

    onChange(index, {
      supplyId: ins.id,
      supplyNombre: ins.nombre,
      supplyMedida: unidadDB,
      precioRefDB: costoUnidadDB,   // costo por 1 unidad de supplyMedida (ya resuelto)
      cantidad: cantidadInicial,
      codigoMaxi: ins.codigo_maxi || ins.codigo_mostrar || '',
      unidad: unidadDB,
      ultimaCompra: ins.fecha_ultima_compra
        ? { precio: ins.precio_ultima_compra, fecha: ins.fecha_ultima_compra }
        : null,
    });

    // Cargar equivalencias propias del insumo (para el dropdown de unidad). Usa el
    // negocio donde vive el insumo (insumosBizId), no el de la receta actual — en
    // setups de agrupaciones pueden ser negocios distintos.
    const bizIdInsumo = insumosBizId || businessId;
    insumoEquivalenciasList(ins.id, bizIdInsumo)
      .then(r => {
        const eqs = Array.isArray(r?.data) ? r.data : [];
        onChange(index, { equivalencias: eqs });
      })
      .catch(() => { });
    // Cargar mermas del insumo + preseleccionar la default
    insumoMermasList(ins.id, bizIdInsumo)
      .then(r => {
        const mermas = Array.isArray(r?.data) ? r.data : [];
        const def = mermas.find(m => m.es_default);
        onChange(index, {
          mermas,
          mermaIds: def ? [def.id] : [],           // preselecciona la default
          desperdicioPct: ins.desperdicio_pct_override != null ? Number(ins.desperdicio_pct_override) : null,
        });
      })
      .catch(() => { });
    onSearchClose();
    setSearch('');
    setTimeout(() => cantidadRef.current?.focus(), 50);
  }, [index, onChange, item.esArticulo, localRecetasElaborados, onSearchClose, businessId]);

  // ── Detectar si es insumo elaborado (tiene receta propia) ──
  const elaboradoData = item.supplyId ? localRecetasElaborados[String(item.supplyId)] : null;
  const insumoData = item.supplyId
    ? insumos.find(i => String(i.id) === String(item.supplyId))
    : null;
  // Origen de costo efectivo (resuelto por el backend: fecha o override manual)
  const origenCosto = insumoData?.costo_efectivo_origen;   // 'compra' | 'elaboracion' | undefined
  const forzarCompra = origenCosto === 'compra';
  const esElaborado = !forzarCompra && (!!elaboradoData || insumoData?.es_elaborado === true || insumoData?.tiene_receta === true);
  // Si el origen es compra, ignoramos la receta y usamos el precio de compra (insumo simple)
  const elaborado = forzarCompra ? null : elaboradoData;
  const tipoCosto = item.tipoCosto || 'total';

  // ── Unidad guardada vs. unidades válidas HOY (mismo criterio que el <Select> de abajo) ──
  // Si el insumo/elaborado de este ítem cambió (ej. se corrigió su rendimiento o se le
  // sacó el Equivalente), la unidad que quedó guardada puede dejar de ser una opción
  // válida. Antes eso solo se notaba porque el <Select> quedaba en blanco — el costo
  // seguía usando el precioRefDB congelado como si nada, dando un monto silenciosamente
  // mal. Ahora se detecta acá, una sola vez, y se usa tanto para pintar la fila como
  // para reemplazar el "$ Costo Total" por un aviso en vez de un número que no vale.
  const { opciones: unidadOpciones, unidadActual, esValida: unidadEsValida } = opcionesUnidadItem(item, insumoData, elaboradoData);
  const unidadInvalida = !!(item.supplyId || item.articleRefId) && !unidadEsValida;

  // Factor de merma total = global (siempre) × merma específica elegida (si hay)
  const factorMerma = useMemo(
    () => calcFactorMerma(item, appConfigDesperdicio, !!elaborado),
    [item.desperdicioPct, item.mermas, item.mermaIds, item.mermaId, appConfigDesperdicio, item.esArticulo, item.articleRefId, elaborado]
  );

  // Descripción legible de qué merma está aplicada — para el tooltip de "$ Costo
  // Total": antes el número de esa celda ya venía con la merma sumada pero no decía
  // de dónde salía, así que un costo "raro" (ej. $3.891 cuando 120×$precio da $3.706)
  // no se entendía sin ir a buscar la config global.
  const mermaDescripcion = useMemo(() => {
    if (item.esArticulo || item.articleRefId || elaborado) return null;
    const pctGlobal = item.desperdicioPct != null ? Number(item.desperdicioPct) : Number(appConfigDesperdicio || 0);
    const ids = Array.isArray(item.mermaIds) ? item.mermaIds : (item.mermaId != null ? [item.mermaId] : []);
    const especificas = ids
      .map(id => (item.mermas || []).find(m => Number(m.id) === Number(id)))
      .filter(Boolean)
      .map(m => m.nombre);
    if (especificas.length) {
      const base = `Incluye merma: ${especificas.join(', ')}`;
      return pctGlobal > 0 ? `${base} + global (${fmt(pctGlobal, 1)}%)` : base;
    }
    if (pctGlobal > 0) return `Incluye la merma global del negocio (${fmt(pctGlobal, 1)}%)`;
    return 'Sin merma aplicada';
  }, [item.esArticulo, item.articleRefId, elaborado, item.desperdicioPct, appConfigDesperdicio, item.mermaIds, item.mermaId, item.mermas]);

  /**
   * Precio por unidad elegida — única fuente de verdad (calcCostoUnitarioItem, compartida
   * con el total de la receta en RecetaModal/index.jsx). Antes esta lógica estaba duplicada
   * acá con ligeras diferencias respecto al total, lo que podía mostrar números distintos
   * entre la fila y el costo total de la receta.
   */
  const costoEnUnidadElegida = useMemo(
    () => calcCostoUnitarioItem(item, {
      insumos, recetasElaborados: localRecetasElaborados, allArticulos, objetivoReceta, appConfigDesperdicio,
    }),
    [item, insumos, localRecetasElaborados, allArticulos, objetivoReceta, appConfigDesperdicio]
  );

  // Costo línea (cantidad × $/u efectivo)
  const costoLinea = useMemo(() => {
    const cant = Number(item.cantidad) || 0;
    return cant * costoEnUnidadElegida;
  }, [item.cantidad, costoEnUnidadElegida]);

  const costoEfectivoLinea = tipoCosto === 'nulo' ? 0 : costoLinea;

  // Alerta dura: el costo de ESTE ingrediente no puede superar el precio de venta del
  // artículo (o, en un elaborado, su propio precio_ref actual) — si pasa, algo está mal
  // (cantidad/unidad/rendimiento), aunque la receta "esté bien" en el sentido de que los
  // datos individuales sean correctos. Se resalta en rojo lo que normalmente se ve en
  // verde (chip $/unidad y "$ Costo Total" del elaborado, badge "Elab.") para que salte
  // a la vista de inmediato.
  // `precioVenta` es SIEMPRE una referencia POR UNIDAD de rendimiento (precio de venta
  // de 1 unidad vendida, o precio_ref de 1 porción/unidad del elaborado), mientras que
  // `costoEfectivoLinea` es el costo de este ingrediente para TODO el lote (las
  // `rendimiento` porciones juntas) — sin dividir por rendimiento, la alerta comparaba
  // magnitudes distintas y disparaba siempre que rendimiento > 1 (o nunca disparaba
  // realmente para lo que importa, según el caso).
  const costoEfectivoLineaPorRendimiento = Number(rendimiento) > 0
    ? costoEfectivoLinea / Number(rendimiento)
    : costoEfectivoLinea;
  const superaPrecioVenta = Number(precioVenta) > 0 && costoEfectivoLineaPorRendimiento > Number(precioVenta);

  const alertaBg = useMemo(
    () => getAlertaColor(item.ultimaCompra?.fecha || item.ultimaCompra, alertaSemanas, esElaborado),
    [item.ultimaCompra, alertaSemanas, esElaborado]
  );

  return (
    <Box sx={{
      width: '100%',
      borderRadius: 1,
      bgcolor: alertaBg || 'transparent',
      border: alertaBg ? '1px solid #fecaca' : '1px solid transparent',
      ...(isDuplicate && { bgcolor: '#fef2f2', border: '1px solid #fecaca' }),
      ...(unidadInvalida && { bgcolor: '#fff7ed', border: '1px solid #fdba74' }),
      ...(item.pendiente && { bgcolor: '#f3f4f6', border: '1px dashed #cbd5e1', color: '#6b7280', pointerEvents: 'none', userSelect: 'none' }),
      ...(item.quitado && { textDecoration: 'line-through', opacity: 0.7 }),
      transition: 'background 0.2s',
      '&:hover': { bgcolor: alertaBg || (showAdvanced ? 'transparent' : 'action.hover') },
      position: 'relative',
    }}>
      {/* ── Fila principal ── */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: gridTemplate,
        alignItems: 'center',
        gap: '4px',
        py: 0.5, px: 0.5,
      }}>
        {/* drag */}
        <Tooltip title="Cambiar insumo">
          <IconButton data-search-trigger size="small" onClick={() => searchOpen ? onSearchClose() : onSearchOpen()} sx={{ p: '2px', color: 'text.disabled', '&:hover': { color: PRIMARY } }}>
            <EditIcon sx={{ fontSize: 14 }} />
          </IconButton>
        </Tooltip>

        {/* ── Selector insumo ── */}
        <Box ref={setSelectorEl} sx={{ position: 'relative', minWidth: 0 }}>
          {/* Toda la caja abre el insumo (o la receta del artículo), no solo el nombre (usuaria 01/12/2026).
              El precio (costo manual) y su ventana frenan el click y siguen haciendo lo suyo. */}
          <Box
            onClick={(item.supplyId || item.articleRefId) ? () => onOpenRecetaElaborado?.(item) : undefined}
            title={(item.supplyId || item.articleRefId)
              ? ((item.esArticulo || item.articleRefId) ? 'Ver receta del artículo' : 'Abrir insumo (merma, receta, compras, equivalencias)')
              : undefined}
            sx={{
              border: '1px solid',
              borderColor: isDuplicate ? 'error.main' : (item.supplyId || item.articleRefId) ? 'success.light' : 'warning.main',
              borderRadius: 1, px: 0.75, cursor: 'pointer',
              height: 32, boxSizing: 'border-box', display: 'flex', alignItems: 'center',
              bgcolor: 'background.paper',
              '&:hover': { borderColor: PRIMARY },
            }}
          >
            {(item.supplyId || item.articleRefId) ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, width: '100%', overflow: 'hidden' }}>
                {alertaBg
                  ? <WarningAmberIcon sx={{ fontSize: 13, color: '#ef4444', flexShrink: 0 }} />
                  : <CheckCircleIcon sx={{ fontSize: 13, color: 'success.main', flexShrink: 0 }} />
                }
                {/* Nombre (la caja entera abre el insumo) */}
                <Typography
                  variant="caption"
                  noWrap
                  sx={{ fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', minWidth: 0 }}
                >
                  {item.supplyNombre || `#${item.articleRefId || item.supplyId}`}
                </Typography>
                {/* Fecha: última compra (insumo) o última modificación de receta (elaborado) */}
                {!item.articleRefId && (() => {
                  const insDat = item.supplyId ? insumos.find(i => String(i.id) === String(item.supplyId)) : null;
                  const raw = elaborado
                    ? (insDat?.receta_updated_at || null)
                    : (item.ultimaCompra?.fecha || item.ultimaCompra || insDat?.fecha_ultima_compra || null);
                  const f = fmtDate(raw);
                  if (!f) return null;
                  // Insumo: la fecha se muestra SOLO si la compra está desactualizada (alertaBg != null).
                  //         Si las compras están al día, no se muestra nada. Elaborado: siempre (fecha de receta).
                  if (!elaborado && !alertaBg) return null;
                  return (
                    <Tooltip title={elaborado
                      ? `Receta modificada: ${f}`
                      : `Este ítem contiene compras desactualizadas desde ${f}`}>
                      <Typography
                        component="span"
                        sx={{
                          fontSize: '0.6rem', flexShrink: 0,
                          color: alertaBg ? '#ef4444' : 'text.disabled',
                          fontWeight: alertaBg ? 700 : 400,
                          ml: -0.25,
                        }}
                      >
                        ({f})
                      </Typography>
                    </Tooltip>
                  );
                })()}
                <Box sx={{ flex: 1, minWidth: 0 }} />

                {/* Precio + unidad base — siempre visible cuando hay insumo seleccionado.
                    Si no hay precio cargado (insumo sin compras), muestra solo la unidad
                    en gris para que el contexto de la fila siga siendo claro. */}
                {!sinPlata && (item.supplyId || item.articleRefId) && (() => {
                  const unidadStr = item.supplyMedida || 'u';
                  // Para item-artículo: costo del artículo con jerarquía (costoTotal receta > costo > precio)
                  const precioArt = item.articleRefId
                    ? (() => {
                      const art = (allArticulos || []).find(a => Number(a.id ?? a.articulo_id) === Number(item.articleRefId));
                      return Number(art?.costoTotal) || Number(art?.precio) || Number(item.precioRefDB) || 0;
                    })()
                    : 0;
                  // Precio base FIJO del elaborado: costo por unidad de rendimiento,
                  // materializado en backend (insumoData.receta_costo_unitario).
                  // Si rinde en porcion/u → mostrar "$X/porcion" (no el costo/gr interno).
                  // Si rinde en peso/volumen → mostrar "$X/gr|ml".
                  const rendUnid = insumoData?.receta_rend_unidad || elaborado?.rendimientoUnidad || 'porcion';
                  const costoUnitElab = Number(insumoData?.receta_costo_unitario) || 0;
                  const esElab = costoUnitElab > 0 && !!insumoData?.receta_rend_unidad;
                  const precioBaseElaborado = esElab
                    ? costoUnitElab * factorMerma
                    : 0;
                  // Etiqueta: 'porcion' se muestra como 'porción'
                  const unidadBaseStr = esElab
                    ? etiquetaUnidadRend(rendUnid)
                    : canonicalUnit(item.supplyMedida || 'u');

                  // Mismo precio que usa el costo de la fila (calcCostoUnitarioItem) y el servidor:
                  // precio_ref del insumo (o el del local). La última compra solo para un elaborado
                  // marcado "costear por compra". Antes acá un insumo comprado mostraba la última
                  // compra y la fila costeaba con otro número (Diego 11/11: Heineken $4.334,58/u vs $4.303,07).
                  const precioMostrado = item.articleRefId
                    ? precioArt
                    : (forzarCompra && !!elaboradoData)
                      ? (Number(insumoData?.precio_ultima_compra) || Number(item.precioRefDB) || 0)
                      : (Number(item.precioRefDB) || 0);
                  const tienePrecio = esElab
                    ? precioBaseElaborado > 0
                    : precioMostrado > 0;
                  const label = (() => {
                    if (esElab) {
                      return tienePrecio
                        ? `$${fmt(precioBaseElaborado)}/${unidadBaseStr}`
                        : `/${unidadBaseStr}`;
                    }
                    return tienePrecio
                      ? `$${fmt(precioMostrado)}/${unidadStr}`
                      : `/${unidadStr}`;
                  })();

                  const sinCompras = !elaborado && !tienePrecio;

                  const titleStr = (() => {
                    if (superaPrecioVenta) return `⚠ Este costo supera el precio de venta ($${fmt(precioVenta)}) — revisar cantidad/unidad`;
                    if (elaborado) {
                      return tienePrecio
                        ? `Costo de receta elaborada: $${fmt(costoEnUnidadElegida)}/${unidadStr}`
                        : `Unidad base: ${unidadStr} (la receta elaborada aún no tiene costo calculado)`;
                    }
                    if (sinCompras) {
                      return `⚠ Este insumo no tiene compras cargadas — el precio usado es una referencia manual, no un costo real.`;
                    }
                    return `Precio de DB: $${fmt(item.precioRefDB)}/${unidadStr} (fijo)`;
                  })();

                  // Insumo simple: tocar el precio abre la carga del costo manual.
                  const costoEditable = !item.articleRefId && !item.esArticulo && !elaborado && !esElab && !!item.supplyId;
                  const manualDesde = insumoData?.precio_manual_at || insumoDeFila?.precio_manual_at || null;
                  return (
                    <Tooltip title={costoEditable
                      ? `${manualDesde ? `✎ Costo manual desde el ${fmtDate(manualDesde)} · ` : ''}Tocá para cambiar el costo del insumo`
                      : titleStr} arrow placement="top">
                      <Chip
                        label={costoEditable && manualDesde ? `✎ ${label}` : label}
                        size="small"
                        onClick={costoEditable ? (e) => {
                          e.stopPropagation();
                          setCostoVal(tienePrecio ? String(precioMostrado).replace('.', ',') : '');
                          setCostoBase(tienePrecio ? Number(precioMostrado) : 0);
                          setCostoModo('precio'); setRecargoPct(''); setRecargoAlcance(null); setAlcanceInfo(null);
                          setCostoError('');
                          setCostoEl(e.currentTarget);
                        } : undefined}
                        icon={sinCompras ? <WarningAmberIcon sx={{ fontSize: '0.8rem !important', color: '#d97706 !important' }} /> : undefined}
                        sx={{
                          height: 16, fontSize: '0.65rem', fontWeight: 700, flexShrink: 0,
                          bgcolor: superaPrecioVenta
                            ? '#fef2f2'
                            : elaborado
                              ? '#f0fdf4'
                              : sinCompras
                                ? '#fffbeb'
                                : (tienePrecio ? `${PRIMARY}18` : '#f1f5f9'),
                          color: superaPrecioVenta
                            ? '#ef4444'
                            : elaborado
                              ? '#16a34a'
                              : sinCompras
                                ? '#b45309'
                                : (tienePrecio ? PRIMARY : '#64748b'),
                          border: 'none',
                          '& .MuiChip-icon': { ml: '2px' },
                        }}
                      />
                    </Tooltip>
                  );
                })()}

                {/* Costo manual del insumo, desde la fila (Diego 19/11/2026) */}
                <Popover open={!!costoEl} anchorEl={costoEl} onClose={() => !costoSaving && setCostoEl(null)}
                  onClick={(e) => e.stopPropagation()}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                  slotProps={{ paper: { sx: { p: 1.5, width: 300, borderRadius: 2 } } }}>
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 1 }}>
                    {`Costo de ${item.supplyNombre || 'este insumo'}`}
                  </Typography>
                  {/* Precio fijo o recargo % */}
                  <Box sx={{ display: 'flex', p: '3px', mb: 1.25, bgcolor: 'action.hover', borderRadius: 1.5, gap: '3px' }}>
                    {[['precio', '$ Precio'], ['recargo', '% Recargo']].map(([k, l]) => (
                      <Box key={k} component="button" type="button" disabled={costoSaving}
                        onClick={() => (k === 'recargo' ? irARecargo() : (setCostoModo('precio'), setCostoError('')))}
                        sx={{ flex: 1, height: 30, border: 0, borderRadius: 1, cursor: 'pointer', font: 'inherit',
                          fontSize: '0.75rem', fontWeight: 700,
                          bgcolor: costoModo === k ? 'background.paper' : 'transparent',
                          color: costoModo === k ? 'text.primary' : 'text.secondary',
                          boxShadow: costoModo === k ? '0 1px 2px rgba(0,0,0,.15)' : 'none' }}>
                        {l}
                      </Box>
                    ))}
                  </Box>
                  {costoModo === 'precio' ? (<>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      <TextField autoFocus size="small" value={costoVal} disabled={costoSaving}
                        onChange={(e) => { setCostoVal(e.target.value.replace(/[^0-9.,]/g, '')); setCostoError(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardarCostoInsumo(); } if (e.key === 'Escape') setCostoEl(null); }}
                        InputProps={{
                          startAdornment: <InputAdornment position="start">$</InputAdornment>,
                          endAdornment: <InputAdornment position="end">{`/${canonicalUnit(item.supplyMedida || 'u')}`}</InputAdornment>,
                        }}
                        inputProps={{ style: { textAlign: 'right' } }}
                        sx={{ flex: 1, '& .MuiOutlinedInput-root': { height: 40 } }} />
                      <Button variant="contained" size="small" onClick={guardarCostoInsumo} disabled={costoSaving}
                        sx={{ height: 40, minWidth: 0, px: 1.5, bgcolor: PRIMARY, '&:hover': { bgcolor: PRIMARY } }}>
                        {costoSaving ? '…' : 'Guardar'}
                      </Button>
                    </Box>
                    <Typography sx={{ fontSize: '0.7rem', color: costoError ? 'error.main' : 'text.secondary', mt: 1, lineHeight: 1.35 }}>
                      {costoError || 'Vale para todas las recetas. Queda manual hasta que cargues una compra nueva de este insumo.'}
                    </Typography>
                  </>) : (<>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      <TextField autoFocus size="small" value={recargoPct} disabled={costoSaving} placeholder="10"
                        onChange={(e) => { setRecargoPct(e.target.value.replace(/[^0-9.,-]/g, '')); setCostoError(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarRecargo(); } if (e.key === 'Escape') setCostoEl(null); }}
                        InputProps={{ endAdornment: <InputAdornment position="end">%</InputAdornment> }}
                        inputProps={{ style: { textAlign: 'right' } }}
                        sx={{ width: 96, '& .MuiOutlinedInput-root': { height: 40 } }} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', lineHeight: 1.3, minWidth: 0 }}>
                        {costoBase > 0 && pctValido
                          ? <>{`$${fmt(costoBase)} → `}<b style={{ color: '#0f172a' }}>{`$${fmt(costoBase * (1 + pctNum / 100))}`}</b>{`/${canonicalUnit(item.supplyMedida || 'u')}`}</>
                          : `Sobre el costo actual${costoBase > 0 ? ` ($${fmt(costoBase)})` : ''}`}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, mt: 1.25, mb: 0.5 }}>¿A qué se lo aplico?</Typography>
                    {(() => {
                      const prov = alcanceInfo?.proveedor;
                      const n = alcanceInfo?.insumos?.length || 0;
                      const opciones = [
                        { k: 'insumo', titulo: 'Solo a este insumo', sub: item.supplyNombre || '' },
                        { k: 'proveedor',
                          titulo: alcanceInfo?.loading ? 'Buscando el proveedor…' : prov ? `A todo lo que le compro a ${prov.nombre}` : 'A todo su proveedor',
                          sub: alcanceInfo?.loading ? '' : prov ? `${n} insumo${n === 1 ? '' : 's'} (su última compra fue a ${prov.nombre})` : 'No tiene compras cargadas: no hay proveedor',
                          off: alcanceInfo?.loading || !prov },
                      ];
                      return opciones.map((o) => {
                        const sel = recargoAlcance === o.k;
                        return (
                          <Box key={o.k} component="button" type="button" disabled={o.off || costoSaving}
                            onClick={() => { setRecargoAlcance(o.k); setCostoError(''); }}
                            sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, width: '100%', textAlign: 'left', mb: 0.75,
                              p: '8px 10px', minHeight: 44, borderRadius: 1.5, font: 'inherit', cursor: o.off ? 'default' : 'pointer',
                              border: '1.5px solid', borderColor: sel ? '#5BC2EA' : 'divider',
                              bgcolor: sel ? '#5BC2EA14' : 'background.paper', opacity: o.off ? 0.55 : 1 }}>
                            <Box sx={{ width: 16, height: 16, mt: '1px', flexShrink: 0, borderRadius: '50%', border: '2px solid',
                              borderColor: sel ? '#5BC2EA' : '#94a3b8', display: 'grid', placeItems: 'center' }}>
                              {sel && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#5BC2EA' }} />}
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, lineHeight: 1.3 }}>{o.titulo}</Typography>
                              {o.sub && <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', lineHeight: 1.3 }}>{o.sub}</Typography>}
                            </Box>
                          </Box>
                        );
                      });
                    })()}
                    <Button fullWidth variant="contained" onClick={aplicarRecargo}
                      disabled={costoSaving || !pctValido || !recargoAlcance}
                      sx={{ height: 40, mt: 0.25, bgcolor: PRIMARY, '&:hover': { bgcolor: PRIMARY } }}>
                      {costoSaving ? '…' : recargoAlcance === 'proveedor'
                        ? `Aplicar a ${alcanceInfo?.insumos?.length || 0} insumos`
                        : 'Aplicar recargo'}
                    </Button>
                    <Typography sx={{ fontSize: '0.7rem', color: costoError ? 'error.main' : 'text.secondary', mt: 1, lineHeight: 1.35 }}>
                      {costoError || 'Queda manual hasta que cargues una compra nueva de cada insumo. Se puede deshacer desde acá o desde la campanita.'}
                    </Typography>
                  </>)}
                  {(() => {
                    const ins = insumoData || insumoDeFila;
                    if (!ins?.precio_manual_at) return null;
                    const conCompras = !!ins.fecha_ultima_compra;
                    const previo = Number(ins.precio_previo_manual);
                    const texto = conCompras
                      ? '↺ Volver al costo de compras'
                      : (previo > 0 ? `↺ Volver a $${fmt(previo)}` : '↺ Deshacer costo manual');
                    return (
                      <Box sx={{ mt: 1, pt: 1, borderTop: '1px solid', borderColor: 'divider',
                        display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
                        <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                          {`✎ Manual desde el ${fmtDate(ins.precio_manual_at)}`}
                        </Typography>
                        <Button size="small" onClick={deshacerCostoInsumo} disabled={costoSaving}
                          sx={{ minWidth: 0, px: 1, ml: -1, height: 32, fontSize: '0.75rem', fontWeight: 700, textTransform: 'none', color: '#b45309', whiteSpace: 'nowrap' }}>
                          {texto}
                        </Button>
                      </Box>
                    );
                  })()}
                </Popover>

                {/* Chip elaborado */}
                {elaborado && (
                  <Chip label="Elab." size="small" sx={{
                    height: 16, fontSize: '0.62rem', fontWeight: 700, flexShrink: 0,
                    bgcolor: superaPrecioVenta ? '#fef2f2' : '#f0fdf4',
                    color: superaPrecioVenta ? '#ef4444' : '#16a34a',
                    border: superaPrecioVenta ? '1px solid #fecaca' : '1px solid #bbf7d0',
                  }} />
                )}
              </Box>
            ) : (
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>
                {item.esArticulo ? 'Seleccioná artículo…' : 'Seleccioná insumo…'}
              </Typography>
            )}
          </Box>

          {/* Dropdown búsqueda */}
          {/* Flota por ENCIMA de todo (pie de costos, botones y bordes del modal): antes era un Box
              absoluto dentro del cuerpo que scrollea y quedaba cortado (Diego 11/11). Popover = capa
              propia del modal (MUI respeta el foco del de más arriba); si no entra abajo, se abre arriba. */}
          {searchOpen && selectorEl && (
            <Popover
              open
              anchorEl={selectorEl}
              onClose={onSearchClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              disableAutoFocus
              disableRestoreFocus
              marginThreshold={8}
              slotProps={{ paper: { sx: { mt: 0.5, borderRadius: 1.5, boxShadow: 6, border: '1px solid', borderColor: 'divider', overflow: 'visible' } } }}
            >
            <Box data-search-dropdown sx={{ bgcolor: 'background.paper', borderRadius: 1.5, minWidth: Math.max(340, selectorEl.offsetWidth || 0) }}>
              <Box sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <TextField autoFocus inputRef={searchInputRef} size="small" fullWidth placeholder="Código o nombre…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
                    endAdornment: (
                      <InputAdornment position="end">
                        <span
                          onClick={(e) => { e.stopPropagation(); onToggleSoloConCompras?.(); }}
                          title={soloConCompras ? 'Mostrando solo insumos con compras — click para ver todos' : 'Filtrar: solo insumos con compras'}
                          style={{
                            cursor: 'pointer', fontSize: '0.9rem',
                            opacity: soloConCompras ? 1 : 0.35,
                            color: soloConCompras ? 'var(--color-primary)' : 'inherit',
                            lineHeight: 1, userSelect: 'none', padding: '0 4px',
                          }}
                        >
                          👁
                        </span>
                      </InputAdornment>
                    ),
                  }}
                  onKeyDown={e => {
                    if (e.key === 'Escape') { onSearchClose(); }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      e.stopPropagation(); // ← agregar
                      setFocusedIndex(i => Math.min(i + 1, filtrados.length - 1));
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      e.stopPropagation(); // ← agregar
                      setFocusedIndex(i => Math.max(i - 1, 0));
                    }
                    if (e.key === 'Enter') {
                      e.stopPropagation(); // ← agregar
                      if (focusedIndex >= 0 && filtrados[focusedIndex]) selectInsumo(filtrados[focusedIndex]);
                      else if (filtrados.length === 1) selectInsumo(filtrados[0]);
                    }
                  }}
                />
              </Box>
              <Box ref={listRef} sx={{ maxHeight: 280, overflowY: 'auto' }}>
                {filtrados.map((ins, idx) => {
                  // ── Opción fija: crear insumo nuevo (siempre primera) ──
                  if (ins._tipo === 'crear') {
                    const sinResultados = filtrados.length === 1 && search.trim().length > 0;
                    return (
                      <Box key="crear-insumo" data-option-index={idx}
                        onClick={() => selectInsumo(ins)}
                        sx={{
                          px: 1.5, py: 0.85, cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: 0.75,
                          borderBottom: '1px solid', borderColor: 'divider',
                          bgcolor: focusedIndex === idx ? 'action.selected' : `${PRIMARY}08`,
                          outline: focusedIndex === idx ? '2px solid' : 'none',
                          outlineColor: focusedIndex === idx ? 'primary.main' : 'transparent',
                          outlineOffset: -2,
                          '&:hover': { bgcolor: focusedIndex === idx ? 'action.selected' : `${PRIMARY}14` },
                        }}>
                        <Typography component="span" sx={{ fontSize: '0.9rem', color: PRIMARY, fontWeight: 800, lineHeight: 1 }}>+</Typography>
                        <Typography component="span" variant="body2" sx={{ fontSize: '0.8rem', color: PRIMARY, fontWeight: 700 }}>
                          {sinResultados
                            ? `Sin resultados — crear "${search.trim()}" como insumo nuevo`
                            : `Crear${search.trim() ? ` "${search.trim()}"` : ''} insumo nuevo`}
                        </Typography>
                      </Box>
                    );
                  }
                  // ── Opción de artículo (promo) ──
                  if (ins._tipo === 'articulo') {
                    return (
                      <Box key={`art-${ins.id}`} data-option-index={idx}
                        onClick={() => selectInsumo(ins)}
                        sx={{
                          px: 1.5, py: 0.75, cursor: 'pointer',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          borderBottom: '1px solid', borderColor: 'divider',
                          bgcolor: focusedIndex === idx ? 'action.selected' : 'transparent',
                          outline: focusedIndex === idx ? '2px solid' : 'none',
                          outlineColor: focusedIndex === idx ? 'primary.main' : 'transparent',
                          outlineOffset: -2,
                          '&:hover': { bgcolor: focusedIndex === idx ? 'action.selected' : 'action.hover' },
                        }}>
                        <Box>
                          <Typography component="span" variant="body2" fontWeight={600} sx={{ fontSize: '0.8rem', display: 'block' }}>
                            {ins.nombre}
                          </Typography>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Chip label="Artículo" size="small" sx={{ height: 16, fontSize: '0.6rem', bgcolor: '#7c3aed15', color: '#7c3aed', '& .MuiChip-label': { px: 0.75 } }} />
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              {`Cód: ${ins.codigo_pos || ins.codigo || ins.codigo_maxi || codigoPosArticulo(ins.id, ins)}`}{(ins.subrubro || ins.categoria) ? ` · ${ins.subrubro || ins.categoria}` : ''}
                            </Typography>
                          </Box>
                        </Box>
                        <Typography variant="body2" fontWeight={700} sx={{ color: '#7c3aed', fontSize: '0.8rem', flexShrink: 0, ml: 1 }}>
                          {(() => {
                            const p = Number(ins.precio ?? ins.price ?? ins.precio_venta) || 0;
                            return sinPlata ? '' : (p > 0 ? `$${fmt(p)}` : '—');
                          })()}
                        </Typography>
                      </Box>
                    );
                  }

                  const yaUsado = usedSupplyIds.has(String(ins.id));
                  const esElab = !!localRecetasElaborados[String(ins.id)] || !!ins.es_elaborado || !!ins.tiene_receta;
                  return (
                    <Box key={ins.id} data-option-index={idx}
                      onClick={() => selectInsumo(ins)}
                      sx={{
                        px: 1.5, py: 0.75, cursor: 'pointer',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        borderBottom: '1px solid', borderColor: 'divider',
                        // ← reemplazar bgcolor por esto:
                        bgcolor: focusedIndex === idx ? 'action.selected' : 'transparent',
                        outline: focusedIndex === idx ? '2px solid' : 'none',
                        outlineColor: focusedIndex === idx ? 'primary.main' : 'transparent',
                        outlineOffset: -2,
                        '&:hover': { bgcolor: focusedIndex === idx ? 'action.selected' : 'action.hover' },

                      }}>
                      <Box>
                        <Typography component="span" variant="body2" fontWeight={600} sx={{ fontSize: '0.8rem', display: 'block' }}>
                          {ins.nombre}
                          {!esElab && <Chip label="Insumo" size="small" sx={{ ml: 0.5, height: 16, fontSize: 9, bgcolor: `${PRIMARY}15`, color: PRIMARY }} />}
                          {yaUsado && <Chip label="Ya está en la receta" size="small" sx={{ ml: 0.5, height: 16, fontSize: 9 }} />}
                          {esElab && <Chip label="Elaborado" size="small" sx={{ ml: 0.5, height: 16, fontSize: 9, bgcolor: '#f0fdf4', color: '#16a34a' }} />}
                          {/* Editar insumo: solo en el que ya está en uso en esta fila (va
                              primero en la lista) — para corregirlo sin salir del buscador. */}
                          {String(ins.id) === String(item.supplyId) && (
                            <IconButton
                              size="small"
                              onClick={(e) => { e.stopPropagation(); onSearchClose(); setEditarInsumoOpen(true); }}
                              title="Editar insumo"
                              sx={{ p: '2px', ml: 0.5, color: 'text.disabled', '&:hover': { color: PRIMARY } }}
                            >
                              <EditIcon sx={{ fontSize: 12 }} />
                            </IconButton>
                          )}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          {ins.codigo_maxi || ins.codigo_mostrar ? `Cód: ${ins.codigo_maxi || ins.codigo_mostrar} · ${ins.unidad_med || ins.medida || 'u'}` : ins.unidad_med || ins.medida || 'u'}
                          {(() => {
                            // Elaborado → fecha de última modificación de su receta; Insumo → última compra
                            if (esElab) {
                              const eData = localRecetasElaborados[String(ins.id)];
                              const f = fmtDate(eData?.updatedAt || ins.receta_updated_at);
                              return f ? ` · Mod: ${f}` : '';
                            }
                            const f = fmtDate(ins.fecha_ultima_compra);
                            return f ? ` · Compra: ${f}` : ' · Sin compras';
                          })()}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, flexShrink: 0, ml: 1 }}>
                        {(() => {
                          if (esElab) {
                            // Reglas del costo del elaborado en el buscador (datos ya en `ins`):
                            //  3) Con rendimiento (porciones > 1): costo/porcion o /u
                            //  4) Sin rendimiento (porciones = 1): costo total de la receta
                            const porc = Number(ins.receta_porciones) || 1;
                            const costoUnit = Number(ins.receta_costo_unitario) || 0;
                            const costoTot = Number(ins.costo_receta) || 0;
                            const rendU = ins.receta_rend_unidad || 'porcion';
                            const conRendimiento = porc > 1;
                            const valor = conRendimiento ? costoUnit : costoTot;
                            const etiqueta = conRendimiento
                              ? `/${etiquetaUnidadRend(rendU)}`
                              : '';   // sin rendimiento: costo total, sin sufijo de unidad
                            return (
                              <Typography variant="body2" fontWeight={700} sx={{ color: '#16a34a', fontSize: '0.8rem' }}>
                                {!sinPlata && valor > 0 ? `$${fmt(valor)}${etiqueta}` : ''}
                              </Typography>
                            );
                          }
                          // Mismo precio que va a usar la fila al elegirlo (calcCostoUnitarioItem): si el
                          // costo sale de la compra, el de la última compra; si no, precio_ref. Antes acá
                          // iba precio_ref primero y el buscador mostraba otro número que la fila
                          // (Diego 10/11/2026: GATORADE 1.25 MANZANA $2.018,14 en la lista, $2.490,79 al elegirlo).
                          const pRef = Number(ins.precio_ref) || Number(ins.precio_promedio_periodo) || Number(ins.precio_promedio) || Number(ins.precio_ultima_compra) || Number(ins.precio) || 0;
                          // Insumo comprado → precio_ref (el del local, ya resuelto en la lista); última compra solo
                          // para un elaborado marcado "costear por compra" (igual que calcCostoUnitarioItem).
                          const esElabBusq = !!localRecetasElaborados[String(ins.id)] || !!ins.es_elaborado || !!ins.tiene_receta;
                          const p = (ins.costo_efectivo_origen === 'compra' && esElabBusq) ? (Number(ins.precio_ultima_compra) || pRef) : pRef;
                          // Alerta si no hay compra reciente (dentro del período de config)
                          const sinCompraReciente = !!getAlertaColor(ins.fecha_ultima_compra, alertaSemanas, false);
                          // Tiene compras registradas y al día → verde; desactualizado → rojo; sin compras → base
                          const tieneCompraAlDia = !!ins.fecha_ultima_compra && !sinCompraReciente;
                          const colorPrecio = sinCompraReciente ? '#ef4444' : (tieneCompraAlDia ? '#16a34a' : PRIMARY);
                          return (
                            <>
                              {sinCompraReciente && (
                                <Tooltip title={ins.fecha_ultima_compra
                                  ? `Última compra: ${fmtDate(ins.fecha_ultima_compra)} — precio posiblemente desactualizado`
                                  : 'Sin compras registradas — precio de referencia, no de compra'}>
                                  <WarningAmberIcon sx={{ fontSize: 13, color: '#ef4444' }} />
                                </Tooltip>
                              )}
                              <Typography variant="body2" fontWeight={700}
                                sx={{ color: colorPrecio, fontSize: '0.8rem' }}>
                                {sinPlata ? '' : (p > 0 ? `$${fmt(p)}` : '—')}
                              </Typography>
                            </>
                          );
                        })()}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
            </Popover>
          )}
        </Box>

        {/* ── Cantidad con flechitas de step progresivo ── */}
        <Box sx={{ display: 'flex', alignItems: 'stretch' }}>
          <TextField
            inputRef={cantidadRef}
            size="small"
            type="text"
            inputMode="decimal"
            value={item.cantidad === '' ? '' : String(item.cantidad).replace('.', ',')}
            onChange={e => {
              const raw = e.target.value;
              // Permitir estados intermedios de tipeo: vacío o solo el signo
              if (raw === '' || raw === '-') { onChange(index, { cantidad: raw }); return; }
              // Preservar el signo negativo (sanitizeDecimal lo descarta)
              const neg = raw.trim().startsWith('-');
              const limpio = sanitizeDecimal(raw);
              onChange(index, { cantidad: (neg ? '-' : '') + limpio });
            }}
            onFocus={e => e.target.select()}
            onKeyDown={e => {
              if (e.key === 'ArrowUp') { e.preventDefault(); onChange(index, { cantidad: stepCantidad(item.cantidad, +1) }); }
              if (e.key === 'ArrowDown') { e.preventDefault(); onChange(index, { cantidad: stepCantidad(item.cantidad, -1) }); }
            }}
            placeholder="0"
            inputProps={{
              inputMode: 'decimal',
              style: { textAlign: 'center', fontSize: '0.78rem', padding: '0 6px' }
            }}
            InputProps={{
              // Las flechitas van ADENTRO del campo: así la caja ocupa toda la columna y queda
              // centrada bajo "Cantidad" (antes quedaban afuera y corrían la caja 8px).
              endAdornment: (
                <InputAdornment position="end" sx={{ ml: 0, mr: '-8px', height: 'auto', maxHeight: 'none' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <IconButton
                    size="small" tabIndex={-1}
                    onClick={() => onChange(index, { cantidad: stepCantidad(item.cantidad, +1) })}
                    sx={{ p: 0, height: 15, width: 16, color: 'text.secondary', '&:hover': { color: PRIMARY } }}
                  >
                    <Box component="span" sx={{ fontSize: '0.6rem', lineHeight: 1 }}>▲</Box>
                  </IconButton>
                  <IconButton
                    size="small" tabIndex={-1}
                    onClick={() => onChange(index, { cantidad: stepCantidad(item.cantidad, -1) })}
                    sx={{ p: 0, height: 15, width: 16, color: 'text.secondary', '&:hover': { color: PRIMARY } }}
                  >
                    <Box component="span" sx={{ fontSize: '0.6rem', lineHeight: 1 }}>▼</Box>
                  </IconButton>
                </Box>
                </InputAdornment>
              ),
            }}
            sx={{ width: '100%', minWidth: 0, '& .MuiOutlinedInput-root': { height: 32, pr: 1 } }}
          />
        </Box>

        {/* ── Unidad ── */}
        <Select MenuProps={downwardMenuProps()}
          size="small"
          value={unidadActual}
          onChange={e => {
            // "+ Crear equivalencia": abre el insumo en su pestaña Equivalencias (no es una unidad)
            if (e.target.value === '__crear_eq') { onCrearEquivalencia?.(item); return; }
            onChange(index, { unidad: e.target.value });
          }}
          onKeyDown={e => {
            // Typeahead manual: saltar a la primera unidad que empiece con la tecla
            if (e.key.length === 1 && /[a-z]/i.test(e.key)) {
              const letra = e.key.toLowerCase();
              const opciones = [
                ...UNIDADES,
                ...(item.supplyMedida && !UNIDADES.includes(item.supplyMedida) ? [item.supplyMedida] : []),
              ];
              const match = opciones.find(u => u.toLowerCase().startsWith(letra));
              if (match) {
                e.preventDefault();
                onChange(index, { unidad: match });
              }
            }
          }}
          sx={{
            fontSize: '0.75rem', height: 32,
            '& .MuiSelect-select': {
              fontSize: '0.75rem', textAlign: 'center',
              ...(unidadInvalida ? { color: '#ea580c', fontWeight: 700 } : {}),
            },
          }}
        >
          {(() => {
            // Unidades válidas (y si la guardada sigue siéndolo): opcionesUnidadItem,
            // misma fuente que arriba en unidadInvalida — nunca inline acá, para que
            // el <Select> y el aviso de "unidad rota" jamás puedan desincronizarse.
            // Si la guardada ya no es válida, se agrega igual como primera opción
            // (deshabilitada, marcada ⚠) — así el combo NUNCA queda en blanco: siempre
            // se ve algo, aunque sea "esto está roto, elegí otra unidad".
            const opciones = unidadEsValida ? unidadOpciones : [unidadActual, ...unidadOpciones];
            // Elaborado que rinde en porción / media porción: la opción 'u' se muestra con ese
            // nombre (Diego 12/11). Por dentro sigue siendo 'u', el costo no cambia.
            const ruElab = insumoData?.receta_rend_unidad || elaborado?.rendimientoUnidad || '';
            const etiquetaU = elaborado || insumoData?.receta_rend_unidad ? ETIQUETA_REND[ruElab] : null;
            // Acción primero, después la lista — mismo patrón que «+ Crear merma» / SelectorBuscable.
            // Lleva al insumo, pestaña Equivalencias; al volver la fila recarga sus equivalencias
            // (listener insumo:equivalencias-changed del modal).
            const crearEq = onCrearEquivalencia && item.supplyId && !item.articleRefId && !item.esArticulo ? [
              <MenuItem key="__crear_eq" value="__crear_eq" sx={{
                fontSize: '0.82rem', fontWeight: 600, color: 'primary.main', justifyContent: 'center',
                bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider',
                '&:hover': { bgcolor: 'action.selected' },
              }}>
                + Crear equivalencia
              </MenuItem>,
            ] : [];
            return [...crearEq, ...opciones.map((u, idx) => {
              const esRota = !unidadEsValida && idx === 0;
              const eqData = (item.equivalencias || []).find(e => e.nombre === u);
              const seleccionada = u === unidadActual;
              return (
                <MenuItem key={`${u}-${idx}`} value={u} disabled={esRota} sx={{
                  fontSize: '0.8rem',
                  fontWeight: seleccionada ? 800 : 400,
                  color: esRota ? '#ea580c' : 'inherit',
                  bgcolor: seleccionada ? (esRota ? '#ffedd5' : `${PRIMARY}25`) : 'transparent',
                  '&:hover': { bgcolor: seleccionada ? (esRota ? '#ffedd5' : `${PRIMARY}35`) : 'action.hover' },
                }}>
                  {esRota ? `⚠ ${u} (unidad rota, elegí otra)` : (eqData ? `${u} (${fmt(Number(eqData.contenido), 0)}${eqData.unidad})` : (u === 'u' && etiquetaU ? etiquetaU : u))}
                </MenuItem>
              );
            })];
          })()}
        </Select>

        {/* ── $ total (unitario × cantidad) ── */}
        {sinPlata ? <Box /> : (() => {
          // Insumo simple SIN precio todavía (nunca se compró, sin precio_ref) — en vez
          // de mostrar "—" sin más, dejar cargar un precio ACÁ MISMO. Se guarda en el
          // insumo (precio_ref), no solo en esta fila: vale para cualquier receta que
          // lo use, no es un override puntual de este ingrediente.
          const sinPrecioEditable = !!item.supplyId && !item.articleRefId && !item.esArticulo
            && !elaborado && !unidadInvalida && costoEfectivoLinea === 0;

          if (sinPrecioEditable && precioManualEdit) {
            const guardarPrecioManual = async () => {
              const raw = String(precioManualVal).replace(/\./g, '').replace(',', '.').replace(/[^0-9.]/g, '');
              const val = raw === '' ? null : Number(raw);
              if (val == null || !(val > 0)) { setPrecioManualEdit(false); setPrecioManualVal(''); return; }
              setPrecioManualSaving(true);
              try {
                await insumoUpdate(item.supplyId, { precioRef: val }, insumosBizId || businessId);
                try { window.dispatchEvent(new CustomEvent('insumos:updated', { detail: { insumoId: item.supplyId } })); } catch { /* noop */ }
                setPrecioManualEdit(false);
                setPrecioManualVal('');
              } catch (e) {
                console.error('[ItemRow] error guardando precio manual:', e.message);
              } finally {
                setPrecioManualSaving(false);
              }
            };
            return (
              <Box sx={{ display: 'flex', alignItems: 'center', border: '1px solid', borderColor: PRIMARY, borderRadius: 1, px: 0.5, height: 32, boxSizing: 'border-box', bgcolor: '#fff', overflow: 'hidden' }}>
                <Typography sx={{ fontSize: '0.72rem', color: 'text.disabled', mr: 0.25 }}>$</Typography>
                <TextField
                  autoFocus
                  size="small"
                  variant="standard"
                  placeholder={`por ${item.supplyMedida || 'u'}`}
                  value={precioManualVal}
                  disabled={precioManualSaving}
                  onChange={(e) => setPrecioManualVal(e.target.value.replace(/[^0-9.,]/g, ''))}
                  onBlur={guardarPrecioManual}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
                    else if (e.key === 'Escape') { setPrecioManualEdit(false); setPrecioManualVal(''); }
                  }}
                  InputProps={{ disableUnderline: true }}
                  inputProps={{ style: { fontSize: '0.72rem', padding: 0, textAlign: 'right' } }}
                  sx={{ width: 64 }}
                />
              </Box>
            );
          }

          // Click para abrir el panel de merma directo desde acá ("modificar" sin ir
          // a buscar el ícono de ajustes): solo tiene sentido para un insumo simple
          // con costo real (no elaborado/artículo, no el caso "sin precio" de arriba).
          const abrirMermaAlClick = !sinPrecioEditable && !elaborado && !item.esArticulo && !item.articleRefId
            && (item.supplyId || item.articleRefId);

          return (
            <Box
              onClick={sinPrecioEditable
                ? () => { setPrecioManualVal(''); setPrecioManualEdit(true); }
                : (abrirMermaAlClick ? () => onAdvancedOpen?.() : undefined)}
              sx={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '1px solid', borderColor: unidadInvalida ? '#fdba74' : (superaPrecioVenta ? '#fecaca' : 'divider'),
                borderRadius: 1, px: 0.75, height: 32, boxSizing: 'border-box',
                bgcolor: unidadInvalida ? '#fff7ed' : (superaPrecioVenta ? '#fef2f2' : (elaborado ? '#f0fdf4' : '#f8fafc')),
                overflow: 'hidden', cursor: (sinPrecioEditable || abrirMermaAlClick) ? 'pointer' : 'default',
              }}
            >
              <Tooltip title={unidadInvalida
                ? `⚠ La unidad guardada ("${unidadActual}") ya no es válida para este insumo — su receta/equivalente cambió. Elegí una unidad para recalcular el costo y guardá de nuevo.`
                : (superaPrecioVenta
                  ? `⚠ Este ingrediente cuesta más que el precio de venta ($${fmt(precioVenta)}) — revisar cantidad/unidad`
                  : (sinPrecioEditable
                    ? 'Este insumo no tiene precio cargado todavía — click para cargarlo (queda guardado en el insumo)'
                    : (elaborado
                      ? `De receta elaborada`
                      : `$${fmt(costoEnUnidadElegida)}/${item.unidad || item.supplyMedida || 'u'} × ${item.cantidad || 0}${mermaDescripcion ? ` · ${mermaDescripcion}` : ''}${abrirMermaAlClick ? ' · Click para modificar la merma' : ''}`)))}>
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: unidadInvalida ? '#ea580c' : (superaPrecioVenta ? '#ef4444' : (costoEfectivoLinea < 0 ? '#ef4444' : costoEfectivoLinea > 0 ? (elaborado ? '#16a34a' : PRIMARY) : 'text.disabled')), whiteSpace: 'nowrap' }}>
                  {unidadInvalida ? '⚠ revisar' : ((item.supplyId || item.articleRefId) ? (costoEfectivoLinea !== 0 ? `$${fmt(costoEfectivoLinea)}` : '—') : '—')}
                </Typography>
              </Tooltip>
            </Box>
          );
        })()}
        {/* ── $ sin promo (solo en promo, precio de venta del componente × cantidad) ── */}
        {esPromo && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid', borderColor: 'divider', borderRadius: 1, px: 0.75, height: 32, boxSizing: 'border-box', bgcolor: '#faf5ff', overflow: 'hidden' }}>
            {item.articleRefId ? (() => {
              const pSin = getPrecioSinPromo ? getPrecioSinPromo(item.articleRefId) : 0;
              const total = (Number(pSin) || 0) * (Number(item.cantidad) || 0);
              return (
                <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: total > 0 ? colorSinPromo : 'text.disabled', whiteSpace: 'nowrap' }}>
                  {sinPlata ? '' : (total > 0 ? `$${fmt(total)}` : '—')}
                </Typography>
              );
            })() : (
              <Typography sx={{ fontSize: '0.72rem', color: 'text.disabled' }}>—</Typography>
            )}
          </Box>
        )}
        {/* ── Botón avanzadas + fecha + eliminar ── */}
        <Tooltip title={showAdvanced ? 'Ocultar avanzadas' : 'Merma · Pedido · Tipo costo'}>
          <IconButton size="small" data-tour="rec-avanzadas" onClick={() => showAdvanced ? onAdvancedClose?.() : onAdvancedOpen?.()}
            sx={{
              p: '3px',
              color: showAdvanced ? PRIMARY : (item.merma === false || item.pedido === false || tipoCosto !== 'total') ? '#f59e0b' : 'text.disabled',
              '&:hover': { color: PRIMARY },
            }}>
            <TuneIcon sx={{ fontSize: 14 }} />
          </IconButton>
        </Tooltip>

        {/* ── Observaciones ── */}
        <Box sx={{ position: 'relative', overflow: 'hidden', minWidth: 0 }}>
          <Tooltip title={item.observaciones ? (item.updatedAt ? `Editado: ${fmtDate(item.updatedAt)} — ${item.observaciones}` : item.observaciones) : 'Agregar nota para este ingrediente'} placement="top">
            <Box onClick={() => setNotasOpen(true)} sx={{
              border: '1px solid', borderColor: item.observaciones ? `${PRIMARY}60` : 'divider',
              borderRadius: 1, px: 0.75, height: 32, boxSizing: 'border-box',
              display: 'flex', alignItems: 'center',
              cursor: 'pointer', bgcolor: 'background.paper',
              '&:hover': { borderColor: PRIMARY, bgcolor: `${PRIMARY}05` },
              overflow: 'hidden',
            }}>
              <Typography noWrap sx={{ fontSize: '0.72rem', color: item.observaciones ? 'text.primary' : 'text.disabled', fontStyle: item.observaciones ? 'normal' : 'italic', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.observaciones || 'Notas…'}
              </Typography>
              {(item.observaciones || item.fotosUrls?.length > 0) && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0, ml: 0.25 }}>
                  {item.observaciones && <NotesIcon sx={{ fontSize: 11, color: PRIMARY }} />}
                  {item.fotosUrls?.length > 0 && <PhotoCameraIcon sx={{ fontSize: 11, color: PRIMARY }} />}
                </Box>
              )}
            </Box>
          </Tooltip>

          {notasOpen && (
            <NotasItemModal
              supplyNombre={item.supplyNombre}
              observaciones={item.observaciones || ''}
              fotosUrls={item.fotosUrls || []}
              updatedAt={item.updatedAt}
              articuloId={articuloId}
              businessId={businessId}
              onSave={(val, fotos) => {
                onChange(index, {
                  observaciones: val,
                  fotosUrls: Array.isArray(fotos) ? fotos : (fotos ? [fotos] : []),
                  updatedAt: new Date().toISOString(),
                });
                setNotasOpen(false);
              }}
              onClose={() => setNotasOpen(false)}
            />
          )}
        </Box>

        {/* ── Fecha última modificación ── */}
        <Tooltip title={item.updatedAt ? `Modificado: ${fmtDate(item.updatedAt)}` : 'Sin modificaciones'}>
          <Box sx={{ textAlign: 'center', cursor: 'default', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <HistoryIcon sx={{ fontSize: 13, color: item.updatedAt ? PRIMARY : 'text.disabled' }} />
          </Box>
        </Tooltip>

        {/* ── Eliminar ── */}
        <Tooltip title="Eliminar">
          <IconButton size="small" onClick={() => onRemove(index)}
            sx={{ color: 'error.main', opacity: 0.5, p: 0.25, '&:hover': { opacity: 1 } }}>
            <DeleteOutlineIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      </Box>{/* fin fila principal */}

      {/* ── Panel avanzadas ── */}
      {showAdvanced && (
        <Box sx={{
          mx: 0.5, mb: 0.5, px: 1.5, py: 1,
          bgcolor: `${PRIMARY}08`,
          borderRadius: 1,
          border: `1px solid ${PRIMARY}20`,
          display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap',
        }}>
          {/* Merma — dropdown con "No" + las mermas del insumo */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Merma:</Typography>
            <Select MenuProps={downwardMenuProps()}
              size="small"
              multiple
              displayEmpty
              value={Array.isArray(item.mermaIds) ? item.mermaIds : (item.mermaId != null ? [item.mermaId] : [])}
              onChange={e => {
                const v = e.target.value;
                const lista = typeof v === 'string' ? v.split(',') : v;
                // "+ Crear merma": abre el insumo en su pestaña Merma (no es una merma a tildar)
                if (lista.includes('__crear')) { onCrearMerma?.(item); return; }
                onChange(index, { mermaIds: lista.map(Number) });
              }}
              renderValue={(sel) => {
                if (!sel || sel.length === 0) return 'No';
                const factor = sel.reduce((acc, id) => {
                  const m = (item.mermas || []).find(x => Number(x.id) === Number(id));
                  if (!m || !(Number(m.peso_final) > 0) || !(Number(m.peso_inicial) > 0)) return acc;
                  return acc * (Number(m.peso_inicial) / Number(m.peso_final));
                }, 1);
                const nombres = sel
                  .map(id => (item.mermas || []).find(x => Number(x.id) === Number(id))?.nombre)
                  .filter(Boolean)
                  .join(' + ');
                return `${nombres} (×${factor.toFixed(2)})`;
              }}
              sx={{ fontSize: '0.75rem', minWidth: 140, '& .MuiSelect-select': { py: '2px', fontSize: '0.75rem' } }}
            >
              {/* Acción primero, después la lista — mismo patrón que SelectorBuscable ("+ Crear …" arriba,
                  fondo gris, separada de las opciones). Lleva al insumo, pestaña Merma; al volver se
                  recargan las mermas de la fila. */}
              {onCrearMerma && item.supplyId && (
                <MenuItem value="__crear" sx={{
                  fontSize: '0.82rem', fontWeight: 600, color: 'primary.main',
                  bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider',
                  '&:hover': { bgcolor: 'action.selected' },
                }}>
                  + Crear merma
                </MenuItem>
              )}
              {(item.mermas || []).map(m => {
                const factor = (Number(m.peso_final) > 0 && Number(m.peso_inicial) > 0) ? (Number(m.peso_inicial) / Number(m.peso_final)) : 1;
                const sel = Array.isArray(item.mermaIds) ? item.mermaIds : [];
                return (
                  <MenuItem key={m.id} value={Number(m.id)} sx={{ fontSize: '0.78rem' }}>
                    <Checkbox size="small" checked={sel.some(x => Number(x) === Number(m.id))} sx={{ p: 0.25, mr: 0.5 }} />
                    {m.nombre} (×{factor.toFixed(2)})
                  </MenuItem>
                );
              })}
            </Select>
          </Box>

          {/* Pedido */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Checkbox
              size="small"
              checked={item.pedido !== false}
              onChange={e => onChange(index, { pedido: e.target.checked })}
              sx={{ p: 0.25, color: PRIMARY, '&.Mui-checked': { color: PRIMARY } }}
            />
            <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary', userSelect: 'none', cursor: 'pointer' }}
              onClick={() => onChange(index, { pedido: item.pedido === false })}>
              Pedido
            </Typography>
          </Box>

          {/* Oculto (antes «Secreto», Diego 12/11/2026) — no se muestra en la vista de cocina ni en los Tableros.
              El ojito del tablero lo cambia en todas las recetas que usan el ingrediente. */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Checkbox
              size="small"
              checked={item.secreto === true}
              onChange={e => onChange(index, { secreto: e.target.checked })}
              sx={{ p: 0.25, color: PRIMARY, '&.Mui-checked': { color: PRIMARY } }}
            />
            <Tooltip title="Oculto: no se muestra en la vista de cocina ni en los Tableros (sigue sumando al costo)">
              <Typography variant="caption" sx={{ fontSize: '0.75rem', color: 'text.secondary', userSelect: 'none', cursor: 'pointer' }}
                onClick={() => onChange(index, { secreto: item.secreto !== true })}>
                Oculto
              </Typography>
            </Tooltip>
          </Box>

          {/* Tipo costo */}
          {!sinPlata && <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>Tipo:</Typography>
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              {TIPO_COSTO_OPTS.map(o => (
                <Chip
                  key={o.value}
                  label={o.label}
                  size="small"
                  onClick={() => onChange(index, { tipoCosto: o.value })}
                  sx={{
                    height: 22, fontSize: '0.7rem', cursor: 'pointer',
                    bgcolor: tipoCosto === o.value ? PRIMARY : 'transparent',
                    color: tipoCosto === o.value ? '#fff' : 'text.secondary',
                    border: `1px solid ${tipoCosto === o.value ? PRIMARY : '#e2e8f0'}`,
                    '&:hover': { bgcolor: tipoCosto === o.value ? PRIMARY : `${PRIMARY}15` },
                  }}
                />
              ))}
            </Box>
          </Box>}

          {/* Cerrar */}
          <Box sx={{ ml: 'auto' }}>
            <Typography
              variant="caption"
              onClick={() => onAdvancedClose?.()}
              sx={{ fontSize: '0.7rem', color: 'text.disabled', cursor: 'pointer', '&:hover': { color: PRIMARY } }}
            >
              cerrar ✕
            </Typography>
          </Box>
        </Box>
      )}

      {crearInsumoOpen && (
        <InsumoNuevoModal
          open={crearInsumoOpen}
          onClose={() => setCrearInsumoOpen(false)}
          businessId={insumosBizId || businessId}
          initialNombre={search}
          onCreated={(nuevo) => {
            onInsumoCreated?.(nuevo);
            selectInsumo({ ...nuevo, _tipo: 'insumo' });
            setCrearInsumoOpen(false);
          }}
        />
      )}

      {editarInsumoOpen && insumoDeFila && (
        <InsumoNuevoModal
          open={editarInsumoOpen}
          insumo={insumoDeFila}
          onClose={() => setEditarInsumoOpen(false)}
          businessId={insumosBizId || businessId}
          onCreated={() => {}}
        />
      )}
    </Box>
  );
}
