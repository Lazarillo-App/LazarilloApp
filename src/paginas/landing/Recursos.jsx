// src/paginas/landing/Recursos.jsx
// Pestaña «Recursos» de la página pública (Diego 15/12/2026, SEO): herramientas gratis para el dueño
// gastronómico y, más adelante, guías. Cada herramienta tiene su dirección (/recursos/<slug>) para que
// Google la encuentre sola. Los textos viven en textos.js (los usa también el prerender).
// Sin MUI: la página pública tiene que cargar liviana.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { RECURSOS } from '@/componentes/landing-demos/textos';
import { tipearImporte, numeroDeImporte } from '@/componentes/importeTexto';

const NB = String.fromCharCode(160);
const pesos = (n, dec = 0) => '$' + NB + (dec ? Number(n) || 0 : Math.round(Number(n) || 0)).toLocaleString('es-AR', { maximumFractionDigits: dec });
const pct = (n, d = 1) => (Number(n) || 0).toLocaleString('es-AR', { maximumFractionDigits: d }) + NB + '%';
const nro = (t) => { const n = parseFloat(String(t ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const plata = (t) => { const n = numeroDeImporte(t); return n === '' ? 0 : n; };
const soloNumero = (v) => v.replace(/[^\d.,]/g, '');

const CSS = `
.rec{background:var(--paper);padding:56px 0 80px;}
.rec h2.rt{font-family:'Sora',system-ui,sans-serif;font-size:26px;color:var(--ink);margin:0 0 18px;letter-spacing:-.3px;}
.rgrid3{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:56px;}
.rcard{display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:24px;text-decoration:none;color:var(--body);transition:transform .15s,box-shadow .15s;}
.rcard:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(21,33,62,.10);}
.rcard .ric{font-size:30px;}
.rcard b{font-family:'Sora',system-ui,sans-serif;font-size:19px;color:var(--ink);}
.rcard p{margin:0;font-size:15px;line-height:1.5;}
.rcard .rir{margin-top:auto;font-weight:700;color:var(--skydeep);font-size:15px;}
.rguias{list-style:none;margin:0;padding:0;background:#fff;border:1px solid var(--line);border-radius:18px;}
.rguias li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 22px;border-top:1px solid var(--line);font-size:16px;color:var(--ink);font-weight:600;}
.rguias li:first-child{border-top:none;}
.rguias a{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;color:var(--ink);text-decoration:none;}
.rguias a:hover{color:var(--skydeep);}
.rguias a span{font-weight:700;color:var(--skydeep);white-space:nowrap;font-size:15px;}
.rguias li.prox{color:#8a93a6;}
.rart{max-width:760px;}
.rart h2{font-family:'Sora',system-ui,sans-serif;font-size:24px;color:var(--ink);margin:36px 0 12px;letter-spacing:-.2px;}
.rart h2:first-child{margin-top:0;}
.rart p{font-size:17px;line-height:1.65;color:var(--body);margin:0 0 14px;}
.rcalcl{display:flex;align-items:center;gap:16px;margin:30px 0 0;background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;text-decoration:none;color:var(--ink);}
.rcalcl:hover{box-shadow:0 10px 24px rgba(21,33,62,.08);}
.rcalcl .ric{font-size:28px;}
.rcalcl b{font-family:'Sora',system-ui,sans-serif;font-size:17px;display:block;}
.rcalcl small{font-size:14px;color:var(--body);}
.rcalcl span.rir{margin-left:auto;font-weight:700;color:var(--skydeep);white-space:nowrap;}
@media(max-width:600px){.rcalcl{flex-wrap:wrap;} .rcalcl span.rir{margin-left:0;} .rart p{font-size:16px;}}
.rguias em{font-style:normal;font-size:11.5px;letter-spacing:.5px;text-transform:uppercase;font-weight:700;color:#8a93a6;background:var(--paper);border-radius:99px;padding:4px 10px;white-space:nowrap;}
.rcalc{background:#fff;border:1px solid var(--line);border-radius:20px;padding:28px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;box-shadow:0 10px 30px rgba(21,33,62,.06);}
.rcalc.una{grid-template-columns:minmax(0,1fr) minmax(0,1fr);}
.rcalc > *,.rfila > *,.rcampos > *{min-width:0;}
.rlbl{display:block;font-size:12.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#6b7386;margin-bottom:6px;}
.rin{display:flex;align-items:center;min-width:0;height:44px;border:1px solid rgba(21,33,62,.2);border-radius:10px;background:#fff;padding:0 12px;gap:6px;}
.rin:focus-within{border-color:var(--sky);box-shadow:0 0 0 3px rgba(91,194,234,.2);}
.rin span{color:#6b7386;font-weight:600;font-size:15px;white-space:nowrap;}
.rin input{flex:1;min-width:0;width:100%;border:none;outline:none;font:600 16px 'Archivo',system-ui,sans-serif;color:var(--ink);text-align:right;background:transparent;font-variant-numeric:tabular-nums;}
.rin input.izq{text-align:left;}
.rin select{border:none;background:transparent;font:600 13px 'Archivo',system-ui,sans-serif;color:var(--skydeep);cursor:pointer;outline:none;}
.rcampos{display:grid;gap:16px;}
.rcampos.dos{grid-template-columns:1fr 1fr;}
.rcampos.dos .rlbl,[data-tres] .rlbl{text-align:center;}
.rfila{display:grid;grid-template-columns:1.3fr 1.6fr .9fr .8fr .9fr 32px;gap:10px;align-items:end;margin-bottom:10px;}
.rfila .rcosto{height:44px;display:flex;align-items:center;justify-content:flex-end;font-weight:700;color:var(--ink);font-variant-numeric:tabular-nums;}
.rfila .rx{height:44px;width:32px;border:none;background:transparent;color:#9aa2b3;font-size:20px;cursor:pointer;border-radius:8px;}
.rfila .rx:hover{background:var(--paper);color:#c23b3b;}
.rfila .rlbl{text-align:center;}
.rfila .rlbl.izq{text-align:left;}
.rcel{display:none;}
.rin select{max-width:74px;}
.rmas{border:1.5px dashed rgba(21,33,62,.25);background:transparent;border-radius:10px;height:44px;padding:0 16px;font:600 14px 'Sora',system-ui,sans-serif;color:var(--skydeep);cursor:pointer;}
.rres{background:var(--navy);color:#fff;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:14px;}
.rres .rk{font-size:12.5px;letter-spacing:.4px;text-transform:uppercase;font-weight:700;color:rgba(255,255,255,.6);}
.rres .rv{font-family:'Sora',system-ui,sans-serif;font-size:34px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;}
.rres .rv.bien{color:#3DBE8B;} .rres .rv.mal{color:#E5484D;} .rres .rv.sky{color:var(--sky);}
.rres .rs{font-size:14.5px;color:rgba(255,255,255,.75);line-height:1.45;}
.rres hr{border:none;border-top:1px solid rgba(255,255,255,.14);margin:2px 0;width:100%;}
.rgauge{position:relative;height:10px;border-radius:5px;background:rgba(255,255,255,.12);margin-top:4px;}
.rgauge i{position:absolute;top:0;bottom:0;}
.rgauge .f{left:40%;width:20%;background:#3DBE8B;border-radius:2px;}
.rgauge .m{top:-5px;bottom:-5px;width:4px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 0 2px var(--navy);}
.rejes{display:flex;justify-content:space-between;font-size:11.5px;color:rgba(255,255,255,.5);}
.rmodo{display:inline-flex;background:var(--paper);border-radius:99px;padding:4px;gap:4px;margin-bottom:18px;}
.rmodo button{border:none;background:transparent;border-radius:99px;height:36px;padding:0 16px;font:600 14px 'Sora',system-ui,sans-serif;color:#6b7386;cursor:pointer;}
.rmodo button.on{background:#fff;color:var(--ink);box-shadow:0 2px 8px rgba(21,33,62,.12);}
.rnota{font-size:13.5px;color:#6b7386;margin:14px 0 0;line-height:1.45;}
.rexp{max-width:760px;margin:44px 0 0;}
.rexp h2{font-family:'Sora',system-ui,sans-serif;font-size:24px;color:var(--ink);margin:0 0 12px;}
.rexp p{font-size:16.5px;line-height:1.6;color:var(--body);margin:0 0 14px;}
.rcierre{margin-top:28px;background:#fff;border:1px solid var(--line);border-left:4px solid var(--sky);border-radius:14px;padding:20px 22px;display:flex;align-items:center;justify-content:space-between;gap:18px;}
.rcierre p{margin:0;font-size:16px;line-height:1.5;color:var(--ink);font-weight:600;}
.rotras{margin-top:40px;}
.rotras .rgrid3{grid-template-columns:repeat(2,1fr);margin-bottom:0;}
[data-tres]{grid-template-columns:repeat(3,minmax(0,1fr));}
@media(max-width:900px){
  .rgrid3,.rotras .rgrid3{grid-template-columns:1fr;}
  .rcalc,.rcalc.una{grid-template-columns:1fr;padding:20px;}
  .rfila{grid-template-columns:1fr 1fr;background:var(--paper);border-radius:12px;padding:12px;gap:10px;position:relative;}
  .rfila .rnom{grid-column:1 / -1;padding-right:36px;}
  .rfila .rprecio{grid-column:1 / -1;}
  .rfila .rx{position:absolute;top:8px;right:8px;}
  .rfila .rlbl{text-align:left;}
  .rfila .rcosto{justify-content:flex-start;}
  .rcab{display:none;}
  .rcel{display:inline;} span.rlbl.rcel{display:block;}
  .rfila .rcosto{grid-column:1 / -1;height:auto;}
  .rres{order:-1;}
  .rcierre{flex-direction:column;align-items:flex-start;}
}
@media(max-width:420px){.rres .rv{font-size:30px;} [data-tres]{gap:8px;} .rlbl{font-size:11.5px;}}
`;

function Pesos({ value, onChange, label, sufijo }) {
  return (
    <label>
      {label && <span className="rlbl">{label}</span>}
      <div className="rin"><span>$</span><input inputMode="decimal" value={value} onChange={(e) => onChange(tipearImporte(e))} />{sufijo}</div>
    </label>
  );
}
function Numero({ value, onChange, label, unidad, className }) {
  return (
    <label className={className}>
      {label && <span className="rlbl">{label}</span>}
      <div className="rin"><input inputMode="decimal" value={value} onChange={(e) => onChange(soloNumero(e.target.value))} />{unidad && <span>{unidad}</span>}</div>
    </label>
  );
}

// Barra 0–50 % con la franja sana 20–30 %, igual que la sección del precio de la home.
function Franja({ valor }) {
  const izq = Math.max(0, Math.min(100, (valor / 50) * 100));
  return (
    <div>
      <div className="rgauge"><i className="f" /><i className="m" style={{ left: izq + '%' }} /></div>
      <div className="rejes" style={{ marginTop: 6 }}><span>0 %</span><span>20–30 %</span><span>50 %</span></div>
    </div>
  );
}

const UNIDADES = { kg: ['/ kg', 'g', 1000], l: ['/ litro', 'ml', 1000], u: ['/ unidad', 'u', 1] };
const EJEMPLO_PLATO = [
  { n: 'Carne picada', p: '14.000', u: 'kg', c: '180', m: '0' },
  { n: 'Pan de papa', p: '600', u: 'u', c: '1', m: '0' },
  { n: 'Cheddar', p: '16.000', u: 'kg', c: '40', m: '0' },
  { n: 'Papas', p: '1.500', u: 'kg', c: '250', m: '20' },
];
const costoFila = (f) => {
  const [, , div] = UNIDADES[f.u];
  const rinde = 1 - Math.min(nro(f.m), 95) / 100;
  return (plata(f.p) * nro(f.c)) / div / rinde;
};

function PrecioPlato() {
  const [filas, setFilas] = useState(EJEMPLO_PLATO);
  const [venta, setVenta] = useState('15.000');
  const cambiar = (i, k, v) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  const costo = filas.reduce((a, f) => a + costoFila(f), 0);
  const precio = plata(venta);
  const fc = precio > 0 ? (costo / precio) * 100 : 0;
  const estado = !precio ? null : fc > 30 ? ['mal', 'Pasado del límite: el precio quedó corto.'] : fc >= 20 ? ['bien', 'Adentro de la franja sana.'] : ['bien', 'Plato estrella, si se vende.'];
  return (
    <div className="rcalc">
      <div>
        <div className="rfila rcab">
          <span className="rlbl izq">Ingrediente</span><span className="rlbl">Precio de compra</span><span className="rlbl">En el plato</span><span className="rlbl">Merma</span><span className="rlbl">Costo</span><span />
        </div>
        {filas.map((f, i) => (
          <div className="rfila" key={i}>
            <label className="rnom"><span className="rlbl izq" style={{ display: 'none' }}>Ingrediente</span>
              <div className="rin"><input className="izq" value={f.n} placeholder="Ingrediente" onChange={(e) => cambiar(i, 'n', e.target.value)} /></div>
            </label>
            <div className="rprecio">
              <div className="rin"><span>$</span><input inputMode="decimal" value={f.p} aria-label="Precio de compra" onChange={(e) => cambiar(i, 'p', tipearImporte(e))} />
                <select value={f.u} aria-label="Unidad de compra" onChange={(e) => cambiar(i, 'u', e.target.value)}>
                  {Object.entries(UNIDADES).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}
                </select>
              </div>
            </div>
            <div><span className="rlbl rcel">En el plato</span><Numero value={f.c} onChange={(v) => cambiar(i, 'c', v)} unidad={UNIDADES[f.u][1]} /></div>
            <div><span className="rlbl rcel">Merma</span><Numero value={f.m} onChange={(v) => cambiar(i, 'm', v)} unidad="%" /></div>
            <div className="rcosto"><span className="rcel">Costo&nbsp;</span>{pesos(costoFila(f))}</div>
            <button type="button" className="rx" aria-label="Quitar ingrediente" onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button type="button" className="rmas" onClick={() => setFilas((fs) => [...fs, { n: '', p: '', u: 'kg', c: '', m: '0' }])}>+ Agregar ingrediente</button>
        <div style={{ maxWidth: 280, marginTop: 22 }}><Pesos label="Precio de venta (opcional)" value={venta} onChange={setVenta} /></div>
        <p className="rnota">Usá precios con IVA en las compras y en la venta, o sin IVA en los dos.</p>
      </div>
      <div className="rres">
        <span className="rk">Te cuesta el plato</span>
        <span className="rv sky">{pesos(costo)}</span>
        {precio > 0 && (<>
          <hr />
          <span className="rk">Food cost a {pesos(precio)}</span>
          <span className={'rv ' + estado[0]}>{pct(fc)}</span>
          <Franja valor={fc} />
          <span className="rs">{estado[1]}</span>
        </>)}
        <hr />
        <span className="rk">Para quedar entre 20 y 30 %</span>
        <span className="rs">Vendelo entre <b style={{ color: '#fff' }}>{pesos(costo / 0.3)}</b> y <b style={{ color: '#fff' }}>{pesos(costo / 0.2)}</b>.</span>
      </div>
    </div>
  );
}

function Merma() {
  const [modo, setModo] = useState('peso');
  const [precio, setPrecio] = useState('12.000');
  const [ini, setIni] = useState('10');
  const [fin, setFin] = useState('7,5');
  const [porc, setPorc] = useState('25');
  const merma = modo === 'peso' ? (nro(ini) > 0 ? Math.max(0, ((nro(ini) - nro(fin)) / nro(ini)) * 100) : 0) : nro(porc);
  const m = Math.min(merma, 95);
  const real = plata(precio) / (1 - m / 100);
  const extra = m > 0 ? (1 / (1 - m / 100) - 1) * 100 : 0;
  return (
    <div className="rcalc una">
      <div>
        <div className="rmodo" role="tablist">
          <button type="button" role="tab" aria-selected={modo === 'peso'} className={modo === 'peso' ? 'on' : ''} onClick={() => setModo('peso')}>Con el peso</button>
          <button type="button" role="tab" aria-selected={modo === 'pct'} className={modo === 'pct' ? 'on' : ''} onClick={() => setModo('pct')}>Ya sé el %</button>
        </div>
        <div className="rcampos">
          <Pesos label="Precio de compra" value={precio} onChange={setPrecio} sufijo={<span>por kg</span>} />
          {modo === 'peso' ? (
            <div className="rcampos dos">
              <Numero label="Peso al comprar" value={ini} onChange={setIni} unidad="kg" />
              <Numero label="Peso ya limpio" value={fin} onChange={setFin} unidad="kg" />
            </div>
          ) : (
            <Numero label="Merma" value={porc} onChange={setPorc} unidad="%" />
          )}
        </div>
        <p className="rnota">Pesá el insumo como llega y otra vez listo para usar (limpio, deshuesado, pelado o cocido, según la receta).</p>
      </div>
      <div className="rres">
        <span className="rk">Merma</span>
        <span className="rv mal">{pct(merma)}</span>
        <span className="rs">Rinde el {pct(100 - m)} de lo que comprás.</span>
        <hr />
        <span className="rk">El kilo que usás te sale</span>
        <span className="rv sky">{pesos(real)}</span>
        <span className="rs">{extra > 0 ? <>Un {pct(extra, 0)} más que lo que dice la factura ({pesos(plata(precio))}).</> : 'Sin merma, cuesta lo mismo que en la factura.'}</span>
      </div>
    </div>
  );
}

function Aumentar() {
  const [c, setC] = useState('30');
  const [s, setS] = useState('30');
  const [e, setE] = useState('25');
  const [ic, setIc] = useState('8');
  const [is, setIs] = useState('5');
  const [ie, setIe] = useState('3');
  const C = nro(c) / 100, S = nro(s) / 100, E = nro(e) / 100;
  const queda = 1 - C - S - E;
  const nuevo = C * (1 + nro(ic) / 100) + S * (1 + nro(is) / 100) + E * (1 + nro(ie) / 100);
  const base = C + S + E;
  const aumento = base > 0 ? (nuevo / base - 1) * 100 : 0;
  const sinAumentar = (1 - nuevo) * 100;
  return (
    <div className="rcalc una">
      <div>
        <span className="rlbl" style={{ marginBottom: 12 }}>De cada $ 100 que vendés, ¿cuánto se va en…?</span>
        <div className="rcampos" style={{ marginBottom: 22 }} data-tres="1">
          <Numero label="Mercadería" value={c} onChange={setC} unidad="%" />
          <Numero label="Sueldos" value={s} onChange={setS} unidad="%" />
          <Numero label="Gastos fijos" value={e} onChange={setE} unidad="%" />
        </div>
        <span className="rlbl" style={{ marginBottom: 12 }}>¿Cuánto subió cada uno?</span>
        <div className="rcampos" data-tres="1">
          <Numero label="Mercadería" value={ic} onChange={setIc} unidad="%" />
          <Numero label="Sueldos" value={is} onChange={setIs} unidad="%" />
          <Numero label="Gastos fijos" value={ie} onChange={setIe} unidad="%" />
        </div>
        <p className="rnota">Gastos fijos: alquiler, servicios, impuestos, sistemas. Hoy te quedan {pesos(queda * 100, 2)} de cada $ 100{queda < 0 ? ': estás perdiendo plata antes de aumentar.' : '.'}</p>
      </div>
      <div className="rres">
        <span className="rk">Subí la carta</span>
        <span className="rv sky">{pct(aumento)}</span>
        <span className="rs">Así te sigue quedando {pct(queda * 100)} de lo que vendés.</span>
        <hr />
        <span className="rk">Si no aumentás</span>
        <span className={'rv ' + (sinAumentar < queda * 100 ? 'mal' : 'bien')}>{pesos(sinAumentar, 2)}</span>
        <span className="rs">te quedan de cada $ 100 (hoy {pesos(queda * 100, 2)}).</span>
      </div>
    </div>
  );
}

function Guias({ sin }) {
  return (
    <ul className="rguias">
      {RECURSOS.guias.filter((g) => g.slug !== sin || !sin).map((g) => (g.slug
        ? <li key={g.t}><Link to={`/recursos/${g.slug}`}>{g.t}<span>Leer →</span></Link></li>
        : <li key={g.t} className="prox">{g.t}<em>Próximamente</em></li>))}
    </ul>
  );
}

const CALCULADORA = { 'precio-de-un-plato': PrecioPlato, 'costo-con-merma': Merma, 'cuanto-aumentar': Aumentar };

function Tarjeta({ h }) {
  return (
    <Link className="rcard" to={`/recursos/${h.slug}`}>
      <span className="ric">{h.ic}</span><b>{h.t}</b><p>{h.d}</p><span className="rir">Usar gratis →</span>
    </Link>
  );
}

export default function Recursos({ pathname, onDemo }) {
  const slug = pathname.replace(/^\/recursos\/?/, '').replace(/\/+$/, '');
  const h = RECURSOS.herramientas.find((x) => x.slug === slug);
  const guia = !h && RECURSOS.guias.find((x) => x.slug && x.slug === slug);
  const Calc = h && CALCULADORA[h.slug];
  const calcGuia = guia && RECURSOS.herramientas.find((x) => x.slug === guia.calc);
  React.useEffect(() => { document.title = h ? h.title : guia ? guia.title : `${RECURSOS.titulo} · Lazarillo`; }, [h, guia]);
  return (
    <>
      <style>{CSS}</style>
      <section className="asesores ases-top funcs-top">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>{h || guia ? <><Link to="/recursos" style={{ color: 'inherit', textDecoration: 'none' }}>Recursos</Link> · {h ? 'Herramienta gratis' : 'Guía'}</> : 'Recursos'}</div>
          <h1>{h ? h.t : guia ? guia.t : <>Hacé las cuentas<br /><span>que mueven tu resultado.</span></>}</h1>
          <p className="sub">{h ? h.d : guia ? guia.intro : RECURSOS.bajada}</p>
        </div>
      </section>
      <section className="rec">
        <div className="wrap">
          {h ? (
            <>
              <Calc />
              <div className="rexp">
                <h2>Cómo se calcula</h2>
                {h.explica.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
                <div className="rcierre">
                  <p>{h.cierre}</p>
                  <button type="button" className="btn btn-sky" onClick={onDemo} style={{ whiteSpace: 'nowrap' }}>Pedí una demo</button>
                </div>
              </div>
              <div className="rotras">
                <h2 className="rt">Otras herramientas</h2>
                <div className="rgrid3">{RECURSOS.herramientas.filter((x) => x.slug !== h.slug).map((x) => <Tarjeta key={x.slug} h={x} />)}</div>
              </div>
            </>
          ) : guia ? (
            <>
              <article className="rart">
                {guia.secciones.map(([t, ps]) => (
                  <React.Fragment key={t}><h2>{t}</h2>{ps.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}</React.Fragment>
                ))}
                {calcGuia && (
                  <Link className="rcalcl" to={`/recursos/${calcGuia.slug}`}>
                    <span className="ric">{calcGuia.ic}</span>
                    <div><b>{calcGuia.t}</b><small>Hacé la cuenta con tus números, gratis.</small></div>
                    <span className="rir">Usar →</span>
                  </Link>
                )}
                <div className="rcierre">
                  <p>{guia.cierre}</p>
                  <button type="button" className="btn btn-sky" onClick={onDemo} style={{ whiteSpace: 'nowrap' }}>Pedí una demo</button>
                </div>
              </article>
              <div className="rotras">
                <h2 className="rt">Otras guías</h2>
                <Guias sin={guia.slug} />
              </div>
            </>
          ) : (
            <>
              <h2 className="rt">Herramientas gratis</h2>
              <div className="rgrid3">{RECURSOS.herramientas.map((x) => <Tarjeta key={x.slug} h={x} />)}</div>
              <h2 className="rt">Guías</h2>
              <Guias />
            </>
          )}
        </div>
      </section>
    </>
  );
}
