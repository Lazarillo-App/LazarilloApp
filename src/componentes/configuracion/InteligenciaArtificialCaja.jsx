// src/componentes/configuracion/InteligenciaArtificialCaja.jsx
// Configuración › Conexiones: Inteligencia Artificial (Google Gemini BYOK).
// Cada cliente paga su cuenta de Google Gemini por separado y Lazarillo controla los topes diarios
// por Organización -> Negocio -> Sucursal para que el presupuesto rinda todo el mes.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Collapse, Divider, LinearProgress,
  MenuItem, Paper, Stack, Switch, TextField, Typography,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { IaAPI } from '@/servicios/apiIa';
import { showConfirm } from '@/servicios/appConfirm';
import { downwardMenuProps } from '@/utils/menuProps';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';

const VERDE = '#059669';
const AMBAR = '#d97706';
const ROJO = '#dc2626';

const fmtInt = (n) => Number(n || 0).toLocaleString('es-AR');
const fmtUsd = (n) => `USD ${Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;

function mensajeError(err, fallback) {
  return err?.data?.message || err?.message || fallback;
}

function BarraProgreso({ label, usado, tope, unidad = '', color }) {
  const pct = tope > 0 ? Math.min(100, Math.round((usado / tope) * 100)) : 0;
  const barColor = pct >= 95 ? ROJO : pct >= 75 ? AMBAR : color;
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.4 }}>
        <Typography sx={{ fontSize: 12.5, fontWeight: 600 }}>{label}</Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          {fmtInt(usado)} / {fmtInt(tope)}{unidad ? ` ${unidad}` : ''} ({pct}%)
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          height: 7,
          borderRadius: 4,
          bgcolor: 'action.hover',
          '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 4 },
        }}
      />
    </Box>
  );
}

function FilaSucursal({ suc, onGuardar, guardando, themeColor }) {
  const [activa, setActiva] = useState(Boolean(suc.activa));
  const [topeTok, setTopeTok] = useState(suc.tope_tokens_dia ?? '');
  const [topeWeb, setTopeWeb] = useState(suc.tope_web_dia ?? '');
  const [topeImg, setTopeImg] = useState(suc.tope_imagenes_dia ?? '');
  const [topeFac, setTopeFac] = useState(suc.tope_facturas_dia ?? '');

  useEffect(() => {
    setActiva(Boolean(suc.activa));
    setTopeTok(suc.tope_tokens_dia ?? '');
    setTopeWeb(suc.tope_web_dia ?? '');
    setTopeImg(suc.tope_imagenes_dia ?? '');
    setTopeFac(suc.tope_facturas_dia ?? '');
  }, [suc.branch_id, suc.activa, suc.tope_tokens_dia, suc.tope_web_dia, suc.tope_imagenes_dia, suc.tope_facturas_dia]);

  const sucKey = suc.branch_id ?? 'principal';
  const enviar = () => onGuardar({
    branch_id: suc.branch_id,
    activa,
    tope_tokens_dia: topeTok === '' ? null : Number(topeTok),
    tope_web_dia: topeWeb === '' ? null : Number(topeWeb),
    tope_imagenes_dia: topeImg === '' ? null : Number(topeImg),
    tope_facturas_dia: topeFac === '' ? null : Number(topeFac),
  }, sucKey);

  return (
    <Box sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1} sx={{ mb: 1.25 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{suc.nombre}</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            Hoy: {fmtInt(suc.uso_hoy?.llamadas)} usos · {fmtInt(suc.uso_hoy?.tokens)} tokens · Mes: {fmtUsd(suc.uso_mes?.costo_usd)}
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{activa ? 'Activa' : 'Pausada'}</Typography>
          <Switch size="small" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
        <TextField
          size="small" type="number" label="Tokens/día" placeholder="Del negocio"
          value={topeTok} onChange={(e) => setTopeTok(e.target.value)}
          sx={{ flex: 1 }} inputProps={{ min: 1000, step: 5000 }}
        />
        <TextField
          size="small" type="number" label="Web/día" placeholder="Del negocio"
          value={topeWeb} onChange={(e) => setTopeWeb(e.target.value)}
          sx={{ width: { xs: '100%', sm: 105 } }} inputProps={{ min: 0, max: 500 }}
        />
        <TextField
          size="small" type="number" label="Fotos/día" placeholder="Del negocio"
          value={topeImg} onChange={(e) => setTopeImg(e.target.value)}
          sx={{ width: { xs: '100%', sm: 105 } }} inputProps={{ min: 0, max: 200 }}
        />
        <TextField
          size="small" type="number" label="Facturas/día" placeholder="Del negocio"
          value={topeFac} onChange={(e) => setTopeFac(e.target.value)}
          sx={{ width: { xs: '100%', sm: 115 } }} inputProps={{ min: 0, max: 500 }}
        />
        <Button
          size="small" variant="outlined" onClick={enviar} disabled={guardando === sucKey}
          sx={{ minHeight: { xs: 44, sm: 40 }, width: { xs: '100%', sm: 'auto' }, textTransform: 'none', fontWeight: 700, borderColor: themeColor, color: themeColor, flexShrink: 0 }}
        >
          {guardando === sucKey ? 'Guardando…' : 'Guardar'}
        </Button>
      </Stack>
    </Box>
  );
}

export default function InteligenciaArtificialCaja({ businessId, themeColor = '#2492C8' }) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [okMsg, setOkMsg] = useState(null);
  const [verGuia, setVerGuia] = useState(false);
  const [verSucursales, setVerSucursales] = useState(false);

  const refClave = useRef(null);
  const refTopes = useRef(null);
  const refConsumo = useRef(null);
  const pasosIa = [
    {
      k: 'clave',
      ref: refClave,
      t: <>Pegá acá tu <b>API Key de Google Gemini</b> (se crea gratis en Google AI Studio; pagás en Google solo lo que usás, sin abono fijo). Elegí si vale para <b>toda la organización</b> o <b>solo este negocio</b> y tocá <b>Probar conexión</b>.</>,
    },
    {
      k: 'topes',
      ref: refTopes,
      t: <>Elegí un <b>perfil diario</b> (Básico, Estándar, Intensivo o Personalizado) para limitar los tokens y el máximo diario de <b>búsquedas web</b>, <b>fotos de recetas</b> y <b>facturas</b>. Los topes se reinician solos a las 00:00 hs.</>,
    },
    {
      k: 'consumo',
      ref: refConsumo,
      t: <>Acá controlás el <b>consumo de hoy y del mes</b> en tiempo real (en tokens y USD estimados) y podés desplegar <b>Topes individuales por sucursal</b> si querés limitar o pausar un local puntual.</>,
    },
  ];
  const recIa = useRecorrido('ia_cliente', pasosIa.length, !cargando && Boolean(data), { sinDatos: false });
  const pasoIa = pasosIa[recIa.paso - 1];

  // Formulario principal
  const [alcance, setAlcance] = useState('organizacion');
  const [apiKey, setApiKey] = useState('');
  const [activa, setActiva] = useState(true);
  const [perfil, setPerfil] = useState('basico');
  const [presupuestoUsd, setPresupuestoUsd] = useState(5);
  const [topeTokens, setTopeTokens] = useState(150000);
  const [topeWeb, setTopeWeb] = useState(15);
  const [topeImg, setTopeImg] = useState(3);
  const [topeFac, setTopeFac] = useState(15);

  const [probando, setProbando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardandoSuc, setGuardandoSuc] = useState(null);
  const [desconectando, setDesconectando] = useState(false);

  const hidratarForm = useCallback((d) => {
    if (!d?.config) return;
    setAlcance(d.config.alcance_guardado || 'organizacion');
    setActiva(Boolean(d.config.activa));
    setPerfil(d.config.perfil || 'basico');
    setPresupuestoUsd(d.config.presupuesto_mensual_usd ?? 5);
    setTopeTokens(d.config.tope_tokens_dia ?? 150000);
    setTopeWeb(d.config.tope_web_dia ?? 15);
    setTopeImg(d.config.tope_imagenes_dia ?? 3);
    setTopeFac(d.config.tope_facturas_dia ?? 15);
  }, []);

  const cargar = useCallback(async () => {
    if (!businessId) return;
    setCargando(true);
    setError(null);
    try {
      const r = await IaAPI.config(businessId);
      setData(r);
      hidratarForm(r);
      setVerGuia(!r?.tiene_clave);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar la configuración de IA.'));
    } finally {
      setCargando(false);
    }
  }, [businessId, hidratarForm]);

  useEffect(() => { cargar(); }, [cargar]);

  const elegirPerfil = (perfilId) => {
    setPerfil(perfilId);
    const p = (data?.perfiles || []).find((x) => x.id === perfilId);
    if (p && perfilId !== 'personalizado') {
      setPresupuestoUsd(p.presupuesto_mensual_usd);
      setTopeTokens(p.tope_tokens_dia);
      setTopeWeb(p.tope_web_dia);
      setTopeImg(p.tope_imagenes_dia);
      setTopeFac(p.tope_facturas_dia);
    }
  };

  const cambiarCampoManual = (setter) => (e) => {
    setter(e.target.value);
    setPerfil('personalizado');
  };

  const probar = async () => {
    setProbando(true);
    setError(null);
    setOkMsg(null);
    try {
      const r = await IaAPI.probar(businessId, { apiKey: apiKey.trim() });
      setOkMsg(`Conexión verificada con Google Gemini (${r.modelo}).`);
    } catch (e) {
      setError(mensajeError(e, 'No se pudo validar la API Key en Google Gemini.'));
    } finally {
      setProbando(false);
    }
  };

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    setOkMsg(null);
    try {
      const r = await IaAPI.guardarConfig(businessId, {
        alcance,
        apiKey: apiKey.trim() || undefined,
        activa,
        perfil,
        personalizarCampos: perfil === 'personalizado',
        presupuesto_mensual_usd: Number(presupuestoUsd),
        tope_tokens_dia: Number(topeTokens),
        tope_web_dia: Number(topeWeb),
        tope_imagenes_dia: Number(topeImg),
        tope_facturas_dia: Number(topeFac),
      });
      setData(r);
      hidratarForm(r);
      setApiKey('');
      setOkMsg(r.claveActualizada
        ? 'API Key de Google Gemini guardada y verificada. Ya podés usar las herramientas de IA.'
        : 'Topes diarios y configuración de IA guardados.');
    } catch (e) {
      setError(mensajeError(e, 'No se pudo guardar la configuración de IA.'));
    } finally {
      setGuardando(false);
    }
  };

  const desconectar = async () => {
    const origen = data?.origen_clave === 'negocio' ? 'este negocio' : 'toda la organización';
    const ok = await showConfirm({
      title: 'Quitar API Key de Google Gemini',
      message: `Se va a eliminar la clave guardada en ${origen}. Las herramientas de IA dejarán de usar tu cuenta de Google hasta que cargues una nueva clave.`,
      confirmText: 'Quitar clave',
      cancelText: 'Cancelar',
    });
    if (!ok) return;
    setDesconectando(true);
    setError(null);
    setOkMsg(null);
    try {
      const r = await IaAPI.desconectarClave(businessId, { alcance: data?.origen_clave || 'auto' });
      setData(r);
      hidratarForm(r);
      setOkMsg('Clave de Google Gemini desconectada.');
    } catch (e) {
      setError(mensajeError(e, 'No se pudo quitar la clave.'));
    } finally {
      setDesconectando(false);
    }
  };

  const guardarSucursal = async (payload, key) => {
    setGuardandoSuc(key);
    setError(null);
    setOkMsg(null);
    try {
      const r = await IaAPI.guardarLimiteSucursal(businessId, payload);
      setData(r);
      setOkMsg('Límite diario de la sucursal actualizado.');
    } catch (e) {
      setError(mensajeError(e, 'No se pudo guardar el límite de la sucursal.'));
    } finally {
      setGuardandoSuc(null);
    }
  };

  const chipEstado = () => {
    if (!data) return null;
    if (data.tiene_clave && data.activa) {
      const label = data.origen_clave === 'negocio' ? 'Activa · Negocio' : 'Activa · Organización';
      return <Chip size="small" label={label} sx={{ height: 24, fontWeight: 700, bgcolor: `${VERDE}18`, color: VERDE }} />;
    }
    if (data.tiene_clave && !data.activa) {
      return <Chip size="small" label="Pausada" sx={{ height: 24, fontWeight: 700, bgcolor: `${AMBAR}18`, color: AMBAR }} />;
    }
    if (data.preview_disponible) {
      return <Chip size="small" label="Vista previa gratis" sx={{ height: 24, fontWeight: 700, bgcolor: `${themeColor}18`, color: themeColor }} />;
    }
    return <Chip size="small" label="Sin conectar" variant="outlined" sx={{ height: 24, fontWeight: 600 }} />;
  };

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        sx={{ px: 2, py: 1.25, minHeight: 56, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
          <AutoAwesomeIcon sx={{ color: themeColor, fontSize: 20 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
            Inteligencia Artificial (Google Gemini)
          </Typography>
          {chipEstado()}
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Button
          size="small"
          onClick={() => setVerGuia((v) => !v)}
          endIcon={verGuia ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          sx={{ textTransform: 'none', fontWeight: 700, color: themeColor, minHeight: { xs: 44, sm: 34 }, alignSelf: { xs: 'flex-start', sm: 'center' } }}
        >
          Cómo sacar tu clave
        </Button>
      </Stack>

      {cargando ? (
        <Stack alignItems="center" sx={{ py: 3 }}><CircularProgress size={24} /></Stack>
      ) : (
        <Stack spacing={2} sx={{ p: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.45 }}>
            Habilita <strong>búsqueda web de precios</strong>, <strong>mejora de fotos en recetas</strong> y{' '}
            <strong>lectura automática de facturas por foto</strong>. Es una sola cuenta con tu Gmail,{' '}
            <strong>sin abono fijo mensual</strong> (solo pagás en Google lo que usás; si un mes no la usás, pagás USD 0 —no hace falta contratar Gemini Advanced—), y acá fijás el <strong>tope diario</strong> para que te rinda todo el mes.
          </Typography>

          <Collapse in={verGuia}>
            <Box sx={{ p: 1.75, borderRadius: 1.5, bgcolor: `${themeColor}0c`, border: '1px dashed', borderColor: `${themeColor}55` }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                  Cómo activar tu IA en 2 minutos (con tu cuenta de Gmail)
                </Typography>
                <Button
                  component="a"
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  size="small"
                  variant="contained"
                  endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                  sx={{
                    textTransform: 'none', fontWeight: 700, borderRadius: 2, minHeight: { xs: 44, sm: 34 },
                    width: { xs: '100%', sm: 'auto' }, bgcolor: themeColor, '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)' },
                  }}
                >
                  Ir a Google AI Studio
                </Button>
              </Stack>
              <Stack spacing={0.75} sx={{ fontSize: 12.5, color: 'text.primary' }}>
                <Typography sx={{ fontSize: 12.5 }}>
                  <strong>1. Creá tu API Key:</strong> en Google AI Studio tocá <strong>Crear clave de API</strong> y copiala (empieza con <code>AIzaSy...</code>).
                </Typography>
                <Typography sx={{ fontSize: 12.5 }}>
                  <strong>2. Activá el pago por uso en Google:</strong> tocá <strong>Configurar la facturación</strong> para asociar tu tarjeta (sin abono fijo: pagás solo lo que usás — ej. ~USD 0,003 por factura, ~USD 0,016 por búsqueda web, ~USD 0,035 por foto). Recomendamos crear una alerta mensual de USD 5 o USD 10 en Google Cloud.
                </Typography>
                <Typography sx={{ fontSize: 12.5 }}>
                  <strong>3. Conectala acá abajo:</strong> pegá la clave, tocá <strong>Probar conexión</strong>, elegí tu tope diario y apretá <strong>Guardar configuración de IA</strong>.
                </Typography>
              </Stack>
            </Box>
          </Collapse>

          {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
          {okMsg && <Alert severity="success" onClose={() => setOkMsg(null)}>{okMsg}</Alert>}

          {/* Estado de vista previa si todavía no hay clave propia */}
          {data && !data.tiene_clave && (
            <Alert severity="info" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
              <Typography sx={{ fontWeight: 700, fontSize: 13, mb: 0.4 }}>
                {data.preview_disponible
                  ? 'Tenés vistas previas gratis para probar antes de conectar tu tarjeta'
                  : 'Conectá tu clave de Google Gemini para activar las herramientas de IA'}
              </Typography>
              {data.preview_disponible && (
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                  {Object.values(data.funciones || {}).filter((f) => f.preview_disponible).map((f) => (
                    <Chip
                      key={f.id}
                      size="small"
                      label={`${f.nombre}: ${f.preview_restantes}/${f.preview_limite} pruebas`}
                      sx={{ fontSize: 11.5, bgcolor: 'background.paper' }}
                    />
                  ))}
                </Stack>
              )}
            </Alert>
          )}

          {/* Bloque 1: Clave y alcance */}
          <Stack ref={refClave} spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                select size="small" label="Dónde se aplica esta clave y configuración"
                value={alcance} onChange={(e) => setAlcance(e.target.value)}
                SelectProps={{ MenuProps: downwardMenuProps }}
                sx={{ minWidth: { xs: 0, sm: 260 }, width: { xs: '100%', sm: 'auto' } }}
              >
                <MenuItem value="organizacion">
                  Toda la organización ({data?.organizacion?.nombre || 'Organización'})
                </MenuItem>
                <MenuItem value="negocio">
                  Solo este negocio ({data?.negocio?.nombre || 'Negocio'})
                </MenuItem>
              </TextField>

              <TextField
                size="small"
                type="password"
                label={data?.tiene_clave ? `Nueva API Key (actual: ••••${data.api_key_ult4 || '••••'})` : 'API Key de Google Gemini'}
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="new-password"
                sx={{ flex: 1 }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} justifyContent="space-between">
              <Stack direction="row" alignItems="center" spacing={1}>
                <Switch checked={activa} onChange={(e) => setActiva(e.target.checked)} />
                <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                  {activa ? 'IA habilitada' : 'IA pausada temporalmente'}
                </Typography>
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap" useFlexGap>
                {data?.tiene_clave && (
                  <Button
                    size="small" variant="outlined" color="error"
                    onClick={desconectar} disabled={desconectando}
                    sx={{ textTransform: 'none', fontWeight: 600, minHeight: { xs: 44, sm: 36 }, width: { xs: '100%', sm: 'auto' } }}
                  >
                    {desconectando ? 'Quitando…' : 'Quitar clave'}
                  </Button>
                )}
                <Button
                  size="small" variant="outlined"
                  onClick={probar}
                  disabled={probando || (!apiKey.trim() && !data?.tiene_clave)}
                  startIcon={probando ? <CircularProgress size={14} /> : <CheckCircleOutlineIcon />}
                  sx={{ textTransform: 'none', fontWeight: 700, minHeight: { xs: 44, sm: 36 }, width: { xs: '100%', sm: 'auto' }, borderColor: themeColor, color: themeColor }}
                >
                  {probando ? 'Probando…' : 'Probar conexión'}
                </Button>
              </Stack>
            </Stack>
          </Stack>

          <Divider />

          {/* Bloque 2: Tope diario anti-mal-uso */}
          <Stack ref={refTopes} spacing={1.25}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                Tope diario (para cuidar tu presupuesto del mes)
              </Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                Los contadores se reinician todos los días a las 00:00 hs (Argentina). Así nadie quema el cupo del mes en un solo día.
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {(data?.perfiles || []).map((p) => {
                const sel = perfil === p.id;
                return (
                  <Button
                    key={p.id}
                    size="small"
                    variant={sel ? 'contained' : 'outlined'}
                    onClick={() => elegirPerfil(p.id)}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 700,
                      borderRadius: 2,
                      minHeight: { xs: 44, sm: 34 },
                      flex: { xs: '1 1 140px', sm: '0 0 auto' },
                      ...(sel
                        ? { bgcolor: themeColor, '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)' } }
                        : { borderColor: 'divider', color: 'text.primary' }),
                    }}
                  >
                    {p.nombre}
                  </Button>
                );
              })}
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small" type="number" label="Presupuesto mes (USD)"
                value={presupuestoUsd} onChange={cambiarCampoManual(setPresupuestoUsd)}
                inputProps={{ min: 1, max: 500, step: 1 }} sx={{ flex: 1 }}
              />
              <TextField
                size="small" type="number" label="Tokens / día"
                value={topeTokens} onChange={cambiarCampoManual(setTopeTokens)}
                inputProps={{ min: 5000, max: 10000000, step: 10000 }} sx={{ flex: 1 }}
              />
              <TextField
                size="small" type="number" label="Web precios / día"
                value={topeWeb} onChange={cambiarCampoManual(setTopeWeb)}
                inputProps={{ min: 0, max: 500 }} sx={{ flex: 1 }}
              />
              <TextField
                size="small" type="number" label="Fotos receta / día"
                value={topeImg} onChange={cambiarCampoManual(setTopeImg)}
                inputProps={{ min: 0, max: 200 }} sx={{ flex: 1 }}
              />
              <TextField
                size="small" type="number" label="Facturas / día"
                value={topeFac} onChange={cambiarCampoManual(setTopeFac)}
                inputProps={{ min: 0, max: 500 }} sx={{ flex: 1 }}
              />
            </Stack>

            <Stack direction="row" justifyContent="flex-start">
              <Button
                variant="contained"
                onClick={guardar}
                disabled={guardando}
                sx={{
                  minHeight: { xs: 44, sm: 38 }, width: { xs: '100%', sm: 'auto' }, px: 2.5, textTransform: 'none', fontWeight: 700,
                  bgcolor: themeColor, '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)' },
                }}
              >
                {guardando ? 'Guardando…' : 'Guardar configuración de IA'}
              </Button>
            </Stack>
          </Stack>

          {/* Bloque 3: Monitor de consumo Hoy + Mes */}
          {data && (
            <>
              <Divider />
              <Stack ref={refConsumo} spacing={1.5}>
                <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                  Consumo de hoy y del mes ({data.negocio?.nombre})
                </Typography>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                  <Box sx={{ flex: 1, p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary', mb: 1 }}>
                      HOY ({data.fecha_ar})
                    </Typography>
                    <Stack spacing={1}>
                      <BarraProgreso
                        label="Tokens del día"
                        usado={data.resumen_hoy?.tokens || 0}
                        tope={data.resumen_hoy?.tope_tokens_dia || topeTokens}
                        color={themeColor}
                      />
                      {Object.values(data.funciones || {}).map((f) => (
                        <BarraProgreso
                          key={f.id}
                          label={f.nombre}
                          usado={f.usadas_hoy}
                          tope={f.tope_dia}
                          unidad={f.unidad}
                          color={themeColor}
                        />
                      ))}
                    </Stack>
                  </Box>

                  <Box sx={{ flex: 1, p: 1.5, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary', mb: 1 }}>
                      MES ACTUAL (desde {data.resumen_mes?.desde})
                    </Typography>
                    <Stack spacing={0.75}>
                      <Typography sx={{ fontSize: 20, fontWeight: 800, color: themeColor }}>
                        {fmtUsd(data.resumen_mes?.costo_estimado_usd)}
                        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 500, color: 'text.secondary', ml: 0.75 }}>
                          estimado / {fmtUsd(data.resumen_mes?.presupuesto_mensual_usd)} objetivo
                        </Box>
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                        {fmtInt(data.resumen_mes?.llamadas)} usos totales · {fmtInt(data.resumen_mes?.tokens)} tokens
                      </Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ pt: 0.5 }}>
                        <Chip size="small" label={`Web: ${fmtInt(data.resumen_mes?.por_funcion?.web_precios)}`} />
                        <Chip size="small" label={`Fotos: ${fmtInt(data.resumen_mes?.por_funcion?.mejorar_imagen)}`} />
                        <Chip size="small" label={`Facturas: ${fmtInt(data.resumen_mes?.por_funcion?.leer_factura)}`} />
                      </Stack>

                      {(data.negocios_org_mes || []).length > 1 && (
                        <Box sx={{ pt: 1 }}>
                          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: 'text.secondary', mb: 0.4 }}>
                            Toda la organización este mes:
                          </Typography>
                          <Stack spacing={0.25}>
                            {data.negocios_org_mes.map((n) => (
                              <Stack key={n.business_id} direction="row" justifyContent="space-between" sx={{ fontSize: 12 }}>
                                <span>{n.nombre}</span>
                                <span>{fmtInt(n.llamadas)} usos · {fmtUsd(n.costo_estimado_usd)}</span>
                              </Stack>
                            ))}
                          </Stack>
                        </Box>
                      )}
                    </Stack>
                  </Box>
                </Stack>

                {/* Topes opcionales por sucursal */}
                {(data.sucursales || []).length > 0 && (
                  <Box>
                    <Button
                      size="small"
                      onClick={() => setVerSucursales((v) => !v)}
                      endIcon={verSucursales ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                      sx={{ textTransform: 'none', fontWeight: 700, color: themeColor, px: 0, minHeight: { xs: 44, sm: 34 } }}
                    >
                      Topes individuales por sucursal ({data.sucursales.length})
                    </Button>
                    <Collapse in={verSucursales}>
                      <Stack spacing={1} sx={{ mt: 1 }}>
                        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                          Opcional: dejá un campo vacío para que use el tope general del negocio, o cargá un límite más bajo para una sucursal puntual.
                        </Typography>
                        {data.sucursales.map((s) => (
                          <FilaSucursal
                            key={s.branch_id ?? 'principal'}
                            suc={s}
                            onGuardar={guardarSucursal}
                            guardando={guardandoSuc}
                            themeColor={themeColor}
                          />
                        ))}
                      </Stack>
                    </Collapse>
                  </Box>
                )}
              </Stack>
            </>
          )}
        </Stack>
      )}
      {recIa.visible && pasoIa && (
        <SpotlightTour
          key={pasoIa.k}
          targetRef={pasoIa.ref}
          pose={recIa.paso === 1 ? 'presenta' : 'senala'}
          placement="top"
          text={pasoIa.t}
          {...recIa.props(recIa.paso)}
        />
      )}
    </Paper>
  );
}
