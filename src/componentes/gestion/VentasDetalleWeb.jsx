// Pestaña Ventas de la web: arriba de la tabla por mes, el mismo detalle de ventas del celular
// (Diego 17/12/2026, mockup «Ventas en la web»): Día | Mes, tickets, cubiertos, por ticket (que se abre
// por concepto de venta), la tira de días, turnos y Servicio · Cobro · Rubro · Mozo · Revisar.
// A todo el ancho de la pantalla (Diego 17/12/2026). Con el mes en curso muestra la proyección al
// cierre, la misma de la tarjeta y del gráfico (Guía: «Proyección del mes en curso»).
import { useState } from 'react';
import { Box } from '@mui/material';
import { DetalleVentas } from './movil/detalle-ventas';
import { useLugaresVentas } from '@/gestion/ventasWeb';
import { useProyeccionIngresos } from '@/gestion/hooksPanel';

const mesHoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

export default function VentasDetalleWeb() {
  const sel = useLugaresVentas();
  const p = useProyeccionIngresos();
  const [periodo, setPeriodo] = useState(() => ({ modo: 'mes', dia: null, mes: mesHoy() }));
  if (!sel.length) return null;
  const proy = p && p.facturado > 0 && p.proyeccion > 0
    ? { mes: `${p.anio}-${String(p.mes).padStart(2, '0')}`, factor: p.proyeccion / p.facturado } : null;
  return (
    <Box sx={{ mb: 2, '& > div': { mt: 0, bgcolor: 'background.paper' } }}>
      <DetalleVentas key={sel.map((s) => s.pdvId).join(',')} sel={sel} periodo={periodo} setPeriodo={setPeriodo} proy={proy} />
    </Box>
  );
}
