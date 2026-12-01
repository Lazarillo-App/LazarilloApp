// src/componentes/RecetaModal/ComprasInsumoCelular.jsx
// Compras de un insumo en el celular, solo consulta (Diego 30/11/2026: «si es un insumo tiene que
// abrir el modal de compras adaptado al celular»). Mismo pedido que la pestaña Compras de la compu
// (TabComprasInsumo: /purchases del insumo en el período), en tarjetas: lo último arriba.
// costoActual={null} oculta «Costo que usan las recetas» (lo usa «Hoy en tu negocio», que no lo tiene).
import { useEffect, useState } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import { BASE } from '@/servicios/apiBase';

const pesos = (v, d = 2) => `$ ${Number(v || 0).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const cant = (v) => Number(v || 0).toLocaleString('es-AR', { maximumFractionDigits: 3 });
const fecha = (f) => { const s = String(f || '').slice(0, 10).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}/${s[0].slice(2)}` : '—'; };
const NUM = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

export default function ComprasInsumoCelular({ insumoId, bizId, rango, unidad = '', costoActual = 0, manualDesde = null }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!insumoId || !bizId || !rango?.from) return undefined;
    let vivo = true;
    setLoading(true);
    (async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${BASE}/purchases?insumo_id=${insumoId}&from=${rango.from}&to=${rango.to}&limit=500`,
          { headers: { Authorization: `Bearer ${token}`, 'X-Business-Id': String(bizId) } });
        const data = await res.json().catch(() => ({}));
        if (vivo) setItems(Array.isArray(data?.data) ? data.data : []);
      } catch { if (vivo) setItems([]); } finally { if (vivo) setLoading(false); }
    })();
    return () => { vivo = false; };
  }, [insumoId, bizId, rango?.from, rango?.to]);

  const u = unidad || 'u';
  const ult = items[0];
  const total = items.reduce((t, x) => t + (Number(x.precio_total) || 0), 0);
  return (
    <>
      <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 1.75, boxShadow: '0 1px 3px rgba(15,23,42,.08)' }}>
        {costoActual !== null && (<>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>Costo que usan las recetas</Typography>
        <Typography sx={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15, ...NUM }}>{costoActual > 0 ? `${pesos(costoActual)} /${u}` : 'Sin precio'}</Typography>
        </>)}
        {manualDesde && <Typography sx={{ fontSize: 12, color: '#b45309', mt: 0.25 }}>{`✎ Cargado a mano el ${fecha(manualDesde)} · lo reemplaza la próxima compra`}</Typography>}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: costoActual !== null ? 1.5 : 0 }}>
          <Box sx={{ bgcolor: '#f8fafc', borderRadius: 2, p: 1 }}>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>Última compra</Typography>
            <Typography sx={{ fontSize: 15, fontWeight: 700, ...NUM }}>{ult ? `${pesos(ult.precio)} /${u}` : '—'}</Typography>
            {ult && <Typography sx={{ fontSize: 11.5, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{`${fecha(ult.fecha)} · ${ult.proveedor_nombre || 'Proveedor'}`}</Typography>}
          </Box>
          <Box sx={{ bgcolor: '#f8fafc', borderRadius: 2, p: 1 }}>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', fontWeight: 600 }}>{`Compras (${items.length})`}</Typography>
            <Typography sx={{ fontSize: 15, fontWeight: 700, ...NUM }}>{pesos(total, 0)}</Typography>
            <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{`${fecha(rango?.from)} al ${fecha(rango?.to)}`}</Typography>
          </Box>
        </Box>
      </Box>

      <Typography sx={{ fontSize: 15, fontWeight: 700, mt: 2.25, mb: 1, px: 0.25 }}>Compras del período</Typography>
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={28} /></Box>
      ) : !items.length ? (
        <Box sx={{ bgcolor: '#fff', borderRadius: 3, p: 2.5, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Sin compras en el período</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Cuando cargues una factura de este insumo aparece acá, y su costo pasa solo a las recetas.</Typography>
        </Box>
      ) : items.map((x) => (
        <Box key={x.id} sx={{ bgcolor: '#fff', borderRadius: 2.5, px: 1.75, py: 1.25, mb: 1, boxShadow: '0 1px 2px rgba(15,23,42,.06)' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.proveedor_nombre || 'Proveedor'}</Typography>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25 }}>
                {`${fecha(x.fecha)} · ${cant(x.cantidad)} ${u}${x.branch_name ? ` · ${x.branch_name}` : ''}`}
              </Typography>
            </Box>
            <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 700, ...NUM }}>{`${pesos(x.precio)} /${u}`}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', ...NUM }}>{`total ${pesos(x.precio_total, 0)}`}</Typography>
            </Box>
          </Box>
        </Box>
      ))}
    </>
  );
}
