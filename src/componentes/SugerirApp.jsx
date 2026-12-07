// src/componentes/SugerirApp.jsx
// «Tené Lazarillo en tu inicio» (Diego 07/12/2026: la guía de agregar la app al celular es casi
// esencial; que aparezca sola en el momento justo, no solo por WhatsApp).
// · En el celular, desde el navegador (no desde la app ya agregada): una tarjeta chica abajo.
//   Android con «Instalar» directo (beforeinstallprompt); iPhone con los pasos en una línea.
// · Al terminar el asistente de alta (evento business:created; queda en sessionStorage
//   lazarillo:sugerir-app por si recarga), también en la compu:
//   «Llevalo en el bolsillo» con un QR a la guía para abrirla desde el celular.
// Se cierra con ✕ y no vuelve por 14 días (preferencia de este navegador, no se guarda en el servidor).
import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import QRCode from 'qrcode';

const CLAVE_CERRADA = 'lazarillo:app-sugerida';
export const CLAVE_ALTA = 'lazarillo:sugerir-app';
const DIAS = 14;
const ICONO = '/apple-touch-icon.png';
const RUTAS_FUERA = ['/guias', '/login', '/register', '/activar', '/alta', '/r/', '/aceptar-invitacion', '/pantalla', '/forgot-password', '/reset-password'];

const leer = (k, s = localStorage) => { try { return s.getItem(k); } catch { return null; } };
const escribir = (k, v, s = localStorage) => { try { if (v == null) s.removeItem(k); else s.setItem(k, v); } catch { /* sin storage */ } };

function instalada() {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; }
}
function esCelular() {
  try {
    const angosto = window.matchMedia('(max-width: 899.95px)').matches;
    const tactil = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return angosto && tactil;
  } catch { return false; }
}
const esIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// El navegador avisa una sola vez por carga que se puede instalar: se guarda apenas llega.
let eventoInstalar = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); eventoInstalar = e; window.dispatchEvent(new Event('lazarillo:instalable')); });
}

const Compartir = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: '-2px' }}>
    <path d="M12 3v12" /><path d="M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);

export default function SugerirApp() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [modo, setModo] = useState(null); // 'celu' | 'compu'
  const [puedeInstalar, setPuedeInstalar] = useState(!!eventoInstalar);
  const [qr, setQr] = useState('');

  useEffect(() => {
    const f = () => setPuedeInstalar(!!eventoInstalar);
    window.addEventListener('lazarillo:instalable', f);
    const ok = () => { setToca(false); escribir(CLAVE_ALTA, null, sessionStorage); };
    window.addEventListener('appinstalled', ok);
    return () => { window.removeEventListener('lazarillo:instalable', f); window.removeEventListener('appinstalled', ok); };
  }, []);

  const fuera = RUTAS_FUERA.some((r) => pathname.startsWith(r));
  // Se decide una vez por carga (no reaparece en cada pantalla): si corresponde, se muestra un rato
  // después de entrar, para que primero se vea la pantalla.
  const [toca, setToca] = useState(false);
  useEffect(() => {
    if (instalada()) return undefined;
    const despuesDelAlta = leer(CLAVE_ALTA, sessionStorage) === '1';
    const reciente = Date.now() - (Number(leer(CLAVE_CERRADA)) || 0) < DIAS * 864e5;
    const celu = esCelular();
    if (!despuesDelAlta && (!celu || reciente)) return undefined;
    const t = setTimeout(() => { setModo(celu ? 'celu' : 'compu'); setToca(true); }, 3500);
    return () => clearTimeout(t);
  }, []);
  // Mientras corre una guía de Anthony (capas data-guia) no compite con ella: espera a que termine.
  const [tapado, setTapado] = useState(false);
  useEffect(() => {
    if (!toca) return undefined;
    const mirar = () => setTapado(!!document.querySelector('[data-guia=""]'));
    mirar();
    const t = setInterval(mirar, 1200);
    return () => clearInterval(t);
  }, [toca]);
  useEffect(() => { setVisible(toca && !fuera && !tapado); }, [toca, fuera, tapado]);
  // Al terminar el asistente de alta (o crear un negocio) se dispara business:created: ahí se
  // sugiere también en la compu, una vez («Llevalo en el bolsillo» con el QR).
  useEffect(() => {
    const f = () => {
      if (instalada()) return;
      escribir(CLAVE_ALTA, '1', sessionStorage);
      setTimeout(() => { setModo(esCelular() ? 'celu' : 'compu'); setToca(true); }, 3500);
    };
    window.addEventListener('business:created', f);
    return () => window.removeEventListener('business:created', f);
  }, []);

  useEffect(() => {
    if (modo !== 'compu' || qr) return;
    QRCode.toDataURL(`${window.location.origin}/guias/app`, { margin: 1, width: 220, color: { dark: '#14213D', light: '#FFFFFF' } })
      .then(setQr).catch(() => {});
  }, [modo, qr]);

  if (!visible) return null;

  const cerrar = () => { setToca(false); setVisible(false); escribir(CLAVE_CERRADA, String(Date.now())); escribir(CLAVE_ALTA, null, sessionStorage); };
  const instalar = async () => {
    const e = eventoInstalar; if (!e) return;
    e.prompt();
    try { const r = await e.userChoice; if (r?.outcome === 'accepted') { escribir(CLAVE_ALTA, null, sessionStorage); setToca(false); } } catch { /* nada */ }
    eventoInstalar = null; setPuedeInstalar(false);
  };
  const enM = pathname === '/m';
  const base = {
    position: 'fixed', zIndex: 1300, fontFamily: "'Archivo', system-ui, sans-serif", color: '#15213E',
    background: '#fff', border: '1px solid #DCE5F0', borderRadius: 16, boxShadow: '0 10px 30px rgba(21,33,62,.18)',
  };
  const botonX = (
    <button type="button" onClick={cerrar} aria-label="Cerrar"
      style={{ position: 'absolute', top: 4, right: 4, width: 44, height: 44, border: 'none', background: 'transparent', fontSize: 18, color: '#8696B2', cursor: 'pointer' }}>✕</button>
  );
  const btn = { minHeight: 44, padding: '0 16px', borderRadius: 22, border: 'none', fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' };

  if (modo === 'compu') {
    return (
      <div role="dialog" aria-label="Lazarillo en tu celular" data-no-captura="" style={{ ...base, right: 96, bottom: 24, width: 380, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center' }}>
        {botonX}
        {qr ? <img src={qr} alt="QR de la guía" width={112} height={112} style={{ borderRadius: 8, flexShrink: 0 }} /> : <div style={{ width: 112, height: 112 }} />}
        <div style={{ paddingRight: 18 }}>
          <div style={{ fontFamily: "'Sora', 'Archivo', sans-serif", fontWeight: 700, fontSize: 15.5, marginBottom: 4 }}>📲 Llevalo en el bolsillo</div>
          <div style={{ fontSize: 13.5, color: '#46587A', lineHeight: 1.45, marginBottom: 10 }}>Escaneá el código con tu celular y agregá Lazarillo a tu inicio, como una app.</div>
          <Link to="/guias/app" onClick={() => escribir(CLAVE_ALTA, null, sessionStorage)} style={{ ...btn, minHeight: 36, background: '#EEF8FD', color: '#1E87B5', border: '1px solid #bfdcef' }}>Ver la guía</Link>
        </div>
      </div>
    );
  }

  const iphone = esIphone();
  return (
    <div role="dialog" aria-label="Tené Lazarillo en tu inicio" data-no-captura=""
      style={{ ...base, left: 12, right: 12, bottom: `calc(${enM ? 76 : 104}px + env(safe-area-inset-bottom))`, maxWidth: 460, margin: '0 auto', padding: '14px 16px 14px 14px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
      {botonX}
      <img src={ICONO} alt="" width={44} height={44} style={{ borderRadius: 10, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0, paddingRight: 28 }}>
        <div style={{ fontFamily: "'Sora', 'Archivo', sans-serif", fontWeight: 700, fontSize: 15, marginBottom: 3 }}>Tené Lazarillo en tu inicio</div>
        {iphone ? (
          <div style={{ fontSize: 13.5, color: '#46587A', lineHeight: 1.45 }}>
            Tocá Compartir <span style={{ color: '#2F80ED' }}><Compartir /></span> y después <b style={{ color: '#15213E' }}>Agregar a inicio</b>. Se abre como una app.
          </div>
        ) : (
          <div style={{ fontSize: 13.5, color: '#46587A', lineHeight: 1.45 }}>Abrilo con un toque desde tu pantalla, como una app y sin bajar nada.</div>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {!iphone && puedeInstalar && <button type="button" onClick={instalar} style={{ ...btn, background: '#5BC2EA', color: '#15213E' }}>Instalar</button>}
          <Link to="/guias/app" style={{ ...btn, background: !iphone && puedeInstalar ? 'transparent' : '#EEF8FD', color: '#1E87B5', border: '1px solid #bfdcef' }}>{iphone ? 'Ver cómo' : 'Ver los pasos'}</Link>
        </div>
      </div>
    </div>
  );
}
