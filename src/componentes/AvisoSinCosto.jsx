// src/componentes/AvisoSinCosto.jsx
// Por qué la tabla de artículos no tiene costos (Diego 19/11/2026 y 30/11/2026, cuenta de Renato:
// recetas armadas, pero ningún insumo con precio porque todavía no cargó compras ni está integrado).
// Aparece solo si en la vista hay recetas que dan $ 0; dice cuántas y cómo se resuelve. Lo usan la
// tabla de la compu y la lista del celular.
import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function AvisoSinCosto({ sinCosto = 0, total = 0, compacto = false }) {
  const navigate = useNavigate();
  if (!(sinCosto > 0)) return null;
  const todos = sinCosto >= total && total > 0;
  return (
    <div style={{
      display: 'flex', alignItems: compacto ? 'stretch' : 'center', flexDirection: compacto ? 'column' : 'row',
      gap: compacto ? 8 : 12, padding: compacto ? '10px 12px' : '8px 14px', borderRadius: 10,
      background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: compacto ? 13 : 13.5, lineHeight: 1.35,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{todos ? 'Tus recetas todavía no tienen costo' : `${sinCosto} receta${sinCosto === 1 ? '' : 's'} sin costo`}</b>
        {todos ? '' : ` de ${total} en esta vista`}.
        {' '}Usan insumos sin precio: se completa solo al cargar tus compras, o ponele el costo a cada insumo
        (también desde la receta, tocando su $/u).
      </div>
      <button type="button" onClick={() => navigate('/insumos')}
        style={{
          flexShrink: 0, height: compacto ? 44 : 32, padding: '0 14px', borderRadius: 8, cursor: 'pointer',
          border: '1px solid #f59e0b', background: '#fff', color: '#92400e', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap',
        }}>
        Cargar costos de insumos ›
      </button>
    </div>
  );
}
