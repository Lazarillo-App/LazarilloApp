// src/servicios/apiSoporte.js
// Pedidos de los clientes (chat de Anthony) y panel de super usuarios (13/11/2026).
import { http } from '@/servicios/apiBusinesses';

const negocioActivo = () => {
  try { return Number(localStorage.getItem('activeBusinessId')) || null; } catch { return null; }
};

// ── Cliente ──
export const SoporteAPI = {
  chat: () => http('/soporte/chat', { withBusinessId: false, cache: false }),
  enviar: (body) => http('/soporte/mensaje', { method: 'POST', withBusinessId: false, timeoutMs: 60000, body: { businessId: negocioActivo(), ...body } }),
  misPedidos: () => http('/soporte/mis-pedidos', { withBusinessId: false, cache: false }),
  sinLeer: () => http('/soporte/sin-leer', { withBusinessId: false, cache: false }),
  marcarVistos: () => http('/soporte/mis-pedidos/vistos', { method: 'POST', withBusinessId: false }),
  responder: (id, texto) => http(`/soporte/mis-pedidos/${id}/responder`, { method: 'POST', withBusinessId: false, body: { texto } }),
  ajustes: () => {
    const b = negocioActivo();
    return http(`/soporte/ajustes${b ? `?businessId=${b}` : ''}`, { withBusinessId: false, cache: false });
  },
};

// ── Super usuarios ──
const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
export const SuperAPI = {
  pedidos: (filtros) => http(`/superusuarios/pedidos${qs(filtros)}`, { withBusinessId: false, cache: false }),
  pedido: (id) => http(`/superusuarios/pedidos/${id}`, { withBusinessId: false, cache: false }),
  actualizarPedido: (id, cambios) => http(`/superusuarios/pedidos/${id}`, { method: 'PATCH', withBusinessId: false, body: cambios }),
  responder: (id, texto, interna = false) => http(`/superusuarios/pedidos/${id}/respuestas`, { method: 'POST', withBusinessId: false, body: { texto, interna } }),
  config: () => http('/superusuarios/soporte/config', { withBusinessId: false, cache: false }),
  guardarConfig: (config) => http('/superusuarios/soporte/config', { method: 'PUT', withBusinessId: false, body: { config } }),
  telegramChats: () => http('/superusuarios/telegram/chats', { withBusinessId: false, cache: false }),
  telegramProbar: () => http('/superusuarios/telegram/probar', { method: 'POST', withBusinessId: false }),
  ajustes: () => http('/superusuarios/ajustes', { withBusinessId: false, cache: false }),
  guardarAjuste: (a) => http('/superusuarios/ajustes', { method: 'POST', withBusinessId: false, body: a }),
  borrarAjuste: (id) => http(`/superusuarios/ajustes/${id}`, { method: 'DELETE', withBusinessId: false }),
  buscarAlcance: (tipo, q) => http(`/superusuarios/buscar-alcance${qs({ tipo, q })}`, { withBusinessId: false, cache: false }),
  superusuarios: () => http('/superusuarios', { withBusinessId: false, cache: false }),
  // Funciones por negocio (17/11/2026). ocultos null = el negocio vuelve al default.
  funciones: () => http('/superusuarios/funciones', { withBusinessId: false, cache: false }),
  guardarFunciones: (businessId, ocultos, antes) => http('/superusuarios/funciones', { method: 'PUT', withBusinessId: false, body: { business_id: businessId, ocultos, antes } }),
  pausarNegocio: (businessId, pausar, motivo) => http(`/superusuarios/negocios/${businessId}/${pausar ? 'pausar' : 'reactivar'}`, { method: 'POST', withBusinessId: false, body: { motivo } }),
  // Avisos del panel (solapa "Admins" de la campana).
  actividad: () => http('/superusuarios/actividad', { withBusinessId: false, cache: false }),
  // Soporte Lazarillo por cuenta (tablero #103): listar y soltar / volver a activar.
  soporteCuentas: () => http('/superusuarios/soporte-cuentas', { withBusinessId: false, cache: false }),
  cambiarSoporte: (orgId, activo) => http(`/superusuarios/soporte-cuentas/${orgId}`, { method: 'PATCH', withBusinessId: false, body: { activo } }),
  actividadVista: () => http('/superusuarios/actividad/visto', { method: 'POST', withBusinessId: false }),
  // Guía del proyecto: qué queremos lograr y cómo trabajamos (14/11/2026).
  guia: () => http('/superusuarios/guia', { withBusinessId: false, cache: false }),
  // Calendario de feriados único (20/11/2026)
  feriados: (anio) => http(`/superusuarios/feriados?anio=${anio}`, { withBusinessId: false, cache: false }),
  crearFeriado: (body) => http('/superusuarios/feriados', { method: 'POST', withBusinessId: false, body }),
  editarFeriado: (id, body) => http(`/superusuarios/feriados/${id}`, { method: 'PUT', withBusinessId: false, body }),
  borrarFeriado: (id) => http(`/superusuarios/feriados/${id}`, { method: 'DELETE', withBusinessId: false }),
  // Logos de «Ya lo usan» en la landing (07/12/2026)
  landingLogos: () => http('/superusuarios/landing-logos', { withBusinessId: false, cache: false }),
  cambiarLandingLogo: (id, body) => http(`/superusuarios/landing-logos/${id}`, { method: 'PATCH', withBusinessId: false, body }),
  guardarGuia: (texto) => http('/superusuarios/guia', { method: 'PUT', withBusinessId: false, body: { texto } }),
  // Manual (16/11/2026): capítulos en la base, editables desde el panel.
  manual: () => http('/superusuarios/manual', { withBusinessId: false, cache: false }),
  guardarCapitulo: (id, cap) => http(`/superusuarios/manual/${encodeURIComponent(id)}`, { method: 'PUT', withBusinessId: false, body: cap }),
  borrarCapitulo: (id) => http(`/superusuarios/manual/${encodeURIComponent(id)}`, { method: 'DELETE', withBusinessId: false }),
  subirImagenManual: (formData) => http('/superusuarios/manual/imagen', { method: 'POST', withBusinessId: false, body: formData }),
  // Tablero de tareas del equipo (13/11/2026).
  tareas: () => http('/superusuarios/tareas', { withBusinessId: false, cache: false }),
  tarea: (id) => http(`/superusuarios/tareas/${id}`, { withBusinessId: false, cache: false }),
  crearTarea: (t) => http('/superusuarios/tareas', { method: 'POST', withBusinessId: false, body: t }),
  actualizarTarea: (id, cambios) => http(`/superusuarios/tareas/${id}`, { method: 'PATCH', withBusinessId: false, body: cambios }),
  borrarTarea: (id) => http(`/superusuarios/tareas/${id}`, { method: 'DELETE', withBusinessId: false }),
  notaTarea: (id, texto) => http(`/superusuarios/tareas/${id}/notas`, { method: 'POST', withBusinessId: false, body: { texto } }),
  borrarNotaTarea: (id, notaId) => http(`/superusuarios/tareas/${id}/notas/${notaId}`, { method: 'DELETE', withBusinessId: false }),
};
