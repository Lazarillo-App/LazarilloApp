// src/paginas/Compras.jsx — Rentabilidad › Compras › «¿Cuánto pago?» (Diego 10/12/2026)
//
// «Estoy en el celu y quiero saber cuánto pago los huevos por maple, en este negocio y en el resto.»
// Buscador de insumos (los mismos de Recetas) → ficha con la última compra, el precio de cada mes y lo
// que pagan los otros negocios de la organización que el usuario puede abrir.
//
// Pensada primero para el celular: lista de tarjetas y la ficha a pantalla completa. En escritorio,
// lista a la izquierda y ficha a la derecha. Datos: GET /insumos/precios-compra y
// /insumos/:id/precios-compra (back services/comprasPrecios.js). Nada atado a un POS: sale de las
// compras ya cargadas en Lazarillo. Solo lectura.
// El objetivo grande de Compras (armar los pedidos) viene después: esta pantalla es su base.
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBusiness } from '@/context/BusinessContext';
import { api } from '@/servicios/apiBase';
import { useCelular, EncabezadoPagina } from '@/componentes/base';
import { usePasosHeader, usePasosPresentes } from '@/componentes/asistente/pasosHeader';
import { useSectorGuia, useAbrirGuia } from '@/componentes/asistente/guias';
import { useRecorrido } from '@/hooks/useRecorrido';
import SpotlightTour from '@/componentes/SpotlightTour';
import AnalizarLista from '@/componentes/compras/AnalizarLista';
import ProveedoresWeb from '@/componentes/compras/ProveedoresWeb';
import { iaHabilitadaEnEntorno } from '@/utils/iaDisponible';
import Equivalencia from '@/componentes/compras/Equivalencia';

const T = {
  txt: '#15213E', txt2: '#5b6577', txt3: '#8a93a3', line: 'rgba(21,33,62,.12)', line2: 'rgba(21,33,62,.07)',
  celeste: '#5BC2EA', celesteDeep: '#2492C8', celesteBg: '#EAF6FC', suba: '#c2410c', subaBg: '#FDF0E8',
  baja: '#1a9c6e', bajaBg: '#E7F6EF', fondo: '#F6F8FB',
};
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const precio = (v) => (v == null ? '—'
  : `$ ${Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const entero = (v) => `$ ${Math.round(Number(v) || 0).toLocaleString('es-AR')}`;
const cant = (v) => Number(v).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const pctTxt = (x) => `${Math.abs(x * 100).toFixed(Math.abs(x) < 0.1 ? 1 : 0).replace('.', ',')}%`;
const fechaCorta = (f) => {
  if (!f) return '';
  const s = String(f).slice(0, 10).split('-');
  return `${s[2]}/${s[1]}${s[0] !== String(new Date().getFullYear()) ? `/${s[0].slice(2)}` : ''}`;
};
// Por unidad de medida (por defecto) o por envase (Diego 11/12/2026: «por default debe mostrar el precio
// por unidad de medida, poner un switch para pasar a envase»). El servidor manda todo por envase; acá se
// divide por el factor del envase. La elección se recuerda en este navegador.
const NOMBRE_UNIDAD = { U: 'unidad', UN: 'unidad', K: 'kg', KG: 'kg', L: 'litro', LT: 'litro', G: 'g', GR: 'g', CC: 'cc', ML: 'ml' };
const nombreUnidad = (u) => NOMBRE_UNIDAD[String(u || '').toUpperCase()] || (u ? String(u).toLowerCase() : 'unidad');
const CLAVE_MODO = 'lz_compras_por_envase';
const leerModo = () => { try { return localStorage.getItem(CLAVE_MODO) === '1'; } catch { return false; } };
const guardarModo = (v) => { try { localStorage.setItem(CLAVE_MODO, v ? '1' : '0'); } catch { /* sin storage */ } };
// Divide los precios y multiplica las cantidades por k (k = contenido del envase cuando se ve por unidad).
const PRECIOS = ['precio', 'precioNeto', 'precioIva'];
function escalar(x, k) {
  if (!x || k === 1) return x;
  const y = { ...x };
  for (const c of PRECIOS) if (y[c] != null) y[c] = y[c] / k;
  if (y.cantidad != null) y.cantidad = y.cantidad * k;
  return y;
}
const unidadDe = (ins, porEnvase) => (porEnvase && ins?.envase ? ins.envase.nombre : nombreUnidad(ins?.unidad));
const porQue = (ins, porEnvase) => (porEnvase && ins?.envase
  ? `por ${ins.envase.nombre} (${cant(ins.envase.factor)} ${ins.unidad || 'u'})`
  : `por ${nombreUnidad(ins?.unidad)}${ins?.envase ? ` · ${ins.envase.nombre} de ${cant(ins.envase.factor)}` : ''}`);

function SelectorModo({ porEnvase, onCambiar, alto = 36 }) {
  return (
    <div data-tour="com-modo" role="group" aria-label="Precios por" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 12.5, color: T.txt3 }}>Precios por</span>
      <div style={{ display: 'flex', border: `1.5px solid ${T.line}`, borderRadius: 9, overflow: 'hidden' }}>
        {[[false, 'Unidad'], [true, 'Envase']].map(([v, t]) => (
          <button key={t} type="button" aria-pressed={porEnvase === v} onClick={() => onCambiar(v)} style={{
            height: alto, minWidth: 72, padding: '0 12px', border: 'none', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer',
            background: porEnvase === v ? T.celeste : '#fff', color: porEnvase === v ? '#fff' : T.txt2,
          }}>{t}</button>
        ))}
      </div>
    </div>
  );
}

function Variacion({ v, chico }) {
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 0.005) {
    return v == null ? null : <span style={{ fontSize: chico ? 12 : 13, color: T.txt3 }}>= igual</span>;
  }
  const sube = v > 0;
  return (
    <span style={{
      fontSize: chico ? 12 : 13, fontWeight: 600, color: sube ? T.suba : T.baja, background: sube ? T.subaBg : T.bajaBg,
      borderRadius: 6, padding: '2px 6px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
    }}>{sube ? '▲' : '▼'} {pctTxt(v)}</span>
  );
}


const CHIP = { display: 'inline-flex', alignItems: 'center', height: 30, padding: '0 12px', borderRadius: 15, border: `1px solid ${T.line}`, background: '#fff', color: T.txt2, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' };
function FilaInsumo({ ins: original, elegido, onClick, porEnvase = true, orden, onIgnorar, onEquivalencia, abierto }) {
  const k = !porEnvase && original.envase ? original.envase.factor : 1;
  const ins = escalar({ ...original, otros: escalar(original.otros, k) }, k);
  const sinAca = ins.precio == null;
  return (
    <button type="button" onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 60, padding: '10px 14px',
      border: 'none', borderBottom: `1px solid ${T.line2}`, background: elegido ? T.celesteBg : '#fff',
      textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: T.txt,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ins.nombre}</div>
        <div style={{ fontSize: 12, color: T.txt3, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {sinAca ? 'No lo comprás en este negocio' : `${porQue(ins, porEnvase)} · ${fechaCorta(ins.fecha)}`}
        </div>
        {orden === 'inciden' && ins.gasto90 != null && (
          <div style={{ fontSize: 12, color: T.txt2, marginTop: 3 }}>
            <b style={{ color: T.txt }}>{entero(ins.gasto90)}</b> en 90 días{ins.peso != null ? ` · ${pctTxt(ins.peso)} de tus compras` : ''}
          </div>
        )}
        {/* Abierta, esto ya lo muestra la ficha (Diego 14/12/2026: «hay datos que se repiten»). */}
        {ins.masBarato && !abierto && (
          <div style={{ fontSize: 12, color: T.baja, fontWeight: 700, marginTop: 3 }}>
            {ins.masBarato.negocio} lo paga {precio(ins.masBarato.precioNeto / k)} neto · {pctTxt(ins.masBarato.diferencia)} menos (vos {precio(ins.masBarato.miNeto / k)} neto)
          </div>
        )}
        {/* Con qué insumo del otro cliente se compara (Diego 11/12/2026: «estás comparando peras con manzanas»). */}
        {ins.masBarato?.insumoOtro && !abierto && (
          <div style={{ fontSize: 12, color: T.txt2, marginTop: 2 }}>
            Su insumo: <b style={{ color: T.txt }}>{ins.masBarato.insumoOtro}</b>{ins.masBarato.elegido ? ' · elegido por vos' : ''}
          </div>
        )}
        {/* Diego 11/12/2026: lo que importa es cuánto te ahorrás = lo que comprás × la diferencia. */}
        {orden === 'barato' && ins.ahorroMes != null && (
          <div style={{ fontSize: 12, color: T.txt2, marginTop: 2 }}>
            Ahorrarías <b style={{ color: T.txt }}>{entero(ins.ahorroMes)}</b> por mes · comprás {entero(ins.gasto90)} en 90 días
          </div>
        )}
        {/* «Ignorar este caso» (no aplica esta vez; si cambia un precio, vuelve) y «Cambiar equivalencia». */}
        {ins.masBarato && (onIgnorar || onEquivalencia) && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {onIgnorar && (
              <span role="button" tabIndex={0} style={CHIP}
                onClick={(e) => { e.stopPropagation(); onIgnorar(original); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onIgnorar(original); } }}>Ignorar este caso</span>
            )}
            {onEquivalencia && ins.masBarato.insumoOtroId && ins.masBarato.orgOtro && (
              <span role="button" tabIndex={0} style={CHIP}
                onClick={(e) => { e.stopPropagation(); onEquivalencia(original); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onEquivalencia(original); } }}>Cambiar equivalencia</span>
            )}
          </div>
        )}
        {!sinAca && ins.variacion != null && orden !== 'barato' && <div style={{ marginTop: 4 }}><Variacion v={ins.variacion} chico /></div>}
      </div>
      {!abierto && <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 14.5, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: sinAca ? T.txt3 : T.txt }}>
          {sinAca ? precio(ins.otros?.precio) : precio(ins.precioIva ?? ins.precio)}
        </div>
        <div style={{ marginTop: 2, fontSize: 12, color: T.txt3, fontVariantNumeric: 'tabular-nums' }}>
          {sinAca ? 'otro negocio' : netoTxt(ins)}
        </div>
      </div>}
      {abierto != null && (
        <span aria-hidden style={{ color: T.txt3, fontSize: 16, flexShrink: 0, transform: abierto ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>›</span>
      )}
    </button>
  );
}

// Precio neto y con IVA, por envase y por unidad (Diego 10/12/2026).
// Comprobantes sin IVA discriminado: el precio pagado es el final y no hay neto aparte (Diego 10/12/2026:
// «neto y con IVA pone el mismo precio, no se da cuenta cuándo tiene IVA»).
const QUE_ES_LETRA = {
  Z: 'comprobante Z (sin factura), sin IVA para descontar',
  C: 'factura C (monotributista), sin IVA',
  B: 'factura B, con el IVA adentro que no se descuenta',
  X: 'comprobante X (no fiscal), sin IVA para descontar',
};
const sinIvaDe = (x) => x?.precioNeto != null && Math.abs((x.precioIva ?? x.precioNeto) - x.precioNeto) < 0.005;
// Comparar siempre sin impuestos (Diego 11/12/2026): con factura A, el neto; con Z, B o C, lo pagado.
// «Con IVA» = ese neto más la alícuota que paga ESTE negocio por el insumo (10,5 %, 21 %…).
const netoTxt = (x) => (sinIvaDe(x) ? (x.letra ? `${x.letra} · sin IVA` : 'sin IVA discriminado') : `neto ${precio(x.precioNeto)}`);

// Precio neto y con IVA, por envase y por unidad (Diego 10/12/2026). Si la compra no tiene IVA, una sola
// columna «precio final» y la explicación de por qué.
// Precio de este negocio y, en la misma grilla y con las mismas columnas, los otros negocios que lo pagan
// distinto (Diego 11/12/2026: «justo debajo de por litro, por pack…, alinear neto e IVA; solo los que lo pagan
// más barato o más caro, no los que pagan lo mismo»). Todo sin impuestos; «con IVA» = neto + la alícuota de acá.
// Teléfono, WhatsApp (celular) y mail del proveedor, tocables. Solo lo que haya cargado.
const soloDigitos = (t) => String(t || '').replace(/\D/g, '');
function ContactoProveedor({ c, proveedor, alto = 32 }) {
  const wa = soloDigitos(c.celular);
  const links = [
    c.telefono && { href: `tel:${soloDigitos(c.telefono)}`, t: `☎ ${c.telefono}` },
    wa && { href: `https://wa.me/${wa.startsWith('54') ? wa : `549${wa.replace(/^0/, '')}`}`, t: `WhatsApp ${c.celular}` },
    c.email && { href: `mailto:${c.email}`, t: `✉ ${c.email}` },
  ].filter(Boolean);
  return (
    <span style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: '0 10px 8px' }}>
      <span style={{ fontSize: 11.5, color: T.txt2 }}>
        {proveedor ? <b style={{ color: T.txt }}>{proveedor}</b> : 'Proveedor'}{c.nombre ? ` · ${c.nombre}` : ''}{c.localidad ? ` · ${c.localidad}` : ''}
      </span>
      {links.map((l) => (
        <a key={l.href} href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          style={{
            display: 'inline-flex', alignItems: 'center', minHeight: alto, padding: '0 10px', borderRadius: alto / 2,
            border: `1px solid ${T.line}`, background: '#fff', color: T.celesteDeep, fontSize: 12.5, fontWeight: 600, textDecoration: 'none',
          }}>{l.t}</a>
      ))}
    </span>
  );
}

const PAGADO = '#1a9c6e';
const CALCULADO = '#d32f2f';
function GrillaPrecios({ ins, ult, porEnvase, otros = [], alicuota = 0 }) {
  // ult viene por envase. Arriba va la fila del modo elegido (unidad por defecto).
  const filaU = [`por ${nombreUnidad(ins.unidad)}`, ins.envase ? 1 / ins.envase.factor : 1];
  const filas = ins.envase
    ? (porEnvase ? [[`por ${ins.envase.nombre}`, 1], filaU] : [filaU, [`por ${ins.envase.nombre}`, 1]])
    : [filaU];
  const sinIva = sinIvaDe(ult);
  const mio = ult.precioNeto * filas[0][1];
  const distintos = otros
    .map((o) => ({ ...o, dif: mio ? o.neto / mio - 1 : null }))
    .filter((o) => o.dif != null && Math.abs(o.dif) >= 0.005)
    .sort((x, y) => x.neto - y.neto);
  const conDif = distintos.length > 0;
  // Siempre NETO y CON IVA (Diego 11/12/2026). Con factura Z, B o C lo pagado cuenta como neto y el con IVA
  // es ese neto más la alícuota del insumo; si nunca vino con IVA, no hay alícuota para sumar («—»).
  const conIva = (neto) => (sinIva ? (alicuota > 0 ? neto * (1 + alicuota) : null) : neto * (1 + alicuota));
  const alicTxt = `${String(Math.round(alicuota * 1000) / 10).replace('.', ',')}%`;
  // Columnas de ancho fijo: cada fila es su propia grilla y con «auto» los títulos no quedaban sobre los importes
  // (Diego 14/12/2026: «alinear títulos e importes»). Títulos e importes alineados a la derecha.
  const col = 'clamp(84px, 24vw, 122px)';
  const cols = `minmax(0, 1fr) ${col} ${col}${conDif ? ' 56px' : ''}`;
  // En el celular los números se achican un poco para que entre el nombre del negocio.
  const celda = { padding: '8px clamp(5px, 1.6vw, 10px)', textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
  const titulo = { ...celda, padding: '6px clamp(5px, 1.6vw, 10px)', textAlign: 'right' };
  const grande = 'clamp(14px, 3.8vw, 17px)';
  const angosto = typeof window !== 'undefined' && window.innerWidth < 520;
  return (
    <div data-tour="com-precios" style={{ marginTop: 6 }}>
      <div style={{ border: `1px solid ${T.line}`, borderRadius: 10, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: cols, background: T.fondo, fontSize: 11.5, color: T.txt2, fontWeight: 700 }}>
          <span style={{ padding: '6px 10px' }} />
          {/* Código de colores (Diego 11/12/2026): verde = lo que pagaste; rojo = calculado (neto + la alícuota de
              este insumo), por ejemplo el con IVA de una compra con Z o el de otro negocio. */}
          <span style={titulo}>NETO</span>
          <span style={titulo}>CON IVA</span>
          {conDif && <span style={titulo}>DIF.</span>}
        </div>
        {filas.map(([t, k], i) => (
          <div key={t} style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', borderTop: `1px solid ${T.line2}` }}>
            <span style={{ padding: '8px 10px', fontSize: 13, color: T.txt2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</span>
            <span style={{ ...celda, fontSize: i === 0 ? grande : 14, fontWeight: sinIva ? 700 : 400, color: sinIva ? PAGADO : T.txt2 }}>{precio(ult.precioNeto * k)}</span>
            <span style={{ ...celda, fontSize: i === 0 ? grande : 14, fontWeight: 700, color: sinIva ? CALCULADO : PAGADO }}>
              {sinIva ? (conIva(ult.precioNeto * k) != null ? precio(conIva(ult.precioNeto * k)) : <span style={{ color: T.txt3, fontWeight: 400 }}>—</span>) : precio((ult.precioIva ?? ult.precio) * k)}
            </span>
            {conDif && <span />}
          </div>
        ))}
        {conDif && (
          <>
            <div style={{ padding: '6px 10px', background: T.fondo, borderTop: `1px solid ${T.line}`, fontSize: 11.5, color: T.txt2, fontWeight: 700 }}>
              OTROS NEGOCIOS <span style={{ fontWeight: 400, color: T.txt3 }}>· {filas[0][0]} · la diferencia es sin impuestos</span>
            </div>
            {distintos.map((o, i) => {
              const barato = o.dif < 0;
              return (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', borderTop: `1px solid ${T.line2}`, background: barato ? T.bajaBg : undefined }}>
                  {/* En el celular el nombre va en su propio renglón, a todo el ancho, y los números debajo. */}
                  <span style={{ padding: angosto ? '6px 10px 0' : '6px 10px', minWidth: 0, gridColumn: angosto ? '1 / -1' : undefined }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: T.txt, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.nombre}</span>
                    <span style={{ display: 'block', fontSize: 11.5, color: T.txt3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.det.filter(Boolean).join(' · ')}</span>
                  </span>
                  {angosto && <span />}
                  <span style={{ ...celda, fontSize: 14, color: T.txt2 }}>{precio(o.neto)}</span>
                  <span style={{ ...celda, fontSize: 14, fontWeight: 700, color: CALCULADO }}>{conIva(o.neto) != null ? precio(conIva(o.neto)) : <span style={{ color: T.txt3, fontWeight: 400 }}>—</span>}</span>
                  <span style={{ ...celda, fontSize: 12.5, fontWeight: 700, color: T.txt }}>{barato ? '▼' : '▲'} {pctTxt(o.dif)}</span>
                  {/* Contacto del proveedor del que lo paga menos (Diego 15/12/2026: «teléfono, mail o ambos, lo que haya»). */}
                  {barato && o.contacto && <ContactoProveedor c={o.contacto} proveedor={o.proveedor} alto={angosto ? 44 : 32} />}
                </div>
              );
            })}
          </>
        )}
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5, color: T.txt3, marginTop: 5 }}>
        <span><b style={{ color: PAGADO }}>●</b> lo que pagaste</span>
        {/* Diego 14/12/2026: «dice calculado pero no hay cálculo» → solo si hay algún importe en rojo. */}
        {((sinIva && alicuota > 0) || (!sinIva && conDif)) && (
          <span><b style={{ color: CALCULADO }}>●</b> calculado{alicuota > 0 ? ` (neto + ${alicTxt} de IVA)` : ''}</span>
        )}
      </div>
      {sinIva && (
        <div style={{ fontSize: 12, color: T.txt2, marginTop: 4 }}>
          La última compra fue con {QUE_ES_LETRA[ult.letra] || 'un comprobante que no discrimina IVA'}. Lo que pagaste es tu costo.{' '}
          {alicuota > 0 ? 'El con IVA es lo que saldría con factura A, solo para comparar.' : 'Como este insumo nunca vino con IVA, no hay alícuota para calcular el con IVA.'}
        </div>
      )}
    </div>
  );
}

// Bloque que se achica y se agranda; recuerda cómo lo dejó el usuario.
function Plegable({ id, titulo, resumen, children }) {
  const clave = `lz_compras_plegado_${id}`;
  const [abierto, setAbierto] = useState(() => { try { return localStorage.getItem(clave) === '1'; } catch { return false; } });
  const cambiar = () => setAbierto((v) => { try { localStorage.setItem(clave, v ? '0' : '1'); } catch { /* sin storage */ } return !v; });
  return (
    <div style={{ borderTop: `1px solid ${T.line2}` }}>
      <button type="button" onClick={cambiar} aria-expanded={abierto} style={{
        display: 'flex', alignItems: 'center', width: '100%', minHeight: 44, padding: 0, border: 'none', background: 'none',
        cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
      }}>
        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: T.txt }}>{titulo}</span>
        {resumen && <span style={{ fontSize: 12, color: T.txt3, marginRight: 8 }}>{resumen}</span>}
        <span style={{ color: T.txt3, fontSize: 14, transform: abierto ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>›</span>
      </button>
      {abierto && <div style={{ paddingBottom: 12 }}>{children}</div>}
    </div>
  );
}

function Ficha({ insumoId, onVolver, celular, porEnvase, onModo, enLinea }) {
  const [estado, setEstado] = useState({ cargando: true });
  useEffect(() => {
    let vivo = true;
    setEstado({ cargando: true });
    api(`/insumos/${insumoId}/precios-compra`)
      .then((d) => { if (vivo) setEstado({ datos: d }); })
      .catch(() => { if (vivo) setEstado({ error: true }); });
    return () => { vivo = false; };
  }, [insumoId]);

  const crudo = estado.datos;
  const ins = crudo?.insumo;
  // Todo lo que muestra la ficha pasa a la unidad elegida (la grilla usa la última compra por envase).
  const k = !porEnvase && ins?.envase ? ins.envase.factor : 1;
  const d = crudo && {
    ...crudo,
    negocios: crudo.negocios.map((n) => ({
      ...n, ultima: escalar(n.ultima, k), meses: n.meses.map((m) => escalar(m, k)), compras: n.compras.map((c) => escalar(c, k)),
    })),
    otrosClientes: (crudo.otrosClientes || []).map((o) => ({ ...escalar(o, k), compras: (o.compras || []).map((c) => escalar(c, k)) })),
  };
  const acaEnvase = crudo?.negocios?.find((n) => n.actual);
  const aca = d?.negocios?.find((n) => n.actual);
  const otros = d?.negocios?.filter((n) => !n.actual) || [];
  const unidadTxt = unidadDe(ins, porEnvase);

  return (
    <div data-tour="com-ficha" style={enLinea ? {
      // Escritorio (Diego 14/12/2026): el detalle se despliega debajo de la fila, en la misma columna.
      background: '#FBFDFE', borderBottom: `1px solid ${T.line}`, boxShadow: `inset 3px 0 0 ${T.celeste}`, padding: celular ? '4px 12px 14px' : '6px 20px 18px', minWidth: 0,
    } : {
      background: '#fff', border: celular ? 'none' : `1px solid ${T.line}`, borderRadius: celular ? 0 : 12,
      padding: celular ? '4px 2px 24px' : '18px 20px', minWidth: 0,
    }}>
      {celular && !enLinea && (
        <button type="button" onClick={onVolver} style={{
          height: 44, border: 'none', background: 'none', color: T.celesteDeep, fontSize: 15, fontWeight: 600,
          padding: 0, cursor: 'pointer', fontFamily: 'inherit',
        }}>‹ Compras</button>
      )}
      {estado.cargando && <div style={{ padding: '24px 0', color: T.txt3, fontSize: 14 }}>Cargando…</div>}
      {estado.error && <div style={{ padding: '24px 0', color: T.txt2, fontSize: 14 }}>No pudimos traer las compras de este insumo. Probá de nuevo en un rato.</div>}
      {ins && (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {!enLinea && <div style={{ fontFamily: "'Sora', sans-serif", fontSize: 19, fontWeight: 600, color: T.txt, lineHeight: 1.25 }}>{ins.nombre}</div>}
              {!enLinea && <div style={{ fontSize: 13, color: T.txt3, marginTop: 2 }}>{ins.envase ? `Se compra por ${ins.envase.nombre} de ${cant(ins.envase.factor)} ${ins.unidad || 'u'}` : `Se compra por ${nombreUnidad(ins.unidad)}`}</div>}
            </div>
          </div>
          {/* Desplegado en la lista, el selector ya está arriba de la lista: no se repite. */}
          {ins.envase && !enLinea && <div style={{ marginTop: 10 }}><SelectorModo porEnvase={porEnvase} onCambiar={onModo} alto={celular ? 44 : 34} /></div>}

          {aca?.ultima ? (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 12.5, color: T.txt2, fontWeight: 600 }}>{aca.nombre}</div>
              <GrillaPrecios
                ins={ins} ult={acaEnvase.ultima} porEnvase={porEnvase} alicuota={d.alicuota || 0}
                otros={[
                  ...otros.filter((n) => n.ultima).map((n) => ({ nombre: n.nombre, neto: n.ultima.precioNeto, det: ['tuyo', fechaCorta(n.ultima.fecha), n.ultima.proveedor], proveedor: n.ultima.proveedor, contacto: n.ultima.contacto })),
                  ...(d.otrosClientes || []).map((o) => ({ nombre: o.negocio, neto: o.precioNeto, det: [o.insumo && `«${o.insumo}»`, fechaCorta(o.fecha), o.proveedor], proveedor: o.proveedor, contacto: o.contacto })),
                ]}
              />
              {/* Desplegada en la lista, la última compra ya está en «Últimas compras». */}
              {!enLinea && <div style={{ fontSize: 13, color: T.txt2, marginTop: 8 }}>
                Última compra {fechaCorta(aca.ultima.fecha)} · {cant(aca.ultima.cantidad / k)} {ins.envase ? ins.envase.nombre : unidadTxt} · {entero(aca.ultima.importe)}
                {aca.ultima.proveedor ? ` · ${aca.ultima.proveedor}` : ''}
              </div>}
            </div>
          ) : (
            <div style={{ marginTop: 14, padding: 12, background: T.fondo, borderRadius: 10, fontSize: 13.5, color: T.txt2 }}>
              <b style={{ color: T.txt }}>{aca?.nombre || 'Este negocio'}</b> no lo compró en el último año.
            </div>
          )}

          <div style={{ marginTop: 16, borderBottom: `1px solid ${T.line2}` }}>
            {/* «Precio de cada mes» se sacó (Diego 14/12/2026: «no le encuentro sentido»). Últimas compras de cada
                negocio, para ver si el precio del otro fue una compra mal cargada o algo eventual (Diego 14/12/2026). */}
            {(() => {
              const secciones = [
                aca?.compras?.length ? { nombre: aca.nombre, compras: aca.compras, mio: true } : null,
                ...otros.filter((n) => n.compras?.length).map((n) => ({ nombre: n.nombre, compras: n.compras, mio: true })),
                ...(d.otrosClientes || []).filter((o) => o.compras?.length).map((o) => ({ nombre: o.negocio, insumo: o.insumo, compras: o.compras })),
              ].filter(Boolean);
              if (!secciones.length) return null;
              return (
                <Plegable id="compras" titulo="Últimas compras"
                  resumen={secciones.length > 1 ? `${secciones.length} negocios` : `${Math.min(secciones[0].compras.length, 8)} compras`}>
                  {/* Todas con el mismo concepto de precio (Diego 14/12/2026: «no puede mostrar uno con IVA y el otro neto,
                      marea»): NETO y CON IVA en columnas; verde lo pagado, rojo lo calculado (neto + alícuota de acá). */}
                  {(() => {
                    const alic = d.alicuota || 0;
                    const colW = 'clamp(76px, 22vw, 112px)';
                    const fila = { display: 'grid', gridTemplateColumns: `42px minmax(0, 1fr) ${colW} ${colW}`, alignItems: 'center', columnGap: 8 };
                    const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', fontSize: 13.5 };
                    const raya = <span style={{ color: T.txt3, fontWeight: 400 }}>—</span>;
                    return (
                      <>
                        <div style={{ ...fila, fontSize: 11.5, fontWeight: 700, color: T.txt2, padding: '2px 0 4px' }}>
                          <span /><span /><span style={{ textAlign: 'right' }}>NETO</span><span style={{ textAlign: 'right' }}>CON IVA</span>
                        </div>
                        {secciones.map((sec, j) => (
                          <div key={j} style={{ marginTop: j ? 10 : 0 }}>
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: T.txt2, padding: '4px 0', textTransform: 'uppercase' }}>
                              {sec.nombre}{sec.insumo && <span style={{ fontWeight: 400, textTransform: 'none', color: T.txt3 }}> · «{sec.insumo}»</span>}
                            </div>
                            {sec.compras.slice(0, 8).map((c, i) => {
                              const z = sec.mio && sinIvaDe(c);
                              const iva = sec.mio && !z ? (c.precioIva ?? c.precio) : (alic > 0 ? c.precioNeto * (1 + alic) : null);
                              return (
                                <div key={i} style={{ ...fila, minHeight: 44, borderTop: `1px solid ${T.line2}`, fontSize: 13.5 }}>
                                  <span style={{ color: T.txt2, fontVariantNumeric: 'tabular-nums' }}>{fechaCorta(c.fecha)}</span>
                                  <span style={{ minWidth: 0, color: T.txt2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {cant(c.cantidad / k)} {ins.envase ? ins.envase.nombre : unidadTxt}{c.proveedor ? ` · ${c.proveedor}` : ''}
                                  </span>
                                  <span style={{ ...num, fontWeight: z ? 700 : 400, color: z ? PAGADO : T.txt2 }}>{precio(c.precioNeto)}</span>
                                  <span style={{ ...num, fontWeight: 700, color: sec.mio && !z ? PAGADO : CALCULADO }}>{iva != null ? precio(iva) : raya}</span>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </Plegable>
              );
            })()}
            <Plegable id="web" titulo="Buscar en internet dónde comprarlo" resumen="con IA">
              <ProveedoresWeb insumoId={ins.id} />
            </Plegable>
          </div>
        </>
      )}
    </div>
  );
}

// Pantalla vacía: ejemplo atenuado (vive solo acá, nunca se guarda) y el primer paso.
const EJEMPLO = [
  { id: 'e1', nombre: 'Huevos', unidad: 'U', envase: { nombre: 'Maple', factor: 30 }, fecha: '2026-12-09', precio: 5833.33, variacion: 0.08 },
  { id: 'e2', nombre: 'Queso cremoso', unidad: 'kg', envase: null, fecha: '2026-12-07', precio: 9850, variacion: -0.03 },
  { id: 'e3', nombre: 'Aceite girasol', unidad: 'l', envase: { nombre: 'Bidón', factor: 5 }, fecha: '2026-12-02', precio: 14200, variacion: 0 },
];
function SinCompras({ onCargar }) {
  return (
    <div>
      <div style={{ border: `1.5px solid ${T.celeste}`, borderRadius: 12, padding: 16, background: T.celesteBg, marginBottom: 14 }}>
        <div style={{ fontWeight: 700, color: T.txt, fontSize: 15 }}>Todavía no hay compras en este negocio</div>
        <div style={{ color: T.txt2, fontSize: 13.5, marginTop: 4, lineHeight: 1.45 }}>
          Acá vas a ver cuánto pagás cada insumo. Se llena solo cuando tu POS manda las facturas, o cuando las cargás vos.
        </div>
        <button type="button" onClick={onCargar} style={{
          marginTop: 12, height: 44, padding: '0 18px', borderRadius: 9, border: 'none', background: T.celeste,
          color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit',
        }}>Cargar una factura</button>
      </div>
      <div style={{ fontSize: 12, color: T.txt3, marginBottom: 6 }}>Ejemplo de cómo se va a ver</div>
      <div aria-hidden style={{ opacity: 0.45, pointerEvents: 'none', border: `1px solid ${T.line}`, borderRadius: 12, overflow: 'hidden' }}>
        {EJEMPLO.map((e) => <FilaInsumo key={e.id} ins={e} />)}
      </div>
    </div>
  );
}

const PASOS_GUIA = [
  { k: 'com-titulo', t: <>En <b>Compras</b> buscás cualquier insumo y ves cuánto lo pagaste, en este negocio y en los otros. Sale de las compras que ya están en Lazarillo: las de tu POS y las facturas que cargás.</> },
  { k: 'com-buscar', t: <>Escribí parte del nombre, por ejemplo <b>huevo</b>. El precio va por la unidad en la que comprás: si viene en maple, caja o bidón, por envase.</> },
  { k: 'com-analizar', t: <>¿Te pasaron una lista de precios? Subila (foto, PDF, Excel o el texto de WhatsApp) y te digo qué te conviene comparado con lo que pagás hoy, y cuánto ahorrarías por mes.</> },
  { k: 'com-orden', t: <><b>Recientes</b> muestra lo último que compraste; <b>Más subieron</b>, lo que más aumentó; <b>Más inciden</b>, en qué se te va la plata; y <b>Más barato en otro</b>, lo que otro negocio paga menos, ordenado por lo que te ahorrarías por mes. Si un caso no aplica, tocá <b>Ignorar este caso</b>: vuelve si cambia algún precio.</> },
  { k: 'com-lista', t: <>Tocá un insumo para ver su <b>ficha</b>: el precio neto y con IVA, y debajo los negocios que lo pagan distinto. En <b>Últimas compras</b> ves las de cada negocio, para saber si un precio fue algo puntual.</> },
];
function GuiaPasoCompras({ activo, sinDatos }) {
  const pasosHeader = usePasosHeader();
  const sector = useSectorGuia('compras');
  const presentes = usePasosPresentes(PASOS_GUIA, 'compras', true);
  const todos = presentes.concat(pasosHeader).filter((p) => !sector || p.s === sector);
  const rec = useRecorrido('compras', todos.length, activo && presentes.length > 0, { sinDatos });
  const paso = todos[rec.paso - 1];
  if (!rec.visible || !paso) return null;
  return <SpotlightTour key={paso.k} targetRef={paso.ref} pose={rec.paso === 1 ? 'presenta' : 'senala'}
    placement="bottom" text={paso.t} {...rec.props(rec.paso)} />;
}

const PASOS_IA_WEB = [
  {
    k: 'com-proveedores-web',
    t: <>Tocá <b>Buscar precios en internet (IA)</b> para que Google Gemini busque mayoristas y distribuidoras cerca tuyo. Podés ajustar <b>zona, presentación o marca</b> y verás el <b>mínimo, promedio y ahorro estimado</b> calculados contra tu última compra.</>,
  },
];
function GuiaPasoIaPreciosWeb({ activo }) {
  const habilitada = iaHabilitadaEnEntorno();
  const presentes = usePasosPresentes(PASOS_IA_WEB, 'ia_precios_web', habilitada && activo);
  const rec = useRecorrido('ia_precios_web', presentes.length, habilitada && activo && presentes.length > 0, { sinDatos: false });
  const paso = presentes[rec.paso - 1];
  if (!habilitada || !rec.visible || !paso) return null;
  return <SpotlightTour key={paso.k} targetRef={paso.ref} pose="presenta"
    placement="top" text={paso.t} {...rec.props(rec.paso)} />;
}

export default function Compras() {
  const celular = useCelular();
  const navigate = useNavigate();
  const { activeBusinessId } = useBusiness() || {};
  const bizId = Number(activeBusinessId) || null;
  const [q, setQ] = useState('');
  const [qListo, setQListo] = useState('');
  const [orden, setOrden] = useState('recientes');
  const [estado, setEstado] = useState({ cargando: true });
  const [elegido, setElegido] = useState(null);
  // «Analizar una lista» (pendiente #200): vive al lado de la lista, como la ficha.
  const [analizando, setAnalizando] = useState(false);
  const [porEnvase, setPorEnvaseEstado] = useState(leerModo);
  const setPorEnvase = (v) => { setPorEnvaseEstado(v); guardarModo(v); };
  const cache = useRef(new Map());

  // Escribir no dispara un pedido por letra: espera 250 ms.
  useEffect(() => { const t = setTimeout(() => setQListo(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  // Al cambiar de negocio se vuelve a la lista (la ficha es de otro negocio).
  useEffect(() => { cache.current.clear(); setElegido(null); }, [bizId]);

  useEffect(() => {
    if (!bizId) return undefined;
    const clave = `${bizId}|${qListo}|${orden}`;
    const guardado = cache.current.get(clave);
    if (guardado) { setEstado({ datos: guardado }); return undefined; }
    let vivo = true;
    // La lista anterior queda en pantalla mientras llega la nueva (no se vacía).
    setEstado((e) => ({ ...e, cargando: true, error: false }));
    api(`/insumos/precios-compra?q=${encodeURIComponent(qListo)}&orden=${orden}`)
      .then((d) => { if (!vivo) return; cache.current.set(clave, d); setEstado({ datos: d }); })
      .catch(() => { if (vivo) setEstado({ error: true }); });
    return () => { vivo = false; };
  }, [bizId, qListo, orden]);

  const lista = estado.datos?.insumos || [];
  const sinCompras = !qListo && !estado.cargando && !estado.error && estado.datos && lista.length === 0 && orden !== 'barato';
  // En la compu el detalle se abre debajo de la fila tocada (uno a la vez); en el celular, a pantalla completa.
  const elegidoId = elegido;
  useAbrirGuia('ia_precios_web', () => {
    if (!lista.length) return false;
    setAnalizando(false);
    setElegido(lista[0].id);
  }, !estado.cargando && lista.length > 0, 150);

  // «Ignorar este caso»: sale de la lista al instante; el servidor lo guarda y la lista se vuelve a pedir
  // (puede aparecer el siguiente negocio más barato). Se puede deshacer unos segundos.
  const [ignorado, setIgnorado] = useState(null);
  const [equivDe, setEquivDe] = useState(null);
  const refrescarBarato = () => {
    for (const c of [...cache.current.keys()]) if (c.endsWith('|barato')) cache.current.delete(c);
    api(`/insumos/precios-compra?q=&orden=barato`).then((d) => { cache.current.set(`${bizId}||barato`, d); if (orden === 'barato' && !qListo) setEstado({ datos: d }); }).catch(() => {});
  };
  const cuerpoCaso = (ins) => ({ negocio: ins.masBarato.negocio, unitOtro: ins.masBarato.unitOtro, unitMio: ins.masBarato.unitMio });
  const ignorar = (ins) => {
    setEstado((e) => (e.datos ? { ...e, datos: { ...e.datos, insumos: e.datos.insumos.filter((x) => x.id !== ins.id) } } : e));
    setIgnorado(ins);
    api(`/insumos/${ins.id}/precios-compra/ignorar`, { method: 'POST', body: cuerpoCaso(ins) }).then(refrescarBarato).catch(refrescarBarato);
  };
  const deshacer = () => {
    const ins = ignorado; setIgnorado(null);
    if (ins) api(`/insumos/${ins.id}/precios-compra/ignorar`, { method: 'DELETE', body: cuerpoCaso(ins) }).then(refrescarBarato).catch(refrescarBarato);
  };
  useEffect(() => { if (!ignorado) return undefined; const t = setTimeout(() => setIgnorado(null), 7000); return () => clearTimeout(t); }, [ignorado]);

  const buscador = (
    <div data-tour="com-buscar" style={{
      display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 12px', borderRadius: 9,
      border: `1.5px solid ${T.line}`, background: '#fff', flex: 1, minWidth: 0, width: celular ? '100%' : 320,
    }}>
      <span aria-hidden style={{ color: T.txt3, fontSize: 16 }}>⌕</span>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un insumo: huevo, queso…"
        aria-label="Buscar un insumo" style={{
          border: 'none', outline: 'none', flex: 1, minWidth: 0, fontSize: 16, fontFamily: 'inherit', color: T.txt, background: 'transparent',
        }} />
      {q && <button type="button" aria-label="Borrar búsqueda" onClick={() => setQ('')} style={{
        border: 'none', background: 'none', color: T.txt3, fontSize: 18, cursor: 'pointer', width: 44, height: 44, marginRight: -10,
      }}>×</button>}
    </div>
  );

  const chips = !qListo && !sinCompras && (
    <div data-tour="com-orden" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 10px' }}>
      {/* «Más inciden» (Diego 11/12/2026): lo que más plata se llevó en compras en 90 días. */}
      {/* «Más barato en otro» (Diego 11/12/2026): lo que otro negocio paga menos, ordenado por lo que te ahorrarías por mes. */}
      {[['recientes', 'Recientes'], ['subas', 'Más subieron'], ['inciden', 'Más inciden'], ['barato', 'Más barato en otro']].map(([v, t]) => (
        <button key={v} type="button" onClick={() => setOrden(v)} style={{
          height: celular ? 44 : 36, padding: celular ? '0 11px' : '0 16px', borderRadius: 22, whiteSpace: 'nowrap', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
          border: `1.5px solid ${orden === v ? T.celeste : T.line}`, background: orden === v ? T.celesteBg : '#fff',
          color: orden === v ? T.celesteDeep : T.txt2,
        }}>{t}</button>
      ))}
    </div>
  );

  const botonLista = !sinCompras && (
    <button type="button" data-tour="com-analizar" onClick={() => { setAnalizando(true); if (!celular) setElegido(null); }} style={{
      display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 52, padding: '8px 14px', marginBottom: 12,
      border: `1.5px solid ${analizando && !celular ? T.celeste : T.line}`, borderRadius: 12, background: analizando && !celular ? T.celesteBg : '#fff',
      cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
    }}>
      <span aria-hidden style={{ fontSize: 20 }}>📋</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, color: T.txt }}>Analizar una lista de precios</span>
        <span style={{ display: 'block', fontSize: 12, color: T.txt3 }}>Subila y te digo qué te conviene</span>
      </span>
      <span aria-hidden style={{ color: T.txt3, fontSize: 18 }}>›</span>
    </button>
  );

  const listaVista = (
    <div>
      {botonLista}
      {chips}
      {!sinCompras && <div style={{ margin: '0 0 10px' }}><SelectorModo porEnvase={porEnvase} onCambiar={setPorEnvase} alto={celular ? 44 : 34} /></div>}
      {qListo && estado.datos?.aproximado && !estado.cargando && (
        <div style={{ fontSize: 13, color: T.txt2, margin: '0 2px 8px' }}>
          No hay «{qListo}». Te mostramos lo más parecido.
        </div>
      )}
      {estado.error && <div style={{ padding: 16, color: T.txt2, fontSize: 14 }}>No pudimos traer las compras. Probá de nuevo en un rato.</div>}
      {sinCompras && <SinCompras onCargar={() => navigate('/gestion')} />}
      {!sinCompras && !estado.error && (
        <div data-tour="com-lista" style={{ border: `1px solid ${T.line}`, borderRadius: 12, overflow: 'hidden', background: '#fff', opacity: estado.cargando && lista.length ? 0.6 : 1 }}>
          {estado.cargando && !lista.length && <div style={{ padding: 16, color: T.txt3, fontSize: 14 }}>Cargando…</div>}
          {!estado.cargando && !qListo && orden === 'barato' && !lista.length && (
            <div style={{ padding: 16, color: T.txt2, fontSize: 14 }}>Ningún otro negocio pagó menos lo que más comprás. Bien ahí.</div>
          )}
          {!estado.cargando && qListo && !lista.length && (
            <div style={{ padding: 16, color: T.txt2, fontSize: 14 }}>No encontramos «{qListo}» entre los insumos con compras del último año.</div>
          )}
          {lista.map((ins) => {
            const abierto = ins.id === elegidoId;
            return (
              <React.Fragment key={ins.id}>
                <div id={`com-fila-${ins.id}`} style={{ scrollMarginTop: 72 }}>
                  <FilaInsumo ins={ins} porEnvase={porEnvase} orden={qListo ? null : orden}
                    onIgnorar={!qListo && orden === 'barato' ? ignorar : undefined}
                    onEquivalencia={!qListo && orden === 'barato' ? setEquivDe : undefined}
                    elegido={abierto} abierto={abierto}
                    onClick={() => {
                      const abrir = !abierto;
                      setElegido(abrir ? ins.id : null);
                      // Que la fila quede arriba y el detalle a la vista, sin tener que subir a buscarlo.
                      if (abrir) requestAnimationFrame(() => document.getElementById(`com-fila-${ins.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                    }} />
                </div>
                {abierto && <Ficha insumoId={ins.id} porEnvase={porEnvase} onModo={setPorEnvase} enLinea celular={celular} />}
              </React.Fragment>
            );
          })}
        </div>
      )}
      {equivDe && (
        <Equivalencia ins={equivDe} celular={celular} factor={porEnvase && equivDe.envase ? equivDe.envase.factor : 1}
          unidadTxt={unidadDe(equivDe, porEnvase)} onCerrar={() => setEquivDe(null)}
          onListo={() => { setEquivDe(null); refrescarBarato(); }} />
      )}
      {ignorado && (
        <div role="status" style={{
          position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 1300, maxWidth: 'calc(100vw - 32px)',
          display: 'flex', alignItems: 'center', gap: 14, padding: '0 8px 0 16px', minHeight: 48, borderRadius: 12,
          background: '#1f2933', color: '#fff', fontSize: 13.5, boxShadow: '0 6px 20px rgba(0,0,0,.25)',
        }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Ignorado: {ignorado.nombre}</span>
          <button type="button" onClick={deshacer} style={{
            height: 44, padding: '0 10px', border: 'none', background: 'none', color: T.celeste, fontWeight: 700,
            fontSize: 13.5, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
          }}>Deshacer</button>
        </div>
      )}
      {!sinCompras && !qListo && lista.length > 0 && (
        <div style={{ fontSize: 12, color: T.txt3, marginTop: 8 }}>
          {orden === 'barato'
            ? 'Lo que otro negocio (tuyo o de Lazarillo) pagó menos en su última compra, sin impuestos, ordenado por lo que te ahorrarías por mes.'
            : orden === 'inciden' ? 'Lo que más plata se llevó en compras en los últimos 90 días.'
              : 'Lo comprado en los últimos 90 días. Para ver otro insumo, buscalo.'}
        </div>
      )}
    </div>
  );

  if (!bizId) return <div style={{ padding: 24, color: T.txt2 }}>Elegí un negocio para ver sus compras.</div>;

  // Celular desde «Analizar una lista»: la ficha ocupa la pantalla. El análisis de la lista sigue montado
  // (oculto) para que al volver de la ficha estén los mismos resultados.
  // En el celular también se despliega debajo de la fila (Diego 14/12/2026); a pantalla completa solo desde «Analizar».
  if (celular && analizando) {
    return (
      <div style={{ padding: '0 14px', color: T.txt }}>
        {elegido && <Ficha insumoId={elegido} celular onVolver={() => setElegido(null)} porEnvase={porEnvase} onModo={setPorEnvase} />}
        {analizando && (
          <div style={{ display: elegido ? 'none' : 'block' }}>
            <AnalizarLista celular onVolver={() => setAnalizando(false)} onVerInsumo={(id) => setElegido(id)} />
          </div>
        )}
        <GuiaPasoIaPreciosWeb activo={Boolean(elegido)} />
      </div>
    );
  }

  return (
    <div style={{ padding: celular ? '14px 14px 32px' : '22px 28px 40px', color: T.txt, maxWidth: 960, margin: '0 auto' }}>
      <EncabezadoPagina
        titulo={<span data-tour="com-titulo">Compras</span>}
        bajada="¿Cuánto pagás cada insumo? En este negocio y en los otros."
        acciones={buscador}
      />
      {celular ? listaVista : (
        // Una sola columna (Diego 14/12/2026: «abajo de todo tocás y el detalle a la derecha no lo ves»).
        <div>
          {analizando
            ? <AnalizarLista onVolver={() => setAnalizando(false)} onVerInsumo={(id) => { setAnalizando(false); setElegido(id); }} />
            : listaVista}
        </div>
      )}
      <GuiaPasoCompras activo={!estado.cargando} sinDatos={sinCompras} />
      <GuiaPasoIaPreciosWeb activo={!estado.cargando && Boolean(elegidoId) && !analizando} />
    </div>
  );
}
