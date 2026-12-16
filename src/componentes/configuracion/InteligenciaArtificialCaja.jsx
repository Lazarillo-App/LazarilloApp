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
import TuneIcon from '@mui/icons-material/Tune';
import KeyOutlinedIcon from '@mui/icons-material/KeyOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { IaAPI } from '@/servicios/apiIa';
import { showConfirm } from '@/servicios/appConfirm';
import { downwardMenuProps } from '@/utils/menuProps';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';

const VERDE = '#059669';
const AMBAR = '#d97706';
const ROJO = '#dc2626';

const PERFILES_FALLBACK = [
  { id: 'basico', nombre: 'Básico (~USD 5/mes)', presupuesto_mensual_usd: 5, tope_tokens_dia: 150000, tope_web_dia: 15, tope_imagenes_dia: 3, tope_facturas_dia: 15 },
  { id: 'estandar', nombre: 'Estándar (~USD 10/mes)', presupuesto_mensual_usd: 10, tope_tokens_dia: 300000, tope_web_dia: 35, tope_imagenes_dia: 6, tope_facturas_dia: 35 },
  { id: 'intensivo', nombre: 'Intensivo (~USD 20/mes)', presupuesto_mensual_usd: 20, tope_tokens_dia: 650000, tope_web_dia: 80, tope_imagenes_dia: 12, tope_facturas_dia: 80 },
  { id: 'personalizado', nombre: 'Personalizado' },
];

const fmtInt = (n) => Number(n || 0).toLocaleString('es-AR');
const fmtUsd = (n) => `USD ${Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;
const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

function mensajeError(err, fallback) {
  return err?.data?.message || err?.message || fallback;
}

function BarraProgreso({ label, usado, tope, unidad = '', color }) {
  const pct = tope > 0 ? Math.min(100, Math.round((usado / tope) * 100)) : 0;
  const barColor = pct >= 95 ? ROJO : pct >= 75 ? AMBAR : color;
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.4 }}>
        <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: 'text.primary' }}>{label}</Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
          {fmtInt(usado)} / {fmtInt(tope)}{unidad ? ` ${unidad}` : ''} ({pct}%)
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          height: 6,
          borderRadius: 4,
          bgcolor: 'rgba(15, 23, 42, 0.08)',
          '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 4 },
        }}
      />
    </Box>
  );
}

function CampoNumerico({ label, value, onChange, placeholder, sx }) {
  return (
    <TextField
      size="small"
      type="text"
      label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(soloDigitos(e.target.value))}
      inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
      InputLabelProps={{ shrink: true }}
      sx={{
        '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 1.5 },
        '& input': { fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: 13.5 },
        ...sx,
      }}
    />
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
    <Box sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: '#fff' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1} sx={{ mb: 1.25 }}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>{suc.nombre}</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
            Hoy: {fmtInt(suc.uso_hoy?.llamadas)} usos · {fmtInt(suc.uso_hoy?.tokens)} tokens · Mes: {fmtUsd(suc.uso_mes?.costo_usd)}
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{activa ? 'Activa' : 'Pausada'}</Typography>
          <Switch size="small" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
        </Stack>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr)) auto' },
          gap: 1,
          alignItems: 'center',
        }}
      >
        <CampoNumerico label="Tokens / día" placeholder="Del negocio" value={topeTok} onChange={setTopeTok} />
        <CampoNumerico label="Web / día" placeholder="Del negocio" value={topeWeb} onChange={setTopeWeb} />
        <CampoNumerico label="Fotos / día" placeholder="Del negocio" value={topeImg} onChange={setTopeImg} />
        <CampoNumerico label="Facturas / día" placeholder="Del negocio" value={topeFac} onChange={setTopeFac} />
        <Button
          size="small" variant="outlined" onClick={enviar} disabled={guardando === sucKey}
          sx={{
            gridColumn: { xs: '1 / -1', sm: 'auto' },
            minHeight: { xs: 44, sm: 38 },
            px: 2,
            borderRadius: 1.5,
            textTransform: 'none',
            fontWeight: 700,
            borderColor: themeColor,
            color: themeColor,
          }}
        >
          {guardando === sucKey ? 'Guardando…' : 'Guardar'}
        </Button>
      </Box>
    </Box>
  );
}

export default function InteligenciaArtificialCaja({ businessId, themeColor = '#2492C8' }) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [okMsg, setOkMsg] = useState(null);
  const [verGuia, setVerGuia] = useState(false);
  const [verDetalleTopes, setVerDetalleTopes] = useState(false);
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
  const [presupuestoUsd, setPresupuestoUsd] = useState('5');
  const [topeTokens, setTopeTokens] = useState('150000');
  const [topeWeb, setTopeWeb] = useState('15');
  const [topeImg, setTopeImg] = useState('3');
  const [topeFac, setTopeFac] = useState('15');

  const [probando, setProbando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardandoSuc, setGuardandoSuc] = useState(null);
  const [desconectando, setDesconectando] = useState(false);

  const perfilesDisponibles = data?.perfiles?.length ? data.perfiles : PERFILES_FALLBACK;

  const hidratarForm = useCallback((d) => {
    if (!d?.config) return;
    setAlcance(d.config.alcance_guardado || 'organizacion');
    setActiva(Boolean(d.config.activa));
    const pf = d.config.perfil || 'basico';
    setPerfil(pf);
    setVerDetalleTopes(pf === 'personalizado');
    setPresupuestoUsd(String(d.config.presupuesto_mensual_usd ?? 5));
    setTopeTokens(String(d.config.tope_tokens_dia ?? 150000));
    setTopeWeb(String(d.config.tope_web_dia ?? 15));
    setTopeImg(String(d.config.tope_imagenes_dia ?? 3));
    setTopeFac(String(d.config.tope_facturas_dia ?? 15));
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
    const p = perfilesDisponibles.find((x) => x.id === perfilId);
    if (perfilId === 'personalizado') {
      setVerDetalleTopes(true);
      return;
    }
    if (p) {
      setPresupuestoUsd(String(p.presupuesto_mensual_usd));
      setTopeTokens(String(p.tope_tokens_dia));
      setTopeWeb(String(p.tope_web_dia));
      setTopeImg(String(p.tope_imagenes_dia));
      setTopeFac(String(p.tope_facturas_dia));
    }
  };

  const cambiarCampoManual = (setter) => (val) => {
    setter(val);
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
        presupuesto_mensual_usd: Number(presupuestoUsd) || 5,
        tope_tokens_dia: Number(topeTokens) || 150000,
        tope_web_dia: Number(topeWeb) || 0,
        tope_imagenes_dia: Number(topeImg) || 0,
        tope_facturas_dia: Number(topeFac) || 0,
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
      return <Chip size="small" label={label} sx={{ height: 22, fontSize: 11.5, fontWeight: 700, bgcolor: `${VERDE}18`, color: VERDE }} />;
    }
    if (data.tiene_clave && !data.activa) {
      return <Chip size="small" label="Pausada" sx={{ height: 22, fontSize: 11.5, fontWeight: 700, bgcolor: `${AMBAR}18`, color: AMBAR }} />;
    }
    if (data.preview_disponible) {
      return <Chip size="small" label="Vista previa gratis" sx={{ height: 22, fontSize: 11.5, fontWeight: 700, bgcolor: `${themeColor}18`, color: themeColor }} />;
    }
    return <Chip size="small" label="Sin conectar" sx={{ height: 22, fontSize: 11.5, fontWeight: 600, bgcolor: 'action.hover', color: 'text.secondary' }} />;
  };

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden', bgcolor: '#fff' }}>
      {/* Encabezado limpio, alineado con MercadoPagoCaja y ArcaCaja */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        sx={{ px: 2.25, py: 1.5, minHeight: 58, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap" useFlexGap>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.5,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: `${themeColor}16`,
              color: themeColor,
              flexShrink: 0,
            }}
          >
            <AutoAwesomeIcon sx={{ fontSize: 18 }} />
          </Box>
          <Typography sx={{ fontWeight: 700, fontSize: '0.96rem', letterSpacing: '-0.01em' }}>
            Inteligencia Artificial · Google Gemini
          </Typography>
          {chipEstado()}
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Button
          size="small"
          onClick={() => setVerGuia((v) => !v)}
          endIcon={verGuia ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          sx={{
            textTransform: 'none',
            fontWeight: 700,
            fontSize: 13,
            color: themeColor,
            minHeight: { xs: 44, sm: 34 },
            px: 1,
            alignSelf: { xs: 'flex-start', sm: 'center' },
          }}
        >
          {verGuia ? 'Ocultar pasos' : 'Cómo sacar tu clave'}
        </Button>
      </Stack>

      {cargando ? (
        <Stack alignItems="center" sx={{ py: 4 }}><CircularProgress size={24} /></Stack>
      ) : (
        <Stack spacing={2.25} sx={{ p: 2.25 }}>
          {/* Descripción breve + chips de funciones */}
          <Stack spacing={1.25}>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>
              Conectá tu cuenta de Google Gemini <b>sin abono fijo mensual</b> (en Google pagás solo lo que usás; si un mes no la usás, pagás USD 0).
              Desde acá definís un <b>tope diario</b> para cuidar tu presupuesto.
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                icon={<TravelExploreOutlinedIcon sx={{ fontSize: '15px !important' }} />}
                label="Búsqueda web de precios"
                variant="outlined"
                sx={{ borderColor: 'divider', bgcolor: '#f8fafc', fontWeight: 500, fontSize: 12 }}
              />
              <Chip
                size="small"
                icon={<PhotoCameraOutlinedIcon sx={{ fontSize: '15px !important' }} />}
                label="Mejora de fotos en recetas"
                variant="outlined"
                sx={{ borderColor: 'divider', bgcolor: '#f8fafc', fontWeight: 500, fontSize: 12 }}
              />
              <Chip
                size="small"
                icon={<ReceiptLongOutlinedIcon sx={{ fontSize: '15px !important' }} />}
                label="Lectura de facturas (foto o PDF)"
                variant="outlined"
                sx={{ borderColor: 'divider', bgcolor: '#f8fafc', fontWeight: 500, fontSize: 12 }}
              />
            </Stack>
          </Stack>

          {/* Paso a paso desplegable (en 3 tarjetas limpias como "Vincular una PC nueva") */}
          <Collapse in={verGuia}>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid', borderColor: 'divider' }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                spacing={1.25}
                sx={{ mb: 1.5 }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                    Activá tu cuenta en 2 minutos (con tu Gmail)
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                    Referencia orientativa: ~USD 0,003 por factura · ~USD 0,016 por búsqueda web · ~USD 0,035 por foto.
                  </Typography>
                </Box>
                <Button
                  component="a"
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  size="small"
                  variant="contained"
                  endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    borderRadius: 1.75,
                    minHeight: { xs: 44, sm: 36 },
                    px: 2,
                    width: { xs: '100%', sm: 'auto' },
                    flexShrink: 0,
                    boxShadow: 'none',
                    bgcolor: themeColor,
                    '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)', boxShadow: 'none' },
                  }}
                >
                  Ir a Google AI Studio
                </Button>
              </Stack>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 1.25 }}>
                {[
                  {
                    n: 1,
                    titulo: 'Creá tu API Key',
                    texto: 'Entrá a Google AI Studio, tocá «Crear clave de API» y copiala (empieza con AIzaSy…).',
                  },
                  {
                    n: 2,
                    titulo: 'Activá el pago por uso',
                    texto: 'Tocá «Configurar la facturación» para cargar tu tarjeta. Te sugerimos poner una alerta mensual de USD 5 o 10.',
                  },
                  {
                    n: 3,
                    titulo: 'Pegala acá abajo',
                    texto: 'Pegá la clave, tocá «Probar conexión», elegí tu tope diario y apretá «Guardar».',
                  },
                ].map((paso) => (
                  <Box key={paso.n} sx={{ p: 1.5, borderRadius: 1.75, bgcolor: '#fff', border: '1px solid', borderColor: 'divider' }}>
                    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                      <Box
                        sx={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          bgcolor: `${themeColor}18`,
                          color: themeColor,
                          fontSize: 12,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {paso.n}
                      </Box>
                      <Typography sx={{ fontWeight: 700, fontSize: 13 }}>{paso.titulo}</Typography>
                    </Stack>
                    <Typography sx={{ fontSize: 12.2, color: 'text.secondary', lineHeight: 1.45 }}>
                      {paso.texto}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Collapse>

          {error && <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 1.75 }}>{error}</Alert>}
          {okMsg && <Alert severity="success" onClose={() => setOkMsg(null)} sx={{ borderRadius: 1.75 }}>{okMsg}</Alert>}

          {/* Aviso de vista previa si todavía no cargó clave y hay al menos una prueba disponible */}
          {data && !data.tiene_clave && Object.values(data.funciones || {}).some((f) => f.preview_disponible) && (
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: `${themeColor}0c`, border: '1px solid', borderColor: `${themeColor}33` }}>
              <Typography sx={{ fontWeight: 700, fontSize: 13, mb: 0.75, color: 'text.primary' }}>
                Tenés pruebas gratis disponibles antes de conectar tu cuenta
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {Object.values(data.funciones || {}).filter((f) => f.preview_disponible).map((f) => (
                  <Chip
                    key={f.id}
                    size="small"
                    label={`${f.nombre}: ${f.preview_restantes}/${f.preview_limite}`}
                    sx={{ fontSize: 12, fontWeight: 600, bgcolor: '#fff', border: '1px solid', borderColor: 'divider' }}
                  />
                ))}
              </Stack>
            </Box>
          )}

          {/* Bloque 1: Clave y alcance */}
          <Box ref={refClave} sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 1.5 }}>
              <KeyOutlinedIcon sx={{ fontSize: 17, color: themeColor }} />
              <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>Conexión con tu cuenta</Typography>
              {data?.tiene_clave && (
                <Chip
                  size="small"
                  label={`Clave guardada: ••••${data.api_key_ult4 || '••••'}`}
                  sx={{ height: 22, fontSize: 11.5, fontWeight: 600, bgcolor: '#fff', border: '1px solid', borderColor: 'divider' }}
                />
              )}
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                select
                size="small"
                label="Dónde se aplica"
                value={alcance}
                onChange={(e) => setAlcance(e.target.value)}
                SelectProps={{ MenuProps: downwardMenuProps }}
                sx={{
                  minWidth: { xs: 0, sm: 250 },
                  width: { xs: '100%', sm: 'auto' },
                  '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 1.5 },
                }}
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
                label={data?.tiene_clave ? 'Reemplazar API Key (opcional)' : 'API Key de Google Gemini'}
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                autoComplete="new-password"
                InputLabelProps={{ shrink: true }}
                sx={{
                  flex: 1,
                  '& .MuiOutlinedInput-root': { bgcolor: '#fff', borderRadius: 1.5 },
                }}
              />
            </Stack>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              sx={{ mt: 1.5 }}
            >
              <Stack direction="row" alignItems="center" spacing={0.75}>
                <Switch checked={activa} onChange={(e) => setActiva(e.target.checked)} />
                <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>
                  {activa ? 'IA habilitada' : 'IA pausada temporalmente'}
                </Typography>
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap" useFlexGap>
                {data?.tiene_clave && (
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={desconectar}
                    disabled={desconectando}
                    sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 1.5, minHeight: { xs: 44, sm: 36 }, width: { xs: '100%', sm: 'auto' } }}
                  >
                    {desconectando ? 'Quitando…' : 'Quitar clave'}
                  </Button>
                )}
                <Button
                  size="small"
                  variant="outlined"
                  onClick={probar}
                  disabled={probando || (!apiKey.trim() && !data?.tiene_clave)}
                  startIcon={probando ? <CircularProgress size={14} /> : <CheckCircleOutlineIcon />}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    borderRadius: 1.5,
                    minHeight: { xs: 44, sm: 36 },
                    width: { xs: '100%', sm: 'auto' },
                    borderColor: themeColor,
                    color: themeColor,
                    bgcolor: '#fff',
                  }}
                >
                  {probando ? 'Probando…' : 'Probar conexión'}
                </Button>
              </Stack>
            </Stack>
          </Box>

          {/* Bloque 2: Tope diario anti-mal-uso */}
          <Stack ref={refTopes} spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={0.5}>
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                  Tope diario de consumo
                </Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                  Se reinicia solo todos los días a las 00:00 hs (Argentina) para que el presupuesto rinda todo el mes.
                </Typography>
              </Box>
              <Button
                size="small"
                startIcon={<TuneIcon sx={{ fontSize: 16 }} />}
                onClick={() => setVerDetalleTopes((v) => !v)}
                sx={{ textTransform: 'none', fontWeight: 700, fontSize: 12.5, color: themeColor, minHeight: { xs: 44, sm: 32 }, px: 1 }}
              >
                {verDetalleTopes ? 'Ocultar detalle' : 'Ajustar topes a medida'}
              </Button>
            </Stack>

            {/* Selector de perfiles limpio */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' },
                gap: 1,
              }}
            >
              {perfilesDisponibles.map((p) => {
                const sel = perfil === p.id;
                const [titulo, sub] = String(p.nombre || '').split(' (');
                return (
                  <Box
                    key={p.id}
                    component="button"
                    type="button"
                    onClick={() => elegirPerfil(p.id)}
                    sx={{
                      textAlign: 'left',
                      px: 1.5,
                      py: 1.15,
                      minHeight: 48,
                      borderRadius: 1.75,
                      cursor: 'pointer',
                      border: '1.5px solid',
                      borderColor: sel ? themeColor : 'divider',
                      bgcolor: sel ? `${themeColor}10` : '#fff',
                      transition: 'border-color 0.15s, background-color 0.15s',
                      fontFamily: 'inherit',
                      '&:hover': { borderColor: themeColor },
                    }}
                  >
                    <Typography sx={{ fontWeight: 700, fontSize: 13, color: sel ? themeColor : 'text.primary', lineHeight: 1.2 }}>
                      {titulo}
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mt: 0.25 }}>
                      {sub ? sub.replace(/\)$/, '') : 'Elegí tus límites'}
                    </Typography>
                  </Box>
                );
              })}
            </Box>

            {/* Resumen compacto del perfil activo cuando no están abiertos los campos numéricos */}
            {!verDetalleTopes && (
              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
                useFlexGap
                sx={{ px: 1.5, py: 1, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid', borderColor: 'divider' }}
              >
                <Typography sx={{ fontSize: 12.2, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                  <b>Resumen diario:</b> {fmtInt(topeTokens)} tokens · {fmtInt(topeWeb)} búsquedas web · {fmtInt(topeImg)} fotos · {fmtInt(topeFac)} facturas (objetivo ~USD {fmtInt(presupuestoUsd)}/mes)
                </Typography>
              </Stack>
            )}

            {/* Campos numéricos detallados (sin el bug del CSS global input[type=number]) */}
            <Collapse in={verDetalleTopes}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(5, minmax(0, 1fr))' },
                  gap: 1.25,
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: '#f8fafc',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <CampoNumerico label="Objetivo mes (USD)" value={presupuestoUsd} onChange={cambiarCampoManual(setPresupuestoUsd)} />
                <CampoNumerico label="Tokens / día" value={topeTokens} onChange={cambiarCampoManual(setTopeTokens)} />
                <CampoNumerico label="Web precios / día" value={topeWeb} onChange={cambiarCampoManual(setTopeWeb)} />
                <CampoNumerico label="Fotos receta / día" value={topeImg} onChange={cambiarCampoManual(setTopeImg)} />
                <CampoNumerico label="Facturas / día" value={topeFac} onChange={cambiarCampoManual(setTopeFac)} />
              </Box>
            </Collapse>

            <Stack direction="row" justifyContent="flex-start">
              <Button
                variant="contained"
                onClick={guardar}
                disabled={guardando}
                sx={{
                  minHeight: { xs: 44, sm: 38 },
                  width: { xs: '100%', sm: 'auto' },
                  px: 2.75,
                  borderRadius: 1.75,
                  textTransform: 'none',
                  fontWeight: 700,
                  boxShadow: 'none',
                  bgcolor: themeColor,
                  '&:hover': { bgcolor: themeColor, filter: 'brightness(0.92)', boxShadow: 'none' },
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

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
                  <Box sx={{ p: 1.75, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: '#f8fafc' }}>
                    <Typography sx={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.04em', color: 'text.secondary', mb: 1.25 }}>
                      HOY ({data.fecha_ar})
                    </Typography>
                    <Stack spacing={1.1}>
                      <BarraProgreso
                        label="Tokens del día"
                        usado={data.resumen_hoy?.tokens || 0}
                        tope={data.resumen_hoy?.tope_tokens_dia || Number(topeTokens)}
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

                  <Box sx={{ p: 1.75, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: '#f8fafc' }}>
                    <Typography sx={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.04em', color: 'text.secondary', mb: 1 }}>
                      MES ACTUAL (desde {data.resumen_mes?.desde})
                    </Typography>
                    <Stack spacing={0.85}>
                      <Typography sx={{ fontSize: 22, fontWeight: 800, color: themeColor, fontVariantNumeric: 'tabular-nums', lineHeight: 1.2 }}>
                        {fmtUsd(data.resumen_mes?.costo_estimado_usd)}
                        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 500, color: 'text.secondary', ml: 0.75 }}>
                          estimado / {fmtUsd(data.resumen_mes?.presupuesto_mensual_usd)} objetivo
                        </Box>
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtInt(data.resumen_mes?.llamadas)} usos totales · {fmtInt(data.resumen_mes?.tokens)} tokens
                      </Typography>
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ pt: 0.25 }}>
                        <Chip size="small" label={`Web: ${fmtInt(data.resumen_mes?.por_funcion?.web_precios)}`} sx={{ bgcolor: '#fff', border: '1px solid', borderColor: 'divider', fontSize: 12 }} />
                        <Chip size="small" label={`Fotos: ${fmtInt(data.resumen_mes?.por_funcion?.mejorar_imagen)}`} sx={{ bgcolor: '#fff', border: '1px solid', borderColor: 'divider', fontSize: 12 }} />
                        <Chip size="small" label={`Facturas: ${fmtInt(data.resumen_mes?.por_funcion?.leer_factura)}`} sx={{ bgcolor: '#fff', border: '1px solid', borderColor: 'divider', fontSize: 12 }} />
                      </Stack>

                      {(data.negocios_org_mes || []).length > 1 && (
                        <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: 'text.secondary', mb: 0.5 }}>
                            Toda la organización este mes:
                          </Typography>
                          <Stack spacing={0.35}>
                            {data.negocios_org_mes.map((n) => (
                              <Stack key={n.business_id} direction="row" justifyContent="space-between" sx={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                                <span>{n.nombre}</span>
                                <span>{fmtInt(n.llamadas)} usos · {fmtUsd(n.costo_estimado_usd)}</span>
                              </Stack>
                            ))}
                          </Stack>
                        </Box>
                      )}
                    </Stack>
                  </Box>
                </Box>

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
