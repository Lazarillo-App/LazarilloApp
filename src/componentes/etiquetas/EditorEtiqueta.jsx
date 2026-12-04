// src/componentes/etiquetas/EditorEtiqueta.jsx
// «✎ Editar lo que dice» (usuaria 04/12/2026: «cuando voy a imprimir una etiqueta debe dejarme editarla»):
// antes de imprimir se puede cambiar cualquier texto de la etiqueta armada (nombre, contenido, cada línea,
// el pie y la nota). Los cambios valen para esta impresión; la etiqueta de base no se toca.
import React, { useState } from 'react';
import { T, FB } from '@/componentes/ui/temaDiego';
import { Campo, Entrada } from '@/componentes/produccion/ui';

/** Devuelve [etiquetaFinal, editor, reiniciar]. */
export function useEdicionEtiqueta(base) {
  const [cambios, setCambios] = useState({});
  const [abierto, setAbierto] = useState(false);
  const reiniciar = () => { setCambios({}); setAbierto(false); };
  if (!base) return [base, null, reiniciar];
  const v = (k, def) => (k in cambios ? cambios[k] : def);
  const final = base.centrado ? { ...base, titulo: v('titulo', base.titulo) } : {
    ...base,
    titulo: v('titulo', base.titulo),
    texto: v('texto', base.texto || ''),
    lineas: (base.lineas || []).map((l, i) => l && { ...l, v: v('l' + i, l.v) }),
    pie: [v('pie0', base.pie?.[0] || ''), v('pie1', base.pie?.[1] || '')],
    nota: v('nota', base.nota || ''),
  };
  const set = (k) => (e) => setCambios((c) => ({ ...c, [k]: e.target.value }));
  const hayCambios = Object.keys(cambios).length > 0;
  const editor = (
    <div style={{ fontFamily: FB }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
        <span onClick={() => setAbierto((x) => !x)} style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer' }}>
          {abierto ? '▴ Listo' : '✎ Editar lo que dice'}
        </span>
        {hayCambios && <span onClick={() => setCambios({})} style={{ fontSize: 12.5, fontWeight: 600, color: T.text3, cursor: 'pointer' }}>↺ Como estaba</span>}
      </div>
      {abierto && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginTop: 8, padding: 10, border: `1px solid ${T.border}`, borderRadius: 10, background: T.band }}>
          <Campo label="Nombre" style={{ gridColumn: '1 / -1' }}><Entrada value={final.titulo} maxLength={80} onChange={set('titulo')} /></Campo>
          {!base.centrado && <>
            <Campo label="Contenido" style={{ gridColumn: '1 / -1' }}><Entrada value={final.texto} maxLength={80} onChange={set('texto')} /></Campo>
            {(base.lineas || []).map((l, i) => l && (
              <Campo key={i} label={l.k}><Entrada value={final.lineas[i].v ?? ''} maxLength={40} onChange={set('l' + i)} /></Campo>
            ))}
            <Campo label="Pie (izquierda)"><Entrada value={final.pie[0]} maxLength={40} onChange={set('pie0')} /></Campo>
            <Campo label="Pie (derecha)"><Entrada value={final.pie[1]} maxLength={40} onChange={set('pie1')} /></Campo>
            <Campo label="Nota" style={{ gridColumn: '1 / -1' }}><Entrada value={final.nota} maxLength={80} onChange={set('nota')} /></Campo>
          </>}
        </div>
      )}
    </div>
  );
  return [final, editor, reiniciar];
}
