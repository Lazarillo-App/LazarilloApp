// src/componentes/ARevisarPanel.jsx
// Panel lateral de «A revisar» (Diego 30/11/2026, #167): artículos con la receta o el costo
// sospechoso. Se calcula solo (no se arma a mano): cuando se corrige la receta o el precio, sale de acá.
import { MOTIVOS_A_REVISAR } from '@/utils/articuloGruposEspeciales';

const fmtM = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e6) return `$ ${(v / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;
  return `$ ${Math.round(v).toLocaleString('es-AR')}`;
};

export default function ARevisarPanel({ datos }) {
  if (!datos) return null;
  const { n, porMotivo = {}, montoSinCosto, pctSinCosto } = datos;
  const fila = (valor, texto, color) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '3px 0' }}>
      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: color || '#0f172a', minWidth: 40, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{valor}</span>
      <span style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: 1.3 }}>{texto}</span>
    </div>
  );
  return (
    <div style={{ padding: '2px 4px 8px' }}>
      <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: 6, lineHeight: 1.4 }}>
        Artículos con la receta o el costo para revisar. Se arma solo: cuando corregís la receta o el precio, sale de la lista.
      </div>
      {!n ? (
        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Nada para revisar. 👌</div>
      ) : (
        <>
          {porMotivo.sinVentas > 0 && fila(porMotivo.sinVentas, `${MOTIVOS_A_REVISAR.sinVentas.toLowerCase()}: para discontinuar`, '#64748b')}
          {porMotivo.supera > 0 && fila(porMotivo.supera, MOTIVOS_A_REVISAR.supera.toLowerCase(), '#d64545')}
          {porMotivo.alto > 0 && fila(porMotivo.alto, MOTIVOS_A_REVISAR.alto.toLowerCase(), '#c2410c')}
          {porMotivo.sinCosto > 0 && fila(porMotivo.sinCosto, 'venden en el período y no tienen costo')}
          {montoSinCosto > 0 && fila(fmtM(montoSinCosto), `vendido sin costo (${Math.round(pctSinCosto || 0)} % del ingreso)`)}
          <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: 6, lineHeight: 1.4 }}>
            Tocá el artículo para abrir su receta. Si el costo es más alto que el precio, casi siempre es
            una cantidad o una unidad mal cargada en la receta.
          </div>
        </>
      )}
    </div>
  );
}
