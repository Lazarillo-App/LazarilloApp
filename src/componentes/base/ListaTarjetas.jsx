// src/componentes/base/ListaTarjetas.jsx
// Tabla ancha → tarjetas en el celular (regla «Vista celular» de la Guía, Diego 15/11/2026).
// Cada página decide QUÉ muestra cada tarjeta; esto decide CÓMO se acomoda:
//   · arriba: título (y debajo un subtítulo chico) y, a la derecha, una marca (chip, estado);
//   · una fila de hasta 3 datos principales, del mismo ancho;
//   · el resto de los datos aparece al tocar la tarjeta (el detalle al tocar), en dos columnas.
// Props:
//   filas, clave(f) → id único
//   titulo(f), subtitulo(f)?, marca(f)?
//   datos: [{ l: 'Compras', v: (f) => …, color?: (f) => css }]  → los 3 primeros van siempre a la vista
//   pie?: nodo al final de la lista (ej. «Ver 500 más»)
//   vacio?: texto cuando no hay filas
//   alTocar?(f): si la tarjeta no tiene detalle, tocarla hace esto (ej. abrir la edición)
//   deslizar?: { izq?: acción, der?: acción }, acción = { texto, color, puede?(f), hacer(f) } → deslizar
//     la tarjeta hacia ese lado hace la acción (ej. Nómina: izquierda = baja hoy, derecha = No aplica).
//     Debajo se ve el texto; si se suelta antes de casi la mitad, vuelve a su lugar.
//     Solo con el dedo y solo de costado: el scroll vertical sigue igual.
import React, { useRef, useState } from 'react';

const C = { txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)', celeste: '#5BC2EA' };

export default function ListaTarjetas({ filas, clave, titulo, subtitulo, marca, datos = [], pie, vacio = 'No hay nada para mostrar.', alTocar, deslizar }) {
  const [abierta, setAbierta] = useState(null);
  // Deslizar: { id, x0, y0, dx, ancho, de costado (null = todavía no se sabe) }
  const [arrastre, setArrastre] = useState(null);
  const recienDeslizada = useRef(false);
  const accionDe = (lado, f) => {
    const a = deslizar && deslizar[lado];
    return a && (!a.puede || a.puede(f)) ? a : null;
  };
  const empezar = (id, f) => (e) => {
    if (!accionDe('izq', f) && !accionDe('der', f)) return;
    const t = e.touches[0];
    setArrastre({ id, x0: t.clientX, y0: t.clientY, dx: 0, ancho: e.currentTarget.offsetWidth, costado: null });
  };
  const mover = (f) => (e) => {
    if (!arrastre) return;
    const t = e.touches[0];
    const dx = t.clientX - arrastre.x0; const dy = t.clientY - arrastre.y0;
    let costado = arrastre.costado;
    if (costado === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) costado = Math.abs(dx) > Math.abs(dy) * 1.5;
    if (costado === false) { setArrastre(null); return; }
    // solo hacia el lado que tiene acción
    if (costado) setArrastre({ ...arrastre, costado, dx: dx < 0 ? (accionDe('izq', f) ? dx : 0) : (accionDe('der', f) ? dx : 0) });
  };
  const soltar = (f) => () => {
    if (!arrastre) return;
    const listo = arrastre.costado && Math.abs(arrastre.dx) > arrastre.ancho * 0.45;
    const accion = accionDe(arrastre.dx < 0 ? 'izq' : 'der', f);
    if (arrastre.costado) { recienDeslizada.current = true; setTimeout(() => { recienDeslizada.current = false; }, 350); }
    setArrastre(null);
    if (listo && accion) accion.hacer(f);
  };
  const principales = datos.slice(0, 3);
  const resto = datos.slice(3);
  if (!filas.length) return <div style={{ padding: 16, fontSize: 13, color: C.txt3, textAlign: 'center' }}>{vacio}</div>;
  return (
    <div style={{ display: 'grid', gap: 8, padding: 8 }}>
      {filas.map((f) => {
        const id = clave(f);
        const abierto = abierta === id;
        const tocable = resto.length > 0 || !!alTocar;
        const tocar = () => {
          if (recienDeslizada.current) return;
          if (resto.length) setAbierta(abierto ? null : id); else if (alTocar) alTocar(f);
        };
        const dx = arrastre && arrastre.id === id ? arrastre.dx : 0;
        const pasa = arrastre && arrastre.id === id && Math.abs(dx) > arrastre.ancho * 0.45;
        const debajo = dx < 0 ? accionDe('izq', f) : dx > 0 ? accionDe('der', f) : null;
        const tarjeta = (
          <div role="button" tabIndex={0} aria-expanded={resto.length ? abierto : undefined}
            onClick={tocar}
            onTouchStart={empezar(id, f)} onTouchMove={mover(f)} onTouchEnd={soltar(f)} onTouchCancel={() => setArrastre(null)}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && tocable) { e.preventDefault(); tocar(); } }}
            style={{
              background: '#fff', border: `1px solid ${abierto ? C.celeste : C.line}`, borderRadius: 12, padding: '12px 14px',
              cursor: tocable ? 'pointer' : 'default', minWidth: 0, outline: 'none',
              position: 'relative', transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? 'none' : 'transform .18s ease',
              ...(deslizar ? { touchAction: 'pan-y' } : {}),
            }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, color: C.txt, overflowWrap: 'anywhere' }}>{titulo(f)}</div>
                {subtitulo && subtitulo(f) && (
                  <div style={{ fontSize: 12.5, color: C.txt3, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitulo(f)}</div>
                )}
              </div>
              {marca && <div style={{ flexShrink: 0 }}>{marca(f)}</div>}
            </div>
            {principales.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${principales.length}, minmax(0, 1fr))`, gap: 8, marginTop: 10 }}>
                {principales.map((d) => (
                  <div key={d.l} style={{ minWidth: 0, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, color: C.txt3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.l}</div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, marginTop: 2, color: d.color ? d.color(f) : C.txt, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.v(f)}</div>
                  </div>
                ))}
              </div>
            )}
            {abierto && resto.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 12px', marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.line2}` }}>
                {resto.map((d) => (
                  <div key={d.l} style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: C.txt3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.3px' }}>{d.l}</div>
                    <div style={{ fontSize: 13.5, marginTop: 1, color: d.color ? d.color(f) : C.txt2, overflowWrap: 'anywhere' }}>{d.v(f)}</div>
                  </div>
                ))}
              </div>
            )}
            {resto.length > 0 && !abierto && (
              <div style={{ fontSize: 11.5, color: C.txt3, textAlign: 'center', marginTop: 8 }}>Tocá para ver más</div>
            )}
          </div>
        );
        if (!deslizar) return <React.Fragment key={id}>{tarjeta}</React.Fragment>;
        // Debajo de la tarjeta, la acción que se hace al deslizarla (se ve a medida que se corre).
        return (
          <div key={id} style={{ position: 'relative', borderRadius: 12, overflow: 'hidden' }}>
            {debajo && (
              <div aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: dx < 0 ? 'flex-end' : 'flex-start', padding: '0 18px',
                background: pasa ? debajo.color : `${debajo.color}22`, color: pasa ? '#fff' : debajo.color, fontWeight: 700, fontSize: 14, borderRadius: 12 }}>
                {debajo.texto}
              </div>
            )}
            {tarjeta}
          </div>
        );
      })}
      {pie}
    </div>
  );
}
