// src/componentes/RecetaModal/RecetaConsultaCelular.jsx
//
// Receta en el celular: consulta (Diego 20/11/2026). Se cambian solo comensales, cantidades y, desde el
// 01/12/2026, se agregan o quitan ingredientes; el resto, en la compu.
// Arriba lo que sirve para decidir (precio, costo, % costo, lo que queda y el precio para llegar al
// objetivo); abajo los ingredientes en tarjetas, con cuánto pesa cada uno en el costo. Sin campos ni
// Guardar/Borrar: para editar, la receta se abre en la compu. Los números llegan calculados del modal
// (index.jsx), con la misma lógica que la vista de escritorio (calcCosto).
import { useRef, useState } from 'react';
import { Box, Typography, IconButton, CircularProgress, TextField } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { PRIMARY, ON_PRIMARY } from './helpers';
import { showConfirm } from '@/servicios/appConfirm';
import { codigoPosArticulo } from '@/utils/codigoArticulo';

// Negativos con menos adelante: «−$ 435» (regla Importes).
const pesos = (v, d = 2) => `${Number(v) < 0 ? '−' : ''}$ ${Math.abs(Number(v || 0)).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const pct = (v) => `${Number(v || 0).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const cant = (v) => Number(v || 0).toLocaleString('es-AR', { maximumFractionDigits: 3 });
const NUM = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

// Tarjeta de ingrediente que se desliza con el dedo (Diego 02/12/2026): hacia la IZQUIERDA la quita (con
// confirmación) y hacia la DERECHA abre la cantidad. Mientras se arrastra se ve debajo qué va a pasar; si no
// se pasa el umbral, vuelve a su lugar. Pointer events (mouse y touch) y touch-action pan-y: el scroll
// vertical de la lista sigue andando.
const UMBRAL = 84;
function FilaDeslizable({ children, onQuitar, onEditar, onClick }) {
  const [dx, setDx] = useState(0);
  const ini = useRef(null);          // { x, y, horizontal }
  const movio = useRef(false);
  const fin = async () => {
    const d = dx;
    ini.current = null;
    setDx(0);
    if (d <= -UMBRAL && onQuitar) await onQuitar();
    else if (d >= UMBRAL && onEditar) onEditar();
  };
  const tope = (v) => Math.max(onQuitar ? -140 : 0, Math.min(onEditar ? 140 : 0, v));
  return (
    <Box sx={{ position: 'relative', mb: 1, borderRadius: 2.5, overflow: 'hidden' }}>
      {dx !== 0 && (
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', px: 2.25,
          justifyContent: dx < 0 ? 'flex-end' : 'flex-start', bgcolor: dx < 0 ? '#dc2626' : '#2492C8', color: '#fff', fontWeight: 700, fontSize: 14,
          opacity: Math.abs(dx) >= UMBRAL ? 1 : 0.55, transition: 'opacity .12s' }}>
          {dx < 0 ? 'Quitar' : 'Cantidad'}
        </Box>
      )}
      <Box role={onClick ? 'button' : undefined}
        onClick={(e) => { if (movio.current) { movio.current = false; e.preventDefault(); return; } onClick?.(e); }}
        onPointerDown={(e) => { if (!onQuitar && !onEditar) return; ini.current = { x: e.clientX, y: e.clientY, horizontal: null }; movio.current = false; }}
        onPointerMove={(e) => {
          const st = ini.current; if (!st) return;
          const mx = e.clientX - st.x, my = e.clientY - st.y;
          if (st.horizontal == null) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
            st.horizontal = Math.abs(mx) > Math.abs(my);
            if (st.horizontal) { movio.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ } }
          }
          if (st.horizontal) setDx(tope(mx));
        }}
        onPointerUp={() => { if (ini.current?.horizontal) fin(); else ini.current = null; }}
        onPointerCancel={() => { ini.current = null; setDx(0); }}
        sx={{ position: 'relative', bgcolor: '#fff', px: 1.75, py: 1.5, boxShadow: '0 1px 2px rgba(15,23,42,.06)', touchAction: 'pan-y',
          transform: `translateX(${dx}px)`, transition: ini.current?.horizontal ? 'none' : 'transform .18s ease',
          cursor: onClick ? 'pointer' : 'default', '&:active': onClick && dx === 0 ? { bgcolor: '#f1f5f9' } : {} }}>
        {children}
      </Box>
    </Box>
  );
}

function Kpi({ titulo, valor, color }) {
  return (
    <Box sx={{ bgcolor: '#f8fafc', borderRadius: 2, p: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>{titulo}</Typography>
      <Typography sx={{ fontSize: 15, fontWeight: 700, color: color || 'text.primary', ...NUM, overflow: 'hidden', textOverflow: 'ellipsis' }}>{valor}</Typography>
    </Box>
  );
}

export default function RecetaConsultaCelular({
  tipo = 'RECETA', id, nombre, loading,
  items = [], costoTotal = 0, costoPorcion = 0,
  precioActual = 0, pctCostoActual = null, pctObjetivo = 0, precioObjetivo = 0,
  promo = false, ventaSinPromo = 0, comensales = 1, comensalesSugerido = false,
  // Lo único que se edita en el celular (Diego 30/11/2026): para cuántos comensales es el plato.
  onComensales = null,
  // Elaborado (Diego 30/11/2026): { costoLote, porUnidad, rinde, unidad } — sin precio de venta.
  elaborado = null,
  // Cuerpo propio (ej. las compras de un insumo): reemplaza el resumen y los ingredientes.
  cuerpo = null, pie = 'Desde el celu cambiás comensales e ingredientes; el resto, en la compu.',
  // Agregar un ingrediente (Diego 01/12/2026): abre el buscador del celular. null = no se puede.
  onAgregar = null,
  canNavigate = { prev: false, next: false }, onNavigate, onClose,
  conFicha = false, onFicha, onReceta, tabActiva = 'receta',
}) {
  const nCom = Math.min(10, Math.max(1, Number(comensales) || 1));
  // Te queda por comensal (Diego 20/11/2026): la ganancia se mide por comensal, no por plato.
  const queda = precioActual > 0 ? (precioActual - costoPorcion) / nCom : null;
  const pasado = pctCostoActual != null && pctObjetivo > 0 && pctCostoActual > pctObjetivo + 0.05;
  const diferencia = precioObjetivo > 0 && precioActual > 0 ? precioObjetivo - precioActual : 0;
  const lista = items.filter((it) => it.nombre || it.costo > 0);
  // Cantidad de un ingrediente: lo único de la receta que se corrige desde el celular (Diego 30/11/2026).
  const [editando, setEditando] = useState(null);   // { key, val }
  const guardarCantidad = (it) => {
    const raw = String(editando?.val ?? '').trim();
    const n = Number(raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw);
    if (n > 0) it.onCantidad?.(n);
    setEditando(null);
  };

  const botonAgregar = onAgregar ? (
    <Box component="button" type="button" onClick={onAgregar}
      sx={{ width: '100%', height: 48, mt: 1.5, border: '1.5px dashed #5BC2EA', borderRadius: 2.5, bgcolor: 'rgba(91,194,234,.06)',
        color: '#2492C8', font: 'inherit', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
      + Agregar ingrediente
    </Box>
  ) : null;

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', bgcolor: '#f4f6f8' }}>
      {/* Encabezado chico: 56 px, como el header del celular */}
      <Box sx={{ bgcolor: PRIMARY, color: ON_PRIMARY, flexShrink: 0 }}>
        <Box sx={{ height: 56, display: 'flex', alignItems: 'center', px: 0.5 }}>
          <IconButton onClick={onClose} sx={{ color: 'inherit', width: 44, height: 44 }} aria-label="Cerrar"><CloseIcon /></IconButton>
          <IconButton disabled={!canNavigate?.prev || !onNavigate} onClick={() => onNavigate?.('prev')}
            sx={{ color: 'inherit', width: 44, height: 44, '&.Mui-disabled': { color: 'inherit', opacity: 0.3 } }} aria-label="Anterior"><ChevronLeftIcon /></IconButton>
          <Box sx={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
            <Typography sx={{ fontSize: 11, opacity: 0.75, letterSpacing: '.06em', lineHeight: 1.2 }}>{`${tipo}${id != null ? ` · #${tipo === 'INSUMO' ? id : codigoPosArticulo(id)}` : ''}`}</Typography>
            <Typography sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nombre || 'Sin nombre'}</Typography>
          </Box>
          <IconButton disabled={!canNavigate?.next || !onNavigate} onClick={() => onNavigate?.('next')}
            sx={{ color: 'inherit', width: 44, height: 44, '&.Mui-disabled': { color: 'inherit', opacity: 0.3 } }} aria-label="Siguiente"><ChevronRightIcon /></IconButton>
          <Box sx={{ width: 44 }} />
        </Box>
        {conFicha && (
          <Box sx={{ display: 'flex', gap: 0.75, px: 2, pb: 1.25 }}>
            {[['ficha', 'FICHA'], ['receta', 'RECETA']].map(([k, l]) => (
              <Box key={k} component="button" type="button" onClick={k === tabActiva ? undefined : (k === 'ficha' ? onFicha : onReceta)}
                sx={{ flex: 1, height: 36, border: 0, borderRadius: 2, font: 'inherit', fontWeight: 700, fontSize: 13, letterSpacing: '.05em',
                  cursor: k === tabActiva ? 'default' : 'pointer',
                  bgcolor: k === tabActiva ? '#fff' : 'rgba(255,255,255,.14)', color: k === tabActiva ? '#15213E' : 'inherit' }}>
                {l}
              </Box>
            ))}
          </Box>
        )}
      </Box>

      {/* Cuerpo */}
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, py: 1.75 }}>
        {cuerpo ? cuerpo : loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
        ) : !lista.length ? (
          <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 2.5, textAlign: 'center' }}>
            <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Todavía no tiene receta</Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {onAgregar ? 'Agregá los ingredientes y acá ves cuánto te cuesta.' : 'Se arma desde la compu: ahí cargás los ingredientes y acá ves cuánto te cuesta.'}
            </Typography>
            {botonAgregar}
          </Box>
        ) : (<>
          {elaborado ? (
            <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 1.75, boxShadow: '0 1px 3px rgba(15,23,42,.08)' }}>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>{`Costo por ${elaborado.unidad}`}</Typography>
              <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15, ...NUM }}>{pesos(elaborado.porUnidad)}</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1.5 }}>
                <Kpi titulo="Costo del lote" valor={pesos(elaborado.costoLote, 0)} />
                <Kpi titulo="Rinde" valor={`${cant(elaborado.rinde)} ${elaborado.rinde === 1 ? elaborado.unidad : elaborado.unidad.replace(/ón$/, 'ones').replace(/^(media )porciónes$/, '$1porciones').replace(/(unidad)$/, '$1es').replace(/(litro|kilo)$/, '$1s')}`} />
              </Box>
            </Box>
          ) : (
          <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 1.75, boxShadow: '0 1px 3px rgba(15,23,42,.08)' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>{onComensales ? 'Precio actual' : `Precio actual · para ${nCom} comensal${nCom > 1 ? 'es' : ''}`}</Typography>
                <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15, ...NUM }}>{precioActual > 0 ? pesos(precioActual) : 'Sin precio'}</Typography>
              </Box>
              {promo && ventaSinPromo > 0 && (
                <Box sx={{ textAlign: 'right' }}>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>Sin promo</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.secondary', textDecoration: 'line-through', ...NUM }}>{pesos(ventaSinPromo)}</Typography>
                </Box>
              )}
            </Box>
            {onComensales && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.25 }}>
                <Typography sx={{ fontSize: 13, color: 'text.secondary', fontWeight: 600, flex: 1 }}>
                  Para cuántos comensales
                  {comensalesSugerido && <Box component="span" sx={{ display: 'block', fontSize: 12, fontWeight: 500, fontStyle: 'italic' }}>Sugerido por el precio: corregilo si rinde otra cantidad</Box>}
                </Typography>
                {[['−', -1], [null, 0], ['+', 1]].map(([t, d]) => d === 0 ? (
                  <Typography key="n" sx={{ minWidth: 28, textAlign: 'center', fontSize: 18, fontWeight: 700, ...NUM }}>{nCom}</Typography>
                ) : (
                  <Box key={t} component="button" type="button" aria-label={d < 0 ? 'Menos comensales' : 'Más comensales'}
                    disabled={(d < 0 && nCom <= 1) || (d > 0 && nCom >= 10)}
                    onClick={() => onComensales(Math.min(10, Math.max(1, nCom + d)))}
                    sx={{ width: 44, height: 44, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: '#fff',
                      font: 'inherit', fontSize: 22, fontWeight: 700, color: 'text.primary', cursor: 'pointer',
                      '&:disabled': { opacity: 0.35, cursor: 'default' } }}>
                    {t}
                  </Box>
                ))}
              </Box>
            )}
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1, mt: 1.5 }}>
              <Kpi titulo="Costo" valor={pesos(costoPorcion, 0)} />
              <Kpi titulo="% costo" valor={pctCostoActual != null ? pct(pctCostoActual) : '—'} color={pasado ? '#dc2626' : pctCostoActual != null ? '#15803d' : undefined} />
              <Kpi titulo={nCom > 1 ? 'Por comensal' : 'Te queda'} valor={queda != null ? pesos(queda, 0) : '—'} color={queda != null ? (queda >= 0 ? '#15803d' : '#dc2626') : undefined} />
            </Box>
            {pctObjetivo > 0 && precioObjetivo > 0 && (
              <Box sx={{ mt: 1.25, fontSize: 13, lineHeight: 1.35, borderRadius: 2, px: 1.25, py: 1,
                bgcolor: pasado ? '#fff7ed' : '#f0fdf4', color: pasado ? '#9a3412' : '#166534' }}>
                {pasado
                  ? <>Objetivo {pct(pctObjetivo)}: para llegar, el precio sería <b style={NUM}>{pesos(precioObjetivo, 0)}</b>{diferencia > 0 ? ` (+${pesos(diferencia, 0)})` : ''}.</>
                  : <>Dentro del objetivo ({pct(pctObjetivo)}).</>}
              </Box>
            )}
          </Box>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2.25, mb: 1, px: 0.25 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700 }}>{`Ingredientes (${lista.length})`}</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>% del costo</Typography>
          </Box>
          {lista.some((it) => it.onQuitar || it.onCantidad) && (
            <Typography sx={{ fontSize: 12, color: 'text.disabled', mt: -0.5, mb: 1, px: 0.25 }}>
              {lista.some((it) => it.onQuitar) ? 'Deslizá un ingrediente: ← lo quitás · → cambiás la cantidad' : 'Deslizá un ingrediente → para cambiar la cantidad'}
            </Typography>
          )}
          {lista.map((it, i) => {
            const share = costoTotal > 0 ? (it.costo / costoTotal) * 100 : 0;
            return (
              <FilaDeslizable key={it.key ?? i} onClick={it.onClick}
                onQuitar={it.onQuitar ? async () => {
                  if (await showConfirm(`¿Quitar ${it.nombre || 'este ingrediente'} de la receta?`, { danger: true, confirmText: 'Quitar' })) it.onQuitar();
                } : null}
                onEditar={it.onCantidad ? () => setEditando({ key: it.key ?? i, val: String(it.cantidad ?? '').replace('.', ',') }) : null}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{it.nombre || 'Sin nombre'}</Typography>
                    <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25 }}>
                      {it.onCantidad ? (
                        <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); setEditando({ key: it.key ?? i, val: String(it.cantidad ?? '').replace('.', ',') }); }}
                          sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, bgcolor: '#f8fafc', font: 'inherit', fontSize: 12.5,
                            fontWeight: 700, color: 'text.primary', px: 0.75, py: '1px', mr: 0.5, cursor: 'pointer' }}>
                          {`${cant(it.cantidad)} ${it.unidad || ''} ✎`}
                        </Box>
                      ) : `${cant(it.cantidad)} ${it.unidad || ''}`}
                      {` · ${share > 0 && share < 1 ? '< 1' : Math.round(share)} %`}
                      {it.destino && <Box component="span" sx={{ color: '#2492C8', fontWeight: 600 }}>{it.destino === 'receta' ? ' · ver receta ›' : ' · ver compras ›'}</Box>}
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 700, ...NUM }}>{pesos(it.costo)}</Typography>
                    {it.sinPromo > 0 && (
                      <Typography sx={{ fontSize: 12, color: '#7c3aed', ...NUM }}>{`sin promo ${pesos(it.sinPromo, 0)}`}</Typography>
                    )}
                  </Box>
                </Box>
                {editando && editando.key === (it.key ?? i) && (
                  <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1 }}>
                    <TextField autoFocus fullWidth size="small" value={editando.val} label="Cantidad"
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setEditando({ ...editando, val: e.target.value.replace(/[^0-9.,]/g, '') })}
                      onKeyDown={(e) => { if (e.key === 'Enter') guardarCantidad(it); if (e.key === 'Escape') setEditando(null); }}
                      inputProps={{ inputMode: 'decimal', style: { textAlign: 'right' } }}
                      InputProps={{ endAdornment: <Typography sx={{ fontSize: 13, color: 'text.secondary', ml: 0.5 }}>{it.unidad || ''}</Typography> }}
                      sx={{ '& .MuiOutlinedInput-root': { height: 44 } }} />
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 1 }}>
                      {it.onQuitar && (
                        <Box component="button" type="button" onClick={() => { setEditando(null); it.onQuitar(); }}
                          sx={{ height: 44, px: 1, border: 0, bgcolor: 'transparent', color: '#dc2626', font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                          Quitar
                        </Box>
                      )}
                      <Box sx={{ flex: 1 }} />
                      <Box component="button" type="button" onClick={() => setEditando(null)}
                        sx={{ height: 44, px: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: '#fff', font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
                        Cancelar
                      </Box>
                      <Box component="button" type="button" onClick={() => guardarCantidad(it)}
                        sx={{ height: 44, px: 1.75, border: 0, borderRadius: 2, bgcolor: PRIMARY, color: ON_PRIMARY, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                        Guardar
                      </Box>
                    </Box>
                  </Box>
                )}
                <Box sx={{ height: 5, bgcolor: '#eef2f6', borderRadius: 1, mt: 1.1, overflow: 'hidden' }}>
                  <Box sx={{ height: '100%', width: `${Math.min(100, Math.max(0, share))}%`, bgcolor: '#5BC2EA' }} />
                </Box>
              </FilaDeslizable>
            );
          })}
          {botonAgregar}
        </>)}
      </Box>

      {/* Pie fijo: solo consulta */}
      <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1.25, px: 2, pt: 1.25,
        pb: 'calc(14px + env(safe-area-inset-bottom))', bgcolor: '#fff', borderTop: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ flex: 1, fontSize: 12, color: 'text.secondary', lineHeight: 1.3 }}>
          {pie}
        </Typography>
        <Box component="button" type="button" onClick={onClose}
          sx={{ height: 44, px: 2.75, border: 0, borderRadius: 2, bgcolor: PRIMARY, color: ON_PRIMARY, font: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
          Cerrar
        </Box>
      </Box>
    </Box>
  );
}
