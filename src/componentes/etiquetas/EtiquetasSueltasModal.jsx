// src/componentes/etiquetas/EtiquetasSueltasModal.jsx
// Etiquetas sueltas, como «Etiquetas_Fecha» y «Etiquetas_Personalizado» de la planilla de Tareas Operativas:
//  - Por fecha: la fecha de hoy (dd/mm) en N etiquetas, para marcar insumos al abrirlos o al recibirlos.
//  - Personalizada: un texto libre (varias líneas), con el logo si está configurado.
// Se imprimen con el formato del negocio y quedan registradas.
import React, { useState } from 'react';
import { T, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada } from '@/componentes/produccion/ui';
import { medidas, imprimir, EtiquetasAPI } from './formatos';
import EtiquetasConfigModal, { VistaEtiqueta } from './EtiquetasConfig';
import { useFormatoEtiquetas, useLogoNegocio } from './useEtiquetas';

const hoyDDMM = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };

export default function EtiquetasSueltasModal({ abierto, onCerrar, businessId, cel }) {
  const { cfg, puede, recargar } = useFormatoEtiquetas(abierto ? businessId : null);
  const logo = useLogoNegocio();
  const [modo, setModo] = useState('fecha'); // fecha | personalizada
  const [fecha, setFecha] = useState(hoyDDMM());
  const [texto, setTexto] = useState('');
  const [copias, setCopias] = useState('1');
  const [formato, setFormato] = useState(false);
  const [aviso, setAviso] = useState('');
  const [enviandoCola, setEnviandoCola] = useState(false);
  if (!abierto) return null;

  const etiqueta = modo === 'fecha'
    ? { titulo: fecha || hoyDDMM(), grande: true }
    : { titulo: texto.trim() || 'Tu texto', grande: false };
  const listo = modo === 'fecha' ? !!fecha.trim() : !!texto.trim();
  const imprimirYa = () => {
    if (!listo) return;
    const e = { titulo: etiqueta.titulo, centrado: true, grande: etiqueta.grande };
    imprimir({ cfg, etiquetas: [e], copias, titulo: modo === 'fecha' ? 'Etiquetas por fecha' : 'Etiqueta personalizada', logo });
    EtiquetasAPI.registrar(businessId, { tipo: modo === 'fecha' ? 'insumo' : 'personalizada', titulo: etiqueta.titulo.slice(0, 160), copias: Number(copias) || 1, datos: { modo } });
    setAviso(`Mandé ${Number(copias) || 1} a imprimir ✓`);
  };
  const enviarACola = async () => {
    if (!listo) return;
    setEnviandoCola(true); setAviso('');
    try {
      const n = Math.max(1, Math.min(200, Number(copias) || 1));
      const e = { titulo: etiqueta.titulo, centrado: true, grande: etiqueta.grande };
      await EtiquetasAPI.encolar(businessId, {
        tipo: modo === 'fecha' ? 'insumo' : 'personalizada',
        titulo: etiqueta.titulo.slice(0, 160), copias: n, etiqueta: e, datos: { modo },
      });
      setAviso(`Enviado a la cola de Cocina (${n} ${n === 1 ? 'etiqueta' : 'etiquetas'}) ✓`);
    } catch {
      setAviso('No se pudo enviar a la cola de Cocina.');
    } finally { setEnviandoCola(false); }
  };
  const cerrar = () => { setAviso(''); setTexto(''); setFecha(hoyDDMM()); setCopias('1'); onCerrar(); };

  return (
    <Modal abierto={abierto} onCerrar={cerrar} cel={cel} ancho={560} titulo="🏷 Etiquetas"
      pie={<>
        <Boton onClick={cerrar}>Cerrar</Boton>
        <Boton deshabilitado={!listo || enviandoCola} onClick={enviarACola}>
          {enviandoCola ? 'Enviando…' : '📤 Enviar a cola de Cocina'}
        </Boton>
        <Boton primario deshabilitado={!listo} onClick={imprimirYa}>🖨 Imprimir {Number(copias) > 1 ? `${copias} etiquetas` : 'etiqueta'}</Boton>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FB }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Boton chico activo={modo === 'fecha'} onClick={() => { setModo('fecha'); setAviso(''); }}>📅 Por fecha</Boton>
          <Boton chico activo={modo === 'personalizada'} onClick={() => { setModo('personalizada'); setAviso(''); }}>✏️ Personalizada</Boton>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {modo === 'fecha' ? (
            <Campo label="Fecha" ayuda="Para marcar insumos al abrirlos o al recibirlos" style={{ flex: '1 1 200px' }}>
              <Entrada value={fecha} maxLength={20} onChange={(e) => { setFecha(e.target.value); setAviso(''); }} />
            </Campo>
          ) : (
            <Campo label="Texto" style={{ flex: '1 1 260px' }}>
              <textarea value={texto} maxLength={160} rows={3} onChange={(e) => { setTexto(e.target.value); setAviso(''); }} placeholder="Ej.: NO USAR · Para evento sábado"
                style={{ fontFamily: FB, fontSize: 14, color: T.text, border: `1px solid ${T.border2}`, borderRadius: 10, padding: '8px 10px', resize: 'vertical' }} />
            </Campo>
          )}
          <Campo label="Cuántas" style={{ width: 100 }}>
            <Entrada inputMode="numeric" value={copias} onChange={(e) => { setCopias(e.target.value.replace(/[^\d]/g, '')); setAviso(''); }} />
          </Campo>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6, fontSize: 13, color: T.text3 }}>
            <span>Así sale ({medidas(cfg).nombre} · {medidas(cfg).ancho} × {medidas(cfg).alto} mm · {medidas(cfg).hoja ? 'varias por hoja' : '1 por corte'}):</span>
            {puede && <span onClick={() => setFormato(true)} style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer' }}>⚙ Formato</span>}
          </div>
          <VistaEtiqueta cfg={cfg} etiqueta={{ titulo: etiqueta.titulo, centrado: true, grande: etiqueta.grande }} logo={logo} maxAncho={cel ? 240 : 250} />
        </div>
        {aviso && <span style={{ color: T.ok, fontSize: 13, fontWeight: 600 }}>{aviso}</span>}
      </div>
      <EtiquetasConfigModal abierto={formato} onCerrar={() => setFormato(false)} businessId={businessId} cel={cel} onGuardado={(_, opts) => { recargar(); if (opts?.cerrar !== false) setFormato(false); }} />
    </Modal>
  );
}
