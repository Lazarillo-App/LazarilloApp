// src/componentes/ChipsServicio.jsx
// Filtro de ventas por servicio del POS (Diego 04/12/2026: «poder filtrar las ventas — top 20 o todas —
// por módulo: salón, takeaway, delivery… según el PDV, otros PDV tienen otros servicios»). Las opciones
// salen de los servicios que vendió el negocio en el período (GET /sales/servicios); si el negocio no
// tiene el dato (otro POS, o el kit todavía no lo subió) no se muestra nada.
import React from 'react';

const ACENTOS = { SALON: 'Salón', TAKEAWAY: 'Take away', 'TAKE AWAY': 'Take away', DOMICILIO: 'Domicilio', MOSTRADOR: 'Mostrador' };
export const nombreServicio = (n) => {
  const t = String(n || '').trim();
  if (ACENTOS[t.toUpperCase()]) return ACENTOS[t.toUpperCase()];
  return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Sin servicio';
};

export default function ChipsServicio({ servicios = [], servicio = null, onServicio, celular = false }) {
  if (!servicios || servicios.length < 2) return null;
  const chip = (key, label, activo) => (
    <button key={key} type="button" onClick={() => onServicio?.(key)}
      style={{
        flexShrink: 0, height: celular ? 44 : 30, padding: celular ? '0 14px' : '0 12px', borderRadius: 999,
        border: `1px solid ${activo ? '#2492C8' : '#d5dde5'}`, background: activo ? 'rgba(91,194,234,.14)' : '#fff',
        color: activo ? '#1d6f99' : '#475569', fontWeight: activo ? 700 : 600, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
      }}>
      {label}
    </button>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', padding: celular ? '0 2px' : 0, scrollbarWidth: 'none' }}>
      <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600, flexShrink: 0, marginRight: 2 }}>Ventas de</span>
      {chip(null, 'Todos', !servicio)}
      {servicios.map((s) => chip(s.nombre, nombreServicio(s.nombre), servicio === s.nombre))}
    </div>
  );
}
