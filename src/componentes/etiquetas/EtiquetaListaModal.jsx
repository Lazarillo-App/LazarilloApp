// src/componentes/etiquetas/EtiquetaListaModal.jsx
// Ventana chica para imprimir una etiqueta ya armada (p. ej. la de un mantenimiento hecho, como
// «Mant_Etiquetas» de la planilla: equipo, tarea, fecha, quién lo hizo y número de orden).
import React, { useState } from 'react';
import { T, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada } from '@/componentes/produccion/ui';
import { medidas, imprimir, EtiquetasAPI } from './formatos';
import EtiquetasConfigModal, { VistaEtiqueta } from './EtiquetasConfig';
import { useFormatoEtiquetas, useLogoNegocio } from './useEtiquetas';
import { useEdicionEtiqueta } from './EditorEtiqueta';

export default function EtiquetaListaModal({ abierto, onCerrar, businessId, cel, etiqueta, tipo, datos }) {
  const { cfg, puede, recargar } = useFormatoEtiquetas(abierto ? businessId : null);
  const logo = useLogoNegocio();
  const [copias, setCopias] = useState('1');
  const [formato, setFormato] = useState(false);
  const [final, editor, reiniciar] = useEdicionEtiqueta(etiqueta);
  if (!abierto || !etiqueta) return null;
  const cerrar = () => { reiniciar(); onCerrar(); };
  const ir = () => {
    imprimir({ cfg, etiquetas: [final], copias, titulo: final.titulo, logo });
    EtiquetasAPI.registrar(businessId, { tipo, titulo: final.titulo, copias: Number(copias) || 1, datos });
    cerrar();
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} cel={cel} ancho={460} titulo="🏷 Etiqueta"
      pie={<><Boton onClick={cerrar}>Cerrar</Boton><Boton primario onClick={ir}>🖨 Imprimir {Number(copias) > 1 ? `${copias} etiquetas` : 'etiqueta'}</Boton></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FB }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6, fontSize: 13, color: T.text3 }}>
            <span>Así sale ({medidas(cfg).nombre} · {medidas(cfg).ancho} × {medidas(cfg).alto} mm · {medidas(cfg).hoja ? 'varias por hoja' : '1 por corte'}):</span>
            {puede && <span onClick={() => setFormato(true)} style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer' }}>⚙ Formato</span>}
          </div>
          <VistaEtiqueta cfg={cfg} etiqueta={final} logo={logo} maxAncho={cel ? 260 : 300} />
        </div>
        {editor}
        <Campo label="Cuántas" style={{ width: 100 }}>
          <Entrada inputMode="numeric" value={copias} onChange={(e) => setCopias(e.target.value.replace(/[^\d]/g, ''))} />
        </Campo>
      </div>
      <EtiquetasConfigModal abierto={formato} onCerrar={() => setFormato(false)} businessId={businessId} cel={cel} onGuardado={(_, opts) => { recargar(); if (opts?.cerrar !== false) setFormato(false); }} />
    </Modal>
  );
}
