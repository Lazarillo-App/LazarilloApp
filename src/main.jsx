// src/main.jsx
// Dos entradas (Diego 14/12/2026, SEO: la home tiene que cargar rápido en el celular):
// · Página pública sin sesión (/, /funcionalidades, /asesoria, /recursos…) → solo la landing (LandingSola.jsx).
// · Todo lo demás → la app completa (AppCompleta.jsx). Si desde la landing se va a otra ruta
//   (Ingresar, Registrarme…), LandingSola recarga la página y entra por acá a la app completa.
import './index.css';
import { APP_BASENAME } from './servicios/apiBase';

const PUBLICAS = ['/', '/funcionalidades', '/asesoria', '/privacidad'];
const base = APP_BASENAME === '/' ? '' : APP_BASENAME;
const ruta = (location.pathname.startsWith(base) ? location.pathname.slice(base.length) : location.pathname).replace(/\/+$/, '') || '/';
let conSesion = false;
try { conSesion = !!localStorage.getItem('token'); } catch { /* sin acceso a localStorage: se trata como sin sesión */ }

const root = document.getElementById('root');
const publica = PUBLICAS.includes(ruta) || ruta.startsWith('/recursos') || ruta.startsWith('/integraciones');
if (publica && !conSesion) import('./paginas/LandingSola.jsx').then((m) => m.montar(root));
else import('./AppCompleta.jsx').then((m) => m.montar(root));
