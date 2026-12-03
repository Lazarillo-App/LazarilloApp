// src/componentes/mantenimiento/Modales.jsx — equipo (datos, planes, historial), orden y falla.
import CampoImporte from '../CampoImporte';
import CampoFecha from '../CampoFecha';
import React, { useCallback, useEffect, useState } from 'react';
import { T, FT, FB } from '@/componentes/ui/temaDiego';
import { MantenimientoAPI } from '@/servicios/apiMantenimiento';
import { Modal, Boton, Campo, Entrada, Selector, Pastilla, Texto } from '@/componentes/produccion/ui';
import { diaLargo, isoHoy, textoError } from '@/componentes/produccion/util';
import { RUBRO, ESTADO_EQUIPO } from './datos';
import { crearSector } from '@/servicios/apiSectores';
import EtiquetaListaModal from '@/componentes/etiquetas/EtiquetaListaModal';

const DIAS = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
const sxFecha = {
  '& .MuiInputBase-root': { height: 40, fontFamily: FB, fontSize: 14, color: T.text, bgcolor: '#fff', borderRadius: '10px' },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: T.border2 },
};
const pesos = (n) => `$ ${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;
const fechaHora = (s) => new Date(s).toLocaleString('es-AR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

const esPdf = (url) => /\.pdf($|\?)/i.test(String(url || ''));

/** Ver la foto o el certificado adjunto (abre en otra pestaña). */
function VerAdjunto({ url, chico }) {
  if (!url) return null;
  const tam = chico ? 40 : 64;
  return (
    <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title={esPdf(url) ? 'Ver certificado (PDF)' : 'Ver foto'}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: tam, height: tam, borderRadius: 8, border: `1px solid ${T.border}`,
        background: '#fff', overflow: 'hidden', flexShrink: 0, textDecoration: 'none', fontSize: chico ? 18 : 24 }}>
      {esPdf(url) ? '📄' : <img src={url} alt="Adjunto" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
    </a>
  );
}

/** Sacar foto / elegir imagen (y PDF si se pide). valor = { url, public_id } | null. */
function Adjuntar({ businessId, valor, onCambio, pdf = false, onError }) {
  const [subiendo, setSubiendo] = useState(false);
  const subir = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSubiendo(true); onError?.('');
    try { const r = await MantenimientoAPI.subirFoto(businessId, file); onCambio({ url: r.url, public_id: r.public_id }); }
    catch (err) { onError?.(textoError(err)); }
    finally { setSubiendo(false); }
  };
  const btn = { fontFamily: FB, fontSize: 12.5, fontWeight: 600, color: T.ink, background: '#fff', border: `1px solid ${T.border2}`, borderRadius: 9, padding: '6px 10px' };
  if (valor?.url) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: `1px solid ${T.border}`, borderRadius: 10, padding: 6 }}>
        <VerAdjunto url={valor.url} chico />
        <span style={{ flex: 1, fontSize: 12, color: T.ok, fontWeight: 600 }}>{esPdf(valor.url) ? 'Certificado cargado ✓' : 'Foto cargada ✓'}</span>
        <Boton chico peligro onClick={() => onCambio(null)}>✕</Boton>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <label style={{ cursor: 'pointer', display: 'inline-flex' }}>
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={subir} style={{ display: 'none' }} />
        <span style={btn}>📷 Sacar foto</span>
      </label>
      <label style={{ cursor: 'pointer', display: 'inline-flex' }}>
        <input type="file" accept={pdf ? 'image/jpeg,image/png,image/webp,application/pdf' : 'image/jpeg,image/png,image/webp'} onChange={subir} style={{ display: 'none' }} />
        <span style={btn}>{pdf ? '📎 Elegir foto o PDF' : '🖼 Elegir imagen'}</span>
      </label>
      {subiendo && <Texto sutil>Subiendo…</Texto>}
    </div>
  );
}

/** Tarjeta de una orden (agenda y equipo). */
/**
 * Corregir un registro (usuaria 03/12/2026: «las observaciones, el dueño y admin deben poder editarlas o
 * borrarlas»): la nota y, si tiene, el valor (temperatura / litros). Se usa en Registros y en el historial.
 */
export function EditorRegistro({ businessId, r, onListo, onCancelar }) {
  const conValor = r.valor != null || r.tipo === 'temperatura' || String(r.tipo || '').startsWith('aceite_');
  const [nota, setNota] = useState(r.nota || '');
  const [valor, setValor] = useState(r.valor != null ? String(r.valor).replace('.', ',') : '');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    setError(''); setGuardando(true);
    try {
      const body = { nota };
      if (conValor) body.valor = valor.trim() === '' ? null : Number(valor.replace(',', '.'));
      onListo(await MantenimientoAPI.editarRegistro(businessId, r.id, body));
    } catch (e) { setError(textoError(e)); } finally { setGuardando(false); }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', padding: '6px 0' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        {conValor && (
          <Campo label={r.unidad ? `Valor (${r.unidad})` : 'Valor'} style={{ width: 110 }}>
            <Entrada value={valor} inputMode="decimal" onChange={(e) => setValor(e.target.value.replace(/[^0-9,.-]/g, ''))} />
          </Campo>
        )}
        <Campo label="Observación" style={{ flex: 1, minWidth: 200 }}>
          <Entrada value={nota} maxLength={500} onChange={(e) => setNota(e.target.value)} autoFocus />
        </Campo>
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <Boton chico primario deshabilitado={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</Boton>
        <Boton chico onClick={onCancelar}>Cancelar</Boton>
        {error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12 }}>{error}</span>}
      </div>
    </div>
  );
}

export function TarjetaOrden({ o, onAbrir, hoy }) {
  // Atrasada = pendiente con la fecha pasada (todavía en su ciclo). Vencida = no se hizo y pasó el ciclo
  // (la marca el sistema sola, como el «Vencimiento automático» de Tareas Operativas).
  const vencida = o.estado === 'pendiente' && o.fecha < hoy;
  const vencidaSola = o.estado === 'vencida';
  const color = o.estado === 'hecha' ? T.ok : vencidaSola ? T.text3 : o.tipo === 'correctivo' ? T.bad : vencida ? T.warn : T.accent;
  return (
    <div onClick={() => onAbrir(o)} style={{ background: '#fff', border: `1px solid ${T.border}`, borderLeft: `4px solid ${color}`, borderRadius: 10,
      padding: '9px 11px', cursor: 'pointer', fontFamily: FB, boxShadow: T.sombraSuave, opacity: o.estado === 'cancelada' || vencidaSola ? 0.6 : 1 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
        <span style={{ fontSize: 16 }}>{RUBRO[o.rubro]?.emoji || '🔧'}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 13.5, color: T.text }}>{o.titulo}</div>
          <div style={{ fontSize: 12, color: T.text3 }}>{o.equipo}{o.ubicacion ? ` · ${o.ubicacion}` : ''}</div>
        </div>
        {o.urgente && o.estado === 'pendiente' && <Pastilla color="#fff" fondo={T.bad}>Urgente</Pastilla>}
        {o.foto_url && <VerAdjunto url={o.foto_url} chico />}
        {o.foto_hecha_url && <VerAdjunto url={o.foto_hecha_url} chico />}
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 11.5 }}>
        <Pastilla color={o.tipo === 'correctivo' ? T.bad : T.accentTxt} fondo={o.tipo === 'correctivo' ? '#FBE9E9' : '#E3F4FB'}>{o.tipo === 'correctivo' ? 'Falla' : o.frecuencia || 'Preventivo'}</Pastilla>
        <span style={{ color: vencida ? T.warn : T.text3, fontWeight: vencida ? 700 : 400 }}>
          {o.estado === 'hecha' ? `Hecha ${fechaHora(o.hecha_at)}${o.hizo ? ` · ${o.hizo}` : ''}`
            : vencidaSola ? `Vencida, no se hizo · ${diaLargo(o.fecha)}`
            : o.estado === 'cancelada' ? `Cancelada · ${diaLargo(o.fecha)}`
            : `${vencida ? 'Atrasada · ' : ''}${diaLargo(o.fecha)}`}
        </span>
        <span style={{ flex: 1 }} />
        <span style={{ color: T.text2 }}>{o.estado === 'pendiente' ? (o.responsable || 'Sin asignar') : ''}</span>
      </div>
    </div>
  );
}

export function OrdenModal({ businessId, orden, abierto, onCerrar, onCambio, ctx, cel }) {
  const [o, setO] = useState(orden);
  const [nota, setNota] = useState('');
  const [costo, setCosto] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState('');
  const [etq, setEtq] = useState(false);
  // Foto o certificado al cerrarla (usuaria 03/12/2026): el «después» del arreglo o el comprobante del service.
  const [fotoHecha, setFotoHecha] = useState(null);
  useEffect(() => { if (abierto) { setO(orden); setNota(''); setCosto(''); setProveedor(''); setFecha(orden?.fecha || ''); setError(''); setFotoHecha(null); } }, [abierto, orden]);
  if (!abierto || !o) return null;
  const hacer = async (accion, body) => {
    setError('');
    try { const r = await MantenimientoAPI.accion(businessId, o.id, accion, body); setO(r.orden); onCambio?.(); return true; } catch (e) { setError(textoError(e)); return false; }
  };
  const puedeHacer = o.estado === 'pendiente' && o.puede_hacer;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={560}
      pie={puedeHacer ? <>
        {error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5, marginRight: 'auto' }}>{error}</span>}
        <Boton primario deshabilitado={o.nota_obligatoria && !nota.trim()} onClick={async () => {
          if (await hacer('hacer', { nota, costo: costo === '' ? null : costo, proveedor, foto_url: fotoHecha?.url || null, foto_public_id: fotoHecha?.public_id || null })) onCerrar();
        }} style={{ minHeight: 44, flex: cel ? 1 : undefined }}>✓ Hecho</Boton>
      </> : null}
      titulo={<div><div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>{o.titulo}</div>
        <div style={{ fontFamily: FB, fontSize: 12.5, color: T.text3 }}>{RUBRO[o.rubro]?.emoji} {o.equipo}{o.ubicacion ? ` · ${o.ubicacion}` : ''}</div></div>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontFamily: FB }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Pastilla color={o.tipo === 'correctivo' ? T.bad : T.accentTxt} fondo={o.tipo === 'correctivo' ? '#FBE9E9' : '#E3F4FB'}>{o.tipo === 'correctivo' ? 'Falla' : `Preventivo${o.frecuencia ? ` · ${o.frecuencia}` : ''}`}</Pastilla>
          {o.urgente && <Pastilla color="#fff" fondo={T.bad}>Urgente</Pastilla>}
          <Pastilla>{o.estado === 'hecha' ? 'Hecha' : o.estado === 'cancelada' ? 'Cancelada' : o.estado === 'vencida' ? `Vencida, no se hizo · ${diaLargo(o.fecha)}` : diaLargo(o.fecha)}</Pastilla>
          <Pastilla>{o.responsable || 'Sin asignar'}</Pastilla>
        </div>
        {o.descripcion && <Texto style={{ whiteSpace: 'pre-wrap' }}>{o.descripcion}</Texto>}
        {o.reporto && o.tipo === 'correctivo' && <Texto sutil>Lo reportó {o.reporto}.</Texto>}
        {o.foto_url && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <VerAdjunto url={o.foto_url} />
            <Texto sutil style={{ fontSize: 12 }}>{o.tipo === 'correctivo' ? 'Foto de la falla' : 'Foto o certificado'}</Texto>
          </div>
        )}
        {error && !puedeHacer && <div style={{ color: T.bad, fontSize: 13 }}>{error}</div>}

        {puedeHacer && (
          <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Campo label={o.nota_obligatoria ? 'Qué se hizo (obligatorio)' : 'Qué se hizo (opcional)'}>
              <Entrada value={nota} maxLength={1000} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: se cambió el burlete de la puerta" />
            </Campo>
            {ctx?.gestor && (
              <div style={{ display: 'flex', gap: 8, flexDirection: cel ? 'column' : 'row' }}>
                <Campo label="Costo (opcional)" style={{ flex: 1 }}><CampoImporte size="small" sx={sxFecha} placeholder="0" value={costo} onChange={setCosto} /></Campo>
                <Campo label="Lo hizo (técnico / proveedor)" style={{ flex: 2 }}><Entrada value={proveedor} maxLength={80} onChange={(e) => setProveedor(e.target.value)} /></Campo>
              </div>
            )}
            <Campo label={o.tipo === 'correctivo' ? 'Foto del arreglo (opcional)' : 'Foto o certificado (opcional)'}>
              <Adjuntar businessId={businessId} valor={fotoHecha} onCambio={setFotoHecha} pdf onError={setError} />
            </Campo>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <Campo label="Pasarlo a otro día" style={{ width: 160 }}><CampoFecha sx={sxFecha} value={fecha} onChange={setFecha} /></Campo>
              <Boton deshabilitado={!fecha || fecha === o.fecha} onClick={() => hacer('reprogramar', { fecha })}>Reprogramar</Boton>
            </div>
          </div>
        )}
        {o.estado === 'hecha' && (
          <div style={{ background: '#E4F6EC', borderRadius: 12, padding: 12, fontSize: 13.5, color: T.text }}>
            ✓ Hecha {fechaHora(o.hecha_at)}{o.hizo ? ` por ${o.hizo}` : ''}.{o.nota ? <div style={{ marginTop: 4, color: T.text2 }}>{o.nota}</div> : null}
            {o.costo != null && <div style={{ marginTop: 4, color: T.text2 }}>Costo {pesos(o.costo)}{o.proveedor ? ` · ${o.proveedor}` : ''}</div>}
            {o.costo == null && o.proveedor && <div style={{ marginTop: 4, color: T.text2 }}>{o.proveedor}</div>}
            {o.foto_hecha_url && <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 10 }}><VerAdjunto url={o.foto_hecha_url} /><span style={{ fontSize: 12, color: T.text3 }}>{o.tipo === 'correctivo' ? 'Foto del arreglo' : 'Foto o certificado'}</span></div>}
            <div style={{ marginTop: 10 }}><Boton chico onClick={() => setEtq(true)} title="Etiqueta para pegar en el equipo: tarea, fecha, quién lo hizo y n.º de orden">🏷 Imprimir etiqueta</Boton></div>
          </div>
        )}
        {ctx?.planifica && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', borderTop: `1px solid ${T.border}`, paddingTop: 12 }}>
            {o.estado === 'pendiente' && (
              <Campo label="Responsable" style={{ minWidth: 200, flex: 1 }}>
                <Selector value={o.responsable_user_id ? String(o.responsable_user_id) : ''} vacio="Sin asignar"
                  opciones={(ctx.equipo || []).map((u) => ({ value: String(u.id), label: u.nombre }))}
                  onChange={(v) => hacer('asignar', { responsable_user_id: Number(v) || null })} />
              </Campo>
            )}
            {o.estado === 'pendiente' && <Boton chico peligro onClick={() => {
              const m = window.prompt(o.plan_id ? '¿Saltear este mantenimiento? Pasa a la próxima fecha del plan. Motivo (opcional):' : '¿Cancelar la orden? Motivo (opcional):');
              if (m !== null) hacer('cancelar', { nota: m });
            }}>{o.plan_id ? 'Saltear' : 'Cancelar'}</Boton>}
            {o.estado !== 'pendiente' && <Boton chico onClick={() => hacer('reabrir')}>Reabrir</Boton>}
          </div>
        )}
      </div>
      <EtiquetaListaModal abierto={etq} onCerrar={() => setEtq(false)} businessId={businessId} cel={cel} tipo="mantenimiento"
        datos={{ orden_id: o.id, equipo: o.equipo }}
        etiqueta={{ titulo: o.equipo, texto: o.titulo,
          lineas: [{ k: 'Fecha', v: o.hecha_at ? new Date(o.hecha_at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '', grande: true }],
          pie: [o.hizo || o.proveedor ? `Realizó: ${o.hizo || o.proveedor}` : '', `OM: ${o.id}`] }} />
    </Modal>
  );
}

export function FallaModal({ businessId, abierto, onCerrar, onListo, equipos, equipoInicial, cel }) {
  const [equipo, setEquipo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [desc, setDesc] = useState('');
  const [noFunciona, setNoFunciona] = useState(false);
  const [urgente, setUrgente] = useState(false);
  const [foto, setFoto] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { if (abierto) { setEquipo(equipoInicial ? String(equipoInicial) : ''); setTitulo(''); setDesc(''); setNoFunciona(false); setUrgente(false); setFoto(null); setError(''); } }, [abierto, equipoInicial]);
  const enviar = async () => {
    try {
      await MantenimientoAPI.reportarFalla(businessId, { equipo_id: Number(equipo), titulo, descripcion: desc, no_funciona: noFunciona, urgente,
        foto_url: foto?.url || null, foto_public_id: foto?.public_id || null });
      onListo?.(); onCerrar();
    } catch (e) { setError(textoError(e)); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={480} titulo="⚠ Reportar una falla"
      pie={<>{error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5, marginRight: 'auto' }}>{error}</span>}
        <Boton onClick={onCerrar}>Cancelar</Boton><Boton primario deshabilitado={!equipo || !titulo.trim()} onClick={enviar}>Avisar</Boton></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Campo label="Equipo">
          <Selector value={equipo} onChange={setEquipo} vacio="Elegí el equipo" opciones={equipos.filter((e) => e.estado !== 'baja').map((e) => ({ value: String(e.id), label: `${RUBRO[e.rubro]?.emoji || ''} ${e.nombre}${e.ubicacion ? ` · ${e.ubicacion}` : ''}` }))} />
        </Campo>
        <Campo label="Qué le pasa"><Entrada autoFocus value={titulo} maxLength={140} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: no enfría, pierde agua, hace ruido" /></Campo>
        <Campo label="Detalle (opcional)"><Entrada value={desc} maxLength={1000} onChange={(e) => setDesc(e.target.value)} /></Campo>
        <Campo label="Foto (opcional)"><Adjuntar businessId={businessId} valor={foto} onCambio={setFoto} onError={setError} /></Campo>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Boton activo={noFunciona} onClick={() => setNoFunciona((v) => !v)}>{noFunciona ? '✓ ' : ''}No funciona</Boton>
          <Boton activo={urgente} onClick={() => setUrgente((v) => !v)}>{urgente ? '✓ ' : ''}Es urgente</Boton>
        </div>
        <Texto sutil style={{ fontSize: 12 }}>Le llega al jefe de cocina, al dueño y al admin.</Texto>
      </div>
    </Modal>
  );
}

// Unidades de la frecuencia: también años (Tareas Operativas de Diego, 01/12/2026).
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const UNIDADES = [{ value: 'dias', label: 'días' }, { value: 'semanas', label: 'semanas' }, { value: 'meses', label: 'meses' }, { value: 'anios', label: 'años' }];
// Fecha + N días/semanas/meses/años (para la primera alerta a partir del último service).
const sumarIntervalo = (iso, n, unidad) => {
  if (!iso) return '';
  const d = new Date(iso + 'T12:00:00');
  if (unidad === 'dias') d.setDate(d.getDate() + n);
  else if (unidad === 'semanas') d.setDate(d.getDate() + 7 * n);
  else { const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + (unidad === 'anios' ? 12 * n : n)); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function FormPlan({ plan, ctx, onGuardar, onCancelar }) {
  const [v, setV] = useState(() => ({
    nombre: plan?.nombre || '', descripcion: plan?.descripcion || '', cada_n: String(plan?.cada_n || 1), unidad: plan?.unidad || 'meses',
    dias_semana: plan?.dias_semana || [],
    // Responsable: 'u:<persona>' o 'p:<puesto>' (subrol de Staff, ej. «Mantenimiento general»).
    resp: plan?.responsable_puesto_id ? `p:${plan.responsable_puesto_id}` : plan?.responsable_user_id ? `u:${plan.responsable_user_id}` : '',
    nota_obligatoria: !!plan?.nota_obligatoria, proxima: plan?.proxima || isoHoy(), activo: plan?.activo !== false,
    semana_mes: plan?.semana_mes ? String(plan.semana_mes) : '', mes_anio: plan?.mes_anio ? String(plan.mes_anio) : '',
  }));
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const toggleDia = (d) => setV((o) => ({ ...o, dias_semana: o.dias_semana.includes(d) ? o.dias_semana.filter((x) => x !== d) : [...o.dias_semana, d] }));
  return (
    <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Campo label="Qué hay que hacer"><Entrada autoFocus value={v.nombre} maxLength={100} onChange={(e) => set('nombre')(e.target.value)} placeholder="Ej.: Limpieza de radiador" /></Campo>
      <Campo label="Cómo (opcional)"><Entrada value={v.descripcion} maxLength={1000} onChange={(e) => set('descripcion')(e.target.value)} /></Campo>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Campo label="Cada" style={{ width: 80 }}><Entrada inputMode="numeric" value={v.cada_n} onChange={(e) => set('cada_n')(e.target.value.replace(/[^\d]/g, ''))} /></Campo>
        <Campo label=" " style={{ width: 130 }}><Selector value={v.unidad} onChange={set('unidad')} opciones={UNIDADES} /></Campo>
        <Campo label={plan ? 'Próxima vez' : 'Primera vez'} style={{ width: 160 }}><CampoFecha sx={sxFecha} value={v.proxima} onChange={set('proxima')} /></Campo>
      </div>
      {(v.unidad === 'meses' || v.unidad === 'anios') && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Campo label="Semana del mes" style={{ width: 170 }} ayuda="Ej.: la 4.ª semana de cada mes.">
            <Selector value={v.semana_mes} onChange={set('semana_mes')} vacio="El mismo día"
              opciones={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n}.ª semana` }))} />
          </Campo>
          {v.unidad === 'anios' && (
            <Campo label="Mes del año" style={{ width: 170 }}>
              <Selector value={v.mes_anio} onChange={set('mes_anio')} vacio="El mismo mes"
                opciones={MESES.map((m, i) => ({ value: String(i + 1), label: m }))} />
            </Campo>
          )}
        </div>
      )}
      <Campo label="Días en que se puede hacer" ayuda={v.dias_semana.length ? 'Si la fecha cae otro día, pasa al siguiente permitido.' : 'Cualquier día.'}>
        <div style={{ display: 'flex', gap: 4 }}>{DIAS.map(([d, l]) => <Boton key={d} chico activo={v.dias_semana.includes(d)} onClick={() => toggleDia(d)} style={{ minWidth: 34 }}>{l}</Boton>)}</div>
      </Campo>
      <Campo label="Responsable">
        <Selector value={v.resp} onChange={set('resp')} vacio="El del equipo" opciones={[
          ...(ctx?.puestos || []).map((x) => ({ value: `p:${x.id}`, label: `Puesto: ${x.nombre}` })),
          ...(ctx?.equipo || []).map((u) => ({ value: `u:${u.id}`, label: u.nombre })),
        ]} />
      </Campo>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: FB, fontSize: 13, color: T.text2 }}>
        <input type="checkbox" checked={v.nota_obligatoria} onChange={(e) => set('nota_obligatoria')(e.target.checked)} /> Pedir nota al marcarlo hecho
      </label>
      {plan && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: FB, fontSize: 13, color: T.text2 }}>
          <input type="checkbox" checked={v.activo} onChange={(e) => set('activo')(e.target.checked)} /> Activo
        </label>
      )}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton primario deshabilitado={!v.nombre.trim()} onClick={() => onGuardar({ ...v, id: plan?.id, cada_n: Number(v.cada_n) || 1,
          responsable_user_id: v.resp.startsWith('u:') ? Number(v.resp.slice(2)) : null,
          responsable_puesto_id: v.resp.startsWith('p:') ? Number(v.resp.slice(2)) : null,
          semana_mes: Number(v.semana_mes) || null, mes_anio: Number(v.mes_anio) || null })}>Guardar</Boton>
      </div>
    </div>
  );
}

/** Foto del equipo (usuaria 03/12/2026): arriba de la ficha; quien planifica la pone, la cambia o la saca. */
function FotoEquipo({ businessId, equipo, puede, onListo, onError }) {
  const [subiendo, setSubiendo] = useState(false);
  const guardar = async (foto) => {
    onError?.(''); setSubiendo(true);
    try { onListo(await MantenimientoAPI.fotoEquipo(businessId, equipo.id, { foto_url: foto?.url || null, foto_public_id: foto?.public_id || null })); }
    catch (x) { onError?.(textoError(x)); } finally { setSubiendo(false); }
  };
  if (!equipo.foto_url && !puede) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, padding: 8, background: T.head, border: `1px solid ${T.border}`, borderRadius: 12 }}>
      {equipo.foto_url
        ? <a href={equipo.foto_url} target="_blank" rel="noreferrer" title="Ver la foto entera"><img src={equipo.foto_url} alt={equipo.nombre} style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 9, display: 'block', border: `1px solid ${T.border}` }} /></a>
        : <div style={{ width: 96, height: 72, borderRadius: 9, border: `1px dashed ${T.border2}`, display: 'grid', placeItems: 'center', color: T.text3, fontSize: 24 }}>📷</div>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FB, fontSize: 12.5, fontWeight: 600, color: T.text2, marginBottom: 6 }}>{equipo.foto_url ? 'Foto del equipo' : 'Sin foto del equipo todavía'}</div>
        {puede && (subiendo ? <Texto sutil>Guardando…</Texto> : (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Adjuntar businessId={businessId} valor={null} onCambio={(f) => f && guardar(f)} onError={onError} />
            {equipo.foto_url && <Boton chico peligro onClick={() => { if (window.confirm('¿Sacar la foto del equipo?')) guardar(null); }}>Sacar</Boton>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EquipoModal({ businessId, equipoId, abierto, onCerrar, onCambio, onAviso, ctx, cel, onFalla, onOrden }) {
  const [d, setD] = useState(null);
  const [solapa, setSolapa] = useState('mant');
  const [v, setV] = useState(null);
  const [planEdit, setPlanEdit] = useState(null);
  const [error, setError] = useState('');
  const nuevo = !equipoId;
  // Alta con mantenimiento (usuaria 27/11/2026): fecha del último service y alerta para el que se repite.
  const [conMant, setConMant] = useState(false);
  const [ultService, setUltService] = useState('');
  const [alerta, setAlerta] = useState({ on: true, nombre: 'Service', cada_n: '6', unidad: 'meses', proxima: '' });
  const proximaSugerida = alerta.proxima || (ultService ? sumarIntervalo(ultService, Number(alerta.cada_n) || 1, alerta.unidad) : isoHoy());
  // Áreas a gusto del negocio (usuaria 01/12/2026: «no todos los lugares son iguales»): se crean desde acá.
  const [areasExtra, setAreasExtra] = useState([]);
  const [nuevaArea, setNuevaArea] = useState(null); // null = cerrado; texto = escribiendo
  const [creandoArea, setCreandoArea] = useState(false);
  const cargar = useCallback(async () => {
    if (!equipoId) return;
    try { const r = await MantenimientoAPI.equipo(businessId, equipoId); setD(r); setV({ ...r.equipo }); } catch (e) { setError(textoError(e)); }
  }, [businessId, equipoId]);
  useEffect(() => {
    if (!abierto) return;
    setError(''); setPlanEdit(null);
    if (nuevo) { setD(null); setV({ nombre: '', rubro: 'heladera', estado: 'activo' }); setSolapa('datos'); } else { setSolapa('mant'); cargar(); }
  }, [abierto, nuevo, cargar]);
  if (!abierto || !v) return null;
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const puede = !!ctx?.planifica;
  const guardar = async () => {
    setError('');
    let errMant = null;
    try {
      let r = await MantenimientoAPI.guardarEquipo(businessId, { ...v, precio: v.precio === '' || v.precio == null ? null : v.precio });
      if (nuevo && conMant && r?.equipo?.id) {
        const eqId = r.equipo.id;
        let planId = null;
        try {
          if (alerta.on && alerta.nombre.trim()) {
            r = await MantenimientoAPI.guardarPlan(businessId, eqId, {
              nombre: alerta.nombre.trim(), descripcion: '', cada_n: Number(alerta.cada_n) || 1, unidad: alerta.unidad,
              dias_semana: [], responsable_user_id: null, nota_obligatoria: false, proxima: proximaSugerida, activo: true,
            });
            planId = (r?.planes || []).find((p) => p.nombre === alerta.nombre.trim())?.id || null;
          }
          if (ultService) {
            await MantenimientoAPI.cargarHistorico(businessId, {
              equipo_id: eqId, fecha: ultService, tipo: 'preventivo', titulo: alerta.on && alerta.nombre.trim() ? alerta.nombre.trim() : 'Service',
              ...(planId ? { plan_id: planId } : {}),
            });
            r = await MantenimientoAPI.equipo(businessId, eqId);
          }
        } catch (e) { errMant = `El equipo se creó, pero no se pudo guardar el mantenimiento: ${textoError(e)}`; setError(errMant); }
      }
      setD(r); setV({ ...r.equipo }); onCambio?.();
      // Si algo del mantenimiento falló, la ventana queda abierta para ver el aviso.
      if (errMant) { if (nuevo) setSolapa('mant'); return; }
      // Guardado: avisa y cierra (usuaria 01/12/2026: «lo guarda pero ni avisa ni cierra»).
      onAviso?.(nuevo ? `Equipo «${r?.equipo?.nombre || v.nombre}» creado ✓` : 'Cambios guardados ✓');
      onCerrar?.();
    } catch (e) { setError(textoError(e)); }
  };
  const crearArea = async () => {
    const nombre = String(nuevaArea || '').trim();
    if (!nombre) return;
    setCreandoArea(true); setError('');
    try {
      const s = await crearSector(businessId, { nombre, scope: [] });
      setAreasExtra((xs) => [...xs, { id: s.id, nombre: s.nombre || nombre }]);
      set('sector_id')(Number(s.id));
      setNuevaArea(null);
      onAviso?.(`Área «${nombre}» creada ✓`);
    } catch (e) { setError(textoError(e)); }
    finally { setCreandoArea(false); }
  };
  const guardarPlan = async (p) => {
    try { const r = await MantenimientoAPI.guardarPlan(businessId, d.equipo.id, p); setD(r); setPlanEdit(null); onCambio?.(); } catch (e) { setError(textoError(e)); }
  };
  const e = d?.equipo;
  const est = ESTADO_EQUIPO[v.estado] || ESTADO_EQUIPO.activo;
  const borrar = async () => {
    if (!window.confirm('¿Borrar el equipo con sus planes? Si solo se dejó de usar, mejor ponelo «De baja».')) return;
    try { await MantenimientoAPI.borrarEquipo(businessId, e.id); onCambio?.(); onCerrar(); } catch (x) { setError(textoError(x)); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={720}
      pie={solapa === 'datos' && puede ? <>
        {!nuevo && <Boton peligro onClick={borrar} style={{ minHeight: 44, marginRight: 'auto' }}>Borrar</Boton>}
        <Boton primario deshabilitado={!v.nombre?.trim()} onClick={guardar} style={{ minHeight: 44, flex: cel ? 1 : undefined }}>{nuevo ? 'Crear equipo' : 'Guardar'}</Boton>
      </> : null}
      titulo={nuevo ? 'Nuevo equipo' : <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>{RUBRO[v.rubro]?.emoji} {e?.nombre}</span>
        <Pastilla color={est.color} fondo={est.fondo}>{est.label}</Pastilla></div>}>
      {error && <div style={{ color: T.bad, fontFamily: FB, fontSize: 13, marginBottom: 10 }}>{error}</div>}
      {!nuevo && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
          <Boton activo={solapa === 'mant'} onClick={() => setSolapa('mant')}>Mantenimientos</Boton>
          <Boton activo={solapa === 'hist'} onClick={() => setSolapa('hist')}>Historial</Boton>
          <Boton activo={solapa === 'datos'} onClick={() => setSolapa('datos')}>Datos</Boton>
          <span style={{ flex: 1 }} />
          <Boton chico peligro onClick={() => onFalla(e.id)}>⚠ Reportar falla</Boton>
        </div>
      )}
      {!nuevo && d?.equipo && (
        <FotoEquipo businessId={businessId} equipo={d.equipo} puede={puede} onError={setError}
          onListo={(r) => { setD(r); onCambio?.(); }} />
      )}

      {solapa === 'datos' && (
        <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr' : '1fr 1fr', gap: 10 }}>
          <Campo label="Nombre"><Entrada disabled={!puede} value={v.nombre || ''} maxLength={100} onChange={(x) => set('nombre')(x.target.value)} placeholder="Ej.: Heladera 3 puertas" /></Campo>
          <Campo label="Tipo"><Selector value={v.rubro} onChange={set('rubro')} opciones={Object.entries(RUBRO).map(([k, r]) => ({ value: k, label: `${r.emoji} ${r.label}` }))} /></Campo>
          <Campo label="Marca"><Entrada disabled={!puede} value={v.marca || ''} onChange={(x) => set('marca')(x.target.value)} /></Campo>
          <Campo label="Modelo"><Entrada disabled={!puede} value={v.modelo || ''} onChange={(x) => set('modelo')(x.target.value)} /></Campo>
          <Campo label="Dónde está"><Entrada disabled={!puede} value={v.ubicacion || ''} onChange={(x) => set('ubicacion')(x.target.value)} placeholder="Ej.: Cocina, al lado de la bacha" /></Campo>
          <Campo label="Área" ayuda={nuevaArea !== null ? 'Es la misma lista de áreas del equipo de trabajo (Configuración › Áreas).' : undefined}>
            {nuevaArea === null ? (
              <Selector value={v.sector_id ? String(v.sector_id) : ''} vacio="—"
                onChange={(x) => { if (x === '__nueva') { setNuevaArea(''); return; } set('sector_id')(Number(x) || null); }}
                opciones={[
                  ...[...(ctx?.sectores || []), ...areasExtra.filter((a) => !(ctx?.sectores || []).some((s) => Number(s.id) === Number(a.id)))]
                    .map((s) => ({ value: String(s.id), label: s.nombre })),
                  ...(ctx?.gestor ? [{ value: '__nueva', label: '+ Nueva área…' }] : []),
                ]} />
            ) : (
              <div style={{ display: 'flex', gap: 6 }}>
                <Entrada autoFocus value={nuevaArea} maxLength={60} placeholder="Ej.: Pastelería, Depósito, Terraza"
                  onChange={(e) => setNuevaArea(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') crearArea(); if (e.key === 'Escape') setNuevaArea(null); }} />
                <Boton chico primario deshabilitado={!nuevaArea.trim() || creandoArea} onClick={crearArea}>{creandoArea ? '…' : 'Crear'}</Boton>
                <Boton chico onClick={() => setNuevaArea(null)}>✕</Boton>
              </div>
            )}
          </Campo>
          <Campo label="Responsable"><Selector value={v.responsable_user_id ? String(v.responsable_user_id) : ''} onChange={(x) => set('responsable_user_id')(Number(x) || null)} vacio="—" opciones={(ctx?.equipo || []).map((u) => ({ value: String(u.id), label: u.nombre }))} /></Campo>
          <Campo label="Rubro" ayuda="A gusto: Maquinarias, Equipos de frío, Punto de venta…">
            <Entrada disabled={!puede} value={v.categoria || ''} maxLength={60} list="mant-rubros" onChange={(x) => set('categoria')(x.target.value)} placeholder="Ej.: Maquinarias" />
            <datalist id="mant-rubros">{(ctx?.categorias || []).map((cat) => <option key={cat} value={cat} />)}</datalist>
          </Campo>
          <Campo label="Alias"><Entrada disabled={!puede} value={v.alias || ''} maxLength={80} onChange={(x) => set('alias')(x.target.value)} placeholder="Como lo llama el equipo" /></Campo>
          <Campo label="Proveedor / service"><Entrada disabled={!puede} value={v.proveedor || ''} onChange={(x) => set('proveedor')(x.target.value)} /></Campo>
          <Campo label="Código interno"><Entrada disabled={!puede} value={v.codigo || ''} onChange={(x) => set('codigo')(x.target.value)} /></Campo>
          <Campo label="Estado"><Selector value={v.estado} onChange={set('estado')} opciones={Object.entries(ESTADO_EQUIPO).map(([k, s]) => ({ value: k, label: s.label }))} /></Campo>
          <Campo label="Fecha de compra"><CampoFecha sx={sxFecha} disabled={!puede} value={v.fecha_compra || ''} onChange={set('fecha_compra')} /></Campo>
          <Campo label="Instalación"><CampoFecha sx={sxFecha} disabled={!puede} value={v.fecha_instalacion || ''} onChange={set('fecha_instalacion')} /></Campo>
          {v.estado === 'baja' && <Campo label="Fecha de baja" ayuda="Vacía = hoy."><CampoFecha sx={sxFecha} disabled={!puede} value={v.fecha_baja || ''} onChange={set('fecha_baja')} /></Campo>}
          {ctx?.gestor && <Campo label="Precio de compra"><CampoImporte size="small" sx={sxFecha} placeholder="0" value={v.precio ?? ''} onChange={set('precio')} /></Campo>}
          <Campo label="Notas" style={{ gridColumn: '1 / -1' }}><Entrada disabled={!puede} value={v.notas || ''} onChange={(x) => set('notas')(x.target.value)} /></Campo>
          {nuevo && puede && (
            <div style={{ gridColumn: '1 / -1' }}>
              {!conMant ? (
                <Boton chico onClick={() => setConMant(true)}>🔧 Mantenimiento</Boton>
              ) : (
                <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text }}>🔧 Mantenimiento</span>
                    <span onClick={() => setConMant(false)} style={{ fontFamily: FB, fontSize: 12, color: T.text3, cursor: 'pointer' }}>Quitar</span>
                  </div>
                  <Campo label="Último service (opcional)" ayuda="Queda en el historial del equipo." style={{ maxWidth: 220 }}>
                    <CampoFecha sx={sxFecha} value={ultService} onChange={setUltService} />
                  </Campo>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: FB, fontSize: 13, color: T.text2 }}>
                    <input type="checkbox" checked={alerta.on} onChange={(e) => setAlerta((a) => ({ ...a, on: e.target.checked }))} /> Necesita mantenimiento cada tanto: crear alerta
                  </label>
                  {alerta.on && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                      <Campo label="Qué hay que hacer" style={{ flex: '1 1 180px' }}><Entrada value={alerta.nombre} maxLength={100} onChange={(e) => setAlerta((a) => ({ ...a, nombre: e.target.value }))} placeholder="Ej.: Service, limpieza de filtros" /></Campo>
                      <Campo label="Cada" style={{ width: 70 }}><Entrada inputMode="numeric" value={alerta.cada_n} onChange={(e) => setAlerta((a) => ({ ...a, cada_n: e.target.value.replace(/[^\d]/g, ''), proxima: '' }))} /></Campo>
                      <Campo label=" " style={{ width: 120 }}><Selector value={alerta.unidad} onChange={(x) => setAlerta((a) => ({ ...a, unidad: x, proxima: '' }))} opciones={UNIDADES} /></Campo>
                      <Campo label="Próximo aviso" style={{ width: 160 }}><CampoFecha sx={sxFecha} value={proximaSugerida} onChange={(x) => setAlerta((a) => ({ ...a, proxima: x }))} /></Campo>
                    </div>
                  )}
                  {alerta.on && <Texto sutil style={{ fontSize: 12 }}>La orden aparece sola en la agenda una semana antes y se repite después de cada service.</Texto>}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {solapa === 'mant' && d && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Texto sutil>Los mantenimientos que se repiten. La orden aparece sola en la agenda cuando falta una semana o menos.</Texto>
          {d.planes.map((p) => (planEdit === p.id ? <FormPlan key={p.id} plan={p} ctx={ctx} onGuardar={guardarPlan} onCancelar={() => setPlanEdit(null)} /> : (
            <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 12px', border: `1px solid ${T.border}`, borderRadius: 12, fontFamily: FB, flexWrap: 'wrap', opacity: p.activo ? 1 : 0.55 }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 600, color: T.text }}>{p.nombre}</div>
                <div style={{ fontSize: 12, color: T.text3 }}>{p.frecuencia} · próxima {diaLargo(p.proxima)}{p.ultima ? ` · última ${diaLargo(p.ultima)}` : ''}{p.responsable ? ` · ${p.responsable}` : ''}</div>
              </div>
              {!p.activo && <Pastilla>Pausado</Pastilla>}
              {puede && <Boton chico onClick={() => setPlanEdit(p.id)}>✎</Boton>}
              {puede && <Boton chico peligro onClick={async () => {
                if (!window.confirm(`¿Borrar «${p.nombre}»?`)) return;
                try { setD(await MantenimientoAPI.borrarPlan(businessId, e.id, p.id)); onCambio?.(); } catch (x) { setError(textoError(x)); }
              }}>✕</Boton>}
            </div>
          )))}
          {!d.planes.length && planEdit !== 'nuevo' && <Texto sutil>Todavía no tiene mantenimientos preventivos.</Texto>}
          {puede && (planEdit === 'nuevo'
            ? <FormPlan ctx={ctx} onGuardar={guardarPlan} onCancelar={() => setPlanEdit(null)} />
            : <div style={{ display: 'flex', gap: 8 }}><Boton chico onClick={() => setPlanEdit('nuevo')}>+ Mantenimiento que se repite</Boton><Boton chico onClick={() => onOrden(e.id)}>+ Orden suelta</Boton></div>)}
          {d.ordenes.filter((o) => o.estado === 'pendiente').length > 0 && (
            <div style={{ marginTop: 6 }}>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, marginBottom: 6 }}>Pendientes</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {d.ordenes.filter((o) => o.estado === 'pendiente').map((o) => <TarjetaOrden key={o.id} o={o} hoy={isoHoy()} onAbrir={() => onOrden(e.id, o)} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {solapa === 'hist' && d && (
        <Historial d={d} ctx={ctx} cel={cel} puede={puede} businessId={businessId}
          onCargado={(r) => { setD(r); onCambio?.(); }} onAbrirOrden={(o) => onOrden(e.id, o)} />
      )}
    </Modal>
  );
}

/** Qué dice cada evento del historial del equipo (lo registra el servidor: altas, cambios, estados, planes). */
function textoEvento(ev) {
  const d = ev.detalle || {};
  switch (ev.tipo) {
    case 'equipo_alta': return 'Se dio de alta el equipo';
    case 'equipo_baja': return 'Se borró el equipo';
    case 'equipo_estado': return `Estado: ${d.antes || '—'} → ${d.despues || '—'}${d.motivo ? ` (${d.motivo})` : ''}`;
    case 'equipo_edit': return `Cambió ${(d.cambios || []).map((c) => `${c.label.toLowerCase()}: ${c.antes || '—'} → ${c.despues || '—'}`).join(' · ')}`;
    case 'plan_alta': return `Nuevo mantenimiento que se repite: «${d.nombre}»${d.frecuencia ? ` (${d.frecuencia})` : ''}`;
    case 'plan_edit': return `Se editó «${d.nombre}»${d.frecuencia ? ` (${d.frecuencia})` : ''}`;
    case 'plan_baja': return `Se borró el plan «${d.nombre}»`;
    case 'orden_reprogramada': return `«${d.titulo}» pasó del ${diaLargo(d.antes)} al ${diaLargo(d.despues)}`;
    case 'orden_cancelada': return `«${d.titulo}» ${d.salteada ? 'salteada' : 'cancelada'}${d.nota ? ` · ${d.nota}` : ''}`;
    case 'orden_reabierta': return `Se reabrió «${d.titulo}»`;
    case 'registro_editado': return `Se corrigió un registro (${d.tipo === 'estado' ? 'observación' : String(d.tipo || '').replace('_', ' ')}): «${d.antes?.nota || (d.antes?.valor ?? '—')}» → «${d.despues?.nota || (d.despues?.valor ?? '—')}»`;
    case 'registro_borrado': return `Se borró un registro (${d.tipo === 'estado' ? 'observación' : String(d.tipo || '').replace('_', ' ')})${d.nota ? `: «${d.nota}»` : d.valor != null ? `: ${d.valor}` : ''}`;
    case 'equipo_foto': return d.url ? 'Se cambió la foto del equipo' : 'Se sacó la foto del equipo';
    case 'historico_alta': return `Se cargó un mantenimiento pasado: «${d.titulo}» (${diaLargo(d.fecha)})`;
    default: return ev.tipo;
  }
}

/** Cargar un mantenimiento hecho antes (fecha pasada, foto o certificado). Jefe de cocina, dueño y admin. */
function FormHistorico({ businessId, d, ctx, onListo, onCancelar }) {
  const [v, setV] = useState({ fecha: '', tipo: 'preventivo', titulo: '', plan_id: '', proveedor: '', nota: '', costo: '' });
  const [adjunto, setAdjunto] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const hoy = isoHoy();
  const listo = v.fecha && v.fecha <= hoy && v.titulo.trim();
  const guardar = async () => {
    setGuardando(true); setError('');
    try {
      const r = await MantenimientoAPI.cargarHistorico(businessId, {
        equipo_id: d.equipo.id, fecha: v.fecha, tipo: v.tipo, titulo: v.titulo.trim(), plan_id: Number(v.plan_id) || null,
        proveedor: v.proveedor, nota: v.nota, costo: v.costo === '' ? null : v.costo,
        foto_url: adjunto?.url || null, foto_public_id: adjunto?.public_id || null,
      });
      onListo(r);
    } catch (e) { setError(textoError(e)); } finally { setGuardando(false); }
  };
  return (
    <div style={{ background: T.head, border: `1px solid ${T.border}`, borderRadius: 12, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text }}>Cargar un mantenimiento que ya se hizo</div>
      <Texto sutil style={{ fontSize: 12 }}>Para armar el historial del equipo: por ejemplo, el service que le hicieron el mes pasado, con su foto o certificado.</Texto>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Campo label="Cuándo se hizo" style={{ width: 170 }}><CampoFecha sx={sxFecha} value={v.fecha} onChange={set('fecha')} /></Campo>
        <Campo label="Tipo" style={{ flex: 1, minWidth: 160 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <Boton chico activo={v.tipo === 'preventivo'} onClick={() => set('tipo')('preventivo')}>Mantenimiento</Boton>
            <Boton chico activo={v.tipo === 'correctivo'} onClick={() => set('tipo')('correctivo')}>Arreglo de una falla</Boton>
          </div>
        </Campo>
      </div>
      {v.fecha > hoy && <div style={{ color: T.warn, fontSize: 12.5 }}>La fecha es futura: para lo que viene, usá «+ Orden suelta».</div>}
      <Campo label="Qué se hizo"><Entrada value={v.titulo} maxLength={140} onChange={(x) => set('titulo')(x.target.value)} placeholder="Ej.: service completo, cambio de compresor, limpieza de serpentina" /></Campo>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {d.planes.length > 0 && (
          <Campo label="Es parte de (opcional)" style={{ flex: 1, minWidth: 180 }}>
            <Selector value={v.plan_id} onChange={set('plan_id')} vacio="— Ninguno —" opciones={d.planes.map((p) => ({ value: String(p.id), label: `${p.nombre}${p.frecuencia ? ` · ${p.frecuencia}` : ''}` }))} />
          </Campo>
        )}
        <Campo label="Lo hizo (técnico / service)" style={{ flex: 1, minWidth: 180 }}><Entrada value={v.proveedor} maxLength={80} onChange={(x) => set('proveedor')(x.target.value)} /></Campo>
        {ctx?.gestor && <Campo label="Costo (opcional)" style={{ width: 150 }}><CampoImporte size="small" sx={sxFecha} placeholder="0" value={v.costo} onChange={set('costo')} /></Campo>}
      </div>
      <Campo label="Nota (opcional)"><Entrada value={v.nota} maxLength={1000} onChange={(x) => set('nota')(x.target.value)} /></Campo>
      <Campo label="Foto o certificado (opcional)"><Adjuntar businessId={businessId} valor={adjunto} onCambio={setAdjunto} pdf onError={setError} /></Campo>
      {v.plan_id && <Texto sutil style={{ fontSize: 12 }}>Si es más nuevo que la última vez del plan, el plan sigue a partir de esta fecha.</Texto>}
      {error && <div style={{ color: T.bad, fontSize: 13 }}>{error}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton primario deshabilitado={!listo || guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar en el historial'}</Boton>
      </div>
    </div>
  );
}

/** Historial del equipo: mantenimientos hechos, registros y cambios, del más nuevo al más viejo. */
function Historial({ d, ctx, cel, puede, businessId, onCargado, onAbrirOrden }) {
  const [cargando, setCargando] = useState(false);
  // Dueño y admin corrigen o borran registros desde el historial (usuaria 03/12/2026).
  const [editando, setEditando] = useState(null);
  const [errReg, setErrReg] = useState('');
  const recargar = async () => { try { onCargado(await MantenimientoAPI.equipo(businessId, d.equipo.id)); } catch (e) { setErrReg(textoError(e)); } };
  const borrarReg = async (r) => {
    if (!window.confirm(`¿Borrar este registro (${r.tipo_label}${r.nota ? ` · ${r.nota}` : ''})?`)) return;
    setErrReg('');
    try { await MantenimientoAPI.borrarRegistro(businessId, r.id); await recargar(); } catch (e) { setErrReg(textoError(e)); }
  };
  const g = d.resumen_gasto;
  const items = [
    ...d.ordenes.filter((o) => o.estado !== 'pendiente').map((o) => ({ k: `o${o.id}`, t: o.hecha_at || o.fecha, o })),
    ...d.registros.map((r) => ({ k: `r${r.id}`, t: r.created_at, r })),
    ...(d.eventos || []).filter((ev) => ev.tipo !== 'historico_alta').map((ev) => ({ k: `e${ev.id}`, t: ev.created_at, ev })),
  ].sort((a, b) => String(b.t).localeCompare(String(a.t)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {g && (
        <div style={{ display: 'grid', gridTemplateColumns: cel ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 8 }}>
          {[['Compra', g.precio_compra], ['Arreglos y services', g.arreglos_total], ['Total gastado', g.total_gastado], ['Últimos 12 meses', g.ultimos_12_meses]].map(([l, n]) => (
            <div key={l} style={{ background: '#fff', border: `1px solid ${T.border}`, borderRadius: 12, padding: '8px 10px', fontFamily: FB }}>
              <div style={{ fontSize: 11.5, color: T.text3 }}>{l}</div>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 15, color: T.ink }}>{pesos(n)}</div>
            </div>
          ))}
        </div>
      )}
      {puede && (cargando
        ? <FormHistorico businessId={businessId} d={d} ctx={ctx} onCancelar={() => setCargando(false)} onListo={(r) => { setCargando(false); onCargado(r); }} />
        : <div><Boton chico onClick={() => setCargando(true)}>+ Cargar un mantenimiento que ya se hizo</Boton></div>)}
      {items.map((x) => {
        if (x.o) return <TarjetaOrden key={x.k} o={x.o} hoy={isoHoy()} onAbrir={() => onAbrirOrden(x.o)} />;
        if (x.r) {
          if (editando === x.r.id) {
            return (
              <div key={x.k} style={{ padding: '4px 10px', borderBottom: `1px solid ${T.border}` }}>
                <Texto sutil style={{ fontSize: 12 }}><b>{x.r.tipo_label}</b> · {x.r.usuario} · {fechaHora(x.r.created_at)}</Texto>
                <EditorRegistro businessId={businessId} r={x.r} onCancelar={() => setEditando(null)} onListo={async () => { setEditando(null); await recargar(); }} />
              </div>
            );
          }
          return (
            <div key={x.k} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 10px', borderBottom: `1px solid ${T.border}`, fontFamily: FB, fontSize: 13, flexWrap: cel ? 'wrap' : 'nowrap' }}>
              <span style={{ flex: 1, color: T.text }}><b>{x.r.tipo_label}</b>{x.r.valor != null ? ` · ${x.r.valor} ${x.r.unidad || ''}` : ''}{x.r.nota ? ` · ${x.r.nota}` : ''}</span>
              {x.r.foto_url && <VerAdjunto url={x.r.foto_url} chico />}
              <span style={{ color: T.text3, fontSize: 12 }}>{x.r.usuario} · {fechaHora(x.r.created_at)}</span>
              {ctx?.gestor && (
                <span style={{ display: 'inline-flex', gap: 4 }}>
                  <Boton chico title="Corregir" onClick={() => setEditando(x.r.id)}>✎</Boton>
                  <Boton chico peligro title="Borrar" onClick={() => borrarReg(x.r)}>✕</Boton>
                </span>
              )}
            </div>
          );
        }
        return (
          <div key={x.k} style={{ display: 'flex', gap: 10, padding: '6px 10px', fontFamily: FB, fontSize: 12.5, color: T.text2 }}>
            <span style={{ color: T.text3 }}>•</span>
            <span style={{ flex: 1 }}>{textoEvento(x.ev)}</span>
            <span style={{ color: T.text3, fontSize: 12, whiteSpace: 'nowrap' }}>{x.ev.usuario} · {fechaHora(x.ev.created_at)}</span>
          </div>
        );
      })}
      {errReg && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5 }}>{errReg}</span>}
      {!items.length && <Texto sutil>Sin historial todavía.{puede ? ' Si ya le hicieron mantenimientos, cargalos con el botón de arriba.' : ''}</Texto>}
    </div>
  );
}

export function NuevaOrdenModal({ businessId, abierto, onCerrar, onListo, equipos, equipoInicial, ctx, cel }) {
  const [v, setV] = useState({});
  const [error, setError] = useState('');
  useEffect(() => { if (abierto) { setV({ equipo_id: equipoInicial ? String(equipoInicial) : '', titulo: '', descripcion: '', fecha: isoHoy(), responsable_user_id: '', tipo: 'preventivo' }); setError(''); } }, [abierto, equipoInicial]);
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  const guardar = async () => {
    try { await MantenimientoAPI.crearOrden(businessId, { ...v, equipo_id: Number(v.equipo_id), responsable_user_id: Number(v.responsable_user_id) || null }); onListo?.(); onCerrar(); }
    catch (e) { setError(textoError(e)); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} cel={cel} ancho={500} titulo="Nueva orden de mantenimiento"
      pie={<>{error && <span style={{ color: T.bad, fontFamily: FB, fontSize: 12.5, marginRight: 'auto' }}>{error}</span>}
        <Boton onClick={onCerrar}>Cancelar</Boton><Boton primario deshabilitado={!v.equipo_id || !v.titulo?.trim()} onClick={guardar}>Crear</Boton></>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Campo label="Equipo"><Selector value={v.equipo_id} onChange={set('equipo_id')} vacio="Elegí el equipo" opciones={equipos.filter((e) => e.estado !== 'baja').map((e) => ({ value: String(e.id), label: `${RUBRO[e.rubro]?.emoji || ''} ${e.nombre}` }))} /></Campo>
        <Campo label="Qué hay que hacer"><Entrada value={v.titulo || ''} maxLength={140} onChange={(e) => set('titulo')(e.target.value)} /></Campo>
        <Campo label="Detalle (opcional)"><Entrada value={v.descripcion || ''} maxLength={1000} onChange={(e) => set('descripcion')(e.target.value)} /></Campo>
        <div style={{ display: 'flex', gap: 8 }}>
          <Campo label="Para el" style={{ flex: 1 }}><CampoFecha sx={sxFecha} value={v.fecha || ''} onChange={set('fecha')} /></Campo>
          <Campo label="Responsable" style={{ flex: 1 }}><Selector value={v.responsable_user_id} onChange={set('responsable_user_id')} vacio="Sin asignar" opciones={(ctx?.equipo || []).map((u) => ({ value: String(u.id), label: u.nombre }))} /></Campo>
        </div>
      </div>
    </Modal>
  );
}
