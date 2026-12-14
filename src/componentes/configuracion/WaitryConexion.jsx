// src/componentes/configuracion/WaitryConexion.jsx
// Waitry (07/12/2026): conectar el negocio con un local de Waitry (API oficial, solo lectura). La usa
// Configuración › Conexiones y el alta del negocio (paso POS, si elige Waitry).
//  - Sin conectar: usuario (perfil interface) y clave de Waitry → «Ver mis locales» → elegir el de este negocio → Conectar.
//    Si el servidor aún no tiene WAITRY_CLIENT_ID / WAITRY_CLIENT_SECRET globales, permite cargarlas acá (y elegir Producción/Sandbox).
//  - Conectado: local, hasta qué día hay datos, lo que trajo la última lectura, «Traer ahora», Desconectar.
// Lazarillo solo LEE de Waitry. Las credenciales se guardan cifradas y no se vuelven a mostrar.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Paper, Stack, Typography, Box, Button, Chip, Alert, CircularProgress, TextField, MenuItem } from '@mui/material';
import { WaitryAPI } from '@/servicios/apiWaitry';
import { showConfirm } from '@/servicios/appConfirm';
import { showAlert } from '@/servicios/appAlert';
import { downwardMenuProps } from '@/utils/menuProps';
import HistorialLinea from './HistorialLinea';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';

const fecha = (iso) => (iso ? new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : '');
const pesos = (n) => `$ ${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;

function resumen(r) {
  if (!r) return '';
  const partes = [];
  if (r.panel?.total) partes.push(`${pesos(r.panel.total)} en ventas al Panel`);
  if (r.ordenes) partes.push(`${Math.round(r.ordenes).toLocaleString('es-AR')} órdenes`);
  if (r.panel?.cubiertos) partes.push(`${Math.round(r.panel.cubiertos).toLocaleString('es-AR')} cubiertos`);
  if (r.articulos?.nuevos) partes.push(`${r.articulos.nuevos} artículos nuevos`);
  return partes.join(', ');
}

export default function WaitryConexion({ businessId, themeColor = '#2492C8', enAlta = false, onConectado, onEstado }) {
  const [est, setEst] = useState(null);
  const [error, setError] = useState('');
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [ambiente, setAmbiente] = useState('prod');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [verAvanzado, setVerAvanzado] = useState(false);
  const [locales, setLocales] = useState(null);
  const [placeId, setPlaceId] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const espera = useRef(null);
  const sincronizandoAntes = useRef(false);
  const refCabecera = useRef(null);
  const refCuerpo = useRef(null);

  const cargar = useCallback(async () => {
    if (!businessId) return;
    try {
      const r = await WaitryAPI.estado(businessId);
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
      setError('No pude leer la conexión con Waitry.');
    }
  }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps -- onEstado es un aviso al padre
  useEffect(() => { cargar(); return () => clearTimeout(espera.current); }, [cargar]);

  const textoError = (e, porDefecto) => {
    const d = e?.data || e?.response?.data || {};
    if (d.message) return d.message;
    if (d.error === 'waitry_clave_invalida') return 'Waitry no aceptó ese usuario o contraseña (verificá que tenga perfil interface).';
    if (d.error === 'waitry_sin_partner') return 'Faltan las credenciales de partner de Waitry (Client ID y Client Secret).';
    return porDefecto;
  };

  const necesitaPartner = est && !est.partner_configurado;
  const mostrarAvanzado = necesitaPartner || verAvanzado;

  const credencialesPayload = () => ({
    usuario: usuario.trim(),
    password,
    ambiente,
    clientId: clientId.trim() || null,
    clientSecret: clientSecret.trim() || null,
  });

  const verLocales = async () => {
    setOcupado(true); setError('');
    try {
      const r = await WaitryAPI.locales(businessId, credencialesPayload());
      setLocales(r.locales || []);
      setPlaceId(r.locales?.length === 1 ? String(r.locales[0].id) : '');
    } catch (e) {
      setError(textoError(e, 'No pude hablar con Waitry. Probá de nuevo en unos minutos.'));
    } finally {
      setOcupado(false);
    }
  };

  const conectar = async () => {
    setOcupado(true); setError('');
    try {
      const r = await WaitryAPI.conectar(businessId, { ...credencialesPayload(), placeId: Number(placeId) });
      setUsuario(''); setPassword(''); setClientId(''); setClientSecret('');
      setLocales(null); setPlaceId(''); setVerAvanzado(false);
      showAlert(`Waitry conectado (${r.local}). Estamos trayendo los últimos 3 meses: puede tardar unos minutos.`, 'success');
      onConectado?.();
      setTimeout(cargar, 1500);
    } catch (e) {
      setError(textoError(e, 'No se pudo conectar con Waitry. Probá de nuevo en unos minutos.'));
    } finally {
      setOcupado(false);
    }
  };

  const traerAhora = async () => {
    try {
      await WaitryAPI.sincronizar(businessId);
      setEst((s) => ({ ...s, sincronizando: true }));
      setTimeout(cargar, 3000);
    } catch (e) {
      const d = e?.data || {};
      showAlert(d.error === 'waitry_en_curso' ? 'Ya se están trayendo los datos.' : 'No se pudo empezar a traer los datos.', 'warning');
    }
  };

  const desconectar = async () => {
    const ok = await showConfirm('¿Desconectar Waitry? Lazarillo deja de traer los datos de este local. Lo que ya está cargado queda.', { danger: true, confirmText: 'Desconectar' });
    if (!ok) return;
    try { await WaitryAPI.desconectar(businessId); cargar(); } catch { setError('No se pudo desconectar.'); }
  };

  const puedeConsultar = !!usuario.trim() && !!password && (!necesitaPartner || (!!clientId.trim() && !!clientSecret.trim()));
  const boton = { minHeight: 44, width: { xs: '100%', sm: 'auto' }, textTransform: 'none', fontWeight: 700, bgcolor: themeColor, '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)' } };

  const pasosWaitry = [
    {
      k: 'cabecera',
      ref: refCabecera,
      t: <>Desde acá conectás tu local de <b>Waitry</b> (solo lectura: Lazarillo trae tus ventas, órdenes y artículos sin modificar nada en tu sistema).</>,
    },
    {
      k: 'cuerpo',
      ref: refCuerpo,
      t: est?.conectado
        ? <>Acá ves hasta qué fecha están al día los datos, el resumen de la última lectura y podés tocar <b>Traer ahora</b> si querés actualizar sin esperar a las 05:30 hs.</>
        : <>Creá un usuario con perfil <b>interface</b> en tu panel de Waitry, ingresalo acá y tocá <b>Ver mis locales</b> para elegir el de este negocio. Después se actualiza solo todas las noches.</>,
    },
  ];
  const recWaitry = useRecorrido('waitry_conexion', pasosWaitry.length, !enAlta && Boolean(est), { sinDatos: !est?.conectado });
  const pasoWaitry = pasosWaitry[recWaitry.paso - 1];

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Stack ref={refCabecera} direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, py: 1.25, minHeight: 56, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap', rowGap: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>Waitry{est?.local ? ` · ${est.local}` : ''}</Typography>
        {est && (est.conectado
          ? <Chip size="small" label={est.ultimo_sync_error ? 'Con error' : 'Conectado'} sx={{ height: 22, fontWeight: 700, bgcolor: est.ultimo_sync_error ? '#f59e0b22' : '#1a9c6e1a', color: est.ultimo_sync_error ? '#b45309' : '#1a9c6e' }} />
          : <Chip size="small" label="Sin conectar" sx={{ height: 22, fontWeight: 600 }} />)}
        {est?.conectado && est.ambiente === 'sandbox' && (
          <Chip size="small" label="Sandbox" sx={{ height: 22, fontWeight: 700, bgcolor: '#6366f11a', color: '#4f46e5' }} />
        )}
        <Box sx={{ flex: 1 }} />
        {est?.conectado && (
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ width: { xs: '100%', sm: 'auto' } }}>
            <Button size="small" variant="outlined" onClick={traerAhora} disabled={est.sincronizando}
              startIcon={est.sincronizando ? <CircularProgress size={14} /> : null}
              sx={{ textTransform: 'none', fontWeight: 700, minHeight: { xs: 44, sm: 36 }, flex: { xs: '1 1 140px', sm: '0 0 auto' }, borderColor: themeColor, color: themeColor }}>
              {est.sincronizando ? 'Trayendo datos…' : 'Traer ahora'}
            </Button>
            {!enAlta && (
              <Button size="small" onClick={desconectar}
                sx={{ textTransform: 'none', color: 'text.secondary', minHeight: { xs: 44, sm: 36 }, flex: { xs: '1 1 110px', sm: '0 0 auto' } }}>
                Desconectar
              </Button>
            )}
          </Stack>
        )}
      </Stack>

      <Box ref={refCuerpo} sx={{ px: 2, py: 1.5 }}>
        {!est && !error && <Typography variant="body2" color="text.secondary">Un segundo…</Typography>}

        {est && !est.conectado && (
          <Stack spacing={1.5}>
            <Typography variant="body2" color="text.secondary">
              Con Waitry nos conectamos solos: Lazarillo trae todas las noches tus <b>ventas</b>, <b>órdenes</b> (salón, delivery, take away, medios de pago, descuentos y cubiertos)
              y los <b>productos vendidos</b> de tu carta. Solo <b>leemos</b>: no cambiamos nada en tu Waitry.
            </Typography>
            <Typography variant="body2" color="text.secondary">
              En tu panel de Waitry (<b>app.waitry.net › User Management › New user</b>) creá un usuario con perfil <b>interface</b> e ingresá acá ese usuario y contraseña.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField size="small" label="Usuario de Waitry (perfil interface)" value={usuario}
                onChange={(e) => { setUsuario(e.target.value); setLocales(null); }}
                fullWidth autoComplete="off" inputProps={{ spellCheck: false }} />
              <TextField size="small" label="Contraseña" type="password" value={password}
                onChange={(e) => { setPassword(e.target.value); setLocales(null); }}
                fullWidth autoComplete="new-password" />
            </Stack>

            {mostrarAvanzado && (
              <Stack spacing={1.25} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">
                  {necesitaPartner
                    ? 'Credenciales de partner de Waitry (se piden a info@waitry.net). Podés cargarlas acá para probar o configurarlas una sola vez en el servidor (WAITRY_CLIENT_ID / WAITRY_CLIENT_SECRET).'
                    : 'Opcional: probá con entorno Sandbox o con credenciales de partner específicas para este negocio.'}
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                  <TextField size="small" label="Client ID (partner)" value={clientId}
                    onChange={(e) => { setClientId(e.target.value); setLocales(null); }}
                    fullWidth autoComplete="off" inputProps={{ spellCheck: false }} />
                  <TextField size="small" label="Client Secret (partner)" type="password" value={clientSecret}
                    onChange={(e) => { setClientSecret(e.target.value); setLocales(null); }}
                    fullWidth autoComplete="new-password" />
                  <TextField select size="small" label="Entorno" value={ambiente}
                    onChange={(e) => { setAmbiente(e.target.value); setLocales(null); }}
                    SelectProps={{ MenuProps: downwardMenuProps() }} sx={{ width: { xs: '100%', sm: 160 }, minWidth: { xs: 0, sm: 150 } }}>
                    <MenuItem value="prod">Producción</MenuItem>
                    <MenuItem value="sandbox">Sandbox</MenuItem>
                  </TextField>
                </Stack>
              </Stack>
            )}

            {!necesitaPartner && (
              <Box>
                <Button size="small" onClick={() => setVerAvanzado((v) => !v)}
                  sx={{ textTransform: 'none', px: 0, minWidth: 0, minHeight: { xs: 44, sm: 32 }, fontSize: 12.5, color: 'text.secondary', textAlign: 'left', justifyContent: 'flex-start' }}>
                  {verAvanzado ? 'Ocultar opciones avanzadas' : 'Opciones avanzadas (Sandbox / credenciales propias)'}
                </Button>
              </Box>
            )}

            {!locales && (
              <Box>
                <Button variant="contained" onClick={verLocales} disabled={!puedeConsultar || ocupado}
                  startIcon={ocupado ? <CircularProgress size={14} color="inherit" /> : null} sx={boton}>
                  {ocupado ? 'Consultando a Waitry…' : 'Ver mis locales'}
                </Button>
              </Box>
            )}

            {locales && (
              <Stack spacing={1.25}>
                {locales.length > 1 && (
                  <Typography variant="body2" color="text.secondary">
                    Ese usuario ve <b>{locales.length} locales</b>. Elegí el de <b>este negocio</b>; los otros se conectan desde su propio negocio en Lazarillo.
                  </Typography>
                )}
                {!locales.length && <Alert severity="warning">Ese usuario de Waitry no tiene locales asignados.</Alert>}
                {locales.length > 0 && (
                  <TextField select size="small" label="Local de este negocio" value={placeId} onChange={(e) => setPlaceId(e.target.value)}
                    SelectProps={{ MenuProps: downwardMenuProps() }} fullWidth sx={{ maxWidth: { sm: 420 } }}>
                    {locales.map((l) => <MenuItem key={l.id} value={String(l.id)}>{l.nombre}</MenuItem>)}
                  </TextField>
                )}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }}>
                  <Button variant="contained" onClick={conectar} disabled={!placeId || ocupado}
                    startIcon={ocupado ? <CircularProgress size={14} color="inherit" /> : null} sx={boton}>
                    {ocupado ? 'Conectando…' : 'Conectar este local'}
                  </Button>
                  <Typography variant="caption" color="text.secondary">
                    Las credenciales se guardan cifradas y no se vuelven a mostrar. Solo dueño o administrador.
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
                ? 'Trayendo datos de Waitry… la primera vez son los últimos 3 meses (lo anterior se suma de a poco cada noche), puede tardar unos minutos.'
                : est.ventas_hasta ? <>Datos al día hasta el <b style={{ color: '#15213E' }}>{fecha(est.ventas_hasta)}</b></> : 'Todavía no se trajeron datos.'}
              {est.ultimo_sync_at && !est.sincronizando ? ` · última lectura ${fechaHora(est.ultimo_sync_at)}` : ''}
              {' · '}se actualiza sola todas las noches.
            </Typography>
            <HistorialLinea historial={est.historial} ventasHasta={est.ventas_hasta} />
            {resumen(est.ultimo_resumen) && !est.sincronizando && (
              <Typography variant="body2" color="text.secondary">Última lectura: {resumen(est.ultimo_resumen)}.</Typography>
            )}
            {(est.ordenes > 0 || est.productos > 0) && (
              <Typography variant="caption" color="text.secondary">
                Acumulado guardado: {Number(est.ordenes || 0).toLocaleString('es-AR')} órdenes · {Number(est.productos || 0).toLocaleString('es-AR')} productos.
              </Typography>
            )}
            {est.ultimo_sync_error && (
              /credencial|usuario|clave|401|token|interface/i.test(est.ultimo_sync_error)
                ? <Alert severity="warning">Waitry rechazó las credenciales guardadas. Si cambiaron el usuario o la clave, desconectá y volvé a conectar.</Alert>
                : <Alert severity="warning">La última lectura no terminó bien ({est.ultimo_sync_error}). Se reintenta sola esta noche, o tocá «Traer ahora».</Alert>
            )}
          </Stack>
        )}
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      </Box>
      {recWaitry.visible && pasoWaitry && (
        <SpotlightTour
          key={pasoWaitry.k}
          targetRef={pasoWaitry.ref}
          pose={recWaitry.paso === 1 ? 'presenta' : 'senala'}
          placement="bottom"
          text={pasoWaitry.t}
          {...recWaitry.props(recWaitry.paso)}
        />
      )}
    </Paper>
  );
}
