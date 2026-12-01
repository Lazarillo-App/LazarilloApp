// src/componentes/mantenimiento/CalendarioSemana.jsx
// Calendario semanal de mantenimiento (domingo a sábado), como el de «Tareas Operativas» de Diego
// (usuaria 01/12/2026): cada día con sus órdenes en cualquier estado y filtro por estado
// (pendiente, hecha, vencida, cancelada). Tocar una abre la orden.
import React, { useEffect, useMemo, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { Boton, Texto } from '@/componentes/produccion/ui';
import { MantenimientoAPI } from '@/servicios/apiMantenimiento';
import { TarjetaOrden } from './Modales';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const ESTADOS = [['pendiente', 'Pendientes'], ['hecha', 'Hechas'], ['vencida', 'Vencidas'], ['cancelada', 'Canceladas']];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const sumar = (s, n) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const domingoDe = (s) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() - d.getDay()); return iso(d); };
const corto = (s) => { const d = new Date(`${s}T12:00:00`); return `${d.getDate()}/${d.getMonth() + 1}`; };

export default function CalendarioSemana({ businessId, hoy, cel, onAbrir, recarga }) {
  const [inicio, setInicio] = useState(() => domingoDe(hoy));
  const [ordenes, setOrdenes] = useState(null);
  const [estados, setEstados] = useState(() => new Set(ESTADOS.map(([k]) => k)));
  const [error, setError] = useState('');
  const fin = sumar(inicio, 6);

  useEffect(() => {
    let vivo = true;
    setOrdenes(null); setError('');
    MantenimientoAPI.ordenesSemana(businessId, inicio, fin)
      .then((r) => { if (vivo) setOrdenes(r.ordenes || []); })
      .catch(() => { if (vivo) setError('No pude leer las órdenes de esa semana.'); });
    return () => { vivo = false; };
  }, [businessId, inicio, fin, recarga]);

  const porDia = useMemo(() => {
    const m = new Map(Array.from({ length: 7 }, (_, i) => [sumar(inicio, i), []]));
    for (const o of ordenes || []) if (m.has(o.fecha) && estados.has(o.estado)) m.get(o.fecha).push(o);
    return m;
  }, [ordenes, estados, inicio]);
  const cuenta = (k) => (ordenes || []).filter((o) => o.estado === k).length;
  const alternar = (k) => setEstados((prev) => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <div style={{ fontFamily: FB }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <Boton chico onClick={() => setInicio((s) => sumar(s, -7))}>‹</Boton>
        <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, minWidth: 150, textAlign: 'center' }}>{corto(inicio)} al {corto(fin)}</span>
        <Boton chico onClick={() => setInicio((s) => sumar(s, 7))}>›</Boton>
        <Boton chico onClick={() => setInicio(domingoDe(hoy))}>Esta semana</Boton>
        <span style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {ESTADOS.map(([k, l]) => (
            <Boton key={k} chico activo={estados.has(k)} onClick={() => alternar(k)}>{l}{ordenes ? ` (${cuenta(k)})` : ''}</Boton>
          ))}
        </div>
      </div>
      {error && <Texto style={{ color: T.bad }}>{error}</Texto>}
      {!ordenes && !error && <Texto sutil>Cargando…</Texto>}
      {ordenes && (
        <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr' : 'repeat(7, minmax(0, 1fr))', gap: 8 }}>
          {[...porDia.entries()].map(([dia, lista], i) => (
            <div key={dia} style={{ background: dia === hoy ? '#EAF6FC' : T.band, border: `1px solid ${dia === hoy ? T.accent : T.border}`, borderRadius: 12, padding: 8, minHeight: cel ? 0 : 140 }}>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 12.5, color: dia === hoy ? T.accentTxt : T.text2, marginBottom: 6 }}>
                {DIAS[i]} {corto(dia)}{dia === hoy ? ' · hoy' : ''}
              </div>
              {lista.length ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {lista.map((o) => <TarjetaOrden key={o.id} o={o} hoy={hoy} onAbrir={onAbrir} />)}
                </div>
              ) : <div style={{ fontSize: 12, color: T.text3 }}>—</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
