// src/componentes/base/ListaCelular.jsx
// Lista de 3 columnas para el celular (Diego 20/11/2026: «más simple, 3 columnas con nombre, costo y %,
// y un selector que cambie a precio»). La usan Artículos e Insumos; cada página decide qué va en cada
// columna, esto decide cómo se ve:
//   · selector (segmentado) que elige qué muestra la columna del medio;
//   · encabezado: NOMBRE · <columna del medio> · <columna %>;
//   · filas de 56px: nombre (2 renglones como mucho, con un subtítulo gris), valor y % con una
//     línea chica debajo (objetivo, «del rubro»…). Tocar la fila abre el detalle (onClick de la fila).
// Props:
//   modos: [{ id, label }], modo, onModo
//   columnas: { medio: 'COSTO', pct: 'COSTO %' }
//   filas: [{ key, nombre, sub?, medio, pct, pctSub?, pctColor?, onClick?, onDeslizar? }]
//   arriba?: nodo encima del selector (filtros)   ·   pie?: nodo al final   ·   vacio?: texto
//   deslizar?: { texto: 'Discontinuar', color: '#dc2626', ayuda?: 'línea gris arriba de la lista' }
//     Con onDeslizar en la fila, deslizarla a la derecha o a la izquierda (más de UMBRAL px) la ejecuta
//     (Diego 14/12/2026: «mover a la derecha o izquierda lo discontinúa»). Sin confirmación: la página
//     muestra «Deshacer».
import React, { createContext, useContext, useRef, useState } from 'react';

const UMBRAL = 84;
// La página puede darle a todas las listas de adentro la acción de deslizar, sin pasarla fila por fila:
// { onDeslizar(key, nombre), texto, color, ayuda }. Lo usa Artículos (Diego 14/12/2026).
export const DeslizarCelular = createContext(null);

const C = { txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.08)', celeste: '#2492C8' };

function Fila({ f, deslizar, children, estilo }) {
  const [dx, setDx] = useState(0);
  const ini = useRef(null);
  const movio = useRef(false);
  const puede = !!f.onDeslizar;
  const soltar = () => {
    const d = dx;
    ini.current = null;
    setDx(0);
    if (Math.abs(d) >= UMBRAL) f.onDeslizar?.();
  };
  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderBottom: estilo.borderBottom }}>
      {dx !== 0 && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 18px',
          justifyContent: dx < 0 ? 'flex-end' : 'flex-start', background: deslizar?.color || '#dc2626',
          color: '#fff', fontWeight: 700, fontSize: 14, opacity: Math.abs(dx) >= UMBRAL ? 1 : 0.55,
        }}>{deslizar?.texto || 'Quitar'}</div>
      )}
      <div role={f.onClick ? 'button' : undefined} tabIndex={f.onClick ? 0 : undefined}
        onClick={(e) => { if (movio.current) { movio.current = false; e.preventDefault(); return; } f.onClick?.(e); }}
        onKeyDown={(e) => { if (f.onClick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f.onClick(); } }}
        onPointerDown={(e) => { if (!puede) return; ini.current = { x: e.clientX, y: e.clientY, horizontal: null }; movio.current = false; }}
        onPointerMove={(e) => {
          const st = ini.current; if (!st) return;
          const mx = e.clientX - st.x, my = e.clientY - st.y;
          if (st.horizontal == null) {
            if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
            st.horizontal = Math.abs(mx) > Math.abs(my);
            if (st.horizontal) { movio.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ } }
          }
          if (st.horizontal) setDx(Math.max(-160, Math.min(160, mx)));
        }}
        onPointerUp={() => { if (ini.current?.horizontal) soltar(); else ini.current = null; }}
        onPointerCancel={() => { ini.current = null; setDx(0); }}
        style={{
          ...estilo, borderBottom: 0, position: 'relative', background: '#fff', touchAction: puede ? 'pan-y' : undefined,
          transform: dx ? `translateX(${dx}px)` : undefined, transition: ini.current?.horizontal ? 'none' : 'transform .18s ease',
        }}>
        {children}
      </div>
    </div>
  );
}

export default function ListaCelular({ modos = [], modo, onModo, columnas = {}, filas: filasProp = [], arriba, pie, vacio = 'No hay nada para mostrar.', deslizar: deslizarProp = null }) {
  const ctx = useContext(DeslizarCelular);
  const deslizar = deslizarProp || ctx;
  const filas = ctx?.onDeslizar
    ? filasProp.map((f) => (f.onDeslizar ? f : { ...f, onDeslizar: () => ctx.onDeslizar(f.key, f.nombre) }))
    : filasProp;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '10px 10px 88px', minWidth: 0 }}>
      {arriba}
      {modos.length > 1 && (
        <div role="tablist" style={{ display: 'flex', background: '#e8eef1', borderRadius: 12, padding: 3 }}>
          {modos.map((m) => {
            const on = m.id === modo;
            return (
              <button key={m.id} type="button" role="tab" aria-selected={on} onClick={() => onModo?.(m.id)}
                style={{
                  flex: 1, height: 38, border: 0, borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 600,
                  background: on ? '#fff' : 'transparent', color: on ? C.celeste : C.txt2,
                  boxShadow: on ? '0 1px 2px rgba(0,0,0,.12)' : 'none',
                }}>
                {m.label}
              </button>
            );
          })}
        </div>
      )}
      {deslizar?.ayuda && filas.some((f) => f.onDeslizar) && (
        <div style={{ fontSize: 11, color: C.txt3, padding: '0 4px' }}>{deslizar.ayuda}</div>
      )}
      <div style={{ background: '#fff', borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.line}` }}>
        <div style={{
          display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 96px 68px', alignItems: 'center', padding: '0 12px',
          height: 32, fontSize: 10, fontWeight: 800, letterSpacing: '.05em', color: C.txt3, background: '#fafcfd',
          borderBottom: `1px solid ${C.line}`,
        }}>
          <div>NOMBRE</div>
          <div style={{ textAlign: 'right' }}>{columnas.medio}</div>
          <div style={{ textAlign: 'right' }}>{columnas.pct}</div>
        </div>
        {filas.length === 0 && <div style={{ padding: 16, fontSize: 13, color: C.txt3, textAlign: 'center' }}>{vacio}</div>}
        {filas.map((f) => (
          <Fila key={f.key} f={f} deslizar={deslizar}
            estilo={{
              display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 96px 68px', alignItems: 'center', padding: '0 12px',
              minHeight: 56, borderBottom: `1px solid ${C.line}`, cursor: f.onClick ? 'pointer' : 'default',
            }}>
            <div style={{ minWidth: 0, paddingRight: 6 }}>
              <div style={{
                fontSize: 13, fontWeight: 600, lineHeight: 1.2, color: C.txt, overflow: 'hidden',
                display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
              }}>{f.nombre}</div>
              {f.sub && <div style={{ fontSize: 11, color: C.txt3, marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.sub}</div>}
            </div>
            {/* Sin valor («—»): gris y fino, para que no parezca un dato (Diego 30/11/2026). */}
            <div style={{ textAlign: 'right', fontSize: 13, color: f.medio === '—' ? C.txt3 : C.txt, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{f.medio}</div>
            <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              <div style={{ fontSize: f.pct === '—' ? 13 : 14, fontWeight: f.pct === '—' ? 400 : 800, color: f.pct === '—' ? C.txt3 : (f.pctColor || C.txt), fontVariantNumeric: 'tabular-nums' }}>{f.pct}</div>
              {f.pctSub && <div style={{ fontSize: 10, fontWeight: 600, color: C.txt3 }}>{f.pctSub}</div>}
            </div>
          </Fila>
        ))}
      </div>
      {pie}
    </div>
  );
}
