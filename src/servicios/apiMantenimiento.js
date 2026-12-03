// src/servicios/apiMantenimiento.js — Operación › Mantenimiento (21/11/2026). Ver Backend/services/mantenimiento.js.
import { http as httpBase } from '@/servicios/apiBusinesses';
import { conSucursal } from '@/servicios/apiProduccion';
import { achicarFoto } from '@/utils/achicarFoto';

const http = (path, opts) => httpBase(conSucursal(path), opts);

const base = (bid) => `/businesses/${bid}/mantenimiento`;
const sin = { cache: false };

export const MantenimientoAPI = {
  contexto: (bid) => http(`${base(bid)}/contexto`, sin),
  equipos: (bid) => http(`${base(bid)}/equipos`, sin),
  equipo: (bid, id) => http(`${base(bid)}/equipos/${id}`, sin),
  guardarEquipo: (bid, e) => (e.id
    ? http(`${base(bid)}/equipos/${e.id}`, { method: 'PUT', body: e })
    : http(`${base(bid)}/equipos`, { method: 'POST', body: e })),
  fotoEquipo: (bid, id, body) => http(`${base(bid)}/equipos/${id}/foto`, { method: 'PUT', body }),
  borrarEquipo: (bid, id) => http(`${base(bid)}/equipos/${id}`, { method: 'DELETE' }),
  guardarPlan: (bid, equipoId, p) => (p.id
    ? http(`${base(bid)}/equipos/${equipoId}/planes/${p.id}`, { method: 'PUT', body: p })
    : http(`${base(bid)}/equipos/${equipoId}/planes`, { method: 'POST', body: p })),
  borrarPlan: (bid, equipoId, planId) => http(`${base(bid)}/equipos/${equipoId}/planes/${planId}`, { method: 'DELETE' }),
  ordenes: (bid) => http(`${base(bid)}/ordenes`, sin),
  // Calendario semanal (Tareas Operativas): todas las órdenes de esos días, en cualquier estado.
  ordenesSemana: (bid, desde, hasta) => http(`${base(bid)}/ordenes?vista=semana&desde=${desde}&hasta=${hasta}`, sin),
  crearOrden: (bid, body) => http(`${base(bid)}/ordenes`, { method: 'POST', body }),
  reportarFalla: (bid, body) => http(`${base(bid)}/fallas`, { method: 'POST', body }),
  accion: (bid, id, accion, body = {}) => http(`${base(bid)}/ordenes/${id}/${accion}`, { method: 'POST', body }),
  registros: (bid) => http(`${base(bid)}/registros`, sin),
  crearRegistro: (bid, body) => http(`${base(bid)}/registros`, { method: 'POST', body }),
  editarRegistro: (bid, id, body) => http(`${base(bid)}/registros/${id}`, { method: 'PUT', body }),
  borrarRegistro: (bid, id) => http(`${base(bid)}/registros/${id}`, { method: 'DELETE' }),
  // Mantenimiento hecho antes de usar Lazarillo (fecha pasada, foto o certificado). Devuelve la ficha del equipo.
  cargarHistorico: (bid, body) => http(`${base(bid)}/historico`, { method: 'POST', body }),
  subirFoto: async (bid, archivo) => {
    const file = await achicarFoto(archivo);
    const fd = new FormData();
    fd.append('file', file, file?.name || 'mantenimiento.jpg');
    return http(`${base(bid)}/foto`, { method: 'POST', body: fd });
  },
};
