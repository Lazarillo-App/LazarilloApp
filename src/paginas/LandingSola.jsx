/* eslint-disable react-refresh/only-export-components -- montar() arranca la página, no es un componente */
// src/paginas/LandingSola.jsx
// La página pública sola, sin la app (Diego 14/12/2026, SEO): el que entra a la home sin sesión
// baja la landing y React, no las ~4,5 MB de todas las pantallas. Si navega a una ruta de la app
// (Ingresar, Registrarme…), se recarga la página para que main.jsx cargue la app completa.
import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { APP_BASENAME } from '@/servicios/apiBase';
import LazarilloLanding from './LazarilloLanding';

function IrALaApp() {
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    const base = APP_BASENAME === '/' ? '' : APP_BASENAME;
    window.location.replace(base + pathname + search + hash);
  }, [pathname, search, hash]);
  return <div style={{ minHeight: '100vh', background: '#12121F' }} />;
}

export function montar(root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <BrowserRouter basename={APP_BASENAME}>
        <Routes>
          <Route path="/" element={<LazarilloLanding />} />
          <Route path="/funcionalidades" element={<LazarilloLanding />} />
          <Route path="/asesoria" element={<LazarilloLanding />} />
          <Route path="/recursos/*" element={<LazarilloLanding />} />
          <Route path="/integraciones/*" element={<LazarilloLanding />} />
          <Route path="/privacidad" element={<LazarilloLanding />} />
          <Route path="*" element={<IrALaApp />} />
        </Routes>
      </BrowserRouter>
    </React.StrictMode>
  );
}
