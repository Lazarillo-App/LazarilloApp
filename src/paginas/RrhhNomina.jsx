/* eslint-disable no-unused-vars */
// src/paginas/RrhhNomina.jsx
// RRHH › Nómina — alta y edición de empleados (ABM).
// La nómina se sincroniza sola con la réplica de MaxiRest cada vez que se abre
// RRHH (GET /config): los códigos nuevos entran y los dados de baja en MaxiRest
// se desactivan. Lo que se edita acá (nombre, apellido, sector, activo) no lo
// pisa la sync. Los empleados no se borran: se desactivan (tienen historia).

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import CampoFecha from '@/componentes/CampoFecha';
import { RrhhAPI } from '../servicios/apiRrhh';
import { useBusiness } from '../context/BusinessContext';
import ListaNegociosNomina, { useNominaParaUsar } from '../componentes/RrhhNominaCompartida';
import SpotlightTour from '../componentes/SpotlightTour';
import { usePasosHeader, usePasosPresentes } from '../componentes/asistente/pasosHeader';
import { useSectorGuia } from '../componentes/asistente/guias';
import { useRecorrido } from '../hooks/useRecorrido';
import { useCelular, ListaTarjetas } from '../componentes/base';

/* ───────── tema (el mismo de Cronogramas) ───────── */
const T = {
  bg: '#F3F6FA', band: '#FFFFFF', card: '#EAF1F8', head: '#F7FAFD',
  accent: '#5BC2EA', accentTxt: '#1E87B5', ink: '#15213E',
  text: '#15213E', text2: '#46587A', text3: '#8696B2',
  border: '#E2E9F2', border2: '#C9D6E6',
  ok: '#1FA866', warn: '#C8912B', bad: '#D64545', violet: '#8B5CF6',
  sombra: '0 20px 60px #15213E33', vacio: '#B9C7DA',
};
const FT = "'Sora', sans-serif";
const FB = "'Archivo', sans-serif";

const Boton = ({ children, onClick, activo, peligro, deshabilitado, title, grande, ancho }) => (
  <button onClick={deshabilitado ? undefined : onClick} title={title} style={{
    fontFamily: FB, fontWeight: 700, fontSize: grande ? 14 : 12.5, padding: grande ? '0 16px' : '6px 12px', borderRadius: 10,
    ...(grande ? { minHeight: 44 } : {}), ...(ancho ? { flex: 1 } : {}),
    cursor: deshabilitado ? 'default' : 'pointer', whiteSpace: 'nowrap',
    border: `1px solid ${peligro ? T.bad + '88' : activo ? T.accent : T.border2}`,
    background: activo ? T.accent : 'transparent',
    color: deshabilitado ? T.text3 : peligro ? T.bad : activo ? T.ink : T.text2,
    opacity: deshabilitado ? 0.5 : 1,
  }}>{children}</button>
);
const Etiqueta = ({ color, children, title }) => (
  <span title={title} style={{
    display: 'inline-block', fontFamily: FB, fontSize: 11, fontWeight: 700, color,
    border: `1px solid ${color}55`, background: color + '12', borderRadius: 7, padding: '1px 7px', whiteSpace: 'nowrap',
  }}>{children}</span>
);
const ddmmaaaa = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const nombreDe = (e) => `${e.nombre || ''}${e.apellido ? ` ${e.apellido}` : ''}`.trim();
const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const bajaDe = (e) => e.fechaBaja || e.bajaMaxi || null;
// Lunes de la semana de una fecha AAAA-MM-DD (para ordenar por el último cronograma en que estuvo).
const semanaDe = (iso) => {
  if (!iso) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
// Celular: chips del alto del dedo (44 px, regla «Vista celular»).
const CHIP_GRANDE = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 44, padding: '0 12px', fontSize: 12.5, borderRadius: 10 };

/* Chip de estado clickeable: Activo → dar de baja · Inactivo → reactivar.
   Al pasar el mouse dice qué va a hacer. */
function ChipEstado({ empleado, onBaja, onReactivar, grande }) {
  const [hover, setHover] = useState(false);
  const activo = empleado.activo !== false;
  const baja = bajaDe(empleado);
  const color = hover ? (activo ? T.bad : T.accentTxt) : (activo ? T.ok : T.text3);
  return (
    <span
      onClick={(ev) => { ev.stopPropagation(); (activo ? onBaja : onReactivar)(empleado); }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      title={activo ? 'Dar de baja' : 'Reactivar'}
      style={{ display: 'inline-block', cursor: 'pointer', fontFamily: FB, fontSize: 11, fontWeight: 700, color,
        border: `1px solid ${color}55`, background: color + '12', borderRadius: 7, padding: '1px 7px', whiteSpace: 'nowrap', minWidth: 72, textAlign: 'center', boxSizing: 'border-box', ...(grande ? CHIP_GRANDE : {}) }}>
      {hover ? (activo ? 'Dar de baja' : 'Reactivar') : activo ? 'Activo' : `Inactivo${baja ? ` · baja ${ddmmaaaa(baja)}` : ''}`}
    </span>
  );
}

/* Chip de Cronogramas: muestra los espacios APRENDIDOS de los cronogramas (no se
   cargan a mano) y al tocarlo marca/desmarca "No aplica a cronogramas"
   (contador, dueño, usuarios técnicos). Al pasar el mouse dice qué va a hacer. */
function ChipCrono({ empleado, onCambiar, onBaja, grande }) {
  // Al tocarlo se abre ahí mismo (sin ventana) con las dos acciones: No aplica y Baja.
  const [abierto, setAbierto] = useState(false);
  const [hover, setHover] = useState(false);
  const noAplica = !!empleado.noAplica;
  const activo = empleado.activo !== false;
  const espacios = (empleado.espacios || []).map((x) => x.nombre).join(' · ');
  const sug = !!empleado.sugerirBaja;
  if (abierto) {
    const accion = (color, borde) => ({ display: 'inline-block', cursor: 'pointer', fontFamily: FB, fontSize: 11, fontWeight: 700, color,
      border: `1px ${borde} ${color}66`, background: color + '12', borderRadius: 7, padding: '1px 7px', whiteSpace: 'nowrap', verticalAlign: 'middle', ...(grande ? CHIP_GRANDE : {}) });
    return (
      <span onClick={(ev) => ev.stopPropagation()} onMouseLeave={() => setAbierto(false)} style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
        <span onClick={() => { setAbierto(false); onCambiar(empleado, !noAplica); }} style={accion(noAplica ? T.accentTxt : T.text3, noAplica ? 'solid' : 'dashed')}
          title={noAplica ? 'Vuelve a aparecer para asignar' : 'No aparece para asignar en Cronogramas'}>
          {noAplica ? '↺ Vuelve' : '⊘ No aplica'}
        </span>
        {activo && onBaja && (
          <span onClick={() => { setAbierto(false); onBaja(empleado); }} style={accion(T.bad, 'solid')} title="Dar de baja (fecha opcional)">Baja</span>
        )}
        <span onClick={() => setAbierto(false)} style={{ cursor: 'pointer', color: T.text3, fontSize: grande ? 16 : 12, padding: grande ? '0 12px' : '0 2px', ...(grande ? { minHeight: 44, display: 'inline-flex', alignItems: 'center' } : {}) }} title="Cerrar">✕</span>
      </span>
    );
  }
  const texto = noAplica ? 'No aplica' : sug ? 'Sin turnos hace 8+ sem' : (espacios || 'Sin turnos aún');
  const color = hover ? T.accentTxt : noAplica ? T.text3 : sug ? T.warn : espacios ? T.accentTxt : T.vacio;
  return (
    <span
      onClick={(ev) => { ev.stopPropagation(); setAbierto(true); }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      title={noAplica ? 'No aparece para asignar en Cronogramas · tocá para cambiar o dar de baja' : 'Se completa solo con los cronogramas de las últimas 8 semanas · tocá para No aplica o Baja'}
      style={{ display: 'inline-block', cursor: 'pointer', fontFamily: FB, fontSize: 11, fontWeight: 700, color,
        border: `1px ${noAplica || (!espacios && !sug && !hover) ? 'dashed' : 'solid'} ${color}66`, background: hover || espacios || sug ? color + '12' : 'transparent',
        borderRadius: 7, padding: '1px 7px', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box', verticalAlign: 'middle', ...(grande ? { ...CHIP_GRANDE, display: 'inline-block', lineHeight: '42px' } : {}) }}>
      {texto}{hover && <span style={{ marginLeft: 4 }}>▾</span>}
    </span>
  );
}

// Vista previa de EJEMPLO (nómina vacía): solo se dibuja, nunca se guarda.
const EJEMPLO_NOMINA = [
  ['Ana López', '12', 'MaxiRest', 'Salón · Cocina'],
  ['Juan Pérez', '15', 'MaxiRest', 'Salón'],
  ['Mara Díaz', '21', 'Manual', 'Cocina'],
  ['Estudio contable', '—', 'Manual', 'No aplica'],
];

/* Marco de los modales: centrado en la compu; en el celular, pantalla completa con las acciones
   fijas abajo (regla «Vista celular»). El cuerpo scrollea; título y acciones quedan siempre a la vista.
   En el celular va por encima del botón de Anthony (1500) para que no tape «Guardar». */
function MarcoModal({ ancho, titulo, onCerrar, acciones, children }) {
  const celular = useCelular();
  return (
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: celular ? 1550 : 1300, display: 'flex', alignItems: celular ? 'stretch' : 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={celular
        ? { width: '100%', height: '100%', background: T.band, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }
        : { width: ancho, maxWidth: '94vw', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}`, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, ...(celular ? { minHeight: 56, padding: '0 4px 0 16px', borderBottom: `1px solid ${T.border}`, flexShrink: 0 } : {}) }}>
          <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titulo}</div>
          <span onClick={onCerrar} role="button" aria-label="Cerrar" style={{ cursor: 'pointer', color: T.text3, fontSize: 18, ...(celular ? { width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 } : {}) }}>✕</span>
        </div>
        <div style={celular ? { flex: 1, overflowY: 'auto', padding: '4px 16px 16px' } : undefined}>{children}</div>
        <div style={celular
          ? { display: 'flex', gap: 8, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))', borderTop: `1px solid ${T.border}`, background: T.band, flexShrink: 0 }
          : { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          {acciones(celular)}
        </div>
      </div>
    </div>
  );
}

/* ───────── modal chico: fecha de baja ───────── */
function ModalBaja({ empleado, onConfirmar, onCerrar }) {
  const [fecha, setFecha] = useState('');
  const [guardando, setGuardando] = useState(false);
  const confirmar = async () => { setGuardando(true); try { await onConfirmar(fecha); } finally { setGuardando(false); } };
  const celular = useCelular();
  return (
    <MarcoModal ancho={340} titulo="Dar de baja" onCerrar={onCerrar} acciones={(g) => (
      <>
        <Boton grande={g} ancho={g} onClick={onCerrar}>Cancelar</Boton>
        <Boton grande={g} ancho={g} peligro deshabilitado={guardando} onClick={confirmar}>{guardando ? 'Guardando…' : 'Dar de baja'}</Boton>
      </>
    )}>
        <div style={{ fontFamily: FB, fontSize: 12.5, color: T.text2, marginTop: 2 }}>{nombreDe(empleado)} deja de aparecer para asignar en los cronogramas.</div>
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, margin: '14px 0 6px', textTransform: 'uppercase', letterSpacing: 0.5 }}>Fecha de baja</div>
        <input type="date" value={fecha} max={hoyIso()} onChange={(e) => setFecha(e.target.value)} autoFocus
          style={{ width: '100%', boxSizing: 'border-box', height: celular ? 44 : 40, fontFamily: FB, fontSize: celular ? 16 : 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head }} />
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 6 }}>Si la dejás vacía, queda hoy ({ddmmaaaa(hoyIso())}).</div>
    </MarcoModal>
  );
}
const normTxt = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ───────── modal: alta / edición ───────── */
function ModalEmpleado({ empleado, sectores, onGuardar, onCerrar }) {
  const nuevo = !empleado;
  const [nombre, setNombre] = useState(empleado?.nombre || '');
  const [apellido, setApellido] = useState(empleado?.apellido || '');
  const [sector] = useState(empleado?.sector || '');
  const [activo, setActivo] = useState(empleado ? empleado.activo !== false : true);
  const [fechaBaja, setFechaBajaRaw] = useState(empleado?.fechaBaja || '');
  // Fecha de alta y DNI (Diego 12/11/2026). El DNI no es obligatorio todavía: va a ser la clave
  // única de cada persona para accesos y fichajes.
  // Fecha de alta vacía → hoy, también al editar (Diego 13/11/2026)
  const [fechaAlta, setFechaAlta] = useState(empleado?.fechaAlta || hoyIso());
  // Fecha de baja: cargarla es dar de baja; borrarla, reactivar. Al ir a cargarla propone hoy si hay alta.
  const setFechaBaja = (v) => { setFechaBajaRaw(v); setActivo(!v); };
  const proponerBaja = () => { if (!fechaBaja && fechaAlta) setFechaBaja(hoyIso()); };
  const [dni, setDni] = useState(empleado?.dni || '');
  // Fecha de nacimiento (Diego 30/11/2026, idea de Martín): para «Hoy cumple años» en el Inicio. Opcional.
  const [fechaNac, setFechaNac] = useState(empleado?.fechaNacimiento || '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const celular = useCelular();
  // Celular: un campo por renglón, de 44 px y letra 16 (así el teléfono no hace zoom al escribir).
  const fila = celular ? { display: 'flex', flexDirection: 'column' } : { display: 'flex', gap: 10 };
  const altoCampo = celular ? 44 : 40;
  const input = { width: '100%', height: altoCampo, boxSizing: 'border-box', fontFamily: FB, fontSize: celular ? 16 : 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head };
  const rotulo = { fontFamily: FB, fontSize: 12, color: T.text2, margin: '12px 0 6px', textTransform: 'uppercase', letterSpacing: 0.5 };
  const guardar = async () => {
    if (!nombre.trim()) { setError('Poné al menos el nombre.'); return; }
    setGuardando(true);
    try {
      const dniLimpio = dni.replace(/\D/g, '');
      await onGuardar({
        nombre: nombre.trim(), apellido: apellido.trim(), sector: sector.trim(), activo,
        ...(!activo && fechaBaja ? { fechaBaja } : {}),
        fechaAlta,
        ...(fechaNac !== (empleado?.fechaNacimiento || '') ? { fechaNacimiento: fechaNac } : {}),
        // Solo si cambió: el servidor controla que no se repita en la nómina.
        ...(dniLimpio !== (empleado?.dni || '') ? { dni: dniLimpio } : {}),
      });
    } catch (e) {
      setError(e?.data?.message || e.message || 'No se pudo guardar.');
      setGuardando(false);
    }
  };
  return (
    <MarcoModal ancho={420} titulo={nuevo ? 'Nuevo empleado' : nombreDe(empleado)} onCerrar={onCerrar} acciones={(g) => (
      <>
        <Boton grande={g} ancho={g} onClick={onCerrar}>Cancelar</Boton>
        <Boton grande={g} ancho={g} activo deshabilitado={guardando} onClick={guardar}>{guardando ? 'Guardando…' : nuevo ? 'Crear' : 'Guardar'}</Boton>
      </>
    )}>
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 2 }}>
          {nuevo ? 'Alta propia de Lazarillo (sin código de tu PDV).'
            : empleado.origen === 'maxirest' ? `Código MaxiRest ${empleado.codigoMaxi} · lo que cambies acá no lo pisa la sincronización.`
              : 'Alta propia de Lazarillo.'}
        </div>

        <div style={fila}>
          <div style={{ flex: 1 }}>
            <div style={rotulo}>Nombre</div>
            <input autoFocus value={nombre} onChange={(e) => { setNombre(e.target.value); setError(''); }} placeholder="Ej.: Camila" style={input} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={rotulo}>Apellido</div>
            <input value={apellido} onChange={(e) => setApellido(e.target.value)} placeholder="Ej.: Cancino" style={input} />
          </div>
        </div>
        {/* Sin «Sector» (Diego 13/11/2026): el lugar de cada persona sale de los cronogramas
            (espacios aprendidos). El sector que ya tenga se conserva sin tocarlo. */}
        <div style={fila}>
          <div style={{ flex: 1 }}>
            <div style={rotulo}>Fecha de alta</div>
            <input type="date" value={fechaAlta} max={hoyIso()} onChange={(e) => setFechaAlta(e.target.value)} style={input} />
          </div>
          {nuevo ? (
            <div style={{ flex: 1 }}>
              <div style={rotulo}>DNI</div>
              <input value={dni} inputMode="numeric" onChange={(e) => { setDni(e.target.value.replace(/[^\d.\s]/g, '')); setError(''); }} placeholder="Opcional" style={input} />
            </div>
          ) : (
            <div style={{ flex: 1 }}>
              <div style={rotulo}>Fecha de baja</div>
              <input type="date" value={fechaBaja} min={fechaAlta || undefined} max={hoyIso()} onFocus={proponerBaja} onClick={proponerBaja}
                onChange={(e) => setFechaBaja(e.target.value)} style={{ ...input, color: fechaBaja ? T.bad : T.text3 }} />
            </div>
          )}
        </div>
        {!nuevo ? (
          <div style={fila}>
            <div style={{ flex: 1 }}>
              <div style={rotulo}>DNI</div>
              <input value={dni} inputMode="numeric" onChange={(e) => { setDni(e.target.value.replace(/[^\d.\s]/g, '')); setError(''); }} placeholder="Opcional" style={input} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={rotulo}>Fecha de nacimiento</div>
              <CampoFecha size="small" fullWidth value={fechaNac} onChange={setFechaNac} placeholder="Opcional"
                sx={{ '& .MuiInputBase-root': { height: altoCampo, borderRadius: '10px', background: T.head, fontFamily: FB, fontSize: celular ? 16 : 13 } }} />
            </div>
          </div>
        ) : (
          <div style={fila}>
            <div style={{ flex: 1 }}>
              <div style={rotulo}>Fecha de nacimiento</div>
              <CampoFecha size="small" fullWidth value={fechaNac} onChange={setFechaNac} placeholder="Opcional"
                sx={{ '& .MuiInputBase-root': { height: altoCampo, borderRadius: '10px', background: T.head, fontFamily: FB, fontSize: celular ? 16 : 13 } }} />
            </div>
            <div style={{ flex: 1 }} />
          </div>
        )}
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 6 }}>
          {empleado?.origen === 'maxirest'
            ? 'Si están en tu PDV, la fecha de alta y el DNI se completan solos; lo que cargues acá no se pisa. '
            : ''}
          El DNI no es obligatorio por ahora: más adelante va a ser la clave única de cada persona para entrar al sistema y fichar.
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FB, fontSize: 13, color: T.text, cursor: 'pointer', marginTop: 14, ...(celular ? { minHeight: 44, marginTop: 8 } : {}) }}>
          <input type="checkbox" checked={activo} onChange={(e) => {
            const v = e.target.checked; setActivo(v);
            if (v) setFechaBajaRaw('');
            else if (!fechaBaja && fechaAlta) setFechaBajaRaw(hoyIso());
          }} style={{ accentColor: T.accent, ...(celular ? { width: 20, height: 20 } : {}) }} />
          Activo
        </label>
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, margin: '2px 0 0 24px' }}>
          {nuevo ? 'Los inactivos no aparecen para asignar en los cronogramas.' : 'Cargar una fecha de baja lo da de baja; borrarla lo reactiva. Los inactivos no aparecen en los cronogramas.'}
        </div>
        {empleado?.bajaMaxi && (
          <div style={{ fontFamily: FB, fontSize: 12, color: T.warn, marginTop: 6 }}>
            MaxiRest le dio la baja el {ddmmaaaa(empleado.bajaMaxi)}. Si lo reactivás, la sincronización lo respeta.
          </div>
        )}
        {error && <div style={{ fontFamily: FB, fontSize: 12.5, color: T.bad, marginTop: 10 }}>{error}</div>}
    </MarcoModal>
  );
}

/* ═══════════════ página ═══════════════ */
export default function RrhhNomina() {
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [config, setConfig] = useState(null);
  // activos (van en cronogramas) | noaplica (activos que no van) | bajas | todos | sugeridos
  const [filtro, setFiltro] = useState('activos');
  const [q, setQ] = useState('');
  const [editando, setEditando] = useState(null);   // null | 'nuevo' | empleado
  const celular = useCelular();
  const [toast, setToast] = useState(null);
  const [sync, setSync] = useState(undefined);           // null = el negocio no tiene MaxiRest
  const { activeBusinessId } = useBusiness() || {};
  const cargaSeq = useRef(0);
  const [eligiendo, setEligiendo] = useState(false);
  const [bajaDeQuien, setBajaDeQuien] = useState(null); // empleado al que se le está dando de baja

  // accion opcional: { label, fn } (ej. «Deshacer»); con acción el aviso queda un poco más.
  const avisar = useCallback((msj, tipo = 'ok', accion = null) => {
    setToast({ msj, tipo, accion });
    setTimeout(() => setToast((t) => (t && t.msj === msj ? null : t)), accion ? 7000 : 3600);
  }, []);

  const cargar = useCallback(async () => {
    const mi = ++cargaSeq.current;
    setCargando(true); setErrorCarga(''); setEditando(null); setEligiendo(false);
    try {
      const r = await RrhhAPI.getConfig();
      if (mi !== cargaSeq.current) return; // se cambió de negocio mientras cargaba
      setConfig(r.config);
      setSync(r.sync);
      const s = r.sync;
      if (s && (s.altas?.length || s.bajas?.length)) {
        const partes = [];
        if (s.altas.length) partes.push(`${s.altas.length} ${s.altas.length === 1 ? 'alta' : 'altas'}`);
        if (s.bajas.length) partes.push(`${s.bajas.length} ${s.bajas.length === 1 ? 'baja' : 'bajas'}`);
        avisar(`Sincronizado con MaxiRest: ${partes.join(' · ')}.`);
      }
    } catch (e) {
      setErrorCarga(e?.data?.message || e.message || 'No se pudo cargar la nómina.');
    } finally {
      if (mi === cargaSeq.current) setCargando(false);
    }
    // activeBusinessId: al cambiar de negocio en el header se recarga
  }, [avisar, activeBusinessId]);
  useEffect(() => { cargar(); }, [cargar]);

  // Con la nómina del POS, los cargados a mano (para armar cronogramas) no figuran en la Nómina
  // (Diego 03/12/2026): se siguen usando en Cronogramas y se ven con «Ver».
  const [verManuales, setVerManuales] = useState(false);
  const integrado = sync !== null && sync !== undefined;
  const todosEmp = config?.empleados || [];
  const manualesOcultos = integrado ? todosEmp.filter((e) => e.origen === 'manual').length : 0;
  const empleados = useMemo(() => (manualesOcultos && !verManuales ? todosEmp.filter((e) => e.origen !== 'manual') : todosEmp),
    [todosEmp, manualesOcultos, verManuales]);
  // «Usar la de otro negocio» solo si otro negocio de la cartera tiene empleados (Diego 17/11/2026)
  const hayNominaOtra = useNominaParaUsar(!cargando && sync === null && !empleados.length, activeBusinessId);
  const compartidaCon = config?.nomina?.compartidaCon || null;
  const dejarDeCompartir = async () => {
    try {
      await RrhhAPI.desvincularNomina();
      avisar('Dejaste de compartir la nómina ✓');
      cargar();
    } catch (e) {
      avisar(e?.data?.message || e.message || 'No se pudo dejar de compartir.', 'error');
    }
  };
  const sugeridos = useMemo(() => empleados.filter((e) => e.sugerirBaja), [empleados]);
  const historia = config?.historia || { semanas: 0, alcanza: false };
  const cuenta = useMemo(() => ({
    activos: empleados.filter((e) => e.activo !== false && !e.noAplica).length,
    noaplica: empleados.filter((e) => e.activo !== false && e.noAplica).length,
    bajas: empleados.filter((e) => e.activo === false).length,
    todos: empleados.length,
  }), [empleados]);
  const sectores = useMemo(() => {
    const set = new Set();
    (config?.espacios || []).forEach((e) => e.sectorNomina && set.add(e.sectorNomina));
    empleados.forEach((e) => e.sector && set.add(e.sector));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [config, empleados]);
  const visibles = useMemo(() => {
    const txt = normTxt(q.trim());
    return empleados
      .filter((e) => (filtro === 'todos' ? true
        : filtro === 'sugeridos' ? e.sugerirBaja
        : filtro === 'activos' ? e.activo !== false && !e.noAplica
        : filtro === 'noaplica' ? e.activo !== false && e.noAplica
        : e.activo === false))
      .filter((e) => !txt || normTxt(nombreDe(e)).includes(txt) || String(e.codigoMaxi || '').includes(txt) || normTxt(e.sector).includes(txt))
      // Primero los de los últimos cronogramas (Diego 02/12/2026): por la semana de su último turno,
      // de la más reciente a la más vieja; dentro de la misma semana, por nombre. Los que nunca
      // estuvieron en un cronograma van al final. Sin cronogramas, queda por nombre como antes.
      .sort((a, b) => (semanaDe(b.ultimoTurno) || '').localeCompare(semanaDe(a.ultimoTurno) || '') || nombreDe(a).localeCompare(nombreDe(b)));
  }, [empleados, filtro, q]);

  // el PATCH devuelve el empleado sin lo aprendido (espacios, sugerencia): se conserva lo que ya estaba
  const reemplazar = (emp, extra = {}) => setConfig((c) => ({
    ...c, empleados: c.empleados.map((e) => (e.id === emp.id ? { ...e, ...emp, ...extra } : e)),
  }));
  const cambiarNoAplica = async (emp, noAplica) => {
    reemplazar({ ...emp, noAplica }, { sugerirBaja: noAplica ? false : emp.sugerirBaja }); // optimista
    try {
      const r = await RrhhAPI.editarEmpleado(emp.id, { noAplica });
      reemplazar(r.empleado);
      avisar(noAplica ? `${nombreDe(emp)} no va en cronogramas` : `${nombreDe(emp)} vuelve a cronogramas ✓`);
    } catch (e) {
      reemplazar(emp);
      avisar(e?.data?.message || e.message || 'No se pudo guardar.', 'error');
    }
  };
  const sigueActivo = async (emp) => {
    reemplazar(emp, { sugerirBaja: false });
    try {
      await RrhhAPI.editarEmpleado(emp.id, { silenciarBaja: true });
      avisar(`${nombreDe(emp)} sigue activo: no se vuelve a sugerir por 8 semanas.`);
    } catch (e) {
      reemplazar(emp);
      avisar(e?.data?.message || e.message || 'No se pudo guardar.', 'error');
    }
  };
  const darDeBaja = async (fecha) => {
    try {
      const r = await RrhhAPI.editarEmpleado(bajaDeQuien.id, { activo: false, ...(fecha ? { fechaBaja: fecha } : {}) });
      reemplazar(r.empleado, { sugerirBaja: false });
      setBajaDeQuien(null);
      avisar(`${nombreDe(r.empleado)} dado de baja · ${ddmmaaaa(r.empleado.fechaBaja)}`);
    } catch (e) {
      avisar(e?.data?.message || e.message || 'No se pudo dar de baja.', 'error');
    }
  };
  // Celular, deslizar a la derecha = No aplica a cronogramas (Diego 03/12/2026), con «Deshacer».
  const noAplicaDeslizando = async (emp) => {
    try {
      const r = await RrhhAPI.editarEmpleado(emp.id, { noAplica: true });
      reemplazar(r.empleado);
      avisar(`${nombreDe(r.empleado)}: no aplica a cronogramas`, 'ok', { label: 'Deshacer', fn: () => cambiarNoAplica(r.empleado, false) });
    } catch (e) {
      avisar(e?.data?.message || e.message || 'No se pudo cambiar.', 'error');
    }
  };
  // Celular: deslizar la tarjeta a la izquierda = baja con fecha de hoy (Diego 03/12/2026), con «Deshacer».
  const bajaHoy = async (emp) => {
    try {
      const r = await RrhhAPI.editarEmpleado(emp.id, { activo: false, fechaBaja: hoyIso() });
      reemplazar(r.empleado, { sugerirBaja: false });
      avisar(`${nombreDe(r.empleado)} dado de baja · ${ddmmaaaa(r.empleado.fechaBaja)}`, 'ok', { label: 'Deshacer', fn: () => reactivar(r.empleado) });
    } catch (e) {
      avisar(e?.data?.message || e.message || 'No se pudo dar de baja.', 'error');
    }
  };

  const reactivar = async (emp) => {
    try {
      const r = await RrhhAPI.editarEmpleado(emp.id, { activo: true });
      reemplazar(r.empleado);
      avisar(`${nombreDe(r.empleado)} reactivado ✓`);
    } catch (e) {
      avisar(e?.data?.message || e.message || 'No se pudo reactivar.', 'error');
    }
  };

  const guardar = async (datos) => {
    if (editando === 'nuevo') {
      const r = await RrhhAPI.crearEmpleado({ nombre: datos.nombre, apellido: datos.apellido, sector: datos.sector || null, fechaAlta: datos.fechaAlta || null, dni: datos.dni || null, fechaNacimiento: datos.fechaNacimiento || null });
      let emp = r.empleado;
      if (!datos.activo && emp) emp = (await RrhhAPI.editarEmpleado(emp.id, { activo: false })).empleado;
      setConfig((c) => ({ ...c, empleados: [...c.empleados, emp] }));
      avisar(`${nombreDe(emp)} dado de alta ✓`);
    } else {
      const r = await RrhhAPI.editarEmpleado(editando.id, datos);
      reemplazar(r.empleado);
      avisar(`${nombreDe(r.empleado)} guardado ✓`);
    }
    setEditando(null);
  };

  const th = { padding: '9px 12px', fontFamily: FB, fontSize: 10.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'left', borderBottom: `1px solid ${T.border2}`, background: T.head, position: 'sticky', top: 0, zIndex: 1 };
  const td = { padding: '8px 12px', fontFamily: FB, fontSize: 13, color: T.text, borderBottom: `1px solid ${T.border}` };

  /* ── Guía de Anthony (Diego 15/11/2026: «RRHH no habla de nómina»). Arranca sola mientras la
     nómina está vacía; con equipo cargado, se pide desde Guías. Sectores: Barra, Tabla y Header. ── */
  const sinEquipo = !cargando && !errorCarga && !empleados.length;
  const pasosNomina = usePasosPresentes([
    { k: 'nom-ejemplo', s: 'tabla', t: <>Atrás tenés un <b>ejemplo</b> de cómo se va a ver tu nómina: cada fila es una persona, en qué puestos trabaja y de dónde vino.</> },
    { k: 'nom-filtros', s: 'barra', t: <><b>Activos</b> son los que van en cronogramas; <b>No aplica</b>, los activos que no van (el contador, el dueño, usuarios del punto de venta); <b>Bajas</b>, los que ya no están. El número es cuántos hay en cada uno.</> },
    { k: 'nom-nuevo', s: 'barra', t: <>Con <b>+ Nuevo empleado</b> das de alta a alguien: nombre, apellido, DNI y fecha de ingreso.</> },
    { k: 'nom-origen', s: 'barra', t: sync === null
      ? <>Este negocio no trae la nómina de un punto de venta: a tu equipo lo cargás acá{hayNominaOtra ? <>, o usás la nómina de <b>otro negocio tuyo</b> y la comparten</> : null}.</>
      : <>Si tu punto de venta tiene la nómina, <b>entra sola</b> cada vez que abrís RRHH: las altas entran y las bajas se desactivan. Lo que edites acá no se pisa.</> },
    { k: 'nom-buscar', s: 'tabla', t: <>Buscás a cualquiera por <b>nombre, código o sector</b>.</> },
    { k: 'nom-col-crono', s: 'tabla', t: <><b>Cronogramas</b> se completa solo con los puestos donde lo pusiste en las últimas 8 semanas. Tocá el chip para marcarlo <b>No aplica</b> o darle la <b>baja</b>.</> },
    { k: 'nom-col-origen', s: 'tabla', t: <>De dónde vino cada uno: de tu <b>punto de venta</b> o cargado <b>a mano</b>.</> },
    { k: 'nom-col-estado', s: 'tabla', t: <><b>Activo</b> o <b>Inactivo</b>: tocalo para darle la baja (con fecha) o reactivarlo. Nadie se borra: queda con su historia.</> },
    { k: 'nom-fila', s: 'tabla', t: celular
      ? <>Tocá una tarjeta para <b>editar</b> sus datos. Deslizala <b>a la izquierda</b> para darle la baja con fecha de hoy, o <b>a la derecha</b> para marcarla <b>No aplica</b> a cronogramas. Tenés unos segundos para deshacer.</>
      : <>Tocá cualquier fila para <b>editar</b> sus datos.</> },
    { k: 'nom-primer-paso', s: 'tabla', t: <>Arrancá cargando a tu equipo con <b>+ Nuevo empleado</b>{sync === null && hayNominaOtra ? <>, o usá la nómina de otro negocio tuyo</> : null}. Después lo ponés en los cronogramas.</> },
  ], `${cargando}:${empleados.length}:${sync === null}:${filtro}:${hayNominaOtra}:${celular}`);
  const pasosHeaderNom = usePasosHeader();
  const sectorNom = useSectorGuia('rrhh_nomina');
  const pasosTourNom = pasosNomina.concat(pasosHeaderNom).filter((p) => !sectorNom || p.s === sectorNom);
  const recNom = useRecorrido('rrhh_nomina', pasosTourNom.length, !cargando && !errorCarga && !editando && !bajaDeQuien && !eligiendo && pasosNomina.length > 0,
    { sinDatos: sinEquipo, siguiente: !sectorNom && empleados.length ? { id: 'rrhh_cronogramas', label: 'Seguir con Cronogramas' } : undefined });
  const pasoNom = pasosTourNom[recNom.paso - 1];

  if (cargando) return <div style={{ padding: 32, fontFamily: FB, color: T.text2, background: T.bg, minHeight: '60vh' }}>Cargando la nómina…</div>;
  if (errorCarga) {
    return (
      <div style={{ padding: 32, fontFamily: FB, background: T.bg, minHeight: '60vh' }}>
        <div style={{ color: T.bad, fontWeight: 700, marginBottom: 10 }}>{errorCarga}</div>
        <Boton activo onClick={cargar}>Reintentar</Boton>
      </div>
    );
  }

  return (
    <div style={{ background: T.bg, minHeight: 'calc(100vh - 64px)', padding: celular ? '12px 12px 32px' : '14px 18px 40px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* barra: título + filtros + acción principal */}
        {celular ? (
          <>
            {/* Celular: título y «+ Nuevo» arriba; los filtros como control segmentado de 4 partes iguales. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ fontFamily: FT, fontWeight: 800, fontSize: 20, color: T.text, flex: 1 }}>Nómina</div>
              <span data-tour="nom-nuevo" style={{ display: 'inline-flex' }}><Boton grande activo onClick={() => setEditando('nuevo')}>+ Nuevo</Boton></span>
            </div>
            <div data-tour="nom-filtros" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', background: T.band, border: `1px solid ${T.border2}`, borderRadius: 12, padding: 3, gap: 3, marginBottom: 10 }}>
              {[['activos', 'Activos'], ['noaplica', 'No aplica'], ['bajas', 'Bajas'], ['todos', 'Todos']].map(([k, l]) => {
                const on = filtro === k;
                return (
                  <button key={k} onClick={() => setFiltro(k)} style={{ minHeight: 44, minWidth: 0, border: 'none', borderRadius: 9, cursor: 'pointer', padding: '2px 4px',
                    background: on ? T.accent : 'transparent', color: on ? T.ink : T.text2, fontFamily: FB, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.15 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{l}</span>
                    <span style={{ fontSize: 14, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{cuenta[k]}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{ fontFamily: FT, fontWeight: 800, fontSize: 20, color: T.text, marginRight: 6 }}>Nómina</div>
          <span data-tour="nom-filtros" style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <Boton activo={filtro === 'activos'} onClick={() => setFiltro('activos')}>Activos · {cuenta.activos}</Boton>
          <Boton activo={filtro === 'noaplica'} onClick={() => setFiltro('noaplica')} title="Activos que no van en cronogramas (contador, dueño, usuarios del POS)">No aplica · {cuenta.noaplica}</Boton>
          <Boton activo={filtro === 'bajas'} onClick={() => setFiltro('bajas')}>Bajas · {cuenta.bajas}</Boton>
          <Boton activo={filtro === 'todos'} onClick={() => setFiltro('todos')}>Todos · {cuenta.todos}</Boton>
          </span>
          <div style={{ flex: 1 }} />
          <span data-tour="nom-nuevo" style={{ display: 'inline-flex' }}><Boton activo onClick={() => setEditando('nuevo')}>+ Nuevo empleado</Boton></span>
        </div>
        )}
        <div data-tour="nom-origen">
        {compartidaCon ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontFamily: FB, fontSize: 12.5, color: T.accentTxt, background: T.accent + '18', border: `1px solid ${T.accent}66`, borderRadius: 10, padding: '7px 12px', marginBottom: 12 }}>
            <span>Nómina compartida con <b>{compartidaCon.nombre}</b>: las altas, bajas y cambios se ven en los dos negocios.</span>
            <span onClick={dejarDeCompartir} style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>Dejar de compartir</span>
          </div>
        ) : sync === null && !empleados.length && !eligiendo ? null : sync === null ? (
          <div style={{ fontFamily: FB, fontSize: 12.5, color: T.warn, background: T.warn + '14', border: `1px solid ${T.warn}55`, borderRadius: 10, padding: '7px 12px', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <span>Este negocio no está integrado con tu POS: la nómina no entra sola. Dá de alta a tu equipo con <b>+ Nuevo empleado</b>{empleados.length || !hayNominaOtra ? '.' : ', o usá la de otro negocio.'}</span>
              {!empleados.length && !eligiendo && hayNominaOtra && (
                <span onClick={() => setEligiendo(true)} style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>Usar la nómina de otro negocio</span>
              )}
            </div>
            {eligiendo && (
              <div style={{ background: T.band, borderRadius: 10, padding: '2px 12px 10px', marginTop: 8 }}>
                <ListaNegociosNomina
                  onCancelar={() => setEligiendo(false)}
                  onVinculado={(o) => { avisar(`Ahora usás la nómina de ${o?.nombre || 'ese negocio'} ✓`); cargar(); }}
                />
              </div>
            )}
          </div>
        ) : sync?.error ? (
          <div style={{ fontFamily: FB, fontSize: 12.5, color: T.bad, background: T.bad + '10', border: `1px solid ${T.bad}44`, borderRadius: 10, padding: '7px 12px', marginBottom: 12 }}>
            No se pudo leer la nómina de MaxiRest en este momento: se muestra lo último que se sincronizó.
          </div>
        ) : (
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginBottom: 12 }}>
            Se sincroniza sola con MaxiRest al abrir RRHH: las altas entran y las bajas se desactivan. Lo que edites acá no se pisa.
            {manualesOcultos > 0 && (
              <> {verManuales ? 'Se ven también' : 'No figuran'} {manualesOcultos === 1 ? 'el cargado' : `los ${manualesOcultos} cargados`} a mano para cronogramas.{' '}
                <span onClick={() => setVerManuales((v) => !v)} role="button" style={{ color: T.accentTxt, fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
                  {verManuales ? 'Ocultarlos' : 'Ver'}
                </span>
              </>
            )}
          </div>
        )}
        </div>

        {empleados.length > 0 && (
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, margin: '-6px 0 12px' }}>
            {historia.semanas > 0
              ? `Cronogramas: los espacios se completan solos con las últimas 8 semanas y arriba van los que estuvieron en los últimos cronogramas. ${historia.alcanza ? '' : `Las sugerencias de baja aparecen cuando haya 8 semanas de cronogramas (van ${historia.semanas}).`}`
              : 'Cronogramas: el espacio de cada uno se completa solo cuando lo pongas en un cronograma. Si alguien no va en cronogramas (contador, dueño), tocá su chip y marcalo No aplica.'}
          </div>
        )}
        {(sugeridos.length > 0 || filtro === 'sugeridos') && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontFamily: FB, fontSize: 12.5, color: T.warn, background: T.warn + '14', border: `1px solid ${T.warn}55`, borderRadius: 10, padding: '7px 12px', marginBottom: 12 }}>
            <span>{sugeridos.length
              ? <><b>{sugeridos.length} {sugeridos.length === 1 ? 'empleado activo' : 'empleados activos'}</b> sin turnos hace más de 8 semanas: ¿{sugeridos.length === 1 ? 'le' : 'les'} cargás la baja?</>
              : 'Ya no quedan empleados sin turnos para revisar ✓'}</span>
            <span onClick={() => setFiltro(filtro === 'sugeridos' ? 'activos' : 'sugeridos')} style={{ fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>
              {filtro === 'sugeridos' ? 'Ver todos' : 'Revisar'}
            </span>
          </div>
        )}

        <div style={{ position: 'relative', background: T.band, border: `1px solid ${T.border}`, borderRadius: 14, overflow: 'hidden' }}>
          {/* buscador pegado a la lista (filtra solo esta tabla) */}
          <div data-tour="nom-buscar" style={{ padding: 10, borderBottom: `1px solid ${T.border}` }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={celular ? 'Buscar nombre, código o sector…' : 'Buscar por nombre, código o sector…'}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: celular ? 16 : 13, padding: '8px 10px', ...(celular ? { height: 44 } : {}), borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head }} />
          </div>
          {celular ? (
            // Celular: tarjetas (regla «Vista celular»). Tocar la tarjeta edita; los chips hacen lo mismo que en la tabla.
            <div data-tour={empleados.length ? 'nom-fila' : 'nom-ejemplo'} style={{ background: T.bg }}>
              {empleados.length ? (
                <ListaTarjetas
                  filas={visibles}
                  clave={(e) => e.id}
                  alTocar={(e) => setEditando(e)}
                  deslizar={{
                    izq: { texto: 'Dar de baja hoy ←', color: T.bad, puede: (e) => e.activo !== false, hacer: bajaHoy },
                    der: { texto: '→ No aplica a cronogramas', color: T.text2, puede: (e) => e.activo !== false && !e.noAplica, hacer: noAplicaDeslizando },
                  }}
                  titulo={(e) => <span style={{ fontFamily: FB, opacity: e.activo === false ? 0.6 : 1 }}>{nombreDe(e) || '—'}</span>}
                  subtitulo={(e) => [e.origen === 'maxirest' ? (e.codigoMaxi ? `cód. ${e.codigoMaxi}` : 'POS') : 'Manual', e.fechaAlta ? `alta ${ddmmaaaa(e.fechaAlta)}` : null].filter(Boolean).join(' · ')}
                  // Cronogramas y Estado juntos a la derecha (Diego 03/12/2026): la tarjeta queda en un solo bloque.
                  marca={(e) => (
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6, maxWidth: 190 }}>
                      <ChipCrono grande empleado={e} onCambiar={cambiarNoAplica} onBaja={setBajaDeQuien} />
                      <ChipEstado grande empleado={e} onBaja={setBajaDeQuien} onReactivar={reactivar} />
                      {e.sugerirBaja && (
                        <span onClick={(ev) => { ev.stopPropagation(); sigueActivo(e); }} style={{ ...CHIP_GRANDE, fontFamily: FB, fontWeight: 700, color: T.warn, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>Sigue activo</span>
                      )}
                    </span>
                  )}
                  vacio="Nadie coincide con el filtro."
                />
              ) : (
                <div aria-hidden style={{ opacity: 0.38, pointerEvents: 'none' }}>
                  <ListaTarjetas
                    filas={EJEMPLO_NOMINA}
                    clave={(f) => f[0]}
                    titulo={(f) => <span style={{ fontFamily: FB }}>{f[0]}</span>}
                    subtitulo={(f) => (f[2] === 'MaxiRest' ? `${f[2]} · cód. ${f[1]}` : f[2])}
                    marca={(f) => (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Etiqueta color={f[3] === 'No aplica' ? T.text3 : T.accentTxt}>{f[3]}</Etiqueta>
                        <Etiqueta color={T.ok}>Activo</Etiqueta>
                      </span>
                    )}
                  />
                </div>
              )}
            </div>
          ) : (
          <div data-tour={empleados.length ? undefined : 'nom-ejemplo'} style={{ overflow: 'auto', maxHeight: 'calc(100vh - 250px)' }}>
            <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
              <thead>
                <tr>
                  <th style={th}>Empleado</th>
                  <th style={{ ...th, width: 90 }}>Código</th>
                  <th data-tour="nom-col-crono" style={{ ...th, width: 190 }}>Cronogramas</th>
                  <th data-tour="nom-col-origen" style={{ ...th, width: 110 }}>Origen</th>
                  <th data-tour="nom-col-estado" style={{ ...th, width: 220 }}>Estado</th>
                  <th style={{ ...th, width: 70 }} />
                </tr>
              </thead>
              <tbody>
                {visibles.map((e, i) => (
                  <tr key={e.id} data-tour={i === 0 ? 'nom-fila' : undefined} onClick={() => setEditando(e)} style={{ cursor: 'pointer', opacity: e.activo === false ? 0.6 : 1 }} title="Editar">
                    <td style={{ ...td, fontWeight: 700 }}>{nombreDe(e) || '—'}</td>
                    <td style={{ ...td, color: T.text3, fontSize: 12 }}>{e.codigoMaxi || '—'}</td>
                    <td style={{ ...td, maxWidth: 190 }}><ChipCrono empleado={e} onCambiar={cambiarNoAplica} onBaja={setBajaDeQuien} /></td>
                    <td style={td}>
                      {e.origen === 'maxirest' ? <Etiqueta color={T.accentTxt}>MaxiRest</Etiqueta> : <Etiqueta color={T.violet}>Manual</Etiqueta>}
                    </td>
                    <td style={td}>
                      <ChipEstado empleado={e} onBaja={setBajaDeQuien} onReactivar={reactivar} />
                      {e.sugerirBaja && (
                        <span onClick={(ev) => { ev.stopPropagation(); sigueActivo(e); }} title="No se vuelve a sugerir por 8 semanas"
                          style={{ marginLeft: 8, fontFamily: FB, fontSize: 11.5, fontWeight: 700, color: T.warn, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap' }}>Sigue activo</span>
                      )}
                    </td>
                    <td style={{ ...td, textAlign: 'right' }}><span style={{ color: T.accentTxt, fontWeight: 700, fontSize: 12.5, whiteSpace: 'nowrap' }}>✎ Editar</span></td>
                  </tr>
                ))}
                {!visibles.length && empleados.length > 0 && (
                  <tr><td colSpan={6} style={{ ...td, color: T.text3, textAlign: 'center', padding: 28 }}>Nadie coincide con el filtro.</td></tr>
                )}
                {!empleados.length && EJEMPLO_NOMINA.map(([nom, cod, origen, crono]) => (
                  <tr key={nom} aria-hidden style={{ opacity: 0.38, pointerEvents: 'none' }}>
                    <td style={{ ...td, fontWeight: 700 }}>{nom}</td>
                    <td style={{ ...td, color: T.text3, fontSize: 12 }}>{cod}</td>
                    <td style={td}><Etiqueta color={crono === 'No aplica' ? T.text3 : T.accentTxt}>{crono}</Etiqueta></td>
                    <td style={td}><Etiqueta color={origen === 'MaxiRest' ? T.accentTxt : T.violet}>{origen}</Etiqueta></td>
                    <td style={td}><Etiqueta color={T.ok}>Activo</Etiqueta></td>
                    <td style={td} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          {!empleados.length && (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 16px 22px' }}>
                <div data-tour="nom-primer-paso" style={{ width: 440, maxWidth: '100%', background: T.band, border: `1px solid ${T.border}`, borderRadius: 18, boxShadow: T.sombra, padding: celular ? 16 : 22, textAlign: 'center', boxSizing: 'border-box' }}>
                  <span style={{ display: 'inline-block', fontFamily: FB, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.2, color: T.text3, border: `1px solid ${T.border2}`, borderRadius: 7, padding: '2px 8px', marginBottom: 10 }}>ARRIBA, UN EJEMPLO</span>
                  <div style={{ fontFamily: FT, fontWeight: 800, fontSize: 18, color: T.text, marginBottom: 6 }}>Cargá a tu equipo</div>
                  <div style={{ fontFamily: FB, fontSize: 13, color: T.text2, marginBottom: 16 }}>
                    {sync === null
                      ? (hayNominaOtra ? 'Este negocio no está integrado con tu POS: das de alta a cada uno o usás la nómina de otro negocio de tu cartera.' : 'Este negocio no está integrado con tu POS: das de alta a cada uno con + Nuevo empleado.')
                      : 'La nómina de MaxiRest entra sola al abrir RRHH; si falta alguien, dalo de alta acá.'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Boton grande={celular} activo onClick={() => setEditando('nuevo')}>+ Nuevo empleado</Boton>
                    {sync === null && !compartidaCon && hayNominaOtra && <Boton grande={celular} onClick={() => setEligiendo(true)}>Usar la de otro negocio</Boton>}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {recNom.visible && pasoNom && (
        <SpotlightTour key={pasoNom.k} targetRef={pasoNom.ref} pose={recNom.paso === 1 ? 'presenta' : 'senala'}
          placement={pasoNom.k === 'nom-primer-paso' ? 'top' : 'bottom'} text={pasoNom.t} {...recNom.props(recNom.paso)} />
      )}
      {editando && (
        <ModalEmpleado
          empleado={editando === 'nuevo' ? null : editando}
          sectores={sectores}
          onGuardar={guardar}
          onCerrar={() => setEditando(null)}
        />
      )}
      {bajaDeQuien && <ModalBaja empleado={bajaDeQuien} onConfirmar={darDeBaja} onCerrar={() => setBajaDeQuien(null)} />}
      {toast && (
        <div style={{ position: 'fixed', bottom: celular ? 96 : 24, left: '50%', transform: 'translateX(-50%)', background: T.band, border: `1px solid ${toast.tipo === 'error' ? T.bad : T.accent}88`, color: toast.tipo === 'error' ? T.bad : T.text, fontFamily: FB, fontSize: 13.5, fontWeight: 600, padding: '11px 18px', borderRadius: 12, boxShadow: T.sombra, zIndex: 60, maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box', width: celular ? 'calc(100vw - 32px)' : undefined, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {toast.msj}
          {toast.accion && (
            <span onClick={() => { const a = toast.accion; setToast(null); a.fn(); }} role="button"
              style={{ color: T.accentTxt, fontWeight: 800, cursor: 'pointer', textDecoration: 'underline', whiteSpace: 'nowrap', display: 'inline-block', padding: '10px 0', flexShrink: 0 }}>{toast.accion.label}</span>
          )}
        </div>
      )}
    </div>
  );
}
