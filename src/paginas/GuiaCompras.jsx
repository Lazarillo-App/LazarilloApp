// src/paginas/GuiaCompras.jsx — /guias/compras (pública, con o sin sesión)
// Guía «Por qué cargar tus compras y gastos en Lazarillo» (Diego 04/12/2026: la carga de compras es,
// junto con las recetas, la puerta de entrada a Lazarillo; los clientes tienen que ver la ventaja
// de cargarlas acá). Una sola fuente para la web y el PDF: «Guardar en PDF» imprime esta misma
// página con su hoja de estilos de impresión (A4).
// Los números son de un bar de ejemplo (nunca de un cliente real).
import React from 'react';
import { Link } from 'react-router-dom';
import LOGO from '@/assets/brand/logo.png';
import DOG from '@/assets/brand/anthony.png';
import { BASE } from '@/servicios/apiBase';

// Capturas del Manual (Negocio DEMO), servidas por el back de cada entorno.
const img = (id) => `${String(BASE).replace(/\/api\/?$/, '')}/api/manual/imagen/${id}`;

const css = `@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Archivo:wght@400;500;600;700&display=swap');
.gc{--navy:#12111F;--ink:#15213E;--sky:#5BC2EA;--skydeep:#2492C8;--paper:#F2F4F7;--body:#3C4150;--line:#E2E9F2;--ok:#0F8A4F;--bad:#C83A3A;--warn:#B7791F;
  font-family:'Archivo',system-ui,-apple-system,sans-serif;color:var(--body);background:#fff;line-height:1.55;-webkit-font-smoothing:antialiased;min-height:100vh}
.gc *{box-sizing:border-box;margin:0;padding:0}
.gc h1,.gc h2,.gc h3,.gc .kick,.gc .btn,.gc .num{font-family:'Sora',system-ui,sans-serif}
.gc .wrap{max-width:1040px;margin:0 auto;padding:0 24px}
.gc .kick{font-size:12.5px;letter-spacing:2.5px;text-transform:uppercase;font-weight:600;color:var(--skydeep)}
.gc .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;font-weight:600;font-size:15px;text-decoration:none;border-radius:50px;padding:12px 24px;cursor:pointer;border:none}
.gc .btn-sky{background:var(--sky);color:var(--ink)}
.gc .btn-ghost{border:1.5px solid rgba(255,255,255,.45);color:#fff;background:transparent}
.gc .btn-line{border:1.5px solid var(--line);color:var(--ink);background:#fff}
.gc nav{background:var(--navy);border-bottom:1px solid rgba(255,255,255,.08)}
.gc nav .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.gc nav img{height:34px;display:block}
.gc nav .btn{min-height:40px;padding:9px 18px;font-size:14px}
.gc .hero{background:var(--navy);color:#fff;padding:56px 0 64px}
.gc .hero .wrap{display:grid;grid-template-columns:1fr 200px;gap:24px;align-items:center}
.gc .hero h1{font-size:44px;line-height:1.1;font-weight:700;margin:14px 0 16px;letter-spacing:-.5px}
.gc .hero h1 span{color:var(--sky)}
.gc .hero p.lead{font-size:18px;color:rgba(255,255,255,.82);max-width:640px}
.gc .hero .acc{display:flex;gap:12px;flex-wrap:wrap;margin-top:26px}
.gc .hero img.dog{width:190px;justify-self:end}
.gc section{padding:56px 0}
.gc section.gris{background:var(--paper)}
.gc h2{font-size:30px;line-height:1.2;color:var(--ink);font-weight:700;margin:10px 0 12px;letter-spacing:-.3px}
.gc p.sub{font-size:17px;max-width:720px;margin-bottom:26px}
.gc b{color:var(--ink)}
.gc .tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.gc .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px 20px 18px;box-shadow:0 2px 10px rgba(21,33,62,.05);break-inside:avoid}
.gc .card h3{font-size:17px;color:var(--ink);margin:10px 0 6px;font-weight:700}
.gc .card p{font-size:14.5px}
.gc .ico{width:42px;height:42px;border-radius:12px;background:#E6F5FC;color:var(--skydeep);display:flex;align-items:center;justify-content:center;font-size:22px}
.gc .flujo{display:grid;grid-template-columns:220px 40px minmax(0,1fr);gap:0;align-items:center;margin-top:8px}
.gc .factura{background:var(--ink);color:#fff;border-radius:16px;padding:20px;break-inside:avoid}
.gc .factura .t{font-family:'Sora','Archivo',system-ui,sans-serif;font-weight:700;font-size:16px;margin-bottom:10px}
.gc .factura .r{display:flex;justify-content:space-between;font-size:13.5px;padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.18);gap:10px}
.gc .factura .r:last-child{border:none;font-weight:700;color:var(--sky)}
.gc .flecha{text-align:center;font-size:26px;color:var(--skydeep)}
.gc .tres .n{font-family:'Sora','Archivo',system-ui,sans-serif;font-size:12px;font-weight:700;color:#fff;background:var(--skydeep);border-radius:20px;padding:3px 10px;display:inline-block}
.gc .dos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;align-items:start}
.gc table{width:100%;border-collapse:collapse;font-size:14.5px;font-variant-numeric:tabular-nums}
.gc th{background:transparent!important;color:#8696B2!important;font-family:'Sora','Archivo',system-ui,sans-serif;font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:#8696B2;font-weight:600;text-align:right;padding:8px 10px;border-bottom:1px solid var(--line)}
.gc th:first-child,.gc td:first-child{text-align:left}
.gc td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
.gc td:first-child{white-space:normal}
.gc tr.tot td{font-weight:700;color:var(--ink);border-bottom:none;border-top:2px solid var(--ink)}
.gc .sube{color:var(--bad);font-weight:700}
.gc .baja{color:var(--ok);font-weight:700}
.gc .vacio{color:#A9B4C6}
.gc .grande{display:flex;gap:14px;flex-wrap:wrap;margin-top:18px}
.gc .kpi{flex:1 1 180px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;break-inside:avoid}
.gc .kpi .l{font-size:12.5px;color:#8696B2;text-transform:uppercase;letter-spacing:.5px;font-weight:600}
.gc .kpi .v{font-family:'Sora','Archivo',system-ui,sans-serif;font-size:26px;font-weight:700;color:var(--ink);white-space:nowrap}
.gc .kpi .v.rojo{color:var(--bad)}
.gc .kpi .d{font-size:13px}
.gc .nota{background:#EEF8FD;border:1px solid #bfdcef;border-radius:12px;padding:14px 16px;font-size:14.5px;color:#1E5F80;margin-top:18px;break-inside:avoid}
.gc .nota b{color:#164a64}
.gc figure{margin:22px 0 0;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 2px 10px rgba(21,33,62,.06);break-inside:avoid}
.gc figure img{display:block;width:100%}
.gc figcaption{font-size:13px;color:#6B7A93;padding:8px 14px;border-top:1px solid var(--line);background:#FAFCFE}
.gc ol.pasos{list-style:none;counter-reset:p;display:grid;gap:12px;max-width:760px}
.gc ol.pasos li{counter-increment:p;display:grid;grid-template-columns:36px 1fr;gap:12px;align-items:start;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;font-size:15px;break-inside:avoid}
.gc ol.pasos li::before{content:counter(p);width:32px;height:32px;border-radius:16px;background:var(--sky);color:var(--ink);font-family:'Sora','Archivo',system-ui,sans-serif;font-weight:800;display:flex;align-items:center;justify-content:center}
.gc .cierre{background:var(--navy);color:#fff;text-align:center;padding:56px 0}
.gc .cierre h2{color:#fff}
.gc .cierre p{color:rgba(255,255,255,.8);font-size:17px;max-width:640px;margin:0 auto 24px}
.gc footer{font-size:12.5px;color:#8696B2;text-align:center;padding:18px 0 26px}
.gc .solo-pdf{display:none}
@media screen and (max-width:820px){
  .gc .hero .wrap{grid-template-columns:1fr}.gc .hero img.dog{display:none}
  .gc .hero h1{font-size:32px}.gc h2{font-size:25px}
  .gc .tres,.gc .dos{grid-template-columns:1fr}
  .gc .flujo{grid-template-columns:1fr}.gc .flecha{transform:rotate(90deg);padding:6px 0}
  .gc section{padding:40px 0}.gc .wrap{padding:0 16px}
  .gc td,.gc th{padding:8px 6px}.gc table{font-size:13.5px}
}
@media print{
  /* PDF en 2 carillas (Diego 04/12/2026): sin capturas, todo más compacto. La web queda completa. */
  @page{size:A4;margin:9mm 10mm}
  html,body,#root{zoom:1!important;background:#fff!important}
  .gc{font-size:10.5px;line-height:1.4;min-height:0}
  .gc *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .gc .no-pdf,.gc nav,.gc figure,.gc .hero img.dog{display:none!important}
  .gc .solo-pdf{display:block}
  .gc figure.en-pdf{display:block!important;margin-top:8px;border-radius:10px}
  .gc figure.en-pdf img{max-height:92mm;width:auto;max-width:100%;margin:0 auto}
  .gc figure.en-pdf figcaption{font-size:9px;padding:4px 10px}
  .gc .wrap{max-width:none;padding:0 1mm}
  .gc .hero{padding:12px 0 13px;border-radius:10px}
  .gc .hero .wrap{grid-template-columns:1fr;padding:0 12px}
  .gc .hero h1{font-size:22px;margin:4px 0 6px}.gc .hero p.lead{font-size:11px;max-width:none}
  .gc .kick{font-size:8.5px;letter-spacing:1.6px}
  .gc section{padding:9px 0}.gc section.gris{background:#fff}
  .gc h2{font-size:15px;margin:2px 0 4px}.gc p.sub{font-size:10.5px;margin-bottom:6px;max-width:none}
  .gc .salto{break-before:auto}.gc .p2{break-before:page}
  .gc .card,.gc .kpi,.gc .factura,.gc .nota,.gc ol.pasos li,.gc table{box-shadow:none;break-inside:avoid}
  .gc .flujo{grid-template-columns:150px 22px minmax(0,1fr)}
  .gc .flecha{font-size:15px}
  .gc .factura{padding:8px 10px;border-radius:10px}.gc .factura .t{font-size:11px;margin-bottom:4px}.gc .factura .r{padding:2px 0;font-size:9.5px}
  .gc .tres{gap:7px}.gc .card{padding:7px 9px;border-radius:10px}.gc .card h3{font-size:11px;margin:3px 0 2px}.gc .card p{font-size:9.5px}
  .gc .tres .n{font-size:8.5px;padding:1px 7px}
  .gc .ico{width:22px;height:22px;font-size:12px;border-radius:7px}
  .gc .dos{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:10px}
  .gc table{font-size:9.8px}.gc td{padding:2.5px 6px;font-size:9.8px!important;line-height:1.3!important}.gc th{padding:3px 6px;font-size:8px!important}
  .gc .dos,.gc .tres,.gc .flujo,.gc ol.pasos{break-inside:avoid}.gc h2,.gc .kick,.gc p.sub{break-after:avoid}
  .gc .grande{margin-top:0;gap:7px}.gc .kpi{padding:6px 9px;border-radius:10px;flex-basis:120px}.gc .kpi .l{font-size:8px}.gc .kpi .v{font-size:15px}.gc .kpi .d{font-size:9px}
  .gc .nota{padding:6px 9px;font-size:9.5px;margin-top:6px;border-radius:9px}
  .gc ol.pasos{grid-template-columns:1fr 1fr;gap:6px;max-width:none}
  .gc ol.pasos li{padding:6px 9px;font-size:9.8px;grid-template-columns:22px 1fr;gap:7px;border-radius:9px}
  .gc ol.pasos li::before{width:20px;height:20px;font-size:10px}
  .gc .cierre{padding:10px 0;border-radius:10px;margin-top:8px}.gc .cierre h2{font-size:14px}.gc .cierre p{font-size:10px;margin:0 auto 4px;max-width:none}
  .gc footer{padding:5px 0 0;font-size:8.5px}
}`;

const pesos = (n) => `$ ${Math.round(n).toLocaleString('es-AR')}`;
const M = (n) => `$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;

// Bar de ejemplo: pizza muzzarella con 350 g de muzzarella; la muzzarella sube de $ 8.000 a $ 9.600 el kg.
const RECETA = { precio: 18000, objetivo: 0.30, vendidas: 600, gramos: 350, antes: 8000, despues: 9600, resto: 2400 };
const costoMuzza = (pkg) => (RECETA.gramos / 1000) * pkg;
const costoAntes = costoMuzza(RECETA.antes) + RECETA.resto;
const costoDespues = costoMuzza(RECETA.despues) + RECETA.resto;
const pct = (x) => `${(x * 100).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

// Estado de resultados de un mes del bar de ejemplo (en millones).
const VENTAS = 80;
const GASTOS = [
  ['Mercaderías', 24.0, 'Facturas de tus proveedores'],
  ['Gastos en personal', 22.4, 'Sueldos, cargas y adelantos'],
  ['Alquiler y servicios', 9.6, 'Alquiler, luz, gas, internet'],
  ['Impuestos', 8.0, 'Ingresos brutos, tasas, IVA'],
  ['Mantenimiento y otros', 4.0, 'Arreglos, limpieza, varios'],
];
const TOTAL_GASTOS = GASTOS.reduce((a, g) => a + g[1], 0);

export default function GuiaCompras() {
  React.useEffect(() => { document.title = 'Por qué cargar tus compras · Lazarillo'; }, []);
  const perdida = (costoDespues - costoAntes) * RECETA.vendidas;
  return (
    <div className="gc">
      <style>{css}</style>
      <nav className="no-pdf"><div className="wrap">
        <Link to="/"><img src={LOGO} alt="Lazarillo" /></Link>
        <Link to="/login" className="btn btn-sky">Ingresar</Link>
      </div></nav>

      <header className="hero"><div className="wrap">
        <div>
          <div className="kick">Guía · Carga de compras y gastos</div>
          <h1>Cada factura que cargás te dice <span>cuánto ganás</span></h1>
          <p className="lead">Tu punto de venta te dice cuánto vendiste. Tus compras dicen cuánto te costó. Cuando las dos están en Lazarillo, ves lo que de verdad te queda: plato por plato y mes a mes.</p>
          <div className="acc no-pdf">
            <button type="button" className="btn btn-sky" onClick={() => window.print()}>⬇ Guardar en PDF</button>
            <Link to="/manual/cargar-una-factura-o-gasto" className="btn btn-ghost">Ver el paso a paso</Link>
          </div>
        </div>
        <img className="dog" src={DOG} alt="" />
      </div></header>

      {/* 1 · Una factura, tres impactos */}
      <section><div className="wrap">
        <div className="kick">Qué pasa cuando cargás una factura</div>
        <h2>Una carga, tres respuestas</h2>
        <p className="sub">La cargás una sola vez y Lazarillo la usa en todos lados: no hay planillas que actualizar ni números que pasar a mano.</p>
        <div className="flujo">
          <div className="factura">
            <div className="t">Factura · Lácteos del Sur</div>
            <div className="r"><span>Muzzarella 10 kg</span><span>{pesos(96000)}</span></div>
            <div className="r"><span>Crema 5 l</span><span>{pesos(31500)}</span></div>
            <div className="r"><span>Manteca 4 kg</span><span>{pesos(38400)}</span></div>
            <div className="r"><span>Total</span><span>{pesos(165900)}</span></div>
          </div>
          <div className="flecha">➜</div>
          <div className="tres">
            <div className="card"><span className="n">1</span><h3>El costo de tus platos</h3><p>El precio nuevo de cada insumo pasa solo a todas las recetas que lo usan: ves el costo, el costo % y a cuánto te conviene vender.</p></div>
            <div className="card"><span className="n">2</span><h3>Tu estado de resultados</h3><p>El gasto cae en su rubro y en su mes. Con tus ventas al lado, ves tu food cost y tu ganancia del mes.</p></div>
            <div className="card"><span className="n">3</span><h3>Tus proveedores y tu inflación</h3><p>Queda la cuenta corriente con cada proveedor (qué pagaste y qué debés) y tu canasta: cuánto te aumentan de verdad.</p></div>
          </div>
        </div>
      </div></section>

      {/* 2 · Recetas */}
      <section className="gris salto"><div className="wrap">
        <div className="kick">1 · En tus recetas</div>
        <h2>Tus costos siempre al día, sin tocar una planilla</h2>
        <p className="sub">Cada renglón de la factura se vincula a un insumo. Con la próxima compra, el precio nuevo se aplica a <b>todas las recetas</b> que lo usan (y a los elaborados que van adentro de otros platos). Un ejemplo con números de un bar:</p>
        <div className="dos">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Pizza muzzarella · {RECETA.gramos} g de muzzarella</h3>
            <p style={{ marginBottom: 10 }}>La muzzarella pasa de {pesos(RECETA.antes)} a {pesos(RECETA.despues)} el kg (+20 %).</p>
            <table>
              <thead><tr><th></th><th>Antes</th><th>Con la factura nueva</th></tr></thead>
              <tbody>
                <tr><td>Muzzarella en la receta</td><td>{pesos(costoMuzza(RECETA.antes))}</td><td className="sube">{pesos(costoMuzza(RECETA.despues))}</td></tr>
                <tr><td>Resto de los ingredientes</td><td>{pesos(RECETA.resto)}</td><td>{pesos(RECETA.resto)}</td></tr>
                <tr><td>Costo del plato</td><td>{pesos(costoAntes)}</td><td className="sube">{pesos(costoDespues)}</td></tr>
                <tr><td>Precio de venta</td><td>{pesos(RECETA.precio)}</td><td>{pesos(RECETA.precio)}</td></tr>
                <tr><td>Costo % (objetivo 30 %)</td><td className="baja">{pct(costoAntes / RECETA.precio)}</td><td className="sube">{pct(costoDespues / RECETA.precio)}</td></tr>
                <tr className="tot"><td>Precio sugerido para tu objetivo</td><td>{pesos(costoAntes / RECETA.objetivo)}</td><td>{pesos(costoDespues / RECETA.objetivo)}</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <div className="grande" style={{ marginTop: 0 }}>
              <div className="kpi"><div className="l">Si no te enterás</div><div className="v rojo">−{pesos(perdida)}</div><div className="d">por mes, vendiendo {RECETA.vendidas} pizzas al mismo precio</div></div>
            </div>
            <div className="nota">En la tabla de <b>Artículos</b> la fila se pone <b>roja</b> cuando te pasás del costo objetivo, y te ofrece el precio sugerido con un toque (<b>USAR $ …</b>).</div>
            <div className="nota">Si un insumo pasa semanas sin compras, Lazarillo te avisa que su precio <b>puede estar viejo</b>. Y si un precio llega muy distinto a los anteriores (un cero de más), <b>no se aplica</b> y te avisa para que lo revises.</div>
          </div>
        </div>
        <figure>
          <img src={img(42)} alt="Ingredientes de una receta en Lazarillo" />
          <figcaption>En la receta, el costo de cada ingrediente sale de tu última compra (o del promedio de los últimos 30 días, si lo preferís).</figcaption>
        </figure>
      </div></section>

      {/* 3 · Estado de resultados */}
      <section className="salto"><div className="wrap">
        <div className="kick">2 · En tu estado de resultados</div>
        <h2>De «cuánto vendí» a «cuánto me quedó»</h2>
        <p className="sub">Las ventas llegan solas desde tu punto de venta. Con tus compras y gastos cargados, el <b>Panel de gestión</b> arma tu estado de resultados mes a mes, por rubro. Un mes del mismo bar:</p>
        <div className="dos">
          <div className="card">
            <table>
              <thead><tr><th>Mes de ejemplo</th><th>Solo ventas</th><th>Con tus cargas</th><th>% ventas</th></tr></thead>
              <tbody>
                <tr><td><b>Ventas</b></td><td>{M(VENTAS)}</td><td>{M(VENTAS)}</td><td>100 %</td></tr>
                {GASTOS.map(([n, v]) => (
                  <tr key={n}><td>{n}</td><td className="vacio">¿?</td><td>{M(v)}</td><td>{Math.round((v / VENTAS) * 100)} %</td></tr>
                ))}
                <tr className="tot"><td>Te quedó</td><td className="vacio">¿?</td><td className="baja">{M(VENTAS - TOTAL_GASTOS)}</td><td>{Math.round(((VENTAS - TOTAL_GASTOS) / VENTAS) * 100)} %</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <div className="grande" style={{ marginTop: 0 }}>
              <div className="kpi"><div className="l">Food cost teórico</div><div className="v">27,0 %</div><div className="d">lo que dicen tus recetas</div></div>
              <div className="kpi"><div className="l">Food cost por compras</div><div className="v rojo">30,0 %</div><div className="d">compras de mercadería ÷ ventas</div></div>
            </div>
            <div className="nota">Esos <b>3 puntos</b> son <b>{M(VENTAS * 0.03)} por mes</b>: si la diferencia se sostiene mes a mes, hay merma, porciones más grandes o mercadería que no aparece. Cuando sumes el <b>inventario</b>, Lazarillo calcula el food cost <b>real</b> con lo que de verdad consumiste: stock inicial + compras − stock final.</div>
            <div className="nota">Cada gasto cuenta en el mes de su factura (vista <b>Económica</b>, para ver la rentabilidad) o en el mes en que lo pagaste (vista <b>Financiera</b>, para ver la caja).</div>
          </div>
        </div>
        <figure>
          <img src={img(11)} alt="Tabla de compras del Panel de gestión" />
          <figcaption>Panel de gestión: cada rubro mes a mes. Tocás un importe y ves las facturas que lo forman.</figcaption>
        </figure>
      </div></section>

      {/* 4 · Proveedores y canasta */}
      <section className="gris salto p2"><div className="wrap">
        <div className="kick">3 · Con tus proveedores</div>
        <h2>Qué debés, qué pagaste y cuánto te aumentan</h2>
        <div className="tres">
          <div className="card"><div className="ico">📒</div><h3>Cuenta corriente</h3><p>Cada factura queda paga o impaga. Ves cuánto le debés a cada proveedor y registrás el pago en el momento de cargarla o después.</p></div>
          <div className="card"><div className="ico">📈</div><h3>Tu inflación, no la del INDEC</h3><p>Con los precios de tus compras, Lazarillo arma <b>tu canasta</b>: cuánto subió lo que vos comprás, insumo por insumo.</p></div>
          <div className="card"><div className="ico">🔎</div><h3>Todo a mano cuando lo buscás</h3><p>Buscás por proveedor, concepto, observación o importe y encontrás la factura en segundos, sin revolver carpetas.</p></div>
        </div>
      </div></section>

      {/* 5 · Cómo cargar */}
      <section><div className="wrap">
        <div className="kick">Cómo se carga</div>
        <h2>Tres cargas, un solo botón: «Cargar gastos»</h2>
        <p className="sub">Desde el Panel de gestión. Si tu punto de venta ya registra compras, Lazarillo las trae solas.</p>
        <div className="tres">
          <div className="card"><div className="ico">🧾</div><h3>Factura</h3><p>Proveedor, fecha, número y renglones. Cada renglón vinculado a su insumo es lo que <b>mueve el costo de tus recetas</b>.</p></div>
          <div className="card"><div className="ico">💡</div><h3>Gasto vario</h3><p>Alquiler, servicios, arreglos: lo que no tiene renglones de mercadería. Va directo a su rubro del mes.</p></div>
          <div className="card"><div className="ico">👥</div><h3>Empleados</h3><p>Sueldos y adelantos de cada persona: arman tu gasto en personal.</p></div>
        </div>
        <figure className="en-pdf">
          <img src={img(20)} alt="Renglones de una factura en Lazarillo" />
          <figcaption>Los renglones de la factura: cada uno con su insumo, cantidad y precio.</figcaption>
        </figure>
      </div></section>

      {/* 6 · Primera semana */}
      <section className="gris salto"><div className="wrap">
        <div className="kick">Para arrancar</div>
        <h2>Tu primera semana con Lazarillo</h2>
        <ol className="pasos">
          <li><span>Cargá las facturas del mes de tus <b>3 proveedores principales</b> de mercadería: con eso ya se mueve la mayor parte de tus costos.</span></li>
          <li><span>En cada renglón elegí su <b>insumo</b>: así el precio nuevo llega a tus recetas. Lazarillo recuerda el IVA y el descuento de cada insumo para la próxima carga.</span></li>
          <li><span>Sumá alquiler, servicios y sueldos del mes como gastos varios y de empleados.</span></li>
          <li><span>Abrí el <b>Panel de gestión</b> y la tabla de <b>Artículos</b>: vas a ver tu food cost, tu ganancia del mes y qué platos se pasaron del objetivo.</span></li>
        </ol>
      </div></section>

      <section className="cierre"><div className="wrap">
        <h2>Lo que no se carga, no se ve</h2>
        <p>Cinco minutos por factura hoy son meses de decisiones con números reales: qué precio subir, qué proveedor revisar y cuánto te queda de verdad.</p>
        <div className="no-pdf" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/login" className="btn btn-sky">Empezar a cargar</Link>
          <Link to="/manual/cargar-una-factura-o-gasto" className="btn btn-ghost">Ver el paso a paso</Link>
        </div>
        <p className="solo-pdf" style={{ marginTop: 6 }}>Paso a paso en <b style={{ color: '#5BC2EA' }}>lazarillo.com.ar/manual</b> · esta guía en <b style={{ color: '#5BC2EA' }}>lazarillo.com.ar/guias/compras</b></p>
      </div></section>
      <footer>Lazarillo Gestión · Los números de esta guía son de un bar de ejemplo.</footer>
    </div>
  );
}
