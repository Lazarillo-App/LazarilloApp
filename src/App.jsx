/* eslint-disable no-unused-vars */
import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { Routes, Route, useNavigate, Navigate, useLocation } from 'react-router-dom';

import Navbar from './componentes/Navbar';
import AnthonyWidget from './componentes/AnthonyWidget';
import AnthonyChat from './componentes/asistente/AnthonyChat';
//import Agrupaciones from './componentes/Agrupaciones';
import AgrupacionesList from './componentes/AgrupacionesList';
import Insumos from './paginas/InsumosMain';
import PlazaPage, { TablerosInicio, TablerosSector, TablerosTodos, PlazaViejaRedirect } from './paginas/PlazaPage';
import Produccion from './paginas/Produccion';
import Mantenimiento from './paginas/Mantenimiento';
import RequireMaxi from './componentes/RequireMaxi';
import OnboardingGuard from './componentes/OnboardingGuard';
import ArticulosMain from './paginas/ArticulosMain';
import GestionLayout from './componentes/GestionLayout';
import ConfiguracionMain from './paginas/ConfiguracionMain';
import RequireSeccion from './componentes/RequireSeccion';
import RequireAdminOrOwner from './componentes/RequireAdminOrOwner';
import ForgotPassword from './paginas/ForgotPassword';
import ResetPassword from './paginas/ResetPassword';
import UploadFoto from './paginas/UploadFoto';
import NegocioPausado from './paginas/NegocioPausado';
import UpdateBanner from './componentes/UpdateBanner';
import ImpersonateBanner from './componentes/ImpersonateBanner';
import { VerComoBanner } from './componentes/VerComo';
import EnMantenimiento from './paginas/EnMantenimiento';
import { ThemeProviderNegocio } from './tema/ThemeProviderNegocio';
import AppAlertModal from './componentes/AppAlertModal';
import AppPromptModal from './componentes/AppPromptModal';
import AppConfirmModal from './componentes/AppConfirmModal';
import { ensureActiveBusiness } from './utils/ensureActiveBusiness';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { BusinessesAPI } from './servicios/apiBusinesses';
import { obtenerAgrupaciones as apiObtenerAgrupaciones } from './servicios/apiAgrupaciones';
import SugerirApp from './componentes/SugerirApp';
import Login from './paginas/Login';
// La landing (con sus capturas en base64) se baja aparte: quien entra a la app no la descarga (08/12/2026).
const LazarilloLandingLazy = lazy(() => import('./paginas/LazarilloLanding'));
const LazarilloLanding = () => <Suspense fallback={<div style={{ minHeight: '100vh', background: '#12121F' }} />}><LazarilloLandingLazy /></Suspense>;
import Register from './paginas/Register';
import Perfil, { MiEquipo } from './paginas/Perfil';
import Manual, { AbrirGuia } from './paginas/Manual';
import AltaRetomar from './paginas/AltaRetomar';
import Inicio from './paginas/Inicio';
import RrhhCronogramas from './paginas/RrhhCronogramas';
import RrhhNomina from './paginas/RrhhNomina';
import GestionPanel from './paginas/GestionPanel';
// Conciliación bancaria (14/11): pesada, se carga solo al entrar.
const Conciliacion = lazy(() => import('./paginas/Conciliacion'));
const MovimientosBancarios = lazy(() => import('./paginas/MovimientosBancarios'));
const Clientes = lazy(() => import('./paginas/Clientes'));
const Presupuestador = lazy(() => import('./paginas/Presupuestador'));
const Compras = lazy(() => import('./paginas/Compras'));
const QueRecomendar = lazy(() => import('./paginas/QueRecomendar'));
const GuiaCompras = lazy(() => import('./paginas/GuiaCompras'));
const GuiaApp = lazy(() => import('./paginas/GuiaApp'));
const McpAutorizar = lazy(() => import('./paginas/McpAutorizar'));
import MercadoPagoVuelta from './paginas/MercadoPagoVuelta';
import MercadoLibreVuelta from './paginas/MercadoLibreVuelta';
import GestionConceptos from './paginas/GestionConceptos';
import GestionMediosPago from './paginas/GestionMediosPago';
import GestionMovil from './paginas/GestionMovil';
import { irACelular, elegirPanelCompleto } from './gestion/vistaCelular';
import ProtectedRoute from './componentes/ProtectedRoute';
import RequireActiveAccount from './routing/RequireActiveAccount';
import Activar from './paginas/Activar';
import AdminApp from './admin/AdminApp';
// ── NUEVAS PÁGINAS ──
import AceptarInvitacion from './paginas/AceptarInvitacion';
import AltaPorQR from './paginas/AltaPorQR';
import SelectorNegocio from './paginas/SelectorNegocio';
import IrAlArticulo from './paginas/IrAlArticulo';
import SuperPanel from './paginas/SuperPanel';
import { FuncionVisible } from './funciones';
import AvisoAjuste from './componentes/soporte/AvisoAjuste';

import './css/global.css';
import './css/theme-layout.css';

function readRole() {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    return (JSON.parse(raw) || {}).role || null;
  } catch { return null; }
}

// En un celular el Panel abre la versión celular (/m), como en lazarillo_gestion. ?completa=1 (desde
// «Abrir el Panel completo» de /m) se recuerda en el celular. Lo que venga en la URL pasa igual a /m.
function PanelOCelular() {
  const location = useLocation();
  const sp = new URLSearchParams(location.search);
  if (sp.get('completa') === '1') elegirPanelCompleto();
  else if (irACelular()) return <Navigate to={sp.get('cargar') === '1' ? '/m?tab=cargar' : '/m'} replace />;
  return <GestionPanel />;
}

export default function App() {
  const location = useLocation();
  useDocumentTitle();
  // iPhone (Diego 03/12/2026: «si toco en agrupación me abre el modal de fecha y si toco en rubro no hace
  // nada»): en las pantallas que no scrollean el documento (Artículos, Insumos… scrollean por dentro), Safari a
  // veces deja la página corrida unos píxeles y lo que se ve deja de coincidir con lo que se toca. Si el
  // documento no es más alto que la pantalla, cualquier corrimiento es de más: se vuelve a 0.
  useEffect(() => {
    const enderezar = () => {
      const de = document.scrollingElement || document.documentElement;
      if (!de || de.scrollHeight > window.innerHeight + 1) return;   // página que sí scrollea: no se toca
      // escribiendo: Safari corre la página a propósito para que el campo quede arriba del teclado
      const ae = document.activeElement;
      if (ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable)) return;
      if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
    };
    window.addEventListener('scroll', enderezar, { passive: true });
    window.visualViewport?.addEventListener('resize', enderezar);
    return () => {
      window.removeEventListener('scroll', enderezar);
      window.visualViewport?.removeEventListener('resize', enderezar);
    };
  }, []);
  const [bootReady, setBootReady] = useState(false);
  const [isLogged, setIsLogged] = useState(!!localStorage.getItem('token'));
  const [role, setRole] = useState(readRole());

  const [activeBusinessId, setActiveBusinessId] = useState(
    localStorage.getItem('activeBusinessId') || ''
  );

  const [agrupaciones, setAgrupaciones] = useState([]);
  const [categorias, setCategorias] = useState([]);

  const [agrupacionSeleccionada, setAgrupacionSeleccionada] = useState(null);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null);

  // Opciones del buscador: ART + INS
  const globalSearchOptions = useMemo(() => {
    const out = [];
    if (!Array.isArray(categorias)) return out;

    categorias.forEach((item) => {
      if (Array.isArray(item.categorias)) {
        const subName = item.subrubro || 'Sin subrubro';
        item.categorias.forEach((cat) => {
          const catName = cat.categoria || 'Sin categoría';
          (cat.articulos || []).forEach((a) => {
            const id = Number(a.id);
            if (!Number.isFinite(id)) return;
            const nombre = (a.nombre || '').trim() || `#${id}`;
            out.push({
              id: `articulo:${id}`,
              type: 'articulo',
              articuloId: id,
              label: `[ART] ${subName} › ${catName} · ${nombre} · ${id}`,
              searchText: nombre,
            });
          });
        });
        return;
      }
      const id = Number(item.id);
      if (!Number.isFinite(id)) return;
      const nombre = (item.nombre || '').trim() || `#${id}`;
      const codigo = item.codigo || '';
      out.push({
        id: `articulo:${id}`,
        type: 'articulo',
        articuloId: id,
        label: `[ART] ${codigo ? codigo + ' – ' : ''}${nombre}`,
        searchText: nombre,
      });
    });

    return out;
  }, [categorias]);


  // resolver negocio activo (o nada si es app_admin)
  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('token');
        setIsLogged(!!token);
        setRole(readRole());

        if (!token) { setBootReady(true); return; }

        if (readRole() === 'app_admin') {
          setActiveBusinessId('');
          setBootReady(true);
          return;
        }

        const id = await ensureActiveBusiness();
        setActiveBusinessId(id ? String(id) : '');
      } finally {
        setBootReady(true);
      }
    })();
  }, []);

  // listeners de cambios externos
  useEffect(() => {
    const syncBiz = () => setActiveBusinessId(localStorage.getItem('activeBusinessId') || '');
    const syncAuth = () => {
      const token = localStorage.getItem('token');
      setIsLogged(!!token);
      setRole(readRole());
      if (!token) {
        setActiveBusinessId('');
        setAgrupaciones([]);
        setCategorias([]);
      }
    };

    // Otra pestaña cerró o abrió sesión: esta se entera (antes seguía mostrando el header de la app
    // y, al navegar, caía en el login con el header arriba).
    const syncStorage = (e) => { if (!e || e.key === 'token' || e.key === null) syncAuth(); else syncBiz(); };
    window.addEventListener('storage', syncStorage);
    window.addEventListener('business:switched', syncBiz);
    window.addEventListener('auth:login', syncAuth);
    window.addEventListener('auth:logout', syncAuth);

    return () => {
      window.removeEventListener('storage', syncStorage);
      window.removeEventListener('business:switched', syncBiz);
      window.removeEventListener('auth:login', syncAuth);
      window.removeEventListener('auth:logout', syncAuth);
    };
  }, []);

  const recargarAgrupaciones = async () => {
    try {
      const data = await apiObtenerAgrupaciones();
      setAgrupaciones(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Error al cargar agrupaciones:', e);
      setAgrupaciones([]);
    }
  };

  const cargarCategorias = async () => {
    try {
      const bid = localStorage.getItem('activeBusinessId');
      if (!bid) { setCategorias([]); return; }
      const { items } = await BusinessesAPI.articlesFromDB(bid);
      setCategorias(Array.isArray(items) ? items : []);
    } catch (e) {
      console.error('Error al cargar artículos (backend):', e);
      setCategorias([]);
    }
  };

  useEffect(() => {
    if (!bootReady || !isLogged) return;

    if (role === 'app_admin' || !activeBusinessId) {
      setAgrupaciones([]);
      setCategorias([]);
      return;
    }
    recargarAgrupaciones();
    cargarCategorias();
  }, [bootReady, isLogged, role, activeBusinessId]);

  const onBusinessSwitched = () => {
    setActiveBusinessId(localStorage.getItem('activeBusinessId') || '');
    recargarAgrupaciones();
    cargarCategorias();
  };

  useDocumentTitle();

  if (!bootReady) return <div style={{ padding: 24 }}>Cargando…</div>;
  const enAppMovil = location.pathname === '/m';
  // La pestaña Asesoría es la página pública: sin el menú ni los asistentes de la app aunque haya sesión.
  const enPaginaPublica = location.pathname.startsWith('/asesoria') || location.pathname.startsWith('/funcionalidades') || location.pathname.startsWith('/recursos') || location.pathname.startsWith('/integraciones') || location.pathname.startsWith('/privacidad') || location.pathname.startsWith('/guias/') || location.pathname.startsWith('/mcp/');
  return (
    <ThemeProviderNegocio activeBizId={activeBusinessId}>
      <AppAlertModal />
      <AppPromptModal />
      <AppConfirmModal />
      <UpdateBanner />
      <ImpersonateBanner />
      {isLogged && <VerComoBanner />}
      {isLogged && role !== 'app_admin' && !enAppMovil && !enPaginaPublica && <Navbar />}
      {isLogged && role !== 'app_admin' && !enAppMovil && !enPaginaPublica && <AnthonyWidget />}
      {/* Chat "Que lo haga Lazarillo": también en el alta (ahí el widget no se muestra). */}
      {isLogged && role !== 'app_admin' && !enPaginaPublica && <AnthonyChat />}
      {/* «Tené Lazarillo en tu inicio» (Diego 07/12/2026): celular desde el navegador y, al terminar el alta, también en la compu. */}
      {isLogged && role !== 'app_admin' && !enPaginaPublica && <SugerirApp />}
      {/* Ajuste a medida "aviso_cliente": mensaje del equipo para este cliente/negocio (13/11). */}
      {isLogged && role !== 'app_admin' && !enAppMovil && <AvisoAjuste />}

      <Routes>
        <Route path="/" element={isLogged ? <Navigate to={role === 'app_admin' ? '/admin' : '/inicio'} replace /> : <LazarilloLanding />} />
        {/* Pestaña Asesoría de la página pública: se ve con o sin sesión. */}
        <Route path="/asesoria" element={<LazarilloLanding />} />
        <Route path="/funcionalidades" element={<LazarilloLanding />} />
        <Route path="/recursos/*" element={<LazarilloLanding />} />
        <Route path="/integraciones/*" element={<LazarilloLanding />} />
        <Route path="/privacidad" element={<LazarilloLanding />} />
        {/* Guías públicas para mandarle a un cliente (Diego 04/12/2026): con o sin sesión. */}
        <Route path="/guias/compras" element={<Suspense fallback={null}><GuiaCompras /></Suspense>} />
        <Route path="/guias/app" element={<Suspense fallback={null}><GuiaApp /></Suspense>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/activar" element={<Activar />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/upload-foto" element={<UploadFoto />} />
        <Route path="/negocio-pausado" element={<NegocioPausado />} />
        <Route path="/en-mantenimiento" element={<EnMantenimiento />} />

        {/* ── Pública: aceptar invitación ── */}
        <Route path="/aceptar-invitacion" element={<AceptarInvitacion />} />

        {/* ── Pública: alta por QR de sucursal (Vista Operación) ── */}
        <Route path="/r/:code" element={<AltaPorQR />} />

        {/* ── Conector de IA (MCP · OAuth 2.0, #244): pantalla de autorización ── */}
        <Route path="/mcp/autorizar" element={<Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><McpAutorizar /></Suspense>} />

        <Route element={<ProtectedRoute />}>
          {/* ADMIN independiente del negocio */}
          <Route path="/admin/*" element={<AdminApp />} />

          {/* App "normal" solo si no es app_admin */}
          {role !== 'app_admin' ? (
            <Route element={<RequireActiveAccount />}>
              {/* ── Selector full-screen: NO va dentro de OnboardingGuard
                   (el selector justamente sirve para elegir negocio cuando
                    hay varios y aún no se seleccionó uno) ── */}
              <Route path="/seleccionar-negocio" element={<SelectorNegocio />} />
              {/* Link único de un artículo o insumo (Diego 07/12/2026): /a/147-1565, /i/147-812 */}
              <Route path="/a/:clave" element={<IrAlArticulo />} />
              <Route path="/i/:clave" element={<IrAlArticulo tipo="insumo" />} />
              {/* Panel de super usuarios (13/11): no depende de tener negocio; lo valida la página y el back. */}
              <Route path="/super" element={<SuperPanel />} />

              <Route element={<OnboardingGuard />}>
                {/* Menú e Insumos comparten la barra (no se recarga al pasar de una a otra) */}
                <Route element={<GestionLayout />}>
                <Route
                  path="/menu"
                  element={
                    <RequireSeccion seccion="recetas">
                    <RequireMaxi onReady={() => { }}>
                      <ArticulosMain
                        agrupacionSeleccionada={agrupacionSeleccionada}
                        setAgrupacionSeleccionada={setAgrupacionSeleccionada}
                        categoriaSeleccionada={categoriaSeleccionada}
                        setCategoriaSeleccionada={setCategoriaSeleccionada}
                        agrupaciones={agrupaciones}
                        categorias={categorias}
                        onBusinessSwitched={onBusinessSwitched}
                        activeBizId={activeBusinessId}
                      />
                    </RequireMaxi>
                    </RequireSeccion>
                  }
                />
                <Route
                  path="/insumos"
                  element={
                    <RequireSeccion seccion="recetas"><Insumos /></RequireSeccion>
                  }
                />
                </Route>
                {/* Operación › Tableros (Diego 12/11/2026): una pestaña por plaza de despacho, con su lámina
                    de armado. /plaza/:id queda como atajo viejo. */}
                {/* Operación › Qué recomendar (Diego 15/12/2026): estrategia de venta para mozos y redes. El Staff
                    también entra (ve cuadrantes e ingredientes, sin importes: lo resuelve el servidor). */}
                <Route path="/recomendar" element={<FuncionVisible id="recomendar"><RequireSeccion seccion="recetas"><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><QueRecomendar /></Suspense></RequireSeccion></FuncionVisible>} />
                <Route path="/tableros" element={<FuncionVisible id="tableros"><RequireSeccion seccion="recetas"><TablerosInicio /></RequireSeccion></FuncionVisible>} />
                <Route path="/tableros/todos" element={<FuncionVisible id="tableros"><RequireSeccion seccion="recetas"><TablerosTodos /></RequireSeccion></FuncionVisible>} />
                <Route path="/tableros/sector/:sid" element={<FuncionVisible id="tableros"><RequireSeccion seccion="recetas"><TablerosSector /></RequireSeccion></FuncionVisible>} />
                <Route path="/tableros/:id" element={<FuncionVisible id="tableros"><RequireSeccion seccion="recetas"><PlazaPage /></RequireSeccion></FuncionVisible>} />
                <Route path="/plaza/:id" element={<PlazaViejaRedirect />} />
                {/* Tareas operativas · producción de la cocina (usuaria 21/11/2026) */}
                <Route path="/produccion" element={<FuncionVisible id="produccion"><Produccion /></FuncionVisible>} />
                <Route path="/mantenimiento" element={<FuncionVisible id="mantenimiento"><Mantenimiento /></FuncionVisible>} />
                <Route
                  path="/agrupacioneslist"
                  element={<AgrupacionesList agrupaciones={agrupaciones} />}
                />
                {/* ── RRHH › Cronogramas (Etapa 1) ── */}
                <Route path="/rrhh/cronogramas" element={<FuncionVisible id="rrhh-cronogramas"><RequireAdminOrOwner><RequireSeccion seccion="rrhh"><RrhhCronogramas /></RequireSeccion></RequireAdminOrOwner></FuncionVisible>} />
                <Route path="/rrhh/nomina" element={<FuncionVisible id="rrhh-nomina"><RequireAdminOrOwner><RequireSeccion seccion="rrhh"><RrhhNomina /></RequireSeccion></RequireAdminOrOwner></FuncionVisible>} />
                {/* ── Panel de Gestión (port de lazarillo_gestion; solo owner/admin) ── */}
                <Route path="/m" element={<RequireAdminOrOwner><RequireSeccion seccion="resultados"><GestionMovil /></RequireSeccion></RequireAdminOrOwner>} />
                <Route path="/mercadopago/vuelta" element={<RequireAdminOrOwner><MercadoPagoVuelta /></RequireAdminOrOwner>} />
                <Route path="/mercadolibre/vuelta" element={<RequireAdminOrOwner><MercadoLibreVuelta /></RequireAdminOrOwner>} />
                <Route path="/conciliacion" element={<FuncionVisible id="conciliacion"><RequireAdminOrOwner><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><Conciliacion /></Suspense></RequireAdminOrOwner></FuncionVisible>} />
                <Route path="/movimientos-bancarios" element={<FuncionVisible id="movimientos-bancarios"><RequireAdminOrOwner><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><MovimientosBancarios /></Suspense></RequireAdminOrOwner></FuncionVisible>} />
                <Route path="/clientes" element={<FuncionVisible id="clientes"><RequireAdminOrOwner><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><Clientes /></Suspense></RequireAdminOrOwner></FuncionVisible>} />
                {/* Rentabilidad › Presupuestador (pendiente #187). Sube oculto: solo lo ven los super
                    usuarios hasta que lo habiliten en Panel super › Funciones por negocio. */}
                <Route path="/presupuestador" element={<FuncionVisible id="presupuestador"><RequireAdminOrOwner><RequireSeccion seccion="recetas"><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><Presupuestador /></Suspense></RequireSeccion></RequireAdminOrOwner></FuncionVisible>} />
                {/* Rentabilidad › Compras: ¿cuánto pago cada insumo? (Diego 10/12/2026). */}
                <Route path="/compras" element={<FuncionVisible id="compras"><RequireAdminOrOwner><RequireSeccion seccion="recetas"><Suspense fallback={<div style={{ padding: 32 }}>Cargando…</div>}><Compras /></Suspense></RequireSeccion></RequireAdminOrOwner></FuncionVisible>} />
                <Route path="/gestion" element={<FuncionVisible id="resultados"><RequireAdminOrOwner><RequireSeccion seccion={['resultados', 'carga']}><PanelOCelular /></RequireSeccion></RequireAdminOrOwner></FuncionVisible>} />
                <Route path="/gestion/conceptos" element={<RequireAdminOrOwner><RequireSeccion seccion="conceptos"><GestionConceptos /></RequireSeccion></RequireAdminOrOwner>} />
                <Route path="/gestion/medios-pago" element={<RequireAdminOrOwner><RequireSeccion seccion="medios"><GestionMediosPago /></RequireSeccion></RequireAdminOrOwner>} />
                <Route path="/perfil" element={<Perfil activeBusinessId={activeBusinessId} />} />
                <Route path="/equipo" element={<RequireAdminOrOwner><MiEquipo /></RequireAdminOrOwner>} />
                {/* Manual de guías y link único por guía (Diego 16/11/2026) */}
                <Route path="/manual" element={<Manual />} />
                <Route path="/manual/:capitulo" element={<Manual />} />
                <Route path="/guia/:id/:sector?" element={<AbrirGuia />} />
                <Route path="/alta" element={<RequireAdminOrOwner><AltaRetomar /></RequireAdminOrOwner>} />
                <Route path="/inicio" element={<Inicio />} />
                <Route path="/configuracion" element={<RequireAdminOrOwner><RequireSeccion seccion={['configuracion', 'conexiones']}><ConfiguracionMain /></RequireSeccion></RequireAdminOrOwner>} />
              </Route>
            </Route>
          ) : (
            <Route path="/menu" element={<AdminApp />} />
          )}
        </Route>

        <Route path="*" element={isLogged ? <Navigate to={role === 'app_admin' ? '/admin' : '/inicio'} replace /> : <LazarilloLanding />} />

      </Routes>
    </ThemeProviderNegocio>
  );
}
