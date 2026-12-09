import React from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { setActiveBusiness } from '@/servicios/setActiveBusiness';

// /a/:clave e /i/:clave — link único de un artículo o insumo (CopiarLinkArticulo.jsx).
// Clave: «147-1565» o «147-L1284» (creado en Lazarillo). Si hace falta cambia al negocio del link;
// después abre Artículos con esa receta, o Insumos con ese insumo marcado (los mismos avisos que usan
// las noticias del Inicio y las notificaciones).
export default function IrAlArticulo({ tipo = 'articulo' }) {
  const { clave } = useParams();
  const navigate = useNavigate();
  const [error, setError] = React.useState(null);
  const esInsumo = tipo === 'insumo';

  React.useEffect(() => {
    let vivo = true;
    (async () => {
      const m = /^(\d+)-(l?)(\d+)$/i.exec(String(clave || '').trim());
      if (!m) { setError(`Este link no es de ${esInsumo ? 'un insumo' : 'un artículo'}.`); return; }
      const biz = Number(m[1]);
      const id = m[2] ? -Number(m[3]) : Number(m[3]);
      let activo = null;
      try { activo = localStorage.getItem('activeBusinessId'); } catch { /* */ }
      if (String(activo) !== String(biz)) {
        try { await setActiveBusiness(biz, { source: 'link' }); } catch {
          if (vivo) setError(`No tenés acceso al negocio de este ${esInsumo ? 'insumo' : 'artículo'}.`);
          return;
        }
      }
      try {
        if (esInsumo) {
          sessionStorage.removeItem('filtroInsumos');
          sessionStorage.setItem('pendingFocusInsumo', String(id));
        } else {
          sessionStorage.setItem('pendingFocusArticulo', String(id));
          sessionStorage.setItem('pendingAbrirReceta', String(id));
        }
      } catch { /* */ }
      if (!vivo) return;
      navigate(esInsumo ? '/insumos' : '/menu', { replace: true });
      // Si la página ya estaba montada no se vuelve a armar: avisarle igual.
      const evento = esInsumo ? 'focus:pendingInsumo' : 'focus:pendingArticulo';
      setTimeout(() => window.dispatchEvent(new CustomEvent(evento, { detail: { id } })), 60);
    })();
    return () => { vivo = false; };
  }, [clave, navigate, esInsumo]);

  return (
    <div style={{ padding: 32, fontFamily: "'Sora',sans-serif", color: '#15213E', fontSize: 15 }}>
      {error ? (<>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>{error}</div>
        <Link to="/inicio" style={{ color: '#2492C8' }}>Ir al Inicio</Link>
      </>) : `Abriendo el ${esInsumo ? 'insumo' : 'artículo'}…`}
    </div>
  );
}
