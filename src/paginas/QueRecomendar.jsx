// src/paginas/QueRecomendar.jsx — Operación › «Qué recomendar» (Diego 15/12/2026)
//
// Estrategia de venta del negocio: qué conviene ofrecer en la mesa y mostrar en las redes.
// Diego: «esto aplica para mozos también, es estrategia de venta del restaurante, no solo para
// marketing». Los platos nuevos no entran.
//
// Cada plato cae en un cuadrante según lo que se vende y lo que deja POR PERSONA (ingeniería de menú),
// contra los de su tipo (principales, para compartir, picoteo…; bebidas y tragos por rubro, Diego 15/12): Recomendá (deja mucho, se pide poco), Estrellas (se pide y deja), Salen solos (se
// pide pero deja poco) y No ofrecer. En el salón y las redes se muestran solo dos grupos, Estrellas
// primero y después Recomendá (Diego 16/12/2026): los otros dos son para quien gestiona el menú. El cálculo vive en el servidor (services/queRecomendar.js del
// back). El Staff (mozos, CM) ve los cuadrantes y los ingredientes; nunca precios ni costos (el
// servidor ni se los manda). Dueño y admin ven además la matriz y cuánto deja cada plato.
// Nada atado a un POS: ventas, artículos y recetas que ya están en Lazarillo. Solo lectura.
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useBusiness } from '@/context/BusinessContext';
import { http } from '@/servicios/apiBusinesses';
import { useCelular, EncabezadoPagina } from '@/componentes/base';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';
import SpotlightTour from '@/componentes/SpotlightTour';
import ConfigSector, { EVENTO_CONFIG_SECTOR } from '@/componentes/base/ConfigSector';
import RepartoMail from '@/componentes/recomendar/RepartoMail';

// La receta se abre al tocar un plato; el modal es pesado, se carga recién cuando hace falta.
const RecetaModal = lazy(() => import('@/componentes/RecetaModal'));

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', verde: '#1a9c6e', verdeBg: '#E7F6EF',
  gris: '#8a93a3', grisBg: '#F2F4F7', fondo: '#F6F8FB',
};

// Orden de las tarjetas: primero lo que hay que hacer (recomendar), después lo que ya funciona.
export const CUADRANTES = [
  { id: 'empujar', titulo: 'Recomendá', que: 'Dejan mucho y se piden poco: ofrecelos primero y mostralos en las redes.', color: T.celesteDeep, fondo: T.celesteBg },
  { id: 'estrella', titulo: 'Estrellas', que: 'Se piden y dejan: son la cara del lugar. Que nunca falten en la mesa ni en las redes.', color: T.verde, fondo: T.verdeBg },
  { id: 'no_gastar', titulo: 'Salen solos', que: 'Se piden mucho pero dejan poco: no hace falta empujarlos.', color: T.txt2, fondo: T.grisBg },
  { id: 'no_mostrar', titulo: 'No ofrecer', que: 'Ni se piden ni dejan: mejor no ofrecerlos ni mostrarlos.', color: T.gris, fondo: '#fff' },
];
const DE = Object.fromEntries(CUADRANTES.map((c) => [c.id, c]));
// Lo que se ofrece en la mesa y se muestra en las redes: Estrellas primero (Diego 16/12/2026).
const EN_EL_SALON = ['estrella', 'empujar'].map((id) => DE[id]);
const VISIBLES = 6;

const plata = (v) => {
  const n = Number(v) || 0;
  const s = n < 0 ? '−' : '';
  const a = Math.abs(n);
  if (a >= 1e6) return `${s}$ ${(a / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e3) return `${s}$ ${Math.round(a / 1e3).toLocaleString('es-AR')} mil`;
  return `${s}$ ${Math.round(a).toLocaleString('es-AR')}`;
};
const unidades = (n) => `${Number(n).toLocaleString('es-AR')} ${Number(n) === 1 ? 'vendido' : 'vendidos'}`;
const lindo = (s) => { const t = String(s || '').trim().toLowerCase(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
// Nombre del rubro: el que eligió el dueño tal cual; si no, el del POS (o los juntados) prolijo.
const etiqueta = (r) => (r?.tituloPropio ? r.titulo : String(r?.titulo || r?.nombre || '').split(' + ').map(lindo).join(' + '));
const fecha = (f) => { if (!f) return ''; const p = String(f).slice(0, 10).split('-'); return `${p[2]}/${p[1]}`; };

// Ejemplo para la pantalla vacía (vive solo en el front, nunca se guarda).
const EJEMPLO = {
  conImportes: false,
  rubros: [{
    nombre: 'Comida',
    platos: [
      { articleId: -1, nombre: 'Bondiola braseada', unidades: 18, cuadrante: 'empujar', ingredientes: [] },
      { articleId: -2, nombre: 'Tabla para compartir', unidades: 14, cuadrante: 'empujar', ingredientes: [] },
      { articleId: -3, nombre: 'Milanesa napolitana', unidades: 62, cuadrante: 'estrella', ingredientes: [] },
      { articleId: -4, nombre: 'Hamburguesa doble', unidades: 55, cuadrante: 'estrella', ingredientes: [] },
      { articleId: -5, nombre: 'Papas fritas', unidades: 90, cuadrante: 'no_gastar', ingredientes: [] },
      { articleId: -6, nombre: 'Ensalada de la casa', unidades: 6, cuadrante: 'no_mostrar', ingredientes: [] },
    ],
  }],
};

export function useQueRecomendar(businessId) {
  return useQuery({
    queryKey: ['que-recomendar', businessId],
    queryFn: () => http(`/businesses/${businessId}/que-recomendar`, { withBusinessId: false }),
    enabled: !!businessId,
    staleTime: 30 * 60 * 1000,
    keepPreviousData: true,
    retry: 1,
  });
}

// ── Matriz (solo con importes): unidades → derecha, lo que deja → arriba ────────────────────────
function Matriz({ rubro, titulo, tope = VISIBLES, onAbrir }) {
  // Mejoras (Diego 16/12/2026): el tamaño del punto es la plata que mueve en el mes; con borde, los que
  // salen en el mail; la zona de abajo («para revisar») ocupa menos; tocar un punto abre la receta.
  const W = 900; const H = 340; const L = 44; const R = 12; const TOP = 30; const B = 30;
  const [sobre, setSobre] = useState(null);
  const ps = rubro.platos;
  const maxU = Math.max(...ps.map((p) => p.unidades), rubro.umbralUnidades * 2) * 1.05;
  const dejas = ps.map((p) => p.deja);
  const minD = Math.min(0, ...dejas); const maxD = Math.max(...dejas, rubro.umbralDeja * 2) * 1.08;
  const x = (u) => L + (u / maxU) * (W - L - R);
  // Escala partida: de la línea para arriba (lo que se ofrece) usa el 72 % del alto; abajo, el resto.
  const corte = TOP + (H - TOP - B) * 0.72;
  const y = (d) => (d >= rubro.umbralDeja
    ? TOP + (1 - (d - rubro.umbralDeja) / Math.max(1, maxD - rubro.umbralDeja)) * (corte - TOP)
    : corte + ((rubro.umbralDeja - d) / Math.max(1, rubro.umbralDeja - minD)) * (H - B - corte - 6));
  const ux = x(rubro.umbralUnidades); const uy = corte;
  const maxM = Math.max(1, ...ps.map((p) => Math.abs(p.mueve || 0)));
  const radio = (p) => 3.5 + Math.sqrt(Math.abs(p.mueve || 0) / maxM) * 8;
  // Los que salen: los primeros `tope` de cada lista (el servidor ya los ordena, rotación incluida).
  const salen = new Set();
  for (const id of ['estrella', 'empujar']) ps.filter((q) => q.cuadrante === id && !q.excluido).slice(0, tope).forEach((q) => salen.add(q.articleId));
  // Nombre en los 3 que más mueven de cada lista que sale, sin pisarse.
  const conNombre = new Set(); const puestos = [];
  for (const id of ['empujar', 'estrella']) {
    for (const p of ps.filter((q) => q.cuadrante === id && !q.excluido).slice(0, 3)) {
      const px = x(p.unidades); const py = y(p.deja);
      if (puestos.some(([qx, qy]) => Math.abs(qy - py) < 18 && Math.abs(qx - px) < 190)) continue;
      puestos.push([px, py]); conNombre.add(p.articleId);
    }
  }
  const orden = [...ps].sort((a, b) => (salen.has(a.articleId) ? 1 : 0) - (salen.has(b.articleId) ? 1 : 0) || radio(b) - radio(a));
  const resaltado = ps.find((p) => p.articleId === sobre);
  return (
    <div data-tour="qr-matriz" style={{ border: `1px solid ${T.line}`, borderRadius: 12, background: '#fff', padding: '10px 10px 4px' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Platos de ${titulo || rubro.nombre} según lo que se venden y lo que dejan por persona`} style={{ display: 'block' }}>
        <rect x={ux} y={TOP} width={W - R - ux} height={uy - TOP} fill={T.verdeBg} />
        <rect x={L} y={TOP} width={ux - L} height={uy - TOP} fill={T.celesteBg} />
        <rect x={L} y={uy} width={W - R - L} height={H - B - uy} fill="#F6F7F9" />
        <line x1={ux} y1={TOP} x2={ux} y2={H - B} stroke={T.line} strokeDasharray="4 4" />
        <line x1={L} y1={uy} x2={W - R} y2={uy} stroke={T.line} strokeDasharray="4 4" />
        <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke={T.line} />
        <line x1={L} y1={TOP} x2={L} y2={H - B} stroke={T.line} />
        <text x={L} y={16} fontSize="13" fontWeight="700" fill={T.txt}>{titulo || rubro.nombre}<tspan fontSize="11" fontWeight="400" fill={T.txt3}>   ↑ deja por persona · → se vende</tspan></text>
        <text x={W - R} y={16} fontSize="11" fill={T.txt3} textAnchor="end">Tamaño: plata que mueve en el mes · Con borde: sale en el mail · Tocá un punto para ver la receta</text>
        <text x={L + 8} y={TOP + 16} fontSize="12" fontWeight="700" fill={T.celesteDeep}>Recomendá</text>
        <text x={W - R - 8} y={TOP + 16} fontSize="12" fontWeight="700" fill={T.verde} textAnchor="end">Estrellas</text>
        <text x={W - R - 8} y={H - B - 8} fontSize="11.5" fontWeight="700" fill={T.gris} textAnchor="end">Abajo: dejan poco, para revisar en el menú</text>
        {orden.map((p) => {
          const sale = salen.has(p.articleId);
          return (
            <circle key={p.articleId} cx={x(p.unidades)} cy={y(p.deja)} r={radio(p) + (sobre === p.articleId ? 2 : 0)}
              fill={p.excluido ? '#fff' : DE[p.cuadrante].color} fillOpacity={p.excluido ? 1 : sale ? 0.9 : 0.35}
              stroke={sale ? '#fff' : p.excluido ? T.gris : 'none'} strokeWidth={sale ? 2 : 1.2} strokeDasharray={p.excluido ? '2 2' : undefined}
              style={{ cursor: onAbrir ? 'pointer' : 'default' }}
              onMouseEnter={() => setSobre(p.articleId)} onMouseLeave={() => setSobre(null)} onClick={() => onAbrir?.(p)}>
              <title>{`${lindo(p.nombre)} · ${unidades(p.unidades)} · deja ${plata(p.deja)} por persona${p.comensales > 1 ? ` (rinde para ${p.comensales})` : ''}${p.excluido ? ' · sacado' : sale ? ' · sale en el mail' : ''}`}</title>
            </circle>
          );
        })}
        {ps.filter((p) => conNombre.has(p.articleId) && p.articleId !== sobre).map((p) => (
          <text key={`n${p.articleId}`} x={x(p.unidades) + (x(p.unidades) > W * 0.7 ? -(radio(p) + 5) : radio(p) + 5)} y={y(p.deja) + 4} textAnchor={x(p.unidades) > W * 0.7 ? 'end' : 'start'}
            fontSize="12" fontWeight="600" fill={T.txt} stroke="#fff" strokeWidth="3" paintOrder="stroke" style={{ pointerEvents: 'none' }}>{lindo(p.nombre).slice(0, 26)}</text>
        ))}
        {resaltado && (
          <text x={x(resaltado.unidades) + (x(resaltado.unidades) > W * 0.7 ? -(radio(resaltado) + 7) : radio(resaltado) + 7)} y={y(resaltado.deja) + 4}
            textAnchor={x(resaltado.unidades) > W * 0.7 ? 'end' : 'start'} fontSize="12.5" fontWeight="700" fill={T.txt} stroke="#fff" strokeWidth="3.5" paintOrder="stroke" style={{ pointerEvents: 'none' }}>
            {`${lindo(resaltado.nombre).slice(0, 30)} · ${unidades(resaltado.unidades)} · ${plata(resaltado.deja)}`}
          </text>
        )}
        <text x={(L + W - R) / 2} y={H - 8} fontSize="11" fill={T.txt3} textAnchor="middle">Unidades vendidas →</text>
        <text x={ux} y={H - B + 13} fontSize="10.5" fill={T.txt3} textAnchor="middle">{Math.round(rubro.umbralUnidades)} u</text>
        <text x={L - 4} y={uy + 4} fontSize="10.5" fill={T.txt3} textAnchor="end">{plata(rubro.umbralDeja).replace(' mil', 'k')}</text>
      </svg>
    </div>
  );
}

// − N + del tope: UNO solo por rubro, que vale para Estrellas y Recomendá (Diego 16/12/2026).
function Tope({ valor, onCambiar, celular, empuje = true }) {
  const alto = celular ? 44 : 30;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: empuje ? 'auto' : 0, fontSize: 13, fontWeight: 700, color: T.txt }}>
      Hasta
      <span style={{ display: 'inline-flex', alignItems: 'center', border: `1px solid ${T.line}`, borderRadius: 8, overflow: 'hidden', height: alto, background: '#fff' }}>
        {[-1, 1].map((d, i) => {
          const sig = valor + d;
          const puede = sig >= 1 && sig <= 20;
          const btn = (
            <button key={d} type="button" aria-label={d < 0 ? 'Menos platos' : 'Más platos'} disabled={!puede} onClick={() => onCambiar(sig)} style={{
              width: alto, height: '100%', border: 'none', background: puede ? '#fff' : T.grisBg, color: puede ? T.celesteDeep : T.gris,
              fontSize: 16, fontWeight: 700, cursor: puede ? 'pointer' : 'default', fontFamily: 'inherit', padding: 0,
            }}>{d < 0 ? '−' : '+'}</button>
          );
          return i === 0 ? [btn, <span key="n" style={{ minWidth: 28, textAlign: 'center', fontWeight: 700, color: T.txt, fontVariantNumeric: 'tabular-nums', borderLeft: `1px solid ${T.line}`, borderRight: `1px solid ${T.line}`, lineHeight: `${alto}px` }}>{valor}</span>] : btn;
        })}
      </span>
    </span>
  );
}

// ── Tarjeta de un cuadrante: los platos ordenados por lo que mueven; tocar uno abre sus ingredientes ──
function Tarjeta({ c, platos, conImportes, ejemplo, celular, primera, onSacar, onAbrir, tope = VISIBLES, onTope }) {
  // Se ve igual a como sale en el mail y lo ven los mozos: hasta el tope del rubro (Diego 16/12/2026).
  const vista = platos.slice(0, tope);
  const afuera = platos.length - vista.length;
  return (
    <div data-tour={primera ? 'qr-recomenda' : undefined} style={{ border: `1px solid ${T.line}`, borderRadius: 12, background: '#fff', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '12px 14px 10px', background: c.fondo, borderBottom: `1px solid ${T.line2}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 30 }}>
          <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 15.5, color: c.color }}>{c.titulo}</span>
          <span style={{ fontSize: 12.5, color: T.txt3 }}>{vista.length}</span>
        </div>
        {/* Mismo alto en las dos tarjetas aunque una descripción ocupe un renglón y la otra dos. */}
        <div style={{ fontSize: 12.5, color: T.txt2, marginTop: 3, lineHeight: 1.45, minHeight: celular ? undefined : '2.9em' }}>{c.que}</div>
      </div>
      {platos.length === 0 ? (
        <div style={{ padding: '14px', fontSize: 13, color: T.txt3 }}>Ningún plato de este rubro cae acá.</div>
      ) : (
        <div>
          {vista.map((p) => (
            // Tocar el plato abre su receta; la ✕ lo saca de la lista sin abrir nada (Diego 16/12/2026).
            <div key={p.articleId} style={{ borderTop: `1px solid ${T.line2}`, display: 'flex', alignItems: 'stretch' }}>
              <button type="button" disabled={ejemplo} onClick={() => onAbrir?.(p)} title="Abrir la receta"
                style={{
                  flex: 1, minWidth: 0, minHeight: celular ? 48 : 42, padding: '8px 14px', border: 'none', background: '#fff',
                  display: 'flex', alignItems: 'center', gap: 10, cursor: ejemplo ? 'default' : 'pointer', fontFamily: 'inherit', textAlign: 'left',
                }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, color: T.txt, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lindo(p.nombre)}{p.rota && (
                  <span title="Lugar que rota: en cada envío entra otro de los que quedan afuera" style={{ marginLeft: 6, color: T.celesteDeep, fontWeight: 700 }}>↻</span>
                )}</span>
                <span style={{ fontSize: 12, color: T.txt3, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                  {unidades(p.unidades)}
                  {p.comensales > 1 && <span title={p.comensalesSugerido ? 'Para cuántos rinde, sugerido por el precio: se corrige en la receta' : 'Para cuántos rinde, cargado en la receta'}
                    style={{ fontStyle: p.comensalesSugerido ? 'italic' : 'normal' }}>{` · para ${p.comensales}`}</span>}
                </span>
                {conImportes && (
                  <span title="Lo que deja por persona: precio cobrado menos el costo de la receta, dividido por para cuántos rinde" style={{ fontSize: 12, fontWeight: 700, color: p.deja < 0 ? '#c2410c' : T.txt2, whiteSpace: 'nowrap', minWidth: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {plata(p.deja)}
                  </span>
                )}
              </button>
              {onSacar && (
                <button type="button" onClick={() => onSacar(p)} aria-label={`No recomendar ${lindo(p.nombre)}`} title="No recomendar: sale de la lista y del mail, entra el que sigue"
                  style={{
                    width: celular ? 44 : 38, flexShrink: 0, border: 'none', borderLeft: `1px solid ${T.line2}`, background: '#fff',
                    color: T.txt3, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit',
                  }}>✕</button>
              )}
            </div>
          ))}
          {onTope && !ejemplo && afuera === 0 && vista.length < tope && (
            <div style={{ minHeight: 40, padding: '10px 14px', borderTop: `1px solid ${T.line2}`, fontSize: 12, color: T.txt3, display: 'flex', alignItems: 'center' }}>
              {vista.length ? `Hay ${vista.length === 1 ? '1 plato' : `${vista.length} platos`} que cumplen: el tope es ${tope}.` : 'Ningún plato cumple todavía.'}
            </div>
          )}
          {afuera > 0 && (
            <div style={{ minHeight: 40, padding: '10px 14px', borderTop: `1px solid ${T.line2}`, fontSize: 12, color: T.txt3, display: 'flex', alignItems: 'center' }}>
              {afuera === 1 ? 'Queda 1 plato afuera' : `Quedan ${afuera} platos afuera`}{onTope ? ': subí el tope con +' : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const PASOS_GUIA = [
  { k: 'qr-titulo', t: <><b>Qué recomendar</b> te dice qué conviene ofrecer en la mesa y mostrar en las redes. Cruza lo que se vende de cada plato con lo que deja por persona, en los últimos 30 días. Lo pueden ver los mozos y quien arma el contenido, sin precios ni costos.</> },
  { k: 'qr-rubros', t: <>Cada plato se compara con los de su <b>tipo</b>: principales con principales, platos para compartir entre sí, picoteos entre sí; bebidas y tragos por rubro. Elegilo acá.</> },
  { k: 'qr-matriz', t: <>Cada punto es un plato: más a la derecha, más se vende; más arriba, más deja por persona (un plato para 3 se divide por 3). Las líneas cortan en el plato del medio del rubro: la mitad vende más y la otra mitad, menos. Pasá el mouse por un punto para ver cuánto deja.</> },
  { k: 'qr-recomenda', t: <><b>Estrellas</b> son la cara del lugar: se piden y dejan. <b>Recomendá</b> es lo que más suma empujar: dejan mucho y se piden poco. Tocá un plato para abrir su receta. Con la <b>✕</b> lo sacás de la lista y entra el que sigue.</> },
  { k: 'qr-tope', t: <>Lo que ves es lo que sale en el <b>mail</b> y lo que ven los mozos. Con <b>− / +</b> elegís cuántos platos salen por grupo en este rubro, y con <b>No recomendar este rubro</b> lo sacás. <b>✉ Mail y prueba</b> abre el reparto.</> },
];
function GuiaPaso({ activo, sinDatos }) {
  const pasosHeader = usePasosHeader();
  const sector = useSectorGuia('que_recomendar');
  const presentes = usePasosPresentes(PASOS_GUIA, 'que_recomendar', true);
  const todos = presentes.concat(pasosHeader).filter((p) => !sector || p.s === sector);
  const rec = useRecorrido('que_recomendar', todos.length, activo && presentes.length > 0, { sinDatos });
  const paso = todos[rec.paso - 1];
  if (!rec.visible || !paso) return null;
  return <SpotlightTour key={paso.k} targetRef={paso.ref} pose={rec.paso === 1 ? 'presenta' : 'senala'}
    placement="bottom" text={paso.t} {...rec.props(rec.paso)} />;
}

const CLAVE_RUBRO = 'lz_que_recomendar_rubro';
const leerRubro = () => { try { return localStorage.getItem(CLAVE_RUBRO) || ''; } catch { return ''; } };
const guardarRubro = (v) => { try { localStorage.setItem(CLAVE_RUBRO, v); } catch { /* sin storage */ } };

export default function QueRecomendar() {
  const celular = useCelular();
  const navigate = useNavigate();
  const { activeBusinessId, active } = useBusiness() || {};
  const bizId = Number(activeBusinessId) || null;
  const { data, isLoading, isError } = useQueRecomendar(bizId);
  const [rubroElegido, setRubroElegido] = useState(leerRubro);

  const vacio = !isLoading && !isError && data && !(data.rubros || []).length;
  const datos = vacio ? EJEMPLO : data;
  const rubros = datos?.rubros || [];
  const rubro = rubros.find((r) => r.nombre === rubroElegido) || rubros[0] || null;
  useEffect(() => { if (rubro && rubro.nombre !== rubroElegido && !vacio) setRubroElegido(rubro.nombre); }, [rubro, rubroElegido, vacio]);
  const elegir = (n) => { setRubroElegido(n); guardarRubro(n); };

  // «Este no»: se ve al instante (el cache cambia antes que el servidor) y se corrige solo si falla.
  const qc = useQueryClient();
  const marcar = (articleId, excluido) => qc.setQueryData(['que-recomendar', bizId], (v) => (v ? {
    ...v, rubros: v.rubros.map((r) => ({ ...r, platos: r.platos.map((p) => (p.articleId === articleId ? { ...p, excluido } : p)) })),
  } : v));
  const cambiarSacado = async (p, sacar) => {
    marcar(p.articleId, sacar);
    try {
      await http(`/businesses/${bizId}/que-recomendar/excluidos/${p.articleId}`, { method: sacar ? 'POST' : 'DELETE', withBusinessId: false });
      qc.invalidateQueries({ queryKey: ['reparto', bizId] });
    } catch { marcar(p.articleId, !sacar); }
  };
  const sacados = (rubro?.platos || []).filter((p) => p.excluido);
  const [receta, setReceta] = useState(null);

  // Tope por grupo (− / +) y si el rubro se recomienda: por sucursal (Diego 16/12/2026).
  const cambiarRubro = async (nombre, cambios) => {
    const previo = qc.getQueryData(['que-recomendar', bizId]);
    qc.setQueryData(['que-recomendar', bizId], (v) => (v ? { ...v, rubros: v.rubros.map((r) => (r.nombre === nombre ? { ...r, ...cambios } : r)) } : v));
    try {
      await http(`/businesses/${bizId}/que-recomendar/rubros`, { method: 'PUT', body: { rubro: nombre, ...cambios }, withBusinessId: false });
      qc.invalidateQueries({ queryKey: ['reparto', bizId] });
    } catch { qc.setQueryData(['que-recomendar', bizId], previo); }
  };
  // Juntar dos rubros (Diego 16/12/2026): cambia la comparación, así que se vuelve a pedir al servidor.
  const juntar = async (nombre, destino) => {
    try {
      await http(`/businesses/${bizId}/que-recomendar/rubros`, { method: 'PUT', body: { rubro: nombre, junto_a: destino }, withBusinessId: false });
      if (destino) elegir(destino);
      await qc.invalidateQueries({ queryKey: ['que-recomendar', bizId] });
      qc.invalidateQueries({ queryKey: ['reparto', bizId] });
    } catch { /* queda como estaba */ }
  };
  const gestion = !!datos?.conImportes && !vacio;
  const rubroApagado = rubro?.activo === false;
  const tope = Number(rubro?.tope) || VISIBLES;

  const porCuadrante = useMemo(() => {
    const m = Object.fromEntries(CUADRANTES.map((c) => [c.id, []]));
    for (const p of rubro?.platos || []) if (!p.excluido) m[p.cuadrante]?.push(p);
    return m;
  }, [rubro]);

  const bajada = data?.desde
    ? `Qué ofrecer en la mesa y mostrar en las redes, según lo que se vende y lo que deja cada plato (del ${fecha(data.desde)} al ${fecha(data.hasta)}).`
    : 'Qué ofrecer en la mesa y mostrar en las redes, según lo que se vende y lo que deja cada plato.';

  return (
    <div style={{ padding: celular ? '14px 14px 32px' : '22px 28px 40px', color: T.txt, maxWidth: 1100, margin: '0 auto' }}>
      <EncabezadoPagina titulo={<span data-tour="qr-titulo">Qué recomendar</span>} bajada={bajada} />
      {/* ⚙ del sector: el reparto por mail de esta sucursal (Diego 16/12/2026). Solo gestión: el Staff no lo ve. */}
      {data?.conImportes && (
        <ConfigSector titulo="Qué recomendar">
          <RepartoMail businessId={bizId} nombreSucursal={active?.name || ''} />
        </ConfigSector>
      )}

      {isError && (
        <div style={{ padding: 16, border: `1px solid ${T.line}`, borderRadius: 12, background: '#fff', fontSize: 14, color: T.txt2 }}>
          No se pudo traer la información. Probá de nuevo en un rato.
        </div>
      )}
      {isLoading && !data && <div style={{ padding: 16, fontSize: 14, color: T.txt3 }}>Cargando…</div>}

      {vacio && (
        <div style={{ border: `1.5px solid ${T.celeste}`, borderRadius: 12, background: '#fff', padding: '14px 16px', marginBottom: 14 }}>
          <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 15 }}>Primer paso: las recetas de lo que más vendés</div>
          <div style={{ fontSize: 13.5, color: T.txt2, marginTop: 4, lineHeight: 1.5 }}>
            Para saber qué conviene recomendar hace falta saber cuánto deja cada plato, y eso sale de su receta.
            {' '}{data.vendidos
              ? `En los últimos 30 días se vendieron ${data.vendidos} artículos; ${data.clasificados ? `${data.clasificados} tienen receta con costo` : 'todavía ninguno tiene receta con costo'}.`
              : 'Todavía no hay ventas de los últimos 30 días: llegan solas del POS o las podés importar en Configuración.'}
          </div>
          <button type="button" onClick={() => navigate('/menu')} style={{
            marginTop: 10, height: 40, padding: '0 16px', borderRadius: 9, border: 'none', background: T.celeste, color: '#fff',
            fontWeight: 700, fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit',
          }}>Ir a las recetas</button>
          <div style={{ fontSize: 12, color: T.txt3, marginTop: 8 }}>Abajo, un ejemplo de cómo se va a ver. Se arma solo con las ventas y las recetas.</div>
        </div>
      )}

      {rubro && (
        <div style={{ opacity: vacio ? 0.45 : 1, pointerEvents: vacio ? 'none' : undefined }} aria-hidden={vacio || undefined}>
          {/* En el celular la matriz no se lee: quedan las tarjetas (lo que se usa en el salón). */}
          {datos.conImportes && !vacio && !celular && <div style={{ marginBottom: 12 }}><Matriz rubro={rubro} titulo={etiqueta(rubro)} tope={tope} onAbrir={(p) => setReceta({ id: p.articleId, nombre: p.nombre })} /></div>}

          {/* Rubros abajo del gráfico (Diego 16/12/2026): el gráfico dice cuál se está viendo. */}
          {rubros.length > 1 && (
            <div data-tour="qr-rubros" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, marginBottom: 12 }}>
              {rubros.map((r) => {
                const on = r.nombre === rubro.nombre;
                const apagado = r.activo === false;
                return (
                  <button key={r.nombre} type="button" aria-pressed={on} onClick={() => elegir(r.nombre)}
                    title={apagado ? 'No se recomienda: no sale en el mail ni lo ven los mozos' : undefined} style={{
                    flexShrink: 0, height: celular ? 44 : 36, padding: '0 14px', borderRadius: 999, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    border: `1.5px ${apagado ? 'dashed' : 'solid'} ${on ? (apagado ? T.gris : T.celeste) : T.line}`,
                    background: on ? (apagado ? T.grisBg : T.celeste) : '#fff', color: on && !apagado ? '#fff' : apagado ? T.gris : T.txt2,
                    textDecoration: apagado ? 'line-through' : 'none',
                  }}>{etiqueta(r)} <span style={{ fontWeight: 500, opacity: 0.8 }}>{r.n}</span></button>
                );
              })}
            </div>
          )}


          {/* Pegada a las tarjetas: lo que se ve abajo es lo que sale en el mail (Diego 16/12/2026). */}
          {gestion && (
            <div data-tour="qr-tope" style={{
              display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12, padding: '8px 12px',
              border: `1px solid ${T.line}`, borderRadius: 12, background: '#fff', fontSize: 13, color: T.txt2,
            }}>
              <span style={{ flex: '1 1 100%', minWidth: 0 }}>
                {rubroApagado
                  ? <><b style={{ color: T.txt }}>{etiqueta(rubro)}</b> no se recomienda: no sale en el mail ni lo ven los mozos.</>
                  : 'Así sale en el mail y lo ven los mozos.'}
              </span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: T.txt, flex: celular ? '1 1 100%' : undefined }}>
                Nombre
                {/* Se guarda al salir del campo o con Enter; vacío vuelve al nombre de siempre. */}
                <input key={`${rubro.nombre}-${etiqueta(rubro)}`} defaultValue={etiqueta(rubro)} aria-label="Nombre del rubro en el mail"
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = etiqueta(rubro); e.currentTarget.blur(); } }}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim();
                    if (v === etiqueta(rubro)) return;
                    cambiarRubro(rubro.nombre, v ? { titulo: v, tituloPropio: true } : { titulo: null, tituloPropio: false })
                      .then(() => qc.invalidateQueries({ queryKey: ['que-recomendar', bizId] }));
                  }}
                  style={{ height: celular ? 44 : 36, width: celular ? '100%' : 240, boxSizing: 'border-box', borderRadius: 9, border: `1px solid ${T.line}`, padding: '0 10px', fontFamily: 'inherit', fontSize: 13, color: T.txt, fontWeight: 600 }} />
              </label>
              {!rubroApagado && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Tope valor={tope} onCambiar={(n) => cambiarRubro(rubro.nombre, { tope: n })} celular={celular} empuje={false} />
                  <span style={{ fontSize: 12.5, color: T.txt2 }}>en cada lista</span>
                </span>
              )}
              {/* El reparto vive en la ⚙ del sector; este botón la abre (Diego no encontraba cómo mandar la prueba). */}
              <button type="button" onClick={(e) => {
                e.stopPropagation();
                // El panel cuelga del header: si la página está scrolleada abajo, primero se sube (si no, el panel queda cortado).
                window.scrollTo({ top: 0, behavior: 'smooth' });
                if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
                setTimeout(() => window.dispatchEvent(new Event(EVENTO_CONFIG_SECTOR)), 250);
              }} style={{
                height: celular ? 44 : 36, padding: '0 14px', borderRadius: 9, fontFamily: 'inherit', fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                border: `1px solid ${T.celeste}`, background: T.celesteBg, color: T.celesteDeep, marginLeft: celular ? 0 : 'auto',
              }}>✉ Mail y prueba</button>
              <button type="button" onClick={() => cambiarRubro(rubro.nombre, { activo: rubroApagado })} style={{
                height: celular ? 44 : 36, padding: '0 14px', borderRadius: 9, fontFamily: 'inherit', fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                border: rubroApagado ? 'none' : `1px solid ${T.line}`, background: rubroApagado ? T.celeste : '#fff', color: rubroApagado ? '#fff' : T.txt2,
              }}>{rubroApagado ? '+ Volver a recomendar' : '✕ No recomendar este rubro'}</button>
              {(rubro.juntados || []).map((n) => (
                <button key={n} type="button" title={`${lindo(n)} vuelve a ir solo`} onClick={() => juntar(n, null)} style={{
                  height: celular ? 44 : 36, padding: '0 12px', borderRadius: 9, fontFamily: 'inherit', fontSize: 12.5, cursor: 'pointer',
                  border: `1px dashed ${T.line}`, background: '#fff', color: T.txt2,
                }}>+ {lindo(n)} <span style={{ color: T.celesteDeep, fontWeight: 700 }}>· separar</span></button>
              ))}
              {rubros.length > 1 && (
                <select aria-label="Juntar este rubro con otro" value="" onChange={(e) => e.target.value && juntar(rubro.nombre, e.target.value)} style={{
                  height: celular ? 44 : 36, padding: '0 10px', borderRadius: 9, border: `1px solid ${T.line}`, background: '#fff',
                  color: T.txt2, fontFamily: 'inherit', fontWeight: 700, fontSize: 12.5, cursor: 'pointer',
                }}>
                  <option value="">⇄ Juntar con…</option>
                  {rubros.filter((r) => r.nombre !== rubro.nombre).map((r) => <option key={r.nombre} value={r.nombre}>{etiqueta(r)}</option>)}
                </select>
              )}
            </div>
          )}


          <div style={{ display: 'grid', gridTemplateColumns: celular ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: 12, opacity: rubroApagado ? 0.45 : 1 }}>
            {EN_EL_SALON.map((c, i) => (
              <Tarjeta key={`${rubro.nombre}-${c.id}`} c={c} platos={porCuadrante[c.id]} conImportes={!!datos.conImportes}
                ejemplo={vacio} celular={celular} primera={i === 0}
                onSacar={gestion ? (p) => cambiarSacado(p, true) : null}
                tope={tope}
                onTope={gestion ? (n) => cambiarRubro(rubro.nombre, { tope: n }) : null}
                onAbrir={(p) => setReceta({ id: p.articleId, nombre: p.nombre })} />
            ))}
          </div>

          {sacados.length > 0 && (
            <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: T.txt2 }}>Sacados ({sacados.length}):</span>
              {sacados.map((p) => (
                <button key={p.articleId} type="button" title="Volver a ponerlo en la lista" onClick={() => cambiarSacado(p, false)} style={{
                  height: celular ? 44 : 32, padding: '0 12px', borderRadius: 999, border: `1px dashed ${T.line}`, background: '#fff',
                  color: T.txt2, fontFamily: 'inherit', fontSize: 12.5, cursor: 'pointer',
                }}>{lindo(p.nombre)} <span style={{ color: T.celesteDeep, fontWeight: 700 }}>↺ volver a poner</span></button>
              ))}
            </div>
          )}

          {!vacio && (
            <div style={{ fontSize: 12, color: T.txt3, marginTop: 12, lineHeight: 1.5 }}>
              Cada plato se compara con los de su tipo (principales, para compartir, picoteo…; bebidas y tragos por rubro): «se pide mucho» es vender más que el plato del medio, y «deja mucho», dejar por persona más que él
              {datos.conImportes ? ' (precio cobrado menos el costo de la receta, dividido por para cuántos rinde)' : ''}. Para cuántos rinde sale de la receta; si no está cargado, un plato para compartir usa el sugerido por su precio (en cursiva). Entran los platos con receta que se vendieron 4 veces o más; los adicionales y los nuevos, no.
            </div>
          )}
        </div>
      )}
      {receta && (
        <Suspense fallback={null}>
          <RecetaModal open onClose={() => setReceta(null)} articulo={receta}
            businessId={bizId} activeBizId={bizId} recetasElaborados={{}}
            onSaved={() => qc.invalidateQueries({ queryKey: ['que-recomendar', bizId] })} />
        </Suspense>
      )}
      <GuiaPaso activo={!isLoading && !!rubro} sinDatos={vacio} />
    </div>
  );
}
