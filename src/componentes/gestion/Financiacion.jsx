// src/componentes/gestion/Financiacion.jsx
// Préstamos en el Panel (Diego 17/12/2026: «vamos con la opción simple»). Va debajo de Resultado OP.
//   · Financiera: bloque Financiación — lo que entró del préstamo, las cuotas que salieron (sin lo que
//     ya está cargado como pago en egresos) y el resultado con financiación. Resultado OP no cambia.
//   · Económica: el costo financiero de las cuotas (intereses, IVA, sellos, seguros) como gasto, sin lo
//     que ya entró por las facturas de Mercado Crédito, y el resultado después de ese costo.
// Los de Mercado Pago se toman solos; los de otros bancos se cargan a mano (monto recibido, total a
// devolver, cuotas, fecha). La diferencia se reparte parejo entre las cuotas; cada cuota se puede
// detallar a mano. La cuenta la hace el back (services/gestion/prestamos-calc.js).
import React, { useMemo, useState } from 'react';
import {
  Box, TableRow, TableCell, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Table, TableHead, TableBody, IconButton, Typography, Alert, Chip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GestionAPI } from '@/servicios/apiGestion';
import { usePanelGestion } from '@/gestion/panelContext';
import { fmtARS, MESES } from '@/gestion/formato';
import { RESULT_COLORS } from '@/gestion/resultadosCalc';
import { MUTED, sxStickyNombre, sxNum } from '@/gestion/estilos';

const vacio = (v) => v == null || Math.abs(v) < 0.5;
const fechaCorta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : '');
const numero = (s) => {
  if (s == null || s === '') return null;
  const t = String(s).trim().replace(/\$/g, '').replace(/\s/g, '');
  // «1.234.567,89» o «1234567.89»
  const n = /,\d{1,2}$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t.replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
};
const claveSucursal = (s) => (s === undefined ? 'todas' : s ?? 'principal');

export function usePrestamos() {
  const { businessId, year, sucursal } = usePanelGestion();
  return useQuery({
    queryKey: ['gestionPrestamos', businessId, year, claveSucursal(sucursal)],
    queryFn: () => GestionAPI.prestamos({ anio: year, sucursal }),
    enabled: !!businessId && !!year,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

function Tip({ filas, titulo, children }) {
  return (
    <Tooltip arrow placement="bottom-end" title={
      <Box sx={{ p: 0.5, minWidth: 220 }}>
        {titulo && <Box sx={{ fontSize: 11, opacity: 0.75, mb: 0.5 }}>{titulo}</Box>}
        {filas.filter(Boolean).map(([a, b]) => (
          <Box key={a} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: 12 }}><span>{a}</span><span>{b}</span></Box>
        ))}
      </Box>
    }>
      <Box component="span" sx={{ borderBottom: '1px dotted rgba(0,0,0,.25)' }}>{children}</Box>
    </Tooltip>
  );
}

/**
 * Filas debajo de Resultado OP. resultadoPorMes(mes) = ingresos − egresos del mes (o null sin datos).
 */
export function FilasFinanciacion({ months, resultadoPorMes, sinTotal = false, extra = 0 }) {
  const { modo } = usePanelGestion();
  const { data } = usePrestamos();
  const [abierto, setAbierto] = useState(false);
  const financiera = modo === 'financiera';
  if (!data) return null;
  const hay = (data.prestamos?.length ?? 0) > 0;
  if (!hay && !financiera) return null;
  const m = data.meses || {};
  const total = (f) => months.reduce((s, mes) => s + (f(mes) ?? 0), 0);
  const nombre = (texto, sx) => <TableCell sx={{ ...sxStickyNombre(), px: 2, py: 0.75, whiteSpace: 'nowrap', ...sx }}>{texto}</TableCell>;
  const celda = (key, contenido, sx) => (sinTotal && key === 't' ? null
    : <TableCell key={key} sx={{ ...sxNum, px: key === 't' ? 2 : 1.5, py: 0.75, ...sx }}>{contenido}</TableCell>);
  const resto = <TableCell colSpan={1 + extra} />;
  const fuente = data.fuenteTasaMp === 'facturas' ? 'estimado con las facturas de Mercado Crédito'
    : data.fuenteTasaMp === 'prestamos' ? 'según el total a devolver cargado' : null;

  const cabecera = (
    <TableRow>
      <TableCell colSpan={months.length + (sinTotal ? 2 : 3) + extra} sx={{ bgcolor: MUTED, py: 0.5, px: 0, borderBottom: 0 }}>
        <Box sx={{ ...sxStickyNombre(MUTED), display: 'inline-flex', alignItems: 'center', gap: 1, px: 2, fontSize: 12, fontWeight: 500, color: 'text.secondary' }}>
          <AccountBalanceIcon sx={{ fontSize: 14 }} />
          {financiera ? 'Financiación' : 'Costo de préstamos'}
          <Box component="span" onClick={() => setAbierto(true)} sx={{ color: 'primary.main', cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}>
            {hay ? 'ver préstamos' : '+ cargar préstamo'}
          </Box>
        </Box>
      </TableCell>
    </TableRow>
  );
  const dialogo = abierto && <PrestamosDialog onClose={() => setAbierto(false)} data={data} />;

  if (!hay) return (<>{cabecera}{dialogo && <TableRow><TableCell sx={{ p: 0, border: 0 }}>{dialogo}</TableCell></TableRow>}</>);

  if (financiera) {
    const cuotasNetas = (mes) => (m[mes] ? m[mes].cuotas - m[mes].yaEnEgresos : 0);
    const conFin = (mes) => { const r = resultadoPorMes(mes); return r == null && vacio(m[mes]?.recibido) && vacio(cuotasNetas(mes)) ? null : (r ?? 0) + (m[mes]?.recibido ?? 0) - cuotasNetas(mes); };
    const tRes = total(conFin);
    return (<>
      {cabecera}
      <TableRow>
        {nombre('Préstamos recibidos', { color: 'text.secondary' })}
        {months.map((mes) => celda(mes, vacio(m[mes]?.recibido) ? '' : fmtARS(m[mes].recibido), { color: RESULT_COLORS.positive }))}
        {celda('t', fmtARS(total((mes) => m[mes]?.recibido)), { color: RESULT_COLORS.positive })}
        {resto}
      </TableRow>
      <TableRow>
        {nombre('Cuotas de préstamos', { color: 'text.secondary' })}
        {months.map((mes) => {
          const x = m[mes];
          if (!x || vacio(x.cuotas)) return celda(mes, '');
          return celda(mes, (
            <Tip titulo={`Cuotas · ${MESES[mes - 1]}`} filas={[
              ['Devolución de capital', fmtARS(x.capital)],
              ['Intereses y costos', fmtARS(x.costo)],
              !vacio(x.sinSeparar) && ['Sin separar', fmtARS(x.sinSeparar)],
              !vacio(x.yaEnEgresos) && ['Ya cargado en egresos', `− ${fmtARS(x.yaEnEgresos)}`],
            ]}>{vacio(cuotasNetas(mes)) ? '—' : `− ${fmtARS(cuotasNetas(mes))}`}</Tip>
          ), { color: 'text.secondary' });
        })}
        {celda('t', `− ${fmtARS(total(cuotasNetas))}`, { color: 'text.secondary' })}
        {resto}
      </TableRow>
      <TableRow>
        {nombre('Resultado con financiación', { fontWeight: 700 })}
        {months.map((mes) => { const r = conFin(mes); return celda(mes, r == null ? '—' : fmtARS(r), { fontWeight: 600, color: r == null ? 'text.disabled' : r < 0 ? RESULT_COLORS.negative : RESULT_COLORS.positive }); })}
        {celda('t', fmtARS(tRes), { fontWeight: 700, color: tRes < 0 ? RESULT_COLORS.negative : RESULT_COLORS.positive })}
        {resto}
      </TableRow>
      {dialogo && <TableRow><TableCell sx={{ p: 0, border: 0 }}>{dialogo}</TableCell></TableRow>}
    </>);
  }

  // Económica
  const costo = (mes) => m[mes]?.costoEconomico ?? 0;
  if (vacio(total(costo)) && !months.some((mes) => !vacio(m[mes]?.sinSeparar))) return (<>{cabecera}{dialogo && <TableRow><TableCell sx={{ p: 0, border: 0 }}>{dialogo}</TableCell></TableRow>}</>);
  const despues = (mes) => { const r = resultadoPorMes(mes); return r == null ? null : r - costo(mes); };
  const tDesp = total(despues);
  return (<>
    {cabecera}
    <TableRow>
      {nombre('Intereses y costos de préstamos', { color: 'text.secondary' })}
      {months.map((mes) => {
        const x = m[mes];
        if (!x || (vacio(x.costo) && vacio(x.sinSeparar))) return celda(mes, '');
        return celda(mes, (
          <Tip titulo={`Costo financiero · ${MESES[mes - 1]}${fuente ? ` · Mercado Pago ${fuente}` : ''}`} filas={[
            ['Costo de las cuotas', fmtARS(x.costo)],
            !vacio(x.facturasMC) && ['Ya en facturas de Mercado Crédito', `− ${fmtARS(Math.min(x.facturasMC, x.costo))}`],
            !vacio(x.sinSeparar) && ['Cuotas sin separar', fmtARS(x.sinSeparar)],
          ]}>{vacio(x.costoEconomico) ? '—' : `− ${fmtARS(x.costoEconomico)}`}</Tip>
        ), { color: 'text.secondary' });
      })}
      {celda('t', `− ${fmtARS(total(costo))}`, { color: 'text.secondary' })}
      {resto}
    </TableRow>
    <TableRow>
      {nombre('Resultado después de intereses', { fontWeight: 700 })}
      {months.map((mes) => { const r = despues(mes); return celda(mes, r == null ? '—' : fmtARS(r), { fontWeight: 600, color: r == null ? 'text.disabled' : r < 0 ? RESULT_COLORS.negative : RESULT_COLORS.positive }); })}
      {celda('t', fmtARS(tDesp), { fontWeight: 700, color: tDesp < 0 ? RESULT_COLORS.negative : RESULT_COLORS.positive })}
      {resto}
    </TableRow>
    {dialogo && <TableRow><TableCell sx={{ p: 0, border: 0 }}>{dialogo}</TableCell></TableRow>}
  </>);
}

const FORM_VACIO = { entidad: '', fecha: '', recibido: '', total: '', cuotas: '', nota: '' };

function PrestamosDialog({ data, onClose }) {
  const { year, sucursal } = usePanelGestion();
  const qc = useQueryClient();
  const [form, setForm] = useState(null); // null = cerrado; { id?, ...campos }
  const [editMp, setEditMp] = useState(null); // { ref, total, cuotas }
  const [editCuota, setEditCuota] = useState(null); // { ref, interes, impuestos }
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const refrescar = () => qc.invalidateQueries({ queryKey: ['gestionPrestamos'] });
  const correr = async (fn) => {
    setError(''); setGuardando(true);
    try { await fn(); await refrescar(); return true; } catch (e) { setError(e?.message || 'No se pudo guardar.'); return false; } finally { setGuardando(false); }
  };
  const sucBody = sucursal === undefined || sucursal === 'principal' ? null : Number(sucursal);

  const guardarForm = () => correr(async () => {
    const body = { entidad: form.entidad, fecha: form.fecha, recibido: numero(form.recibido), total: numero(form.total), cuotas: Number(form.cuotas), nota: form.nota, sucursal: form.id ? form.sucursal ?? null : sucBody };
    if (form.id) await GestionAPI.editarPrestamo(form.id, body); else await GestionAPI.crearPrestamo(body);
  }).then((ok) => ok && setForm(null));
  const borrar = (p) => { if (window.confirm(`¿Borrar el préstamo de ${p.entidad || 'otro banco'} del ${fechaCorta(p.fecha)}?`)) correr(() => GestionAPI.borrarPrestamo(p.id)); };
  const guardarMp = () => correr(() => GestionAPI.completarPrestamoMp(editMp.ref, { total: numero(editMp.total), cuotas: editMp.cuotas === '' ? null : Number(editMp.cuotas) })).then((ok) => ok && setEditMp(null));
  const guardarCuota = (limpiar) => correr(() => GestionAPI.detallarCuotaPrestamo(limpiar ? { ref: editCuota.ref } : { ref: editCuota.ref, interes: numero(editCuota.interes), impuestos: numero(editCuota.impuestos) })).then((ok) => ok && setEditCuota(null));

  const cuotas = data.cuotas || [];
  const nombreDe = useMemo(() => new Map((data.prestamos || []).filter((p) => p.origen === 'manual').map((p) => [p.id, p.entidad || 'Otro banco'])), [data.prestamos]);
  const sxC = { py: 0.5, px: 1, fontSize: 13 };
  const sxN = { ...sxC, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Préstamos · {year}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Lo que se devuelve de más sobre lo que entró es el costo financiero (intereses, IVA, sellos y seguros) y se reparte parejo entre las cuotas.
          Los de Mercado Pago se toman solos; los de otros bancos se cargan acá. Cada cuota se puede detallar a mano.
        </Typography>
        {data.fuenteTasaMp === 'facturas' && (
          <Alert severity="info" sx={{ mb: 1.5 }}>
            Mercado Pago no informa cuánto se devuelve en total, así que el costo de sus cuotas está estimado con las facturas de Mercado Crédito ({Math.round((data.tasaMp || 0) * 100)}% de cada débito). Si completás el total a devolver de un préstamo, se usa ese dato.
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>{error}</Alert>}

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="subtitle2">Préstamos</Typography>
          {!form && <Button size="small" onClick={() => setForm({ ...FORM_VACIO, fecha: `${year}-01-01` })}>+ Cargar préstamo de otro banco</Button>}
        </Box>
        {form && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(6, 1fr)' }, gap: 1, mb: 1.5, alignItems: 'center' }}>
            <TextField size="small" label="Banco" value={form.entidad} onChange={(e) => setForm({ ...form, entidad: e.target.value })} />
            <TextField size="small" label="Fecha" type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} InputLabelProps={{ shrink: true }} />
            <TextField size="small" label="Monto recibido" value={form.recibido} onChange={(e) => setForm({ ...form, recibido: e.target.value })} inputProps={{ inputMode: 'decimal' }} />
            <TextField size="small" label="Total a devolver" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} inputProps={{ inputMode: 'decimal' }} />
            <TextField size="small" label="Cuotas" value={form.cuotas} onChange={(e) => setForm({ ...form, cuotas: e.target.value.replace(/\D/g, '') })} inputProps={{ inputMode: 'numeric' }} />
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <Button size="small" variant="contained" disabled={guardando} onClick={guardarForm}>Guardar</Button>
              <Button size="small" onClick={() => setForm(null)}>Cancelar</Button>
            </Box>
          </Box>
        )}
        <Table size="small" sx={{ mb: 2 }}>
          <TableHead>
            <TableRow>
              {['Fecha', 'De', 'Entró', 'Total a devolver', 'Cuotas', 'Costo financiero', ''].map((h, i) => <TableCell key={h || i} sx={i >= 2 && i <= 5 ? sxN : sxC}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {(data.prestamos || []).map((p) => (
              <TableRow key={p.ref}>
                <TableCell sx={sxC}>{fechaCorta(p.fecha)}</TableCell>
                <TableCell sx={sxC}>{p.origen === 'mp' ? 'Mercado Pago' : p.entidad || 'Otro banco'}</TableCell>
                <TableCell sx={sxN}>{fmtARS(p.recibido)}</TableCell>
                {editMp?.ref === p.ref ? (<>
                  <TableCell sx={sxN}><TextField size="small" autoFocus value={editMp.total} onChange={(e) => setEditMp({ ...editMp, total: e.target.value })} sx={{ width: 140 }} inputProps={{ inputMode: 'decimal' }} /></TableCell>
                  <TableCell sx={sxN}><TextField size="small" value={editMp.cuotas} onChange={(e) => setEditMp({ ...editMp, cuotas: e.target.value.replace(/\D/g, '') })} sx={{ width: 64 }} /></TableCell>
                  <TableCell sx={sxN} />
                  <TableCell sx={sxC}>
                    <IconButton size="small" disabled={guardando} onClick={guardarMp} title="Guardar"><CheckIcon fontSize="small" /></IconButton>
                    <IconButton size="small" onClick={() => setEditMp(null)} title="Cancelar"><CloseIcon fontSize="small" /></IconButton>
                  </TableCell>
                </>) : (<>
                  <TableCell sx={sxN}>{p.total != null ? fmtARS(p.total) : <Box component="span" sx={{ color: 'text.disabled' }}>sin dato</Box>}</TableCell>
                  <TableCell sx={sxN}>{p.cuotas ?? (p.origen === 'mp' ? '—' : '')}</TableCell>
                  <TableCell sx={sxN}>{p.costo != null ? fmtARS(p.costo) : '—'}</TableCell>
                  <TableCell sx={{ ...sxC, whiteSpace: 'nowrap' }}>
                    {p.origen === 'mp' ? (
                      <IconButton size="small" title="Completar el total a devolver" onClick={() => setEditMp({ ref: p.ref, total: p.total ?? '', cuotas: p.cuotas ?? '' })}><EditIcon fontSize="small" /></IconButton>
                    ) : (<>
                      <IconButton size="small" title="Editar" onClick={() => setForm({ id: p.id, entidad: p.entidad || '', fecha: p.fecha, recibido: String(p.recibido), total: String(p.total), cuotas: String(p.cuotas), nota: p.nota || '', sucursal: p.sucursal ?? null })}><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" title="Borrar" onClick={() => borrar(p)}><DeleteOutlineIcon fontSize="small" /></IconButton>
                    </>)}
                  </TableCell>
                </>)}
              </TableRow>
            ))}
            {!data.prestamos?.length && <TableRow><TableCell colSpan={7} sx={{ ...sxC, color: 'text.disabled' }}>Todavía no hay préstamos.</TableCell></TableRow>}
          </TableBody>
        </Table>

        <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Cuotas de {year}</Typography>
        <Box sx={{ maxHeight: 340, overflow: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {['Fecha', 'De', 'Cuota', 'Intereses', 'Impuestos', 'Capital', ''].map((h, i) => <TableCell key={h || i} sx={i >= 2 && i <= 5 ? sxN : sxC}>{h}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {cuotas.map((c) => {
                const ed = editCuota?.ref === c.ref;
                return (
                  <TableRow key={c.ref}>
                    <TableCell sx={sxC}>{fechaCorta(c.fecha)}</TableCell>
                    <TableCell sx={sxC}>{c.origen === 'mp' ? 'Mercado Pago' : `${nombreDe.get(c.prestamo) || 'Otro banco'} · ${c.numero}`}</TableCell>
                    <TableCell sx={sxN}>{fmtARS(c.importe)}</TableCell>
                    {ed ? (<>
                      <TableCell sx={sxN}><TextField size="small" autoFocus value={editCuota.interes} onChange={(e) => setEditCuota({ ...editCuota, interes: e.target.value })} sx={{ width: 120 }} inputProps={{ inputMode: 'decimal' }} /></TableCell>
                      <TableCell sx={sxN}><TextField size="small" value={editCuota.impuestos} onChange={(e) => setEditCuota({ ...editCuota, impuestos: e.target.value })} sx={{ width: 120 }} inputProps={{ inputMode: 'decimal' }} /></TableCell>
                      <TableCell sx={sxN}>{(() => { const i = numero(editCuota.interes) || 0; const t = numero(editCuota.impuestos) || 0; return fmtARS(c.importe - i - t); })()}</TableCell>
                      <TableCell sx={{ ...sxC, whiteSpace: 'nowrap' }}>
                        <IconButton size="small" disabled={guardando} onClick={() => guardarCuota(false)} title="Guardar"><CheckIcon fontSize="small" /></IconButton>
                        {c.detallada && <Button size="small" disabled={guardando} onClick={() => guardarCuota(true)}>Reparto parejo</Button>}
                        <IconButton size="small" onClick={() => setEditCuota(null)} title="Cancelar"><CloseIcon fontSize="small" /></IconButton>
                      </TableCell>
                    </>) : (<>
                      <TableCell sx={sxN}>{c.costo == null ? <Box component="span" sx={{ color: 'text.disabled' }}>sin separar</Box> : fmtARS(c.detallada ? c.interes : c.costo)}</TableCell>
                      <TableCell sx={sxN}>{c.detallada ? fmtARS(c.impuestos) : <Box component="span" sx={{ color: 'text.disabled' }}>{c.costo == null ? '' : 'incluidos'}</Box>}</TableCell>
                      <TableCell sx={sxN}>{c.capital == null ? '' : fmtARS(c.capital)}</TableCell>
                      <TableCell sx={{ ...sxC, whiteSpace: 'nowrap' }}>
                        {c.detallada && <Chip size="small" label="a mano" sx={{ mr: 0.5, height: 18, fontSize: 11 }} />}
                        <IconButton size="small" title="Detallar esta cuota" onClick={() => setEditCuota({ ref: c.ref, interes: c.detallada ? String(c.interes) : c.costo != null ? String(c.costo) : '', impuestos: c.detallada ? String(c.impuestos) : '' })}><EditIcon fontSize="small" /></IconButton>
                      </TableCell>
                    </>)}
                  </TableRow>
                );
              })}
              {!cuotas.length && <TableRow><TableCell colSpan={7} sx={{ ...sxC, color: 'text.disabled' }}>No hay cuotas en {year}.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </Box>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cerrar</Button></DialogActions>
    </Dialog>
  );
}
