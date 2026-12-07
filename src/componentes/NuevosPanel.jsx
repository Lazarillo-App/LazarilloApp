// src/componentes/NuevosPanel.jsx
// Panel lateral de «Nuevos» (Diego 07/12/2026): los últimos artículos dados de alta. Se arma solo; no
// cuenta la carga inicial (los días con 50 altas o más: la primera sincronización con el POS o una
// importación). Sirve para ver qué falta completar de lo último que se creó.
export default function NuevosPanel({ datos }) {
  if (!datos) return null;
  const { n, sinReceta } = datos;
  const fila = (valor, texto, color) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, padding: '3px 0' }}>
      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: color || '#0f172a', minWidth: 40, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{valor}</span>
      <span style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: 1.3 }}>{texto}</span>
    </div>
  );
  return (
    <div style={{ padding: '2px 4px 8px' }}>
      <div style={{ fontSize: '0.72rem', color: '#64748b', marginBottom: 6, lineHeight: 1.4 }}>
        Los últimos {n || 10} artículos dados de alta, del más nuevo al más viejo. Se arma solo; la carga inicial no cuenta.
      </div>
      {!n ? (
        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Todavía no hay artículos nuevos.</div>
      ) : (
        <>
          {fila(n, n === 1 ? 'artículo nuevo' : 'artículos nuevos')}
          {sinReceta > 0 && fila(sinReceta, 'todavía sin receta', '#c2410c')}
          <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: 6, lineHeight: 1.4 }}>
            Tocá el artículo para abrir su receta.
          </div>
        </>
      )}
    </div>
  );
}
