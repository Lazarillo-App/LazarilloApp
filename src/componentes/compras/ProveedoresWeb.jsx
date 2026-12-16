// src/componentes/compras/ProveedoresWeb.jsx — ficha del insumo › «Buscar en internet dónde comprarlo»
// Etapa 4 IA por cliente (Google Gemini BYOK + Google Search Grounding + cálculos determinísticos):
// usa POST /api/businesses/:businessId/ia/buscar-precios-web (services/ia/iaWebPreciosService.js),
// respetando topes diarios por negocio/sucursal y hasta 2 vistas previas gratis antes de conectar clave.
import React, { useEffect, useState } from 'react';
import { api } from '@/servicios/apiBase';
import { IaAPI } from '@/servicios/apiIa';
import { useBusiness } from '@/context/BusinessContext';
import { iaHabilitadaEnEntorno } from '@/utils/iaDisponible';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', fondo: '#F6F8FB',
  verde: '#1a9c6e', verdeBg: '#E7F6EF', rojo: '#c2410c', ambar: '#92400e', ambarBg: '#FEF3C7',
};
const precio = (v) => (v == null ? '—'
  : `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const pct = (x) => `${Math.abs(x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0).replace('.', ',')}%`;
const soloNumeros = (t) => String(t || '').replace(/\D/g, '');
const dominio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export default function ProveedoresWeb({ insumoId }) {
  const { activeBusinessId } = useBusiness();
  const usarIaByok = iaHabilitadaEnEntorno();
  const [estado, setEstado] = useState({});
  const [estadoIa, setEstadoIa] = useState(null);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [zona, setZona] = useState('');
  const [presentacion, setPresentacion] = useState('');
  const [marca, setMarca] = useState('');

  useEffect(() => {
    setEstado({});
    setZona('');
    setPresentacion('');
    setMarca('');
    setMostrarFiltros(false);
  }, [insumoId]);

  useEffect(() => {
    if (!usarIaByok || !activeBusinessId) return;
    let vivo = true;
    IaAPI.estado(activeBusinessId)
      .then((r) => { if (vivo && r?.ok) setEstadoIa(r); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [usarIaByok, activeBusinessId]);

  const buscar = async (otraVez = false) => {
    if (!insumoId) return;
    if (!usarIaByok) {
      setEstado({ cargando: true });
      try {
        const d = await api(`/insumos/${insumoId}/proveedores-web`, { method: 'POST', body: { otraVez }, timeout: 150000 });
        setEstado({ datos: d });
      } catch (e) {
        const msg = e?.message && !/HTTP|fetch|timeout/i.test(e.message) ? e.message : 'No se pudo buscar en internet. Probá de nuevo en un rato.';
        setEstado({ error: msg });
      }
      return;
    }
    if (!activeBusinessId) return;
    setEstado({ cargando: true });
    try {
      const d = await IaAPI.buscarPreciosWeb(activeBusinessId, {
        insumo_id: insumoId,
        otraVez,
        zona: zona.trim(),
        presentacion: presentacion.trim(),
        marca: marca.trim(),
      });
      setEstado({ datos: d });
      setEstadoIa((prev) => {
        if (!prev?.funciones?.web_precios) return prev;
        return {
          ...prev,
          funciones: {
            ...prev.funciones,
            web_precios: {
              ...prev.funciones.web_precios,
              restantes_hoy: d.es_preview ? prev.funciones.web_precios.restantes_hoy : d.restantes_hoy,
              preview_restantes: d.es_preview ? d.preview_restantes : prev.funciones.web_precios.preview_restantes,
            },
          },
        };
      });
    } catch (e) {
      const code = e?.data?.error || 'ia_error';
      const msg = e?.data?.message
        || (e?.message && !/HTTP|fetch|timeout/i.test(e.message) ? e.message : 'No se pudo buscar en internet. Probá de nuevo en un rato.');
      setEstado({ error: msg, errorCode: code });
    }
  };

  const abrirConfigConexiones = () => {
    window.open('/configuracion?tab=conexiones', '_blank', 'noopener,noreferrer');
  };

  const d = estado.datos;
  const funcWeb = estadoIa?.funciones?.web_precios;
  const requiereConfig = usarIaByok && ['sin_clave_cliente', 'preview_agotado', 'ia_pausada', 'ia_clave_invalida'].includes(estado.errorCode);
  const enlace = {
    color: T.celesteDeep, fontWeight: 600, textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center', minHeight: 40,
  };
  const inpEstilo = {
    width: '100%', boxSizing: 'border-box', minHeight: 40, padding: '6px 10px',
    borderRadius: 8, border: `1px solid ${T.line}`, fontSize: 13.5, fontFamily: 'inherit', color: T.txt, background: '#fff',
  };

  const chipCupo = () => {
    if (!estadoIa || !funcWeb) return null;
    if (estadoIa.tiene_clave && estadoIa.activa) {
      return `Quedan ${funcWeb.restantes_hoy}/${funcWeb.tope_dia} hoy`;
    }
    if (!estadoIa.tiene_clave && funcWeb.preview_disponible) {
      return `Vista previa gratis (${funcWeb.preview_restantes}/2)`;
    }
    return null;
  };
  const textoCupo = chipCupo();

  return (
    <div data-tour="com-proveedores-web" style={{ marginTop: 18 }}>
      {!d && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            onClick={() => buscar(false)}
            disabled={estado.cargando}
            style={{
              width: '100%', minHeight: 54, padding: '10px 14px', borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
              border: `1.5px dashed ${T.celeste}`, background: T.celesteBg, color: T.celesteDeep, textAlign: 'left',
              display: 'flex', alignItems: 'center', gap: 10, opacity: estado.cargando ? 0.75 : 1,
            }}
          >
            <span aria-hidden style={{ fontSize: 20, flexShrink: 0 }}>🔎</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14.5, fontWeight: 700 }}>
                  {estado.cargando
                    ? (usarIaByok ? 'Buscando precios en internet con Gemini…' : 'Buscando en internet dónde comprarlo…')
                    : (usarIaByok ? 'Buscar precios en internet (IA)' : 'Buscar en internet dónde comprarlo')}
                </span>
                {textoCupo && (
                  <span style={{
                    fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 999,
                    background: '#fff', color: T.celesteDeep, border: `1px solid ${T.celeste}`,
                  }}>
                    {textoCupo}
                  </span>
                )}
              </span>
              <span style={{ display: 'block', fontSize: 12, color: T.txt2, marginTop: 2 }}>
                Proveedores cerca tuyo con precios comparados contra tu última compra
              </span>
            </span>
          </button>

          {usarIaByok && (
            <button
              type="button"
              onClick={() => setMostrarFiltros((v) => !v)}
              disabled={estado.cargando}
              style={{
                alignSelf: 'flex-start', minHeight: 36, padding: '4px 10px', borderRadius: 8,
                border: 'none', background: 'transparent', color: T.celesteDeep, fontSize: 12.5,
                fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {mostrarFiltros ? '▾ Ocultar parámetros de búsqueda' : '▸ Ajustar zona, presentación o marca (opcional)'}
            </button>
          )}

          {usarIaByok && mostrarFiltros && (
            <div style={{
              background: T.fondo, border: `1px solid ${T.line}`, borderRadius: 10, padding: 10,
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8,
            }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: T.txt2, fontWeight: 600 }}>
                Zona / localidad
                <input
                  style={inpEstilo}
                  value={zona}
                  onChange={(e) => setZona(e.target.value)}
                  placeholder="Ej.: CABA, Zona Norte"
                  maxLength={80}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: T.txt2, fontWeight: 600 }}>
                Presentación / bulto
                <input
                  style={inpEstilo}
                  value={presentacion}
                  onChange={(e) => setPresentacion(e.target.value)}
                  placeholder="Ej.: bolsa 25 kg, caja x12"
                  maxLength={60}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: T.txt2, fontWeight: 600 }}>
                Marca (opcional)
                <input
                  style={inpEstilo}
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Ej.: La Paulina"
                  maxLength={60}
                />
              </label>
            </div>
          )}
        </div>
      )}

      {estado.error && (
        <div style={{
          marginTop: 8, padding: '10px 12px', borderRadius: 10, background: '#fff7ed',
          border: '1px solid #fed7aa', color: T.rojo, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 8,
        }}>
          <span>{estado.error}</span>
          {requiereConfig && (
            <button
              type="button"
              onClick={abrirConfigConexiones}
              style={{
                alignSelf: 'flex-start', minHeight: 44, padding: '0 14px', borderRadius: 9,
                border: 'none', background: T.txt, color: '#fff', fontWeight: 700, fontSize: 13,
                cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              Conectar Google Gemini en Conexiones
            </button>
          )}
        </div>
      )}

      {d && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: T.txt }}>
              Dónde comprarlo <span style={{ fontWeight: 400, color: T.txt3 }}>· cerca de {d.lugar}</span>
            </div>
            {textoCupo && (
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
                background: T.celesteBg, color: T.celesteDeep,
              }}>
                {textoCupo}
              </span>
            )}
          </div>

          {d.es_preview && (
            <div style={{
              marginBottom: 8, padding: '8px 12px', borderRadius: 10, background: T.ambarBg,
              color: T.ambar, fontSize: 12.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 10, flexWrap: 'wrap',
            }}>
              <span>
                <b>Vista previa gratis:</b> conectá tu clave de Google Gemini para seguir buscando con tu tope diario.
              </span>
              <button
                type="button"
                onClick={abrirConfigConexiones}
                style={{
                  minHeight: 38, padding: '0 12px', borderRadius: 8, border: 'none',
                  background: T.txt, color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
                }}
              >
                Conectar Gemini
              </button>
            </div>
          )}

          {d.nuestro && (
            <div style={{ fontSize: 12, color: T.txt3, marginBottom: 6 }}>
              Vos pagás <b>{precio(d.nuestro.precio)}</b> por {d.envase} neto. Todas las diferencias se calculan en el servidor sin impuestos.
            </div>
          )}

          {d.resumen && (
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 6,
              background: T.fondo, border: `1px solid ${T.line}`, borderRadius: 10, padding: '8px 10px', marginBottom: 8,
            }}>
              <div>
                <div style={{ fontSize: 11, color: T.txt3 }}>Mínimo neto/{d.envase}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: T.verde, fontVariantNumeric: 'tabular-nums' }}>
                  {precio(d.resumen.minimo_neto_envase)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: T.txt3 }}>Promedio web</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: T.txt, fontVariantNumeric: 'tabular-nums' }}>
                  {precio(d.resumen.promedio_neto_envase)}
                </div>
              </div>
              {d.resumen.mejor_ahorro_envase != null && d.resumen.mejor_ahorro_envase > 0 && (
                <div>
                  <div style={{ fontSize: 11, color: T.txt3 }}>Ahorro estimado</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: T.verde, fontVariantNumeric: 'tabular-nums' }}>
                    {precio(d.resumen.mejor_ahorro_envase)} / {d.envase}
                  </div>
                </div>
              )}
            </div>
          )}

          {!d.proveedores?.length && (
            <div style={{ fontSize: 13.5, color: T.txt2, padding: '8px 0' }}>
              No encontré proveedores con datos confiables para este insumo. Probá ajustando la zona o presentación.
            </div>
          )}

          {(d.proveedores || []).map((p, i) => {
            const barato = p.diferencia != null && p.diferencia < -0.005;
            const tel = soloNumeros(p.telefono);
            return (
              <div key={i} style={{ border: `1px solid ${barato ? T.verde : T.line}`, background: barato ? T.verdeBg : '#fff', borderRadius: 10, padding: '10px 12px', marginTop: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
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
                {p.netoPorEnvase != null && p.diferencia != null && (
                  <div style={{ fontSize: 12.5, marginTop: 4, color: barato ? T.verde : T.txt2, fontWeight: barato ? 700 : 400 }}>
                    {precio(p.netoPorEnvase)} neto/{d.envase} · {Math.abs(p.diferencia) < 0.005 ? 'igual que lo que pagás' : `${pct(p.diferencia)} ${p.diferencia < 0 ? 'más barato' : 'más caro'}`}
                    {p.ahorroPorEnvase > 0 ? ` (ahorro ${precio(p.ahorroPorEnvase)})` : ''}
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

          {d.fuentes_web?.length > 0 && (
            <div style={{ marginTop: 8, fontSize: 11.5, color: T.txt3, display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
              <span>Fuentes consultadas:</span>
              {d.fuentes_web.slice(0, 4).map((f, idx) => (
                <a key={idx} href={f.url} target="_blank" rel="noreferrer" style={{ color: T.celesteDeep, textDecoration: 'underline' }}>
                  {f.titulo || dominio(f.url)}
                </a>
              ))}
            </div>
          )}

          <div style={{ fontSize: 11.5, color: T.txt3, marginTop: 8, lineHeight: 1.4 }}>
            Buscado con tu Google Gemini{d.guardado ? ' (caché de hoy, no descontó cupo)' : ''}. Confirmá precios y pedí la lista para analizarla en «Analizar una lista de precios».
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <button
              type="button"
              onClick={() => buscar(true)}
              style={{
                minHeight: 44, padding: '0 14px', borderRadius: 9, border: `1.5px solid ${T.celeste}`, background: '#fff',
                color: T.celesteDeep, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              Buscar de nuevo
            </button>
            <button
              type="button"
              onClick={() => { setEstado({}); setMostrarFiltros(true); }}
              style={{
                minHeight: 44, padding: '0 14px', borderRadius: 9, border: `1px solid ${T.line}`, background: '#fff',
                color: T.txt2, fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              Cambiar zona / marca
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
