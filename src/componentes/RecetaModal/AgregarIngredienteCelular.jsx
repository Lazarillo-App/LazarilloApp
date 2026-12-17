// src/componentes/RecetaModal/AgregarIngredienteCelular.jsx
//
// Agregar un ingrediente desde el celular (Diego 01/12/2026: «poder agregar o quitar ingredientes en la
// vista mobile»). Pantalla completa en dos pasos: 1) buscar y tocar el insumo (o el artículo, en una
// promo); 2) cantidad y unidad → «Agregar». El ingrediente se arma en index.jsx (onAgregar) con la misma
// cuenta de costo que el buscador de la compu (ItemRow.selectInsumo).
import { useMemo, useState } from 'react';
import { Box, Dialog, IconButton, TextField, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import SearchIcon from '@mui/icons-material/Search';
import { PRIMARY, ON_PRIMARY, canonicalUnit, ordenarInsumosBusqueda, unidadesParaInsumo, unidadesValidasElaborado } from './helpers';
import { codigoPosArticulo } from '@/utils/codigoArticulo';
import { coincidePalabras, palabrasDe } from '@/utils/buscarTexto';

const NUM = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
const pesos = (v) => `$ ${Number(v || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const precioDe = (x) => Number(x.precio_ref) || Number(x.precio_promedio) || Number(x.precio_ultima_compra) || Number(x.precio) || 0;

// Unidades entre las que se puede elegir: las mismas que el desplegable de la compu (helpers). Un elaborado
// que rinde en porciones con peso equivalente se carga por unidad o por peso (Diego 01/12/2026: «debo poder
// por unidad también»); un insumo con envase cargado, por unidad o por su contenido. Sin onzas en el celu.
export function unidadesPara(ins) {
  if (ins._tipo === 'articulo') return ['u'];
  const lista = ins.receta_rend_unidad
    ? unidadesValidasElaborado({ rendimientoPeso: ins.receta_rend_peso, rendimientoUnidad: ins.receta_rend_unidad, unidadPeso: ins.receta_unidad_peso })
    : unidadesParaInsumo(ins);
  const orden = ['u', 'kg', 'gr', 'lt', 'ml'];
  return [...new Set(lista.map((u) => canonicalUnit(u)).filter((u) => orden.includes(u)))].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
}

// Unidad y cantidad con que arranca: la misma regla que la compu (elaborado que rinde en porción con
// peso equivalente → precarga el peso de una porción).
export function unidadInicial(ins) {
  if (ins._tipo === 'articulo') return { unidad: 'u', cantidad: 1 };
  const rendU = canonicalUnit(ins.receta_rend_unidad || '');
  const peso = Number(ins.receta_rend_peso) || 0;
  const uPeso = canonicalUnit(ins.receta_unidad_peso || '');
  if (ins.receta_rend_unidad) {
    if (['kg', 'gr', 'lt', 'ml'].includes(rendU)) return { unidad: rendU, cantidad: 1 };
    if (peso > 0 && uPeso) return { unidad: uPeso, cantidad: peso };
    return { unidad: 'u', cantidad: 1 };
  }
  return { unidad: canonicalUnit(ins.unidad_med || ins.medida || 'u'), cantidad: 1 };
}

export default function AgregarIngredienteCelular({ open, onClose, onAgregar, insumos = [], articulos = [], conArticulos = false, excluirArticuloId, excluirInsumoId = null }) {
  const [q, setQ] = useState('');
  const [elegido, setElegido] = useState(null);   // { ins, unidad, val }
  const [guardando, setGuardando] = useState(false);

  const cerrar = () => { setQ(''); setElegido(null); setGuardando(false); onClose?.(); };

  const resultados = useMemo(() => {
    const t = q.trim().toLowerCase();
    const palabras = palabrasDe(t);   // «pan molde» encuentra «Pan de molde blanco»
    const coincide = (x) => !t
      || coincidePalabras(x.nombre, palabras)
      || String(x.id).includes(t)
      || String(x.codigo_pos || codigoPosArticulo(x.id, x)).includes(t)
      || String(x.codigo_maxi || x.codigo || '').includes(t);
    const arts = conArticulos
      ? (articulos || []).filter((a) => Number(a.id) !== Number(excluirArticuloId) && coincide(a)).slice(0, 30).map((a) => ({ ...a, _tipo: 'articulo' }))
      : [];
    // Un elaborado no puede llevarse a sí mismo.
    const ins = ordenarInsumosBusqueda((insumos || []).filter((i) => (excluirInsumoId == null || String(i.id) !== String(excluirInsumoId)) && coincide(i))).slice(0, 40).map((i) => ({ ...i, _tipo: 'insumo' }));
    return [...arts, ...ins];
  }, [q, insumos, articulos, conArticulos, excluirArticuloId, excluirInsumoId]);

  // Al pasar entre unidad y peso, la cantidad se lleva a la nueva unidad si se puede (1 u de 80 gr ↔ 80 gr);
  // entre kg y gr, igual. Si no hay cómo, queda lo escrito.
  const cambioDeUnidad = (el, u) => {
    const r = String(el.val ?? '').trim();
    const n = Number(r.includes(',') ? r.replace(/\./g, '').replace(',', '.') : r);
    if (!(n > 0) || el.unidad === u) return el.val;
    const G = { gr: 1, kg: 1000, ml: 1, lt: 1000 };
    const peso = Number(el.ins.receta_rend_peso) || 0;
    const uPeso = canonicalUnit(el.ins.receta_unidad_peso || '');
    const aBase = (v, de) => (de === 'u' ? (peso > 0 && G[uPeso] ? v * peso * G[uPeso] : null) : G[de] ? v * G[de] : null);
    const base = aBase(n, el.unidad);
    if (base == null) return el.val;
    const nuevo = u === 'u' ? (peso > 0 && G[uPeso] ? base / (peso * G[uPeso]) : null) : G[u] ? base / G[u] : null;
    if (nuevo == null) return el.val;
    return String(Math.round(nuevo * 1000) / 1000).replace('.', ',');
  };

  const elegir = (ins) => {
    const ini = unidadInicial(ins);
    setElegido({ ins, unidad: ini.unidad, val: String(ini.cantidad).replace('.', ',') });
  };

  const raw = String(elegido?.val ?? '').trim();
  const cantidad = Number(raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw);
  const valida = cantidad > 0;

  const agregar = async () => {
    if (!valida || guardando) return;
    setGuardando(true);
    try { await onAgregar?.({ ins: elegido.ins, cantidad, unidad: elegido.unidad }); cerrar(); }
    finally { setGuardando(false); }
  };

  const opciones = elegido ? unidadesPara(elegido.ins) : [];

  return (
    <Dialog open={!!open} onClose={cerrar} fullScreen>
      <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: '#f4f6f8' }}>
        <Box sx={{ bgcolor: PRIMARY, color: ON_PRIMARY, flexShrink: 0 }}>
          <Box sx={{ height: 56, display: 'flex', alignItems: 'center', px: 0.5 }}>
            {elegido ? (
              <IconButton onClick={() => setElegido(null)} sx={{ color: 'inherit', width: 44, height: 44 }} aria-label="Volver"><ChevronLeftIcon /></IconButton>
            ) : (
              <IconButton onClick={cerrar} sx={{ color: 'inherit', width: 44, height: 44 }} aria-label="Cerrar"><CloseIcon /></IconButton>
            )}
            <Typography sx={{ flex: 1, textAlign: 'center', fontSize: 17, fontWeight: 700 }}>
              {elegido ? 'Cantidad' : 'Agregar ingrediente'}
            </Typography>
            <Box sx={{ width: 44 }} />
          </Box>
          {!elegido && (
            <Box sx={{ px: 2, pb: 1.5 }}>
              <TextField autoFocus fullWidth size="small" placeholder={conArticulos ? 'Buscar artículo o insumo…' : 'Buscar insumo…'}
                value={q} onChange={(e) => setQ(e.target.value)}
                InputProps={{ startAdornment: <SearchIcon sx={{ color: 'text.disabled', mr: 1 }} /> }}
                sx={{ bgcolor: '#fff', borderRadius: 2, '& .MuiOutlinedInput-root': { height: 44, borderRadius: 2 }, '& fieldset': { border: 0 } }} />
            </Box>
          )}
        </Box>

        {!elegido ? (
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, py: 1.5 }}>
            {!resultados.length ? (
              <Typography sx={{ textAlign: 'center', color: 'text.secondary', fontSize: 14, py: 4 }}>
                {q.trim() ? 'No encontramos nada con ese nombre.' : 'Todavía no hay insumos cargados.'}
              </Typography>
            ) : resultados.map((x) => {
              const esArt = x._tipo === 'articulo';
              const p = esArt ? (Number(x.costoTotal) || 0) : precioDe(x);
              const u = esArt ? 'u' : unidadInicial(x).unidad;
              return (
                <Box key={`${x._tipo}-${x.id}`} component="button" type="button" onClick={() => elegir(x)}
                  sx={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 1.5, textAlign: 'left', font: 'inherit',
                    bgcolor: '#fff', border: 0, borderRadius: 2.5, px: 1.75, py: 1, mb: 0.75, cursor: 'pointer',
                    boxShadow: '0 1px 2px rgba(15,23,42,.06)', '&:active': { bgcolor: '#f1f5f9' } }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{x.nombre || 'Sin nombre'}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      {esArt ? `Artículo · #${codigoPosArticulo(x.id, x)}` : `Insumo${x.codigo_maxi ? ` · #${x.codigo_maxi}` : ''}${x.fecha_ultima_compra ? '' : ' · sin compras'}`}
                    </Typography>
                  </Box>
                  {p > 0 && (
                    <Typography sx={{ fontSize: 13, color: 'text.secondary', ...NUM }}>{`${pesos(p)} / ${u}`}</Typography>
                  )}
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, py: 2 }}>
            <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 2, boxShadow: '0 1px 3px rgba(15,23,42,.08)' }}>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>
                {elegido.ins._tipo === 'articulo' ? 'Artículo' : 'Insumo'}
              </Typography>
              <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3, mb: 2, overflowWrap: 'anywhere' }}>{elegido.ins.nombre}</Typography>
              <TextField autoFocus fullWidth label="Cantidad" value={elegido.val}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setElegido({ ...elegido, val: e.target.value.replace(/[^0-9.,]/g, '') })}
                onKeyDown={(e) => { if (e.key === 'Enter') agregar(); }}
                inputProps={{ inputMode: 'decimal', style: { textAlign: 'right', fontSize: 18 } }}
                InputProps={{ endAdornment: <Typography sx={{ fontSize: 15, color: 'text.secondary', ml: 1 }}>{elegido.unidad}</Typography> }}
                sx={{ '& .MuiOutlinedInput-root': { height: 52 } }} />
              {opciones.length > 1 && (
                <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                  {opciones.map((u) => (
                    <Box key={u} component="button" type="button"
                      onClick={() => setElegido({ ...elegido, unidad: u, val: cambioDeUnidad(elegido, u) })}
                      sx={{ flex: 1, height: 44, borderRadius: 2, font: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer',
                        border: '1px solid', borderColor: elegido.unidad === u ? '#5BC2EA' : 'divider',
                        bgcolor: elegido.unidad === u ? 'rgba(91,194,234,.12)' : '#fff', color: 'text.primary' }}>
                      {u}
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          </Box>
        )}

        {elegido && (
          <Box sx={{ flexShrink: 0, display: 'flex', gap: 1.25, px: 2, pt: 1.25, pb: 'calc(14px + env(safe-area-inset-bottom))',
            bgcolor: '#fff', borderTop: '1px solid', borderColor: 'divider' }}>
            <Box component="button" type="button" onClick={() => setElegido(null)}
              sx={{ height: 48, px: 2.25, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: '#fff', font: 'inherit', fontSize: 14, cursor: 'pointer' }}>
              Cambiar
            </Box>
            <Box component="button" type="button" onClick={agregar} disabled={!valida || guardando}
              sx={{ flex: 1, height: 48, border: 0, borderRadius: 2, bgcolor: PRIMARY, color: ON_PRIMARY, font: 'inherit', fontWeight: 700, fontSize: 15,
                cursor: 'pointer', opacity: !valida || guardando ? 0.5 : 1 }}>
              {guardando ? 'Agregando…' : 'Agregar a la receta'}
            </Box>
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
