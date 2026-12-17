// src/componentes/ConsumoPorRecetaModal.jsx
// Detalle de «Según recetas» de un insumo en «A revisar» (Diego 17/12/2026: «poder apretar en donde dice
// según recetas y que me diga cuántos usó en cada receta, como para encontrar las fallas, porque hay
// algunos que son muy desproporcionados»).
//
// Lo arma el servidor (GET …/gestion/insumos/consumo/:id/recetas) con las mismas ventas, salidas,
// recetas y ventana del insumo que la fila: la suma de la columna «Total» da el «Según recetas».
// De mayor a menor, así arriba queda la receta que más pesa. «Por unidad» es lo que la receta dice
// que lleva un plato, en la unidad de compra del insumo: ahí se ve una cantidad mal cargada.
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog, DialogTitle, DialogContent, IconButton, Box, CircularProgress,
  Table, TableHead, TableRow, TableCell, TableBody,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { BASE } from '@/servicios/apiBase';
import useCelular from '@/componentes/base/useCelular';

const UNIDADES = { k: 'kg', kg: 'kg', l: 'l', lt: 'l', u: 'u', m: 'm', g: 'g', gr: 'g' };
const unidadDe = (u0) => { const u = String(u0 || '').trim().toLowerCase(); return UNIDADES[u] || u; };
const fechaCorta = (iso) => { const [, m, d] = String(iso || '').split('-'); return d ? `${d}/${m}` : ''; };
const fmt = (v, u, dec = 2) => {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const n = Number(v);
  const d = Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 1 : dec;
  return `${n.toLocaleString('es-AR', { maximumFractionDigits: d })}${u ? ` ${u}` : ''}`;
};
const fmtU = (v) => Number(v || 0).toLocaleString('es-AR', { maximumFractionDigits: 1 });

export default function ConsumoPorRecetaModal({ open, onClose, businessId, insumo, consumo, hasta, onAbrirReceta = null }) {
  const celular = useCelular();
  const insumoId = Number(insumo?.id);
  const { data, isLoading, error } = useQuery({
    enabled: !!open && !!businessId && Number.isFinite(insumoId),
    queryKey: ['insumoConsumoRecetas', businessId, insumoId, hasta || null],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const q = hasta ? `?hasta=${encodeURIComponent(hasta)}` : '';
      const r = await fetch(`${BASE}/businesses/${businessId}/gestion/insumos/consumo/${insumoId}/recetas${q}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}`, 'X-Business-Id': String(businessId) },
      });
      if (!r.ok) throw new Error(`consumo por receta ${r.status}`);
      return r.json();
    },
  });

  const fila = data?.fila || consumo || null;
  const u = unidadDe(data?.insumo?.unidad || fila?.unidad || insumo?.unidad_med);
  const recetas = data?.recetas || [];
  const eq = data?.insumo?.equivalencia?.en_unidad > 0 ? data.insumo.equivalencia : null;
  const cuentan = recetas.filter((r) => (r.vendidas || 0) + (r.salidas || 0) > 0);
  const soloSinPrecio = recetas.filter((r) => !((r.vendidas || 0) + (r.salidas || 0) > 0) && r.sin_precio > 0);
  const maxPct = Math.max(1, ...cuentan.map((r) => Math.abs(r.pct || 0)));
  const pct = Number(fila?.diferencia_pct || 0);

  const celda = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', py: 0.75, px: 1 };

  return (
    <Dialog open={!!open} onClose={onClose} fullScreen={celular} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pr: 6, pb: 1 }}>
        <Box sx={{ fontWeight: 700, color: '#15213E' }}>{insumo?.nombre || data?.insumo?.nombre} · según recetas</Box>
        {fila && (
          <Box sx={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 400, mt: 0.25 }}>
            {fila.ciclo ? `Se compra ${fila.ciclo}` : ''}{fila.desde ? ` · del ${fechaCorta(fila.desde)} al ${fechaCorta(fila.hasta)}` : ''}
          </Box>
        )}
        <IconButton onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }} aria-label="Cerrar"><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 0 }}>
        {fila && (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
            {[
              ['Comprado', fmt(fila.comprado, u)],
              ['Según recetas', fmt(fila.segun_recetas, u)],
              ['Diferencia', `${pct > 0 ? '+' : '−'}${Math.abs(Math.round(pct)).toLocaleString('es-AR')} %`],
            ].map(([t, v], i) => (
              <Box key={t} sx={{ flex: '1 1 120px', px: 1.5, py: 1, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                <Box sx={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '.04em' }}>{t}</Box>
                <Box sx={{ fontWeight: 700, fontSize: '1.05rem', color: i === 2 ? (pct > 0 ? '#c2410c' : '#2563eb') : '#15213E' }}>{v}</Box>
              </Box>
            ))}
          </Box>
        )}

        {isLoading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 4, justifyContent: 'center', color: '#64748b' }}>
            <CircularProgress size={20} /> Calculando receta por receta…
          </Box>
        )}
        {error && <Box sx={{ py: 3, color: '#b91c1c' }}>No pude traer el detalle. Probá de nuevo en un rato.</Box>}

        {!isLoading && !error && data && (
          <>
            {cuentan.length === 0 ? (
              <Box sx={{ py: 3, color: '#64748b' }}>Ninguna receta usó este insumo en el período.</Box>
            ) : (
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ '& th': { fontSize: '0.72rem', color: 'var(--on-primary, #fff)', textTransform: 'uppercase', letterSpacing: '.03em' } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ px: 1 }}>Receta</TableCell>
                      <TableCell align="right" sx={{ px: 1 }} title="Unidades vendidas + salidas de stock sin venta, en el período del insumo">Vendidos</TableCell>
                      <TableCell align="right" sx={{ px: 1 }} title="Cuánto de este insumo lleva un plato según su receta, con desperdicio y mermas, en la unidad de compra">Por unidad</TableCell>
                      <TableCell align="right" sx={{ px: 1 }} title="Vendidos × por unidad">Total</TableCell>
                      <TableCell sx={{ px: 1, width: celular ? 64 : 120 }}>% del total</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {cuentan.map((r) => (
                      <TableRow key={r.article_id} hover>
                        <TableCell sx={{ px: 1, py: 0.75, minWidth: 140 }}>
                          {/* Tocar el nombre abre la receta para corregirla; al guardarla se recalcula este
                              detalle y la fila de «A revisar» (Diego 17/12/2026). */}
                          <Box
                            onClick={onAbrirReceta ? () => onAbrirReceta(r) : undefined}
                            role={onAbrirReceta ? 'button' : undefined}
                            title={onAbrirReceta ? 'Abrir la receta' : undefined}
                            sx={{
                              fontWeight: 600, color: '#15213E', lineHeight: 1.25,
                              ...(onAbrirReceta && { cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }),
                            }}
                          >{r.nombre}</Box>
                          {r.via?.length > 0 && (
                            <Box sx={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: 1.3 }}>
                              vía {r.via.map((v) => `${v.camino.join(' › ')}${r.via.length > 1 ? ` (${fmt(v.por_unidad, u, 3)})` : ''}`).join(' · ')}
                            </Box>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={celda}>
                          {fmtU(r.vendidas)}
                          {r.salidas > 0 && <Box component="span" sx={{ display: 'block', fontSize: '0.7rem', color: '#94a3b8' }}>{fmtU(r.vendidas)} + {fmtU(r.salidas)} salidas</Box>}
                        </TableCell>
                        <TableCell align="right" sx={celda}>
                          {fmt(r.por_unidad, u, 3)}
                          {/* Traducido a la equivalencia del insumo: 0,071 u de pan = 1 rodaja (Diego 17/12/2026). */}
                          {eq && r.por_unidad != null && (
                            <Box component="span" sx={{ display: 'block', fontSize: '0.7rem', color: '#94a3b8' }}>
                              ≈ {fmtU(r.por_unidad / eq.en_unidad)} {eq.nombre.toLowerCase()}
                            </Box>
                          )}
                        </TableCell>
                        <TableCell align="right" sx={{ ...celda, fontWeight: 700, color: (r.unidades || 0) < 0 ? '#2563eb' : '#15213E' }}>{fmt(r.unidades, u)}</TableCell>
                        <TableCell sx={{ px: 1, py: 0.75 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            {!celular && (
                              <Box sx={{ flex: 1, height: 6, borderRadius: 3, bgcolor: '#f1f5f9', overflow: 'hidden' }}>
                                <Box sx={{ width: `${Math.min(100, (Math.abs(r.pct || 0) / maxPct) * 100)}%`, height: '100%', bgcolor: (r.pct || 0) < 0 ? '#93c5fd' : '#f59e0b' }} />
                              </Box>
                            )}
                            <Box sx={{ fontSize: '0.78rem', color: '#475569', fontVariantNumeric: 'tabular-nums', minWidth: 34, textAlign: 'right' }}>
                              {Math.round(r.pct || 0).toLocaleString('es-AR')} %
                            </Box>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell sx={{ px: 1, fontWeight: 700 }} colSpan={3}>Total según recetas</TableCell>
                      <TableCell align="right" sx={{ ...celda, fontWeight: 700 }}>{fmt(data.suma_unidades, u)}</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableBody>
                </Table>
              </Box>
            )}
            {soloSinPrecio.length > 0 && (
              <Box sx={{ mt: 1.5, fontSize: '0.78rem', color: '#64748b', lineHeight: 1.5 }}>
                <b>Adicionados sin precio (no suman):</b>{' '}
                {soloSinPrecio.slice(0, 8).map((r) => `${r.nombre} ${fmtU(r.sin_precio)} u`).join(' · ')}
                {soloSinPrecio.length > 8 ? ` · y ${soloSinPrecio.length - 8} más` : ''}
              </Box>
            )}
            <Box sx={{ mt: 1.5, fontSize: '0.75rem', color: '#94a3b8', lineHeight: 1.5 }}>
              Si una receta pesa más de lo esperable, mirá su «Por unidad»: es lo que la receta dice que lleva un plato
              (con desperdicio y mermas), y ahí suele estar la cantidad o la unidad mal cargada.
            </Box>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
