// src/componentes/gestion/CargarFactura.jsx
// Botón "+ Cargar Gastos" del Panel y "Ver factura" (lazarillo_gestion/components/facturas/
// cargar-factura.tsx y ver-factura.tsx). Se carga en la sucursal elegida arriba.

import React, { useEffect, useState } from 'react';
import { Alert, Box, CircularProgress, Dialog, Snackbar, useMediaQuery } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GestionAPI, gestionFetch } from '@/servicios/apiGestion';
import { usePanelGestion } from '@/gestion/panelContext';
import { refrescarCompras, useMaestrosFactura } from '@/gestion/hooksPanel';
import { ctxDesdeCelda } from '@/gestion/cargaUtils';
import ModalNuevaCarga, { edeDesdeFactura } from './ModalCargaFactura';
import CompraLineasModal from './CompraLineasModal';
import { useReglasCarga } from './apertura/useReglasCarga';
import { useAbrirGuia } from '@/componentes/asistente/guias';

const pesos = (n) => `$ ${Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;
// Con "Todas las sucursales" se carga igual: arranca en la principal y el PDV se elige en cada
// registro (Diego 06/11/2026: en Container FC no dejaba cargar).
const lugarDe = (lugares, sucursalCaja, businessId) => {
  if (sucursalCaja === undefined) return (lugares ?? []).find((l) => l.id === -Number(businessId)) ?? (lugares ?? [])[0] ?? null;
  const id = sucursalCaja === 'principal' ? -Number(businessId) : Number(sucursalCaja);
  return (lugares ?? []).find((l) => l.id === id) ?? null;
};

// Lo que no pudo llegar a los costos de las recetas: mejor decirlo que dejar un costo viejo sin que se note.
function avisoConCostos(txt, costos) {
  const faltan = costos?.sinVincular ?? [];
  const partes = [];
  if (faltan.length) partes.push(`${faltan.length === 1 ? 'Este renglón no está vinculado' : `${faltan.length} renglones no están vinculados`} a un insumo y no mueve${faltan.length === 1 ? '' : 'n'} costos: ${faltan.slice(0, 4).join(', ')}${faltan.length > 4 ? '…' : ''}.`);
  if (costos?.descartados) partes.push(`${costos.descartados === 1 ? 'Un precio' : `${costos.descartados} precios`} muy distinto${costos.descartados === 1 ? '' : 's'} a los anteriores no se aplicó: revisá la cantidad o el envase.`);
  return partes.length ? { sev: 'warning', txt: `${txt}. ${partes.join(' ')}` } : { txt };
}

function Aviso({ aviso, onClose }) {
  return (
    <Snackbar open={!!aviso} autoHideDuration={aviso?.sev === 'warning' ? 12000 : 4000} onClose={onClose} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      {aviso ? <Alert severity={aviso.sev ?? 'success'} variant="filled" onClose={onClose}>{aviso.txt}</Alert> : undefined}
    </Snackbar>
  );
}

// `pedido`: celda vacía tocada en el Panel; abre un Gasto Vario ya armado.
// `abrirAlMontar`: se entra desde la home ("Carga de gastos") y el modal arranca abierto.
export default function CargarFactura({ pedido, onPedidoAtendido, etiqueta = 'Cargar Gastos', abrirAlMontar = false, onAbiertoAlMontar, onAbiertoCambia, cerrarAhora }) {
  const { businessId, sucursal, sucursalCaja } = usePanelGestion();
  const queryClient = useQueryClient();
  const [abierto, setAbierto] = useState(abrirAlMontar);
  useEffect(() => { if (abrirAlMontar) onAbiertoAlMontar?.(); }, [abrirAlMontar, onAbiertoAlMontar]);
  // El Panel sabe si la carga está abierta: su guía espera a que se cierre (Diego 17/11/2026).
  useEffect(() => { onAbiertoCambia?.(abierto); }, [abierto, onAbiertoCambia]);
  // …y la cierra si piden la guía del Panel con la carga abierta (cerrarAhora cambia de número).
  useEffect(() => { if (cerrarAhora) { setAbierto(false); setCtx(null); } }, [cerrarAhora]);
  const [ctx, setCtx] = useState(null);
  // Guía «Cargar una factura o gasto» de Anthony: abre la carga vacía (Diego 14/11/2026).
  useAbrirGuia('carga_gastos', () => { setCtx(null); setAbierto(true); });
  useAbrirGuia('ia_facturas', () => { setCtx(null); setAbierto(true); });
  const [aviso, setAviso] = useState(null);
  // Los maestros se piden al abrir el Panel: cuando se abre el modal ya están.
  const { data: maestros, isError } = useMaestrosFactura(true);
  const lugarPanel = lugarDe(maestros?.lugares, sucursalCaja, businessId);
  // Con varias sucursales elegidas («Todas»), tocar una celda vacía primero pregunta en qué PDV se carga
  // (Diego 23/11/2026: «debería dejarme pero pregunta primero PDV de carga»).
  const [elegirPdv, setElegirPdv] = useState(null); // pedido en espera de PDV
  const [pedidoConPdv, setPedidoConPdv] = useState(null);
  const [lugarCarga, setLugarCarga] = useState(null);
  const lugar = lugarCarga ?? lugarPanel;
  const puede = true;
  const reglasCarga = useReglasCarga(lugar?.id ?? null, maestros?.lugares ?? []);

  useEffect(() => {
    if (!pedido || !maestros) return;
    if (sucursalCaja === undefined && (maestros.lugares?.length ?? 0) > 1) { setElegirPdv(pedido); onPedidoAtendido?.(); return; }
    setPedidoConPdv(pedido);
    onPedidoAtendido?.();
  }, [pedido, maestros, sucursalCaja, onPedidoAtendido]);

  useEffect(() => {
    // Espera los maestros: con ellos se sabe si el concepto es un sueldo (va a Empleados).
    const pedido = pedidoConPdv;
    if (!pedido || !maestros) return undefined;
    let vivo = true;
    // ¿Es un empleado? Lo decide el servidor: ese proveedor tiene liquidaciones (filas con período) y su
    // código está en la nómina del PDV. El código solo no alcanza: el POS numera proveedores y legajos
    // por separado (ej. «Gastos Varios» 681 y el legajo 681) (Diego 23/11/2026).
    const esEmpleado = pedido.empleadoCodigo && pedido.proveedorTexto && lugar?.id != null
      ? gestionFetch(`/api/empleados/es-empleado?pdvId=${lugar.id}&codigo=${encodeURIComponent(pedido.empleadoCodigo)}&proveedor=${encodeURIComponent(pedido.proveedorTexto)}`)
        .then((r) => (r.ok ? r.json() : null)).then((d) => !!d?.empleado).catch(() => false)
      : Promise.resolve(false);
    const abrir = (fechaPagoPrev, aprendido = null) => esEmpleado.then((emp) => {
      if (!vivo) return;
      // Concepto de sueldo (rubro de personal: liquidación, adelanto, SAC) → Empleados, no Gastos Varios.
      const con = (maestros?.conceptos ?? []).find((c) => String(c.codigo) === String(pedido.conceptoCodigo));
      const esSueldo = !!con && /personal/i.test(con.rubro ?? '') && /sueldo|adelanto|\bsac\b/i.test(con.nombre ?? '');
      const p = emp ? pedido : { ...pedido, empleadoCodigo: undefined };
      setCtx(ctxDesdeCelda(p, fechaPagoPrev, aprendido, esSueldo));
      setAbierto(true);
      setPedidoConPdv(null);
    });
    if (!pedido.prev) { abrir(null); return () => { vivo = false; }; }
    // Del mes anterior se trae la fecha de pago; si no llega, la carga abre igual.
    GestionAPI.detalle({ year: pedido.anio, sucursal: pedido.sucursalDetalle !== undefined ? pedido.sucursalDetalle : sucursal, conceptoCodigo: pedido.conceptoCodigo, mes: pedido.prev.mes })
      .catch(() => null)
      .then((d) => {
        const todas = [...(d?.data ?? [])].sort((a, b) => String(b.fecha ?? '').localeCompare(String(a.fecha ?? '')));
        const filas = todas.filter((f) => f.fechaPago);
        // La última carga del concepto tenía proveedor (no «Gastos Varios»): esta va con el mismo.
        const conProv = todas.find((f) => f.proveedorRef?.id != null && f.codigoProveedor !== 'GV');
        abrir(filas[0]?.fechaPago ? String(filas[0].fechaPago) : null, conProv ? { proveedorId: conProv.proveedorRef.id } : null);
      });
    return () => { vivo = false; };
  }, [pedidoConPdv, sucursal, maestros, lugar?.id]);
  const cerrar = () => { setAbierto(false); setCtx(null); setLugarCarga(null); };
  const conPdv = (l) => {
    const p = elegirPdv;
    setElegirPdv(null);
    setLugarCarga(l);
    // La fecha de pago del mes anterior se busca en ese PDV (null = la principal).
    setPedidoConPdv({ ...p, sucursalDetalle: l.branchId == null ? null : l.branchId });
  };

  return (
    <>
      <Box
        component="button" type="button" disabled={!puede} onClick={() => setAbierto(true)}
        title={sucursalCaja !== undefined ? 'Cargar una factura en esta sucursal' : 'Cargar una factura (el PDV se elige en cada registro)'}
        sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', height: 32, px: 1.5, display: 'inline-flex', alignItems: 'center', gap: 0.75, flexShrink: 0, borderRadius: 2, bgcolor: 'grey.900', color: '#fff', fontSize: 14, fontWeight: 500, '&:hover': { bgcolor: 'grey.800' }, '&:disabled': { opacity: 0.4, cursor: 'default' } }}
      >
        <AddIcon sx={{ fontSize: 15 }} /> {etiqueta}
      </Box>
      <Dialog open={!!elegirPdv} onClose={() => setElegirPdv(null)} PaperProps={{ sx: { borderRadius: 3, p: 2.5, width: 340 } }}>
        <Box sx={{ fontWeight: 700, fontSize: 16, mb: 0.5 }}>¿En qué PDV lo cargás?</Box>
        <Box sx={{ fontSize: 13, color: 'text.secondary', mb: 2 }}>{elegirPdv?.conceptoNombre ? `${elegirPdv.conceptoNombre} · ` : ''}estás viendo todas las sucursales</Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {(maestros?.lugares ?? []).map((l) => (
            <Box key={l.id} component="button" type="button" onClick={() => conPdv(l)}
              sx={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', height: 44, px: 2, display: 'flex', alignItems: 'center', borderRadius: 2, border: 1, borderColor: 'divider', fontSize: 14, fontWeight: 600, '&:hover': { borderColor: '#5BC2EA', bgcolor: '#f0f9ff' } }}>
              {l.nombre}
            </Box>
          ))}
        </Box>
        <Box component="button" type="button" onClick={() => setElegirPdv(null)}
          sx={{ all: 'unset', cursor: 'pointer', mt: 1.5, alignSelf: 'flex-end', fontSize: 13, color: 'text.secondary', textAlign: 'right', width: '100%' }}>Cancelar</Box>
      </Dialog>
      {abierto && puede && (maestros ? (
        <ModalNuevaCarga
          maestros={maestros}
          pdvsRef={maestros.lugares}
          pdvActual={lugar?.nombre}
          reglaDe={reglasCarga.reglaDe}
          reglaEmpleadoDe={reglasCarga.reglaEmpleadoDe}
          ctx={ctx ?? undefined}
          onCerrar={cerrar}
          onProveedorCreado={() => queryClient.invalidateQueries({ queryKey: ['gestionMaestrosFactura'] })}
          onGuardado={(d) => {
            cerrar();
            refrescarCompras(queryClient);
            if (d.empleado) {
              setAviso({ txt: `${d.tipo === 'sueldo' ? 'Sueldo' : 'Adelanto'} cargado: ${d.nombre} · ${pesos(d.total)}` });
              return;
            }
            const importe = pesos(d.total);
            const conPago = d.pago ? ` · ${d.pago.numero ?? `Pago Nº ${d.pago.id}`}` : '';
            setAviso(d.gastoVario
              ? { txt: `${d.pago ? 'Gasto cargado y pagado' : 'Gasto cargado (impago)'}: ${d.concepto ?? 'Gastos Varios'} · ${importe}${conPago}` }
              : avisoConCostos(`${d.pago ? 'Factura cargada y pagada' : 'Factura cargada'}: ${d.comprobante} · ${importe}${conPago}`, d.costos));
          }}
        />
      ) : (
        <Box onClick={isError ? cerrar : undefined} sx={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'grid', placeItems: 'center', bgcolor: 'rgba(0,0,0,.3)', color: '#fff', fontSize: 14 }}>{isError ? 'No se pudieron leer los maestros. Tocá para cerrar.' : 'Cargando maestros…'}</Box>
      ))}
      <Aviso aviso={aviso} onClose={() => setAviso(null)} />
    </>
  );
}

// Factura nueva con el proveedor ya puesto (Diego 12/11/2026: «+ Cargar factura» en la cuenta corriente,
// al lado de «+ Cargar pago»). Misma carga que el botón del Panel; el proveedor se busca por código.
export function NuevaFacturaProveedor({ codPro, nombre, onClose, onGuardada }) {
  const { businessId, sucursalCaja } = usePanelGestion();
  const queryClient = useQueryClient();
  const [aviso, setAviso] = useState(null);
  const [abierto, setAbierto] = useState(true);
  const { data: maestros, isError } = useMaestrosFactura(true);
  const lugar = lugarDe(maestros?.lugares, sucursalCaja, businessId);
  const reglasCarga = useReglasCarga(lugar?.id ?? null, maestros?.lugares ?? []);
  const delMaestro = (maestros?.proveedores ?? []).find((p) => String(p.codigo ?? '') === String(codPro ?? ''));
  const prov = delMaestro ? (delMaestro.nombre || delMaestro.razon || delMaestro.codigo) : nombre;
  const cerrar = () => { setAbierto(false); onClose?.(); };
  return (
    <>
      {abierto && (
      // En un Dialog propio (portal) para quedar arriba de la cuenta corriente, como «Ver factura».
      <DialogFactura onClose={cerrar} sx={{ zIndex: 1400 }}>
        {maestros ? (
        <ModalNuevaCarga
          embebido vista="nueva" maestros={maestros} pdvsRef={maestros.lugares} pdvActual={lugar?.nombre}
          reglaDe={reglasCarga.reglaDe} reglaEmpleadoDe={reglasCarga.reglaEmpleadoDe}
          ctx={{ prov }}
          onCerrar={cerrar}
          onProveedorCreado={() => queryClient.invalidateQueries({ queryKey: ['gestionMaestrosFactura'] })}
          onGuardado={(d) => {
            refrescarCompras(queryClient);
            onGuardada?.(d);
            const conPago = d.pago ? ` · ${d.pago.numero ?? `Pago Nº ${d.pago.id}`}` : '';
            setAviso(avisoConCostos(`${d.pago ? 'Factura cargada y pagada' : 'Factura cargada'}: ${d.comprobante} · ${pesos(d.total)}${conPago}`, d.costos));
            setAbierto(false);
          }}
        />
        ) : (
          <Box onClick={isError ? cerrar : undefined} sx={{ py: 8, display: 'grid', placeItems: 'center', fontSize: 14, color: 'text.secondary' }}>{isError ? 'No se pudieron leer los maestros. Tocá para cerrar.' : <CircularProgress size={32} />}</Box>
        )}
      </DialogFactura>
      )}
      <Aviso aviso={aviso} onClose={() => { setAviso(null); onClose?.(); }} />
    </>
  );
}

const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString('es-AR') : '');

// Ver una factura con el formato de la carga: si es de Lazarillo, Editar o Eliminar. Si la fila no
// es una factura (gasto o sueldo sin comprobante), el detalle de líneas de siempre.
// vistaInicial "repetir": abre directo la carga nueva con esta estructura (Diego 06/11/2026: desde la
// cta cte, "Repetir" abría la factura y había que volver a apretar Repetir).
// facturaDirecta: una factura sin fila en el Panel que llega armada desde su detalle (no tiene rowId).
// Renglones de insumos sin rubro en MaxiRest (Diego 06/11/2026: "sin concepto de caja asociado", no
// "no está en Caja", que suena a no pagado).
const SIN_CONCEPTO_TXT = 'Tiene insumos sin concepto de caja asociado: en MaxiRest el concepto sale del rubro del insumo y estos no tienen rubro.';
// Diálogo de una factura (ver / editar / repetir / nueva del proveedor). En el celular (Diego 24/11/2026:
// «en el celu es imposible») va a pantalla completa y la factura conserva su ancho de compu: se desliza
// de costado en vez de apretarse hasta pisarse.
function DialogFactura({ onClose, sx, children }) {
  const celu = useMediaQuery('(max-width: 899.95px)');
  return (
    <Dialog open onClose={onClose} maxWidth={false} fullScreen={celu} sx={sx}
      slotProps={{ paper: { sx: celu
        ? { width: '100vw', height: '100dvh', maxHeight: 'none', m: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', borderRadius: 0 }
        : { width: 'min(1120px, 96vw)', maxHeight: '92vh', overflow: 'auto', borderRadius: 3 } } }}>
      <Box sx={celu ? { minWidth: 960 } : undefined}>{children}</Box>
    </Dialog>
  );
}

export function VerFactura({ rowId, detalle, onClose, vistaInicial = 'ver', facturaDirecta = null }) {
  const { businessId } = usePanelGestion();
  const queryClient = useQueryClient();
  const [vista, setVista] = useState(vistaInicial);
  const [aviso, setAviso] = useState(null);
  const consulta = useQuery({
    queryKey: ['gestionFactura', businessId, rowId],
    queryFn: () => GestionAPI.factura(rowId),
    enabled: !!rowId && !facturaDirecta,
  });
  const data = facturaDirecta || consulta.data;
  const isLoading = !facturaDirecta && consulta.isLoading;
  const fa = data && !data.noEsFactura ? data : null;
  const { data: maestros } = useMaestrosFactura(!!fa);
  const { reglaDe } = useReglasCarga(fa?.factura.registros[0]?.puntoDeVentaId ?? null, maestros?.lugares ?? []);

  // Sin factura abierta queda solo el aviso de lo último que se hizo.
  if (!rowId && !facturaDirecta) return <Aviso aviso={aviso} onClose={() => setAviso(null)} />;
  if (data?.noEsFactura) return <CompraLineasModal compraId={rowId} comprobante={detalle} onClose={onClose} />;
  const pdvsRef = maestros?.lugares ?? [];
  const pdvActual = pdvsRef.find((p) => p.id === fa?.factura.registros[0]?.puntoDeVentaId)?.nombre;
  const cerrar = () => { setVista('ver'); onClose(); };
  const ede = fa && maestros ? edeDesdeFactura(fa.rowId, fa.factura, { maestros, pdvsRef }) : null;
  const avisoFactura = !fa ? null
    : fa.soloDetalle
      ? `Cargada en MaxiRest. ${SIN_CONCEPTO_TXT}`
    : fa.origen === 'maxirest' && vista === 'editar'
      ? 'Estás editando una factura que vino de MaxiRest: al guardar pasa a mandar esta versión y MaxiRest no la vuelve a traer (no se duplica). Si tiene pagos, el número y el proveedor no se pueden cambiar.'
    : fa.origen === 'maxirest'
      ? `Cargada desde MaxiRest.${fa.editable ? ' Si la editás, pasa a mandar la versión de Lazarillo.' : ''}${fa.estimado ? ' Sin detalle de insumos (informe 25): el neto y el IVA se estiman al 21% sobre el importe.' : ''}${fa.sinConcepto ? ` ${SIN_CONCEPTO_TXT} Suma igual en el tablero de gastos, como «Sin concepto de caja asociado».` : ''}`
      : `Cargada en Lazarillo${fa.cargadaPor ? ` por ${fa.cargadaPor}` : ''}${fa.cargadaEn ? ` el ${fechaCorta(fa.cargadaEn)}` : ''}${fa.editadaEn && fa.cargadaEn && String(fa.editadaEn).slice(0, 16) !== String(fa.cargadaEn).slice(0, 16) ? ` · editada el ${fechaCorta(fa.editadaEn)}` : ''}.`;

  return (
    <>
      <DialogFactura onClose={cerrar}>
        {isLoading || !fa || !maestros ? (
          <Box sx={{ py: 8, display: 'grid', placeItems: 'center' }}><CircularProgress size={32} /></Box>
        ) : vista === 'repetir' ? (
          <ModalNuevaCarga
            key="repetir" embebido vista="nueva" ctx={{ repetirDe: ede }} maestros={maestros} pdvsRef={pdvsRef} pdvActual={pdvActual} reglaDe={reglaDe}
            onCerrar={vistaInicial === 'repetir' ? cerrar : () => setVista('ver')}
            onGuardado={(d) => { setAviso(avisoConCostos(`Factura cargada: ${d.comprobante} · ${pesos(d.total)}`, d.costos)); refrescarCompras(queryClient); cerrar(); }}
          />
        ) : (
          <ModalNuevaCarga
            key={vista} embebido vista={vista} ctx={{ editarDe: ede }} editRowId={fa.rowId} editable={fa.editable} eliminable={fa.editable && fa.origen !== 'maxirest'} aviso={avisoFactura}
            maestros={maestros} pdvsRef={pdvsRef} pdvActual={pdvActual} reglaDe={reglaDe}
            onEditar={() => setVista('editar')}
            onRepetir={() => setVista('repetir')}
            onCerrar={vista === 'editar' ? () => setVista('ver') : cerrar}
            onGuardado={(d) => {
              setAviso(d.correccionesPerdidas
                ? { sev: 'warning', txt: d.eraDeMaxirest
                  ? `Factura modificada: ahora manda la versión de Lazarillo. ${d.correccionesPerdidas} corrección(es) a mano que tenían sus registros de MaxiRest no pasaron: revisalas en Detalle de compras.`
                  : `Factura modificada. ${d.correccionesPerdidas} corrección(es) a mano quedaron en registros que cambiaron de sucursal o concepto: revisalas en Detalle de compras.` }
                : avisoConCostos(`Factura modificada${d.eraDeMaxirest ? ' (ahora manda la versión de Lazarillo)' : ''}: ${d.comprobante} · ${pesos(d.total)}`, d.costos));
              refrescarCompras(queryClient);
              cerrar();
            }}
            onEliminado={() => { setAviso({ txt: 'Factura eliminada' }); refrescarCompras(queryClient); cerrar(); }}
          />
        )}
      </DialogFactura>
      <Aviso aviso={aviso} onClose={() => setAviso(null)} />
    </>
  );
}
