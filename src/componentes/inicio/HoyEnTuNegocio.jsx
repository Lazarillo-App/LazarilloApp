import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { http } from '@/servicios/apiBusinesses';
import SpotlightTour from '@/componentes/SpotlightTour';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';

// «Hoy en tu negocio» (Inicio, pendiente #168 — Diego 30/11/2026). Avisos que salen de datos reales
// y dicen de dónde salen. El cálculo vive en el servidor (services/hoyEnTuNegocio.js del back).
// Esta tanda: cambios de precio de insumos de recetas y cargas para revisar.

const C = {
  tinta: '#15213E', white: '#ffffff', cel: '#5BC2EA', celP: '#2492C8',
  line2: 'rgba(21,33,62,.16)', txt2: '#5b6577', txt3: '#8a93a3',
  sube: '#c2410c', subeBg: '#fb923c1f', baja: '#1a7f5a', bajaBg: '#34d3991f',
  rev: '#92400e', revBg: '#fbbf2426', revBorde: '#f59e0b66',
};
const SORA = "'Sora',sans-serif";
const NB = ' ';

const pesos = (n, dec = 0) => `$${NB}${Number(n).toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
const fecha = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const UNIDAD = { k: 'el kilo', kg: 'el kilo', l: 'el litro', lt: 'el litro', u: 'la unidad', un: 'la unidad' };
const porUnidad = (u) => UNIDAD[String(u || '').trim().toLowerCase()] || (u ? `por ${String(u).toLowerCase()}` : '');
const cant = (n) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 });

export function useHoyEnTuNegocio(businessId) {
  return useQuery({
    queryKey: ['hoy-en-tu-negocio', businessId],
    queryFn: () => http(`/businesses/${businessId}/hoy`, { withBusinessId: false }),
    enabled: !!businessId,
    staleTime: 10 * 60 * 1000,
    keepPreviousData: true,
    retry: 1,
  });
}

function Titulo({ children }) {
  return <div style={{ fontFamily: SORA, fontWeight: 700, fontSize: 11, letterSpacing: '.8px', textTransform: 'uppercase', color: C.txt3, margin: '0 2px 6px' }}>{children}</div>;
}

function Caja({ children, borde = C.line2, fondo = C.white }) {
  return <div style={{ background: fondo, border: `1px solid ${borde}`, borderRadius: 14, overflow: 'hidden' }}>{children}</div>;
}

function Fila({ primera, children }) {
  return <div style={{ padding: '11px 14px', borderTop: primera ? 'none' : `1px solid ${C.line2}`, minHeight: 44, boxSizing: 'border-box' }}>{children}</div>;
}

function Cambio({ c, primera }) {
  const sube = c.pct > 0;
  return (
    <Fila primera={primera}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: SORA, fontWeight: 700, fontSize: 13.5, color: C.tinta, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={c.nombre}>{c.nombre}</span>
        <span style={{ fontFamily: SORA, fontWeight: 700, fontSize: 12, color: sube ? C.sube : C.baja, background: sube ? C.subeBg : C.bajaBg, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap' }}>
          {sube ? '▲' : '▼'}{NB}{sube ? '+' : '−'}{Math.abs(c.pct).toLocaleString('es-AR', { maximumFractionDigits: 0 })}%
        </span>
      </div>
      <div style={{ fontSize: 12.5, color: C.txt2, marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>
        <span style={{ whiteSpace: 'nowrap' }}>{pesos(c.antes)} → <b style={{ color: C.tinta }}>{pesos(c.ahora)}</b></span> {porUnidad(c.unidad)}
      </div>
      <div style={{ fontSize: 12, color: C.txt3, marginTop: 2 }}>
        Lo {c.recetas === 1 ? 'usa 1 receta' : `usan ${c.recetas} recetas`}
        {c.top?.length > 0 && <> · {c.top.map((t) => `${t.nombre} (#${t.pos} en ventas)`).join(', ')}</>}
      </div>
    </Fila>
  );
}

function Carga({ c, primera }) {
  return (
    <Fila primera={primera}>
      <div style={{ fontFamily: SORA, fontWeight: 700, fontSize: 13.5, color: C.tinta }}>{c.nombre}</div>
      <div style={{ fontSize: 12.5, color: C.txt2, marginTop: 3, lineHeight: 1.4 }}>
        La misma plata (<b style={{ color: C.tinta, whiteSpace: 'nowrap' }}>{pesos(c.total, 2)}</b>) cargada como {cant(c.cantidades[0])} y como {cant(c.cantidades[1])} el {fecha(c.fechas[0])} y el {fecha(c.fechas[1])}. Revisá la unidad en esas facturas: así el precio por unidad sale mal{c.recetas > 0 ? `, y con él el costo de ${c.recetas === 1 ? '1 receta' : `${c.recetas} recetas`}` : ''}.
      </div>
    </Fila>
  );
}

// Sin compras o sin recetas: ejemplo atenuado que no se guarda, con el primer paso real.
function Vacio({ base }) {
  const ej = [
    { nombre: 'Tomate', pct: 42, antes: 2716, ahora: 3854, unidad: 'K', recetas: 12, top: [{ nombre: 'Milanesa napolitana', pos: 1 }] },
    { nombre: 'Limón', pct: 18, antes: 1352, ahora: 1591, unidad: 'K', recetas: 14, top: [] },
  ];
  const paso = base?.recetas > 0
    ? `Ya tenés ${base.recetas} recetas. Cuando entren tus compras, acá vas a ver qué insumo cambió de precio.`
    : 'Cuando cargues tus recetas y entren tus compras, acá vas a ver qué insumo cambió de precio y qué carga conviene revisar.';
  return (
    <>
      <div data-tour="hoy-cambios" style={{ opacity: 0.45, pointerEvents: 'none' }} aria-hidden>
        <Titulo>Cambios de precio · ejemplo</Titulo>
        <Caja>{ej.map((c, i) => <Cambio key={c.nombre} c={c} primera={i === 0} />)}</Caja>
      </div>
      <div style={{ fontSize: 12.5, color: C.tinta, background: '#5BC2EA14', border: '1px solid #5BC2EA3a', borderRadius: 12, padding: '10px 12px', lineHeight: 1.45 }}>{paso}</div>
    </>
  );
}


// Paso a paso de Anthony (guía «hoy_negocio»): arranca sola mientras el negocio no tiene compras o
// recetas; si no, se ve desde el chat de Anthony › Guías.
const PASOS_GUIA = [
  { k: 'hoy-titulo', t: <><b>Hoy en tu negocio</b> te cuenta lo que cambió en tus compras. Cada aviso sale de tus facturas y de tus recetas, nunca de un promedio de afuera.</> },
  { k: 'hoy-revisar', t: <>En <b>Para revisar</b> aparecen las cargas raras: la misma plata cargada con cantidades distintas. Corregí la unidad en esa factura y el costo de tus recetas vuelve a estar bien.</> },
  { k: 'hoy-cambios', t: <>En <b>Cambios de precio</b> ves qué insumo de tus recetas subió o bajó 10% o más, cuántas recetas lo usan y si toca algún plato de tu Top 20 en ventas.</> },
  { k: 'hoy-fuente', t: <>Abajo siempre dice <b>de dónde sale</b> el número: el precio del medio de tus compras de las últimas 3 semanas contra las 6 anteriores. Así un pico de un día no te asusta.</> },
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

export default function HoyEnTuNegocio({ businessId, celular, style }) {
  const { data, isLoading, isError } = useHoyEnTuNegocio(businessId);
  // En el celular se ven 3 cambios y el resto con «Ver más», para no empujar los módulos muy abajo.
  const [todos, setTodos] = React.useState(false);
  if (!businessId || isError) return null;

  const cambios = data?.cambios || [];
  const cargas = data?.cargas || [];
  const base = data?.base;
  const sinDatos = data && (!base?.compras || !base?.recetas);
  const regla = data?.regla;

  return (
    <aside style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: celular ? 16 : 0, minWidth: 0, ...style }} data-guia="hoy-en-tu-negocio">
      <h2 data-tour="hoy-titulo" style={{ fontFamily: SORA, fontWeight: 800, fontSize: 16, color: C.tinta, margin: 0, letterSpacing: '-0.2px' }}>Hoy en tu negocio</h2>
      <GuiaHoy activo={!!data} sinDatos={!!sinDatos} clave={`${!!sinDatos}:${cargas.length}:${cambios.length}`} />

      {isLoading && !data && <Caja><Fila primera><span style={{ fontSize: 12.5, color: C.txt3 }}>Mirando tus compras…</span></Fila></Caja>}

      {sinDatos && <Vacio base={base} />}

      {data && !sinDatos && cargas.length > 0 && (
        <div data-tour="hoy-revisar">
          <Titulo>Para revisar</Titulo>
          <Caja borde={C.revBorde} fondo="#fffbeb">{cargas.map((c, i) => <Carga key={c.insumoId} c={c} primera={i === 0} />)}</Caja>
        </div>
      )}

      {data && !sinDatos && cambios.length > 0 && (
        <div data-tour="hoy-cambios">
          <Titulo>Cambios de precio</Titulo>
          <Caja>
            {(celular && !todos ? cambios.slice(0, 3) : cambios).map((c, i) => <Cambio key={c.insumoId} c={c} primera={i === 0} />)}
            {celular && !todos && cambios.length > 3 && (
              <button type="button" onClick={() => setTodos(true)}
                style={{ width: '100%', minHeight: 44, border: 'none', borderTop: `1px solid ${C.line2}`, background: C.white, color: C.celP, fontFamily: SORA, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                Ver {cambios.length - 3} más
              </button>
            )}
          </Caja>
        </div>
      )}

      {data && !sinDatos && cambios.length === 0 && cargas.length === 0 && (
        <Caja><Fila primera><span style={{ fontSize: 12.5, color: C.txt2 }}>Todo en orden: ningún insumo de tus recetas cambió {regla?.umbralPct ?? 10}% o más en las últimas 3 semanas.</span></Fila></Caja>
      )}

      {data && !sinDatos && regla && (
        <div data-tour="hoy-fuente" style={{ fontSize: 11.5, color: C.txt3, lineHeight: 1.4, padding: '0 2px' }}>
          Según tus compras: el precio del medio de las últimas 3 semanas contra el de las 6 anteriores, con impuestos y al menos {regla.minCompras} compras de cada lado.
        </div>
      )}
    </aside>
  );
}
