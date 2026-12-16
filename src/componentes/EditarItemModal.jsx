import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Dialog, DialogContent, Box, Stack, Typography, TextField, Checkbox,
  Button, IconButton, Paper, Popper, ClickAwayListener, InputAdornment, Divider, Autocomplete,
} from '@mui/material';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import SelectorBuscable from './SelectorBuscable';
import { showConfirm } from '@/servicios/appConfirm';
import { httpBiz } from '@/servicios/apiBusinesses';
import { achicarFoto } from '@/utils/achicarFoto';
import { codigoPosArticulo } from '@/utils/codigoArticulo';

// Código del POS de un artículo creado en Lazarillo (Diego 07/12/2026): se busca entre los artículos
// del POS que todavía no tienen receta ni vínculo, del código más nuevo al más viejo, y al elegirlo se
// pregunta si en Lazarillo queda el nombre del POS o el que tenía acá (muchas veces se crea con un
// nombre para costear y en el POS se da de alta con el definitivo). La respuesta se puede recordar
// para el sector (Artículos), en este navegador.
const LS_NOMBRE_POS = 'lz.vincularPos.nombre.articulos';
const leerRecordado = () => { try { return localStorage.getItem(LS_NOMBRE_POS); } catch { return null; } };
function CodigoPos({ value, onChange, nombreDelPos, onNombreDelPos, onNombrePos }) {
  const [opciones, setOpciones] = useState([]);
  const [texto, setTexto] = useState('');
  const [elegido, setElegido] = useState(null);
  useEffect(() => { onNombrePos?.(elegido?.nombre || null); }, [elegido]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      const q = /^\d+$/.test(texto) || texto.length >= 2 ? texto : '';
      httpBiz(`/articles/pos-libres${q ? `?q=${encodeURIComponent(q)}` : ''}`, { method: 'GET' })
        .then((r) => { if (vivo) setOpciones(r?.articulos || []); }).catch(() => {});
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [texto]);
  // Con un código ya guardado, se busca su nombre en el POS (si ya llegó).
  useEffect(() => {
    if (value && !elegido) {
      const o = opciones.find((x) => String(x.id) === String(value) || String(x.codigo_pos || codigoPosArticulo(x.id, x)) === String(value));
      if (o) setElegido(o);
    }
  }, [value, opciones, elegido]);
  // Respuesta recordada: se aplica sola.
  useEffect(() => {
    const r = leerRecordado();
    if (value && nombreDelPos == null && r) onNombreDelPos(r === 'pos');
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const codDeOpcion = (o) => String(o?.codigo_pos || codigoPosArticulo(o?.id, o));
  return (
      <Autocomplete
        freeSolo size="small" options={opciones} filterOptions={(x) => x}
        value={elegido ?? (value || null)}
        inputValue={texto || (elegido ? codDeOpcion(elegido) : (value || ''))}
        getOptionLabel={(o) => (typeof o === 'string' ? o : codDeOpcion(o))}
        onInputChange={(_, v, motivo) => { if (motivo === 'input') { setTexto(v.replace(/[^0-9a-záéíóúñ ]/gi, '')); if (/^\d*$/.test(v)) { setElegido(null); onChange(v); } } }}
        onChange={(_, o) => {
          if (o && typeof o === 'object') { setElegido(o); setTexto(''); onChange(codDeOpcion(o)); }
          else if (typeof o === 'string' && /^\d+$/.test(o)) { setElegido(null); onChange(o); }
          else if (!o) { setElegido(null); setTexto(''); onChange(''); onNombreDelPos(null); }
        }}
        renderOption={(props, o) => (
          <li {...props} key={o.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
            <b style={{ fontVariantNumeric: 'tabular-nums', minWidth: 42 }}>{codDeOpcion(o)}</b>
            <span style={{ flex: 1 }}>{o.nombre}<span style={{ color: '#8B9A95', fontSize: 11, marginLeft: 6 }}>{o.rubro}</span></span>
          </li>
        )}
        noOptionsText="No hay artículos del POS sin vincular con eso"
        renderInput={(params) => (
          <TextField {...params} label="Cód. del POS" placeholder="Buscar…"
            title="Con el código del POS se vinculan sus ventas" InputLabelProps={{ shrink: true }} />
        )}
        sx={{ width: { sm: 140 }, flexShrink: 0 }}
        slotProps={{ popper: { sx: { minWidth: 360 }, placement: 'bottom-start' } }}
      />
  );
}

function PreguntaNombrePos({ nomPos, nombreLz, nombreDelPos, onNombreDelPos }) {
  const [recordar, setRecordar] = useState(() => leerRecordado() != null);
  const elegir = (pos) => {
    onNombreDelPos(pos);
    try { if (recordar) localStorage.setItem(LS_NOMBRE_POS, pos ? 'pos' : 'lazarillo'); } catch { /* sin storage */ }
  };
  const mismo = nomPos && nombreLz && nomPos.trim().toLowerCase() === String(nombreLz).trim().toLowerCase();
  if (mismo) return null;
  return (
        <Box sx={{ border: '1px solid #BFDCEF', background: '#F3F9FD', borderRadius: 1.5, px: 1.2, py: .8 }}>
          <Typography sx={{ fontSize: '.78rem', fontWeight: 600, mb: .5 }}>
            ¿El artículo en Lazarillo se llama igual que en tu sistema de venta?
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button size="small" variant={nombreDelPos === true ? 'contained' : 'outlined'} onClick={() => elegir(true)}
              sx={{ textTransform: 'none', minHeight: 32 }}>Sí, como en el POS{nomPos ? `: «${nomPos}»` : ''}</Button>
            <Button size="small" variant={nombreDelPos === false ? 'contained' : 'outlined'} onClick={() => elegir(false)}
              sx={{ textTransform: 'none', minHeight: 32 }}>No, dejar «{nombreLz || 'el de acá'}»</Button>
            <Stack direction="row" alignItems="center" sx={{ ml: 'auto' }}>
              <Checkbox size="small" checked={recordar} sx={{ p: .4 }}
                onChange={(e) => { setRecordar(e.target.checked); try {
                  if (!e.target.checked) localStorage.removeItem(LS_NOMBRE_POS);
                  else if (nombreDelPos != null) localStorage.setItem(LS_NOMBRE_POS, nombreDelPos ? 'pos' : 'lazarillo'); } catch { /* sin storage */ } }} />
              <Typography sx={{ fontSize: '.75rem', color: 'text.secondary' }}>Recordar en Artículos</Typography>
            </Stack>
          </Stack>
        </Box>
  );
}


// Artículo del POS que vino de vincular uno creado en Lazarillo (Diego 08/12/2026: «me puedo
// equivocar en la vinculación y ahí no hay vuelta atrás»): se puede pasar a otro código del POS
// o desvincular. Las ventas ya cargadas quedan en el código del POS que las registró.
function VinculoPos({ posId, vinculo, onHecho }) {
  const [cambiando, setCambiando] = useState(false);
  const [nuevo, setNuevo] = useState('');
  const [nombreNuevo, setNombreNuevo] = useState(null);
  const [error, setError] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const lz = `L${String(Math.abs(Number(vinculo.lazarilloId))).padStart(3, '0')}`;
  const fecha = vinculo.fecha ? new Date(vinculo.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : null;
  const ejecutar = async (body, mensaje, opciones) => {
    setError('');
    if (!(await showConfirm(mensaje, opciones))) return;
    setTrabajando(true);
    try {
      const r = await httpBiz(`/articles/${posId}/vinculo`, { method: 'POST', body });
      onHecho?.(r);
    } catch (e) {
      setError(e?.message || 'No se pudo hacer el cambio');
    } finally { setTrabajando(false); }
  };
  const codActual = codigoPosArticulo(posId);
  const cambiar = () => ejecutar({ accion: 'cambiar', codigo: nuevo },
    `La receta, la agrupación y el precio pasan del ${codActual} al ${nuevo}${nombreNuevo ? ` «${nombreNuevo}»` : ''}. `
    + `El ${codActual} vuelve a quedar como lo trae el POS. Las ventas ya cargadas no se mueven.`,
    { confirmText: 'Cambiar' });
  const desvincular = () => ejecutar({ accion: 'desvincular' },
    `«${vinculo.nombre}» vuelve a ser un artículo de Lazarillo (${lz}) con su receta, agrupación y precio, `
    + `y el ${codActual} queda como lo trae el POS. Las ventas ya cargadas quedan en el ${codActual}.`,
    { danger: true, confirmText: 'Desvincular' });
  return (
    <Box sx={{ border: '1px solid #BFDCEF', background: '#F3F9FD', borderRadius: 1.5, px: 1.2, py: .8 }}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <Typography sx={{ fontSize: '.78rem', flex: 1, minWidth: 220 }}>
          Vinculado con <b>«{vinculo.nombre}»</b> ({lz}), creado en Lazarillo{fecha ? `, el ${fecha}` : ''}.
        </Typography>
        {!cambiando && (
          <>
            <Button size="small" variant="outlined" disabled={trabajando} onClick={() => setCambiando(true)}
              sx={{ textTransform: 'none', minHeight: 32 }}>Cambiar código</Button>
            <Button size="small" color="error" disabled={trabajando} onClick={desvincular}
              sx={{ textTransform: 'none', minHeight: 32 }}>Desvincular</Button>
          </>
        )}
      </Stack>
      {cambiando && (
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
          <CodigoPos value={nuevo} onChange={setNuevo} nombreDelPos onNombreDelPos={() => {}} onNombrePos={setNombreNuevo} />
          {nombreNuevo && <Typography sx={{ fontSize: '.78rem', color: 'text.secondary' }}>«{nombreNuevo}»</Typography>}
          <Box sx={{ flex: 1 }} />
          <Button size="small" onClick={() => { setCambiando(false); setNuevo(''); setError(''); }}
            sx={{ textTransform: 'none', minHeight: 32, color: 'text.secondary' }}>Cancelar</Button>
          <Button size="small" variant="contained" disabled={!/^\d+$/.test(nuevo) || Number(nuevo) === Number(posId) || trabajando}
            onClick={cambiar} sx={{ textTransform: 'none', minHeight: 32 }}>Pasar al {nuevo || '…'}</Button>
        </Stack>
      )}
      {error && <Typography sx={{ fontSize: '.75rem', color: 'error.main', mt: .5 }}>{error}</Typography>}
    </Box>
  );
}


// Mismos tokens que RecetaModal/helpers.js — los colores del negocio, no el
// tema genérico de MUI. Se duplican acá (son 2 líneas) para no acoplar este
// componente compartido a la carpeta de RecetaModal.
const PRIMARY = 'var(--color-primary, #3b82f6)';
const ON_PRIMARY = 'var(--on-primary, #fff)';

/* ──────────────────────────────────────────────────────────────
   EditarItemModal — Lazarillo Gestión

   Un solo modal para artículo y para insumo: la estructura es la misma
   y lo único que cambia son los campos propios de cada uno.

       tipo="articulo"  → Agrupación + Rubro + Subrubro + Descripción
                          + los precios por lista, debajo de la foto
       tipo="insumo"    → Agrupación + Rubro + Unidad + Precio de referencia

   Sobre los precios: en Lazarillo una lista es la favorita (la base) y las
   demás aplican un descuento o recargo sobre ella. Por eso acá solo se carga
   la base: las derivadas se muestran calculadas y no se editan. Si se
   pudieran escribir, se rompería la regla que define la configuración.

   Sobre el modal actual se agregan cuatro cosas:
     · flechas ‹ › para recorrer la lista sin cerrar
     · contador "4 de 8"
     · buscador por código o nombre que salta directo
     · foto, igual que en el modal de receta

   Y los selectores de rubro / subrubro / unidad pasan a ser
   SelectorBuscable: tienen buscador adentro y la fila de "Crear …"
   queda fija arriba, fuera del scroll.

   IMPORTANTE — las flechas recorren `items`, que tiene que ser la lista
   tal como está filtrada y ordenada en la tabla de atrás, no el maestro
   completo. Si no, el usuario toca › y aparece algo que no tiene que ver.
   ────────────────────────────────────────────────────────────── */

const CFG = {
  articulo: {
    titulo: 'Editar artículo',
    tomar: 'Tomar rubro/subrubro/precio de otro artículo',
    foto: 'Foto del artículo',
  },
  insumo: {
    titulo: 'Editar insumo',
    tomar: 'Tomar rubro/unidad/precio de otro insumo',
    foto: 'Foto del insumo',
  },
};

const vacio = (x) => x === undefined || x === null || x === '';

// Parser de número consciente del formato es-AR, usado en toda la app
// (toLocaleString('es-AR') agrupa de a 3 con punto). Un Number() directo
// rompe "670.000" (seiscientos setenta mil) leyéndolo como 670 — el punto
// en JS siempre es separador decimal, nunca de miles.
function parseNumeroAR(raw) {
  if (raw == null) return NaN;
  let s = String(raw).trim();
  if (!s) return NaN;
  s = s.replace(/[^\d,.-]/g, '');
  if (!s) return NaN;
  const tieneComa = s.includes(',');
  const tienePunto = s.includes('.');
  if (tieneComa && tienePunto) {
    // "670.000,50" → punto = miles, coma = decimal
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (tieneComa) {
    // "67,5" → la coma es el separador decimal
    s = s.replace(',', '.');
  } else if (tienePunto) {
    // Solo puntos: ambiguo entre miles ("670.000") y decimal ("67.5").
    // Mismo criterio que toLocaleString('es-AR'): un grupo de EXACTAMENTE
    // 3 dígitos después del último punto es separador de miles.
    const partes = s.split('.');
    const ultima = partes[partes.length - 1];
    if (partes.length > 1 && ultima.length === 3) {
      s = partes.join('');
    }
    // si no, se deja el punto como decimal (ej. "67.5")
  }
  return Number(s);
}

// Devuelve el número parseado, o null si quedó vacío/no-numérico — "vacío"
// no es lo mismo que "cero" (un artículo sin precio cargado vs. uno que vale 0).
function numOrNull(raw) {
  if (raw === '' || raw == null) return null;
  const n = parseNumeroAR(raw);
  return Number.isFinite(n) ? n : null;
}

const keyDe = (x) => String(x?.id ?? x?.codigo);

export default function EditarItemModal({
  open,
  tipo = 'articulo',
  items = [],                 // la lista de la tabla, en su orden y con su filtro
  // Todo el negocio (opcional). El buscador busca acá además de en `items`;
  // si se elige uno que no está en la vista, las flechas pasan a recorrer
  // todo el negocio.
  todos = null,
  itemId,                     // código del que se abre
  // Nuevo precio que tiene el artículo en la tabla (Diego 19/11/2026: los precios por lista se
  // quedaban con el viejo). (id) → número | null.
  precioManualDe = null,
  agrupaciones = [],
  // string[] | {nombre, subrubros: string[]}[] — si cada rubro trae sus
  // propios subrubros anidados (como ya devuelve GET /businesses/:id/rubros),
  // el selector de Subrubro se acota solo a los del rubro elegido, igual que
  // en el modal viejo (subrubrosDelRubro en ABMModals.jsx).
  rubros = [],
  unidades = ['U', 'kg', 'gr', 'lt', 'ml', 'porción'],
  // Las listas de precio configuradas en Lazarillo. Hoy son cuatro, pero el
  // componente toma las que le pasen: si mañana son seis, no hay que tocarlo.
  // Las listas tal como se configuran en Lazarillo: una con tipo 'base' y
  // las demás con 'descuento' o 'recargo' y su porcentaje sobre la base.
  listas = [
    { id: 1, nombre: 'PRECIO DE LISTA', tipo: 'base',      valor: 0,  color: '#2E86C1' },
    { id: 2, nombre: 'EFECTIVO',        tipo: 'descuento', valor: 10, color: '#27AE60' },
    { id: 3, nombre: 'TAKEAWAY',        tipo: 'descuento', valor: 20, color: '#E67E22' },
  ],
  onClose,
  onGuardar,                  // (datos) => void | Promise
  onBorrar,                   // (id) => void
  onNavegar,                  // (id) => void — opcional, para avisar al padre
  onCrearAgrupacion,          // (nombre|null) => void
  onCrearRubro,               // (nombre|null) => void
  onCrearSubrubro,            // (nombre|null) => void
  onSubirFoto,                // (file) => Promise<url>
  // Pestaña FICHA del modal del artículo (Diego 19/11/2026, como en insumos): sin Dialog ni
  // encabezado propio — el nombre, las flechas y la lupa los pone RecetaModal.
  embebido = false,
  onSucio,                    // (bool) => void — avisa si hay cambios sin guardar
  onEstado,                   // embebido: ({sucio, faltan, guardando, puedeBorrar, guardar, descartar, borrar}) => void
  // Celular (Diego 01/12/2026): la ficha solo se consulta; se edita desde la compu.
  consultaCelular = false,
  onVinculoCambiado,          // ({articuloId}) => void — se cambió o deshizo la vinculación con el POS
}) {
  const cfg = CFG[tipo] ?? CFG.articulo;

  // Lista que recorren las flechas: la de la vista; si el ítem abierto no
  // está ahí (se eligió del buscador en otro sector), todo el negocio.
  const lista = useMemo(() => {
    if (!todos?.length || items.some((x) => keyDe(x) === String(itemId))) return items;
    return todos;
  }, [items, todos, itemId]);

  const idx = useMemo(
    () => Math.max(0, lista.findIndex((x) => keyDe(x) === String(itemId))),
    [lista, itemId]);

  const [i, setI] = useState(idx);
  useEffect(() => { setI(idx); }, [idx]);

  const item = lista[i] ?? lista[idx];

  // ── borrador local: no se toca el item hasta guardar ──
  const [d, setD] = useState({});
  const [sucio, setSucio] = useState(false);
  const [reinicio, setReinicio] = useState(0);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!item) return;
    setD({
      nombre: item.nombre ?? '',
      agrupacion: item.agrupacion ?? null,
      rubro: item.rubro ?? null,
      subrubro: item.subrubro ?? null,
      unidad: item.unidad ?? null,
      precio: item.precio ?? '',
      descripcion: item.descripcion ?? '',
      // Solo el precio de la lista base. Vacío no es cero: un artículo sin
      // precio cargado y uno que vale cero no son lo mismo.
      precioBase: item.precioBase ?? item.precio ?? '',
      foto: item.foto ?? null,
      codigoPos: '',
      nombreDelPos: null,
    });
    setSucio(false);
  }, [item, reinicio]); // eslint-disable-line react-hooks/exhaustive-deps

  // Código del POS de un artículo creado en Lazarillo (Diego 19/11/2026): con él se vinculan sus
  // ventas. Se trae aparte porque la tabla no lo tiene.
  const esArticuloManual = tipo === 'articulo' && item && (item.origen === 'manual' || Number(item.id) < 0);
  // Nombre original = cómo se llama en el POS (Diego 07/12/2026: «en nombre original debe figurar el
  // del POS»). La tabla no lo trae: sale del mismo pedido (nombre_maxi; en uno creado en Lazarillo,
  // el nombre con que se creó).
  const [nombrePos, setNombrePos] = React.useState(null);
  const [nomPosElegido, setNomPosElegido] = React.useState(null);
  const [vinculo, setVinculo] = React.useState(null);
  useEffect(() => {
    setNombrePos(null); setVinculo(null);
    if (tipo !== 'articulo' || !item?.id) return undefined;
    let vivo = true;
    httpBiz(`/articles/${item.id}`, { method: 'GET' })
      .then((r) => {
        if (!vivo) return;
        const a = r?.articulo || {};
        if (esArticuloManual && a.codigo_pos) setD((p) => ({ ...p, codigoPos: String(a.codigo_pos) }));
        if (esArticuloManual && typeof a.nombre_del_pos === 'boolean') setD((p) => ({ ...p, nombreDelPos: a.nombre_del_pos }));
        setNombrePos(a.nombre_maxi || a.nombre_original || null);
        setVinculo(a.vinculo || null);
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, [tipo, esArticuloManual, item?.id]);

  useEffect(() => { onSucio?.(sucio); }, [sucio, onSucio]);
  const descartar = () => setReinicio((n) => n + 1);

  const set = (k, v) => { setD((p) => ({ ...p, [k]: v })); setSucio(true); };
  // Cambiar de rubro vacía el subrubro: uno de otro rubro no tiene sentido acá.
  const setRubro = (v) => { setD((p) => ({ ...p, rubro: v, subrubro: '' })); setSucio(true); };

  // Nombres de rubro, y los subrubros ANIDADOS del rubro actualmente elegido
  // (si `rubros` vino como objetos {nombre, subrubros}; si vino como string[]
  // plano, no hay anidado y el selector de subrubro queda vacío).
  const rubroNombres = useMemo(
    () => rubros.map((r) => (typeof r === 'string' ? r : r?.nombre)).filter(Boolean),
    [rubros]);
  const subrubrosDelRubro = useMemo(() => {
    const r = rubros.find((x) => (typeof x === 'string' ? x : x?.nombre) === d.rubro);
    return (typeof r === 'object' && Array.isArray(r?.subrubros)) ? r.subrubros : [];
  }, [rubros, d.rubro]);

  // El precio de una lista derivada no se guarda: sale de la base.
  const nuevoPrecio = item && precioManualDe ? Number(precioManualDe(item.id)) : NaN;
  const conNuevoPrecio = nuevoPrecio > 0;
  const precioDe = useCallback((l) => {
    const base = conNuevoPrecio ? nuevoPrecio : parseNumeroAR(d.precioBase);
    if (!Number.isFinite(base) || base === 0) return null;
    if (l.tipo === 'base') return base;
    if (l.tipo === 'descuento') return base * (1 - (l.valor ?? 0) / 100);
    if (l.tipo === 'recargo') return base * (1 + (l.valor ?? 0) / 100);
    return base;
  }, [d.precioBase, conNuevoPrecio, nuevoPrecio]);

  // Confirma antes de perder cambios sin guardar — navegar (‹ ›, buscador) o
  // cerrar descartaba el borrador en silencio; con la navegación rápida entre
  // ítems que esto habilita, era fácil perder una edición sin darse cuenta.
  const confirmarSiSucio = useCallback(async (mensaje, confirmText = 'Descartar') => {
    if (!sucio) return true;
    return showConfirm(mensaje, { danger: true, confirmText });
  }, [sucio]);

  // ── navegación ──
  const irA = useCallback(async (n) => {
    if (!lista.length) return;
    if (!(await confirmarSiSucio('Tenés cambios sin guardar en este ítem. ¿Descartarlos y continuar?'))) return;
    const t = (n + lista.length) % lista.length;
    setI(t);
    onNavegar?.(lista[t].id ?? lista[t].codigo);
  }, [lista, onNavegar, confirmarSiSucio]);

  const cerrar = useCallback(async () => {
    if (!(await confirmarSiSucio('Tenés cambios sin guardar. ¿Cerrar igual?', 'Cerrar sin guardar'))) return;
    onClose?.();
  }, [confirmarSiSucio, onClose]);

  // ── buscador de ítems ──
  const [buscando, setBuscando] = useState(false);
  const [q, setQ] = useState('');
  const lupaRef = useRef(null);
  const qRef = useRef(null);
  useEffect(() => { if (buscando) setTimeout(() => qRef.current?.focus(), 30); else setQ(''); }, [buscando]);

  // Primero lo que está en la vista (en su orden), después el resto del
  // negocio. Antes buscaba solo en la vista (ej. dentro de "Top 20").
  const resultados = useMemo(() => {
    const t = q.trim().toLowerCase();
    const coincide = (x) => !t
      || String(x.id ?? x.codigo).includes(t)
      || String(x.nombre ?? '').toLowerCase().includes(t);
    const enVista = lista.map((x, n) => ({ x, n })).filter(({ x }) => coincide(x));
    if (!t || !todos?.length || lista === todos) return enVista.slice(0, 50);
    const vistos = new Set(lista.map(keyDe));
    const fuera = todos.filter((x) => !vistos.has(keyDe(x)) && coincide(x))
      .map((x) => ({ x, n: -1, fuera: true }));
    return [...enVista, ...fuera].slice(0, 50);
  }, [lista, todos, q]);

  const irAResultado = useCallback(async (r) => {
    if (!(await confirmarSiSucio('Tenés cambios sin guardar en este ítem. ¿Descartarlos y continuar?'))) return;
    setBuscando(false);
    if (r.fuera) { onNavegar?.(r.x.id ?? r.x.codigo); return; }
    setI(r.n);
    onNavegar?.(lista[r.n].id ?? lista[r.n].codigo);
  }, [lista, onNavegar, confirmarSiSucio]);

  useEffect(() => {
    if (!open || embebido) return;
    const k = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') irA(i - 1);
      if (e.key === 'ArrowRight') irA(i + 1);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, embebido, i, irA]);

  // Embebido: el pie lo dibuja el modal del artículo; acá se le pasa el estado y las acciones.
  const ctlRef = useRef({});
  const faltanCampos = vacio(d.nombre) || vacio(d.rubro) || (tipo === 'insumo' && vacio(d.unidad));
  useEffect(() => {
    if (!embebido || !onEstado) return;
    onEstado({
      sucio, faltan: faltanCampos, guardando, puedeBorrar: !!onBorrar,
      guardar: () => ctlRef.current.guardar?.(),
      descartar: () => ctlRef.current.descartar?.(),
      borrar: () => ctlRef.current.borrar?.(),
    });
  }, [embebido, onEstado, sucio, faltanCampos, guardando, onBorrar]);

  if (!item) return null;

  // Un ítem manual no tiene código de Maxi real — lo que hoy vive en
  // `codigo_maxi` para un manual es en realidad el código Lazarillo visible
  // en la tabla (ej. "L1"), y `id` es solo el id interno de la fila, no un
  // código para mostrar. En artículos el manual se reconoce por id negativo
  // (mismo criterio que la columna Código de TablaArticulos.jsx).
  const esManual = item.origen === 'manual' || (tipo === 'articulo' && Number(item.id) < 0);
  const codigoPosCorto = tipo === 'articulo' ? codigoPosArticulo(item.id, item) : (item.codigo_maxi ?? item.codigoMaxi ?? '');
  const codigoLazarilloMostrar = esManual
    ? (tipo === 'articulo'
      ? `L${item.id}`
      : (item.codigo_mostrar || item.codigo_maxi || item.codigo || item.id))
    : (tipo === 'articulo' ? codigoPosCorto : (item.id ?? item.codigo ?? ''));

  const faltan = vacio(d.nombre) || vacio(d.rubro) || (tipo === 'insumo' && vacio(d.unidad));

  const guardar = async () => {
    if (faltan) return;
    const payload = { ...d };
    if (tipo === 'articulo') payload.precioBase = numOrNull(d.precioBase);
    else payload.precio = numOrNull(d.precio);
    setGuardando(true);
    try {
      const r = await onGuardar?.({ id: item.id ?? item.codigo, tipo, ...payload });
      if (embebido && r !== false) setSucio(false);
    } finally { setGuardando(false); }
  };

  ctlRef.current = { guardar, descartar, borrar: () => onBorrar?.(item.id ?? item.codigo) };

  const subirFoto = async (e) => {
    const original = e.target.files?.[0];
    if (!original || !onSubirFoto) return;
    const url = await onSubirFoto(await achicarFoto(original));
    if (url) set('foto', url);
  };

  if (consultaCelular) {
    const fila = (titulo, valor) => (valor == null || String(valor).trim() === '') ? null : (
      <Stack direction="row" alignItems="baseline" spacing={1.5} key={titulo}
        sx={{ py: 1.1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', flex: '0 0 112px' }}>{titulo}</Typography>
        <Typography sx={{ fontSize: 15, fontWeight: 600, flex: 1, minWidth: 0, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Typography>
      </Stack>
    );
    const tarjeta = { bgcolor: '#fff', borderRadius: 3, p: 1.75, boxShadow: '0 1px 3px rgba(15,23,42,.08)' };
    const codPos = esManual ? (d.codigoPos || '') : (item.codigo_maxi ?? item.codigoMaxi ?? (tipo === 'articulo' ? codigoPosCorto : ''));
    const nombreOrig = nombrePos ?? item.nombreOriginal ?? null;
    const preciosVisibles = tipo === 'articulo' ? listas.map((l) => ({ l, v: precioDe(l) })).filter((x) => x.v != null) : [];
    return (
      <Stack spacing={1.5}>
        {d.foto && (
          <Box component="img" src={d.foto} alt=""
            sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 3, display: 'block' }} />
        )}
        {preciosVisibles.length > 0 && (
          <Box sx={tarjeta}>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary', mb: 0.5 }}>Precios por lista</Typography>
            {preciosVisibles.map(({ l, v }) => (
              <Stack key={l.id} direction="row" alignItems="center" spacing={1}
                sx={{ py: 1.1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                <Box sx={{ width: 10, height: 10, borderRadius: '50%', flex: '0 0 10px', bgcolor: l.color || 'grey.400' }} />
                <Typography noWrap sx={{ fontSize: 15, flex: 1, minWidth: 0, textTransform: 'capitalize' }}>{String(l.nombre || '').toLowerCase()}</Typography>
                <Typography sx={{ fontSize: 12, color: 'text.disabled', fontWeight: 700 }}>
                  {l.tipo === 'base' ? 'base' : `${l.tipo === 'descuento' ? '−' : '+'}${l.valor} %`}
                </Typography>
                <Typography sx={{ fontSize: 16, fontWeight: 700, minWidth: 96, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {`$ ${Math.round(v).toLocaleString('es-AR')}`}
                </Typography>
              </Stack>
            ))}
          </Box>
        )}
        <Box sx={tarjeta}>
          <Typography sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary', mb: 0.25 }}>Datos</Typography>
          {fila('Agrupación', d.agrupacion)}
          {fila('Rubro', d.rubro)}
          {tipo === 'articulo' ? fila('Subrubro', d.subrubro) : fila('Unidad', d.unidad)}
          {fila('Cód. del POS', codPos ? String(codPos) : null)}
          {fila('Cód. Lazarillo', codigoLazarilloMostrar ? String(codigoLazarilloMostrar) : null)}
          {nombreOrig && String(nombreOrig).trim() !== String(d.nombre ?? '').trim() ? fila('Nombre en el POS', nombreOrig) : null}
        </Box>
        {String(d.descripcion ?? '').trim() && (
          <Box sx={tarjeta}>
            <Typography sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary', mb: 0.5 }}>Descripción para el menú</Typography>
            <Typography sx={{ fontSize: 15, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{d.descripcion}</Typography>
          </Box>
        )}
      </Stack>
    );
  }

  const Envoltorio = embebido ? EnvoltorioFicha : Dialog;
  const propsEnvoltorio = embebido ? {} : {
    open: !!open, onClose: cerrar, maxWidth: 'md', fullWidth: true,
    PaperProps: { sx: { borderRadius: 2, overflow: 'visible' } },
  };

  return (
    <Envoltorio {...propsEnvoltorio}>
      {!embebido && (<>

      {/* ───────── encabezado: navegación, posición y buscador ─────────
          Mismo estilo y lugar que el header de RecetaModal: flecha
          anterior a la izquierda del nombre, flecha siguiente a la
          derecha, colores del negocio (no el tema genérico de MUI). */}
      <Stack direction="row" alignItems="center" spacing={2}
        sx={{ bgcolor: PRIMARY, color: ON_PRIMARY, px: 3, py: 1.5, borderRadius: '8px 8px 0 0', gap: 2 }}>

        <Stack direction="row" alignItems="flex-start" spacing={1.5}>
          <IconButton size="small" sx={{ p: 0.25, mt: '-2px', color: 'inherit', opacity: i > 0 ? 1 : 0.3 }}
            disabled={i <= 0} title="Anterior (←)" onClick={() => irA(i - 1)}>
            <KeyboardArrowLeftIcon />
          </IconButton>

          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
              {cfg.titulo}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>
              #{item.id ?? item.codigo}{item.rubro ? ` · ${item.rubro}` : ''}
            </Typography>
          </Box>

          <IconButton size="small" sx={{ p: 0.25, mt: '-2px', color: 'inherit', opacity: i < lista.length - 1 ? 1 : 0.3 }}
            disabled={i >= lista.length - 1} title="Siguiente (→)" onClick={() => irA(i + 1)}>
            <KeyboardArrowRightIcon />
          </IconButton>
        </Stack>

        <Box sx={{ flex: 1 }} />

        <Box ref={lupaRef} sx={{ position: 'relative' }}>
          <IconButton size="small" onClick={() => setBuscando((b) => !b)} title="Buscar" sx={{ color: 'inherit' }}>
            <SearchIcon fontSize="small" />
          </IconButton>
          <Popper open={buscando} anchorEl={lupaRef.current} placement="bottom-end" style={{ zIndex: 1400 }}>
            <ClickAwayListener onClickAway={() => setBuscando(false)}>
              <Paper elevation={8} sx={{ mt: 1, width: 350, borderRadius: 1.5, overflow: 'hidden' }}>
                <Box sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <TextField inputRef={qRef} value={q} onChange={(e) => setQ(e.target.value)}
                    size="small" fullWidth placeholder="Buscar por código o nombre…"
                    onKeyDown={(e) => { if (e.key === 'Escape') setBuscando(false); }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Box component="span" sx={{ fontSize: 13, color: 'text.disabled' }}>🔍</Box>
                          </InputAdornment>
                        ),
                      },
                    }} />
                </Box>
                <Box sx={{ maxHeight: 250, overflowY: 'auto' }}>
                  {resultados.length === 0 ? (
                    <Typography sx={{ px: 1.6, py: 1.4, fontSize: '0.8rem', color: 'text.secondary' }}>
                      Sin resultados
                    </Typography>
                  ) : resultados.map((r, k) => { const { x, n, fuera } = r; return (
                    <React.Fragment key={x.id ?? x.codigo}>
                    {fuera && !resultados[k - 1]?.fuera && (
                      <Typography sx={{ px: 1.6, py: 0.6, fontSize: '0.66rem', fontWeight: 700,
                        letterSpacing: '.06em', textTransform: 'uppercase', color: 'text.disabled',
                        bgcolor: 'action.hover', borderBottom: '1px solid', borderColor: 'divider' }}>
                        {k === 0 ? 'No está en esta vista · resto del negocio' : 'Resto del negocio'}
                      </Typography>
                    )}
                    <Stack direction="row" spacing={1.2}
                      onClick={() => irAResultado(r)}
                      sx={{
                        px: 1.6, py: 0.9, cursor: 'pointer', borderBottom: '1px solid',
                        borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' },
                        bgcolor: !fuera && n === i ? 'action.selected' : 'transparent',
                      }}>
                      <Typography sx={{ fontSize: '0.76rem', color: 'text.secondary',
                        width: 52, flex: '0 0 52px', fontVariantNumeric: 'tabular-nums' }}>
                        {x.id ?? x.codigo}
                      </Typography>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: '0.82rem' }}>{x.nombre}</Typography>
                        {x.rubro && (
                          <Typography noWrap sx={{ fontSize: '0.68rem', color: 'text.disabled' }}>
                            {x.rubro}
                          </Typography>
                        )}
                      </Box>
                    </Stack>
                    </React.Fragment>
                  ); })}
                </Box>
              </Paper>
            </ClickAwayListener>
          </Popper>
        </Box>

        <IconButton size="small" onClick={cerrar} sx={{ color: 'inherit' }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      </>)}

      {/* ───────── cuerpo ───────── */}
      <DialogContent sx={{ p: 2, ...(embebido ? { flex: 1, overflowY: 'auto' } : {}) }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="stretch">

          {/* foto, como en el modal de receta */}
          <Box sx={{ width: { xs: '100%', sm: tipo === 'articulo' ? 228 : 148 }, flex: { sm: tipo === 'articulo' ? '0 0 228px' : '0 0 148px' } }}>
            {/* Embebido (pestaña FICHA): la foto es la del encabezado del modal, en el mismo lugar que en
                RECETA (Diego 19/11/2026). Acá queda solo el lugar que ocupa al bajar sobre el cuerpo. */}
            {embebido ? <Box sx={{ height: 72 }} /> : (<>
            <Box component="label"
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                gap: .8, height: 148, border: '1px solid', borderColor: 'divider', borderRadius: 2,
                bgcolor: 'action.hover', cursor: 'pointer', overflow: 'hidden',
                '&:hover': { borderColor: 'primary.main' },
              }}>
              <input type="file" accept="image/*" hidden onChange={subirFoto} />
              {d.foto ? (
                <Box component="img" src={d.foto} alt=""
                  sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <>
                  <Box component="span" sx={{ fontSize: 26, color: 'text.disabled', lineHeight: 1 }}>🖼</Box>
                  <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{cfg.foto}</Typography>
                </>
              )}
            </Box>
            <Typography sx={{ fontSize: '0.65rem', color: 'text.disabled', textAlign: 'center', mt: .7 }}>
              {d.foto ? 'Tocá para cambiarla' : 'Tocá para agregar foto'}
            </Typography>
            </>)}

            {/* Precios por lista, debajo de la foto. Solo en artículo:
                un insumo tiene un precio de referencia y nada más.
                Puramente informativo — muestra cómo queda el precio en cada
                lista configurada, para comparar; no se edita ninguna acá. */}
            {tipo === 'articulo' && listas.length > 0 && (
              <Box sx={{ mt: 1.6, border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                <Typography sx={{
                  bgcolor: 'action.hover', px: 1.2, py: .7, fontSize: '0.55rem', fontWeight: 800,
                  letterSpacing: '.06em', color: 'text.disabled',
                  borderBottom: '1px solid', borderColor: 'divider',
                }}>
                  PRECIOS POR LISTA
                </Typography>

                {listas.map((l) => {
                  const esBase = l.tipo === 'base';
                  const v = precioDe(l);
                  return (
                    <Stack key={l.id} direction="row" alignItems="center" spacing={.8}
                      sx={{ px: 1.1, py: .6, borderBottom: '1px solid', borderColor: 'divider' }}>

                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', flex: '0 0 9px',
                        bgcolor: l.color || 'grey.400' }} />

                      <Typography noWrap sx={{ fontSize: '0.6rem', color: 'text.secondary', flex: 1, minWidth: 0 }}>
                        {l.nombre}
                      </Typography>

                      <Typography sx={{
                        fontSize: '0.56rem', fontWeight: 700, flex: '0 0 auto', color: 'text.disabled',
                      }}>
                        {esBase ? 'base' : `${l.tipo === 'descuento' ? '−' : '+'}${l.valor}%`}
                      </Typography>

                      <Stack direction="row" alignItems="center" spacing={.5}
                        sx={{
                          width: 94, flex: '0 0 94px', border: '1px dashed', borderColor: 'divider',
                          borderRadius: 1, px: .8, py: .45, bgcolor: 'action.hover',
                        }}>
                        <Typography sx={{ fontSize: '0.62rem', color: 'text.disabled' }}>$</Typography>
                        <Typography sx={{
                          flex: 1, textAlign: 'right', fontSize: '0.74rem', color: 'text.secondary',
                          fontVariantNumeric: 'tabular-nums',
                        }}>
                          {v == null ? '—' : Math.round(v).toLocaleString('es-AR')}
                        </Typography>
                      </Stack>
                    </Stack>
                  );
                })}

                <Typography sx={{
                  px: 1.1, py: .8, fontSize: '0.55rem', color: 'text.disabled',
                  lineHeight: 1.45, bgcolor: 'action.hover',
                }}>
                  {conNuevoPrecio
                    ? 'Con el nuevo precio de la tabla. Solo para comparar: el precio se edita desde la tabla, no acá.'
                    : 'Solo para comparar — el precio se edita desde la tabla, no acá.'}
                </Typography>
              </Box>
            )}
          </Box>

          {/* campos */}
          <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>

            <Stack direction="row" alignItems="center" spacing={1}
              sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2,
                px: 1.4, py: .7, bgcolor: 'action.hover' }}>
              <Checkbox size="small" sx={{ p: .4 }} />
              <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>{cfg.tomar}</Typography>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.4}>
              {/* Primero el código del POS, después el de Lazarillo (Diego 19/11/2026). Un artículo que vino
                  del POS lleva el mismo código en los dos; el del POS queda vacío solo en lo creado en Lazarillo. */}
              {!esManual && (
                <TextField label="Cód. del POS" size="small" disabled
                  value={item.codigo_maxi ?? item.codigoMaxi ?? (tipo === 'articulo' ? codigoPosCorto : '') ?? ''} sx={{ width: { sm: 140 }, flexShrink: 0 }} />
              )}
              {esManual && tipo === 'articulo' && (
                <CodigoPos key={item?.id} value={d.codigoPos ?? ''} onChange={(v) => set('codigoPos', v)}
                  nombreDelPos={d.nombreDelPos ?? null} onNombrePos={setNomPosElegido}
                  onNombreDelPos={(v) => set('nombreDelPos', v)} />
              )}
              <TextField label="Cód. Lazarillo" size="small" disabled
                value={codigoLazarilloMostrar} sx={{ width: { sm: 140 }, flexShrink: 0 }} />
              <TextField label="Nombre original" size="small" disabled fullWidth
                value={nombrePos ?? item.nombreOriginal ?? item.nombre ?? ''} />
            </Stack>
            {!esManual && tipo === 'articulo' && vinculo && !consultaCelular && (
              <VinculoPos key={item?.id} posId={item.id} vinculo={vinculo} onHecho={onVinculoCambiado} />
            )}
            {esManual && tipo === 'articulo' && d.codigoPos && (
              <PreguntaNombrePos nomPos={nomPosElegido} nombreLz={d.nombre}
                nombreDelPos={d.nombreDelPos ?? null} onNombreDelPos={(v) => set('nombreDelPos', v)} />
            )}

            <TextField label="Nombre *" size="small" fullWidth autoFocus
              value={d.nombre ?? ''} onChange={(e) => set('nombre', e.target.value)}
              error={vacio(d.nombre)}
              helperText={vacio(d.nombre) ? 'El nombre no puede quedar vacío' : ' '} />

            <SelectorBuscable
              label="Agrupación" value={d.agrupacion} opciones={agrupaciones}
              onChange={(v) => set('agrupacion', v)}
              onCrear={(nombre) => { if (nombre) set('agrupacion', nombre); onCrearAgrupacion?.(nombre); }}
              textoCrear="Crear agrupación nueva…" />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.4}>
              <SelectorBuscable
                label="Rubro" requerido value={d.rubro} opciones={rubroNombres}
                onChange={setRubro}
                onCrear={(nombre) => { if (nombre) setRubro(nombre); onCrearRubro?.(nombre); }}
                textoCrear="Crear rubro nuevo…" />

              {tipo === 'articulo' ? (
                <SelectorBuscable
                  label="Subrubro" value={d.subrubro} opciones={subrubrosDelRubro}
                  onChange={(v) => set('subrubro', v)}
                  onCrear={(nombre) => { if (nombre) set('subrubro', nombre); onCrearSubrubro?.(nombre); }}
                  textoCrear="Crear subrubro nuevo…" />
              ) : (
                <SelectorBuscable
                  label="Unidad" requerido value={d.unidad} opciones={unidades}
                  onChange={(v) => set('unidad', v)}
                  ancho="150px" />
              )}
            </Stack>

            {tipo === 'articulo' ? (
              <Stack spacing={1.4} sx={{ flex: 1 }}>
                {/* Un artículo manual no sincroniza desde Maxi ni tiene listas
                    de precio derivadas armadas todavía — a diferencia del
                    bloque de "Precios por lista" (solo lectura, pensado para
                    comparar contra la tabla), acá se edita directo. */}
                {esManual && (
                  <TextField
                    label="Precio" size="small"
                    value={d.precioBase ?? ''} onChange={(e) => set('precioBase', e.target.value)}
                    sx={{ width: { xs: '100%', sm: 240 } }}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
                )}
                {/* crece hasta emparejar el alto de la columna de la foto, así las
                   dos terminan a la misma altura y no queda un hueco al costado */}
                <TextField
                  label="Descripción para el menú" size="small" fullWidth multiline minRows={3}
                  placeholder="Cómo se describe el producto en la carta…"
                  value={d.descripcion ?? ''} onChange={(e) => set('descripcion', e.target.value)}
                  // De dónde sale lo que se ve: la de MaxiRest (viene sola) o la
                  // propia de Lazarillo (la que se escribió acá). La propia no
                  // la pisa el sync; se puede volver a la de MaxiRest.
                  helperText={item?.descripcion_original ? (
                    String(d.descripcion ?? '').trim() === String(item.descripcion_original).trim()
                      ? 'Tomada de MaxiRest. Si la cambiás, queda la tuya.'
                      : (
                        <span>
                          Descripción propia.{' '}
                          <span role="button" tabIndex={0}
                            style={{ color: PRIMARY, cursor: 'pointer', textDecoration: 'underline' }}
                            onClick={() => set('descripcion', item.descripcion_original)}>
                            Volver a la de MaxiRest
                          </span>
                        </span>
                      )
                  ) : undefined}
                  sx={{
                    flex: 1,
                    '& .MuiInputBase-root': { height: '100%', alignItems: 'flex-start' },
                    '& textarea': { height: '100% !important', overflow: 'auto !important' },
                  }} />
              </Stack>
            ) : (
              <Stack direction="row" spacing={1.4}>
                <TextField
                  label="Precio de referencia" size="small"
                  value={d.precio ?? ''} onChange={(e) => set('precio', e.target.value)}
                  sx={{ width: { xs: '100%', sm: 240 } }}
                  slotProps={{ input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
              </Stack>
            )}
          </Stack>
        </Stack>
      </DialogContent>

      {/* Pestaña FICHA: sin pie propio — los botones van en el pie del modal, el mismo de RECETA
          (Diego 19/11/2026); se manejan con onEstado. */}
      {embebido ? null : (<>
      <Divider />
      <Stack direction="row" alignItems="center" spacing={1.6} sx={{ px: 2, py: 1.4, flexShrink: 0 }}>
        {onBorrar && (
          <Button size="small" color="error" startIcon={<DeleteOutlineIcon fontSize="small" />}
            onClick={() => onBorrar(item.id ?? item.codigo)}>
            Borrar
          </Button>
        )}
        <Box sx={{ flex: 1 }} />
        {embebido ? (
          <Button size="small" onClick={descartar} disabled={!sucio} sx={{ color: 'text.secondary', minHeight: { xs: 44, sm: 0 } }}>DESCARTAR</Button>
        ) : (
          <Button size="small" onClick={cerrar} sx={{ color: 'text.secondary' }}>CANCELAR</Button>
        )}
        <Button size="small" variant="contained" onClick={guardar} disabled={faltan || !sucio}
          sx={{ whiteSpace: 'nowrap', minHeight: embebido ? { xs: 44, sm: 0 } : undefined }}>
          GUARDAR<Box component="span" sx={{ display: embebido ? { xs: 'none', sm: 'inline' } : 'inline' }}>&nbsp;CAMBIOS</Box>
        </Button>
      </Stack>
      </>)}
    </Envoltorio>
  );
}

// Sin Dialog: ocupa el cuerpo del modal del artículo, con el pie abajo.
function EnvoltorioFicha({ children }) {
  return <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>{children}</Box>;
}
