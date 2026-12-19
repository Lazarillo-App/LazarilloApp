// src/servicios/apiConciliacion.js
// Módulo de conciliación bancaria y conexión con Mercado Pago (14/11/2026). Todo va por
// SUCURSAL: `suc` = 0 para la principal, o el id de la sucursal. Ver
// Backend/routes/conciliacionRoutes.js y mercadopagoRoutes.js.
import { http } from '@/servicios/apiBusinesses';

const base = (bid) => `/businesses/${bid}/conciliacion`;
const q = (suc, extra = '') => `?sucursal=${Number(suc) || 0}${extra}`;

/** id de sucursal del BranchContext ('main' / null / número) → número para el backend */
export const sucursalNum = (branchId) => (branchId === 'main' || branchId == null ? 0 : Number(branchId) || 0);

export const ConciliacionAPI = {
  cargar: (bid, suc) => http(`${base(bid)}${q(suc)}`, { cache: false, timeoutMs: 60000 }),
  guardarFuente: (bid, suc, tipo, filas, archivo) =>
    http(`${base(bid)}/fuentes/${tipo}${q(suc)}`, { method: 'PUT', timeoutMs: 120000, body: { filas, archivo } }),
  borrarFuente: (bid, suc, tipo) => http(`${base(bid)}/fuentes/${tipo}${q(suc)}`, { method: 'DELETE' }),
  leerEstado: (bid, suc, periodo) => http(`${base(bid)}/estado${q(suc, `&periodo=${encodeURIComponent(periodo)}`)}`, { cache: false }),
  guardarEstado: (bid, suc, periodo, estado) =>
    http(`${base(bid)}/estado${q(suc)}`, { method: 'PUT', timeoutMs: 60000, body: { periodo, estado } }),
  // Mandar registros a otro PDV de la organización (20/11): items [{ tipo: 'ventas'|'banco'|'pagos', clave, fila }].
  // Deshacer el día (03/12): los traslados de esa fecha vuelven a su PDV de origen.
  deshacerDia: (bid, suc, fecha) => http(`${base(bid)}/traslados/deshacer-dia${q(suc)}`, { method: 'POST', timeoutMs: 60000, body: { fecha } }),
  trasladar: (bid, suc, haciaBid, hacia, items) => http(`${base(bid)}/traslados${q(suc)}`, { method: 'POST', timeoutMs: 60000, body: { haciaBid, hacia, items } }),
  // PDV de toda la organización a los que se puede mandar (20/11): [{ bid, suc, negocio, nombre }].
  destinos: (bid, suc) => http(`${base(bid)}/destinos${q(suc)}`, { cache: false }),
  guardarPagadores: (bid, suc, mapa, acciones = []) => http(`${base(bid)}/pagadores${q(suc)}`, { method: 'PUT', body: acciones.length ? { mapa, acciones } : { mapa } }),
  // Ventas y cobranzas de cuenta corriente desde MaxiRest (lo que sube el kit a Render).
  maxiEstado: (bid, suc) => http(`${base(bid)}/maxi${q(suc)}`, { cache: false }),
  maxiTraer: (bid, suc, desde, hasta) =>
    http(`${base(bid)}/maxi${q(suc, `&desde=${desde}&hasta=${hasta}`)}`, { cache: false, timeoutMs: 120000 }),
};

// Comprobantes de venta anulados en Lazarillo (Diego 15/12/2026, pedido #16): salen de la facturación,
// la conciliación y las ventas por artículo. Ver Backend/routes/ventasAnuladasRoutes.js.
const vaBase = (bid) => `/businesses/${bid}/ventas-anuladas`;
export const VentasAnuladasAPI = {
  // suc null = todas las sucursales; desde/hasta opcionales (AAAA-MM-DD).
  listar: (bid, suc, desde, hasta) => {
    const p = new URLSearchParams();
    if (suc != null) p.set('sucursal', String(suc));
    if (desde) p.set('desde', desde);
    if (hasta) p.set('hasta', hasta);
    const s = p.toString();
    return http(`${vaBase(bid)}${s ? '?' + s : ''}`, { cache: false });
  },
  detalle: (bid, suc, comprobante, fecha) =>
    http(`${vaBase(bid)}/detalle${q(suc, `&comprobante=${encodeURIComponent(comprobante)}&fecha=${fecha}`)}`, { cache: false }),
  anular: (bid, suc, body) => http(`${vaBase(bid)}${q(suc)}`, { method: 'POST', body }),
  deshacer: (bid, id) => http(`${vaBase(bid)}/${id}/deshacer`, { method: 'POST' }),
};

// Conexión con Mercado Pago, una por sucursal. En `conectar` la sucursal viaja en el state.
const mpBase = (bid) => `/businesses/${bid}/mercadopago`;
export const MercadoPagoAPI = {
  estado: (bid, suc) => http(`${mpBase(bid)}/estado${q(suc)}`, { cache: false }),
  // Clientes (14/11): los que pagaron por MP, de todas las sucursales del negocio.
  clientes: (bid) => http(`${mpBase(bid)}/clientes`, { cache: false, timeoutMs: 60000 }),
  autorizar: (bid, suc) => http(`${mpBase(bid)}/autorizar${q(suc)}`, { cache: false }),
  conectar: (bid, code, state) => http(`${mpBase(bid)}/conectar`, { method: 'POST', timeoutMs: 60000, body: { code, state } }),
  // Con varias cuentas en la sucursal (15/11) se dice cuál: `cuenta` = user_id de MP.
  // Proveedor vinculado a la cuenta (15/11): a él van sus comisiones e impuestos.
  proveedor: (bid, suc, cuenta, codPro) => http(`${mpBase(bid)}/proveedor${q(suc)}`, { method: 'POST', body: { cuenta, codPro } }),
  // Qué cuenta define el CUIT de la sucursal (15/11).
  cuitSucursal: (bid, suc, cuenta) => http(`${mpBase(bid)}/cuit-sucursal${q(suc)}`, { method: 'POST', body: { cuenta } }),
  desconectar: (bid, suc, cuenta) => http(`${mpBase(bid)}${q(suc, cuenta ? `&cuenta=${encodeURIComponent(cuenta)}` : '')}`, { method: 'DELETE' }),
  // Lo que descuenta MP, al tablero (15/11): resumen del mes, proveedor/concepto por tipo y encendido.
  cargos: (bid, mes) => http(`${mpBase(bid)}/cargos?mes=${encodeURIComponent(mes || '')}`, { cache: false, timeoutMs: 60000 }),
  cargosConfig: (bid, body) => http(`${mpBase(bid)}/cargos/config`, { method: 'POST', body }),
  cargosDetalle: (bid, mes, grupo) => http(`${mpBase(bid)}/cargos/detalle?mes=${encodeURIComponent(mes || '')}&grupo=${encodeURIComponent(grupo)}`, { cache: false, timeoutMs: 60000 }),
  cargosCrearConceptos: (bid, body) => http(`${mpBase(bid)}/cargos/crear-conceptos`, { method: 'POST', body, timeoutMs: 60000 }),
  cargosCrearProveedor: (bid, body) => http(`${mpBase(bid)}/cargos/crear-proveedor`, { method: 'POST', body }),
  cargosActivar: (bid, body) => http(`${mpBase(bid)}/cargos/activar`, { method: 'POST', body }),
  // Marcas a mano sobre los movimientos (19/11): «Gasto personal» en lo que salió.
  marcas: (bid, suc) => http(`${mpBase(bid)}/marcas${q(suc)}`, { cache: false }),
  marcar: (bid, suc, body) => http(`${mpBase(bid)}/marcas${q(suc)}`, { method: 'POST', body }),
  sincronizar: (bid, suc, desde, hasta) =>
    http(`${mpBase(bid)}/sincronizar${q(suc)}`, { method: 'POST', timeoutMs: 300000, body: { desde, hasta } }),
  // Reporte de liberaciones (nombres de pagadores y egresos): MP lo arma en unos minutos.
  reporte: (bid, suc, desde, hasta) =>
    http(`${mpBase(bid)}/reporte${q(suc)}`, { method: 'POST', timeoutMs: 120000, body: { desde, hasta } }),
};
