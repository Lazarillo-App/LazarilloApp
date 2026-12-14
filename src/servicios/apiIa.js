// src/servicios/apiIa.js
// Cliente HTTP para Inteligencia Artificial (Google Gemini BYOK) por negocio.
// Ver Backend/routes/iaClienteRoutes.js.
import { http } from '@/servicios/apiBusinesses';

const base = (bid) => `/businesses/${bid}/ia`;

export const IaAPI = {
  estado: (bid, { branchId = null } = {}) => {
    const q = branchId != null ? `?branch_id=${encodeURIComponent(branchId)}` : '';
    return http(`${base(bid)}/estado${q}`, { cache: false });
  },
  config: (bid) => http(`${base(bid)}/config`, { cache: false }),
  probar: (bid, { apiKey = '' } = {}) =>
    http(`${base(bid)}/probar`, {
      method: 'POST',
      timeoutMs: 25000,
      body: apiKey ? { apiKey } : {},
    }),
  guardarConfig: (bid, payload) =>
    http(`${base(bid)}/config`, {
      method: 'PUT',
      timeoutMs: 30000,
      body: payload,
    }),
  desconectarClave: (bid, { alcance = 'auto' } = {}) =>
    http(`${base(bid)}/clave?alcance=${encodeURIComponent(alcance)}`, {
      method: 'DELETE',
    }),
  guardarLimiteSucursal: (bid, payload) =>
    http(`${base(bid)}/sucursales/limite`, {
      method: 'PUT',
      body: payload,
    }),
  estilosFoto: (bid) => http(`${base(bid)}/estilos-foto`, { cache: false }),
  mejorarFoto: (bid, payload) =>
    http(`${base(bid)}/mejorar-foto`, {
      method: 'POST',
      timeoutMs: 90000,
      body: payload,
    }),
  leerFactura: (bid, payload) =>
    http(`${base(bid)}/leer-factura`, {
      method: 'POST',
      timeoutMs: 95000,
      body: payload,
    }),
  buscarPreciosWeb: (bid, payload) =>
    http(`${base(bid)}/buscar-precios-web`, {
      method: 'POST',
      timeoutMs: 120000,
      body: payload,
    }),
};
