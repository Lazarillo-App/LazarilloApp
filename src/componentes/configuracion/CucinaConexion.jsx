// src/componentes/configuracion/CucinaConexion.jsx
// Cucina (01/12/2026): conectar el negocio con una sucursal de Cucina con la API Key del cliente. La usa
// Configuración › Conexiones y el alta del negocio (paso POS, si elige Cucina).
//  - Sin conectar: API Key → «Ver mis sucursales» → elegir la de este negocio → Conectar.
//  - Conectada: sucursal, hasta qué día hay datos, lo que trajo la última lectura, consultas usadas hoy,
//    «Traer ahora», Desconectar.
// Lazarillo solo LEE de Cucina. La API Key se guarda cifrada y no se vuelve a mostrar.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Paper, Stack, Typography, Box, Button, Chip, Alert, CircularProgress, TextField, MenuItem } from '@mui/material';
import { CucinaAPI } from '@/servicios/apiCucina';
import { showConfirm } from '@/servicios/appConfirm';
import { showAlert } from '@/servicios/appAlert';
import { downwardMenuProps } from '@/utils/menuProps';
import HistorialLinea from './HistorialLinea';

const fecha = (iso) => (iso ? new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '');
const pesos = (n) => `$ ${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;

function resumen(r) {
  if (!r) return '';
  const partes = [];
  if (r.panel?.total) partes.push(`${pesos(r.panel.total)} en ventas al Panel`);
  if (r.panel?.cubiertos) partes.push(`${Math.round(r.panel.cubiertos).toLocaleString('es-AR')} cubiertos`);
  if (r.carta) partes.push(`${r.carta} productos en la carta`);
  if (r.articulos?.nuevos) partes.push(`${r.articulos.nuevos} artículos nuevos`);
  return partes.join(', ');
}

export default function CucinaConexion({ businessId, themeColor = '#2492C8', enAlta = false, onConectado, onEstado }) {
  const [est, setEst] = useState(null);
  const [error, setError] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [sucursales, setSucursales] = useState(null);
  const [suc, setSuc] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const espera = useRef(null);
  const sincronizandoAntes = useRef(false);

  const cargar = useCallback(async () => {
    if (!businessId) return;
    try {
      const r = await CucinaAPI.estado(businessId);
      if (sincronizandoAntes.current && !r?.sincronizando) {
        try { window.dispatchEvent(new Event('business:synced')); window.dispatchEvent(new Event('ventas:updated')); } catch { /* nada */ }
      }
      sincronizandoAntes.current = !!r?.sincronizando;
      setEst(r);
      onEstado?.(r);
      setError('');
      clearTimeout(espera.current);
      if (r?.sincronizando) espera.current = setTimeout(cargar, 10000);
    } catch {
      setError('No pude leer la conexión con Cucina.');
    }
  }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps -- onEstado es un aviso al padre
  useEffect(() => { cargar(); return () => clearTimeout(espera.current); }, [cargar]);

  const textoError = (e, porDefecto) => {
    const d = e?.data || e?.response?.data || {};
    return d.message || (d.error === 'cucina_clave_invalida' ? 'Cucina no aceptó esa API Key.' : porDefecto);
  };

  const verSucursales = async () => {
    setOcupado(true); setError('');
    try {
      const r = await CucinaAPI.sucursales(businessId, apiKey.trim());
      setSucursales(r.sucursales || []);
      setSuc(r.sucursales?.length === 1 ? String(r.sucursales[0].id) : '');
    } catch (e) {
      setError(textoError(e, 'No pude hablar con Cucina. Probá de nuevo en unos minutos.'));
    } finally {
      setOcupado(false);
    }
  };

  const conectar = async () => {
    setOcupado(true); setError('');
    try {
      const r = await CucinaAPI.conectar(businessId, apiKey.trim(), Number(suc));
      setApiKey(''); setSucursales(null); setSuc('');
      showAlert(`Cucina conectado (${r.sucursal}). Estamos trayendo los últimos 3 meses: puede tardar unos minutos.`, 'success');
      onConectado?.();
      setTimeout(cargar, 1500);
    } catch (e) {
      setError(textoError(e, 'No se pudo conectar con Cucina. Probá de nuevo en unos minutos.'));
    } finally {
      setOcupado(false);
    }
  };

  const traerAhora = async () => {
    try {
      await CucinaAPI.sincronizar(businessId);
      setEst((s) => ({ ...s, sincronizando: true }));
      setTimeout(cargar, 3000);
    } catch (e) {
      const d = e?.data || {};
      showAlert(d.error === 'cucina_en_curso' ? 'Ya se están trayendo los datos.' : 'No se pudo empezar a traer los datos.', 'warning');
    }
  };

  const desconectar = async () => {
    const ok = await showConfirm('¿Desconectar Cucina? Lazarillo deja de traer los datos de esta sucursal. Lo que ya está cargado queda.', { danger: true, confirmText: 'Desconectar' });
    if (!ok) return;
    try { await CucinaAPI.desconectar(businessId); cargar(); } catch { setError('No se pudo desconectar.'); }
  };

  const boton = { minHeight: 44, textTransform: 'none', fontWeight: 700, bgcolor: themeColor, '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)' } };

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, py: 1.25, minHeight: 56, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap', rowGap: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>Cucina{est?.sucursal ? ` · ${est.sucursal}` : ''}</Typography>
        {est && (est.conectado
          ? <Chip size="small" label={est.ultimo_sync_error ? 'Con error' : 'Conectado'} sx={{ height: 22, fontWeight: 700, bgcolor: est.ultimo_sync_error ? '#f59e0b22' : '#1a9c6e1a', color: est.ultimo_sync_error ? '#b45309' : '#1a9c6e' }} />
          : <Chip size="small" label="Sin conectar" sx={{ height: 22, fontWeight: 600 }} />)}
        <Box sx={{ flex: 1 }} />
        {est?.conectado && (
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" onClick={traerAhora} disabled={est.sincronizando}
              startIcon={est.sincronizando ? <CircularProgress size={14} /> : null}
              sx={{ textTransform: 'none', fontWeight: 700, minHeight: 36, borderColor: themeColor, color: themeColor }}>
              {est.sincronizando ? 'Trayendo datos…' : 'Traer ahora'}
            </Button>
            {!enAlta && <Button size="small" onClick={desconectar} sx={{ textTransform: 'none', color: 'text.secondary', minHeight: 36 }}>Desconectar</Button>}
          </Stack>
        )}
      </Stack>

      <Box sx={{ px: 2, py: 1.5 }}>
        {!est && !error && <Typography variant="body2" color="text.secondary">Un segundo…</Typography>}

        {est && !est.conectado && (
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              Con Cucina nos conectamos solos: Lazarillo trae todas las noches tus <b>ventas</b> con los <b>cubiertos</b>, lo cobrado por <b>medio de pago</b>
              y los <b>productos de la carta</b> con lo vendido de cada uno. Solo <b>leemos</b>: no cambiamos nada en tu Cucina.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Necesitás tu <b>API Key</b>: en Cucina entrá a <b>Servicios › Configuración › Empresas</b> (ve todas tus sucursales) o
              <b> Servicios › Configuración › Sucursales</b> (solo esa sucursal) y copiá el campo API Key.
            </Typography>
            <TextField size="small" label="API Key de Cucina" type="password" value={apiKey} onChange={(e) => { setApiKey(e.target.value); setSucursales(null); }}
              fullWidth autoComplete="new-password" inputProps={{ spellCheck: false }} sx={{ maxWidth: 520 }} />
            {!sucursales && (
              <Box>
                <Button variant="contained" onClick={verSucursales} disabled={!apiKey.trim() || ocupado}
                  startIcon={ocupado ? <CircularProgress size={14} color="inherit" /> : null} sx={boton}>
                  {ocupado ? 'Consultando a Cucina…' : 'Ver mis sucursales'}
                </Button>
              </Box>
            )}
            {sucursales && (
              <Stack spacing={1.25}>
                {sucursales.length > 1 && (
                  <Typography variant="body2" color="text.secondary">
                    Esa API Key ve <b>{sucursales.length} sucursales</b>. Elegí la de <b>este negocio</b>; las otras se conectan desde su propio negocio en Lazarillo.
                  </Typography>
                )}
                {!sucursales.length && <Alert severity="warning">Esa API Key no tiene sucursales activas.</Alert>}
                {sucursales.length > 0 && (
                  <TextField select size="small" label="Sucursal de este negocio" value={suc} onChange={(e) => setSuc(e.target.value)}
                    SelectProps={{ MenuProps: downwardMenuProps() }} sx={{ maxWidth: 420 }}>
                    {sucursales.map((s) => <MenuItem key={s.id} value={String(s.id)}>{s.nombre}{s.direccion ? ` · ${s.direccion}` : ''}</MenuItem>)}
                  </TextField>
                )}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                  <Button variant="contained" onClick={conectar} disabled={!suc || ocupado}
                    startIcon={ocupado ? <CircularProgress size={14} color="inherit" /> : null} sx={boton}>
                    {ocupado ? 'Conectando…' : 'Conectar esta sucursal'}
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    La API Key se guarda cifrada y no se vuelve a mostrar. Solo dueño o administrador.
                  </Typography>
                </Stack>
              </Stack>
            )}
          </Stack>
        )}

        {est?.conectado && (
          <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">
              {est.sincronizando
                ? 'Trayendo datos de Cucina… la primera vez son los últimos 3 meses (lo anterior se suma de a poco cada noche), puede tardar unos minutos.'
                : est.ventas_hasta ? <>Datos al día hasta el <b style={{ color: '#15213E' }}>{fecha(est.ventas_hasta)}</b></> : 'Todavía no se trajeron datos.'}
              {est.ultimo_sync_at && !est.sincronizando ? ` · última lectura ${fechaHora(est.ultimo_sync_at)}` : ''}
              {' · '}se actualiza sola todas las noches.
            </Typography>
            <HistorialLinea historial={est.historial} ventasHasta={est.ventas_hasta} />
            {resumen(est.ultimo_resumen) && !est.sincronizando && (
              <Typography variant="body2" color="text.secondary">Última lectura: {resumen(est.ultimo_resumen)}.</Typography>
            )}
            {est.ultimo_resumen?.pendiente && !est.sincronizando && (
              <Alert severity="info">Cucina permite 50 consultas por día (Lazarillo usa hasta {est.cupo_diario ?? 45}): lo que falta de la historia se sigue trayendo solo esta noche.</Alert>
            )}
            <Typography variant="caption" color="text.secondary">Consultas a Cucina hoy: {est.consultas_hoy ?? 0} de {est.cupo_diario ?? 45}.</Typography>
            {est.ultimo_sync_error && (
              /api key/i.test(est.ultimo_sync_error)
                ? <Alert severity="warning">Cucina no acepta la API Key guardada. Si la cambiaron en Cucina, desconectá y volvé a conectar con la nueva.</Alert>
                : <Alert severity="warning">La última lectura no terminó bien ({est.ultimo_sync_error}). Se reintenta sola esta noche, o tocá «Traer ahora».</Alert>
            )}
          </Stack>
        )}
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      </Box>
    </Paper>
  );
}
