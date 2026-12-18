// src/componentes/gestion/RegistrosDuplicados.jsx
// Registros duplicados (Diego 18/12/2026: «el estado de resultado debería tener un sector que diga
// registros duplicados»). Una factura con el mismo número, la misma fecha y el mismo total cargada a
// dos proveedores suma una sola vez: cuenta la copia del proveedor de código más bajo y las demás se
// listan acá, con su importe en el mes, para que se vea qué quedó afuera. No se borra nada cargado.
// La regla vive en el back (services/gestion/dashboard/duplicados.js).
import React from 'react';
import { Box, TableRow, TableCell, Tooltip } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useQuery } from '@tanstack/react-query';
import { GestionAPI } from '@/servicios/apiGestion';
import { usePanelGestion } from '@/gestion/panelContext';
import { fmtARS, fechaCorta, normalize } from '@/gestion/formato';
import { sxStickyNombre, sxNum, sxClic } from '@/gestion/estilos';
import { SectionDivider } from './piezasPivot';

const claveSucursal = (s) => (s === undefined ? 'todas' : s ?? 'principal');

// «A002203755773» → «A 0022-03755773». Si no tiene esa forma, tal cual.
function formatoComprobante(c) {
  const m = /^([A-Z]+)\s*(\d{4,5})(\d{8})$/.exec(String(c ?? '').trim());
  return m ? `${m[1]} ${m[2]}-${m[3]}` : String(c ?? '');
}

function useDuplicados() {
  const { businessId, year, sucursal } = usePanelGestion();
  return useQuery({
    queryKey: ['gestionDuplicados', businessId, year, claveSucursal(sucursal)],
    queryFn: () => GestionAPI.duplicados({ year, sucursal }),
    enabled: !!businessId && !!year,
    staleTime: 2 * 60_000,
    retry: false,
  });
}

export default function RegistrosDuplicados({ months, colSpan }) {
  const { abrirDetalle } = usePanelGestion();
  const { data } = useDuplicados();
  const grupos = (data?.grupos ?? []).filter((g) => months.includes(g.mes));
  if (!grupos.length) return null;

  return (
    <>
      <SectionDivider label="Registros duplicados · no suman" icon={ContentCopyIcon} colSpan={colSpan} />
      {grupos.map((g) => {
        const cuenta = g.copias.find((c) => c.cuenta);
        const fuera = g.copias.filter((c) => !c.cuenta);
        const abrir = () => abrirDetalle({ rowId: fuera[0].rowId });
        const explicacion = `Misma factura cargada ${g.copias.length} veces. Cuenta la de ${normalize(cuenta.proveedor)}; ${fuera.map((c) => `la de ${normalize(c.proveedor)}`).join(' y ')} no suma.`;
        return (
          <TableRow key={`${g.comprobante}-${g.fecha}-${g.total}`} hover>
            <TableCell sx={{ ...sxStickyNombre(), px: 2, py: 0.75, fontSize: 12 }}>
              <Tooltip arrow placement="bottom-start" title={explicacion}>
                <Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>{formatoComprobante(g.comprobante)}</Box>
                  <Box component="span" sx={{ color: 'text.secondary' }}>{` · ${fechaCorta(g.fecha)} · ${g.copias.map((c) => normalize(c.proveedor)).join(' / ')}`}</Box>
                  <Box sx={{ fontSize: 11, color: 'text.secondary' }}>{`Cuenta ${normalize(cuenta.proveedor)}; ${fuera.map((c) => normalize(c.proveedor)).join(' y ')} no suma`}</Box>
                </Box>
              </Tooltip>
            </TableCell>
            {months.map((mes) => (
              <TableCell key={mes} {...(mes === g.mes ? { onClick: abrir } : {})}
                sx={{ ...sxNum, px: 1.5, py: 0.75, fontSize: 12, color: 'text.secondary', textDecoration: 'line-through', ...(mes === g.mes ? sxClic : {}) }}>
                {mes === g.mes ? fmtARS(g.excluido) : ''}
              </TableCell>
            ))}
            <TableCell onClick={abrir} sx={{ ...sxNum, px: 2, py: 0.75, fontSize: 12, color: 'text.secondary', textDecoration: 'line-through', ...sxClic }}>{fmtARS(g.excluido)}</TableCell>
            <TableCell />
          </TableRow>
        );
      })}
      <TableRow aria-hidden><TableCell colSpan={colSpan} sx={{ p: 0, height: 12, border: 0 }} /></TableRow>
    </>
  );
}
