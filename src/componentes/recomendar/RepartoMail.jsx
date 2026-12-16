// src/componentes/recomendar/RepartoMail.jsx
// Reparto por mail de «Qué recomendar» (Diego 16/12/2026), dentro de la ⚙ del sector.
// · Un solo reparto por sucursal (el negocio activo) para mozos, gerente y marketing: todos reciben el
//   mismo mail (Estrellas y Recomendá con su descripción, sin precios).
// · Los contactos no necesitan usuario; si ese mail después crea cuenta, queda unido («con usuario»).
// · Se programa: por defecto mensual, el día 1. Apagado hasta que alguien lo prende.
// · «Probar» manda el mail ya mismo a ese contacto, con la marca [Prueba].
// Back: GET/PUT /businesses/:id/reparto…, services/reparto.js.
import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/servicios/apiBusinesses';
import { useCelular } from '@/componentes/base';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.14)', line2: 'rgba(21,33,62,.08)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', verde: '#1a9c6e', verdeBg: '#E7F6EF', rojo: '#d04545',
};
const ROLES = [
  { id: 'mozos', t: 'Mozos' }, { id: 'gerente', t: 'Gerente' }, { id: 'marketing', t: 'Marketing' }, { id: 'otro', t: 'Otro' },
];
const NOMBRE_ROL = Object.fromEntries(ROLES.map((r) => [r.id, r.t]));
const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const ERRORES = {
  email_invalido: 'Ese mail no parece válido.',
  email_repetido: 'Ese mail ya está en el reparto de esta sucursal.',
  sin_contactos: 'No hay a quién mandarlo.',
  no_salio: 'El mail no salió. Probá de nuevo en un rato.',
};
const fechaLarga = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};
const fechaHora = (ts) => {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export function useReparto(businessId) {
  return useQuery({
    queryKey: ['reparto', businessId],
    queryFn: () => http(`/businesses/${businessId}/reparto`, { withBusinessId: false, cache: false }),
    enabled: !!businessId,
    staleTime: 60 * 1000,
    keepPreviousData: true,
    retry: 1,
  });
}

export default function RepartoMail({ businessId, nombreSucursal }) {
  const celular = useCelular();
  const qc = useQueryClient();
  const { data, isLoading, isError } = useReparto(businessId);
  const [nuevo, setNuevo] = useState({ nombre: '', email: '', rol: 'marketing' });
  const [aviso, setAviso] = useState(null); // { ok, t }
  const [ocupado, setOcupado] = useState(null);
  const alto = celular ? 44 : 40;

  useEffect(() => { setAviso(null); }, [businessId]);

  const pedir = async (clave, path, method, body, okTexto) => {
    setOcupado(clave); setAviso(null);
    try {
      const r = await http(`/businesses/${businessId}/reparto${path}`, { method, body, withBusinessId: false });
      if (r?.config) qc.setQueryData(['reparto', businessId], r);
      if (okTexto) setAviso({ ok: true, t: typeof okTexto === 'function' ? okTexto(r) : okTexto });
      return r;
    } catch (e) {
      const codigo = String(e?.message || '').split(':')[0];
      setAviso({ ok: false, t: ERRORES[codigo] || 'No se pudo guardar. Probá de nuevo.' });
      return null;
    } finally { setOcupado(null); }
  };

  const config = data?.config || { activo: false, frecuencia: 'mensual', dia: 1 };
  const contactos = data?.contactos || [];
  const guardarConfig = (cambios) => {
    const c = { ...config, ...cambios };
    // Lo que se ve cambia al instante; el servidor confirma.
    qc.setQueryData(['reparto', businessId], (v) => (v ? { ...v, config: { ...v.config, ...c } } : v));
    pedir('config', '/config', 'PUT', c);
  };
  const agregar = async () => {
    const r = await pedir('agregar', '/contactos', 'POST', nuevo, 'Contacto agregado.');
    if (r) setNuevo((n) => ({ nombre: '', email: '', rol: n.rol }));
  };
  const verMail = async () => {
    const w = window.open('', '_blank');
    setOcupado('ver');
    try {
      const r = await http(`/businesses/${businessId}/reparto/vista-previa`, { withBusinessId: false, cache: false });
      if (w) { w.document.open(); w.document.write(r.html); w.document.title = r.asunto; w.document.close(); }
    } catch {
      if (w) w.close();
      setAviso({ ok: false, t: 'No se pudo armar el mail.' });
    } finally { setOcupado(null); }
  };

  const campo = {
    height: alto, boxSizing: 'border-box', borderRadius: 8, border: `1px solid ${T.line}`, padding: '0 10px',
    fontFamily: 'inherit', fontSize: 13, color: T.txt, background: '#fff', minWidth: 0,
  };
  const botonChico = (color) => ({
    height: celular ? 44 : 32, minWidth: celular ? 44 : 32, padding: '0 10px', borderRadius: 8, border: `1px solid ${T.line}`,
    background: '#fff', color, fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 12, cursor: 'pointer', flexShrink: 0,
  });

  if (isLoading && !data) return <div style={{ fontSize: 13, color: T.txt3 }}>Cargando…</div>;
  if (isError && !data) return <div style={{ fontSize: 13, color: T.txt2 }}>No se pudo traer el reparto. Probá de nuevo en un rato.</div>;

  const ultimo = (data?.envios || [])[0];

  return (
    <div style={{ fontSize: 13, color: T.txt }}>
      <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13.5 }}>
        Reparto por mail{nombreSucursal ? <span style={{ fontWeight: 500, color: T.txt2 }}> · {nombreSucursal}</span> : null}
      </div>
      <div style={{ fontSize: 12, color: T.txt3, marginTop: 2, lineHeight: 1.45 }}>
        Mozos, gerente y marketing reciben el mismo mail: Estrellas y Recomendá con su descripción, sin precios. No hace falta que tengan usuario.
      </div>

      {/* Programación */}
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, minHeight: alto, cursor: 'pointer' }}>
        <input type="checkbox" checked={!!config.activo} onChange={(e) => guardarConfig({ activo: e.target.checked })}
          style={{ width: 18, height: 18, accentColor: T.celeste, margin: 0 }} />
        <span style={{ fontWeight: 700 }}>Mandarlo solo</span>
        <span style={{ marginLeft: 'auto', fontSize: 12, color: config.activo ? T.verde : T.txt3, fontWeight: 600 }}>
          {config.activo ? (data?.proximo ? `Próximo: ${fechaLarga(data.proximo)}` : 'Programado') : 'Apagado'}
        </span>
      </label>
      <div style={{ display: 'flex', gap: 8, opacity: config.activo ? 1 : 0.5 }}>
        <select aria-label="Frecuencia" value={config.frecuencia} disabled={!config.activo}
          onChange={(e) => guardarConfig({ frecuencia: e.target.value, dia: 1 })} style={{ ...campo, flex: 1 }}>
          <option value="mensual">Todos los meses</option>
          <option value="quincenal">Cada 15 días (1 y 16)</option>
          <option value="semanal">Todas las semanas</option>
        </select>
        {config.frecuencia === 'mensual' && (
          <select aria-label="Día del mes" value={config.dia} disabled={!config.activo}
            onChange={(e) => guardarConfig({ dia: Number(e.target.value) })} style={{ ...campo, width: 96 }}>
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>el día {d}</option>)}
          </select>
        )}
        {config.frecuencia === 'semanal' && (
          <select aria-label="Día de la semana" value={config.dia} disabled={!config.activo}
            onChange={(e) => guardarConfig({ dia: Number(e.target.value) })} style={{ ...campo, width: 118 }}>
            {DIAS_SEMANA.map((d, i) => <option key={d} value={i + 1}>los {d}</option>)}
          </select>
        )}
      </div>
      {config.activo && !contactos.some((c) => c.activo) && (
        <div style={{ fontSize: 12, color: T.rojo, marginTop: 6 }}>Sumá al menos un contacto: si no, no le llega a nadie.</div>
      )}

      {/* Contactos */}
      <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 12.5, marginTop: 16, color: T.txt2 }}>
        Contactos {contactos.length ? <span style={{ fontWeight: 500 }}>({contactos.length})</span> : null}
      </div>
      {!contactos.length && (
        <div style={{ fontSize: 12, color: T.txt3, marginTop: 4 }}>Todavía nadie. Agregá a tu CM, al gerente o a los mozos.</div>
      )}
      <div>
        {contactos.map((c) => (
          <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: `1px solid ${T.line2}`, opacity: c.activo ? 1 : 0.55 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nombre || c.email}</div>
              <div style={{ fontSize: 12, color: T.txt3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.rol && <span style={{ color: T.celesteDeep, fontWeight: 600 }}>{NOMBRE_ROL[c.rol] || c.rol}</span>}
                {[c.rol ? '' : null, c.nombre ? c.email : null, c.tieneUsuario ? 'con usuario' : null, !c.activo ? 'en pausa' : null]
                  .filter((x) => x != null).join(' · ')}
              </div>
            </div>
            <button type="button" title={`Mandar el mail de prueba a ${c.email}`} disabled={!!ocupado}
              onClick={() => pedir(`p${c.id}`, '/prueba', 'POST', { contactoId: c.id }, `Mail de prueba enviado a ${c.email}.`)}
              style={botonChico(T.celesteDeep)}>{ocupado === `p${c.id}` ? '…' : 'Probar'}</button>
            <button type="button" title={c.activo ? 'Pausar: deja de recibirlo' : 'Vuelve a recibirlo'} disabled={!!ocupado}
              onClick={() => pedir(`a${c.id}`, `/contactos/${c.id}`, 'PATCH', { activo: !c.activo })}
              style={botonChico(T.txt2)}>{c.activo ? 'Pausar' : 'Activar'}</button>
            <button type="button" aria-label={`Sacar a ${c.nombre || c.email} del reparto`} title="Sacar del reparto" disabled={!!ocupado}
              onClick={() => pedir(`b${c.id}`, `/contactos/${c.id}`, 'DELETE')}
              style={{ ...botonChico(T.txt3), fontSize: 16, padding: 0 }}>×</button>
          </div>
        ))}
      </div>

      {/* Agregar */}
      <form onSubmit={(e) => { e.preventDefault(); if (nuevo.email.trim()) agregar(); }}
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
        <input aria-label="Nombre" placeholder="Nombre" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} style={campo} />
        <select aria-label="Para" value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value })} style={campo}>
          {ROLES.map((r) => <option key={r.id} value={r.id}>{r.t}</option>)}
        </select>
        <input aria-label="Mail" type="email" inputMode="email" autoComplete="off" placeholder="mail@ejemplo.com" value={nuevo.email}
          onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} style={{ ...campo, gridColumn: '1 / -1' }} />
        <button type="submit" disabled={!nuevo.email.trim() || !!ocupado} style={{
          gridColumn: '1 / -1', height: alto, borderRadius: 8, border: 'none', background: nuevo.email.trim() ? T.celeste : '#cfe9f5',
          color: '#fff', fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13, cursor: nuevo.email.trim() ? 'pointer' : 'default',
        }}>{ocupado === 'agregar' ? 'Agregando…' : '+ Agregar al reparto'}</button>
      </form>

      {aviso && (
        <div role="status" style={{ marginTop: 10, fontSize: 12.5, borderRadius: 8, padding: '8px 10px',
          background: aviso.ok ? T.verdeBg : '#FDECEC', color: aviso.ok ? T.verde : T.rojo }}>{aviso.t}</div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
        <button type="button" onClick={verMail} disabled={!!ocupado}
          style={{ ...botonChico(T.celesteDeep), height: alto }}>{ocupado === 'ver' ? 'Armando…' : 'Ver el mail'}</button>
        {ultimo && (
          <span style={{ fontSize: 11.5, color: T.txt3, lineHeight: 1.4 }}>
            Último envío{ultimo.prueba ? ' (prueba)' : ''}: {fechaHora(ultimo.enviado_at)} · {ultimo.fallidos ? `${ultimo.ok} salió, ${ultimo.fallidos} no` : `salió a ${ultimo.ok}`}
          </span>
        )}
      </div>
    </div>
  );
}
