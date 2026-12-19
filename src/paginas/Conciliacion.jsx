// src/paginas/Conciliacion.jsx
// Módulo de conciliación bancaria (14/11/2026). El módulo (ModuloConciliacion, de Diego) cruza
// las ventas del POS y las cobranzas de cuenta corriente de MaxiRest con Mercado Pago. Esta
// página lo monta para el negocio activo y le da el guardado en el servidor: lo que se sube,
// el trabajo de cada período y la memoria de pagadores. Solo dueño y admin (App.jsx).
// Va por SUCURSAL (usuaria 14/11: cada sucursal cobra en su propia cuenta de Mercado Pago): con
// "Todas" elegida y el negocio con sucursales, primero se pide elegir una.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBusiness } from '@/context/BusinessContext';
import { useBranch } from '@/hooks/useBranch';
import { ConciliacionAPI, MercadoPagoAPI, VentasAnuladasAPI, sucursalNum } from '@/servicios/apiConciliacion';
import AnularComprobanteModal from '@/componentes/conciliacion/AnularComprobanteModal';
import ComprobantesAnulados from '@/componentes/conciliacion/ComprobantesAnulados';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import ModuloConciliacion from '@/componentes/conciliacion/ModuloConciliacion';
import { showConfirm } from '@/servicios/appConfirm';
import { fuentesDesdeMaxi } from '@/componentes/conciliacion/desdeMaxi';
import SpotlightTour from '@/componentes/SpotlightTour';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';

// Guía de Conciliación (Diego 15/11/2026: «conciliación no tiene guía»). Sectores: Fuentes (de
// dónde salen los datos y el período), Conciliar (buscar, la barra y los dos lados) y Header.
// Cada paso se muestra solo si esa parte está en pantalla (sin datos no hay tablas).
const PASOS_CONC = [
  { k: 'conc-elegir', s: 'fuentes', t: <>Cada sucursal cobra en su propia cuenta de <b>Mercado Pago</b>, así que se concilia por separado: elegí cuál.</> },
  { k: 'conc-traer', s: 'fuentes', t: <>Las <b>ventas</b> de tu punto de venta y los <b>cobros de Mercado Pago</b> llegan solos, sin subir archivos. El <b>punto del header</b> te dice cuándo se trajeron.</> },
  { k: 'conc-extras', s: 'fuentes', t: <>Acá ves la lista de lo que <b>entró al banco</b> y lo que <b>salió de Mercado Pago</b> (pagos, retiros, impuestos y comisiones).</> },
  { k: 'conc-fuentes', s: 'fuentes', t: <>Lo que no se trae solo lo subís con su <b>archivo</b>: ventas no efectivo, cobranzas de cuenta corriente y movimientos del banco. Cada tarjeta tiene su instructivo.</> },
  { k: 'conc-periodo', s: 'fuentes', t: <>Elegí el <b>mes</b> o las fechas. <b>Tolerancia</b>: si el cobro puede caer un día después. Debajo de <b>Auto-conciliar</b> se concilia solo; hasta <b>Margen sugerencias</b> te lo propone para que lo revises.</> },
  { k: 'conc-totales', s: 'conciliar', t: <>Cada día arranca por los <b>totales</b>: lo que dice tu POS contra lo que entró, por medio de pago. Si el total cierra, el día queda <b>cerrado</b> (verde con Σ en la tira) sin ir ticket por ticket. El <b>efectivo</b> se compara con lo que se contó al cerrar la caja: cargalo en su fila. Lo que no cierra, tocá <b>Ver ticket por ticket</b>.</> },
  { k: 'conc-buscar', s: 'conciliar', t: <>Buscás un <b>comprobante o cliente</b> a la izquierda y un <b>pago por importe</b> o pagador a la derecha.</> },
  { k: 'conc-barra', s: 'conciliar', t: <>La barra compara lo que <b>vendiste</b> con lo que <b>entró al banco</b>, con el día a la izquierda. Tildás filas de los dos lados y con <b>Conciliar</b> las cerrás a mano. Si algo es de <b>otro PDV</b>, tildalo y mandalo con los botones que aparecen abajo. Tocá la <b>diferencia</b> de un día y te muestra de dónde sale: qué registros pendientes explican lo que sobra o falta. Si un ticket <b>no existió</b> (cargado dos veces, por error), tildalo solo y tocá <b>Anular comprobante</b>: sale de la facturación, la conciliación y las ventas por artículo.</> },
  { k: 'conc-paneles', s: 'conciliar', t: <>A la izquierda, tus <b>facturas y cobranzas</b>; a la derecha, el <b>banco</b>. Arriba del banco elegís <b>Pendientes</b>, <b>Conciliadas</b> o <b>Todas</b>.</> },
  { k: 'conc-anuladas', s: 'fuentes', t: <>Los <b>comprobantes anulados</b> de esta sucursal, con el motivo y quién lo hizo. Con <b>Deshacer</b> vuelven a contar en todos lados.</> },
];

// Ancho de la pantalla de Conciliación (19/11, Diego: «no podemos mejorar el diseño para que ocupe mejor el ancho?»):
// antes 1180 fijo; ahora usa la pantalla hasta 1760.
const ANCHO_CONC = 1760;

const iniciales = (nombre) => String(nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function Conciliacion() {
  const { activeBusinessId, active } = useBusiness() || {};
  const { branches = [], activeBranchId, setActiveBranch } = useBranch() || {};
  const bid = Number(activeBusinessId) || null;
  const reales = branches.filter((b) => b.id !== 'main');
  // Sucursal a conciliar: la elegida; con "Todas" solo vale si el negocio no tiene otras.
  const suc = activeBranchId == null ? (reales.length ? null : 0) : sucursalNum(activeBranchId);
  const sucNombre = suc === null ? '' : (branches.find((b) => sucursalNum(b.id) === suc)?.name || '');

  const [inicial, setInicial] = useState(null);   // { fuentes, pagadores } del servidor
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');         // "Guardado" / errores de guardado
  const avisoT = useRef(null);
  const pagT = useRef(null);
  const [ver, setVer] = useState(0);             // sube cuando se recargan las fuentes (rearma el módulo)
  const [mp, setMp] = useState(null);            // estado de la conexión con Mercado Pago
  const [maxi, setMaxi] = useState(null);        // ¿hay datos de MaxiRest (kit) para esta sucursal?
  const [verBanco, setVerBanco] = useState(false); // lista simple de lo cargado (sirve sin ventas)
  // CLIENTES del header (Diego 19/11/2026): /conciliacion?clientes=1 abre el modal del cliente vacío, con el buscador.
  const [params, setParams] = useSearchParams();
  const [abrirClientes, setAbrirClientes] = useState(0);
  useEffect(() => {
    if (params.get('clientes') !== '1') return;
    setAbrirClientes((n) => n + 1);
    setParams((p) => { const n = new URLSearchParams(p); n.delete('clientes'); return n; }, { replace: true });
  }, [params, setParams]);
  const [verEgresos, setVerEgresos] = useState(false); // lo que salió de Mercado Pago (14/11)

  const avisar = useCallback((t, ms = 2500) => {
    setAviso(t);
    clearTimeout(avisoT.current);
    if (ms) avisoT.current = setTimeout(() => setAviso(''), ms);
  }, []);

  useEffect(() => {
    setMp(null);
    if (!bid || suc === null) return;
    MercadoPagoAPI.estado(bid, suc).then(setMp).catch(() => setMp(null));
  }, [bid, suc, ver]);

  useEffect(() => {
    setMaxi(null);
    if (!bid || suc === null) return;
    const de = `${bid}:${suc}`; // de qué negocio y sucursal es (ver claveSuc más abajo)
    ConciliacionAPI.maxiEstado(bid, suc).then((r) => setMaxi({ ...r, de })).catch(() => setMaxi({ disponible: false, de }));
  }, [bid, suc, ver]);

  useEffect(() => {
    if (!bid || suc === null) return;
    let vivo = true;
    setInicial(null); setError('');
    ConciliacionAPI.cargar(bid, suc)
      .then((r) => {
        if (!vivo) return;
        const f = r?.fuentes || {};
        const crudas = {
          ventas: f.ventas?.filas || null,
          pagos: f.pagos?.filas || null,
          facturas_cc: f.facturas_cc?.filas || [],
        };
        setInicial({
          de: `${bid}:${suc}`, // de qué negocio y sucursal son estos datos (ver claveSuc más abajo)
          crudas, // tal como están guardadas, sin traslados: lo que se vuelve a leer del POS se mezcla sobre esto
          fuentes: conTraslados({
            ventas: f.ventas?.filas || null,
            pagos: f.pagos?.filas || null,
            banco: f.banco?.filas || null,
            facturas_cc: f.facturas_cc?.filas || [],
          }, r?.traslados),
          pagadores: r?.pagadores || {},
          egresos: f.egresos?.filas || [],   // lo que salió de Mercado Pago (no va al módulo de Diego)
          anuladas: r?.anuladas || [],       // comprobantes anulados en Lazarillo (15/12/2026)
        });
      })
      .catch(() => { if (vivo) setError('No pude cargar la conciliación. Probá de nuevo en un rato.'); });
    return () => { vivo = false; clearTimeout(pagT.current); };
  }, [bid, suc, ver]);

  // Mandar registros a otro PDV (Diego 20/11/2026: «lo tildo y aprieto el PDV donde lo quiero mandar»).
  // Se sacan de esta sucursal en el momento y el módulo se rearma con lo que queda (sin volver a pedir todo).
  const [rearme, setRearme] = useState(0);
  const [periodoVisto, setPeriodoVisto] = useState(null); // { desde, hasta } que mira el módulo (17/12/2026)
  const onPeriodoVisto = useCallback((desde, hasta) => setPeriodoVisto((p) => (p && p.desde === desde && p.hasta === hasta ? p : { desde, hasta })), []);
  const [aMano, setAMano] = useState(false); // «subir los archivos a mano» (negocio sin integración)
  useEffect(() => { setAMano(false); }, [bid, suc]);
  // 20/11 (Diego: «otro PDV puede ser cualquiera de la organización, incluso el Bar»): los destinos son
  // todas las sucursales de todos los negocios de la organización (los trae el servidor).
  const [destinosOrg, setDestinosOrg] = useState([]);
  useEffect(() => {
    if (!bid) return undefined;
    let vivo = true;
    ConciliacionAPI.destinos(bid, suc || 0).then((r) => { if (vivo) setDestinosOrg(r?.destinos || []); }).catch(() => { if (vivo) setDestinosOrg([]); });
    return () => { vivo = false; };
  }, [bid, suc]);
  const destinos = useMemo(() => destinosOrg
    .filter((d) => !(d.bid === bid && d.suc === suc))
    .map((d) => ({ ...d, label: d.bid === bid ? d.nombre : (d.nombre === d.negocio ? d.negocio : `${d.negocio} · ${d.nombre}`) })), [destinosOrg, bid, suc]);
  // Deshacer el día (usuaria 03/12/2026): el módulo ya limpió el trabajo guardado; acá vuelven a su PDV los
  // traslados de esa fecha y se trae todo de nuevo (se vuelve a armar el período).
  const deshacerDia = useCallback(async (dia) => {
    const dd = dia.split('-').reverse().join('/');
    avisar({ tipo: 'espera', titulo: `Deshaciendo el ${dd}…` }, 0);
    try {
      const r = await ConciliacionAPI.deshacerDia(bid, suc, dia);
      setVer((n) => n + 1);
      const n = r?.devueltos || 0;
      avisar({ tipo: 'ok', titulo: `Listo, el ${dd} quedó como antes`,
        texto: n ? `${n === 1 ? 'Volvió' : 'Volvieron'} ${n} registro${n === 1 ? '' : 's'} que se ${n === 1 ? 'había' : 'habían'} mandado a otro PDV o negocio.` : 'Lo que se hizo a mano volvió a pendiente; lo automático se recalculó.' }, 7000);
    } catch {
      setVer((n) => n + 1);
      avisar({ tipo: 'error', titulo: 'Se deshizo lo del día, pero faltó algo', texto: 'No se pudieron traer los registros mandados a otro PDV o negocio. Probá de nuevo.' }, 9000);
    }
  }, [bid, suc, avisar]);
  const trasladar = useCallback(async (items, dest) => {
    avisar(`Mandando ${items.length} registro${items.length === 1 ? '' : 's'} a ${dest.label}…`, 0);
    try {
      await ConciliacionAPI.trasladar(bid, suc, dest.bid, dest.suc, items);
      const sale = {}; items.forEach((it) => { (sale[it.tipo] = sale[it.tipo] || new Set()).add(it.clave); });
      setInicial((ini) => ini && ({ ...ini, fuentes: { ...ini.fuentes,
        ...Object.fromEntries(Object.keys(sale).map((t) => [t, (ini.fuentes[t] || []).filter((x) => !sale[t].has(x.id))])) } }));
      setRearme((n) => n + 1);
      avisar(`Listo: ${items.length === 1 ? 'el registro ya está' : items.length + ' registros ya están'} en ${dest.label}. Para traerlo de vuelta, tildalo allá y mandalo a este PDV.`, 7000);
    } catch {
      avisar('No se pudo mandar al otro PDV. Probá de nuevo.', 7000);
    }
  }, [bid, suc, avisar]);

  // Anular comprobante (Diego 15/12/2026, pedido #16): un ticket cargado de más en el POS sale de la
  // facturación, la conciliación y las ventas por artículo. Se saca de acá en el momento (sin volver a pedir).
  const [anulando, setAnulando] = useState(null);
  const [verAnuladas, setVerAnuladas] = useState(false);
  const onAnulado = useCallback((r) => {
    const v = anulando;
    setAnulando(null);
    setInicial((ini) => ini && ({ ...ini,
      fuentes: { ...ini.fuentes, ventas: (ini.fuentes.ventas || []).filter((x) => x.comp !== v.comp) },
      anuladas: [{ id: r.id, comprobante: r.comprobante, fecha: r.fecha, importe: r.importe, motivo: '' }, ...(ini.anuladas || [])] }));
    setRearme((n) => n + 1);
    avisar({ tipo: 'ok', titulo: `${r.comprobante} anulado`,
      texto: r.articulos?.disponible ? 'Sale de la facturación, la conciliación y las ventas por artículo.' : 'Sale de la facturación y la conciliación. Las ventas por artículo se corrigen cuando llegue el detalle del ticket.' }, 8000);
  }, [anulando, avisar]);
  const deshacerAnulacion = useCallback(async (a) => {
    try {
      await VentasAnuladasAPI.deshacer(bid, a.id);
      avisar({ tipo: 'ok', titulo: `${a.comprobante} vuelve a contar`, texto: 'Volvió a la facturación, la conciliación y las ventas por artículo.' }, 7000);
      setVer((n) => n + 1);
    } catch {
      avisar('No se pudo deshacer. Probá de nuevo.', 7000);
    }
  }, [bid, avisar]);

  const persist = useMemo(() => (bid && suc !== null && inicial ? {
    fuentes: inicial.fuentes,
    onFuente: (tipo, filas, archivo) => {
      avisar('Guardando el archivo…', 0);
      ConciliacionAPI.guardarFuente(bid, suc, tipo, filas, archivo)
        .then(() => avisar('Archivo guardado'))
        .catch(() => avisar('No se pudo guardar el archivo en el servidor: si cerrás, se pierde.', 8000));
    },
    cargarEstado: (periodo) => ConciliacionAPI.leerEstado(bid, suc, periodo).then((r) => r?.estado || null),
    guardarEstado: (periodo, estado) => ConciliacionAPI.guardarEstado(bid, suc, periodo, estado)
      .then(() => avisar('Cambios guardados', 1500))
      .catch(() => avisar('No se pudieron guardar los últimos cambios. Revisá la conexión.', 8000)),
  } : null), [bid, suc, inicial, avisar]);

  // La memoria de pagadores cambia seguido (cada conciliación de cuenta corriente): se manda
  // con una pausa corta.
  // Lo que cambió una persona (quitar / reemplazar / agregar un pagador, 18/12/2026) viaja con el guardado para
  // que el servidor deje el aviso en Notificaciones; se acumula si hay varios dentro de la pausa.
  const pagAcc = useRef([]);
  const onPagadorMap = useCallback((mapa, accion) => {
    if (!bid || suc === null) return;
    if (accion) pagAcc.current.push(accion);
    clearTimeout(pagT.current);
    pagT.current = setTimeout(() => {
      const acciones = pagAcc.current; pagAcc.current = [];
      ConciliacionAPI.guardarPagadores(bid, suc, mapa, acciones).catch(() => {});
    }, 1500);
  }, [bid, suc]);

  // Sacar los movimientos del banco cargados (ej. se trajo una cuenta equivocada de Mercado Pago).
  const borrarBanco = async () => {
    if (!(await showConfirm('¿Borrar todos los movimientos del banco cargados en esta sucursal? Lo que esté conciliado con ellos vuelve a pendiente. Después podés volver a subir el extracto o traer los cobros.'))) return;
    try { await ConciliacionAPI.borrarFuente(bid, suc, 'banco'); avisar('Movimientos del banco borrados'); setVer((n) => n + 1); }
    catch { avisar('No se pudieron borrar. Probá de nuevo.', 6000); }
  };

  // Guía (arranca sola mientras la sucursal no tiene nada cargado; si no, desde Guías).
  const sinFuentes = !!inicial && !Object.values(inicial.fuentes || {}).some((a) => a?.length);
  const pasosConc = usePasosPresentes(PASOS_CONC, `${suc}:${!!inicial}:${ver}:${verBanco}:${verEgresos}`);
  const pasosHeaderConc = usePasosHeader();
  const sectorConc = useSectorGuia('conciliacion');
  const pasosTourConc = pasosConc.concat(pasosHeaderConc).filter((p) => !sectorConc || p.s === sectorConc);
  const recConc = useRecorrido('conciliacion', pasosTourConc.length, !!bid && (suc === null || !!inicial) && pasosConc.length > 0,
    { sinDatos: sinFuentes });
  const pasoConc = pasosTourConc[recConc.paso - 1];
  const guiaConc = recConc.visible && pasoConc ? (
    <SpotlightTour key={pasoConc.k} targetRef={pasoConc.ref} pose={recConc.paso === 1 ? 'presenta' : 'senala'}
      placement="bottom" text={pasoConc.t} {...recConc.props(recConc.paso)} />
  ) : null;

  if (!bid) return <div style={{ padding: 32 }}>Elegí un negocio para conciliar.</div>;

  // "Todas" no se concilia junto: cada sucursal tiene su cuenta de Mercado Pago.
  if (suc === null) {
    return (
      <div style={{ maxWidth: 640, margin: '48px auto', padding: '0 16px', fontFamily: "'Archivo', system-ui, sans-serif", color: '#15213E' }}>
        <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 20, margin: '0 0 6px' }}>¿Qué sucursal querés conciliar?</h2>
        <p style={{ color: '#5b6577', margin: '0 0 18px', fontSize: 14 }}>
          Cada sucursal se concilia por separado, porque cada una cobra en su propia cuenta de Mercado Pago.
        </p>
        {guiaConc}
        <div data-tour="conc-elegir" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {branches.map((b) => (
            <button key={b.id} type="button" onClick={() => setActiveBranch(b.id)}
              style={{ textAlign: 'left', padding: '12px 16px', borderRadius: 12, border: '1px solid rgba(21,33,62,.16)', background: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontSize: 15, fontWeight: 600, color: '#15213E' }}>
              {b.name}{b.id === 'main' ? <span style={{ color: '#8a93a3', fontWeight: 400 }}> · principal</span> : null}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (error) return <div style={{ padding: 32, color: '#991b1b' }}>{error}</div>;
  // Cambio de negocio o de sucursal sin salir de la pantalla (Lautaro 14/12/2026: pasó del Bar a FC y no trajo
  // las ventas hasta recargar): en el primer render con el negocio nuevo todavía están las ventas y el estado del
  // POS del anterior, y TraerSolo daba al FC por «al día» con los datos del Bar. Hasta que llega lo de este
  // negocio y sucursal no se arma nada (ni se trae ni se guarda con datos de otro).
  const claveSuc = `${bid}:${suc}`;
  if (!inicial || inicial.de !== claveSuc) return <div style={{ padding: 32, color: '#64748b' }}>Cargando la conciliación…</div>;
  const maxiDeEsta = maxi?.de === claveSuc ? maxi : null;
  const faltaParaConciliar = !(inicial.fuentes.ventas?.length && inicial.fuentes.banco?.length);

  const business = {
    id: `${bid}:${suc}`, // para recordar período, día y corte por negocio y sucursal
    group: active?.organization_name || active?.org_name || '',
    name: reales.length && sucNombre ? `${active?.name || 'Negocio'} · ${sucNombre}` : (active?.name || 'Negocio'),
    initials: iniciales(active?.name),
    color: 'var(--color-primary, #5BC2EA)',
  };

  return (
    <div style={{ position: 'relative' }}>
      {aviso && typeof aviso === 'string' && (
        <div style={{
          position: 'fixed', left: 20, bottom: 20, zIndex: 1300, background: '#15213E', color: '#fff',
          borderRadius: 10, padding: '8px 14px', fontSize: 13, boxShadow: '0 6px 20px rgba(0,0,0,.25)',
        }}>{aviso}</div>
      )}
      {/* aviso lindo (usuaria 04/12/2026): tarjeta con ícono, título y detalle; se cierra sola o con la × */}
      {aviso && typeof aviso === 'object' && (() => {
        const est = { ok: { c: '#1f9d6b', bg: '#e9f8f1', ic: '✓' }, error: { c: '#d94f63', bg: '#fdecef', ic: '!' }, espera: { c: '#2492C8', bg: '#e8f5fc', ic: '↺' } }[aviso.tipo] || { c: '#2492C8', bg: '#e8f5fc', ic: 'i' };
        return (
          <div role="status" style={{ position: 'fixed', left: 20, bottom: 20, zIndex: 1300, display: 'flex', gap: 12, alignItems: 'flex-start', maxWidth: 380,
            background: '#fff', borderRadius: 14, padding: '12px 14px', borderLeft: `4px solid ${est.c}`, boxShadow: '0 12px 32px rgba(21,33,62,.22)', fontFamily: "'Archivo',sans-serif", animation: 'lzAvisoEntra .25s ease-out' }}>
            <style>{'@keyframes lzAvisoEntra{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}'}</style>
            <span style={{ flexShrink: 0, width: 28, height: 28, borderRadius: '50%', background: est.bg, color: est.c, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 15 }}>{est.ic}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: "'Sora',sans-serif", fontWeight: 700, fontSize: 13.5, color: '#15213E' }}>{aviso.titulo}</div>
              {aviso.texto && <div style={{ fontSize: 12.5, color: '#5a6478', marginTop: 2, lineHeight: 1.4 }}>{aviso.texto}</div>}
            </div>
            {aviso.tipo !== 'espera' && <button type="button" onClick={() => setAviso('')} aria-label="Cerrar" style={{ border: 'none', background: 'transparent', color: '#9aa3b5', fontSize: 17, cursor: 'pointer', padding: 0, lineHeight: 1 }}>×</button>}
          </div>
        );
      })()}
      {guiaConc}
      <TraerSolo enTarjeta={faltaParaConciliar && !aMano} bid={bid} suc={suc} sucNombre={reales.length ? sucNombre : ''} mp={mp} maxi={maxiDeEsta}
        guardadas={inicial.crudas} periodo={periodoVisto} onTraido={() => setVer((n) => n + 1)} avisar={avisar} />
      {(inicial.fuentes.banco?.length > 0 || inicial.egresos.length > 0 || inicial.anuladas?.length > 0) && (
        <div data-tour="conc-extras" style={{ maxWidth: ANCHO_CONC, margin: '6px auto 0', padding: '0 22px', display: 'flex', gap: 16, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {inicial.anuladas?.length > 0 && (
            <button type="button" onClick={() => setVerAnuladas((v) => !v)} data-tour="conc-anuladas"
              style={{ border: 'none', background: 'none', color: '#2492C8', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, padding: 0, textDecoration: 'underline', fontWeight: 600 }}>
              {verAnuladas ? 'Ocultar comprobantes anulados' : `Comprobantes anulados (${inicial.anuladas.length})`}
            </button>
          )}
          {inicial.egresos.length > 0 && (
            <button type="button" onClick={() => setVerEgresos((v) => !v)}
              style={{ border: 'none', background: 'none', color: '#2492C8', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, padding: 0, textDecoration: 'underline', fontWeight: 600 }}>
              {verEgresos ? 'Ocultar egresos de Mercado Pago' : `Ver egresos de Mercado Pago (${inicial.egresos.length})`}
            </button>
          )}
          {inicial.fuentes.banco?.length > 0 && <>
          <button type="button" onClick={() => setVerBanco((v) => !v)}
            style={{ border: 'none', background: 'none', color: '#2492C8', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, padding: 0, textDecoration: 'underline', fontWeight: 600 }}>
            {verBanco ? 'Ocultar movimientos del banco' : `Ver movimientos del banco (${inicial.fuentes.banco.length})`}
          </button>
          <button type="button" onClick={borrarBanco}
            title="Saca todos los movimientos del banco cargados en esta sucursal (por archivo o traídos de Mercado Pago)"
            style={{ border: 'none', background: 'none', color: '#8a93a3', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, padding: 0, textDecoration: 'underline' }}>
            Borrar los movimientos del banco cargados ({inicial.fuentes.banco.length})
          </button>
          </>}
        </div>
      )}
      {verAnuladas && inicial.anuladas?.length > 0 && <ListaAnuladas filas={inicial.anuladas} onDeshacer={deshacerAnulacion} />}
      {anulando && <AnularComprobanteModal bid={bid} suc={suc || 0} venta={anulando} onCerrar={() => setAnulando(null)} onAnulado={onAnulado} />}
      {verEgresos && inicial.egresos.length > 0 && <ListaEgresos filas={inicial.egresos} />}
      {verBanco && inicial.fuentes.banco?.length > 0 && <ListaBanco filas={inicial.fuentes.banco} />}
      {/* key: al cambiar de negocio o sucursal (o al traer cobros nuevos) se arma de cero */}
      {/* Sin ventas o sin banco (Diego 16/12/2026: «esto ya no debería aparecer: venta detallada y cta. cte.
          vienen del POS y Mercado Pago de la API»): en vez de las tarjetas para subir archivos, qué falta
          conectar, como en Clientes. Los archivos a mano quedan a un clic (negocios sin integración). */}
      {faltaParaConciliar && !aMano
        ? <SinFuentes maxi={maxiDeEsta} mp={mp} sucNombre={reales.length ? sucNombre : ''} fuentes={inicial.fuentes} onAMano={() => setAMano(true)} />
        : <ModuloConciliacion key={`${bid}:${suc}:${ver}:${rearme}`} business={business} embedded persist={persist}
        pagadorMap={inicial.pagadores} onPagadorMap={onPagadorMap} abrirClientes={abrirClientes} abrirCargas={aMano}
        destinos={destinos} onTrasladar={trasladar} onDeshacerDia={deshacerDia} onAnular={setAnulando} onPeriodoVisto={onPeriodoVisto} />}
    </div>
  );
}

// Comprobantes anulados de esta sucursal (15/12/2026), con «Deshacer».
function ListaAnuladas({ filas, onDeshacer }) {
  return (
    <div style={{ maxWidth: ANCHO_CONC, margin: '8px auto 0', padding: '0 22px' }}>
      <ComprobantesAnulados filas={filas} onDeshacer={onDeshacer} />
    </div>
  );
}

// Traslados entre PDV (20/11): lo que se mandó a otra sucursal sale de acá; lo que llegó de otra entra,
// marcado con de dónde vino (trasladoDesde).
function conTraslados(fuentes, tr) {
  if (!tr || (!tr.salen?.length && !tr.entran?.length)) return fuentes;
  const out = { ...fuentes };
  ['ventas', 'banco', 'pagos'].forEach((t) => {
    const salen = new Set((tr.salen || []).filter((x) => x.tipo === t).map((x) => x.clave));
    const entran = (tr.entran || []).filter((x) => x.tipo === t && x.fila);
    if (!salen.size && !entran.length) return;
    const base = (out[t] || []).filter((x) => !salen.has(x.id));
    const ya = new Set(base.map((x) => x.id));
    out[t] = [...base, ...entran.filter((x) => !ya.has(x.clave)).map((x) => ({ ...x.fila, id: x.clave, trasladoDesde: x.desde, trasladoNegocio: x.desdeNegocio }))];
  });
  return out;
}

// Lista simple de los movimientos del banco cargados (13/11): el módulo arma sus tablas recién
// cuando hay ventas y banco; esto deja ver lo traído de Mercado Pago (o subido) igual.
const pesos = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-AR');
function ListaBanco({ filas }) {
  const orden = [...filas].sort((a, b) => String(b.ts || b.fecha || '').localeCompare(String(a.ts || a.fecha || '')));
  const total = orden.reduce((a, f) => a + (Number(f.imp) || 0), 0);
  const th = { textAlign: 'left', padding: '7px 10px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.4px', color: '#8a93a3', fontWeight: 700, borderBottom: '1px solid rgba(21,33,62,.12)', position: 'sticky', top: 0, background: '#F7F9FB' };
  const td = { padding: '6px 10px', fontSize: 13, borderBottom: '1px solid rgba(21,33,62,.07)', color: '#15213E' };
  return (
    <div style={{ maxWidth: ANCHO_CONC, margin: '8px auto 0', padding: '0 22px' }}>
      <div style={{ background: '#fff', border: '1px solid rgba(21,33,62,.16)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '8px 12px', fontSize: 13, color: '#5b6577', borderBottom: '1px solid rgba(21,33,62,.1)' }}>
          {orden.length} movimiento{orden.length === 1 ? '' : 's'} · total <b style={{ color: '#15213E' }}>{pesos(total)}</b>
        </div>
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Archivo', system-ui, sans-serif" }}>
            <thead><tr>
              <th style={th}>Fecha</th><th style={th}>Hora</th><th style={th}>Pagador</th><th style={th}>Medio</th><th style={th}>Descripción</th><th style={{ ...th, textAlign: 'right' }}>Importe</th>
            </tr></thead>
            <tbody>
              {orden.map((f) => (
                <tr key={f.id}>
                  <td style={td}>{f.fecha ? `${f.fecha.slice(8, 10)}/${f.fecha.slice(5, 7)}` : '—'}</td>
                  <td style={{ ...td, color: '#8a93a3' }}>{f.hora || '—'}</td>
                  <td style={td}>{f.cliente || <span style={{ color: '#8a93a3' }}>sin nombre</span>}</td>
                  <td style={{ ...td, color: '#5b6577' }}>{f.tipoMedio || f.medio || '—'}</td>
                  <td style={{ ...td, color: '#5b6577', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.descripcion || ''}</td>
                  <td style={{ ...td, textAlign: 'right', fontWeight: 700, fontFamily: "'Sora', sans-serif" }}>{pesos(f.imp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Egresos de Mercado Pago (14/11): pagos hechos desde la cuenta, retiros, impuestos, comisiones,
// devoluciones. Arriba, el total por tipo; abajo, el detalle.
function ListaEgresos({ filas }) {
  const orden = [...filas].sort((a, b) => `${b.fecha} ${b.hora || ''}`.localeCompare(`${a.fecha} ${a.hora || ''}`));
  const porTipo = new Map();
  orden.forEach((f) => porTipo.set(f.tipo || 'Otro', (porTipo.get(f.tipo || 'Otro') || 0) + (Number(f.imp) || 0)));
  const total = orden.reduce((a, f) => a + (Number(f.imp) || 0), 0);
  const th = { textAlign: 'left', padding: '7px 10px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.4px', color: '#8a93a3', fontWeight: 700, borderBottom: '1px solid rgba(21,33,62,.12)', position: 'sticky', top: 0, background: '#F7F9FB' };
  const td = { padding: '6px 10px', fontSize: 13, borderBottom: '1px solid rgba(21,33,62,.07)', color: '#15213E' };
  return (
    <div style={{ maxWidth: ANCHO_CONC, margin: '8px auto 0', padding: '0 22px' }}>
      <div style={{ background: '#fff', border: '1px solid rgba(21,33,62,.16)', borderRadius: 12, overflow: 'hidden' }}>
        <div style={{ padding: '8px 12px', fontSize: 13, color: '#5b6577', borderBottom: '1px solid rgba(21,33,62,.1)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>{orden.length} egreso{orden.length === 1 ? '' : 's'} · total <b style={{ color: '#D64545' }}>{pesos(total)}</b></span>
          {[...porTipo.entries()].sort((a, b) => b[1] - a[1]).map(([t, v]) => <span key={t}>{t}: <b style={{ color: '#15213E' }}>{pesos(v)}</b></span>)}
        </div>
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'Archivo', system-ui, sans-serif" }}>
            <thead><tr>
              <th style={th}>Fecha</th><th style={th}>Hora</th><th style={th}>Tipo</th><th style={th}>Detalle</th><th style={{ ...th, textAlign: 'right' }}>Importe</th>
            </tr></thead>
            <tbody>
              {orden.map((f) => (
                <tr key={f.id}>
                  <td style={td}>{f.fecha ? `${f.fecha.slice(8, 10)}/${f.fecha.slice(5, 7)}` : '—'}</td>
                  <td style={{ ...td, color: '#8a93a3' }}>{f.hora || '—'}</td>
                  <td style={td}>{f.tipo || 'Otro'}</td>
                  <td style={{ ...td, color: '#5b6577', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    title={f.cuenta ? `Cuenta destino ${f.cuenta}` : undefined}>{f.detalle || ''}</td>
                  <td style={{ ...td, textAlign: 'right', fontWeight: 700, fontFamily: "'Sora', sans-serif", color: '#D64545' }}>−{pesos(f.imp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Barra de arriba del módulo (13/11): con un solo botón trae lo del período sin subir archivos.
//  - MaxiRest: ventas detalladas (22) y cobranzas de cuenta corriente, de lo que el kit sube a
//    Render todos los días (llegan hasta el día anterior). Reemplaza lo guardado de esas fechas.
//  - Mercado Pago: los cobros de la cuenta conectada de la sucursal, como movimientos del banco.
// Lo que no esté disponible se sigue pudiendo subir con el archivo, como antes.
// 19/11 (vuelven los atajos de #286, que se perdieron al igualar con main en #294): Este mes /
// Últimos 3 meses / Todo el historial / Elegir fechas. El servidor acepta hasta 3 meses por pedido:
// el período se parte en meses y se trae uno por uno, con avance y botón Cortar. «Todo el historial»
// va hacia atrás hasta 2 meses seguidos sin ventas ni cobros (tope 36). Lo de MaxiRest se junta y
// se guarda una sola vez al final (o al cortar / fallar), para no subir todo en cada mes.
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoyISO = () => isoLocal(new Date()); // fecha de Argentina (toISOString daba mañana después de las 21)
const restarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() - n); return isoLocal(d); };
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const nombreMes = (iso) => `${MESES_C[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
// [desde, hasta] partido por mes calendario, del más nuevo al más viejo
function tramosPorMes(desde, hasta) {
  const out = [];
  let fin = hasta;
  while (fin >= desde) {
    const ini = fin.slice(0, 8) + '01';
    out.push({ desde: ini < desde ? desde : ini, hasta: fin });
    fin = restarDias(ini, 1);
  }
  return out;
}
const MAX_MESES_HISTORIAL = 36;
// 19/11 (Diego: «¿esa barra no debería estar en otro lado? … el MP se puede sumar al pulso y el traer se
// debería dar cuenta si ya está todo el historial y después queda en automático»). Sin barra ni botón:
//  - Mercado Pago se trae solo todos los días (y su historial al conectarlo); cuándo, lo dice el punto del header.
//  - Las ventas y cobranzas del POS se traen solas al abrir: la primera vez todo el historial (mes a mes hacia
//    atrás, hasta 2 meses seguidos sin nada, tope 36); después solo lo que falta desde la última venta guardada
//    (con 2 días de margen) hasta lo último que subió el POS. Lo de esos días se reemplaza.
//  - Sin POS integrado: una línea que dice dónde subir los informes. Sin Mercado Pago: el link para conectarlo.
// Una vez por sucursal mientras la app está abierta: al recargar las fuentes la pantalla se rearma (y este
// componente también), y un día sin ventas al final no tiene que hacer que se vuelva a traer en bucle.
const yaTraido = new Set();
const enCurso = new Set();
// Diego 17/12/2026 («a veces la cuenta corriente en MaxiRest está mal saldada… si modifico solo en Maxi, ¿se
// actualiza en Lazarillo?» → «que tome todo el mes entero que estoy estudiando y si lo cambio hace lo mismo»):
// después de traer lo que falta, el período que se está mirando se vuelve a leer entero del POS. Si algo
// cambió allá (un importe corregido, un ticket que se borró), se reemplaza acá y la pantalla se rearma; lo
// conciliado de lo que no cambió queda. Una vez por período mientras la app está abierta.
const yaRelei = new Set();
const ordenado = (arr, desde, hasta) => JSON.stringify((arr || [])
  .filter((x) => x.fecha >= desde && x.fecha <= hasta)
  .map((x) => JSON.stringify(x, Object.keys(x).sort())).sort()); // claves ordenadas: la base (jsonb) no guarda el orden
// Qué falta para conciliar (16/12/2026), con el mismo estilo que el vacío de Clientes: cada fuente con
// su estado y, si falta, cómo se conecta. Nada se sube a mano salvo que se elija.
function SinFuentes({ maxi, mp, sucNombre, fuentes, onAMano }) {
  const T = { txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', celeste: '#5BC2EA', verde: '#1a9c6e', ambar: '#B7791F' };
  const pos = maxi == null ? null : !!maxi.disponible;
  const mpOk = mp == null ? null : !!mp.conectado;
  const nV = fuentes.ventas?.length || 0, nB = fuentes.banco?.length || 0;
  const fila = (ok, titulo, detalle, accion) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: '1px solid ' + T.line }}>
      <span style={{ width: 26, height: 26, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13,
        background: ok ? '#1a9c6e1c' : ok === false ? '#B7791F1c' : '#00000008', color: ok ? T.verde : ok === false ? T.ambar : T.txt3 }}>{ok ? '✓' : ok === false ? '!' : '…'}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: T.txt }}>{titulo}</div>
        <div style={{ fontSize: 13, color: T.txt2 }}>{detalle}</div>
      </div>
      {accion}
    </div>
  );
  const boton = (to, texto) => (
    <RouterLink to={to} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 16px', borderRadius: 8, background: T.celeste, color: '#12111F', fontWeight: 700, textDecoration: 'none', fontSize: 13.5, whiteSpace: 'nowrap' }}>{texto}</RouterLink>
  );
  return (
    <div style={{ maxWidth: ANCHO_CONC, margin: '14px auto 0', padding: '0 22px' }}>
      <div style={{ background: '#fff', border: '1px solid ' + T.line, borderRadius: 14, padding: '22px 24px', maxWidth: 620 }}>
        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 16, marginBottom: 6, color: T.txt }}>Todavía no hay nada para conciliar{sucNombre ? ` en ${sucNombre}` : ''}</div>
        <div style={{ color: T.txt2, fontSize: 14, marginBottom: 12 }}>
          La conciliación se arma sola: las <b>ventas</b> y las <b>cobranzas de cuenta corriente</b> llegan de tu POS, y lo que <b>entró al banco</b>, de tu cuenta de Mercado Pago conectada. Con las dos, se cruzan todos los días.
        </div>
        {fila(pos, 'Tu POS',
          pos ? (nV ? `Integrado · ${nV.toLocaleString('es-AR')} ventas en Lazarillo` : 'Integrado · trayendo las ventas…')
            : pos === false ? 'Este negocio no está integrado con tu POS.' : 'Revisando…',
          pos === false ? boton('/configuracion?tab=7', 'Ver conexiones') : null)}
        {fila(mpOk, 'Mercado Pago',
          mpOk ? (nB ? `Conectado · ${nB.toLocaleString('es-AR')} movimientos en Lazarillo` : 'Conectado · trayendo los movimientos…')
            : mpOk === false ? `Sin conectar${sucNombre ? ` en ${sucNombre}` : ''}: cada sucursal cobra en su propia cuenta.` : 'Revisando…',
          mpOk === false ? boton('/configuracion?tab=7', 'Conectar') : null)}
        <div style={{ borderTop: '1px solid ' + T.line, paddingTop: 12, fontSize: 12.5, color: T.txt3 }}>
          ¿Tu POS no se integra todavía? <button type="button" onClick={onAMano} style={{ border: 'none', background: 'none', padding: 0, color: '#2492C8', fontWeight: 700, cursor: 'pointer', fontSize: 12.5, fontFamily: 'inherit' }}>Subí los informes a mano</button>
        </div>
      </div>
    </div>
  );
}

function TraerSolo({ enTarjeta, bid, suc, sucNombre, mp, maxi, guardadas, periodo, onTraido, avisar }) {
  const [principalListo, setPrincipalListo] = useState(0);
  const [avance, setAvance] = useState(null); // { mes } mientras trae
  const cb = useRef({ avisar, onTraido });
  cb.current = { avisar, onTraido };
  const conMaxi = !!maxi?.disponible;

  useEffect(() => {
    if (!conMaxi || !guardadas) return;
    const clave = `${bid}:${suc}`;
    if (yaTraido.has(clave)) return;
    yaTraido.add(clave);
    const hoy = hoyISO();
    const tope = maxi.datos_hasta && maxi.datos_hasta < hoy ? maxi.datos_hasta : hoy;
    const dias = (guardadas.ventas || []).map((x) => String(x.fecha || '').slice(0, 10)).filter(Boolean).sort();
    const ultima = dias[dias.length - 1] || null;
    if (ultima && ultima >= tope) { setPrincipalListo((n) => n + 1); return; } // al día: no hay nada que traer
    enCurso.add(clave);
    const todo = !ultima;
    const tramos = tramosPorMes(todo ? tope.slice(0, 8) + '01' : restarDias(ultima, 2), tope);
    (async () => {
      let acc = { ventas: guardadas.ventas || [], pagos: guardadas.pagos || [], facturas_cc: guardadas.facturas_cc || [] };
      let nVentas = 0, nCobranzas = 0, hechos = 0, vacios = 0, pdv = '';
      let fallo = false;
      for (let i = 0; i < tramos.length; i++) {
        const t = tramos[i];
        setAvance({ mes: nombreMes(t.desde) });
        try {
          const r = await ConciliacionAPI.maxiTraer(bid, suc, t.desde, t.hasta);
          const f = fuentesDesdeMaxi(r, acc, t.desde, t.hasta);
          acc = { ventas: f.ventas, pagos: f.pagos, facturas_cc: f.facturas_cc };
          nVentas += f.cuantas.ventas; nCobranzas += f.cuantas.pagos; hechos++; pdv = r.pdv || pdv;
          vacios = f.cuantas.ventas || f.cuantas.pagos ? 0 : vacios + 1;
        } catch {
          fallo = true;
          break;
        }
        if (todo && i === tramos.length - 1 && vacios < 2 && tramos.length < MAX_MESES_HISTORIAL) {
          const ini = restarDias(t.desde, 1).slice(0, 8) + '01';
          tramos.push({ desde: ini, hasta: restarDias(t.desde, 1) });
        }
      }
      if (hechos) {
        setAvance({ mes: 'guardando' });
        try {
          const nombre = `POS ${pdv} hasta ${tramos[0].hasta}`;
          await ConciliacionAPI.guardarFuente(bid, suc, 'ventas', acc.ventas, nombre);
          await ConciliacionAPI.guardarFuente(bid, suc, 'pagos', acc.pagos, nombre);
          await ConciliacionAPI.guardarFuente(bid, suc, 'facturas_cc', acc.facturas_cc, nombre);
        } catch {
          fallo = true;
        }
      }
      setAvance(null);
      enCurso.delete(clave);
      setPrincipalListo((n) => n + 1);
      if (hechos) {
        cb.current.onTraido();
        if (nVentas || nCobranzas) cb.current.avisar(`Se trajeron del POS ${nVentas.toLocaleString('es-AR')} venta${nVentas === 1 ? '' : 's'} y ${nCobranzas.toLocaleString('es-AR')} cobranza${nCobranzas === 1 ? '' : 's'}`, 5000);
      }
      if (fallo) cb.current.avisar('No se pudieron traer todas las ventas del POS: se vuelve a intentar la próxima vez que abras Conciliación.', 8000);
    })();
  }, [conMaxi, guardadas, bid, suc, maxi]);

  // El período que se está mirando, entero, otra vez del POS (ver yaRelei). Espera a que termine lo de arriba.
  useEffect(() => {
    if (!conMaxi || !guardadas || !periodo?.desde || !periodo?.hasta) return;
    const clave = `${bid}:${suc}`;
    if (!yaTraido.has(clave) || enCurso.has(clave)) return;
    const k = `${clave}:${periodo.desde}:${periodo.hasta}`;
    if (yaRelei.has(k)) return;
    yaRelei.add(k);
    const hoy = hoyISO();
    const tope = maxi.datos_hasta && maxi.datos_hasta < hoy ? maxi.datos_hasta : hoy;
    const desde = periodo.desde, hasta = periodo.hasta < tope ? periodo.hasta : tope;
    if (desde > hasta) return;
    (async () => {
      let acc = { ventas: guardadas.ventas || [], pagos: guardadas.pagos || [], facturas_cc: guardadas.facturas_cc || [] };
      try {
        for (const t of tramosPorMes(desde, hasta)) {
          const r = await ConciliacionAPI.maxiTraer(bid, suc, t.desde, t.hasta);
          const f = fuentesDesdeMaxi(r, acc, t.desde, t.hasta);
          acc = { ventas: f.ventas, pagos: f.pagos, facturas_cc: f.facturas_cc };
        }
      } catch {
        yaRelei.delete(k); // la próxima vez que se abra, se vuelve a intentar
        return;
      }
      const cambio = ['ventas', 'pagos', 'facturas_cc'].filter((t) => ordenado(guardadas[t], desde, hasta) !== ordenado(acc[t], desde, hasta));
      if (!cambio.length) return; // el POS dice lo mismo: no se guarda ni se rearma nada
      try {
        const nombre = `POS (releído ${desde} al ${hasta})`;
        for (const t of cambio) await ConciliacionAPI.guardarFuente(bid, suc, t, acc[t], nombre);
      } catch {
        yaRelei.delete(k);
        return;
      }
      cb.current.onTraido();
      cb.current.avisar('Se actualizó el período con los cambios que se hicieron en el POS', 5000);
    })();
  }, [conMaxi, guardadas, bid, suc, maxi, periodo?.desde, periodo?.hasta, principalListo]);

  const linea = { maxWidth: ANCHO_CONC, margin: '10px auto 0', padding: '0 22px', fontSize: 13, color: '#5b6577', display: 'flex', gap: 16, flexWrap: 'wrap' };
  const avisos = [];
  if (avance) avisos.push(<span key="t">{avance.mes === 'guardando' ? 'Guardando las ventas del POS…' : <>Trayendo las ventas del POS · <b style={{ color: '#15213E' }}>{avance.mes}</b>…</>}</span>);
  if (!enTarjeta && maxi && !conMaxi) avisos.push(<span key="p">Este negocio no está integrado con tu POS.</span>);
  if (!enTarjeta && mp && !mp.conectado) avisos.push(<span key="m">Mercado Pago sin conectar{sucNombre ? ` en ${sucNombre}` : ''} · <RouterLink to="/configuracion?tab=7" style={{ fontWeight: 700 }}>Conectar</RouterLink></span>);
  if (!avisos.length) return null;
  return <div data-tour="conc-traer" style={linea}>{avisos}</div>;
}
