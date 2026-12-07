// src/paginas/Presupuestador.jsx
// Rentabilidad › Presupuestador (Diego 04/12/2026, pendiente #187; diseño de sep-2026 en el Drive:
// Desarrollo › presupuestador). Proyecta el precio de los artículos elegidos 6 meses hacia adelante
// para poder cotizar eventos y pasarle precios a un cliente con meses de anticipación.
//
// Por qué dos índices y no uno (lo que hace distinto a esto de una calculadora de inflación):
//   · ÍNDICE DE PRECIOS  — con cuánto suben los precios de venta.
//   · ÍNDICE DE COSTOS   — con cuánto suben los costos. Por defecto la canasta propia del negocio
//     (su inflación real, no la del INDEC), que es la que ya se mide en Resultados › Panel.
//   Si los dos son el mismo, el costo % queda clavado y no dice nada: por eso la segunda línea de
//   cada mes (el costo % proyectado) SOLO se muestra cuando difieren.
//
// Reglas del diseño que no son obvias:
//   · 6 meses fijos, sin selector de cantidad.
//   · La proyección compone sobre el precio EXACTO y redondea solo la salida de cada columna; si se
//     compusiera sobre el redondeado, a 6 meses se acumula una deriva de varios cientos de pesos.
//   · El redondeo sale de la configuración de la empresa y acá va SIEMPRE hacia arriba: es un precio
//     a futuro que no se va a poder corregir (mismo criterio que el sugerido de Gestión de Artículos).
//   · Fila ámbar = en algún mes proyectado el artículo se pasa de su costo objetivo.
//
// Exportar a PDF (la plantilla con los precios estampados) queda ubicado pero sin acción: es la
// segunda etapa del pendiente y no depende de esta pantalla.
import React, { useEffect, useMemo, useState } from 'react';
import { useBusiness } from '@/context/BusinessContext';
import { useBranch } from '@/hooks/useBranch';
import { BusinessesAPI, PriceConfigAPI } from '@/servicios/apiBusinesses';
import { GestionAPI, sucursalParam } from '@/servicios/apiGestion';
import { canastaMensual, acumulada } from '@/gestion/canasta';
import { getRedondeoConfig } from '@/utils/redondeoUtils';
import { useCelular, EncabezadoPagina, ListaTarjetas } from '@/componentes/base';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';
import SpotlightTour from '@/componentes/SpotlightTour';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', verde: '#1a9c6e', rojo: '#c2410c', ambar: '#B7791F',
  ambarBg: '#FDF6EC', ambarLine: '#EBCFA4',
};
const MESES_PROY = 6;
const NOMBRE_MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

const pesos = (n) => `$ ${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;
const pct = (x, d = 1) => `${(Number(x) * 100).toFixed(d).replace('.', ',')}%`;

/** Hacia arriba al paso configurado (ver cabecera). Sin paso configurado, al peso. */
const redondearArriba = (precio, paso) => {
  const p = Number(precio) || 0; const r = Number(paso) || 0;
  return r > 0 ? Math.ceil(p / r) * r : Math.ceil(p);
};

/** Los 6 meses que siguen al actual, como { etiqueta: 'SEP 26' }. */
function mesesFuturos(desde = new Date()) {
  return Array.from({ length: MESES_PROY }, (_, i) => {
    const d = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth() + 1 + i, 1));
    return { etiqueta: `${NOMBRE_MES[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` };
  });
}

/** Tasa mensual equivalente del acumulado de los últimos n meses de una serie (null si no hay datos). */
function tasaMensual(serie, n) {
  if (!Array.isArray(serie) || !serie.length) return null;
  const hasta = serie.length - 1;
  const acum = acumulada(serie, hasta - (n - 1), hasta);
  if (acum == null) return null;
  const usados = serie.slice(Math.max(0, hasta - (n - 1))).filter((v) => v != null).length;
  return usados > 0 ? (1 + acum) ** (1 / usados) - 1 : null;
}

// Paso a paso de Anthony (guía «presupuestador»): arranca sola mientras el negocio no tiene con qué
// proyectar; si no, se ve desde el chat de Anthony › Guías.
const PASOS_GUIA = [
  { k: 'pres-titulo', t: <>El <b>Presupuestador</b> toma el precio que tenés hoy y lo proyecta 6 meses. Sirve para cotizar un evento de marzo sin quedar corto, y para pasarle precios a un cliente con anticipación.</> },
  { k: 'pres-rubro', t: <>Elegí el <b>rubro</b> que vas a presupuestar. Con «Todos» ves la carta entera.</> },
  { k: 'pres-precios', t: <>El <b>índice de precios</b> es con cuánto suben tus precios de venta cada mes. «Tu canasta» es tu inflación real, la que se mide con tus propias compras y sueldos; también podés usar el IPC del INDEC o escribir el porcentaje a mano.</> },
  { k: 'pres-costos', t: <>El <b>índice de costos</b> es con cuánto suben tus costos. Si elegís uno distinto al de precios, debajo de cada precio aparece el <b>costo %</b> proyectado: ahí ves si el precio que vas a cotizar te sigue rindiendo o te come el margen.</> },
  { k: 'pres-exportar', t: <>Pronto vas a poder <b>exportar</b> el menú en PDF con los precios del mes que elijas, listo para mandárselo al cliente.</> },
];
function GuiaPresupuestador({ activo, sinDatos }) {
  const pasosHeader = usePasosHeader();
  const sector = useSectorGuia('presupuestador');
  const presentes = usePasosPresentes(PASOS_GUIA, 'presupuestador');
  const todos = presentes.concat(pasosHeader).filter((p) => !sector || p.s === sector);
  const rec = useRecorrido('presupuestador', todos.length, activo && presentes.length > 0, { sinDatos });
  const paso = todos[rec.paso - 1];
  if (!rec.visible || !paso) return null;
  return <SpotlightTour key={paso.k} targetRef={paso.ref} pose={rec.paso === 1 ? 'presenta' : 'senala'}
    placement="bottom" text={paso.t} {...rec.props(rec.paso)} />;
}

export default function Presupuestador() {
  const celular = useCelular();
  const { activeBusinessId } = useBusiness() || {};
  const { activeBranchFilter } = useBranch() || {};
  const bizId = Number(activeBusinessId) || null;

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [articulos, setArticulos] = useState([]);
  const [objetivos, setObjetivos] = useState({ art: {}, rubro: {}, agr: {} });
  const [canasta, setCanasta] = useState(null);
  const [ipc, setIpc] = useState(null);

  const [grupo, setGrupo] = useState('');          // '' = todos
  const [idxPrecios, setIdxPrecios] = useState('canasta');  // canasta | ipc | manual
  const [idxCostos, setIdxCostos] = useState('canasta');
  const [manualPct, setManualPct] = useState('2,0');
  // La carta entera puede ser de cientos de artículos: se muestra de a tandas, como en Clientes.
  const [mostrar, setMostrar] = useState(50);

  const paso = useMemo(() => getRedondeoConfig(bizId)?.valor ?? null, [bizId]);
  const meses = useMemo(() => mesesFuturos(), []);
  // Dependencia del efecto: el parámetro de sucursal, que es un valor suelto. Si se dependiera del
  // objeto activeBranchFilter, cada render del contexto traería uno nuevo y el efecto no pararía.
  const suc = sucursalParam(activeBranchFilter);

  useEffect(() => {
    if (!bizId) return;
    let vivo = true;
    setCargando(true); setError(null);
    const hoy = new Date();
    Promise.allSettled([
      BusinessesAPI.articlesFromDB(bizId),
      PriceConfigAPI.getAll(bizId),
      GestionAPI.canasta({ anio: hoy.getFullYear(), mes: hoy.getMonth() + 1, sucursal: suc }),
      GestionAPI.ipc(),
    ]).then(([arts, cfg, can, ip]) => {
      if (!vivo) return;
      if (arts.status !== 'fulfilled') { setError('No se pudieron traer los artículos.'); setCargando(false); return; }
      setArticulos(Array.isArray(arts.value?.items) ? arts.value.items : []);
      const c = cfg.status === 'fulfilled' ? (cfg.value?.data ?? cfg.value ?? {}) : {};
      setObjetivos({ art: c.byArticle ?? {}, rubro: c.byRubro ?? {}, agr: c.byAgrupacion ?? {} });
      setCanasta(can.status === 'fulfilled' ? (can.value?.data ?? can.value ?? null) : null);
      setIpc(ip.status === 'fulfilled' ? (ip.value?.data ?? ip.value ?? null) : null);
      setCargando(false);
    });
    return () => { vivo = false; };
  }, [bizId, suc]);

  // ── Tasas mensuales de cada índice ────────────────────────────────────────
  const tasas = useMemo(() => {
    const serieCanasta = canasta?.componentes?.length
      ? canastaMensual(canasta.componentes, canasta.meses?.length ?? 0) : null;
    const serieIpc = ipc?.disponible ? ipc.meses.map((m) => m.v) : null;
    return {
      canasta: serieCanasta ? tasaMensual(serieCanasta, 3) : null,
      ipc: serieIpc ? tasaMensual(serieIpc, 3) : null,
      manual: (Number(String(manualPct).replace(',', '.')) || 0) / 100,
    };
  }, [canasta, ipc, manualPct]);

  const rPrecios = tasas[idxPrecios];
  const rCostos = tasas[idxCostos];
  const muestraCostoPct = rPrecios != null && rCostos != null && Math.abs(rPrecios - rCostos) > 1e-9;

  // ── Artículos de la agrupación/rubro elegido, con su objetivo ─────────────
  const grupos = useMemo(() => {
    const s = new Set();
    for (const a of articulos) if (a.categoria) s.add(String(a.categoria));
    return [...s].sort((x, y) => x.localeCompare(y, 'es'));
  }, [articulos]);

  const filas = useMemo(() => {
    const objDe = (a) => {
      const o = objetivos.art[String(a.id)]?.objetivo
        ?? objetivos.rubro[String(a.categoria)]?.objetivo
        ?? objetivos.agr[String(a.subrubro)]?.objetivo;
      return o != null ? Number(o) : null;
    };
    return articulos
      .filter((a) => (!grupo || String(a.categoria) === grupo) && Number(a.precio) > 0)
      .map((a) => {
        const precio = Number(a.precio) || 0;
        const costo = Number(a.costo) || 0;
        const objetivo = objDe(a);
        let fp = 1, fc = 1;
        const proy = meses.map(() => {
          fp *= 1 + (rPrecios ?? 0);
          fc *= 1 + (rCostos ?? 0);
          const p = redondearArriba(precio * fp, paso);
          const c = costo * fc;
          return { precio: p, costoPct: p > 0 && costo > 0 ? c / p : null };
        });
        const excede = objetivo != null && proy.some((m) => m.costoPct != null && m.costoPct * 100 > objetivo + 0.05);
        return { id: a.id, nombre: a.nombre, rubro: a.categoria, precio, costo, objetivo, proy, excede };
      })
      .sort((a, b) => String(a.rubro ?? '').localeCompare(String(b.rubro ?? ''), 'es')
        || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  }, [articulos, objetivos, grupo, meses, rPrecios, rCostos, paso]);

  const conObjetivo = filas.filter((f) => f.excede).length;
  const visibles = filas.slice(0, mostrar);
  const faltan = filas.length - visibles.length;
  useEffect(() => { setMostrar(50); }, [grupo]);
  const verMas = (
    <button type="button" onClick={() => setMostrar((m) => m + 200)} style={{
      height: 44, padding: '0 18px', borderRadius: 9, border: `1.5px solid ${T.line}`, background: '#fff',
      color: T.celesteDeep, fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
    }}>Ver {Math.min(200, faltan).toLocaleString('es-AR')} más · quedan {faltan.toLocaleString('es-AR')}</button>
  );

  // ── Controles ─────────────────────────────────────────────────────────────
  const sel = (valor, alCambiar, opciones, etiqueta) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
      <span style={{ fontSize: 10.5, letterSpacing: '.07em', color: T.txt3, fontWeight: 600 }}>{etiqueta}</span>
      <select
        value={valor} onChange={(e) => alCambiar(e.target.value)}
        style={{
          height: celular ? 44 : 40, borderRadius: 9, border: `1.5px solid ${T.line}`, background: '#fff',
          padding: '0 10px', fontSize: 14, color: T.txt, fontFamily: 'inherit', minWidth: 0,
        }}
      >
        {opciones.map(([v, l, off]) => <option key={v} value={v} disabled={off}>{l}</option>)}
      </select>
    </label>
  );

  const opcionesIndice = [
    ['canasta', tasas.canasta != null ? `Tu canasta · ${pct(tasas.canasta)} por mes` : 'Tu canasta · sin datos', tasas.canasta == null],
    ['ipc', tasas.ipc != null ? `IPC INDEC · ${pct(tasas.ipc)} por mes` : 'IPC INDEC · sin datos', tasas.ipc == null],
    ['manual', 'A mano', false],
  ];

  const exportar = (
    <button
      type="button" disabled title="Próximo"
      style={{
        height: celular ? 44 : 40, padding: '0 18px', borderRadius: 9, border: `1.5px solid ${T.line}`,
        background: '#fff', color: T.txt3, fontFamily: "'Sora', sans-serif", fontWeight: 700,
        fontSize: 13.5, cursor: 'not-allowed', whiteSpace: 'nowrap',
      }}
    >
      EXPORTAR PDF · Próximo
    </button>
  );
  const exportarConTour = <span data-tour="pres-exportar">{exportar}</span>;

  // ── Estados sin datos ─────────────────────────────────────────────────────
  if (!bizId) return <div style={{ padding: 24, color: T.txt2 }}>Elegí un negocio para ver el presupuestador.</div>;

  const aviso = (titulo, texto) => (
    <div style={{
      border: `1.5px solid ${T.line}`, borderRadius: 12, background: '#fff', padding: 22, color: T.txt2,
      fontSize: 13.5, lineHeight: 1.5, maxWidth: 620,
    }}>
      <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 15, color: T.txt, marginBottom: 6 }}>{titulo}</div>
      {texto}
    </div>
  );

  return (
    <div style={{ padding: celular ? '16px 12px 40px' : '22px 24px 48px', color: T.txt }}>
      <EncabezadoPagina
        estiloTitulo={{ scrollMarginTop: 80 }}
        titulo={<span data-tour="pres-titulo">Presupuestador</span>}
        bajada="El precio de cada artículo proyectado 6 meses, para cotizar eventos y pasarle precios a un cliente con anticipación."
        acciones={celular ? null : exportarConTour}
      />

      <div style={{
        display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 16,
      }}>
        <span data-tour="pres-rubro">{sel(grupo, setGrupo, [['', `Todos los rubros${grupos.length ? ` · ${grupos.length}` : ''}`], ...grupos.map((g) => [g, g])], 'RUBRO')}</span>
        <span data-tour="pres-precios">{sel(idxPrecios, setIdxPrecios, opcionesIndice, 'ÍNDICE DE PRECIOS')}</span>
        <span data-tour="pres-costos">{sel(idxCostos, setIdxCostos, opcionesIndice, 'ÍNDICE DE COSTOS')}</span>
        {(idxPrecios === 'manual' || idxCostos === 'manual') && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span style={{ fontSize: 10.5, letterSpacing: '.07em', color: T.txt3, fontWeight: 600 }}>% POR MES</span>
            <input
              value={manualPct} onChange={(e) => setManualPct(e.target.value)} inputMode="decimal"
              style={{ height: celular ? 44 : 40, width: 90, borderRadius: 9, border: `1.5px solid ${T.line}`, padding: '0 10px', fontSize: 14, fontFamily: 'inherit' }}
            />
          </label>
        )}
        {celular && exportarConTour}
      </div>

      {cargando && <div style={{ color: T.txt2, fontSize: 14 }}>Cargando…</div>}
      {!cargando && error && aviso('No se pudo armar la proyección', error)}

      {!cargando && !error && !articulos.length && aviso(
        'Todavía no hay artículos con precio',
        'El presupuestador proyecta los precios que ya tenés cargados. Cargá tu carta en Recetas › Menú y volvé: acá vas a ver cada artículo con su precio mes a mes.',
      )}

      {!cargando && !error && !!articulos.length && rPrecios == null && aviso(
        'Falta elegir con qué proyectar',
        'Tu canasta se mide con los gastos de los últimos meses y todavía no hay suficientes. Mientras tanto podés usar el IPC del INDEC o poner el porcentaje a mano, arriba.',
      )}

      {!cargando && !error && !!filas.length && rPrecios != null && (
        <>
          {conObjetivo > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 13,
              color: T.ambar, background: T.ambarBg, border: `1px solid ${T.ambarLine}`,
              borderRadius: 8, padding: '8px 12px', maxWidth: 'fit-content',
            }}>
              <span style={{ fontWeight: 700 }}>▲</span>
              {conObjetivo === 1 ? '1 artículo se pasa' : `${conObjetivo} artículos se pasan`} de su objetivo en algún mes proyectado.
            </div>
          )}

          {celular ? (
            <ListaTarjetas
              filas={visibles}
              clave={(f) => f.id}
              titulo={(f) => f.nombre}
              subtitulo={(f) => f.rubro || ''}
              marca={(f) => (f.excede ? <span style={{ color: T.ambar, fontSize: 11.5, fontWeight: 700 }}>▲ objetivo</span> : null)}
              datos={[
                { l: 'Hoy', v: (f) => pesos(f.precio) },
                { l: meses[0].etiqueta, v: (f) => pesos(f.proy[0].precio) },
                { l: meses[MESES_PROY - 1].etiqueta, v: (f) => pesos(f.proy[MESES_PROY - 1].precio) },
                ...meses.slice(1, MESES_PROY - 1).map((m, i) => ({ l: m.etiqueta, v: (f) => pesos(f.proy[i + 1].precio) })),
                { l: 'Costo hoy', v: (f) => (f.costo > 0 ? pesos(f.costo) : '—') },
                { l: 'Objetivo', v: (f) => (f.objetivo != null ? `${f.objetivo}%` : '—') },
              ]}
              pie={faltan > 0 ? <div style={{ padding: 4, textAlign: 'center' }}>{verMas}</div> : null}
              vacio="No hay artículos con precio en este rubro."
            />
          ) : (
            <div style={{ overflowX: 'auto', border: `1.5px solid ${T.line}`, borderRadius: 12, background: '#fff' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}>
                <thead>
                  <tr>
                    <th style={th(true)}>Artículo</th>
                    <th style={th()}>Costo</th>
                    <th style={th()}>Precio hoy</th>
                    {meses.map((m) => (
                      <th key={m.etiqueta} style={{ ...th(), textAlign: 'center' }}>
                        <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700 }}>{m.etiqueta}</div>
                        <div style={{ fontSize: 10.5, color: T.txt3, fontWeight: 500, marginTop: 2 }}>
                          +{pct(rPrecios)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((f) => (
                    <tr key={f.id} style={{ background: f.excede ? T.ambarBg : undefined }}>
                      <td style={{ ...td(true), minWidth: 220 }}>
                        <div style={{ fontWeight: 600 }}>{f.nombre}</div>
                        <div style={{ fontSize: 11.5, color: T.txt3, marginTop: 2 }}>
                          {f.rubro || '—'}{f.objetivo != null ? ` · obj. ${f.objetivo}%` : ''}
                        </div>
                      </td>
                      <td style={td()}>{f.costo > 0 ? pesos(f.costo) : '—'}</td>
                      <td style={{ ...td(), fontWeight: 600 }}>{pesos(f.precio)}</td>
                      {f.proy.map((m, i) => (
                        <td key={i} style={{ ...td(), textAlign: 'center' }}>
                          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 14.5 }}>{pesos(m.precio)}</div>
                          {muestraCostoPct && m.costoPct != null && (
                            <div style={{
                              fontSize: 11.5, marginTop: 2, fontWeight: 600,
                              color: f.objetivo != null && m.costoPct * 100 > f.objetivo + 0.05 ? T.rojo : T.verde,
                            }}>
                              {pct(m.costoPct)}
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {faltan > 0 && <div style={{ padding: 12, textAlign: 'center', borderTop: `1px solid ${T.line2}` }}>{verMas}</div>}
            </div>
          )}

          <div style={{ marginTop: 12, fontSize: 11.5, color: T.txt3, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <span>Precios redondeados {paso > 0 ? `a $${paso} hacia arriba` : 'al peso'}, según la configuración de la empresa.</span>
            {muestraCostoPct
              ? <span>La segunda línea es el <b>costo % proyectado</b>: aparece porque el índice de costos difiere del de precios.</span>
              : <span>Elegí un índice de costos distinto al de precios para ver el costo % proyectado.</span>}
          </div>
        </>
      )}

      <GuiaPresupuestador activo={!cargando && !error} sinDatos={!cargando && (!articulos.length || rPrecios == null)} />
    </div>
  );
}

const th = (izq = false) => ({
  textAlign: izq ? 'left' : 'right', padding: '10px 12px', fontSize: 12.5, color: T.txt2,
  fontWeight: 700, borderBottom: `1.5px solid ${T.line}`, whiteSpace: 'nowrap',
});
const td = (izq = false) => ({
  textAlign: izq ? 'left' : 'right', padding: '10px 12px', fontSize: 14,
  borderBottom: `1px solid ${T.line2}`, whiteSpace: 'nowrap',
});
