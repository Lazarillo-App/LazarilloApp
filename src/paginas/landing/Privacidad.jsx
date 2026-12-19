// src/paginas/landing/Privacidad.jsx
// Política de Privacidad y Seguridad de Datos (/privacidad) — requisito para el directorio
// oficial de conectores de Claude, ChatGPT y Gemini (#245).
import React from 'react';
import { Link } from 'react-router-dom';
import { PRIVACIDAD, MARCA } from '@/componentes/landing-demos/textos';
import { CSS } from './estilos';

const CSS_PRIV = `
.pwrap{max-width:860px;}
.psec{background:#fff;border:1px solid var(--line);border-radius:18px;padding:24px 26px;margin-bottom:18px;}
.psec h2{font-family:'Sora',system-ui,sans-serif;font-size:20px;color:var(--ink);margin:0 0 12px;}
.psec ul{margin:0;padding-left:20px;color:var(--body);font-size:15.5px;line-height:1.6;}
.psec li{margin-bottom:8px;}
.psec li:last-child{margin-bottom:0;}
.pmeta{display:inline-block;margin-top:10px;padding:6px 12px;border-radius:999px;background:rgba(91,194,234,.16);color:var(--sky);font-size:13px;font-weight:700;}
@media(max-width:560px){.psec{padding:18px;}}
`;

export default function Privacidad({ onDemo }) {
  React.useEffect(() => {
    document.title = PRIVACIDAD.title;
  }, []);

  return (
    <>
      <style>{CSS + CSS_PRIV}</style>
      <section className="asesores ases-top funcs-top">
        <div className="wrap pwrap">
          <div className="kick" style={{ color: 'var(--sky)' }}>Privacidad y seguridad</div>
          <h1>{PRIVACIDAD.h1}</h1>
          <p className="sub">{PRIVACIDAD.bajada}</p>
          <span className="pmeta">{PRIVACIDAD.actualizada}</span>
        </div>
      </section>
      <section className="rec">
        <div className="wrap pwrap">
          {PRIVACIDAD.secciones.map(([titulo, items]) => (
            <div className="psec" key={titulo}>
              <h2>{titulo}</h2>
              <ul>
                {items.map((txt) => <li key={txt}>{txt}</li>)}
              </ul>
            </div>
          ))}
          <div className="rcierre">
            <p>¿Tenés consultas sobre seguridad o querés probar el Conector de IA en tu negocio? <Link to="/integraciones/conector-ia" style={{ color: 'var(--skydeep)', fontWeight: 700 }}>Ver cómo funciona el Conector de IA →</Link></p>
            <button type="button" className="btn btn-sky" onClick={onDemo} style={{ whiteSpace: 'nowrap' }}>Contactar soporte</button>
          </div>
          <p style={{ marginTop: 16, fontSize: 13.5, color: '#64748b' }}>{MARCA.texto}</p>
        </div>
      </section>
    </>
  );
}
