// src/componentes/compras/Equivalencia.jsx — «Cambiar equivalencia» en Compras › Más barato en otro
// (Diego 11/12/2026: «muestre el nombre del insumo del que lo paga menos, porque estás comparando peras con
// manzanas, e incluso se pueda cambiar la equivalencia»). Lista los insumos de ese otro cliente con compras
// recientes y la misma unidad; el elegido queda como «es el mismo» y el anterior como «no es».
// Back: GET/POST /insumos/:id/precios-compra/candidatos|equivalencia (services/comprasPrecios.js).
import React, { useEffect, useState } from 'react';
import { api } from '@/servicios/apiBase';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', fondo: '#F6F8FB',
};
const precio = (v) => (v == null ? '—'
  : `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export default function Equivalencia({ ins, celular, factor = 1, unidadTxt, onCerrar, onListo }) {
  const mb = ins.masBarato;
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState({ cargando: true });
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      api(`/insumos/${ins.id}/precios-compra/candidatos?org=${mb.orgOtro}&q=${encodeURIComponent(q.trim())}`)
        .then((d) => { if (vivo) setEstado({ datos: d }); })
        .catch(() => { if (vivo) setEstado({ error: true }); });
    }, q ? 250 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [ins.id, mb.orgOtro, q]);

  const elegir = async (otroInsumoId, mismo) => {
    setGuardando(true);
    try {
      await api(`/insumos/${ins.id}/precios-compra/equivalencia`, {
        method: 'POST', body: { otroInsumoId, mismo, anteriorId: mb.insumoOtroId },
      });
      onListo();
    } catch {
      setGuardando(false);
      setEstado((e) => ({ ...e, errorGuardar: true }));
    }
  };

  const lista = estado.datos?.candidatos || [];
  const fila = {
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 52, padding: '6px 14px', border: 'none',
    borderTop: `1px solid ${T.line2}`, background: '#fff', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: T.txt,
  };

  return (
    <div role="dialog" aria-modal="true" onClick={onCerrar} style={{
      position: 'fixed', inset: 0, zIndex: 1400, background: 'rgba(21,33,62,.35)',
      display: 'flex', alignItems: celular ? 'stretch' : 'center', justifyContent: 'center',
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', width: celular ? '100%' : 520, maxHeight: celular ? '100%' : '80vh', borderRadius: celular ? 0 : 14,
        display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 12px 40px rgba(0,0,0,.2)',
      }}>
        <div style={{ padding: '16px 16px 10px' }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 17, fontWeight: 600, color: T.txt }}>¿Con qué se compara?</div>
          <div style={{ fontSize: 13, color: T.txt2, marginTop: 4 }}>
            Tu <b style={{ color: T.txt }}>{ins.nombre}</b> se está comparando con <b style={{ color: T.txt }}>{mb.insumoOtro}</b> de {mb.negocio}.
            Elegí el insumo de {mb.negocio} que es el mismo, o «Ninguno».
          </div>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 12px', marginTop: 12, borderRadius: 9,
            border: `1.5px solid ${T.line}`,
          }}>
            <span aria-hidden style={{ color: T.txt3, fontSize: 16 }}>⌕</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en los insumos de ${mb.negocio}`}
              aria-label="Buscar insumo" style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', fontSize: 15, fontFamily: 'inherit', background: 'transparent' }} />
          </div>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', borderTop: `1px solid ${T.line}` }}>
          <button type="button" disabled={guardando} onClick={() => elegir(mb.insumoOtroId, false)} style={{ ...fila, borderTop: 'none', background: T.fondo }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>Ninguno: no lo compran</span>
              <span style={{ display: 'block', fontSize: 12, color: T.txt3 }}>No se compara más con {mb.insumoOtro}</span>
            </span>
          </button>
          {estado.cargando && <div style={{ padding: 14, fontSize: 13.5, color: T.txt3 }}>Cargando…</div>}
          {estado.error && <div style={{ padding: 14, fontSize: 13.5, color: T.txt2 }}>No pudimos traer los insumos. Probá de nuevo en un rato.</div>}
          {!estado.cargando && !estado.error && !lista.length && (
            <div style={{ padding: 14, fontSize: 13.5, color: T.txt2 }}>No hay insumos de {mb.negocio} con compras recientes en la misma unidad{q ? ` que digan «${q}»` : ''}.</div>
          )}
          {lista.map((c) => {
            const actual = c.id === mb.insumoOtroId;
            return (
              <button key={c.id} type="button" disabled={guardando || actual} onClick={() => elegir(c.id, true)}
                style={{ ...fila, background: actual ? T.celesteBg : '#fff', cursor: actual ? 'default' : 'pointer' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nombre}</span>
                  <span style={{ display: 'block', fontSize: 12, color: T.txt3 }}>{actual ? 'Con este se compara hoy' : c.negocio}</span>
                </span>
                <span style={{ fontSize: 13.5, fontWeight: 600, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                  {precio(c.unitNeto * factor)} <span style={{ fontSize: 11.5, fontWeight: 400, color: T.txt3 }}>neto/{unidadTxt}</span>
                </span>
              </button>
            );
          })}
          {estado.errorGuardar && <div style={{ padding: 14, fontSize: 13.5, color: '#c2410c' }}>No se pudo guardar. Probá de nuevo.</div>}
        </div>
        <div style={{ padding: 16, borderTop: `1px solid ${T.line}`, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onCerrar} style={{
            height: 44, padding: '0 18px', borderRadius: 10, border: `1px solid ${T.line}`, background: '#fff',
            fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', color: T.txt,
          }}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}
