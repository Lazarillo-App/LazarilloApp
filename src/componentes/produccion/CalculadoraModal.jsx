// src/componentes/produccion/CalculadoraModal.jsx
// Calculadora de receta (método de «Tareas Operativas» de Diego, 01/12/2026), sin programar una tarea:
//  - Por rinde: cuánto quiero obtener → escala toda la receta.
//  - Por un insumo: tengo X de un ingrediente → cuánto va de cada uno y cuánto rinde.
// Muestra la cantidad de la receta y, si el insumo tiene merma, cuánto pesar en bruto («peso de compra»).
// Se puede imprimir la receta calculada o mandarla por mail.
import React, { useEffect, useMemo, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada, Selector, Texto } from './ui';
import { ProduccionAPI } from '@/servicios/apiProduccion';

const nro = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('es-AR', { maximumFractionDigits: n >= 100 ? 1 : 3 }));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default function CalculadoraModal({ abierto, onCerrar, businessId, cel }) {
  const [elaborados, setElaborados] = useState([]);
  const [elabId, setElabId] = useState('');
  const [rec, setRec] = useState(null);
  const [modo, setModo] = useState('rinde'); // rinde | insumo
  const [cant, setCant] = useState('');
  const [itemId, setItemId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) return;
    setError('');
    ProduccionAPI.elaborados(businessId).then((r) => setElaborados(Array.isArray(r) ? r : r?.items || [])).catch(() => setElaborados([]));
  }, [abierto, businessId]);
  useEffect(() => {
    setRec(null); setCant(''); setItemId('');
    if (!elabId) return;
    ProduccionAPI.recetaCalculadora(businessId, elabId).then((r) => { setRec(r); setCant(String(r?.elaborado?.rinde ?? '')); })
      .catch((e) => setError(e?.data?.message || 'No pude leer la receta.'));
  }, [elabId, businessId]);

  // Factor de escala: por rinde (cantidad a obtener / rinde de la receta) o por un insumo (lo que tengo / lo que pide).
  const k = useMemo(() => {
    if (!rec) return null;
    const c = nro(cant);
    if (!(c > 0)) return null;
    if (modo === 'rinde') return rec.elaborado.rinde > 0 ? c / rec.elaborado.rinde : null;
    const it = rec.items.find((x) => String(x.id) === itemId);
    return it && it.cantidad > 0 ? c / it.cantidad : null;
  }, [rec, cant, modo, itemId]);
  const filas = rec && k ? rec.items.map((x) => ({ ...x, receta: x.cantidad == null ? null : x.cantidad * k, bruto: x.cantidad == null ? null : x.cantidad * k * (x.factor_merma || 1) })) : [];
  const rindeCalc = rec && k ? rec.elaborado.rinde * k : null;

  const texto = () => {
    const l = [`${rec.elaborado.nombre} · rinde ${fmt(rindeCalc)} ${rec.elaborado.unidad}`, ''];
    for (const f of filas) l.push(`- ${f.nombre}: ${fmt(f.receta)} ${f.unidad || ''}${f.factor_merma !== 1 ? ` (en bruto ${fmt(f.bruto)} ${f.unidad || ''})` : ''}`);
    if (rec.pasos?.length) { l.push('', 'Paso a paso:'); rec.pasos.forEach((p, i) => l.push(p.startsWith('## ') ? p.slice(3) : `${i + 1}. ${p}`)); }
    return l.join('\n');
  };
  const imprimir = () => {
    const w = window.open('', '_blank', 'width=720,height=900');
    if (!w) return;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(rec.elaborado.nombre)}</title>
      <style>body{font-family:Arial,sans-serif;margin:16mm;color:#000}h1{font-size:18pt;margin:0 0 4px}p{margin:0 0 12px;color:#333}
      table{border-collapse:collapse;width:100%;font-size:11pt}th,td{border-bottom:1px solid #999;padding:6px 4px;text-align:left}td.n{text-align:right}
      ol{font-size:11pt;line-height:1.5}</style>
      <h1>${esc(rec.elaborado.nombre)}</h1><p>Rinde ${esc(fmt(rindeCalc))} ${esc(rec.elaborado.unidad)} · ${esc(new Date().toLocaleDateString('es-AR'))}</p>
      <table><tr><th>Ingrediente</th><th style="text-align:right">Cantidad</th><th style="text-align:right">A pesar en bruto</th></tr>
      ${filas.map((f) => `<tr><td>${esc(f.nombre)}</td><td class="n">${esc(fmt(f.receta))} ${esc(f.unidad || '')}</td><td class="n">${f.factor_merma !== 1 ? `${esc(fmt(f.bruto))} ${esc(f.unidad || '')}` : '—'}</td></tr>`).join('')}</table>
      ${rec.pasos?.length ? `<h2 style="font-size:13pt;margin-top:18px">Paso a paso</h2><ol>${rec.pasos.map((p) => (p.startsWith('## ') ? `</ol><b>${esc(p.slice(3))}</b><ol>` : `<li>${esc(p)}</li>`)).join('')}</ol>` : ''}
      <script>window.onload=()=>{window.print();}</script>`);
    w.document.close();
  };
  const mail = () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(`Receta: ${rec.elaborado.nombre}`)}&body=${encodeURIComponent(texto())}`;
  };

  const cerrar = () => { setElabId(''); setRec(null); onCerrar(); };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} cel={cel} ancho={680} titulo="🧮 Calculadora de receta"
      pie={rec && k ? <><Boton onClick={mail}>✉ Mandar por mail</Boton><Boton primario onClick={imprimir}>🖨 Imprimir receta</Boton></> : null}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FB }}>
        <Campo label="Elaborado">
          <Selector value={elabId} onChange={setElabId} vacio="Elegí qué vas a preparar"
            opciones={elaborados.map((e) => ({ value: String(e.insumo_id), label: e.nombre }))} />
        </Campo>
        {error && <Texto style={{ color: T.bad }}>{error}</Texto>}
        {rec && (<>
          <div style={{ display: 'flex', gap: 6 }}>
            <Boton chico activo={modo === 'rinde'} onClick={() => { setModo('rinde'); setCant(String(rec.elaborado.rinde ?? '')); }}>Por lo que quiero obtener</Boton>
            <Boton chico activo={modo === 'insumo'} onClick={() => { setModo('insumo'); setCant(''); }}>Por un ingrediente que tengo</Boton>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {modo === 'insumo' && (
              <Campo label="Ingrediente" style={{ flex: '1 1 220px' }}>
                <Selector value={itemId} onChange={(v) => { setItemId(v); setCant(''); }} vacio="Elegí el ingrediente"
                  opciones={rec.items.filter((x) => x.cantidad > 0).map((x) => ({ value: String(x.id), label: `${x.nombre} (${fmt(x.cantidad)} ${x.unidad || ''})` }))} />
              </Campo>
            )}
            <Campo label={modo === 'rinde' ? `Quiero obtener (${rec.elaborado.unidad})` : `Tengo (${rec.items.find((x) => String(x.id) === itemId)?.unidad || ''})`} style={{ width: 170 }}>
              <Entrada inputMode="decimal" value={cant} onChange={(e) => setCant(e.target.value)} />
            </Campo>
            {k && <Texto sutil style={{ paddingBottom: 9 }}>× {fmt(k)} de la receta · rinde {fmt(rindeCalc)} {rec.elaborado.unidad}</Texto>}
          </div>
          {k ? (
            <div style={{ border: `1px solid ${T.border}`, borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 110px 130px', gap: 8, padding: '7px 10px', background: T.head, fontSize: 11.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase' }}>
                <span>Ingrediente</span><span style={{ textAlign: 'right' }}>Receta</span><span style={{ textAlign: 'right' }}>A pesar en bruto</span>
              </div>
              {filas.map((f) => (
                <div key={f.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 110px 130px', gap: 8, padding: '7px 10px', borderTop: `1px solid ${T.border}`, fontSize: 13.5, color: T.text }}>
                  <span style={{ overflowWrap: 'anywhere' }}>{f.nombre}</span>
                  <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmt(f.receta)} {f.unidad || ''}</span>
                  <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: f.factor_merma !== 1 ? T.accentTxt : T.text3 }}
                    title={f.factor_merma !== 1 ? `${f.merma}: se pierde ${fmt((1 - 1 / f.factor_merma) * 100)} %` : 'Sin merma'}>
                    {f.factor_merma !== 1 ? `${fmt(f.bruto)} ${f.unidad || ''}` : '—'}
                  </span>
                </div>
              ))}
            </div>
          ) : <Texto sutil>{modo === 'insumo' && !itemId ? 'Elegí el ingrediente y cuánto tenés.' : 'Cargá la cantidad.'}</Texto>}
          <Texto sutil style={{ fontSize: 12, fontFamily: FB }}>«A pesar en bruto» es lo que hay que pesar antes de limpiar, por la merma del insumo (el «peso de compra» de la planilla).</Texto>
        </>)}
      </div>
    </Modal>
  );
}
