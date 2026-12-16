// AnularComprobanteModal — anular un comprobante de venta (Diego 15/12/2026, pedido #16 de CONTAINER FC:
// «pasaron 2 veces la misma cancha» → «deberíamos bajarla de la facturación también y de todos lados
// donde ese comprobante impacte»). Muestra qué se baja de cada lado antes de confirmar y pide el motivo.
// El POS no se toca: Lazarillo solo lo deja de contar. Se puede deshacer (Conciliación › Comprobantes anulados).
import React from 'react';
import useCelular from '@/componentes/base/useCelular';
import { VentasAnuladasAPI } from '@/servicios/apiConciliacion';

const T = { tinta: '#15213E', txt2: '#5a6478', txt3: '#8a93a3', line: '#e6e9ef', celeste: '#5BC2EA', red: '#d94f63', fondo: '#f6f8fb' };
const pesos = (n) => '$ ' + (Number(n) || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ddmmaaaa = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '');
const MOTIVOS = ['Cargado dos veces', 'Error de carga', 'No se cobró'];
const ERRORES = {
  comprobante_no_encontrado: 'No encontré ese comprobante en las ventas del Panel para esa fecha.',
  ya_anulado: 'Ese comprobante ya está anulado.',
  falta_motivo: 'Escribí el motivo.',
};

export default function AnularComprobanteModal({ bid, suc, venta, onCerrar, onAnulado }) {
  const cel = useCelular();
  const [det, setDet] = React.useState(null);
  const [error, setError] = React.useState('');
  const [motivo, setMotivo] = React.useState(MOTIVOS[0]);
  const [enviando, setEnviando] = React.useState(false);

  React.useEffect(() => {
    let vivo = true;
    VentasAnuladasAPI.detalle(bid, suc, venta.comp, venta.fecha)
      .then((r) => { if (vivo) setDet(r); })
      .catch(() => { if (vivo) setDet({ venta: null, articulos: { disponible: false, items: [] } }); });
    return () => { vivo = false; };
  }, [bid, suc, venta.comp, venta.fecha]);

  React.useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && !enviando) onCerrar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCerrar, enviando]);

  const importe = det?.venta?.importe ?? venta.imp;
  const items = det?.articulos?.items || [];
  const sinVenta = det && !det.venta;
  const puede = det && !sinVenta && !det.anulado && motivo.trim() && !enviando;

  async function anular() {
    if (!puede) return;
    setEnviando(true); setError('');
    try {
      const r = await VentasAnuladasAPI.anular(bid, suc, { comprobante: venta.comp, fecha: venta.fecha, motivo: motivo.trim() });
      onAnulado(r);
    } catch (e) {
      const cod = e?.data?.error || e?.body?.error || e?.error;
      setError(ERRORES[cod] || 'No se pudo anular. Probá de nuevo.');
      setEnviando(false);
    }
  }

  const fila = (titulo, texto, ok = true) => (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderTop: '1px solid ' + T.line }}>
      <span style={{ flexShrink: 0, width: 20, height: 20, borderRadius: '50%', background: ok ? '#fdecef' : '#f1f3f7', color: ok ? T.red : T.txt3, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, marginTop: 1 }}>{ok ? '−' : '·'}</span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, color: T.tinta }}>{titulo}</div>
        <div style={{ fontSize: 12.5, color: T.txt2, lineHeight: 1.4 }}>{texto}</div>
      </div>
    </div>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Anular comprobante" onMouseDown={(e) => { if (e.target === e.currentTarget && !enviando) onCerrar(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1400, background: 'rgba(21,33,62,.45)', display: 'flex', alignItems: cel ? 'stretch' : 'center', justifyContent: 'center', fontFamily: "'Archivo',sans-serif" }}>
      <div style={{ background: '#fff', width: cel ? '100%' : 480, maxWidth: '100%', maxHeight: cel ? '100%' : '90vh', borderRadius: cel ? 0 : 16, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 48px rgba(21,33,62,.3)' }}>
        <div style={{ padding: '16px 16px 10px', borderBottom: '1px solid ' + T.line }}>
          <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 17, color: T.tinta }}>Anular comprobante</div>
          <div style={{ fontSize: 12.5, color: T.txt2, marginTop: 2 }}>Para un ticket que no existió (cargado dos veces o por error). El POS no se toca.</div>
        </div>
        <div style={{ padding: '12px 16px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, background: T.fondo, borderRadius: 12, padding: '10px 12px' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 14, color: T.tinta }}>{venta.comp}</div>
              <div style={{ fontSize: 12.5, color: T.txt2 }}>{[ddmmaaaa(venta.fecha), venta.hora, venta.mesa && 'mesa ' + venta.mesa, det?.venta?.cobro || venta.cobro].filter(Boolean).join(' · ')}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 16, color: T.tinta, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{pesos(importe)}</div>
              {det?.venta?.cobros?.length > 1 && <div style={{ fontSize: 11.5, color: T.txt3 }}>{det.venta.cobros.length} cobros</div>}
            </div>
          </div>

          {/* Diego 15/12/2026: «al anularlo debería avisarlo»: si el ticket se cobró en varias partes, salen todas. */}
          {det?.venta?.cobros?.length > 1 && !det.anulado && (
            <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, background: '#fff6e5', border: '1px solid #f3d9a4', fontSize: 12.5, color: '#7a5a12', lineHeight: 1.45 }}>
              <b>Este comprobante tiene {det.venta.cobros.length} cobros y se anulan todos:</b>
              {det.venta.cobros.map((c, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 2 }}>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.cobro}</span>
                  <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{pesos(c.importe)}</span>
                </div>
              ))}
            </div>
          )}

          {!det && <div style={{ fontSize: 13, color: T.txt3, padding: '14px 2px' }}>Buscando el comprobante…</div>}
          {sinVenta && <div style={{ fontSize: 13, color: T.red, padding: '12px 2px' }}>{ERRORES.comprobante_no_encontrado}</div>}
          {det?.anulado && <div style={{ fontSize: 13, color: T.red, padding: '12px 2px' }}>{ERRORES.ya_anulado}</div>}

          {det && !sinVenta && !det.anulado && (
            <>
              <div style={{ fontSize: 12, fontWeight: 700, color: T.txt3, textTransform: 'uppercase', letterSpacing: '.4px', margin: '14px 0 2px' }}>Sale de</div>
              {fila('Facturación', <>Panel, Resultados, Detalle de ventas y proyección: <span style={{ whiteSpace: 'nowrap' }}>−{pesos(importe)}</span>, un ticket y sus cubiertos menos.</>)}
              {fila('Conciliación', 'Deja de figurar como venta a conciliar.')}
              {det.articulos?.disponible && items.length
                ? fila('Ventas por artículo', items.map((i) => `${i.cantidad % 1 ? i.cantidad.toLocaleString('es-AR') : i.cantidad} × ${i.nombre}`).join(' · ') + ' (Artículos, food cost, ranking).')
                : fila('Ventas por artículo', 'El detalle de este ticket todavía no llegó del POS: las ventas por artículo no cambian por ahora.', false)}

              <label htmlFor="anular-motivo" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: T.txt3, textTransform: 'uppercase', letterSpacing: '.4px', margin: '14px 0 6px' }}>Motivo</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {MOTIVOS.map((m) => (
                  <button key={m} type="button" onClick={() => setMotivo(m)}
                    style={{ minHeight: 32, padding: '0 12px', borderRadius: 16, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                      border: '1px solid ' + (motivo === m ? T.celeste : T.line), background: motivo === m ? '#5BC2EA1f' : '#fff', color: motivo === m ? '#2492C8' : T.txt2 }}>{m}</button>
                ))}
              </div>
              <input id="anular-motivo" value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: la misma cancha cobrada dos veces"
                style={{ width: '100%', boxSizing: 'border-box', height: 44, borderRadius: 10, border: '1px solid ' + T.line, padding: '0 12px', fontFamily: 'inherit', fontSize: 14, color: T.tinta }} />
              <div style={{ fontSize: 12, color: T.txt3, marginTop: 8, lineHeight: 1.4 }}>Queda en la campanita y se puede deshacer desde «Comprobantes anulados».</div>
            </>
          )}
          {error && <div style={{ fontSize: 13, color: T.red, marginTop: 10 }}>{error}</div>}
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', padding: 16, paddingBottom: cel ? 'calc(16px + env(safe-area-inset-bottom))' : 16, borderTop: '1px solid ' + T.line }}>
          <button type="button" onClick={onCerrar} disabled={enviando}
            style={{ minHeight: 44, padding: '0 18px', borderRadius: 12, border: '1px solid ' + T.line, background: '#fff', color: T.txt2, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 14, cursor: 'pointer', flex: cel ? 1 : 'none' }}>Cancelar</button>
          <button type="button" onClick={anular} disabled={!puede}
            style={{ minHeight: 44, padding: '0 18px', borderRadius: 12, border: 'none', background: puede ? T.red : T.line, color: puede ? '#fff' : T.txt3, fontFamily: "'Sora',sans-serif", fontWeight: 800, fontSize: 14, cursor: puede ? 'pointer' : 'not-allowed', flex: cel ? 1.4 : 'none' }}>
            {enviando ? 'Anulando…' : 'Anular comprobante'}
          </button>
        </div>
      </div>
    </div>
  );
}
