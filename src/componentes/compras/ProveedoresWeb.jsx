// src/componentes/compras/ProveedoresWeb.jsx — ficha del insumo › «Buscar en internet dónde comprarlo»
// (Diego 10/12/2026: «que una IA busque en internet lugares que los tienen más baratos, para sugerir
// dónde pedir las listas de precios»). POST /insumos/:id/proveedores-web (back
// services/comprasProveedoresWeb.js). Solo se busca cuando el usuario toca el botón: cuesta tokens.
import React, { useEffect, useState } from 'react';
import { api } from '@/servicios/apiBase';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', fondo: '#F6F8FB',
  verde: '#1a9c6e', verdeBg: '#E7F6EF', rojo: '#c2410c',
};
const precio = (v) => (v == null ? '—'
  : `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const pct = (x) => `${Math.abs(x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0).replace('.', ',')}%`;
const soloNumeros = (t) => String(t || '').replace(/\D/g, '');
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export default function ProveedoresWeb({ insumoId }) {
  const [estado, setEstado] = useState({});
  useEffect(() => { setEstado({}); }, [insumoId]);

  const buscar = async (otraVez = false) => {
    setEstado({ cargando: true });
    try {
      const d = await api(`/insumos/${insumoId}/proveedores-web`, { method: 'POST', body: { otraVez }, timeout: 150000 });
      setEstado({ datos: d });
    } catch (e) {
      setEstado({ error: e?.message && !/HTTP|fetch|timeout/i.test(e.message) ? e.message : 'No se pudo buscar en internet. Probá de nuevo en un rato.' });
    }
  };
  const d = estado.datos;
  const enlace = { color: T.celesteDeep, fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 32 };

  return (
    <div data-tour="com-proveedores-web" style={{ marginTop: 18 }}>
      {!d && (
        <button type="button" onClick={() => buscar()} disabled={estado.cargando} style={{
          width: '100%', minHeight: 52, padding: '8px 14px', borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
          border: `1.5px dashed ${T.celeste}`, background: T.celesteBg, color: T.celesteDeep, textAlign: 'left',
          display: 'flex', alignItems: 'center', gap: 10, opacity: estado.cargando ? 0.75 : 1,
        }}>
          <span aria-hidden style={{ fontSize: 20 }}>🔎</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>
              {estado.cargando ? 'Buscando en internet… (tarda unos 30 segundos)' : 'Buscar en internet dónde comprarlo'}
            </span>
            <span style={{ display: 'block', fontSize: 12, color: T.txt2 }}>Proveedores cerca tuyo, con contacto y precio si lo publican</span>
          </span>
        </button>
      )}
      {estado.error && <div style={{ fontSize: 13, color: T.rojo, marginTop: 6 }}>{estado.error}</div>}
      {d && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.txt, marginBottom: 2 }}>
            Dónde comprarlo <span style={{ fontWeight: 400, color: T.txt3 }}>· cerca de {d.lugar}</span>
          </div>
          {d.nuestro && <div style={{ fontSize: 12, color: T.txt3, marginBottom: 6 }}>Vos pagás {precio(d.nuestro.precio)} por {d.envase} neto. Las diferencias se calculan sin impuestos.</div>}
          {!d.proveedores.length && <div style={{ fontSize: 13.5, color: T.txt2, padding: '8px 0' }}>No encontré proveedores con datos confiables para este insumo.</div>}
          {d.proveedores.map((p, i) => {
            const barato = p.diferencia != null && p.diferencia < -0.005;
            const tel = soloNumeros(p.telefono);
            return (
              <div key={i} style={{ border: `1px solid ${barato ? T.verde : T.line}`, background: barato ? T.verdeBg : '#fff', borderRadius: 10, padding: '10px 12px', marginTop: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: T.txt }}>{p.nombre}</div>
                    <div style={{ fontSize: 12, color: T.txt3 }}>{[p.tipo, p.zona].filter(Boolean).join(' · ')}</div>
                  </div>
                  {p.precio != null && (
                    <div style={{ textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: T.txt }}>{precio(p.precio)}</div>
                      <div style={{ fontSize: 11.5, color: T.txt3 }}>{[p.presentacion, p.iva === false ? '+ IVA' : p.iva ? 'con IVA' : null].filter(Boolean).join(' · ')}</div>
                    </div>
                  )}
                </div>
                {p.porEnvase != null && p.diferencia != null && (
                  <div style={{ fontSize: 12.5, marginTop: 4, color: barato ? T.verde : T.txt2, fontWeight: barato ? 700 : 400 }}>
                    {precio(p.porEnvase)} por {d.envase} · {Math.abs(p.diferencia) < 0.005 ? 'igual que lo que pagás' : `${pct(p.diferencia)} ${p.diferencia < 0 ? 'más barato' : 'más caro'}`}
                  </div>
                )}
                {p.nota && <div style={{ fontSize: 12, color: T.txt2, marginTop: 4 }}>{p.nota}</div>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 14px', marginTop: 4, fontSize: 13 }}>
                  {tel.length >= 8 && <a href={`https://wa.me/${tel.startsWith('54') ? tel : `54${tel.replace(/^0/, '')}`}`} target="_blank" rel="noreferrer" style={enlace}>WhatsApp</a>}
                  {tel.length >= 8 && <a href={`tel:${tel}`} style={enlace}>Llamar</a>}
                  {p.web && <a href={p.web} target="_blank" rel="noreferrer" style={enlace}>{dominio(p.web)}</a>}
                  {p.fuente && p.fuente !== p.web && <a href={p.fuente} target="_blank" rel="noreferrer" style={{ ...enlace, color: T.txt3, fontWeight: 400 }}>fuente</a>}
                </div>
              </div>
            );
          })}
          <div style={{ fontSize: 11.5, color: T.txt3, marginTop: 8, lineHeight: 1.4 }}>
            Lo buscó la IA de Lazarillo en internet{d.guardado ? ' (búsqueda de hoy)' : ''}. Los precios pueden estar viejos: confirmalos y pedí la lista, que después analizás en «Analizar una lista de precios».
          </div>
          <button type="button" onClick={() => buscar(true)} style={{
            marginTop: 8, height: 44, padding: '0 14px', borderRadius: 9, border: `1.5px solid ${T.celeste}`, background: '#fff',
            color: T.celesteDeep, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit',
          }}>Buscar de nuevo</button>
        </div>
      )}
    </div>
  );
}
