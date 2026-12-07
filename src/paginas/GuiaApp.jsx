// src/paginas/GuiaApp.jsx — /guias/app (pública, con o sin sesión)
// Guía «Lazarillo en tu celular, como una app» (Diego 07/12/2026): cómo agregarla al inicio del
// iPhone (Safari › Compartir › Agregar a inicio) y de Android (Chrome › ⋮ › Instalar app).
// Con manifest.webmanifest + las metas de index.html, agregada al inicio abre a pantalla completa.
// En Android, si el navegador ofrece instalarla (beforeinstallprompt), el botón lo hace directo.
// «Guardar en PDF» imprime esta misma página (las dos guías, una debajo de la otra).
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LOGO from '@/assets/brand/logo.png';
import DOG from '@/assets/brand/anthony.png';

const css = `@import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&family=Archivo:wght@400;500;600;700&display=swap');
.ga{--navy:#12111F;--ink:#15213E;--sky:#5BC2EA;--skydeep:#2492C8;--paper:#F2F4F7;--body:#3C4150;--line:#E2E9F2;
  font-family:'Archivo',system-ui,-apple-system,sans-serif;color:var(--body);background:#fff;line-height:1.55;-webkit-font-smoothing:antialiased;min-height:100vh}
.ga *{box-sizing:border-box;margin:0;padding:0}
.ga h1,.ga h2,.ga h3,.ga .kick,.ga .btn,.ga .tab{font-family:'Sora','Archivo',system-ui,sans-serif}
.ga .wrap{max-width:980px;margin:0 auto;padding:0 24px}
.ga .kick{font-size:12.5px;letter-spacing:2.5px;text-transform:uppercase;font-weight:600;color:var(--skydeep)}
.ga .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;font-weight:600;font-size:15px;text-decoration:none;border-radius:50px;padding:12px 24px;cursor:pointer;border:none}
.ga .btn-sky{background:var(--sky);color:var(--ink)}
.ga .btn-ghost{border:1.5px solid rgba(255,255,255,.45);color:#fff;background:transparent}
.ga nav{background:var(--navy);border-bottom:1px solid rgba(255,255,255,.08)}
.ga nav .wrap{display:flex;align-items:center;justify-content:space-between;height:64px}
.ga nav img{height:34px;display:block}
.ga nav .btn{min-height:40px;padding:9px 18px;font-size:14px}
.ga .hero{background:var(--navy);color:#fff;padding:52px 0 58px}
.ga .hero .wrap{display:grid;grid-template-columns:1fr 180px;gap:24px;align-items:center}
.ga .hero h1{font-size:42px;line-height:1.1;font-weight:700;margin:14px 0 14px;letter-spacing:-.5px}
.ga .hero h1 span{color:var(--sky)}
.ga .hero p.lead{font-size:18px;color:rgba(255,255,255,.82);max-width:600px}
.ga .hero .acc{display:flex;gap:12px;flex-wrap:wrap;margin-top:24px}
.ga .hero img.dog{width:170px;justify-self:end}
.ga .aviso{margin-top:22px;background:rgba(91,194,234,.12);border:1px solid rgba(91,194,234,.35);border-radius:14px;padding:12px 16px;font-size:15px;color:#fff;max-width:600px}
.ga .aviso b{color:var(--sky)}
.ga section{padding:48px 0}
.ga section.gris{background:var(--paper)}
.ga h2{font-size:28px;line-height:1.2;color:var(--ink);font-weight:700;margin:8px 0 10px;letter-spacing:-.3px}
.ga p.sub{font-size:16.5px;max-width:700px;margin-bottom:22px}
.ga b{color:var(--ink)}
.ga .tabs{display:inline-flex;background:#E7EDF5;border-radius:50px;padding:4px;gap:4px;margin-bottom:22px}
.ga .tab{min-height:44px;padding:0 22px;border-radius:50px;border:none;background:transparent;font-weight:600;font-size:15px;color:#46587A;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.ga .tab.on{background:#fff;color:var(--ink);box-shadow:0 2px 8px rgba(21,33,62,.12)}
.ga .so{display:none}.ga .so.on{display:block}
.ga .so h3.titulo{font-size:20px;color:var(--ink);margin-bottom:4px;display:flex;align-items:center;gap:10px}
.ga .so p.donde{font-size:14.5px;margin-bottom:16px;color:#5A6782}
.ga .pasos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.ga .paso{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;box-shadow:0 2px 10px rgba(21,33,62,.05);display:flex;flex-direction:column;gap:12px;break-inside:avoid}
.ga .paso .n{width:30px;height:30px;border-radius:15px;background:var(--sky);color:var(--ink);font-family:'Sora','Archivo',sans-serif;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:14px}
.ga .paso p{font-size:14.5px}
.ga .mock{background:#F6F8FB;border:1px solid var(--line);border-radius:12px;padding:12px;min-height:96px;display:flex;align-items:center;justify-content:center;font-size:13px;color:#2A3550}
.ga .barra{display:flex;justify-content:space-around;align-items:center;width:100%;background:#fff;border-radius:10px;padding:9px 6px;border:1px solid var(--line);color:#2F80ED}
.ga .barra .on{outline:3px solid #F5C518;outline-offset:3px;border-radius:6px}
.ga .menu{width:100%;background:#fff;border-radius:10px;border:1px solid var(--line);overflow:hidden}
.ga .menu div{display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-bottom:1px solid var(--line);font-size:12.5px;color:#2A3550}
.ga .menu div:last-child{border-bottom:none}
.ga .menu div.on{background:#FFF8DB;font-weight:700;outline:2px solid #F5C518;outline-offset:-2px}
.ga .confirma{width:100%;background:#fff;border-radius:10px;border:1px solid var(--line);padding:10px;display:flex;align-items:center;gap:10px}
.ga .confirma img{width:38px;height:38px;border-radius:9px}
.ga .confirma .bt{margin-left:auto;font-weight:700;color:#2F80ED;outline:2px solid #F5C518;outline-offset:3px;border-radius:6px;padding:0 4px}
.ga .inicio{display:grid;grid-template-columns:repeat(4,38px);gap:10px;justify-content:center}
.ga .inicio span{width:38px;height:38px;border-radius:9px;background:#D9E1EC;display:block}
.ga .inicio img{width:38px;height:38px;border-radius:9px;outline:3px solid #F5C518;outline-offset:2px}
.ga .tip{background:#EEF8FD;border:1px solid #bfdcef;border-radius:12px;padding:12px 16px;font-size:14.5px;color:#1E5F80;margin-top:16px;break-inside:avoid}
.ga .tip b{color:#164a64}
.ga .tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.ga .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;box-shadow:0 2px 10px rgba(21,33,62,.05);break-inside:avoid}
.ga .card h3{font-size:16.5px;color:var(--ink);margin:8px 0 6px}
.ga .card p{font-size:14.5px}
.ga .ico{width:40px;height:40px;border-radius:12px;background:#E6F5FC;display:flex;align-items:center;justify-content:center;font-size:21px}
.ga .cierre{background:var(--navy);color:#fff;text-align:center;padding:48px 0}
.ga .cierre h2{color:#fff}
.ga .cierre p{color:rgba(255,255,255,.8);font-size:16.5px;max-width:600px;margin:0 auto 22px}
.ga footer{font-size:12.5px;color:#8696B2;text-align:center;padding:18px 0 26px}
.ga .solo-pdf{display:none}
@media screen and (max-width:820px){
  .ga .hero .wrap{grid-template-columns:1fr}.ga .hero img.dog{display:none}
  .ga .hero h1{font-size:31px}.ga h2{font-size:24px}
  .ga .pasos{grid-template-columns:1fr 1fr}.ga .tres{grid-template-columns:1fr}
  .ga section{padding:36px 0}.ga .wrap{padding:0 16px}
  .ga .tabs{display:flex}.ga .tab{flex:1;justify-content:center;padding:0 10px}
}
@media screen and (max-width:420px){.ga .pasos{grid-template-columns:1fr}}
@media print{
  @page{size:A4;margin:11mm 11mm 12mm}
  html,body,#root{zoom:1!important;background:#fff!important}
  .ga{font-size:12px;min-height:0}
  .ga *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .ga .no-pdf,.ga nav,.ga .tabs,.ga .aviso{display:none!important}
  .ga .solo-pdf{display:block}
  .ga .so{display:block!important;margin-bottom:16px}
  .ga .wrap{max-width:none;padding:0 1mm}
  .ga .hero{padding:20px 0 22px}.ga .hero .wrap{grid-template-columns:1fr 110px}.ga .hero img.dog{width:100px}
  .ga .hero h1{font-size:27px;margin:6px 0 8px}.ga .hero p.lead{font-size:13.5px}
  .ga section{padding:16px 0}.ga h2{font-size:19px}.ga p.sub{font-size:12.5px;margin-bottom:10px}
  .ga .pasos{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
  .ga .paso{padding:10px;gap:8px;box-shadow:none}.ga .paso p{font-size:11px}.ga .paso .n{width:24px;height:24px;font-size:12px}
  .ga .mock{min-height:78px;padding:8px}
  .ga .so h3.titulo{font-size:16px}.ga .so p.donde{font-size:11.5px;margin-bottom:8px}
  .ga .tip{font-size:11.5px;padding:8px 12px;margin-top:8px}
  .ga .card{padding:10px 12px;box-shadow:none}.ga .card h3{font-size:13.5px;margin:4px 0 3px}.ga .card p{font-size:11.5px}.ga .ico{width:30px;height:30px;font-size:16px}
  .ga .tres{gap:8px}
  .ga .cierre{padding:16px 0}.ga .cierre p{font-size:12.5px;margin-bottom:4px}
  .ga .salto{break-before:page}
  .ga section.gris{break-inside:avoid}
  .ga .confirma{padding:7px;gap:6px}.ga .confirma img{width:30px;height:30px}.ga .confirma span:not(.bt){display:none}
  .ga footer{padding:6px 0 0}
}`;

// Íconos dibujados (SVG) de los botones que hay que tocar.
const Compartir = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-label="Compartir">
    <path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);
const MasCuadrado = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>
);
const Puntos = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-label="Menú"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>
);
const Celu = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></svg>
);
const ICONO = '/apple-touch-icon.png';

function quePlataforma() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'ios';
}

function PasosIphone() {
  return (
    <>
      <h3 className="titulo">iPhone y iPad <span style={{ fontWeight: 500, fontSize: 14, color: '#8696B2' }}>· con Safari</span></h3>
      <p className="donde">También funciona desde Chrome en el iPhone: el botón Compartir está arriba, al lado de la dirección.</p>
      <div className="pasos">
        <div className="paso"><span className="n">1</span>
          <div className="mock" style={{ fontWeight: 600 }}>lazarillo.com.ar</div>
          <p>Abrí <b>lazarillo.com.ar</b> en Safari e ingresá con tu usuario.</p></div>
        <div className="paso"><span className="n">2</span>
          <div className="mock"><div className="barra"><span>‹</span><span>›</span><span className="on"><Compartir /></span><span>▢</span><span>⧉</span></div></div>
          <p>Tocá <b>Compartir</b> (el cuadrado con la flecha), en la barra de abajo. En el iPad está arriba a la derecha.</p></div>
        <div className="paso"><span className="n">3</span>
          <div className="mock"><div className="menu"><div><span>Copiar</span></div><div><span>Agregar a favoritos</span></div><div className="on"><span>Agregar a inicio</span><MasCuadrado /></div></div></div>
          <p>Bajá un poco y tocá <b>Agregar a inicio</b> (en algunos iPhone dice «Agregar a pantalla de inicio»).</p></div>
        <div className="paso"><span className="n">4</span>
          <div className="mock"><div className="confirma"><img src={ICONO} alt="" /><span>Lazarillo</span><span className="bt">Agregar</span></div></div>
          <p>Dejá el nombre <b>Lazarillo</b> y tocá <b>Agregar</b>. Listo: el ícono queda en tu inicio.</p></div>
      </div>
      <div className="tip">💡 ¿No aparece «Agregar a inicio»? Bajá hasta el final de la lista, tocá <b>Editar acciones</b> y sumalo.</div>
    </>
  );
}

function PasosAndroid() {
  return (
    <>
      <h3 className="titulo">Android <span style={{ fontWeight: 500, fontSize: 14, color: '#8696B2' }}>· con Chrome</span></h3>
      <p className="donde">En otros navegadores (Samsung Internet, Edge) la opción está en su menú con el mismo nombre.</p>
      <div className="pasos">
        <div className="paso"><span className="n">1</span>
          <div className="mock" style={{ fontWeight: 600 }}>lazarillo.com.ar</div>
          <p>Abrí <b>lazarillo.com.ar</b> en Chrome e ingresá con tu usuario.</p></div>
        <div className="paso"><span className="n">2</span>
          <div className="mock"><div className="barra" style={{ justifyContent: 'space-between', padding: '9px 12px', color: '#2A3550' }}><span style={{ fontSize: 12 }}>lazarillo.com.ar</span><span className="on"><Puntos /></span></div></div>
          <p>Tocá el menú <b>⋮</b> (los tres puntitos), arriba a la derecha.</p></div>
        <div className="paso"><span className="n">3</span>
          <div className="mock"><div className="menu"><div><span>Nueva pestaña</span></div><div><span>Historial</span></div><div className="on"><span>Instalar app</span><Celu /></div></div></div>
          <p>Tocá <b>Instalar app</b>. En algunos celulares dice <b>Agregar a la pantalla principal</b>.</p></div>
        <div className="paso"><span className="n">4</span>
          <div className="mock"><div className="confirma"><img src={ICONO} alt="" /><span>Lazarillo</span><span className="bt">Instalar</span></div></div>
          <p>Confirmá con <b>Instalar</b> (o <b>Agregar</b>). El ícono aparece en tu pantalla de inicio.</p></div>
      </div>
      <div className="tip">💡 Si abriste esta guía en el celular con Chrome, puede que veas arriba el botón <b>Instalar Lazarillo</b>: con un toque la deja en tu inicio.</div>
    </>
  );
}

export default function GuiaApp() {
  const [so, setSo] = useState(quePlataforma);
  const [instalar, setInstalar] = useState(null); // evento beforeinstallprompt (Android / Chrome)
  const [instalada, setInstalada] = useState(false);

  useEffect(() => {
    document.title = 'Lazarillo en tu celular · Lazarillo';
    try {
      if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) setInstalada(true);
    } catch { /* sin matchMedia */ }
    const f = (e) => { e.preventDefault(); setInstalar(e); };
    const ok = () => { setInstalada(true); setInstalar(null); };
    window.addEventListener('beforeinstallprompt', f);
    window.addEventListener('appinstalled', ok);
    return () => { window.removeEventListener('beforeinstallprompt', f); window.removeEventListener('appinstalled', ok); };
  }, []);

  const instalarAhora = async () => {
    if (!instalar) return;
    instalar.prompt();
    try { const r = await instalar.userChoice; if (r?.outcome === 'accepted') setInstalada(true); } catch { /* nada */ }
    setInstalar(null);
  };

  return (
    <div className="ga">
      <style>{css}</style>
      <nav className="no-pdf"><div className="wrap">
        <Link to="/"><img src={LOGO} alt="Lazarillo" /></Link>
        <Link to="/login" className="btn btn-sky">Ingresar</Link>
      </div></nav>

      <header className="hero"><div className="wrap">
        <div>
          <div className="kick">Guía · Lazarillo en tu celular</div>
          <h1>Tené Lazarillo en tu celular, <span>como una app</span></h1>
          <p className="lead">Un ícono en tu pantalla de inicio que abre Lazarillo directo y a pantalla completa. No hay que bajar nada del App Store ni de Google Play: se agrega en cuatro toques.</p>
          <div className="acc no-pdf">
            {instalar && !instalada && <button type="button" className="btn btn-sky" onClick={instalarAhora}>📲 Instalar Lazarillo</button>}
            <button type="button" className={instalar && !instalada ? 'btn btn-ghost' : 'btn btn-sky'} onClick={() => window.print()}>⬇ Guardar en PDF</button>
          </div>
          {instalada && <div className="aviso no-pdf">✓ <b>Ya la tenés en tu inicio.</b> Esta ventana es la app de Lazarillo.</div>}
        </div>
        <img className="dog" src={DOG} alt="" />
      </div></header>

      <section><div className="wrap">
        <div className="kick">Paso a paso</div>
        <h2>Cómo agregarla al inicio</h2>
        <p className="sub">Elegí tu celular. Hacelo desde el navegador del celular, con Lazarillo abierto.</p>
        <div className="tabs no-pdf" role="tablist">
          <button type="button" role="tab" aria-selected={so === 'ios'} className={`tab${so === 'ios' ? ' on' : ''}`} onClick={() => setSo('ios')}> iPhone</button>
          <button type="button" role="tab" aria-selected={so === 'android'} className={`tab${so === 'android' ? ' on' : ''}`} onClick={() => setSo('android')}>Android</button>
        </div>
        <div className={`so${so === 'ios' ? ' on' : ''}`}><PasosIphone /></div>
        <div className={`so${so === 'android' ? ' on' : ''}`}><PasosAndroid /></div>
      </div></section>

      <section className="gris"><div className="wrap">
        <div className="kick">Qué cambia</div>
        <h2>La misma cuenta, más a mano</h2>
        <div className="tres">
          <div className="card"><div className="ico">📱</div><h3>Abre directo</h3><p>Desde el ícono, a pantalla completa y sin la barra del navegador. Lo encontrás como cualquier otra app.</p></div>
          <div className="card"><div className="ico">🔄</div><h3>Siempre al día</h3><p>Se actualiza sola: no hay versiones para bajar. Es tu misma cuenta y los mismos datos que en la compu.</p></div>
          <div className="card"><div className="ico">🔐</div><h3>Ingresá una vez</h3><p>Si la primera vez te pide el usuario, ingresalo y queda guardado. Para quitarla, mantené apretado el ícono y eliminalo.</p></div>
        </div>
      </div></section>

      <section className="cierre"><div className="wrap">
        <h2>Tu negocio, en el bolsillo</h2>
        <p>Ventas del día, gastos, cronogramas y tus pendientes, a un toque desde el inicio de tu celular.</p>
        <div className="no-pdf" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/login" className="btn btn-sky">Ingresar a Lazarillo</Link>
        </div>
        <p className="solo-pdf" style={{ marginTop: 4 }}>Esta guía en <b style={{ color: '#5BC2EA' }}>lazarillo.com.ar/guias/app</b></p>
      </div></section>
      <footer>Lazarillo Gestión</footer>
    </div>
  );
}
