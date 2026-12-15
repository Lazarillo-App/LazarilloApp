// src/componentes/produccion/ProgramarModal.jsx
// Programar producción: un elaborado, un artículo con receta (ideal para eventos / producciones
// puntuales sin crear elaborados ni alterar la carta), mise en place o una tarea libre.
// Lo que el jefe dejó fijo para el elaborado (minutos por tanda, plaza y responsable) se propone solo.
import React, { useEffect, useMemo, useState } from 'react';
import { T, FB } from '@/componentes/ui/temaDiego';
import { Modal, Boton, Campo, Entrada, Selector, Texto } from './ui';
import { diaLargo, fmtTandas, fmtMin, unidadCorta } from './util';

const TANDAS = [0.5, 1, 1.5, 2, 3];
const TANDAS_ARTICULO = [10, 20, 30, 50, 80];

export default function ProgramarModal({
  abierto, onCerrar, onGuardar, ctx, elaborados, articulos = [], dias, inicial, cel, sugerencias,
}) {
  const [tipo, setTipo] = useState('produccion');
  const [buscar, setBuscar] = useState('');
  const [insumoId, setInsumoId] = useState(null);
  const [articuloId, setArticuloId] = useState(null);
  const [esEvento, setEsEvento] = useState(false);
  const [eventoNombre, setEventoNombre] = useState('');
  const [titulo, setTitulo] = useState('');
  const [tandas, setTandas] = useState('1');
  const [fechas, setFechas] = useState([]);
  const [turno, setTurno] = useState('');
  const [resp, setResp] = useState('');
  const [plaza, setPlaza] = useState('');
  const [minutos, setMinutos] = useState('');
  const [minTocado, setMinTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!abierto) return;
    const initTipo = inicial?.articulo_id != null ? 'articulo' : (inicial?.tipo || 'produccion');
    setTipo(initTipo);
    setBuscar('');
    setInsumoId(inicial?.insumo_id || null);
    setArticuloId(inicial?.articulo_id ?? null);
    setEsEvento(initTipo === 'articulo' ? true : !!inicial?.es_evento);
    setEventoNombre(inicial?.evento_nombre || '');
    setTitulo('');
    setTandas(inicial?.tandas ? String(inicial.tandas) : (initTipo === 'articulo' ? '20' : '1'));
    setError('');
    setFechas(inicial?.fecha ? [inicial.fecha] : []);
    setTurno(inicial?.turno_id ? String(inicial.turno_id) : String(ctx?.turnos?.[0]?.id ?? ''));
    setResp(inicial?.responsable_user_id ? String(inicial.responsable_user_id) : '');
    setPlaza(inicial?.plaza_id ? String(inicial.plaza_id) : '');
    setMinutos('');
    setMinTocado(false);
  }, [abierto, inicial, ctx]);

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo);
    setBuscar('');
    setError('');
    if (nuevoTipo === 'articulo') {
      setEsEvento(true);
      if (tandas === '1') setTandas('20');
    } else if (tipo === 'articulo') {
      setEsEvento(false);
      if (tandas === '20') setTandas('1');
    }
  };

  const elab = useMemo(() => elaborados.find((e) => e.insumo_id === insumoId) || null, [elaborados, insumoId]);
  const art = useMemo(() => articulos.find((a) => a.articulo_id === articuloId) || null, [articulos, articuloId]);
  const sug = useMemo(() => (sugerencias?.items || []).find((x) => x.insumo_id === insumoId) || null, [sugerencias, insumoId]);
  const k = Number(String(tandas).replace(',', '.'));

  // Al elegir el elaborado: su plaza/responsable de siempre (si la celda no los fijó) y el estimado.
  useEffect(() => {
    if (!elab || tipo !== 'produccion') return;
    if (!inicial?.responsable_user_id && elab.responsable_user_id) setResp(String(elab.responsable_user_id));
    if (!inicial?.plaza_id && elab.plaza_id) setPlaza(String(elab.plaza_id));
  }, [elab, tipo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (minTocado || tipo !== 'produccion') return;
    const base = elab?.minutos_tanda ?? elab?.minutos_reales_tanda;
    setMinutos(base != null && k > 0 ? String(Math.round(base * k)) : '');
  }, [elab, k, minTocado, tipo]);

  const filtradosElab = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const l = q ? elaborados.filter((e) => `${e.nombre} ${e.rubro || ''}`.toLowerCase().includes(q)) : elaborados;
    return l.slice(0, 60);
  }, [buscar, elaborados]);

  const filtradosArt = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const l = q ? articulos.filter((a) => `${a.nombre} ${a.rubro || ''}`.toLowerCase().includes(q)) : articulos;
    return l.slice(0, 60);
  }, [buscar, articulos]);

  const equipo = (ctx?.equipo || []).map((u) => ({
    value: String(u.id),
    label: `${u.nombre}${u.jefe ? ' · jefe' : u.rol !== 'staff' ? ` · ${u.rol === 'owner' ? 'dueño' : 'admin'}` : ''}`,
  }));
  const toggleFecha = (d) => setFechas((f) => (f.includes(d) ? f.filter((x) => x !== d) : [...f, d].sort()));

  const valido = fechas.length > 0 && (
    tipo === 'produccion' ? insumoId && k > 0
      : tipo === 'articulo' ? articuloId != null && k > 0
        : tipo === 'mise_en_place' ? !!plaza
          : titulo.trim()
  );

  const guardar = async () => {
    if (!valido) return;
    setGuardando(true); setError('');
    const eventoPayload = tipo !== 'mise_en_place'
      ? { es_evento: !!esEvento, evento_nombre: esEvento ? (eventoNombre.trim() || null) : null }
      : {};
    const base = {
      turno_id: Number(turno) || null,
      responsable_user_id: Number(resp) || null,
      plaza_id: Number(plaza) || null,
      minutos_estimados: minutos === '' ? null : Number(minutos),
      ...eventoPayload,
      ...(tipo === 'produccion'
        ? { insumo_id: insumoId, tandas: k }
        : tipo === 'articulo'
          ? { articulo_id: articuloId, tandas: k }
          : tipo === 'mise_en_place'
            ? { tipo: 'mise_en_place' }
            : { titulo: titulo.trim() }),
    };
    const err = await onGuardar(fechas.map((fecha) => ({ ...base, fecha })));
    setGuardando(false);
    if (err) setError(err); else onCerrar();
  };

  const tabStyle = cel ? { minHeight: 44, flex: '1 1 130px', justifyContent: 'center' } : undefined;

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Programar producción" cel={cel} ancho={640}
      pie={<>
        {error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5, marginRight: 'auto' }}>{error}</span>}
        <Boton onClick={onCerrar} style={cel ? { minHeight: 44 } : undefined}>Cancelar</Boton>
        <Boton primario deshabilitado={!valido || guardando} onClick={guardar} style={cel ? { minHeight: 44 } : undefined}>
          {guardando ? 'Guardando…' : fechas.length > 1 ? `Programar ${fechas.length} días` : 'Programar'}
        </Boton>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Boton activo={tipo === 'produccion'} onClick={() => cambiarTipo('produccion')} style={tabStyle}>Elaborado</Boton>
          <Boton activo={tipo === 'articulo'} onClick={() => cambiarTipo('articulo')} style={tabStyle}>🎉 Artículo / Evento</Boton>
          <Boton activo={tipo === 'mise_en_place'} onClick={() => cambiarTipo('mise_en_place')} style={tabStyle}>Mise en place</Boton>
          <Boton activo={tipo === 'otra'} onClick={() => cambiarTipo('otra')} style={tabStyle}>Otra tarea</Boton>
        </div>

        {tipo === 'produccion' ? (
          <Campo label="Elaborado">
            {elab ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: `1px solid ${T.border2}`, borderRadius: 10, background: T.head }}>
                <div style={{ flex: 1, fontFamily: FB }}>
                  <div style={{ fontWeight: 600, color: T.text, fontSize: 14 }}>{elab.nombre}</div>
                  <div style={{ fontSize: 11.5, color: T.text3 }}>
                    {elab.rubro || 'Sin rubro'}{elab.rinde_tanda != null && ` · 1 tanda rinde ${elab.rinde_tanda} ${unidadCorta(elab.unidad)}`}
                    {elab.tandas_semana ? ` · suele hacerse ${fmtTandas(elab.tandas_semana)} por semana` : ''}
                  </div>
                  {sug?.sugeridas != null && (
                    <div style={{ fontSize: 12, color: T.accentTxt, marginTop: 2 }}>
                      Según ventas: {fmtTandas(sug.sugeridas)} tandas esta semana · programado {fmtTandas(sug.programadas)}{sug.faltan > 0 ? ` · faltan ${fmtTandas(sug.faltan)}` : ' · cubierto'}
                    </div>
                  )}
                </div>
                <Boton chico onClick={() => setInsumoId(null)}>Cambiar</Boton>
              </div>
            ) : (
              <>
                <Entrada autoFocus placeholder={`Buscar entre ${elaborados.length} elaborados con receta…`} value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                <div style={{ maxHeight: 220, overflowY: 'auto', border: `1px solid ${T.border}`, borderRadius: 10, marginTop: 4 }}>
                  {!filtradosElab.length && <Texto sutil style={{ padding: 12 }}>No hay elaborados con receta que coincidan.</Texto>}
                  {filtradosElab.map((e) => (
                    <div key={e.insumo_id} onClick={() => setInsumoId(e.insumo_id)}
                      style={{ padding: cel ? '11px 10px' : '8px 10px', cursor: 'pointer', borderBottom: `1px solid ${T.border}`, fontFamily: FB, display: 'flex', gap: 8 }}>
                      <span style={{ flex: 1, color: T.text, fontSize: 13.5 }}>{e.nombre}</span>
                      <span style={{ color: T.text3, fontSize: 11.5 }}>{e.rubro || ''}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Campo>
        ) : tipo === 'articulo' ? (
          <Campo label="Artículo de carta (con receta)" ayuda="Usa la receta del artículo escalada para esta producción puntual, sin crear elaborados ni alterar la carta.">
            {art ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', border: '1px solid #C4B5FD', borderRadius: 10, background: '#F5F3FF' }}>
                <div style={{ flex: 1, fontFamily: FB }}>
                  <div style={{ fontWeight: 700, color: T.text, fontSize: 14 }}>{art.nombre}</div>
                  <div style={{ fontSize: 11.5, color: T.text3 }}>
                    {art.rubro || 'Sin rubro'} · 1 tanda rinde {art.rinde_tanda} {unidadCorta(art.unidad)} · {art.ingredientes} ingr.
                  </div>
                </div>
                <Boton chico onClick={() => setArticuloId(null)}>Cambiar</Boton>
              </div>
            ) : (
              <>
                <Entrada autoFocus placeholder={`Buscar entre ${articulos.length} artículos con receta (ej. Pan Bao)…`} value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                <div style={{ maxHeight: 220, overflowY: 'auto', border: `1px solid ${T.border}`, borderRadius: 10, marginTop: 4 }}>
                  {!filtradosArt.length && <Texto sutil style={{ padding: 12 }}>No hay artículos con receta cargada que coincidan.</Texto>}
                  {filtradosArt.map((a) => (
                    <div key={a.articulo_id} onClick={() => setArticuloId(a.articulo_id)}
                      style={{ padding: cel ? '11px 10px' : '8px 10px', cursor: 'pointer', borderBottom: `1px solid ${T.border}`, fontFamily: FB, display: 'flex', gap: 8 }}>
                      <span style={{ flex: 1, color: T.text, fontSize: 13.5 }}>{a.nombre}</span>
                      <span style={{ color: T.text3, fontSize: 11.5 }}>{a.rubro || ''}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Campo>
        ) : tipo === 'mise_en_place' ? (
          <Texto sutil>Armar la plaza al empezar el turno. Lo que se deja (sal, aceite, salsas…) sale de la plantilla de la plaza y cuenta como consumo al terminar.</Texto>
        ) : (
          <Campo label="Qué hay que hacer" ayuda="Para tareas que no son un elaborado: limpiar la cámara, armar un pedido…">
            <Entrada autoFocus value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Limpieza de cámara" />
          </Campo>
        )}

        {(tipo === 'produccion' || tipo === 'articulo') && (
          <Campo
            label={tipo === 'articulo' ? 'Cantidad (tandas / porciones)' : 'Tandas'}
            ayuda={(() => {
              const ref = tipo === 'articulo' ? art : elab;
              return ref?.rinde_tanda != null && k > 0
                ? `Rinde ${(ref.rinde_tanda * k).toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${unidadCorta(ref.unidad)}`
                : '1 tanda = la receta completa';
            })()}
          >
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {(tipo === 'articulo' ? TANDAS_ARTICULO : TANDAS).map((n) => (
                <Boton key={n} chico activo={k === n} onClick={() => setTandas(String(n))} style={cel ? { minHeight: 40, minWidth: 44 } : undefined}>
                  {tipo === 'articulo' ? `×${n}` : fmtTandas(n)}
                </Boton>
              ))}
              <Entrada inputMode="decimal" value={tandas} onChange={(e) => setTandas(e.target.value)} style={{ width: 84 }} aria-label="Otra cantidad" />
            </div>
          </Campo>
        )}

        {tipo !== 'mise_en_place' && (
          <div style={{ background: esEvento ? '#F5F3FF' : T.head, border: `1px solid ${esEvento ? '#C4B5FD' : T.border}`, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontFamily: FB, fontSize: 13, fontWeight: 600, color: esEvento ? '#5B21B6' : T.text }}>
              <input
                type="checkbox"
                checked={esEvento}
                onChange={(e) => setEsEvento(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#6D28D9', cursor: 'pointer' }}
              />
              <span>Producción de evento / puntual (no se repite sola la semana siguiente)</span>
            </label>
            {esEvento && (
              <Entrada
                value={eventoNombre}
                maxLength={80}
                onChange={(e) => setEventoNombre(e.target.value)}
                placeholder="Etiqueta del evento (opcional · ej.: Evento sábado · 80 pax)"
              />
            )}
          </div>
        )}

        <Campo label="Días" ayuda="Podés elegir varios: se crea una tarea por día.">
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {dias.map((d) => <Boton key={d} chico activo={fechas.includes(d)} onClick={() => toggleFecha(d)} style={cel ? { minHeight: 40 } : undefined}>{diaLargo(d)}</Boton>)}
          </div>
        </Campo>

        <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr' : '1fr 1fr', gap: 12 }}>
          <Campo label="Turno">
            <Selector value={turno} onChange={setTurno} vacio="Sin turno" opciones={(ctx?.turnos || []).map((t) => ({ value: String(t.id), label: `${t.nombre}${t.desde ? ` (${t.desde}${t.hasta ? `–${t.hasta}` : ''})` : ''}` }))} />
          </Campo>
          <Campo label="Responsable">
            <Selector value={resp} onChange={setResp} vacio="Sin asignar (la toma quien pueda)" opciones={equipo} />
          </Campo>
          <Campo label={tipo === 'mise_en_place' ? 'Plaza (obligatoria)' : 'Plaza'}>
            <Selector value={plaza} onChange={setPlaza} vacio="Sin plaza" opciones={(ctx?.plazas || []).map((p) => ({ value: String(p.id), label: p.sector ? `${p.nombre} · ${p.sector}` : p.nombre }))} />
          </Campo>
          <Campo label="Tiempo estimado (min)" ayuda={minutos ? fmtMin(minutos) : 'Lo organiza el jefe; se aprende de lo que se va produciendo.'}>
            <Entrada inputMode="numeric" value={minutos} onChange={(e) => { setMinTocado(true); setMinutos(e.target.value.replace(/[^\d]/g, '')); }} placeholder="Ej.: 45" />
          </Campo>
        </div>
      </div>
    </Modal>
  );
}
