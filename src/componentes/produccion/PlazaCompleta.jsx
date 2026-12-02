// src/componentes/produccion/PlazaCompleta.jsx
// «Plaza completa» (usuaria 02/12/2026): el cocinero marca su plaza al empezar o al terminar el turno —todo lo
// del mise en place está ok, o qué faltaba— y queda en su reporte. El jefe/dueño/admin ve los de todos por persona.
//  · PlazaCompletaModal: la marca (plaza, momento, turno, lista para tildar, nota).
//  · MiPlaza: la tarjeta de arriba de «Mis tareas» con el botón y lo que marcó hoy.
//  · ControlesPlaza: el reporte (de la semana) agrupado por persona.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { ProduccionAPI } from '@/servicios/apiProduccion';
import { Modal, Boton, Campo, Entrada, Selector, Texto, Vacio } from './ui';
import { isoHoy, diaLargo, textoError } from './util';

const MOMENTO = { inicio: 'Al empezar el turno', fin: 'Al terminar el turno' };
const ahoraHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** El turno que está corriendo ahora (o el primero). */
function turnoActual(turnos = []) {
  const h = ahoraHHMM();
  const t = turnos.find((x) => x.desde && x.hasta && (x.desde <= x.hasta ? h >= x.desde && h < x.hasta : h >= x.desde || h < x.hasta));
  return t || turnos[0] || null;
}
const hora = (s) => new Date(s).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

export function PlazaCompletaModal({ abierto, onCerrar, businessId, ctx, cel, plazaInicial, momentoInicial, onGuardado }) {
  const plazas = useMemo(() => ctx?.plazas || [], [ctx]);
  const [mise, setMise] = useState(null);
  const [plaza, setPlaza] = useState('');
  const [momento, setMomento] = useState('inicio');
  const [turno, setTurno] = useState('');
  const [ok, setOk] = useState({});
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) return;
    setError(''); setNota(''); setGuardando(false);
    setPlaza(String(plazaInicial || plazas[0]?.id || ''));
    setMomento(momentoInicial || 'inicio');
    setTurno(String(turnoActual(ctx?.turnos)?.id || ''));
    ProduccionAPI.mise(businessId).then((r) => setMise(r.porPlaza || {})).catch((e) => setError(textoError(e)));
  }, [abierto, businessId, plazaInicial, momentoInicial, plazas, ctx]);
  const lista = useMemo(() => (mise && plaza ? mise[plaza] || [] : []), [mise, plaza]);
  useEffect(() => { setOk(Object.fromEntries(lista.map((x) => [x.nombre, true]))); }, [lista]);
  if (!abierto) return null;

  const faltantes = lista.filter((x) => !ok[x.nombre]).map((x) => x.nombre);
  const guardar = async () => {
    if (!plaza) return;
    setGuardando(true); setError('');
    try {
      const r = await ProduccionAPI.marcarPlaza(businessId, plaza, { momento, turno_id: turno || null, faltantes, nota, fecha: isoHoy() });
      onGuardado?.(r);
      onCerrar();
    } catch (e) { setError(textoError(e)); setGuardando(false); }
  };
  const nombrePlaza = plazas.find((p) => String(p.id) === String(plaza))?.nombre || '';

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={560} titulo="✅ Plaza completa"
      pie={<>
        {error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5, marginRight: 'auto' }}>{error}</span>}
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton primario deshabilitado={!plaza || guardando} onClick={guardar} style={{ minHeight: cel ? 44 : undefined }}>
          {guardando ? 'Guardando…' : faltantes.length ? `Marcar · faltan ${faltantes.length}` : '✓ Está todo'}
        </Boton>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FB }}>
        {!plazas.length ? <Texto sutil>No hay plazas creadas.</Texto> : (
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: T.text3, marginBottom: 5 }}>PLAZA</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {plazas.map((p) => (
                <Boton key={p.id} activo={String(p.id) === String(plaza)} onClick={() => setPlaza(String(p.id))} style={cel ? { minHeight: 40 } : undefined}>{p.nombre}</Boton>
              ))}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.entries(MOMENTO).map(([k, l]) => (
              <Boton key={k} activo={momento === k} onClick={() => setMomento(k)} style={cel ? { minHeight: 40 } : undefined}>{k === 'inicio' ? '☀️ ' : '🌙 '}{l}</Boton>
            ))}
          </div>
          {(ctx?.turnos || []).length > 0 && (
            <Campo label="Turno" style={{ width: 150 }}>
              <Selector value={turno} onChange={setTurno} vacio="—" opciones={(ctx.turnos || []).map((t) => ({ value: String(t.id), label: t.nombre }))} />
            </Campo>
          )}
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: T.text3, marginBottom: 5 }}>
            MISE EN PLACE {nombrePlaza ? `· ${nombrePlaza.toUpperCase()}` : ''} <span style={{ fontWeight: 400 }}>(destildá lo que no está)</span>
          </div>
          {mise === null ? <Texto sutil>Cargando…</Texto> : !lista.length ? (
            <Texto sutil>Esta plaza no tiene mise en place cargado. Igual podés marcarla como completa.</Texto>
          ) : (
            <div style={{ border: `1px solid ${T.border}`, borderRadius: 12, overflow: 'hidden' }}>
              {lista.map((x, i) => (
                <label key={x.id ?? x.nombre} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: cel ? '11px 12px' : '8px 12px', cursor: 'pointer',
                  borderTop: i ? `1px solid ${T.border}` : 'none', background: ok[x.nombre] ? T.band : '#FDF0EF' }}>
                  <input type="checkbox" checked={!!ok[x.nombre]} onChange={(e) => setOk((o) => ({ ...o, [x.nombre]: e.target.checked }))}
                    style={{ width: 18, height: 18, accentColor: T.ok, flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, color: T.text, textDecoration: ok[x.nombre] ? 'none' : 'line-through', overflowWrap: 'anywhere' }}>{x.nombre}</span>
                  <span style={{ fontSize: 12.5, color: T.text3, whiteSpace: 'nowrap' }}>{x.cantidad != null ? `${String(x.cantidad).replace('.', ',')} ${x.unidad || ''}` : ''}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        <Campo label={faltantes.length ? 'Qué pasó (opcional, le llega al jefe)' : 'Nota (opcional)'}>
          <Entrada value={nota} maxLength={500} onChange={(e) => setNota(e.target.value)}
            placeholder={faltantes.length ? 'Ej.: no llegó la crema, avisé a compras' : ''} />
        </Campo>
        {faltantes.length > 0 && <Texto style={{ color: T.warn, fontSize: 12.5 }}>Queda como «faltaba: {faltantes.join(', ')}» y le avisa al jefe de cocina.</Texto>}
      </div>
    </Modal>
  );
}

/** Lo que marcó una persona: ✓ completa o ⚠ con faltantes. */
function FilaControl({ x, conNombre, cel }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr' : `${conNombre ? '150px ' : ''}150px 1fr`, gap: cel ? 2 : 10, padding: '8px 12px',
      borderTop: `1px solid ${T.border}`, fontSize: 13, alignItems: 'baseline' }}>
      {conNombre && <span style={{ fontWeight: 600, color: T.text }}>{x.usuario || '—'}</span>}
      <span style={{ color: T.text3, fontSize: 12.5, whiteSpace: 'nowrap' }}>{diaLargo(x.fecha)} · {hora(x.created_at)}</span>
      <span style={{ color: T.text, minWidth: 0, overflowWrap: 'anywhere' }}>
        {x.completa ? <span style={{ color: T.ok, fontWeight: 700 }}>✓ Completa</span> : <span style={{ color: T.warn, fontWeight: 700 }}>⚠ Faltaba {x.faltantes.join(', ')}</span>}
        <span style={{ color: T.text2 }}> · {x.plaza || 'Plaza'} · {x.momento === 'inicio' ? 'al empezar' : 'al terminar'}{x.turno ? ` (${x.turno})` : ''}</span>
        {x.nota && <span style={{ color: T.text3 }}> · «{x.nota}»</span>}
      </span>
    </div>
  );
}

/** Tarjeta de arriba de «Mis tareas»: marcar la plaza y lo que ya marcó hoy. */
export function MiPlaza({ businessId, ctx, cel, tareasHoy = [], onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const [hoy, setHoy] = useState([]);
  const cargar = useCallback(() => {
    ProduccionAPI.controlesPlaza(businessId, isoHoy(), isoHoy(), true).then((r) => setHoy(r.controles || [])).catch(() => {});
  }, [businessId]);
  useEffect(() => { cargar(); }, [cargar]);
  if (!(ctx?.plazas || []).length) return null;
  // Plaza de siempre: la de su mise en place (o cualquier tarea) de hoy.
  const plazaHoy = (tareasHoy.find((t) => t.tipo === 'mise_en_place' && t.plaza_id) || tareasHoy.find((t) => t.plaza_id))?.plaza_id || null;
  const yaInicio = hoy.some((x) => x.momento === 'inicio');
  return (
    <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 14, padding: '10px 12px', marginBottom: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text }}>🧂 Mi plaza</div>
        <div style={{ fontFamily: FB, fontSize: 12.5, color: T.text2 }}>
          {!hoy.length ? 'Marcá tu plaza al empezar y al terminar el turno.'
            : hoy.map((x) => `${x.completa ? '✓' : '⚠'} ${x.plaza} ${x.momento === 'inicio' ? 'al empezar' : 'al terminar'} ${hora(x.created_at)}`).join(' · ')}
        </div>
      </div>
      <Boton primario onClick={() => setAbierto(true)} style={{ minHeight: cel ? 44 : undefined, flex: cel ? '1 1 100%' : undefined }}>
        ✅ Marcar plaza completa
      </Boton>
      <PlazaCompletaModal abierto={abierto} onCerrar={() => setAbierto(false)} businessId={businessId} ctx={ctx} cel={cel}
        plazaInicial={plazaHoy} momentoInicial={yaInicio ? 'fin' : 'inicio'} onGuardado={() => { cargar(); onCambio?.(); }} />
    </div>
  );
}

/** Reporte de la semana. soloMias: lo propio (cocinero); si no, todos agrupados por persona (jefe/dueño/admin). */
export function ControlesPlaza({ businessId, desde, hasta, cel, soloMias, version = 0 }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setDatos(null);
    ProduccionAPI.controlesPlaza(businessId, desde, hasta, soloMias).then((r) => setDatos(r.controles || [])).catch((e) => setError(textoError(e)));
  }, [businessId, desde, hasta, soloMias, version]);
  if (error) return <Texto style={{ color: T.bad }}>{error}</Texto>;
  if (!datos) return <Texto sutil>Cargando…</Texto>;
  if (!datos.length) return <Vacio emoji="🧂" titulo="Sin plazas marcadas esta semana">Cada cocinero marca su plaza desde «Mis tareas» › «Marcar plaza completa», al empezar o al terminar el turno.</Vacio>;
  if (soloMias) {
    return (
      <div style={{ border: `1px solid ${T.border}`, borderRadius: 12, overflow: 'hidden', background: T.band }}>
        {datos.map((x) => <FilaControl key={x.id} x={x} cel={cel} />)}
      </div>
    );
  }
  const porPersona = new Map();
  for (const x of datos) { const k = x.usuario || '—'; if (!porPersona.has(k)) porPersona.set(k, []); porPersona.get(k).push(x); }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Texto sutil>Lo que marcó cada cocinero en su plaza (al empezar o al terminar el turno) esta semana.</Texto>
      {[...porPersona.entries()].map(([nombre, lista]) => {
        const incompletas = lista.filter((x) => !x.completa).length;
        return (
          <div key={nombre} style={{ border: `1px solid ${T.border}`, borderRadius: 12, overflow: 'hidden', background: T.band }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', padding: '9px 12px', background: T.head }}>
              <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, flex: 1 }}>{nombre}</span>
              <span style={{ fontSize: 12.5, color: T.text2 }}>{lista.length} {lista.length === 1 ? 'marca' : 'marcas'}{incompletas ? <b style={{ color: T.warn }}> · {incompletas} con faltantes</b> : ''}</span>
            </div>
            {lista.map((x) => <FilaControl key={x.id} x={x} cel={cel} />)}
          </div>
        );
      })}
    </div>
  );
}
