// src/componentes/compras/AnalizarLista.jsx — Compras › «Analizar una lista» (Diego 10/12/2026, pendiente #200)
//
// «Se adjunta una lista de compras o de precios, la analiza y te dice: de todo esto te sirve tal cosa,
// que está más económico.» Foto, PDF, Excel o texto pegado (WhatsApp) → POST /insumos/lista-precios
// (back services/comprasListaPrecios.js) → cada renglón con su insumo y la comparación contra la última
// compra del negocio. Solo lectura: no guarda la lista ni cambia precios.
import React, { useRef, useState } from 'react';
import { api } from '@/servicios/apiBase';
import { textoDelComprobante } from '@/gestion/comprobantePago';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', fondo: '#F6F8FB',
  verde: '#1a9c6e', verdeBg: '#E7F6EF', rojo: '#c2410c', rojoBg: '#FDF0E8', ambar: '#B7791F', ambarBg: '#FDF6EC',
};
const precio = (v) => (v == null ? '—'
  : `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const abreviado = (v) => {
  const n = Math.round(Number(v) || 0);
  if (n >= 1e6) return `$ ${(n / 1e6).toFixed(1).replace('.', ',')} M`;
  if (n >= 1e3) return `$ ${Math.round(n / 1e3).toLocaleString('es-AR')} mil`;
  return `$ ${n.toLocaleString('es-AR')}`;
};
const pct = (x) => `${Math.abs(x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0).replace('.', ',')}%`;
const fechaCorta = (f) => { const s = String(f || '').slice(0, 10).split('-'); return s.length === 3 ? `${s[2]}/${s[1]}` : ''; };

// Las fotos del celular pesan mucho (y en iPhone vienen en HEIC): se pasan a JPEG de 2000 px como máximo.
function imagenAJpeg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2000 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve({ archivo: c.toDataURL('image/jpeg', 0.85), mime: 'image/jpeg' });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo abrir la foto.')); };
    img.src = url;
  });
}
function leerBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    r.readAsDataURL(file);
  });
}

const GRUPOS = [
  ['conviene', 'Te conviene', T.verde, T.verdeBg],
  ['revisar', 'Revisá la presentación', T.ambar, T.ambarBg],
  ['mas_caro', 'Más caro que lo que pagás', T.rojo, T.rojoBg],
  ['igual', 'Igual que lo que pagás', T.txt2, T.fondo],
  ['sin_insumo', 'No lo comprás (o no lo encontré)', T.txt3, T.fondo],
];

function Renglon({ it, onVerInsumo }) {
  const unidad = it.insumo?.envase ? it.insumo.envase.nombre : (it.insumo?.unidad || 'unidad');
  return (
    <div style={{ padding: '10px 12px', borderTop: `1px solid ${T.line2}`, background: '#fff' }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: T.txt }}>{it.producto}</div>
          <div style={{ fontSize: 12, color: T.txt3 }}>
            {[it.presentacion, `${precio(it.precio)} en la lista`, it.iva === true ? 'con IVA' : it.iva === false ? '+ IVA' : null].filter(Boolean).join(' · ')}
          </div>
        </div>
        {it.diferencia != null && it.estado !== 'revisar' && Math.abs(it.diferencia) >= 0.005 && (
          <span style={{
            fontSize: 12.5, fontWeight: 700, borderRadius: 6, padding: '2px 7px', whiteSpace: 'nowrap', flexShrink: 0,
            color: it.diferencia < 0 ? T.verde : T.rojo, background: it.diferencia < 0 ? T.verdeBg : T.rojoBg,
          }}>{it.diferencia < 0 ? '▼' : '▲'} {pct(it.diferencia)}</span>
        )}
      </div>
      {it.insumo && (
        <button type="button" onClick={() => onVerInsumo(it.insumo.id)} style={{
          display: 'block', width: '100%', textAlign: 'left', marginTop: 8, padding: '8px 10px', minHeight: 44,
          border: `1px solid ${T.line}`, borderRadius: 8, background: T.fondo, cursor: 'pointer', fontFamily: 'inherit',
        }}>
          <div style={{ fontSize: 12, color: T.txt3 }}>{it.seguro ? 'Tu insumo' : '¿Es este insumo?'} · tocá para ver la ficha</div>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: T.txt }}>{it.insumo.nombre}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ color: T.txt2 }}>Lista: <b style={{ color: T.txt }}>{precio(it.listaPorEnvase)}</b> / {unidad}</span>
            <span style={{ color: T.txt2, textAlign: 'right' }}>Vos: <b style={{ color: T.txt }}>{precio(it.nuestroPorEnvase)}</b></span>
          </div>
          <div style={{ fontSize: 11.5, color: T.txt3, marginTop: 2 }}>
            Sin impuestos (neto){it.iva === true ? (it.ivaSupuesto ? ' · a la lista le saqué el 21% de IVA' : ' · a la lista le saqué el IVA') : ''} · tu última compra {fechaCorta(it.nuestraFecha)}{it.nuestroProveedor ? ` · ${it.nuestroProveedor}` : ''}
            {it.como === 'envase' ? ' · comparado envase contra envase' : it.como === 'supuesto' ? ' · se supone la misma unidad' : ''}
          </div>
          {it.ahorroMes > 0 && <div style={{ fontSize: 12.5, color: T.verde, fontWeight: 700, marginTop: 4 }}>Ahorrarías unos {abreviado(it.ahorroMes)} por mes</div>}
          {it.estado === 'revisar' && <div style={{ fontSize: 12.5, color: T.ambar, marginTop: 4 }}>La diferencia es muy grande: seguro es otra presentación. Fijate antes de decidir.</div>}
        </button>
      )}
    </div>
  );
}

export default function AnalizarLista({ celular, onVolver, onVerInsumo }) {
  const [texto, setTexto] = useState('');
  const [archivo, setArchivo] = useState(null);
  const [estado, setEstado] = useState({});
  const inputRef = useRef(null);

  const analizar = async () => {
    if (!archivo && !texto.trim()) { setEstado({ error: 'Adjuntá la lista o pegá el texto.' }); return; }
    setEstado({ cargando: true });
    try {
      let body;
      if (archivo) {
        const esImagen = /^image\//.test(archivo.type) || /\.(heic|heif|jpe?g|png|webp)$/i.test(archivo.name);
        // Foto o PDF: el texto se saca gratis en el navegador (pdf.js / OCR, como los comprobantes) y el
        // servidor lo lee por reglas; el archivo va igual por si hace falta la IA.
        const esPdf = archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name);
        if (esImagen) {
          const jpeg = await imagenAJpeg(archivo);
          setEstado({ cargando: true, paso: 'Leyendo la foto…' });
          body = { ...jpeg, nombre: archivo.name, texto: await textoDelComprobante(await (await fetch(jpeg.archivo)).blob()) };
        } else if (esPdf) {
          setEstado({ cargando: true, paso: 'Leyendo el PDF…' });
          body = { archivo: await leerBase64(archivo), mime: 'application/pdf', nombre: archivo.name, texto: await textoDelComprobante(archivo) };
        } else {
          body = { archivo: await leerBase64(archivo), mime: archivo.type || 'application/octet-stream', nombre: archivo.name };
        }
        setEstado({ cargando: true, paso: 'Comparando con lo que pagás…' });
      } else body = { texto };
      const d = await api('/insumos/lista-precios', { method: 'POST', body, timeout: 120000 });
      setEstado({ datos: d });
    } catch (e) {
      setEstado({ error: e?.message && !/HTTP|fetch|timeout/i.test(e.message) ? e.message : 'No se pudo analizar la lista. Probá de nuevo.' });
    }
  };

  const d = estado.datos;
  const boton = {
    height: 44, padding: '0 18px', borderRadius: 9, border: 'none', fontFamily: 'inherit', fontSize: 14.5, fontWeight: 700, cursor: 'pointer',
  };

  return (
    <div data-tour="com-lista-precios" style={{
      background: '#fff', border: celular ? 'none' : `1px solid ${T.line}`, borderRadius: celular ? 0 : 12,
      padding: celular ? '4px 2px 24px' : '18px 20px', minWidth: 0,
    }}>
      <button type="button" onClick={onVolver} style={{
        height: 44, border: 'none', background: 'none', color: T.celesteDeep, fontSize: 15, fontWeight: 600, padding: 0, cursor: 'pointer', fontFamily: 'inherit',
      }}>‹ Compras</button>
      <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 19, fontWeight: 600, color: T.txt }}>Analizar una lista de precios</div>
      <div style={{ fontSize: 13, color: T.txt2, marginTop: 2, lineHeight: 1.45 }}>
        Subí la lista de un proveedor (foto, PDF o Excel) o pegá lo que te mandaron por WhatsApp. Te digo qué te conviene comparado con lo que pagás hoy.
      </div>

      {!d && (
        <div style={{ marginTop: 14 }}>
          <input ref={inputRef} type="file" accept="image/*,.heic,.pdf,.xlsx,.xls,.csv,.txt" style={{ display: 'none' }}
            onChange={(e) => { setArchivo(e.target.files?.[0] || null); setTexto(''); setEstado({}); }} />
          <button type="button" onClick={() => inputRef.current?.click()} style={{
            ...boton, width: '100%', background: T.celesteBg, color: T.celesteDeep, border: `1.5px dashed ${T.celeste}`, height: 56,
          }}>{archivo ? `📎 ${archivo.name}` : '📎 Adjuntar foto, PDF o Excel'}</button>
          <div style={{ textAlign: 'center', fontSize: 12, color: T.txt3, margin: '10px 0' }}>o pegá el texto</div>
          <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setArchivo(null); setEstado({}); }}
            placeholder={'Huevo maple x30 $5.500\nQueso cheddar 3,5 kg $29.000 + IVA\n…'} rows={5}
            style={{
              width: '100%', boxSizing: 'border-box', border: `1.5px solid ${T.line}`, borderRadius: 9, padding: 10,
              fontSize: 16, fontFamily: 'inherit', color: T.txt, resize: 'vertical',
            }} />
          {estado.error && <div style={{ color: T.rojo, fontSize: 13, marginTop: 6 }}>{estado.error}</div>}
          <button type="button" onClick={analizar} disabled={estado.cargando} style={{
            ...boton, width: '100%', marginTop: 10, background: T.celeste, color: '#fff', opacity: estado.cargando ? 0.7 : 1,
          }}>{estado.cargando ? (estado.paso || 'Leyendo la lista…') : 'Analizar'}</button>
        </div>
      )}

      {d && (
        <div style={{ marginTop: 14 }}>
          <div style={{ border: `1.5px solid ${d.resumen.conviene ? T.verde : T.line}`, background: d.resumen.conviene ? T.verdeBg : T.fondo, borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 13, color: T.txt2 }}>{d.proveedor ? `${d.proveedor} · ` : ''}{d.resumen.renglones} productos · {d.resumen.emparejados} los comprás</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: T.txt, marginTop: 4 }}>
              {d.resumen.conviene ? `${d.resumen.conviene} te ${d.resumen.conviene === 1 ? 'conviene' : 'convienen'}` : 'Nada más barato que lo que pagás'}
            </div>
            {d.resumen.ahorroMes > 0 && (
              <div style={{ fontSize: 14, color: T.verde, fontWeight: 700, marginTop: 2 }}>Ahorrarías unos {abreviado(d.resumen.ahorroMes)} por mes</div>
            )}
            <div style={{ fontSize: 11.5, color: T.txt3, marginTop: 6 }}>El ahorro sale de lo que compraste en los últimos 3 meses. La lista no se guarda.</div>
          </div>
          {GRUPOS.map(([k, titulo, color]) => {
            const del = d.items.filter((i) => i.estado === k || (k === 'igual' && i.estado === 'sin_precio'));
            if (!del.length) return null;
            return (
              <div key={k} style={{ marginTop: 16, border: `1px solid ${T.line}`, borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ padding: '8px 12px', fontSize: 13, fontWeight: 700, color, background: T.fondo }}>{titulo} · {del.length}</div>
                {del.map((it, i) => <Renglon key={`${k}-${i}`} it={it} onVerInsumo={onVerInsumo} />)}
              </div>
            );
          })}
          <button type="button" onClick={() => { setEstado({}); setArchivo(null); setTexto(''); }} style={{
            ...boton, width: '100%', marginTop: 16, background: '#fff', color: T.celesteDeep, border: `1.5px solid ${T.celeste}`,
          }}>Analizar otra lista</button>
        </div>
      )}
    </div>
  );
}
