// Pestaña Ventas de la web: arriba de la tabla por mes, el mismo detalle de ventas del celular
// (Diego 17/12/2026, mockup «Ventas en la web»): Día | Mes, tickets, cubiertos, por ticket (que se abre
// por concepto de venta), la tira de días, turnos y Servicio · Cobro · Rubro · Mozo · Revisar.
import { useState } from 'react';
import { Box } from '@mui/material';
import { DetalleVentas } from './movil/detalle-ventas';
import { useLugaresVentas } from '@/gestion/ventasWeb';

const mesHoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export default function VentasDetalleWeb() {
  const sel = useLugaresVentas();
  const [periodo, setPeriodo] = useState(() => ({ modo: 'mes', dia: null, mes: mesHoy() }));
  if (!sel.length) return null;
  return (
    <Box sx={{ mb: 2, maxWidth: 760, '& > div': { mt: 0, bgcolor: 'background.paper' } }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
        <Box component="b" sx={{ fontSize: 15 }}>Detalle de ventas</Box>
        <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>lo mismo que ves en el celular</Box>
      </Box>
      <DetalleVentas key={sel.map((s) => s.pdvId).join(',')} sel={sel} periodo={periodo} setPeriodo={setPeriodo} />
    </Box>
  );
}
