// src/componentes/produccion/TableroCocina.jsx
// Estación Cocina · En vivo (09/12/2026):
// Tablero central en tiempo real para la compu de cocina (y disponible para Jefe de cocina, Admin y Dueño).
//  - Se actualiza solo cada 15 s sin interrumpir lo que estén haciendo.
//  - 3 columnas del día: Pendientes · En curso · Terminadas (por revisar / marchar + ya marchadas).
//  - Cola de impresión de etiquetas: lo que mandan los cocineros desde el celular queda pendiente acá
//    sin popups molestos, listo para imprimir en la Brother con 1 clic.
//  - La Estación Cocina nunca modifica, mueve ni elimina tareas (eso queda solo para Jefe / Admin / Dueño).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { Boton, Pastilla, Texto } from './ui';
import { ProduccionAPI } from '@/servicios/apiProduccion';
import { EtiquetasAPI, imprimir as imprimirEtiquetas } from '@/componentes/etiquetas/formatos';
import { useFormatoEtiquetas, useLogoNegocio } from '@/componentes/etiquetas/useEtiquetas';
import { showAlert } from '@/servicios/appAlert';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';
import { isoHoy, sumarDias, diaLargo, fmtTandas, fmtCant, fmtMin, fmtReloj, textoError } from './util';

const horaCorta = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '');

function RelojVivo({ segundosBase, corriendo, fetchedAt }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!corriendo) return undefined;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [corriendo]);
  const extra = corriendo ? Math.max(0, Math.floor((Date.now() - fetchedAt) / 1000)) : 0;
  // tick fuerza el re-render cada segundo
  void tick;
  return <span>{fmtReloj((Number(segundosBase) || 0) + extra)}</span>;
}

export default function TableroCocina({
  businessId,
  ctx,
  cel,
  onAbrir,
  onIrVista,
  onIrMantenimiento,
  onAbrirEtiquetasSueltas,
  onCambioGlobal,
}) {
  const hoy = isoHoy();
  const [dia, setDia] = useState(hoy);
  const [turnoId, setTurnoId] = useState('todos');
  const [plazaId, setPlazaId] = useState('todas');
  const [colMovil, setColMovil] = useState('terminadas'); // pendientes | en_curso | terminadas
  const [tareas, setTareas] = useState([]);
  const [cola, setCola] = useState({ pendientes: [], recientes: [] });
  const [colaAbierta, setColaAbierta] = useState(false);
  const [verMarchadas, setVerMarchadas] = useState(false);
  const [ocupadoId, setOcupadoId] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [ultimaAct, setUltimaAct] = useState(null);
  const fetchedAtRef = useRef(Date.now());
  const barraRef = useRef(null);
  const tableroRef = useRef(null);
  const colaRef = useRef(null);

  const { cfg } = useFormatoEtiquetas(businessId);
  const logo = useLogoNegocio();
  const puedeMarchar = !!(ctx?.planifica || ctx?.pantalla);

  const cargar = useCallback(async ({ silencioso = false } = {}) => {
    if (!businessId) return;
    if (!silencioso) setCargando(true);
    try {
      const [rTareas, rCola] = await Promise.all([
        ProduccionAPI.tareas(businessId, dia, dia),
        EtiquetasAPI.cola(businessId).catch(() => ({ pendientes: [], recientes: [] })),
      ]);
      fetchedAtRef.current = Date.now();
      setTareas((rTareas?.tareas || []).filter((t) => t.estado !== 'cancelada'));
      setCola({ pendientes: rCola?.pendientes || [], recientes: rCola?.recientes || [] });
      setUltimaAct(new Date());
    } catch (e) {
      if (!silencioso) showAlert(textoError(e), 'error');
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [businessId, dia]);

  useEffect(() => { cargar(); }, [cargar]);

  // Auto-refresco cada 15 s (se pausa si la pestaña está en segundo plano).
  useEffect(() => {
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      cargar({ silencioso: true });
    }, 15000);
    return () => clearInterval(id);
  }, [cargar]);

  const filtradas = useMemo(() => tareas.filter((t) => {
    if (turnoId !== 'todos' && String(t.turno_id || '') !== turnoId) return false;
    if (plazaId !== 'todas' && String(t.plaza_id || '') !== plazaId) return false;
    return true;
  }), [tareas, turnoId, plazaId]);

  const pendientes = useMemo(() => filtradas.filter((t) => t.estado === 'pendiente'), [filtradas]);
  const enCurso = useMemo(() => filtradas.filter((t) => t.estado === 'en_curso' || t.estado === 'pausada'), [filtradas]);
  const hechasPorRevisar = useMemo(
    () => filtradas.filter((t) => t.estado === 'hecha' && !t.marchada_at)
      .sort((a, b) => new Date(b.terminada_at || 0) - new Date(a.terminada_at || 0)),
    [filtradas],
  );
  const hechasMarchadas = useMemo(
    () => filtradas.filter((t) => t.estado === 'hecha' && !!t.marchada_at)
      .sort((a, b) => new Date(b.marchada_at || 0) - new Date(a.marchada_at || 0)),
    [filtradas],
  );

  const marchar = async (e, t, valor) => {
    e.stopPropagation();
    setOcupadoId(t.id);
    try {
      await ProduccionAPI.marchar(businessId, t.id, valor);
      await cargar({ silencioso: true });
      onCambioGlobal?.();
    } catch (err) {
      showAlert(textoError(err), 'error');
    } finally {
      setOcupadoId(null);
    }
  };

  const imprimirDeCola = async (item) => {
    if (!item?.etiqueta) return;
    const ok = imprimirEtiquetas({ cfg, etiquetas: [item.etiqueta], copias: item.copias, titulo: `Etiquetas ${item.titulo}`, logo });
    if (!ok) {
      showAlert('El navegador bloqueó la ventana de impresión. Habilitá ventanas emergentes para este sitio.', 'warning');
      return;
    }
    try {
      await EtiquetasAPI.marcarColaImpresa(businessId, item.id);
      cargar({ silencioso: true });
    } catch { /* queda para reintentar si falló el marcar */ }
  };

  const descartarDeCola = async (item) => {
    try {
      await EtiquetasAPI.descartarCola(businessId, item.id);
      cargar({ silencioso: true });
    } catch (err) {
      showAlert(textoError(err), 'error');
    }
  };

  const nCola = cola.pendientes.length;
  const btnTouch = cel ? { minHeight: 44, padding: '0 12px' } : undefined;
  const btnIconTouch = cel ? { minHeight: 44, minWidth: 44, padding: '0 10px' } : undefined;
  const pasosCocina = useMemo(() => [
    {
      k: 'barra',
      ref: barraRef,
      t: <>En <b>Estación Cocina (En vivo)</b> ves todo lo que está pasando hoy en la cocina: se actualiza solo cada 15 segundos y podés filtrar por fecha, turno o plaza sin recargar la página.</>,
    },
    {
      k: 'tablero',
      ref: tableroRef,
      t: <>A medida que los cocineros arrancan y cierran tareas desde sus celulares, aparecen en <b>En curso</b> y llegan a <b>Terminadas · para marchar</b> con su tiempo, rinde y observaciones. Tocá <b>✓ Marchar</b> para confirmarlas.</>,
    },
    {
      k: 'cola',
      ref: colaRef,
      t: <>Cuando un cocinero toca <b>Enviar a cola de Cocina</b> en etiquetas desde el celular, el pedido se acumula en <b>Cola de impresión</b> sin tapar la pantalla, listo para imprimir desde la compu con un clic.</>,
    },
  ], []);
  const recCocina = useRecorrido(
    'estacion_cocina',
    pasosCocina.length,
    !!businessId && !cargando,
    { sinDatos: !cargando && !hechasMarchadas.length && !cola.recientes.length },
  );
  const pasoCocina = pasosCocina[recCocina.paso - 1];
  const selStyle = {
    fontFamily: FB, fontSize: 13, fontWeight: 600, color: T.text, background: '#fff',
    border: `1px solid ${T.border2}`, borderRadius: 10, padding: '6px 10px',
    minHeight: cel ? 44 : 36, maxWidth: '100%', boxSizing: 'border-box',
    ...(cel ? { flex: '1 1 140px', minWidth: 0 } : {}),
  };

  const renderPendientes = () => (
    <Columna titulo="Pendientes" count={pendientes.length} color={T.text2} fondo="#EEF2F8" vacio="No quedan pendientes en este filtro.">
      {pendientes.map((t) => (
        <CardTarea key={t.id} onClick={() => onAbrir(t)}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'flex-start' }}>
            <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, lineHeight: 1.25 }}>{t.titulo}</div>
            {t.tipo === 'produccion' && t.tandas != null && <Pastilla>×{fmtTandas(t.tandas)}</Pastilla>}
          </div>
          {(t.es_evento || t.articulo_id != null) && (
            <div style={{ marginTop: 5 }}>
              <Pastilla color="#5B21B6" fondo="#EDE9FE">🎉 {t.evento_nombre || 'Evento'}</Pastilla>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12, color: T.text3, marginTop: 6 }}>
            {t.plaza && <span>📍 {t.plaza}</span>}
            {t.turno && <span>🕒 {t.turno}</span>}
            <span>👤 {t.responsable || 'Sin asignar'}</span>
            {t.minutos_estimados != null && <span>⏱ {fmtMin(t.minutos_estimados)}</span>}
          </div>
          {t.rinde_esperado != null && (
            <div style={{ fontSize: 12, color: T.text2, marginTop: 4 }}>
              Tiene que rendir <b>{fmtCant(t.rinde_esperado, t.unidad)}</b>
            </div>
          )}
        </CardTarea>
      ))}
    </Columna>
  );

  const renderEnCurso = () => (
    <Columna titulo="En curso ahora" count={enCurso.length} color="#1E87B5" fondo="#E3F4FB" vacio="Nadie tiene una tarea corriendo ahora.">
      {enCurso.map((t) => (
        <CardTarea key={t.id} onClick={() => onAbrir(t)} borde={t.corriendo ? '#1E87B5' : T.warn}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'flex-start' }}>
            <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, lineHeight: 1.25 }}>{t.titulo}</div>
            <Pastilla color={t.corriendo ? '#1E87B5' : '#8A6418'} fondo={t.corriendo ? '#E3F4FB' : '#FBF3E2'}>
              {t.corriendo ? '● ' : '❚❚ '}
              <RelojVivo segundosBase={t.segundos} corriendo={t.corriendo} fetchedAt={fetchedAtRef.current} />
            </Pastilla>
          </div>
          {(t.es_evento || t.articulo_id != null) && (
            <div style={{ marginTop: 5 }}>
              <Pastilla color="#5B21B6" fondo="#EDE9FE">🎉 {t.evento_nombre || 'Evento'}</Pastilla>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12, color: T.text3, marginTop: 6 }}>
            <span>👤 <b style={{ color: T.text }}>{t.responsable || 'Equipo'}</b></span>
            {t.plaza && <span>📍 {t.plaza}</span>}
            {t.minutos_estimados != null && <span>Est. {fmtMin(t.minutos_estimados)}</span>}
          </div>
          {(t.notas > 0 || t.cambios_count > 0) && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              {t.cambios_count > 0 && <Pastilla color="#8A6418" fondo="#FBF3E2">🔁 {t.cambios_count} cambio{t.cambios_count > 1 ? 's' : ''}</Pastilla>}
              {t.notas > 0 && <Pastilla color={T.accentTxt} fondo="#EEF8FD">💬 {t.notas} obs.</Pastilla>}
            </div>
          )}
        </CardTarea>
      ))}
    </Columna>
  );

  const renderTerminadas = () => (
    <Columna
      titulo="Terminadas · para marchar"
      count={hechasPorRevisar.length}
      color="#16804E"
      fondo="#E4F6EC"
      vacio={hechasMarchadas.length ? 'Todas las terminadas de hoy ya fueron marchadas ✓' : 'Todavía no llegó ninguna tarea terminada.'}
    >
      {hechasPorRevisar.map((t) => {
        const rindeBajo = t.rinde_esperado != null && t.rinde_real != null && Number(t.rinde_real) < Number(t.rinde_esperado);
        return (
          <CardTarea key={t.id} onClick={() => onAbrir(t)} borde="#1FA866">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'flex-start' }}>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, lineHeight: 1.25 }}>{t.titulo}</div>
              <span style={{ fontSize: 11.5, color: T.text3, whiteSpace: 'nowrap' }}>{horaCorta(t.terminada_at)}</span>
            </div>
            {(t.es_evento || t.articulo_id != null) && (
              <div style={{ marginTop: 5 }}>
                <Pastilla color="#5B21B6" fondo="#EDE9FE">🎉 {t.evento_nombre || 'Evento'}</Pastilla>
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 12, color: T.text2, marginTop: 6 }}>
              <span>👤 <b>{t.responsable || 'Equipo'}</b></span>
              {t.plaza && <span>📍 {t.plaza}</span>}
              {t.segundos > 0 && <span>⏱ {fmtMin(t.segundos / 60)}</span>}
            </div>
            {t.rinde_real != null && (
              <div style={{ fontSize: 12.5, marginTop: 5, color: rindeBajo ? '#B45309' : '#16804E', fontWeight: 700 }}>
                Rindió {fmtCant(t.rinde_real, t.unidad)}
                {t.rinde_esperado != null && <span style={{ fontWeight: 400, color: T.text3 }}> (esperado {fmtCant(t.rinde_esperado, t.unidad)})</span>}
              </div>
            )}
            {t.ultima_nota && (
              <div style={{ fontSize: 12, color: T.text2, background: '#F6F8FC', borderRadius: 8, padding: '5px 8px', marginTop: 6, borderLeft: `3px solid ${T.accent}` }}>
                💬 {t.ultima_nota}
              </div>
            )}
            {t.cambios_count > 0 && (
              <div style={{ marginTop: 6 }}>
                <Pastilla color="#8A6418" fondo="#FBF3E2">🔁 {t.cambios_count} cambio{t.cambios_count > 1 ? 's' : ''} de ingrediente</Pastilla>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {puedeMarchar && (
                <Boton chico primario deshabilitado={ocupadoId === t.id} onClick={(e) => marchar(e, t, true)}
                  style={cel ? { minHeight: 44, flex: '1 1 130px' } : undefined}>
                  {ocupadoId === t.id ? 'Marcando…' : '✓ Marchar'}
                </Boton>
              )}
              <Boton chico onClick={(e) => { e.stopPropagation(); onAbrir(t); }}
                style={cel ? { minHeight: 44, flex: '1 1 130px' } : undefined}>🏷 Ver / Etiquetas</Boton>
            </div>
          </CardTarea>
        );
      })}

      {hechasMarchadas.length > 0 && (
        <div style={{ marginTop: 6, borderTop: `1px dashed ${T.border2}`, paddingTop: 8 }}>
          <button type="button" onClick={() => setVerMarchadas((v) => !v)}
            style={{ all: 'unset', cursor: 'pointer', fontFamily: FB, fontSize: 12.5, fontWeight: 700, color: T.text3, display: 'flex', alignItems: 'center', gap: 6, minHeight: cel ? 44 : 28 }}>
            <span>{verMarchadas ? '▾' : '▸'} Ya marchadas ({hechasMarchadas.length})</span>
          </button>
          {verMarchadas && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {hechasMarchadas.map((t) => (
                <CardTarea key={t.id} onClick={() => onAbrir(t)} tenue>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                    <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 13, color: T.text2 }}>{t.titulo}</div>
                    <span style={{ fontSize: 11, color: T.text3 }}>{horaCorta(t.marchada_at)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 4, fontSize: 12, color: T.text3 }}>
                    <span>{t.responsable || 'Equipo'}{t.rinde_real != null ? ` · ${fmtCant(t.rinde_real, t.unidad)}` : ''}</span>
                    {puedeMarchar && (
                      <button type="button" onClick={(e) => marchar(e, t, false)} disabled={ocupadoId === t.id}
                        style={{ all: 'unset', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: T.accentTxt, minHeight: cel ? 44 : 24, display: 'inline-flex', alignItems: 'center', padding: cel ? '0 8px' : 0 }}>
                        Deshacer
                      </button>
                    )}
                  </div>
                </CardTarea>
              ))}
            </div>
          )}
        </div>
      )}
    </Columna>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FB }}>
      {recCocina.visible && pasoCocina && (
        <SpotlightTour
          key={pasoCocina.k}
          targetRef={pasoCocina.ref}
          pose={recCocina.paso === 1 ? 'presenta' : 'senala'}
          placement="bottom"
          text={pasoCocina.t}
          {...recCocina.props(recCocina.paso)}
        />
      )}
      {/* Barra de control en vivo */}
      <div ref={barraRef} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', maxWidth: '100%' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, background: '#E4F6EC', color: '#16804E', fontSize: 12, fontWeight: 700 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1FA866', display: 'inline-block' }} />
          En vivo{ultimaAct ? ` · ${ultimaAct.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}` : ''}
        </div>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
          <Boton chico onClick={() => setDia((d) => sumarDias(d, -1))} title="Día anterior" style={btnIconTouch}>‹</Boton>
          <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 13.5, color: T.text, minWidth: 86, textAlign: 'center' }}>
            {dia === hoy ? `Hoy · ${diaLargo(dia)}` : diaLargo(dia)}
          </span>
          <Boton chico onClick={() => setDia((d) => sumarDias(d, 1))} title="Día siguiente" style={btnIconTouch}>›</Boton>
          {dia !== hoy && <Boton chico onClick={() => setDia(hoy)} style={btnTouch}>HOY</Boton>}
        </div>

        {(ctx?.turnos || []).length > 0 && (
          <select aria-label="Filtrar por turno" value={turnoId} onChange={(e) => setTurnoId(e.target.value)} style={selStyle}>
            <option value="todos">Todos los turnos</option>
            {ctx.turnos.map((x) => <option key={x.id} value={String(x.id)}>{x.nombre}</option>)}
          </select>
        )}

        {(ctx?.plazas || []).length > 0 && (
          <select aria-label="Filtrar por plaza" value={plazaId} onChange={(e) => setPlazaId(e.target.value)} style={selStyle}>
            <option value="todas">Todas las plazas</option>
            {ctx.plazas.map((p) => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
          </select>
        )}

        <Boton chico onClick={() => cargar({ silencioso: false })} title="Actualizar ahora" style={btnIconTouch}>↻</Boton>

        {!cel && <div style={{ flex: 1 }} />}

        {/* Accesos rápidos de la estación cocina */}
        <span ref={colaRef} style={{ display: 'inline-flex', ...(cel ? { width: '100%' } : {}) }}>
          <Boton chico activo={colaAbierta} onClick={() => setColaAbierta((x) => !x)}
            style={{
              ...(nCola > 0 && !colaAbierta ? { borderColor: '#1E87B5', background: '#E3F4FB', color: '#0F5C7E', fontWeight: 700 } : {}),
              ...(cel ? { minHeight: 44, width: '100%' } : {}),
            }}>
            🖨 Cola de impresión{nCola > 0 && <Pastilla color="#fff" fondo="#1E87B5" style={{ marginLeft: 5 }}>{nCola}</Pastilla>}
          </Boton>
        </span>
        {onAbrirEtiquetasSueltas && <Boton chico onClick={onAbrirEtiquetasSueltas} style={cel ? { minHeight: 44, flex: '1 1 140px' } : undefined}>🏷 Etiqueta suelta</Boton>}
        {onIrVista && <Boton chico onClick={() => onIrVista('novedades')} style={cel ? { minHeight: 44, flex: '1 1 110px' } : undefined}>📣 Novedades</Boton>}
        {onIrVista && <Boton chico onClick={() => onIrVista('registros')} style={cel ? { minHeight: 44, flex: '1 1 110px' } : undefined}>⚖ Mermas</Boton>}
        {onIrMantenimiento && <Boton chico onClick={onIrMantenimiento} style={cel ? { minHeight: 44, flex: '1 1 140px' } : undefined}>🔧 Mantenimiento</Boton>}
      </div>

      {/* Aviso discreto si es Estación Cocina (solo lectura de planificación) */}
      {ctx?.pantalla && !ctx?.planifica && (
        <div style={{ fontSize: 12, color: T.text3, background: '#F6F8FC', border: `1px solid ${T.border}`, borderRadius: 10, padding: '7px 10px' }}>
          <b>Estación Cocina:</b> ves todas las tareas que ejecutan los cocineros desde sus celulares, podés marchar las terminadas e imprimir la cola de etiquetas. Para crear, mover o borrar tareas se requiere sesión de Jefe de cocina, Admin o Dueño.
        </div>
      )}

      {/* Bandeja desplegable de Cola de impresión (no interrumpe el trabajo) */}
      {colaAbierta && (
        <div style={{ border: `1.5px solid ${nCola > 0 ? '#1E87B5' : T.border2}`, borderRadius: 14, background: '#F8FBFE', padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
            <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14.5, color: T.text }}>
              🖨 Cola de impresión de Cocina {nCola > 0 ? `(${nCola} pendiente${nCola > 1 ? 's' : ''})` : '(al día)'}
            </div>
            <Boton chico onClick={() => setColaAbierta(false)} style={btnTouch}>Ocultar</Boton>
          </div>
          {!nCola ? (
            <Texto sutil>No hay etiquetas pendientes. Cuando un cocinero toque «Enviar a cola de Cocina» desde su celular, aparece acá sin interrumpir.</Texto>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cola.pendientes.map((item) => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: '#fff', border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 10px' }}>
                  <div style={{ flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: T.text }}>{item.titulo}</div>
                    <div style={{ fontSize: 12, color: T.text3 }}>
                      <b>{item.copias} {item.copias === 1 ? 'etiqueta' : 'etiquetas'}</b> · pidió {item.solicitada_por_nombre} · {horaCorta(item.solicitada_at)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, ...(cel ? { width: '100%' } : {}) }}>
                    <Boton chico primario onClick={() => imprimirDeCola(item)} style={cel ? { minHeight: 44, flex: 1 } : undefined}>🖨 Imprimir ahora</Boton>
                    <Boton chico onClick={() => descartarDeCola(item)} title="Quitar de la cola" style={btnIconTouch}>✕</Boton>
                  </div>
                </div>
              ))}
            </div>
          )}
          {cola.recientes.length > 0 && (
            <details style={{ marginTop: 10 }}>
              <summary style={{ cursor: 'pointer', fontSize: 12, color: T.text3, fontWeight: 600, minHeight: cel ? 36 : undefined, display: 'flex', alignItems: 'center' }}>
                Últimas impresas desde la cola ({cola.recientes.length})
              </summary>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                {cola.recientes.map((item) => (
                  <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 12, color: T.text3, padding: '6px 0', borderBottom: `1px solid ${T.border}` }}>
                    <span style={{ flex: '1 1 180px', minWidth: 0, overflowWrap: 'anywhere' }}><b style={{ color: T.text2 }}>{item.titulo}</b> · ×{item.copias} · {item.solicitada_por_nombre} · impresa {horaCorta(item.impresa_at)}</span>
                    <button type="button" onClick={() => imprimirDeCola(item)} style={{ all: 'unset', cursor: 'pointer', color: T.accentTxt, fontWeight: 700, minHeight: cel ? 44 : 24, display: 'inline-flex', alignItems: 'center', padding: cel ? '0 8px' : 0 }}>Reimprimir</button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {/* Tablero de 3 columnas (en celular, selector de 3 pestañas) */}
      <div ref={tableroRef}>
      {cargando && !tareas.length ? (
        <Texto sutil>Cargando tablero de cocina…</Texto>
      ) : cel ? (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, marginBottom: 10 }}>
            {[
              ['terminadas', `Hechas (${hechasPorRevisar.length})`],
              ['en_curso', `En curso (${enCurso.length})`],
              ['pendientes', `Pend. (${pendientes.length})`],
            ].map(([k, l]) => (
              <Boton key={k} chico activo={colMovil === k} onClick={() => setColMovil(k)}
                style={{ minHeight: 44, padding: '0 6px', fontSize: 12, minWidth: 0, width: '100%' }}>
                {l}
              </Boton>
            ))}
          </div>
          {colMovil === 'pendientes' && renderPendientes()}
          {colMovil === 'en_curso' && renderEnCurso()}
          {colMovil === 'terminadas' && renderTerminadas()}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, alignItems: 'start' }}>
          {renderPendientes()}
          {renderEnCurso()}
          {renderTerminadas()}
        </div>
      )}
      </div>
    </div>
  );
}

function Columna({ titulo, count, color, fondo, vacio, children }) {
  const hayHijos = React.Children.toArray(children).some(Boolean);
  return (
    <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 14, padding: 10, display: 'flex', flexDirection: 'column', gap: 8, minHeight: 180 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
        <span style={{ fontFamily: FT, fontWeight: 800, fontSize: 14, color: T.text }}>{titulo}</span>
        <Pastilla color={color} fondo={fondo}>{count}</Pastilla>
      </div>
      {hayHijos ? children : <div style={{ fontSize: 12.5, color: T.text3, padding: '16px 8px', textAlign: 'center' }}>{vacio}</div>}
    </div>
  );
}

function CardTarea({ children, onClick, borde, tenue = false }) {
  return (
    <div onClick={onClick} style={{
      cursor: 'pointer', background: '#fff', borderRadius: 12, padding: '10px 11px',
      border: `1px solid ${borde || T.border2}`, borderLeft: borde ? `4px solid ${borde}` : `1px solid ${T.border2}`,
      opacity: tenue ? 0.72 : 1, boxShadow: T.sombraSuave,
    }}>
      {children}
    </div>
  );
}
