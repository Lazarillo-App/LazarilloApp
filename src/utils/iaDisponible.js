// src/utils/iaDisponible.js
// Control de entorno para las herramientas de IA por cliente (Google Gemini BYOK):
// - En localhost y testing: habilitadas para pruebas y ajustes.
// - En producción (main): ocultas hasta finalizar todas las validaciones con cuentas reales.
// Se puede forzar con VITE_IA_ACTIVA=true|false en el build si hace falta.
import { BASE } from '@/servicios/apiBase';

export function iaHabilitadaEnEntorno() {
  const flag = String(import.meta.env?.VITE_IA_ACTIVA || '').trim().toLowerCase();
  if (flag === 'true' || flag === '1') return true;
  if (flag === 'false' || flag === '0') return false;
  if (typeof window !== 'undefined') {
    const host = String(window.location?.hostname || '').toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host.includes('testing') || host.endsWith('.onrender.com')) {
      return true;
    }
  }
  return String(BASE || '').toLowerCase().includes('testing');
}
