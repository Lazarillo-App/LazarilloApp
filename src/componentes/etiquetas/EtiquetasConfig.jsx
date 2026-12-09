// src/componentes/etiquetas/EtiquetasConfig.jsx
// Formato de las etiquetas del negocio (usuaria 01/12/2026): qué impresora / rollo usan, o hoja A4 si no tienen
// impresora de etiquetas. Vista previa, «Imprimir una de prueba» y las últimas impresas.
// Se usa SOLO como ventana desde cada «Imprimir etiqueta» (⚙ Formato): usuaria 04/12/2026, «eso solo se ve si abro
// en algún lugar para imprimir una etiqueta» (antes era una tarjeta en Configuración › Conexiones).
import React, { useEffect, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada, Texto } from '@/componentes/produccion/ui';
import { FORMATOS, CONFIG_INICIAL, medidas, documento, imprimir, EtiquetasAPI } from './formatos';
import { useLogoNegocio } from './useEtiquetas';

const EJEMPLO = { titulo: 'Salsa de tomate', lineas: [{ k: 'Elab.', v: '01/12/26' }, { k: 'Vence', v: '05/12/26', grande: true }], pie: ['L261201-123', 'Martín'], nota: 'Heladera: 4 días' };

/** Vista previa del tamaño real (escalada para que entre). */
export function VistaEtiqueta({ cfg, etiqueta, logo, maxAncho = 300 }) {
  const { ancho, alto } = medidas(cfg);
  const pxmm = 96 / 25.4;
  const escala = Math.min(1.6, maxAncho / (ancho * pxmm));
  return (
    <div style={{ width: Math.ceil(ancho * pxmm * escala), height: Math.ceil(alto * pxmm * escala), overflow: 'hidden', border: `1px solid ${T.border2}`, borderRadius: 6, background: '#fff', boxShadow: T.sombraSuave }}>
      <iframe title="Vista previa de la etiqueta" scrolling="no" srcDoc={documento({ cfg: { ...cfg, formato: cfg.formato === 'a4' ? 'medida' : cfg.formato, ancho_mm: ancho, alto_mm: alto }, etiquetas: [etiqueta], logo, imprimir: false })}
        style={{ width: Math.ceil(ancho * pxmm), height: Math.ceil(alto * pxmm), border: 0, display: 'block', overflow: 'hidden', transform: `scale(${escala})`, transformOrigin: '0 0', pointerEvents: 'none' }} />
    </div>
  );
}

function Formulario({ businessId, onGuardado }) {
  const logo = useLogoNegocio();
  const [cfg, setCfg] = useState(null);
  const [guardado, setGuardado] = useState(null);
  const [puede, setPuede] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [hist, setHist] = useState(null);
  useEffect(() => {
    EtiquetasAPI.config(businessId).then((r) => { const c = r?.config || CONFIG_INICIAL; setCfg(c); setGuardado(c); setPuede(!!r?.puede_configurar); }).catch(() => { setCfg(CONFIG_INICIAL); setGuardado(CONFIG_INICIAL); });
  }, [businessId]);
  if (!cfg) return <Texto sutil>Cargando…</Texto>;
  const f = FORMATOS.find((x) => x.id === cfg.formato) || FORMATOS[0];
  const m = medidas(cfg);
  const sinGuardar = !guardado || cfg.formato !== guardado.formato || String(cfg.ancho_mm ?? '') !== String(guardado.ancho_mm ?? '') || String(cfg.alto_mm ?? '') !== String(guardado.alto_mm ?? '') || !!cfg.con_logo !== !!guardado.con_logo;
  const set = (k, v) => { setCfg((c) => ({ ...c, [k]: v })); setMsg(''); };
  // al cambiar de formato, las medidas vuelven a las de fábrica de ese formato
  const elegir = (id) => { setCfg((c) => ({ ...c, formato: id, ancho_mm: null, alto_mm: null })); setMsg(''); };

  const guardar = async ({ cerrar = true } = {}) => {
    setGuardando(true); setError(''); setMsg('');
    try {
      const r = await EtiquetasAPI.guardar(businessId, cfg);
      setCfg(r.config); setGuardado(r.config); setMsg('Formato guardado ✓');
      onGuardado?.(r.config, { cerrar });
      return r.config;
    } catch (e) { setError(e?.data?.message || 'No se pudo guardar.'); return null; }
    finally { setGuardando(false); }
  };
  const prueba = () => {
    // Abrir la ventana de impresión de forma síncrona (evita que el navegador bloquee el popup)
    // y guardar el formato elegido si había cambios sin guardar, para que Producción no vuelva a caer en A4.
    imprimir({ cfg, etiquetas: [EJEMPLO], titulo: 'Etiqueta de prueba', logo });
    EtiquetasAPI.registrar(businessId, { tipo: 'prueba', titulo: 'Etiqueta de prueba', copias: 1, datos: { formato: cfg.formato } });
    if (puede && sinGuardar) guardar({ cerrar: false });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontFamily: FB }}>
      <Texto sutil>Elegí cómo imprimís. Se imprime desde el navegador, con la impresora que tenga la compu, tablet o celular. Si no tienen impresora de etiquetas, la hoja A4 sale en cualquier impresora.</Texto>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
        {FORMATOS.map((x) => (
          <button key={x.id} type="button" disabled={!puede} onClick={() => elegir(x.id)}
            style={{ textAlign: 'left', padding: '8px 10px', borderRadius: 10, cursor: puede ? 'pointer' : 'default', fontFamily: FB,
              border: `1.5px solid ${cfg.formato === x.id ? T.ink : T.border2}`, background: cfg.formato === x.id ? '#EEF3FA' : T.band }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, color: T.text }}>{x.nombre}</div>
            {x.detalle && <div style={{ fontSize: 12, color: T.text3, marginTop: 2 }}>{x.detalle}</div>}
          </button>
        ))}
      </div>
      {/* medidas: se pueden ajustar en todos los formatos (usuaria 04/12/2026: «cuando elijo Brother no me deja editar») */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Campo label={f.hoja ? 'Ancho de cada etiqueta (mm)' : 'Ancho (mm)'} style={{ width: 170 }}>
          <Entrada inputMode="decimal" disabled={!puede} placeholder={String(f.ancho)} value={cfg.ancho_mm ?? ''} onChange={(e) => set('ancho_mm', e.target.value)} />
        </Campo>
        <Campo label={f.largo ? 'Largo de cada etiqueta (mm)' : f.hoja ? 'Alto de cada etiqueta (mm)' : 'Alto (mm)'} style={{ width: 190 }}>
          <Entrada inputMode="decimal" disabled={!puede} placeholder={String(f.alto)} value={cfg.alto_mm ?? ''} onChange={(e) => set('alto_mm', e.target.value)} />
        </Campo>
        {!f.medida && (cfg.ancho_mm || cfg.alto_mm) && puede && (
          <span onClick={() => { set('ancho_mm', null); set('alto_mm', null); }} style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer', paddingBottom: 10 }}>↺ Medida de fábrica ({f.ancho} × {f.alto})</span>
        )}
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: T.text2 }}>
        <input type="checkbox" disabled={!puede} checked={!!cfg.con_logo} onChange={(e) => set('con_logo', e.target.checked)} />
        Con el logo del negocio{!logo ? ' (el negocio todavía no tiene logo cargado)' : ''}
      </label>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: 12, color: T.text3, marginBottom: 6 }}>Así sale ({medidas(cfg).ancho} × {medidas(cfg).alto} mm):</div>
          <VistaEtiqueta cfg={cfg} etiqueta={EJEMPLO} logo={logo} maxAncho={250} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 220, flex: '1 1 220px' }}>
          <Boton deshabilitado={guardando} onClick={prueba}>🖨 {puede && sinGuardar ? 'Guardar e imprimir prueba' : 'Imprimir una de prueba'}</Boton>
          {puede && <Boton primario deshabilitado={guardando} onClick={() => guardar({ cerrar: true })}>{guardando ? 'Guardando…' : sinGuardar ? 'Guardar formato *' : 'Guardar formato'}</Boton>}
          {!puede && <Texto sutil style={{ fontSize: 12 }}>El formato lo cambia el dueño, el admin o el jefe de cocina.</Texto>}
          {msg && <span style={{ color: T.ok, fontSize: 13, fontWeight: 600 }}>{msg}</span>}
          {error && <span style={{ color: T.bad, fontSize: 13 }}>{error}</span>}
          {!m.hoja && (
            <div style={{ fontSize: 12, color: T.text2, background: '#F4F7FB', border: `1px solid ${T.border2}`, borderRadius: 10, padding: '8px 10px', lineHeight: 1.4 }}>
              <b>Para no desperdiciar papel en rollo:</b> en Chrome dejá <b>Márgenes: Ninguno</b> y <b>Escala: 100%</b>. Si sale larga con espacio en blanco afuera, en las <b>Preferencias de la impresora</b> de Windows poné <b>Longitud: {m.alto} mm</b>, <b>Vertical</b> y tildá <b>Cortar cinta tras datos</b>.{' '}
              <a href="/manual/impresora-etiquetas" target="_blank" rel="noreferrer" style={{ color: T.accentTxt, fontWeight: 600, textDecoration: 'none' }}>Ver paso a paso en el Manual ›</a>
            </div>
          )}
        </div>
      </div>
      {puede && (
        <div>
          {hist === null
            ? <span onClick={() => EtiquetasAPI.historial(businessId).then((r) => setHist(r.impresiones || [])).catch(() => setHist([]))}
                style={{ fontSize: 12.5, fontWeight: 600, color: T.accentTxt, cursor: 'pointer' }}>Ver las últimas etiquetas impresas</span>
            : (
              <div>
                <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, marginBottom: 4 }}>Últimas impresas</div>
                {!hist.length ? <Texto sutil>Todavía no se imprimió ninguna.</Texto> : hist.map((h) => (
                  <div key={h.id} style={{ fontSize: 12.5, color: T.text2, padding: '4px 0', borderBottom: `1px solid ${T.border}` }}>
                    <b style={{ color: T.text }}>{h.titulo || h.tipo}</b> · {h.copias} · {h.usuario || '—'} · {new Date(h.created_at).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </div>
                ))}
              </div>
            )}
        </div>
      )}
    </div>
  );
}

/** Tarjeta (hoy sin uso: el formato se elige desde «⚙ Formato» al imprimir). */
export function EtiquetasConfigCard({ businessId }) {
  return (
    <div style={{ border: `1px solid ${T.border}`, borderRadius: 14, background: T.band, padding: '14px 16px', marginBottom: 16 }}>
      <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 15, color: T.text, marginBottom: 8 }}>🏷 Impresión de etiquetas</div>
      <Formulario businessId={businessId} />
    </div>
  );
}

/** Ventana (desde «⚙ Formato» en las de imprimir). */
export default function EtiquetasConfigModal({ abierto, onCerrar, businessId, cel, onGuardado }) {
  if (!abierto) return null;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={760} titulo="🏷 Formato de las etiquetas">
      <Formulario businessId={businessId} onGuardado={(c, opts) => { onGuardado?.(c, opts); }} />
    </Modal>
  );
}
