import React from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { setActiveBusiness } from '@/servicios/setActiveBusiness';

// /a/:clave — link único de un artículo (CopiarLinkArticulo.jsx). «147-1565» o «147-L1284».
// Si hace falta cambia al negocio del link, después abre Artículos con esa receta (los mismos avisos
// que usan las noticias del Inicio: pendingFocusArticulo + pendingAbrirReceta).
export default function IrAlArticulo() {
  const { clave } = useParams();
  const navigate = useNavigate();
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    let vivo = true;
    (async () => {
      const m = /^(\d+)-(l?)(\d+)$/i.exec(String(clave || '').trim());
      if (!m) { setError('Este link no es de un artículo.'); return; }
      const biz = Number(m[1]);
      const id = m[2] ? -Number(m[3]) : Number(m[3]);
      let activo = null;
      try { activo = localStorage.getItem('activeBusinessId'); } catch { /* */ }
      if (String(activo) !== String(biz)) {
        try { await setActiveBusiness(biz, { source: 'link' }); } catch {
          if (vivo) setError('No tenés acceso al negocio de este artículo.');
          return;
        }
      }
      try {
        sessionStorage.setItem('pendingFocusArticulo', String(id));
        sessionStorage.setItem('pendingAbrirReceta', String(id));
      } catch { /* */ }
      if (!vivo) return;
      navigate('/menu', { replace: true });
      // Si Artículos ya estaba montado no se vuelve a armar: avisarle igual.
      setTimeout(() => window.dispatchEvent(new CustomEvent('focus:pendingArticulo', { detail: { id } })), 60);
    })();
    return () => { vivo = false; };
  }, [clave, navigate]);

  return (
    <div style={{ padding: 32, fontFamily: "'Sora',sans-serif", color: '#15213E', fontSize: 15 }}>
      {error ? (<>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>{error}</div>
        <Link to="/inicio" style={{ color: '#2492C8' }}>Ir al Inicio</Link>
      </>) : 'Abriendo el artículo…'}
    </div>
  );
}
