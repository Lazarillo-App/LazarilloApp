// src/servicios/apiWaitry.js
// Waitry (07/12/2026): conexión del negocio con un local de Waitry (API oficial, solo lectura).
// Ver Backend/routes/waitryRoutes.js.
import { http } from '@/servicios/apiBusinesses';

const base = (bid) => `/businesses/${bid}/waitry`;

export const WaitryAPI = {
  estado: (bid) => http(`${base(bid)}/estado`, { cache: false }),
  // Locales (places) que ve ese usuario de Waitry (para elegir cuál va a este negocio). No guarda nada.
  locales: (bid, { usuario, password, ambiente = 'prod', clientId = null, clientSecret = null }) =>
    http(`${base(bid)}/locales`, {
      method: 'POST',
      timeoutMs: 60000,
      body: { usuario, password, ambiente, clientId, clientSecret },
    }),
  conectar: (bid, { usuario, password, placeId, branchId = null, ambiente = 'prod', clientId = null, clientSecret = null }) =>
    http(`${base(bid)}/conectar`, {
      method: 'POST',
      timeoutMs: 60000,
      body: { usuario, password, placeId, branchId, ambiente, clientId, clientSecret },
    }),
  desconectar: (bid) => http(base(bid), { method: 'DELETE' }),
  sincronizar: (bid) => http(`${base(bid)}/sincronizar`, { method: 'POST' }),
};
