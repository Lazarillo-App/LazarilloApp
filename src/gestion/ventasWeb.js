// Ventas de la web con los mismos datos que el celular (Diego 17/12/2026: «¿por qué no me sumás
// todos estos datos que tengo yo en el teléfono de ventas?»).
// Lugares del Panel en la forma del celular: -negocio = la principal, positivo = una sucursal.
// Con «Todas» van la principal y cada sucursal; /api/m/detalle se pide por lugar y se suma.
import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import { useBranch } from '@/hooks/useBranch';
import { MAIN_BRANCH_ID } from '@/context/BranchContext';
import { usePanelGestion } from '@/gestion/panelContext';
import { lugarDe } from '@/gestion/compat';
import { gestionFetch } from '@/servicios/apiGestion';

export function useLugaresVentas() {
  const { businessId, sucursal } = usePanelGestion();
  const { branches } = useBranch() || {};
  return useMemo(() => {
    if (!businessId) return [];
    if (sucursal !== undefined && sucursal !== null) return [{ pdvId: lugarDe(businessId, sucursal) }];
    const suc = (branches || []).filter((b) => b.id !== MAIN_BRANCH_ID && Number(b.id) > 0).map((b) => ({ pdvId: Number(b.id) }));
    return [{ pdvId: -Number(businessId) }, ...suc];
  }, [businessId, sucursal, branches]);
}

// Tickets y venta de un mes (YYYY-MM) sumando los lugares: para la tarjeta de Ventas.
export function useTicketsMes(mes) {
  const sel = useLugaresVentas();
  const qs = useQueries({
    queries: sel.map((s) => ({
      queryKey: ['m-detalle-ventas', s.pdvId, 'mes', null, mes, null],
      queryFn: async () => { const r = await gestionFetch(`/api/m/detalle?pdvId=${s.pdvId}&mes=${mes}`); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); },
      enabled: !!mes, staleTime: 5 * 60_000, retry: 1,
    })),
  });
  if (!mes || !qs.length || qs.some((q) => q.data === undefined)) return null;
  const ok = qs.map((q) => q.data).filter((d) => d && !d.vacio);
  const tickets = ok.reduce((t, d) => t + (d.tickets || 0), 0);
  const total = ok.reduce((t, d) => t + (d.total || 0), 0);
  return tickets > 0 ? { tickets, total, porTicket: total / tickets } : null;
}
