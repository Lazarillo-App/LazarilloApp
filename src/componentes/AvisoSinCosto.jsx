// src/componentes/AvisoSinCosto.jsx
// Por qué hay recetas sin costo en la tabla de artículos (Diego 19/11 y 30/11/2026, cuenta de Renato).
// Diego 03/12/2026: «ese cartel no se entiende; la acción me debería llevar a ese insumo o, si es más de
// uno, a un filtro donde estén los que indica». Ahora dice QUÉ insumos no tienen precio y el botón lleva
// a ese insumo (uno) o a Insumos filtrado por ellos (varios). Los insumos vienen del servidor
// (recetas-costos → sinPrecio de cada receta en $ 0). Lo usan la tabla de la compu y la lista del celular.
import React from 'react';
import { useNavigate } from 'react-router-dom';

const nombres = (lista, max) => {
  const n = lista.map((x) => x.nombre);
  if (n.length <= max) return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n[n.length - 1]}` : n[0];
  return `${n.slice(0, max).join(', ')} y ${n.length - max} más`;
};

// receta: { nombre, abrir } cuando hay una sola receta sin costo (si no le falta precio a ningún insumo, el
// problema está en la receta misma —ej. un artículo componente sin costo— y el botón la abre).
export default function AvisoSinCosto({ sinCosto = 0, total = 0, insumos = [], receta = null, compacto = false }) {
  const navigate = useNavigate();
  if (!(sinCosto > 0)) return null;
  const todos = sinCosto >= total && total > 0;
  const n = insumos.length;

  const ir = () => {
    if (n === 0 && receta) { receta.abrir(); return; }
    if (n === 1) {
      const id = insumos[0].insumoId;
      try { sessionStorage.removeItem('filtroInsumos'); sessionStorage.setItem('pendingFocusInsumo', String(id)); } catch { /* */ }
      window.dispatchEvent(new CustomEvent('focus:pendingInsumo', { detail: { id } }));
    } else if (n > 1) {
      try {
        sessionStorage.setItem('filtroInsumos', JSON.stringify({
          ids: insumos.map((x) => x.insumoId),
          titulo: `Sin precio en ${sinCosto} receta${sinCosto === 1 ? '' : 's'}`,
        }));
      } catch { /* */ }
      window.dispatchEvent(new CustomEvent('insumos:filtro'));
    }
    navigate('/insumos');
  };

  const titulo = todos ? 'Tus recetas todavía no tienen costo'
    : `${sinCosto} receta${sinCosto === 1 ? '' : 's'} sin costo`;
  const falta = n === 0 ? (receta ? `Es ${receta.nombre}: tiene un ingrediente sin costo.` : 'Tienen ingredientes sin costo.')
    : n === 1 ? `Le falta el precio a ${insumos[0].nombre}.`
      : `Les falta el precio a ${n} insumos: ${nombres(insumos, 3)}.`;
  const boton = n === 1 ? `Cargar precio de ${insumos[0].nombre} ›`
    : n > 1 ? `Ver los ${n} insumos sin precio ›` : receta ? 'Abrir la receta ›' : 'Ir a Insumos ›';

  return (
    <div style={{
      display: 'flex', alignItems: compacto ? 'stretch' : 'center', flexDirection: compacto ? 'column' : 'row',
      gap: compacto ? 8 : 12, padding: compacto ? '10px 12px' : '8px 14px', borderRadius: 10,
      background: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: compacto ? 13 : 13.5, lineHeight: 1.35,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{titulo}.</b> {falta}
        <div style={{ fontSize: 12, color: '#a16207', marginTop: 2 }}>
          Se completa solo cuando cargás la compra; si no, cargalo a mano.
        </div>
      </div>
      <button type="button" onClick={ir}
        style={{
          flexShrink: 0, minHeight: compacto ? 44 : 32, padding: '4px 14px', borderRadius: 8, cursor: 'pointer',
          border: '1px solid #f59e0b', background: '#fff', color: '#92400e', fontWeight: 700, fontSize: 13,
          whiteSpace: compacto ? 'normal' : 'nowrap', overflowWrap: 'anywhere',
        }}>
        {boton}
      </button>
    </div>
  );
}
