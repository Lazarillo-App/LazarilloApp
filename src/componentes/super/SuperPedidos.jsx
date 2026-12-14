// src/componentes/super/SuperPedidos.jsx
// Bandeja de pedidos de los clientes (13/11/2026): lo que mandan desde el chat de Anthony, con su
// captura. Se cambia el estado, el tipo, el alcance y a quién está asignado; se responde al cliente
// (lo ve en el chat y le llega por mail) o se deja una nota interna; y se crean ajustes a medida.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Stack, Drawer, IconButton, CircularProgress, Alert } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import { SuperAPI } from '@/servicios/apiSoporte';
import { showAlert } from '@/servicios/appAlert';
import { Link } from 'react-router-dom';
import AjusteDialog from './AjusteDialog';
import { T, FT, FB } from '@/componentes/ui/temaDiego';

const ESTADOS = [
  ['nuevo', 'Nuevo', '#64748b'],
  ['revision', 'En revisión', '#2563eb'],
  ['contactar', 'Hay que contactarlo', '#d97706'],
  ['desarrollo', 'En desarrollo', '#7c3aed'],
  ['resuelto', 'Resuelto', '#15803d'],
  ['descartado', 'Descartado', '#94a3b8'],
];
const TIPOS = [['problema', 'Problema', '#dc2626'], ['pedido', 'Pedido', '#7c3aed'], ['consulta', 'Consulta', '#0891b2']];
const ALCANCES = [['', 'Sin definir'], ['negocio', 'Solo este negocio'], ['usuario', 'Los negocios de este usuario'], ['global', 'Global (todos)']];
const FILTROS = [['abiertos', 'Abiertos'], ...ESTADOS.map(([k, l]) => [k, l]), ['', 'Todos']];
const colorDe = (lista, k) => lista.find((x) => x[0] === k)?.[2] || '#64748b';
const nombreDe = (lista, k) => lista.find((x) => x[0] === k)?.[1] || k || '—';
// Título del pedido armado con lo que eligió en el chat (Diego 14/11/2026: el texto libre no sirve
// de título). Motivo + la respuesta a la pregunta o, si no hubo, la pantalla desde donde escribió.
const MOTIVOS = { armar: 'Armar mi negocio', pos: 'Conectar el POS', tecnico: 'Problema técnico', duda: 'Duda de uso',
  cambio: 'Pedido de cambio', otra: 'Mensaje' };
const PANTALLAS = [[/^\/rrhh\/cronogramas/, 'RRHH › Cronogramas'], [/^\/rrhh\/nomina/, 'RRHH › Nómina'], [/^\/rrhh/, 'RRHH'],
  [/^\/(tableros|plaza)/, 'Tableros'], [/^\/menu/, 'Recetas › Menú'], [/^\/insumos/, 'Recetas › Insumos'],
  [/^\/agrupaciones/, 'Recetas › Agrupaciones'], [/^\/gestion/, 'Resultados'], [/^\/conciliacion/, 'Conciliación'],
  [/^\/movimientos-bancarios/, 'Movimientos bancarios'], [/^\/configuracion/, 'Configuración'], [/^\/perfil/, 'Mi perfil'],
  [/^\/m(\/|$)/, 'Celular'], [/^\/(inicio|$)/, 'Inicio']];
export const nombrePantalla = (ruta) => PANTALLAS.find(([re]) => re.test(String(ruta || '')))?.[1] || '';
export const tituloPedido = (p) => {
  const motivo = MOTIVOS[p.opcion] || nombreDe(TIPOS, p.tipo) || 'Pedido';
  const resp = String(p.respuesta || '').trim();
  const extra = resp && !/^(otra|nada todav[ií]a)$/i.test(resp) ? resp : nombrePantalla(p.pantalla);
  return extra ? `${motivo} · ${extra}` : motivo;
};
const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

// Descartar de un toque (Diego 14/12/2026): el pedido pasa a «Descartado» y, si ya estaba en
// Pendientes de desarrollo, ese pendiente se cierra con una nota. «Deshacer» vuelve todo atrás.
async function descartarPedido(p) {
  await SuperAPI.actualizarPedido(p.id, { estado: 'descartado' });
  if (p.tarea_id) {
    await SuperAPI.actualizarTarea(p.tarea_id, { estado: 'hecha' }).catch(() => {});
    SuperAPI.notaTarea(p.tarea_id, `Descartado junto con el pedido #${p.id}.`).catch(() => {});
  }
}
async function deshacerDescarte(p) {
  await SuperAPI.actualizarPedido(p.id, { estado: p.estado });
  if (p.tarea_id) {
    await SuperAPI.actualizarTarea(p.tarea_id, { estado: 'pendiente' }).catch(() => {});
    SuperAPI.notaTarea(p.tarea_id, `Se volvió a abrir el pedido #${p.id}.`).catch(() => {});
  }
}

export default function SuperPedidos({ pedidoInicial = null, onPedidoAbierto, catalogo = [] }) {
  const [filtro, setFiltro] = useState('abiertos');
  const [q, setQ] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [abiertoId, setAbiertoId] = useState(pedidoInicial);
  const [deshacer, setDeshacer] = useState(null); // pedido recién descartado (como estaba antes)
  const timerDeshacer = useRef(null);

  const cargar = useCallback(async () => {
    setError('');
    try { setDatos(await SuperAPI.pedidos({ estado: filtro, q })); }
    catch (e) { setError(e?.status === 403 ? 'Tu cuenta ya no es super usuario.' : 'No se pudieron cargar los pedidos.'); }
  }, [filtro, q]);
  useEffect(() => { const t = setTimeout(cargar, q ? 300 : 0); return () => clearTimeout(t); }, [cargar, q]);
  useEffect(() => { if (pedidoInicial) setAbiertoId(pedidoInicial); }, [pedidoInicial]);

  const abrir = (id) => { setAbiertoId(id); onPedidoAbierto?.(id); };
  const cerrar = () => { setAbiertoId(null); onPedidoAbierto?.(null); cargar(); };
  const descartar = async (p) => {
    const antes = datos;
    // Se ve al instante: sale de la lista (salvo que se esté mirando «Todos»).
    setDatos((d) => ({ ...d, pedidos: d.pedidos.flatMap((x) => (x.id !== p.id ? [x] : filtro === '' ? [{ ...x, estado: 'descartado' }] : [])) }));
    clearTimeout(timerDeshacer.current);
    setDeshacer(p);
    timerDeshacer.current = setTimeout(() => setDeshacer(null), 7000);
    try { await descartarPedido(p); cargar(); }
    catch { setDatos(antes); setDeshacer(null); showAlert('No se pudo descartar.', 'error'); }
  };
  const volver = async () => {
    const p = deshacer; if (!p) return;
    clearTimeout(timerDeshacer.current); setDeshacer(null);
    try { await deshacerDescarte(p); cargar(); showAlert(`Pedido #${p.id} vuelve a ${nombreDe(ESTADOS, p.estado)}.`, 'success'); }
    catch { showAlert('No se pudo deshacer.', 'error'); }
  };
  useEffect(() => () => clearTimeout(timerDeshacer.current), []);

  const cuentas = datos?.cuentas || {};
  const abiertos = ESTADOS.filter(([k]) => !['resuelto', 'descartado'].includes(k)).reduce((s, [k]) => s + (cuentas[k] || 0), 0);

  const ALTO = 40;
  const campo = { height: ALTO, boxSizing: 'border-box', fontFamily: FB, fontSize: 14, color: T.text, border: `1px solid ${T.border2}`,
    borderRadius: 10, padding: '0 12px', background: T.band, outline: 'none' };
  const chip = (label, color) => (
    <span style={{ fontFamily: FB, fontSize: 11.5, fontWeight: 700, color, background: `${color}18`, borderRadius: 7, padding: '2px 8px', whiteSpace: 'nowrap' }}>{label}</span>
  );

  return (
    <Box sx={{ fontFamily: FB, color: T.text }}>
      <style>{`.lz-ped-row .lz-ped-desc{opacity:0;transition:opacity .12s}.lz-ped-row:hover .lz-ped-desc,.lz-ped-desc:focus-visible{opacity:1}@media (hover:none){.lz-ped-row .lz-ped-desc{opacity:1}}@media (max-width:600px){.lz-ped-row{flex-wrap:wrap}.lz-ped-row .lz-ped-txt{flex:1 1 calc(100% - 90px)!important}.lz-ped-row .lz-ped-neg{width:auto!important;text-align:left!important}.lz-ped-row .lz-ped-fecha{width:auto!important;flex:1;text-align:left!important}.lz-ped-row .lz-ped-acc{width:auto!important}}`}</style>
      {/* Barra en una fila, todo de 40 px (Diego 14/11/2026: depurar el diseño del panel) */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} title="Estado" style={{ ...campo, width: 230, cursor: 'pointer' }}>
          {FILTROS.map(([k, l]) => {
            const n = k === 'abiertos' ? abiertos : k ? cuentas[k] : undefined;
            return <option key={k || 'todos'} value={k}>{n ? `${l} · ${n}` : l}</option>;
          })}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: texto, mail, negocio o #"
          style={{ ...campo, flex: '1 1 220px', minWidth: 180 }} />
        <button type="button" onClick={cargar} title="Actualizar" style={{ ...campo, width: ALTO, padding: 0, cursor: 'pointer', color: T.text2 }}>
          <RefreshIcon sx={{ fontSize: 20, verticalAlign: 'middle' }} />
        </button>
      </div>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!datos && !error && <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress /></Stack>}
      {datos?.pedidos?.length === 0 && (
        <div style={{ background: T.card, borderRadius: 14, padding: '36px 16px', textAlign: 'center', fontSize: 13.5, color: T.text2 }}>
          No hay pedidos con ese filtro. Los clientes los mandan desde el chat de Anthony.
        </div>
      )}

      {!!datos?.pedidos?.length && (
        <div style={{ border: `1px solid ${T.border}`, borderRadius: 14, overflow: 'hidden', boxShadow: T.sombraSuave }}>
          {datos.pedidos.map((p, i) => (
            <div key={p.id} className="lz-ped-row" onClick={() => abrir(p.id)} style={{
              display: 'flex', gap: 12, alignItems: 'center', padding: '10px 14px', cursor: 'pointer', background: T.band,
              borderTop: i ? `1px solid ${T.border}` : 'none', borderLeft: `3px solid ${p.estado === 'nuevo' ? T.accent : 'transparent'}`,
            }}
              onMouseEnter={(e) => { e.currentTarget.style.background = T.head; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = T.band; }}>
              {!p.captura_url && p.captura_respaldo && (
                <div style={{ width: 64, height: 42, borderRadius: 8, border: `1px solid ${T.border}`, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.card }}>📷</div>
              )}
              {p.captura_url && (
                <img src={p.captura_url} alt="" style={{ width: 64, height: 42, objectFit: 'cover', borderRadius: 8, border: `1px solid ${T.border}`, flexShrink: 0 }} />
              )}
              <div className="lz-ped-txt" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: FT, fontSize: 12.5, fontWeight: 700, color: T.text3 }}>#{p.id}</span>
                  {chip(nombreDe(TIPOS, p.tipo), colorDe(TIPOS, p.tipo))}
                  {chip(nombreDe(ESTADOS, p.estado), colorDe(ESTADOS, p.estado))}
                  {p.ultima_del_equipo === false && chip('Respondió el cliente', T.warn)}
                  {p.tarea_id && chip(`En pendientes #${p.tarea_id}`, T.accentTxt)}
                </div>
                <div style={{ fontFamily: FT, fontSize: 13.5, fontWeight: 600, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tituloPedido(p)}</div>
                <div style={{ fontSize: 12.5, color: T.text2, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.mensaje ? `«${String(p.mensaje).replace(/\s+/g, ' ')}»` : 'Sin mensaje'}
                </div>
                <div style={{ fontSize: 12, color: T.text3, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.usuario_nombre || p.usuario_email || 'Sin usuario'}{p.asignado_nombre ? ` · lo atiende ${p.asignado_nombre.split(' ')[0]}` : ''}
                </div>
              </div>
              <div style={{ width: 168, flexShrink: 0, textAlign: 'center' }} className="lz-ped-neg">
                <span title={p.negocio || 'Sin negocio'} style={{
                  display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, fontWeight: 700,
                  borderRadius: 7, padding: '3px 8px', boxSizing: 'border-box',
                  color: p.negocio ? T.accentTxt : T.text3, background: p.negocio ? `${T.accent}1c` : T.card,
                }}>{p.negocio || 'Sin negocio'}</span>
              </div>
              <div className="lz-ped-fecha" style={{ width: 118, flexShrink: 0, textAlign: 'right', fontSize: 11.5, color: T.text3, whiteSpace: 'nowrap' }}>{fecha(p.created_at)}</div>
              <div className="lz-ped-acc" style={{ width: 96, flexShrink: 0, display: 'flex', justifyContent: 'flex-end' }}>
                {p.estado !== 'descartado' && (
                  <button type="button" className="lz-ped-desc" title={p.tarea_id ? `Descartar el pedido y cerrar el pendiente #${p.tarea_id}` : 'Descartar el pedido'}
                    onClick={(e) => { e.stopPropagation(); descartar(p); }}
                    style={{ height: 32, padding: '0 10px', borderRadius: 8, border: `1px solid ${T.border2}`, background: T.band, color: T.text2,
                      fontFamily: FB, fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    ✕ Descartar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer anchor="right" open={!!abiertoId} onClose={cerrar} PaperProps={{ sx: { width: { xs: '100%', md: 760 } } }}>
        {abiertoId && <DetallePedido id={abiertoId} onCerrar={cerrar} catalogo={catalogo}
          onDescartar={(p) => { setAbiertoId(null); onPedidoAbierto?.(null); descartar(p); }} />}
      </Drawer>

      {deshacer && (
        <div role="status" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 1400,
          display: 'flex', alignItems: 'center', gap: 14, padding: '0 8px 0 16px', height: 48, borderRadius: 12,
          background: T.ink || '#15213E', color: '#fff', fontFamily: FB, fontSize: 13.5, boxShadow: '0 8px 24px #15213E44', maxWidth: 'calc(100vw - 32px)' }}>
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Pedido #{deshacer.id} descartado{deshacer.tarea_id ? ` · pendiente #${deshacer.tarea_id} cerrado` : ''}
          </span>
          <button type="button" onClick={volver} style={{ height: 36, padding: '0 12px', borderRadius: 8, border: 'none', background: 'transparent',
            color: T.accent, fontFamily: FB, fontWeight: 700, fontSize: 13.5, cursor: 'pointer' }}>Deshacer</button>
        </div>
      )}
    </Box>
  );
}

function DetallePedido({ id, onCerrar, catalogo, onDescartar }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');
  const [interna, setInterna] = useState(false);
  const [mandando, setMandando] = useState(false);
  const [supers, setSupers] = useState([]);
  const [ajusteAbierto, setAjusteAbierto] = useState(null);
  const [zoom, setZoom] = useState(false);

  const cargar = useCallback(async () => {
    try { const r = await SuperAPI.pedido(id); setP(r.pedido); }
    catch (e) { setError(e?.status === 404 ? 'Ese pedido no existe.' : 'No se pudo cargar el pedido.'); }
  }, [id]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { SuperAPI.superusuarios().then((r) => setSupers(r?.usuarios || [])).catch(() => {}); }, []);

  const cambiar = async (cambios) => {
    try { const r = await SuperAPI.actualizarPedido(id, cambios); setP(r.pedido); }
    catch { showAlert('No se pudo guardar el cambio.', 'error'); }
  };
  const responder = async () => {
    if (!texto.trim()) return;
    setMandando(true);
    try {
      const r = await SuperAPI.responder(id, texto.trim(), interna);
      setP(r.pedido); setTexto('');
      if (!interna) showAlert(r.mail ? 'Respuesta enviada: la ve en el chat y le llegó por mail.' : 'Respuesta guardada: la ve en el chat (el mail no salió).', r.mail ? 'success' : 'warning');
    } catch { showAlert('No se pudo enviar la respuesta.', 'error'); }
    finally { setMandando(false); }
  };

  // Pasar el pedido a «Pendientes de desarrollo» con su negocio (Diego 14/11/2026).
  const pasarAPendientes = async () => {
    const pant = String(p.pantalla || '');
    const modulo = [[/^\/rrhh/, 'rrhh'], [/^\/(menu|insumos|recetas|articulos)/, 'recetas'], [/^\/(gestion|resultados|panel)/, 'resultados'],
      [/^\/(tableros|plaza)/, 'tableros'], [/^\/(conciliacion|movimientos)/, 'administracion'], [/^\/m(\/|$)/, 'celular']]
      .find(([re]) => re.test(pant))?.[1] || 'general';
    try {
      const r = await SuperAPI.crearTarea({
        titulo: tituloPedido(p).slice(0, 200),
        detalle: `Pedido #${p.id} de ${p.usuario_nombre || p.usuario_email || 'un cliente'}${pant ? ` · pantalla ${pant}` : ''}.\n\n${p.mensaje || ''}`,
        modulo, business_id: p.business_id || null, pedido_id: p.id, prioridad: 'normal', solicitante_id: p.user_id || null,
      });
      if (p.estado === 'nuevo' || p.estado === 'revision') await cambiar({ estado: 'desarrollo' });
      setP((x) => ({ ...x, tarea_id: r.tarea.id }));
      showAlert(`Quedó en Pendientes de desarrollo (#${r.tarea.id}).`, 'success');
    } catch { showAlert('No se pudo pasar a pendientes.', 'error'); }
  };

  const rapidas = useMemo(() => {
    if (!p) return [];
    const out = [];
    if (p.business_id) out.push({ alcance: 'negocio', id: p.business_id, nombre: p.negocio || `#${p.business_id}` });
    (p.negocios || []).filter((n) => n.id !== p.business_id).forEach((n) => out.push({ alcance: 'negocio', id: n.id, nombre: n.name }));
    if (p.user_id) out.push({ alcance: 'usuario', id: p.user_id, nombre: p.usuario_nombre || p.usuario_email || `#${p.user_id}` });
    if (p.organization_id) out.push({ alcance: 'organizacion', id: p.organization_id, nombre: p.organizacion || `#${p.organization_id}` });
    return out;
  }, [p]);
  const nuevoAjuste = () => {
    const alcance = p.alcance === 'global' ? 'global' : p.alcance === 'usuario' ? 'usuario' : 'negocio';
    const scope = alcance === 'usuario' ? { scope_id: p.user_id, scope_nombre: p.usuario_nombre || p.usuario_email }
      : alcance === 'negocio' && p.business_id ? { scope_id: p.business_id, scope_nombre: p.negocio } : {};
    setAjusteAbierto({ alcance, ...scope, solicitud_id: p.id, nota: `Pedido #${p.id}` });
  };

  if (error) return <Box sx={{ p: 3 }}><Alert severity="error">{error}</Alert></Box>;
  if (!p) return <Stack alignItems="center" sx={{ py: 8 }}><CircularProgress /></Stack>;
  const ctx = p.contexto || {};
  const campo = { height: 40, boxSizing: 'border-box', fontFamily: FB, fontSize: 14, color: T.text, border: `1px solid ${T.border2}`,
    borderRadius: 10, padding: '0 10px', background: T.band, outline: 'none', width: '100%', cursor: 'pointer' };
  const rotulo = { fontFamily: FB, fontSize: 11.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 5 };
  const seccion = { fontFamily: FT, fontSize: 14, fontWeight: 700, color: T.text, margin: '18px 0 8px' };
  const boton = (primario) => ({ height: 36, padding: '0 14px', borderRadius: 10, fontFamily: FB, fontWeight: 600, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap',
    border: primario ? 'none' : `1px solid ${T.border2}`, background: primario ? T.ink : T.band, color: primario ? '#fff' : T.text, textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center' });
  const chip = (label, color) => (
    <span style={{ fontFamily: FB, fontSize: 11.5, fontWeight: 700, color, background: `${color}18`, borderRadius: 7, padding: '3px 9px', whiteSpace: 'nowrap' }}>{label}</span>
  );
  const selector = ({ label, value, onChange, opciones, flex = 1 }) => (
    <div style={{ flex, minWidth: 140 }}>
      <div style={rotulo}>{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={campo}>
        {opciones.map(([k, l]) => <option key={k || 'nada'} value={k}>{l}</option>)}
      </select>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: T.bg, fontFamily: FB, color: T.text }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', background: T.band, borderBottom: `1px solid ${T.border}` }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 3 }}>
            <span style={{ fontFamily: FT, fontSize: 12.5, fontWeight: 700, color: T.text3 }}>#{p.id}</span>
            {chip(nombreDe(TIPOS, p.tipo), colorDe(TIPOS, p.tipo))}
            {chip(nombreDe(ESTADOS, p.estado), colorDe(ESTADOS, p.estado))}
          </div>
          <div style={{ fontFamily: FT, fontSize: 17, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tituloPedido(p)}</div>
        </div>
        {p.tarea_id
          ? <Link to={`/super?tab=tareas&tarea=${p.tarea_id}`} style={boton(false)}>📋 Ver pendiente #{p.tarea_id}</Link>
          : <button type="button" onClick={pasarAPendientes} style={boton(false)}>📋 Pasar a pendientes</button>}
        {p.estado !== 'descartado' && (
          <button type="button" onClick={() => onDescartar?.(p)} style={boton(false)}
            title={p.tarea_id ? `Descartar el pedido y cerrar el pendiente #${p.tarea_id}` : 'Descartar el pedido'}>✕ Descartar</button>
        )}
        <IconButton onClick={onCerrar} size="small"><CloseIcon /></IconButton>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px' }}>
        {/* Quién y dónde */}
        <div style={{ background: T.band, border: `1px solid ${T.border}`, borderRadius: 14, padding: '12px 14px', boxShadow: T.sombraSuave }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 14.5 }}>{p.usuario_nombre || p.usuario_email || 'Sin usuario'}</div>
              <div style={{ fontSize: 12.5, color: T.text2 }}>{p.usuario_email || '—'}{p.user_id ? ` · id ${p.user_id}` : ''}</div>
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, borderRadius: 7, padding: '3px 9px', color: p.negocio ? T.accentTxt : T.text3, background: p.negocio ? `${T.accent}1c` : T.card }}>
              {p.negocio ? `${p.negocio} (#${p.business_id})` : 'Sin negocio'}
            </span>
          </div>
          <div style={{ fontSize: 12, color: T.text3, marginTop: 6 }}>
            {fecha(p.created_at)}{p.organizacion ? ` · Organización: ${p.organizacion}` : ''}{p.pantalla ? ` · Pantalla ${nombrePantalla(p.pantalla) || p.pantalla}` : ''}
            {p.respuesta ? ` · Eligió: ${p.respuesta}` : ''}{ctx.pantalla_ancho ? ` · ${ctx.pantalla_ancho}×${ctx.pantalla_alto}` : ''}
          </div>
          {(p.negocios || []).length > 1 && <div style={{ fontSize: 12, color: T.text3, marginTop: 2 }}>Sus negocios: {p.negocios.map((n) => n.name).join(', ')}</div>}
        </div>

        {/* Lo que mandó: mensaje y captura */}
        <div style={seccion}>Lo que mandó</div>
        <div style={{ background: T.band, border: `1px solid ${T.border}`, borderLeft: `3px solid ${T.accent}`, borderRadius: 12, padding: '10px 14px', fontSize: 14.5, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {p.mensaje || 'Sin mensaje'}
        </div>
        {p.captura_url ? (
          <div style={{ marginTop: 10 }}>
            <img src={p.captura_url} alt="Captura del cliente" onClick={() => setZoom(true)}
              style={{ width: '100%', display: 'block', borderRadius: 12, border: `1px solid ${T.border2}`, cursor: 'zoom-in', background: '#fff' }} />
            <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 12.5 }}>
              <span onClick={() => setZoom(true)} style={{ color: T.accentTxt, fontWeight: 600, cursor: 'pointer' }}>🔍 Ver grande</span>
              {/^https?:/.test(p.captura_url) && <a href={p.captura_url} target="_blank" rel="noreferrer" style={{ color: T.accentTxt, fontWeight: 600 }}>Abrir en otra pestaña</a>}
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 10, background: T.card, borderRadius: 12, padding: '12px 14px', fontSize: 13, color: T.text2 }}>
            {p.captura_error ? `📷 El cliente mandó una captura pero no se pudo guardar (${p.captura_error}).` : '📷 Este pedido vino sin captura.'}
          </div>
        )}

        {/* Manejo */}
        <div style={seccion}>Seguimiento</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {selector({ label: 'Estado', value: p.estado, onChange: (v) => cambiar({ estado: v }), opciones: ESTADOS.map(([k, l]) => [k, l]) })}
          {selector({ label: 'Tipo', value: p.tipo || 'consulta', onChange: (v) => cambiar({ tipo: v }), opciones: TIPOS.map(([k, l]) => [k, l]) })}
          {selector({ label: 'Alcance', value: p.alcance || '', onChange: (v) => cambiar({ alcance: v || null }), opciones: ALCANCES, flex: 1.3 })}
          {selector({ label: 'Lo atiende', value: p.asignado_a ? String(p.asignado_a) : '', onChange: (v) => cambiar({ asignado_a: v || null }),
            opciones: [['', 'Nadie'], ...supers.map((u) => [String(u.id), u.display_name || u.name || u.email])] })}
        </div>

        {/* Ajustes a medida de este pedido */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ ...seccion, flex: 1 }}>Ajustes a medida</div>
          <button type="button" onClick={nuevoAjuste} style={{ ...boton(false), height: 30, fontSize: 12.5 }}>+ Crear ajuste</button>
        </div>
        {!(p.ajustes || []).length && <div style={{ fontSize: 12.5, color: T.text3 }}>Ninguno. Si lo resolvés solo para este cliente (o para todos), creá un ajuste.</div>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(p.ajustes || []).map((a) => (
            <button key={a.id} type="button" onClick={() => setAjusteAbierto({ ...a, scope_nombre: rapidas.find((r) => r.id === a.scope_id)?.nombre })}
              style={{ ...boton(false), height: 28, fontSize: 12, opacity: a.activo ? 1 : 0.6 }}>{a.clave} · {a.alcance}{a.activo ? '' : ' (apagado)'}</button>
          ))}
        </div>

        {/* Charla */}
        <div style={seccion}>Conversación</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(p.respuestas || []).length === 0 && <div style={{ fontSize: 12.5, color: T.text3 }}>Todavía nadie respondió.</div>}
          {(p.respuestas || []).map((r) => (
            <div key={r.id} style={{
              alignSelf: r.de_equipo ? 'flex-end' : 'flex-start', maxWidth: '88%', padding: '8px 12px', borderRadius: 12,
              background: r.interna ? '#FEF6D8' : r.de_equipo ? T.ink : T.band, color: r.de_equipo && !r.interna ? '#fff' : T.text,
              border: r.de_equipo && !r.interna ? 'none' : `1px solid ${T.border}`,
            }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.8 }}>
                {r.interna ? '🔒 Nota interna · ' : ''}{r.de_equipo ? (r.autor || 'Equipo') : 'Cliente'} · {fecha(r.created_at)}
              </div>
              <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{r.texto}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: '12px 18px', borderTop: `1px solid ${T.border}`, background: interna ? '#FFFBEB' : T.band }}>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) responder(); }}
          placeholder={interna ? 'Nota para el equipo (el cliente no la ve)…' : 'Respuesta al cliente (la ve en el chat y le llega por mail)…'}
          style={{ width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: 14, color: T.text, border: `1px solid ${T.border2}`, borderRadius: 10, padding: '8px 10px', resize: 'vertical', outline: 'none', background: '#fff' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, fontSize: 13, color: T.text2, cursor: 'pointer' }}>
            <input type="checkbox" checked={interna} onChange={(e) => setInterna(e.target.checked)} /> 🔒 Nota interna (no la ve el cliente)
          </label>
          <button type="button" disabled={mandando || !texto.trim()} onClick={responder}
            style={{ ...boton(true), opacity: mandando || !texto.trim() ? 0.45 : 1, cursor: mandando || !texto.trim() ? 'default' : 'pointer' }}>
            {mandando ? 'Enviando…' : interna ? 'Guardar nota' : 'Responder'}
          </button>
        </div>
      </div>

      <AjusteDialog open={!!ajusteAbierto} inicial={ajusteAbierto} catalogo={catalogo} opcionesRapidas={rapidas}
        onClose={() => setAjusteAbierto(null)} onGuardado={() => { cargar(); showAlert('Ajuste guardado. Se aplica la próxima vez que el cliente cargue la app.', 'success'); }} />

      {zoom && (
        <div onClick={() => setZoom(false)} style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(21,33,62,.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', padding: 16 }}>
          <img src={p.captura_url} alt="" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 8 }} />
        </div>
      )}
    </div>
  );
}
