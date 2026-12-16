import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Dialog, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { http, BusinessesAPI } from '@/servicios/apiBusinesses';
import { BASE } from '@/servicios/apiBase';
import SpotlightTour from '@/componentes/SpotlightTour';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';
import ComprasMiniDetalleModal from '@/componentes/ComprasMiniDetalleModal';
import ComprasInsumoCelular from '@/componentes/RecetaModal/ComprasInsumoCelular';
// El modal de receta se abre ahí mismo, en el Inicio (Diego 10/12/2026: «tiene que quedar abierto en el
// inicio»). Se carga recién al abrirlo: pesa y el Inicio no lo necesita para mostrarse.
import { A_REVISAR_ID } from '@/utils/articuloGruposEspeciales';
const RecetaModal = React.lazy(() => import('@/componentes/RecetaModal'));

// «Hoy en tu negocio» (Inicio, pendiente #168 — Diego 30/11/2026). Avisos que salen de datos reales
// y dicen de dónde salen; el cálculo vive en el servidor (services/hoyEnTuNegocio.js del back).
// Compu: formato «noticia» (idea de Martín, adaptada a Lazarillo): titular, dos líneas y una acción,
// en una fila arriba de los módulos. Celular: lista corta que se puede minimizar.
// Cada noticia tiene su área (Compras, Ventas, Equipo): se arman por área (#169).
// Tocar un insumo abre su historial de compras (el mismo modal de Insumos; en el celular, a pantalla completa).

const C = {
  tinta: '#15213E', noche: '#12111F', white: '#ffffff', paper: '#F2F4F7', cel: '#5BC2EA', celP: '#2492C8',
  line2: 'rgba(21,33,62,.16)', txt2: '#5b6577', txt3: '#8a93a3',
  sube: '#c2410c', subeBg: '#fb923c1f', baja: '#1a7f5a', bajaBg: '#34d3991f',
  rev: '#92400e', revBg: '#fffbeb', revBorde: '#f59e0b66',
};
const AREA = {
  compras: { label: 'Compras', fg: '#1B6F99', bg: '#DCEFF8', icono: '🧾' },
  ventas: { label: 'Ventas', fg: '#1a7f5a', bg: '#dff5ec', icono: '📈' },
  equipo: { label: 'Equipo', fg: '#9a4d0b', bg: '#F4EAD2', icono: '🎂' },
  recetas: { label: 'Recetas', fg: '#7c3aed', bg: '#efe7fd', icono: '🍔' },
  lazarillo: { label: 'Lazarillo', fg: '#1E87B5', bg: '#E6F5FC', icono: '📣' },
};

// Novedades de Lazarillo (Diego 07/12/2026: «sumame las novedades de Lazarillo al slider, es sumar un
// chip»): noticias de Lazarillo, no del negocio. Por ahora viven acá; cargarlas desde Panel super es el #192.
// `oculta`: no se muestra si ya no aplica (la app ya está agregada al inicio).
const enApp = () => { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; } };
const NOVEDADES_LAZARILLO = [
  { id: 'app-celular', titulo: 'Lazarillo en tu celular, como una app', cuerpo: 'Agregalo a la pantalla de inicio en 4 toques y abrilo directo, sin bajar nada.', accion: 'Ver cómo', link: '/guias/app', oculta: enApp },
  { id: 'guia-compras', titulo: 'Cada factura te dice cuánto ganás', cuerpo: 'Qué cambia en tus recetas y en tu estado de resultados cuando cargás tus compras en Lazarillo.', accion: 'Ver la guía', link: '/guias/compras' },
];
const SORA = "'Sora',sans-serif";
const NB = String.fromCharCode(160);   // espacio duro: «$ 1.000» no se corta
const DIAS_HISTORIAL = 63;

const pesos = (n, dec = 0) => `$${NB}${Number(n).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
const fecha = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const UNIDAD = { k: 'el kilo', kg: 'el kilo', l: 'el litro', lt: 'el litro', u: 'la unidad', un: 'la unidad' };
const porUnidad = (u) => UNIDAD[String(u || '').trim().toLowerCase()] || (u ? `por ${String(u).toLowerCase()}` : '');
const cant = (n) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const lindo = (s) => { const t = String(s || '').trim().toLowerCase(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
const pct = (p) => `${Math.abs(p).toLocaleString('es-AR', { maximumFractionDigits: 0 })}%`;
const hoyISO = (menosDias = 0) => { const d = new Date(Date.now() - menosDias * 864e5); return d.toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }); };
const recetasTxt = (n) => (n === 1 ? '1 receta' : `${n} recetas`);

const EVENTOS_REFRESCO_HOY = [
  'articulos:updated',
  'receta:saved',
  'insumos:updated',
  'insumo:reemplazado',
  'recetas:bulk-deleted',
  'business:synced',
];

// eslint-disable-next-line react-refresh/only-export-components
export function useHoyEnTuNegocio(businessId) {
  const queryClient = useQueryClient();
  React.useEffect(() => {
    if (!businessId) return undefined;
    const refrescar = () => queryClient.invalidateQueries({ queryKey: ['hoy-en-tu-negocio', businessId] });
    EVENTOS_REFRESCO_HOY.forEach((ev) => window.addEventListener(ev, refrescar));
    return () => EVENTOS_REFRESCO_HOY.forEach((ev) => window.removeEventListener(ev, refrescar));
  }, [businessId, queryClient]);

  return useQuery({
    queryKey: ['hoy-en-tu-negocio', businessId],
    queryFn: () => http(`/businesses/${businessId}/hoy`, { withBusinessId: false, cache: false }),
    enabled: !!businessId,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    keepPreviousData: true,
    retry: 1,
  });
}

// ── Noticias: un solo armado de textos para la compu y el celular ────────────────────────────────
function noticias(data) {
  if (!data) return [];
  const out = [];
  const grupos = { revisar: [], recetas: [], ventas: [], precio: [], equipo: [], lazarillo: [] };
  for (const c of data.cargas || []) {
    grupos.revisar.push({
      key: `carga-${c.insumoId}`, area: 'compras', etiqueta: 'Para revisar', tour: 'hoy-revisar', revisar: true,
      titulo: `Revisá la carga de ${lindo(c.nombre)}`,
      cuerpo: <>La misma plata (<b style={{ whiteSpace: 'nowrap' }}>{pesos(c.total, 2)}</b>) cargada como {cant(c.cantidades[0])} y como {cant(c.cantidades[1])} el {fecha(c.fechas[0])} y el {fecha(c.fechas[1])}. Así el precio por unidad sale mal{c.recetas > 0 ? `, y con él el costo de ${recetasTxt(c.recetas)}` : ''}.</>,
      accion: 'Ver sus compras', insumo: { id: c.insumoId, nombre: c.nombre, unidad: '' },
    });
  }
  for (const c of data.cambios || []) {
    const sube = c.pct > 0;
    grupos.precio.push({
      key: `precio-${c.insumoId}`, area: 'compras', etiqueta: sube ? 'Subió' : 'Bajó', tour: 'hoy-cambios',
      titulo: `${lindo(c.nombre)} ${sube ? 'subió' : 'bajó'} ${pct(c.pct)}`, sube,
      linea: <span style={{ whiteSpace: 'nowrap' }}>{pesos(c.antes)} → <b>{pesos(c.ahora)}</b> {porUnidad(c.unidad)}</span>,
      cuerpo: <>Lo usan {recetasTxt(c.recetas)}{c.top?.length ? <>, entre ellas {c.top.map((t) => `${lindo(t.nombre)} (#${t.pos} en ventas)`).join(' y ')}</> : null}.</>,
      accion: 'Ver sus compras', insumo: { id: c.insumoId, nombre: c.nombre, unidad: c.unidad || '' },
    });
  }
  for (const v of data.ventas || []) {
    const nada = v.ahora === 0;
    const sube = v.pct > 0;
    grupos.ventas.push({
      key: `ventas-${v.articleId}`, area: 'ventas', etiqueta: `#${v.pos} en ventas`, tour: 'hoy-ventas', foto: v.foto, sube,
      titulo: nada ? `${lindo(v.nombre)} no se vendió la semana pasada` : `${lindo(v.nombre)} vendió ${pct(v.pct)} ${sube ? 'más' : 'menos'}`,
      cuerpo: <>{nada ? `La semana anterior fueron ${cant(v.antes)}.` : `${cant(v.ahora)} unidades del ${fecha(v.desde)} al ${fecha(v.hasta)}, contra ${cant(v.antes)} la semana anterior.`}</>,
    });
  }
  // «A revisar» de Artículos en UN aviso (Diego 10/12/2026: «no quiero que aparezcan individualmente sino
  // como un lote»): cuántos hay y por qué; el botón abre esa lista en Artículos.
  const ar = data.aRevisar;
  if (ar?.n) {
    const partes = [
      ar.supera ? `${ar.supera} cuestan más de lo que se cobra` : null,
      ar.alto ? `${ar.alto} con costo % muy alto` : null,
      ar.sinCosto ? `${ar.sinCosto} venden y no tienen costo` : null,
    ].filter(Boolean);
    grupos.recetas.push({
      key: 'a-revisar', area: 'recetas', etiqueta: 'Para revisar', tour: 'hoy-recetas', revisar: true,
      titulo: `${ar.n} ${ar.n === 1 ? 'artículo' : 'artículos'} a revisar`,
      linea: <span>{partes.join(' · ')}.</span>,
      cuerpo: ar.sinCosto
        ? <>Los que venden sin costo suman <b style={{ whiteSpace: 'nowrap' }}>{pesos(ar.ventasSinCosto)}</b> en 30 días ({String(ar.pctSinCosto).replace('.', ',')}{NB}% de lo vendido): de eso no sabés cuánto ganás.</>
        : <>Revisá la receta o el precio: con esos costos el margen no cierra.</>,
      accion: 'Ver la lista', vista: 'a-revisar',
    });
  }
  // Receta para revisar (Diego 04/12/2026): cuesta mucho menos que las demás de su subrubro.
  for (const r of data.recetas || []) {
    const pc = (v) => `${Number(v).toLocaleString('es-AR', { maximumFractionDigits: 1 })}${NB}%`;
    grupos.recetas.push({
      key: `receta-${r.articleId}`, area: 'recetas', etiqueta: 'Para revisar', tour: 'hoy-recetas', revisar: true,
      titulo: `¿A ${lindo(r.nombre)} le falta algo?`,
      linea: <span>Cuesta el <b>{pc(r.pct)}</b> del precio; {r.otras === 1 ? 'la otra' : `las otras ${r.otras}`} de {lindo(r.subrubro)}, el {pc(r.pctSubrubro)}.</span>,
      cuerpo: r.falta
        ? <>{r.faltaEn} de {r.otras + 1} llevan {lindo(r.falta)} y esta no. Si va, cargalo; si no, tocá «No le falta nada».</>
        : <>Puede faltarle un ingrediente o tener una cantidad baja. Si está bien, tocá «No le falta nada»: ese costo queda como el correcto.</>,
      accion: 'Abrir la receta', articulo: { id: r.articleId, nombre: r.nombre, precio: r.precio },
      // «No le falta nada» (Diego 10/12/2026): su costo % queda como el correcto y no vuelve a salir
      // mientras la receta no baje más de un 10 % de ahí.
      ok: { articleId: r.articleId },
    });
  }
  for (const e of data.cumples || []) {
    grupos.equipo.push({
      key: `cumple-${e.empleadoId}`, area: 'equipo', etiqueta: 'Celebramos', tour: 'hoy-equipo',
      titulo: `¡Hoy cumple años ${lindo(e.nombre)}!`,
      cuerpo: <>Sumate al saludo en el turno{e.sector ? ` · ${lindo(e.sector)}` : ''}.</>,
    });
  }
  for (const nv of NOVEDADES_LAZARILLO) {
    if (nv.oculta?.()) continue;
    grupos.lazarillo.push({ key: `lz-${nv.id}`, area: 'lazarillo', etiqueta: 'Novedad', tour: 'hoy-lazarillo', titulo: nv.titulo, cuerpo: nv.cuerpo, accion: nv.accion, link: nv.link });
  }
  // Intercaladas por tipo (como en la idea de Martín): la primera fila muestra un poco de cada área.
  const orden = [grupos.revisar, grupos.recetas, grupos.ventas, grupos.precio, grupos.equipo, grupos.lazarillo];
  for (let i = 0; orden.some((g) => g.length > i); i += 1) orden.forEach((g) => { if (g[i]) out.push(g[i]); });
  return out;
}

// ── Historial de compras de un insumo (compu: el modal de Insumos; celular: pantalla completa) ──
function ComprasDeInsumo({ insumo, businessId, celular, onClose }) {
  const rango = React.useMemo(() => ({ from: hoyISO(DIAS_HISTORIAL), to: hoyISO(0) }), []);
  const [activo, setActivo] = React.useState(insumo);
  const [r, setR] = React.useState(rango);
  const [items, setItems] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [porMes, setPorMes] = React.useState(null);
  React.useEffect(() => {
    if (celular || !activo?.id) return undefined;
    let vivo = true;
    setLoading(true);
    fetch(`${BASE}/purchases?insumo_id=${activo.id}&from=${r.from}&to=${r.to}&limit=500`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'X-Business-Id': String(businessId) },
    }).then((x) => x.json()).then((d) => { if (vivo) setItems(Array.isArray(d?.data) ? d.data : []); })
      .catch(() => { if (vivo) setItems([]); }).finally(() => { if (vivo) setLoading(false); });
    BusinessesAPI.salesMonthly(businessId, r).then((x) => { if (vivo) setPorMes(x?.porMes || null); }).catch(() => {});
    return () => { vivo = false; };
  }, [celular, activo?.id, r.from, r.to, businessId]);

  if (celular) {
    return (
      <Dialog open fullScreen onClose={onClose} PaperProps={{ sx: { bgcolor: C.paper } }}>
        <div style={{ height: 56, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px 0 16px', background: C.white, borderBottom: `1px solid ${C.line2}`, position: 'sticky', top: 0, zIndex: 1 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, color: C.txt3, fontWeight: 700, letterSpacing: '.6px', textTransform: 'uppercase' }}>Compras</div>
            <div style={{ fontFamily: SORA, fontWeight: 700, fontSize: 15, color: C.tinta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lindo(insumo.nombre)}</div>
          </div>
          <IconButton onClick={onClose} aria-label="Cerrar" sx={{ width: 44, height: 44 }}><CloseIcon /></IconButton>
        </div>
        <div style={{ padding: 16 }}>
          <ComprasInsumoCelular insumoId={insumo.id} bizId={businessId} rango={rango} unidad={insumo.unidad || ''} costoActual={null} />
        </div>
      </Dialog>
    );
  }
  return (
    <ComprasMiniDetalleModal open onClose={onClose}
      insumoId={activo.id} insumoNombre={activo.nombre} insumoUnidad={activo.unidad || ''}
      rango={r} items={items} loading={loading} businessId={businessId} businesses={[]} facturacionPorMes={porMes}
      onCambiarInsumo={(it) => it?.id && setActivo({ id: Number(it.id), nombre: it.nombre, unidad: it.unidad_med || '' })}
      onCambiarRango={(nr) => nr?.from && nr?.to && setR(nr)} />
  );
}

// ── Compu: tarjetas de noticia ──────────────────────────────────────────────────────────────────
function Noticia({ n, onAccion, onOk }) {
  const a = AREA[n.area];
  const tono = n.revisar ? C.rev : n.sube === true ? C.sube : n.sube === false ? C.baja : a.fg;
  return (
    <article data-tour={n.tourAqui ? n.tour : undefined}
      style={{ background: n.revisar ? C.revBg : C.white, border: `1px solid ${n.revisar ? C.revBorde : C.line2}`, borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
      {n.foto
        ? <img src={n.foto} alt="" style={{ width: '100%', height: 116, objectFit: 'cover', display: 'block' }} />
        : <div aria-hidden style={{ height: 6, background: n.revisar ? '#f59e0b' : a.fg, opacity: 0.85 }} />}
      <div style={{ padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
        <div style={{ fontFamily: SORA, fontWeight: 700, fontSize: 10.5, letterSpacing: '.8px', textTransform: 'uppercase', color: a.fg }}>
          {a.label} · <span style={{ color: tono }}>{n.etiqueta}</span>
        </div>
        <h3 style={{ fontFamily: SORA, fontWeight: 800, fontSize: 16.5, lineHeight: 1.2, color: C.tinta, margin: 0, letterSpacing: '-0.2px' }}>{n.titulo}</h3>
        {n.linea && <div style={{ fontSize: 13, color: C.tinta, fontVariantNumeric: 'tabular-nums' }}>{n.linea}</div>}
        <p style={{ fontSize: 12.5, color: C.txt2, lineHeight: 1.45, margin: 0, flex: 1 }}>{n.cuerpo}</p>
        {n.accion && (
          <button type="button" onClick={() => onAccion(n)}
            style={{ alignSelf: 'stretch', marginTop: 6, height: 36, borderRadius: 10, border: 'none', background: C.tinta, color: C.white, fontFamily: SORA, fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}>
            {n.accion}
          </button>
        )}
        {n.ok && onOk && (
          <button type="button" onClick={() => onOk(n)}
            style={{ alignSelf: 'stretch', height: 36, borderRadius: 10, border: `1px solid ${C.line2}`, background: C.white, color: C.tinta, fontFamily: SORA, fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}>
            No le falta nada
          </button>
        )}
      </div>
    </article>
  );
}

// ── Celular: lista corta ────────────────────────────────────────────────────────────────────────
function FilaCelular({ n, primera, onAccion, onOk }) {
  const a = AREA[n.area];
  const color = n.revisar ? C.rev : n.sube === true ? C.sube : n.sube === false ? C.baja : a.fg;
  const tocable = !!n.accion;
  return (
    <div data-tour={n.tourAqui ? n.tour : undefined} role={tocable ? 'button' : undefined} tabIndex={tocable ? 0 : undefined}
      onClick={tocable ? () => onAccion(n) : undefined} onKeyDown={tocable ? (e) => { if (e.key === 'Enter') onAccion(n); } : undefined}
      style={{ display: 'flex', gap: 10, padding: '11px 14px', borderTop: primera ? 'none' : `1px solid ${C.line2}`, minHeight: 44, boxSizing: 'border-box', cursor: tocable ? 'pointer' : 'default', background: n.revisar ? C.revBg : 'transparent' }}>
      <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: color, flexShrink: 0, marginTop: 6 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: SORA, fontWeight: 700, fontSize: 13.5, color: C.tinta, lineHeight: 1.3 }}>{n.titulo}</div>
        {n.linea && <div style={{ fontSize: 12.5, color: C.txt2, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>{n.linea}</div>}
        <div style={{ fontSize: 12, color: C.txt3, marginTop: 2, lineHeight: 1.4 }}>{n.cuerpo}</div>
        {n.ok && onOk && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onOk(n); }} onKeyDown={(e) => e.stopPropagation()}
            style={{ marginTop: 6, height: 44, padding: '0 14px', borderRadius: 10, border: `1px solid ${C.line2}`, background: C.white, color: C.tinta, fontFamily: SORA, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            No le falta nada
          </button>
        )}
      </div>
      {tocable && <span aria-hidden style={{ color: C.txt3, fontSize: 18, alignSelf: 'center' }}>›</span>}
    </div>
  );
}

// Sin compras o sin recetas: ejemplo atenuado que no se guarda, con el primer paso real.
function Vacio({ base, celular }) {
  const ej = noticias({
    cambios: [
      { insumoId: -1, nombre: 'Tomate', pct: 42, antes: 2716, ahora: 3854, unidad: 'K', recetas: 12, top: [{ nombre: 'Milanesa napolitana', pos: 1 }] },
      { insumoId: -2, nombre: 'Limón', pct: 18, antes: 1352, ahora: 1591, unidad: 'K', recetas: 14, top: [] },
    ],
  }).map((n) => ({ ...n, accion: celular ? null : n.accion }));
  const paso = base?.recetas > 0
    ? `Ya tenés ${base.recetas} recetas. Cuando entren tus compras, acá vas a ver qué insumo cambió de precio.`
    : 'Cuando cargues tus recetas y entren tus compras, acá vas a ver qué insumo cambió de precio y qué carga conviene revisar.';
  return (
    <>
      <div data-tour="hoy-cambios" style={{ opacity: 0.45, pointerEvents: 'none' }} aria-hidden>
        {celular
          ? <div style={{ background: C.white, border: `1px solid ${C.line2}`, borderRadius: 14, overflow: 'hidden' }}>{ej.map((n, i) => <FilaCelular key={n.key} n={n} primera={i === 0} onAccion={() => {}} />)}</div>
          : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>{ej.map((n) => <Noticia key={n.key} n={n} onAccion={() => {}} />)}</div>}
      </div>
      <div style={{ fontSize: 12.5, color: C.tinta, background: '#5BC2EA14', border: '1px solid #5BC2EA3a', borderRadius: 12, padding: '10px 12px', lineHeight: 1.45 }}>{paso}</div>
    </>
  );
}

// Paso a paso de Anthony (guía «hoy_negocio»): arranca sola mientras el negocio no tiene compras o
// recetas; si no, se ve desde el chat de Anthony › Guías.
const PASOS_GUIA = [
  { k: 'hoy-titulo', t: <><b>Hoy en tu negocio</b> te cuenta lo que cambió, por área. Cada noticia sale de tus facturas, tus recetas, tus ventas o tu equipo, nunca de un promedio de afuera.</> },
  { k: 'hoy-chips', t: <>Con los <b>chips</b> ves solo un área (Compras, Ventas, Recetas…); en <b>Todas</b> van mezcladas. En <b>Lazarillo</b> están las novedades de Lazarillo: funciones nuevas y guías para sacarle más provecho.</> },
  { k: 'hoy-revisar', t: <><b>Para revisar</b> son las cargas raras: la misma plata cargada con cantidades distintas. Corregí la unidad en esa factura y el costo de tus recetas vuelve a estar bien.</> },
  { k: 'hoy-cambios', t: <>Los <b>cambios de precio</b> son insumos de tus recetas que subieron o bajaron 10% o más. Tocalo y ves todas sus compras.</> },
  { k: 'hoy-ventas', t: <>En <b>Ventas</b> aparecen los platos de tu Top 20 que vendieron 20% más o menos la semana pasada que la anterior.</> },
  { k: 'hoy-recetas', t: <>En <b>Recetas</b> aparecen las que cuestan mucho menos que las demás de su subrubro: suele ser un ingrediente que no se cargó.</> },
  { k: 'hoy-equipo', t: <>En <b>Equipo</b> te avisa los cumpleaños, si cargaste la fecha de nacimiento en la Nómina.</> },
  { k: 'hoy-fuente', t: <>Abajo siempre dice <b>de dónde sale</b> cada número. Así un pico de un día no te asusta.</> },
];
function GuiaHoy({ activo, sinDatos, clave }) {
  const pasosHeader = usePasosHeader();
  const sector = useSectorGuia('hoy_negocio');
  const presentes = usePasosPresentes(PASOS_GUIA, clave);
  const todos = presentes.concat(pasosHeader).filter((p) => !sector || p.s === sector);
  const rec = useRecorrido('hoy_negocio', todos.length, activo && presentes.length > 0, { sinDatos });
  const paso = todos[rec.paso - 1];
  if (!rec.visible || !paso) return null;
  return <SpotlightTour key={paso.k} targetRef={paso.ref} pose={rec.paso === 1 ? 'presenta' : 'senala'}
    placement="bottom" text={paso.t} {...rec.props(rec.paso)} />;
}

// ── Chips por sector: «Todas» (mezcladas, como el resumen) o un área sola ─────────────────────────
function ChipsArea({ lista, area, setArea, celular }) {
  const cuenta = {};
  for (const n of lista) cuenta[n.area] = (cuenta[n.area] || 0) + 1;
  const areas = Object.keys(AREA).filter((k) => cuenta[k]);
  if (areas.length < 2) return null;
  const chip = (k, label, n, fg, bg) => {
    const on = area === k;
    return (
      <button key={k} type="button" onClick={() => setArea(k)} aria-pressed={on}
        style={{ height: celular ? 36 : 32, padding: '0 12px', borderRadius: 999, flexShrink: 0, cursor: 'pointer', whiteSpace: 'nowrap',
          border: `1px solid ${on ? fg : C.line2}`, background: on ? bg : C.white, color: on ? fg : C.txt2,
          fontFamily: SORA, fontWeight: on ? 700 : 600, fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {label}<span style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.75 }}>{n}</span>
      </button>
    );
  };
  return (
    <div className="lz-hoy-scroll" data-tour="hoy-chips" style={{ display: 'flex', gap: 6, overflowX: 'auto', minWidth: 0, maxWidth: '100%', alignSelf: 'flex-start', scrollbarWidth: 'none' }}>
      {chip('todas', 'Todas', lista.length, C.tinta, '#15213E12')}
      {areas.map((k) => chip(k, AREA[k].label, cuenta[k], AREA[k].fg, AREA[k].bg))}
    </div>
  );
}

// ── Compu: carrusel con flechas (hook: devuelve las flechas para el título y la pista) (se desliza de a una página; también con trackpad o el dedo) ────
const ANCHO_MIN = 240;
const GAP = 12;
function useCarrusel({ items, onAccion, onOk, area }) {
  const ref = React.useRef(null);
  const [nodo, setNodo] = React.useState(null);   // la pista aparece recién cuando llegan los datos
  const [ancho, setAncho] = React.useState(0);
  const [pos, setPos] = React.useState(0);
  React.useEffect(() => {
    ref.current = nodo; if (!nodo) return undefined;
    const medir = () => setAncho(nodo.clientWidth);
    medir();
    const ro = new ResizeObserver(medir); ro.observe(nodo);
    return () => ro.disconnect();
  }, [nodo]);
  React.useEffect(() => { if (ref.current) ref.current.scrollLeft = 0; setPos(0); }, [area]);
  const porVista = Math.max(1, Math.floor((ancho + GAP) / (ANCHO_MIN + GAP)));
  const tarjeta = ancho ? (ancho - GAP * (porVista - 1)) / porVista : ANCHO_MIN;
  const paso = tarjeta + GAP;
  const desde = Math.min(items.length - 1, Math.round(pos / paso));
  const hasta = Math.min(items.length, desde + porVista);
  const hayMas = items.length > porVista;
  const mover = (dir) => ref.current?.scrollBy({ left: dir * paso * porVista, behavior: 'smooth' });
  const flecha = (dir, off) => (
    <button type="button" onClick={() => mover(dir)} disabled={off} aria-label={dir < 0 ? 'Anteriores' : 'Siguientes'}
      style={{ width: 32, height: 32, borderRadius: 16, border: `1px solid ${off ? C.line2 : C.tinta}`, background: off ? 'transparent' : C.white,
        color: off ? C.txt3 : C.tinta, cursor: off ? 'default' : 'pointer', fontSize: 18, lineHeight: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
      {dir < 0 ? '‹' : '›'}
    </button>
  );
  // Flechas a los costados de las tarjetas (Diego 07/12/2026): ‹ a la izquierda y › a la derecha;
  // el «1–4 de 18» queda al lado del título.
  return { hayMas,
    flechas: hayMas && (
      <span style={{ fontSize: 12, color: C.txt3, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 }}>{desde + 1}–{hasta} de {items.length}</span>
    ),
    pista: (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        {hayMas && flecha(-1, desde <= 0)}
        <div ref={setNodo} className="lz-hoy-scroll" onScroll={(e) => setPos(e.currentTarget.scrollLeft)}
          style={{ display: 'flex', gap: GAP, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', alignItems: 'stretch', minWidth: 0, flex: 1 }}>
          {items.map((n) => (
            <div key={n.key} style={{ flex: `0 0 ${tarjeta}px`, width: tarjeta, scrollSnapAlign: 'start', display: 'flex' }}>
              <Noticia n={n} onAccion={onAccion} onOk={onOk} />
            </div>
          ))}
        </div>
        {hayMas && flecha(1, hasta >= items.length)}
      </div>
    ) };
}

const CLAVE_MIN = 'lz-hoy-minimizado';
const CLAVE_AREA = 'lz-hoy-area';
const leerArea = () => { try { return localStorage.getItem(CLAVE_AREA) || 'todas'; } catch { return 'todas'; } };
const leerMin = () => { try { return localStorage.getItem(CLAVE_MIN) === '1'; } catch { return false; } };

export default function HoyEnTuNegocio({ businessId, celular, style }) {
  const { data, isLoading, isError } = useHoyEnTuNegocio(businessId);
  const [todos, setTodos] = React.useState(false);
  const [min, setMin] = React.useState(leerMin);
  const [insumo, setInsumo] = React.useState(null);
  const [receta, setReceta] = React.useState(null);
  const [areaSel, setAreaSel] = React.useState(leerArea);
  const navigate = useNavigate();
  const listaTodas = noticias(data);
  const area = areaSel !== 'todas' && listaTodas.some((n) => n.area === areaSel) ? areaSel : 'todas';
  const filtrada = area === 'todas' ? listaTodas : listaTodas.filter((n) => n.area === area);
  const onAccionRef = React.useRef(null);
  const queryClient = useQueryClient();
  // «No le falta nada»: sale al instante de la lista (si el servidor falla, vuelve con el próximo refresco).
  const onOk = (n) => {
    const id = n.ok.articleId;
    const clave = ['hoy-en-tu-negocio', businessId];
    queryClient.setQueryData(clave, (d) => (d ? { ...d, recetas: (d.recetas || []).filter((r) => r.articleId !== id) } : d));
    http(`/businesses/${businessId}/hoy/recetas/${id}/ok`, { method: 'POST', body: {}, withBusinessId: false })
      .catch(() => queryClient.invalidateQueries({ queryKey: clave }));
  };
  const carrusel = useCarrusel({ items: filtrada, onAccion: (n) => onAccionRef.current?.(n), onOk, area });
  if (!businessId || isError) return null;
  const setArea = (k) => { setAreaSel(k); setTodos(false); try { localStorage.setItem(CLAVE_AREA, k); } catch { /* sin almacenamiento */ } };

  const base = data?.base;
  const sinDatos = data && (!base?.compras || !base?.recetas);
  const lista = listaTodas;
  // El primer elemento de cada tipo es el que señala la guía.
  const vistos = new Set();
  for (const n of lista) { if (!vistos.has(n.tour)) { vistos.add(n.tour); n.tourAqui = true; } }
  const onAccion = (n) => {
    if (n.link) { navigate(n.link); return; }
    if (n.vista === 'a-revisar') {
      // Artículos abre directo en «A revisar» (ArticulosMain levanta pendingAgrupacionVista).
      try { sessionStorage.setItem('pendingAgrupacionVista', String(A_REVISAR_ID)); } catch { /* sin almacenamiento */ }
      navigate('/menu');
      return;
    }
    if (n.insumo) setInsumo(n.insumo);
    if (n.articulo) setReceta(n.articulo);
  };
  onAccionRef.current = onAccion;
  const toggleMin = () => { setMin((m) => { try { localStorage.setItem(CLAVE_MIN, m ? '0' : '1'); } catch { /* sin almacenamiento */ } return !m; }); };

  const LIM = celular ? 3 : 4;
  const visibles = todos ? filtrada : filtrada.slice(0, LIM);
  const resumen = [
    data?.cargas?.length ? `${data.cargas.length} para revisar` : null,
    data?.cambios?.length ? `${data.cambios.length} ${data.cambios.length === 1 ? 'cambio' : 'cambios'} de precio` : null,
    data?.aRevisar?.n ? `${data.aRevisar.n} ${data.aRevisar.n === 1 ? 'artículo' : 'artículos'} a revisar` : null,
    data?.recetas?.length ? `${data.recetas.length} ${data.recetas.length === 1 ? 'receta' : 'recetas'} para revisar` : null,
    data?.ventas?.length ? `${data.ventas.length} de ventas` : null,
    data?.cumples?.length ? `${data.cumples.length === 1 ? '1 cumpleaños' : `${data.cumples.length} cumpleaños`}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: celular ? 16 : 0, marginBottom: celular ? 0 : 24, minWidth: 0, ...style }} data-guia="hoy-en-tu-negocio">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: celular ? 44 : undefined }}>
        <h2 data-tour="hoy-titulo" style={{ fontFamily: SORA, fontWeight: 800, fontSize: celular ? 16 : 20, color: C.tinta, margin: 0, letterSpacing: '-0.2px', flex: 1 }}>
          {celular ? 'Hoy en tu negocio' : 'Las noticias de tu negocio'}
        </h2>
        {celular && data && !sinDatos && (
          <button type="button" onClick={toggleMin} aria-expanded={!min}
            style={{ height: 44, minWidth: 44, padding: '0 10px', border: 'none', background: 'transparent', color: C.celP, fontFamily: SORA, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            {min ? 'Ver ▾' : 'Minimizar ▴'}
          </button>
        )}
        {!celular && data && !sinDatos && lista.length > 0 && carrusel.flechas}
      </div>
      <style>{'.lz-hoy-scroll::-webkit-scrollbar{display:none}'}</style>
      {data && !sinDatos && !(celular && min) && <ChipsArea lista={lista} area={area} setArea={setArea} celular={celular} />}
      <GuiaHoy activo={!!data && !(celular && min)} sinDatos={!!sinDatos} clave={`${!!sinDatos}:${lista.length}:${min}`} />

      {isLoading && !data && <div style={{ fontSize: 12.5, color: C.txt3 }}>Mirando tus compras y tus ventas…</div>}

      {sinDatos && <Vacio base={base} celular={celular} />}

      {data && !sinDatos && celular && min && (
        <button type="button" onClick={toggleMin}
          style={{ textAlign: 'left', minHeight: 44, border: `1px solid ${C.line2}`, borderRadius: 12, background: C.white, padding: '10px 14px', fontSize: 13, color: lista.length ? C.tinta : C.txt2, cursor: 'pointer' }}>
          {lista.length ? resumen : 'Todo en orden.'}
        </button>
      )}

      {data && !sinDatos && !(celular && min) && lista.length > 0 && (celular ? (
        <div style={{ background: C.white, border: `1px solid ${C.line2}`, borderRadius: 14, overflow: 'hidden' }}>
          {visibles.map((n, i) => <FilaCelular key={n.key} n={n} primera={i === 0} onAccion={onAccion} onOk={onOk} />)}
          {!todos && filtrada.length > LIM && (
            <button type="button" onClick={() => setTodos(true)}
              style={{ width: '100%', minHeight: 44, border: 'none', borderTop: `1px solid ${C.line2}`, background: C.white, color: C.celP, fontFamily: SORA, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
              Ver {filtrada.length - LIM} más
            </button>
          )}
        </div>
      ) : (
        carrusel.pista
      ))}

      {data && !sinDatos && !(celular && min) && lista.length === 0 && (
        <div style={{ background: C.white, border: `1px solid ${C.line2}`, borderRadius: 14, padding: '12px 14px', fontSize: 12.5, color: C.txt2 }}>
          Todo en orden: ningún insumo de tus recetas cambió {data.regla?.umbralPct ?? 10}% o más en las últimas 3 semanas y tus platos más vendidos venden parecido.
        </div>
      )}

      {data && !sinDatos && !(celular && min) && (
        <div data-tour="hoy-fuente" style={{ fontSize: 11.5, color: C.txt3, lineHeight: 1.4, padding: '0 2px' }}>
          Precios: el del medio de tus compras de las últimas 3 semanas contra las 6 anteriores, con impuestos. Ventas: la última semana cerrada (lunes a domingo) contra la anterior, en tu Top 20.
        </div>
      )}

      {receta && (
        <React.Suspense fallback={null}>
          <RecetaModal open
            onClose={() => { setReceta(null); queryClient.invalidateQueries({ queryKey: ['hoy-en-tu-negocio', businessId] }); }}
            articulo={receta}
            businessId={businessId} activeBizId={businessId} recetasElaborados={{}}
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['hoy-en-tu-negocio', businessId] })} />
        </React.Suspense>
      )}
      {insumo && (
        <ComprasDeInsumo insumo={insumo} businessId={businessId} celular={celular}
          onClose={() => { setInsumo(null); queryClient.invalidateQueries({ queryKey: ['hoy-en-tu-negocio', businessId] }); }} />
      )}
    </section>
  );
}
