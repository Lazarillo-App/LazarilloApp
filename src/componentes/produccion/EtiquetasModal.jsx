// src/componentes/produccion/EtiquetasModal.jsx
// Etiquetas de una producción (como «aux_etiqueta» de la planilla): nombre, elaboración,
// vencimiento (elaboración + días de vida útil del elaborado), lote, quién lo hizo y cómo se
// conserva. Se imprimen desde el navegador con el formato del negocio (impresora de etiquetas o hoja A4, 01/12/2026).
import React, { useEffect, useState } from 'react';
import CampoFecha from '../CampoFecha';
import { T, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada, Texto } from './ui';
import { isoHoy, sumarDias, fmtCant } from './util';
import { medidas, imprimir as imprimirEtiquetas, EtiquetasAPI } from '@/componentes/etiquetas/formatos';
import EtiquetasConfigModal, { VistaEtiqueta } from '@/componentes/etiquetas/EtiquetasConfig';
import { useFormatoEtiquetas, useLogoNegocio } from '@/componentes/etiquetas/useEtiquetas';
import { useEdicionEtiqueta } from '@/componentes/etiquetas/EditorEtiqueta';

const sxFecha = {
  '& .MuiInputBase-root': { height: 40, fontFamily: FB, fontSize: 14, color: T.text, bgcolor: '#fff', borderRadius: '10px' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: T.border2 },
};
const ddmm = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : '');

// Si la receta rinde en unidades/porciones/bolsas/envases, precargamos Cuántas con lo que rindió
// (o con lo que tiene que rendir si todavía está en curso). En peso/volumen (kg, g, l, ml) queda en 1.
const UNIDAD_CONTABLE = /^(u|un|unid|unidad|unidades|ud|uds|porc|porcion|porciones|porción|bolsa|bolsas|paq|paquete|paquetes|bandeja|bandejas|taper|tapers|pote|potes|frasco|frascos|envase|envases|botella|botellas|lata|latas|caja|cajas|doc|docena|docenas|pieza|piezas|racion|raciones|ración)$/i;
function copiasSugeridas(tarea) {
  const u = String(tarea?.unidad || '').trim().toLowerCase();
  if (u && !UNIDAD_CONTABLE.test(u)) return '1';
  const raw = tarea?.rinde_real != null && Number(tarea.rinde_real) > 0
    ? Number(tarea.rinde_real)
    : (tarea?.rinde_esperado != null && Number(tarea.rinde_esperado) > 0 ? Number(tarea.rinde_esperado) : 1);
  return String(Math.max(1, Math.min(200, Math.round(raw))));
}

function aIso(fecha) {
  if (!fecha) return isoHoy();
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return String(fecha).slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function EtiquetasModal({ abierto, onCerrar, tarea, etiqueta, cel, businessId }) {
  const { cfg, puede, recargar } = useFormatoEtiquetas(abierto ? businessId : null);
  const logo = useLogoNegocio();
  const [formato, setFormato] = useState(false);
  const [copias, setCopias] = useState('1');
  const [elab, setElab] = useState(isoHoy());
  const [venc, setVenc] = useState('');
  const [contenido, setContenido] = useState('');
  const [enviandoCola, setEnviandoCola] = useState(false);
  const [avisoCola, setAvisoCola] = useState('');
  useEffect(() => {
    if (!abierto || !tarea) return;
    const e = aIso(tarea.terminada_at || tarea.iniciada_at || tarea.fecha);
    setElab(e);
    setVenc(etiqueta?.dias_vida != null ? sumarDias(e, etiqueta.dias_vida) : '');
    setCopias(copiasSugeridas(tarea)); setContenido(''); setAvisoCola('');
  }, [abierto, tarea, etiqueta]);
  const conserva = [etiqueta?.heladera && `Heladera: ${etiqueta.heladera}`, etiqueta?.freezer && `Freezer: ${etiqueta.freezer}`].filter(Boolean).join(' · ');
  const datos = { nombre: tarea?.titulo || '', elab, venc, lote: etiqueta?.lote, quien: tarea?.responsable || '', conserva, contenido: contenido.trim() };

  const base = {
    titulo: datos.nombre, texto: datos.contenido,
    lineas: [{ k: 'Elab.', v: ddmm(datos.elab) }, { k: 'Vence', v: datos.venc ? ddmm(datos.venc) : '—', grande: true }],
    pie: [datos.lote || '', datos.quien], nota: datos.conserva,
  };
  const [una, editor, reiniciar] = useEdicionEtiqueta(base);
  useEffect(() => { if (!abierto) reiniciar(); }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!abierto || !tarea) return null;
  const imprimir = () => {
    imprimirEtiquetas({ cfg, etiquetas: [una], copias, titulo: `Etiquetas ${una.titulo}`, logo });
    EtiquetasAPI.registrar(businessId, { tipo: 'produccion', titulo: una.titulo, copias: Number(copias) || 1,
      datos: { tarea_id: tarea.id, elab: datos.elab, venc: datos.venc, lote: datos.lote, quien: datos.quien } });
  };
  const enviarACola = async () => {
    setEnviandoCola(true); setAvisoCola('');
    try {
      const n = Math.max(1, Math.min(200, Number(copias) || 1));
      await EtiquetasAPI.encolar(businessId, {
        tipo: 'produccion', tarea_id: tarea.id, titulo: una.titulo, copias: n, etiqueta: una,
        datos: { tarea_id: tarea.id, elab: datos.elab, venc: datos.venc, lote: datos.lote, quien: datos.quien },
      });
      setAvisoCola(`Enviado a la cola de Cocina (${n} ${n === 1 ? 'etiqueta' : 'etiquetas'}) ✓`);
    } catch {
      setAvisoCola('No se pudo enviar a la cola de Cocina.');
    } finally { setEnviandoCola(false); }
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Etiquetas" cel={cel} ancho={540}
      pie={<>
        <Boton onClick={onCerrar}>Cerrar</Boton>
        <Boton deshabilitado={enviandoCola} onClick={enviarACola} title="Deja el pedido en la compu de cocina sin interrumpir">
          {enviandoCola ? 'Enviando…' : '📤 Enviar a cola de Cocina'}
        </Boton>
        <Boton primario onClick={imprimir}>🖨 Imprimir {Number(copias) > 1 ? `${copias} etiquetas` : 'etiqueta'}</Boton>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr 1fr' : '1fr 1fr 1fr', gap: 10 }}>
          <Campo label="Elaboración"><CampoFecha sx={sxFecha} value={elab} onChange={(v) => {
            setElab(v);
            if (etiqueta?.dias_vida != null && v) setVenc(sumarDias(v, etiqueta.dias_vida));
          }} /></Campo>
          <Campo label="Vencimiento" ayuda={etiqueta?.dias_vida != null ? `${etiqueta.dias_vida} días de vida útil` : 'Cargá la vida útil en Estimados'}>
            <CampoFecha sx={sxFecha} value={venc} onChange={setVenc} />
          </Campo>
          <Campo label="Cuántas"><Entrada inputMode="numeric" value={copias} onChange={(e) => setCopias(e.target.value.replace(/[^\d]/g, ''))} /></Campo>
        </div>
        <Campo label="Contenido de cada una (opcional)" ayuda={tarea.rinde_real != null ? `Rindió ${fmtCant(tarea.rinde_real, tarea.unidad)} en total` : null}>
          <Entrada value={contenido} maxLength={40} onChange={(e) => setContenido(e.target.value)} placeholder="Ej.: 1 kg / 10 porciones" />
        </Campo>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
            <Texto sutil>Así sale ({medidas(cfg).nombre} · {medidas(cfg).ancho} × {medidas(cfg).alto} mm · {medidas(cfg).hoja ? 'varias por hoja' : '1 por corte'}):</Texto>
            {puede && <span onClick={() => setFormato(true)} style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer', fontFamily: FB }}>⚙ Formato</span>}
          </div>
          <VistaEtiqueta cfg={cfg} etiqueta={una} logo={logo} maxAncho={cel ? 230 : 240} />
        </div>
        {editor}
        {avisoCola && <div style={{ fontFamily: FB, fontSize: 13, fontWeight: 600, color: avisoCola.includes('✓') ? T.ok : T.bad }}>{avisoCola}</div>}
      </div>
      <EtiquetasConfigModal abierto={formato} onCerrar={() => setFormato(false)} businessId={businessId} cel={cel} onGuardado={(_, opts) => { recargar(); if (opts?.cerrar !== false) setFormato(false); }} />
    </Modal>
  );
}
