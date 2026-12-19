// src/servicios/apiMcp.js
// Cliente HTTP para el Conector de IA (MCP · solo lectura) en Mi equipo (/equipo).
// Ver Backend/routes/mcpRoutes.js.
import { http } from '@/servicios/apiBusinesses';

const base = (bid) => `/businesses/${bid}/mcp`;

export const McpAPI = {
  estado: (bid) => http(`${base(bid)}/estado`, { cache: false }),
  crearConexion: (bid, { nombre = '', cliente = 'claude' } = {}) =>
    http(`${base(bid)}/conexiones`, {
      method: 'POST',
      body: { nombre, cliente },
    }),
  revocarConexion: (bid, id) =>
    http(`${base(bid)}/conexiones/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  cambiarPermiso: (bid, userId, habilitado) =>
    http(`${base(bid)}/permisos/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: { habilitado: Boolean(habilitado) },
    }),
  oauthContexto: (searchQuery = '') => {
    const q = String(searchQuery || '').replace(/^\?/, '');
    return http(`/mcp/oauth/contexto${q ? `?${q}` : ''}`, { cache: false });
  },
  oauthAprobar: (payload) =>
    http('/mcp/oauth/aprobar', {
      method: 'POST',
      body: payload,
    }),
};
