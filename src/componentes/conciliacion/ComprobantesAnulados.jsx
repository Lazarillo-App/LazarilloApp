// ComprobantesAnulados — lista de comprobantes de venta anulados en Lazarillo, con «Deshacer»
// (Diego 15/12/2026: «deberían quedar agrupados en algún lado para poder revertir»).
// La usan Conciliación (arriba de la conciliación) y el Detalle de ventas del Panel.
import React from 'react';

const pesos = (n) => '$ ' + (Number(n) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ddmmaaaa = (d) => `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}/${String(d).slice(0, 4)}`;

export default function ComprobantesAnulados({ filas, onDeshacer, deshaciendo = null, vacio = 'No hay comprobantes anulados en este período.' }) {
  if (!filas?.length) return <div style={{ fontSize: 13, color: '#8a93a3', padding: '10px 2px', fontFamily: "'Archivo',sans-serif" }}>{vacio}</div>;
  return (
    <div style={{ background: '#fff', border: '1px solid #e6e9ef', borderRadius: 12, padding: '2px 14px' }}>
      {filas.map((a, i) => (
        <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: i ? '1px solid #f0f2f6' : 'none', flexWrap: 'wrap', fontFamily: "'Archivo',sans-serif" }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, color: '#15213E' }}>
              {a.comprobante} <span style={{ color: '#8a93a3', fontWeight: 600 }}>· {ddmmaaaa(a.fecha)}{a.sucursalNombre ? ' · ' + a.sucursalNombre : ''}</span>
            </div>
            <div style={{ fontSize: 12, color: '#5a6478' }}>{[a.motivo, a.creado_nombre].filter(Boolean).join(' · ')}</div>
          </div>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, color: '#8a93a3', textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{pesos(a.importe)}</div>
          <button type="button" onClick={() => onDeshacer(a)} disabled={deshaciendo === a.id}
            style={{ minHeight: 36, padding: '0 14px', borderRadius: 18, border: '1px solid #5BC2EA', background: '#5BC2EA14', color: '#2492C8', fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}>
            {deshaciendo === a.id ? 'Deshaciendo…' : 'Deshacer'}
          </button>
        </div>
      ))}
    </div>
  );
}
