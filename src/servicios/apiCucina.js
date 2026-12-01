// src/servicios/apiCucina.js
// Cucina (01/12/2026): conexión del negocio con una sucursal de Cucina (API oficial, x-api-key), solo lectura.
// Ver Backend/routes/cucinaRoutes.js.
import { http } from '@/servicios/apiBusinesses';

const base = (bid) => `/businesses/${bid}/cucina`;

export const CucinaAPI = {
  estado: (bid) => http(`${base(bid)}/estado`, { cache: false }),
  // Sucursales que ve la API Key (para elegir cuál va a este negocio). No guarda nada.
  sucursales: (bid, apiKey) => http(`${base(bid)}/sucursales`, { method: 'POST', timeoutMs: 60000, body: { apiKey } }),
  conectar: (bid, apiKey, idSucursal, branchId = null) =>
    http(`${base(bid)}/conectar`, { method: 'POST', timeoutMs: 60000, body: { apiKey, idSucursal, branchId } }),
  desconectar: (bid) => http(base(bid), { method: 'DELETE' }),
  sincronizar: (bid) => http(`${base(bid)}/sincronizar`, { method: 'POST' }),
};
