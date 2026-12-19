// src/paginas/landing/Integraciones.jsx
// Páginas públicas por integración (Diego 15/12/2026, SEO): /integraciones y /integraciones/<slug>.
// Qué trae cada una, qué hacés con eso en Lazarillo, cómo se conecta y preguntas frecuentes.
// Los textos viven en textos.js (INTEGRACIONES_PAG); los usa también el prerender.
import React from 'react';
import { Link } from 'react-router-dom';
import { INTEGRACIONES_PAG, integraciones } from '@/componentes/landing-demos/textos';
import { CSS } from './estilos';

const CSS_INT = `
.igrid2{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:18px;margin-bottom:44px;}
.ibox{background:#fff;border:1px solid var(--line);border-radius:18px;padding:24px;}
.ibox h2{font-family:'Sora',system-ui,sans-serif;font-size:20px;color:var(--ink);margin:0 0 14px;}
.ibox ul{list-style:none;margin:0;padding:0;}
.ibox li{position:relative;padding:8px 0 8px 28px;font-size:16px;line-height:1.45;color:var(--body);border-top:1px solid var(--line);}
.ibox li:first-child{border-top:none;}
.ibox li::before{content:'✓';position:absolute;left:2px;top:8px;color:#3DBE8B;font-weight:800;}
.ibox p{font-size:16px;line-height:1.55;color:var(--body);margin:0 0 12px;}
.ibox p.inota{font-size:14.5px;background:var(--paper);border-radius:10px;padding:10px 12px;margin:0;}
.ihaces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:44px;}
.ihace.dest{grid-column:1 / -1;background:var(--navy);border-color:var(--navy);}
.ihace.dest b{color:#3DBE8B;font-size:19px;}
.ihace.dest span{color:rgba(255,255,255,.8);font-size:16px;}
.ihace{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;}
.ihace b{display:block;font-family:'Sora',system-ui,sans-serif;font-size:16.5px;color:var(--ink);margin-bottom:6px;}
.ihace span{font-size:15px;line-height:1.5;color:var(--body);}
.ifaq{max-width:820px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:4px 22px;}
.ifaq details{border-top:1px solid var(--line);padding:16px 0;}
.ifaq details:first-child{border-top:none;}
.ifaq summary{font-family:'Sora',system-ui,sans-serif;font-weight:700;font-size:16.5px;color:var(--ink);cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:14px;}
.ifaq summary::-webkit-details-marker{display:none;}
.ifaq summary::after{content:'+';color:var(--skydeep);font-size:22px;line-height:1;}
.ifaq details[open] summary::after{content:'–';}
.ifaq details p{margin:10px 0 0;font-size:15.5px;line-height:1.55;color:var(--body);}
.ilista{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:40px;}
.iejemplos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:44px;}
.iej{background:#fff;border:1px solid var(--line);border-top:3px solid var(--sky);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:8px;}
.iej small{font-family:'Sora',system-ui,sans-serif;font-size:11.5px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--skydeep);}
.iej blockquote{margin:0;font-family:'Sora',system-ui,sans-serif;font-size:15.5px;font-weight:700;color:var(--ink);line-height:1.4;}
.iej span{font-size:14.5px;line-height:1.5;color:var(--body);}
.icardp{display:flex;align-items:center;gap:14px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px;text-decoration:none;color:var(--ink);}
a.icardp:hover{box-shadow:0 10px 24px rgba(21,33,62,.08);}
.icardp .mk{width:44px;height:44px;border-radius:12px;background:var(--paper);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-family:'Sora',system-ui,sans-serif;font-weight:800;font-size:14px;flex:none;}
.icardp b{display:block;font-family:'Sora',system-ui,sans-serif;font-size:16px;}
.icardp small{font-size:13.5px;color:#7a8396;}
.icardp .rir{margin-left:auto;font-weight:700;color:var(--skydeep);white-space:nowrap;font-size:14px;}
@media(max-width:900px){.igrid2,.ihaces,.iejemplos{grid-template-columns:1fr;} .ilista{grid-template-columns:1fr 1fr;}}
@media(max-width:560px){.ilista{grid-template-columns:1fr;}}
`;

const P = INTEGRACIONES_PAG;

function Tarjeta({ p }) {
  return (
    <Link className="icardp" to={`/integraciones/${p.slug}`}>
      <span className="mk">{p.mk}</span><div><b>{p.nombre}</b><small>Ver integración</small></div><span className="rir">→</span>
    </Link>
  );
}

export default function Integraciones({ pathname, onDemo }) {
  const slug = pathname.replace(/^\/integraciones\/?/, '').replace(/\/+$/, '');
  const p = P.paginas.find((x) => x.slug === slug);
  React.useEffect(() => {
    document.title = p ? p.title : 'Integraciones: MaxiRest, Fudo, Cucina Go, Mercado Pago y Conector de IA · Lazarillo';
  }, [p]);
  const conPagina = new Set(P.paginas.map((x) => x.nombre));
  return (
    <>
      <style>{CSS + CSS_INT}</style>
      <section className="asesores ases-top funcs-top">
        <div className="wrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>{p ? <><Link to="/integraciones" style={{ color: 'inherit', textDecoration: 'none' }}>Integraciones</Link> · {p.nombre}</> : 'Integraciones'}</div>
          <h1>{p ? p.h1 : <>Se apoya en el sistema<br /><span>que ya usás.</span></>}</h1>
          <p className="sub">{p ? p.bajada : P.bajada}</p>
        </div>
      </section>
      <section className="rec">
        <div className="wrap">
          {p ? (
            <>
              <div className="igrid2">
                <div className="ibox">
                  <h2>{p.esConectorIa ? 'Qué puede consultar tu IA' : `Qué trae Lazarillo de ${p.nombre}`}</h2>
                  <ul>{p.trae.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
                <div className="ibox">
                  <h2>Cómo se conecta</h2>
                  <p>{p.conecta}</p>
                  <p>
                    {p.esConectorIa
                      ? 'Solo lectura: tu IA consulta únicamente los datos autorizados y nunca modifica ni borra nada en Lazarillo ni en tu POS.'
                      : `Solo lee: nada sale de Lazarillo hacia ${p.nombre}.`}
                  </p>
                  <p><b style={{ color: 'var(--ink)' }}>{P.impl}</b></p>
                  {p.nota && <p className="inota">{p.nota}</p>}
                  {p.esConectorIa && (
                    <p style={{ marginTop: 12, marginBottom: 0 }}>
                      <Link to="/privacidad" style={{ color: 'var(--skydeep)', fontWeight: 700, textDecoration: 'none' }}>
                        Leer Política de Privacidad y Seguridad →
                      </Link>
                    </p>
                  )}
                </div>
              </div>
              {Array.isArray(p.ejemplos) && p.ejemplos.length > 0 && (
                <>
                  <h2 className="rt">3 ejemplos reales de lo que le podés preguntar</h2>
                  <div className="iejemplos">
                    {p.ejemplos.map(([area, preg, desc]) => (
                      <div className="iej" key={preg}>
                        <small>{area}</small>
                        <blockquote>{preg}</blockquote>
                        <span>{desc}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <h2 className="rt">Qué hacés con eso en Lazarillo</h2>
              <div className="ihaces">{p.haces.map(([t, d], i) => <div className={'ihace' + (i === 0 ? ' dest' : '')} key={t}><b>{t}</b><span>{d}</span></div>)}</div>
              <h2 className="rt">Preguntas frecuentes</h2>
              <div className="ifaq">{p.faq.map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}</div>
              <div className="rcierre" style={{ maxWidth: 820 }}>
                <p>{P.cierre}</p>
                <button type="button" className="btn btn-sky" onClick={onDemo} style={{ whiteSpace: 'nowrap' }}>Pedí una demo</button>
              </div>
              <div className="rotras">
                <h2 className="rt">Otras integraciones</h2>
                <div className="ilista">{P.paginas.filter((x) => x.slug !== p.slug).map((x) => <Tarjeta key={x.slug} p={x} />)}</div>
              </div>
            </>
          ) : (
            <>
              <div className="ilista">{P.paginas.map((x) => <Tarjeta key={x.slug} p={x} />)}</div>
              {integraciones.map((g) => {
                const resto = g.it.filter((i) => !conPagina.has(i.t));
                if (!resto.length) return null;
                return (
                  <React.Fragment key={g.g}>
                    <h2 className="rt">{g.g}</h2>
                    <div className="ilista">
                      {resto.map((i) => (
                        <div className="icardp" key={i.t}><span className="mk">{i.mk}</span><div><b>{i.t}</b><small>{i.d}{i.st === 'on' ? '' : ' · Próximamente'}</small></div></div>
                      ))}
                    </div>
                  </React.Fragment>
                );
              })}
              <div className="rcierre" style={{ maxWidth: 820 }}>
                <p>{P.cierre}</p>
                <button type="button" className="btn btn-sky" onClick={onDemo} style={{ whiteSpace: 'nowrap' }}>Pedí una demo</button>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
