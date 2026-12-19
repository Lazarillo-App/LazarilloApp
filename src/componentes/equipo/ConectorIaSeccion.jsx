// src/componentes/equipo/ConectorIaSeccion.jsx
//
// Sección «Conector de IA (Claude · MCP)» dentro de Mi equipo (/equipo) · Etapa 1 (#243).
// - Permiso «Conectar IA» por integrante (el dueño lo tiene por defecto y decide a quién dárselo).
// - Lista de IAs conectadas (quién, cliente, desde cuándo, último uso y botón Desconectar).
// - Modal «Conectar mi IA» para generar un token personal de solo lectura (se muestra una sola vez)
//   con URL del conector y guía rápida para conectarlo en Claude.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import AddLinkRoundedIcon from '@mui/icons-material/AddLinkRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import LinkOffRoundedIcon from '@mui/icons-material/LinkOffRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import RefreshIcon from '@mui/icons-material/Refresh';
import { Link as RouterLink } from 'react-router-dom';
import useCelular from '@/componentes/base/useCelular';
import { sxTarjeta, sxTarjetaCabecera, sxTarjetaTitulo, colorIcono } from '@/componentes/ui/estiloPantalla';
import { useBusiness } from '@/context/BusinessContext';
import { useAuth } from '@/context/AuthContext';
import { McpAPI } from '@/servicios/apiMcp';
import { showConfirm } from '@/servicios/appConfirm';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';

const CLIENTES = [
  { value: 'claude', label: 'Claude (Anthropic)' },
  { value: 'chatgpt', label: 'ChatGPT (OpenAI)' },
  { value: 'gemini', label: 'Gemini (Google)' },
  { value: 'otro', label: 'Otro cliente MCP' },
];

const ETIQUETA_CLIENTE = {
  claude: 'Claude',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  otro: 'MCP',
};

const ETIQUETA_ROL = {
  owner: 'Dueño',
  admin: 'Admin',
  staff: 'Staff',
};

function fmtFecha(iso) {
  if (!iso) return 'Sin uso todavía';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function copiarTexto(texto) {
  if (!texto) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Fallback abajo
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export default function ConectorIaSeccion() {
  const esCelular = useCelular();
  const { activeBusinessId, activeBusiness } = useBusiness() || {};
  const { user } = useAuth() || {};

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [estado, setEstado] = useState(null);
  const [togglingUserId, setTogglingUserId] = useState(null);
  const [revokingId, setRevokingId] = useState(null);
  const [snack, setSnack] = useState('');

  // Modal «Conectar mi IA»
  const [modalOpen, setModalOpen] = useState(false);
  const [cliente, setCliente] = useState('claude');
  const [nombreCon, setNombreCon] = useState('');
  const [creando, setCreando] = useState(false);
  const [creada, setCreada] = useState(null);
  const [copiadoKey, setCopiadoKey] = useState('');

  // Refs para guía de Anthony (conector_ia)
  const refTarjeta = useRef(null);
  const refPermisos = useRef(null);
  const refConectar = useRef(null);
  const refLista = useRef(null);

  const cargar = useCallback(async () => {
    if (!activeBusinessId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await McpAPI.estado(activeBusinessId);
      setEstado(res);
    } catch (e) {
      setError(e?.message || 'No pudimos cargar el estado del Conector de IA.');
    } finally {
      setLoading(false);
    }
  }, [activeBusinessId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const soyDueno = Boolean(estado?.soy_dueno);
  const puedeConectar = Boolean(estado?.puede_conectar_ia);
  const integrantes = useMemo(() => (Array.isArray(estado?.integrantes) ? estado.integrantes : []), [estado]);
  const conexiones = useMemo(() => (Array.isArray(estado?.conexiones) ? estado.conexiones : []), [estado]);
  const urlMcp = estado?.url_mcp || '';

  // Guía de Anthony (conector_ia): se dispara desde Anthony › Guías o el Manual (/guia/conector_ia)
  const pasosGuia = useMemo(() => {
    const pasos = [
      {
        k: 'tarjeta',
        ref: refTarjeta,
        t: 'Acá conectás tu propia IA (Claude primero; luego ChatGPT y Gemini) en modo solo lectura para preguntarle sobre ventas, food cost, márgenes, compras y gastos con los mismos números de la app.',
      },
    ];
    if (integrantes.length > 0) {
      pasos.push({
        k: 'permisos',
        ref: refPermisos,
        t: soyDueno
          ? 'Permiso «Conectar IA»: como dueño lo tenés activo por defecto y decidís a quién del equipo habilitárselo. Si se lo sacás a alguien, sus IAs se desconectan en el acto.'
          : 'Acá ves qué integrantes tienen el permiso «Conectar IA». Solo el dueño puede activarlo o quitarlo.',
      });
    }
    if (puedeConectar) {
      pasos.push({
        k: 'conectar',
        ref: refConectar,
        t: 'Tocá «Conectar mi IA» para generar tu clave personal (se muestra una sola vez) y la dirección que pegás en Claude › Configuración › Conectores.',
      });
    }
    pasos.push({
      k: 'lista',
      ref: refLista,
      t: 'Acá ves las IAs conectadas, desde cuándo están activas y su último uso. Con «Desconectar» revocás el acceso al instante.',
    });
    return pasos;
  }, [integrantes.length, soyDueno, puedeConectar]);

  const recorrido = useRecorrido('conector_ia', pasosGuia.length, !loading && !!estado, {
    sinDatos: false,
  });
  const pasoActual = pasosGuia[recorrido.paso - 1] || null;

  const handleTogglePermiso = async (persona) => {
    if (!soyDueno || !activeBusinessId) return;
    const nuevo = !persona.puede_conectar_ia;
    if (!nuevo && persona.conexiones_activas > 0) {
      const ok = await showConfirm(
        `Si le sacás «Conectar IA» a ${persona.nombre}, sus ${persona.conexiones_activas} IA(s) conectadas se van a desconectar al instante. ¿Continuar?`,
        {
          title: 'Quitar permiso Conectar IA',
          confirmLabel: 'Sí, quitar y desconectar',
          danger: true,
        }
      );
      if (!ok) return;
    }

    setTogglingUserId(persona.user_id);
    try {
      const res = await McpAPI.cambiarPermiso(activeBusinessId, persona.user_id, nuevo);
      setSnack(
        nuevo
          ? `Permiso Conectar IA activado para ${persona.nombre}.`
          : `Permiso quitado a ${persona.nombre}${res?.conexiones_revocadas ? ` (${res.conexiones_revocadas} desconectada/s)` : ''}.`
      );
      await cargar();
    } catch (e) {
      setSnack(e?.message || 'No pudimos actualizar el permiso.');
    } finally {
      setTogglingUserId(null);
    }
  };

  const abrirModalConectar = () => {
    setCliente('claude');
    setNombreCon('');
    setCreada(null);
    setCopiadoKey('');
    setModalOpen(true);
  };

  const handleCrearConexion = async (ev) => {
    ev.preventDefault();
    if (!activeBusinessId || creando) return;
    setCreando(true);
    try {
      const res = await McpAPI.crearConexion(activeBusinessId, {
        nombre: nombreCon.trim(),
        cliente,
      });
      setCreada(res);
      await cargar();
    } catch (e) {
      setSnack(e?.message || 'No pudimos generar la conexión de IA.');
    } finally {
      setCreando(false);
    }
  };

  const handleDesconectar = async (con) => {
    if (!activeBusinessId) return;
    const ok = await showConfirm(
      `¿Desconectar «${con.nombre}» (${con.usuario_nombre})? Esa IA va a dejar de poder consultar datos de ${activeBusiness?.name || 'este negocio'} en el acto.`,
      {
        title: 'Desconectar IA',
        confirmLabel: 'Sí, desconectar',
        danger: true,
      }
    );
    if (!ok) return;

    setRevokingId(con.id);
    try {
      await McpAPI.revocarConexion(activeBusinessId, con.id);
      setSnack(`IA «${con.nombre}» desconectada.`);
      await cargar();
    } catch (e) {
      setSnack(e?.message || 'No pudimos desconectar la IA.');
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopiar = async (key, texto) => {
    const ok = await copiarTexto(texto);
    if (ok) {
      setCopiadoKey(key);
      setSnack('Copiado al portapapeles.');
      setTimeout(() => setCopiadoKey((prev) => (prev === key ? '' : prev)), 2200);
    } else {
      setSnack('No pudimos copiar automáticamente. Seleccionalo y copialo a mano.');
    }
  };

  if (!activeBusinessId) return null;

  return (
    <Box sx={{ mt: 2.5 }} ref={refTarjeta}>
      <Paper variant="outlined" sx={sxTarjeta}>
        {/* Cabecera */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          spacing={1.25}
          sx={{ px: { xs: 2, sm: 2.5 }, py: 1.75, ...sxTarjetaCabecera }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <SmartToyOutlinedIcon sx={{ color: colorIcono, fontSize: 20 }} />
            <Typography sx={sxTarjetaTitulo}>Conector de IA (Claude · MCP)</Typography>
            <Chip
              icon={<LockOutlinedIcon sx={{ fontSize: '13px !important' }} />}
              label="Solo lectura"
              size="small"
              sx={{
                fontSize: '0.68rem',
                height: 22,
                bgcolor: '#ecfdf5',
                color: '#047857',
                border: '1px solid #a7f3d0',
                fontWeight: 600,
              }}
            />
          </Stack>

          <Stack direction="row" alignItems="center" spacing={1} justifyContent={{ xs: 'space-between', sm: 'flex-end' }}>
            <Tooltip title="Ver guía en el Manual">
              <Button
                component={RouterLink}
                to="/manual/conectar-tu-ia"
                size="small"
                variant="text"
                startIcon={<HelpOutlineRoundedIcon fontSize="small" />}
                sx={{ minHeight: 44, textTransform: 'none', color: '#475569', fontWeight: 600 }}
              >
                Cómo conectarla
              </Button>
            </Tooltip>

            <Tooltip title="Actualizar">
              <span>
                <IconButton
                  onClick={cargar}
                  disabled={loading}
                  aria-label="Actualizar conector de IA"
                  sx={{ width: 44, height: 44 }}
                >
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>

            {puedeConectar && (
              <Button
                ref={refConectar}
                variant="contained"
                startIcon={<AddLinkRoundedIcon />}
                onClick={abrirModalConectar}
                sx={{
                  minHeight: 44,
                  px: 2,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                Conectar mi IA
              </Button>
            )}
          </Stack>
        </Stack>

        {/* Cuerpo */}
        <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.55 }}>
            Conectá tu propia IA (Claude primero; luego ChatGPT y Gemini) con <strong>login OAuth 2.0</strong> o clave
            personal para consultar <strong>{activeBusiness?.name || 'tu negocio'}</strong>: ventas y proyección del mes,
            artículos más vendidos, food cost, margen por rubro, compras, gastos y <strong>consultas libres sobre vistas
            seguras</strong>. Cada IA ve <strong>exactamente lo mismo que su usuario ve en la app</strong> (sin permiso
            de RRHH no ve sueldos; Staff no ve plata) y <strong>nunca modifica ni borra datos</strong>.
          </Typography>

          {loading ? (
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ py: 3 }}>
              <CircularProgress size={20} />
              <Typography variant="body2" color="text.secondary">
                Cargando permisos e IAs conectadas…
              </Typography>
            </Stack>
          ) : error ? (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={cargar} sx={{ minHeight: 44 }}>
                  Reintentar
                </Button>
              }
            >
              {error}
            </Alert>
          ) : (
            <Stack spacing={3}>
              {!puedeConectar && (
                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  Todavía no tenés activo el permiso <strong>Conectar IA</strong> en este negocio. Pedile al dueño que lo
                  habilite desde esta misma pantalla.
                </Alert>
              )}

              {/* Bloque 1: Permiso «Conectar IA» por integrante */}
              {integrantes.length > 0 && (
                <Box ref={refPermisos}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ xs: 'flex-start', sm: 'baseline' }}
                    justifyContent="space-between"
                    spacing={0.5}
                    sx={{ mb: 1.25 }}
                  >
                    <Typography variant="subtitle2" fontWeight={700} color="#0f172a">
                      Permiso «Conectar IA»
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {soyDueno
                        ? 'El dueño lo tiene activo por defecto y decide a quién del equipo habilitárselo.'
                        : 'Solo el dueño puede activar o quitar este permiso.'}
                    </Typography>
                  </Stack>

                  {esCelular ? (
                    <Stack spacing={1.25}>
                      {integrantes.map((p) => {
                        const cargandoEste = togglingUserId === p.user_id;
                        return (
                          <Paper
                            key={p.user_id}
                            variant="outlined"
                            sx={{ p: 1.5, borderRadius: 2, borderColor: '#e2e8f0' }}
                          >
                            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                                  <Typography variant="body2" fontWeight={700} noWrap>
                                    {p.nombre}
                                  </Typography>
                                  <Chip
                                    label={ETIQUETA_ROL[p.role] || p.role}
                                    size="small"
                                    sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#f1f5f9', color: '#334155' }}
                                  />
                                  {p.conexiones_activas > 0 && (
                                    <Chip
                                      label={`${p.conexiones_activas} activa${p.conexiones_activas > 1 ? 's' : ''}`}
                                      size="small"
                                      sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#e0f2fe', color: '#0369a1' }}
                                    />
                                  )}
                                </Stack>
                                <Typography variant="caption" color="text.secondary" display="block" noWrap>
                                  {p.email}
                                </Typography>
                              </Box>

                              {soyDueno ? (
                                <Switch
                                  checked={Boolean(p.puede_conectar_ia)}
                                  disabled={cargandoEste}
                                  onChange={() => handleTogglePermiso(p)}
                                  inputProps={{ 'aria-label': `Permiso Conectar IA para ${p.nombre}` }}
                                />
                              ) : (
                                <Chip
                                  label={p.puede_conectar_ia ? 'Habilitado' : 'Sin permiso'}
                                  size="small"
                                  color={p.puede_conectar_ia ? 'success' : 'default'}
                                  variant="outlined"
                                />
                              )}
                            </Stack>
                          </Paper>
                        );
                      })}
                    </Stack>
                  ) : (
                    <Box sx={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 2 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow sx={{ bgcolor: '#f8fafc' }}>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Integrante</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Rol</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>IAs activas</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>
                              Conectar IA
                            </TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {integrantes.map((p) => {
                            const cargandoEste = togglingUserId === p.user_id;
                            return (
                              <TableRow key={p.user_id} hover>
                                <TableCell>
                                  <Typography variant="body2" fontWeight={600}>
                                    {p.nombre}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    {p.email}
                                  </Typography>
                                </TableCell>
                                <TableCell>
                                  <Stack direction="row" spacing={0.75} alignItems="center">
                                    <Chip
                                      label={ETIQUETA_ROL[p.role] || p.role}
                                      size="small"
                                      sx={{ height: 22, fontSize: '0.72rem', bgcolor: '#f1f5f9', color: '#334155' }}
                                    />
                                    {p.role === 'owner' && p.permiso_explicito == null && (
                                      <Typography variant="caption" color="text.secondary">
                                        Por defecto
                                      </Typography>
                                    )}
                                  </Stack>
                                </TableCell>
                                <TableCell>
                                  {p.conexiones_activas > 0 ? (
                                    <Chip
                                      label={`${p.conexiones_activas} activa${p.conexiones_activas > 1 ? 's' : ''}`}
                                      size="small"
                                      sx={{ height: 22, fontSize: '0.72rem', bgcolor: '#e0f2fe', color: '#0369a1' }}
                                    />
                                  ) : (
                                    <Typography variant="caption" color="text.secondary">
                                      Ninguna
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell align="right">
                                  {soyDueno ? (
                                    <Switch
                                      checked={Boolean(p.puede_conectar_ia)}
                                      disabled={cargandoEste}
                                      onChange={() => handleTogglePermiso(p)}
                                      inputProps={{ 'aria-label': `Permiso Conectar IA para ${p.nombre}` }}
                                    />
                                  ) : (
                                    <Chip
                                      label={p.puede_conectar_ia ? 'Habilitado' : 'Sin permiso'}
                                      size="small"
                                      color={p.puede_conectar_ia ? 'success' : 'default'}
                                      variant="outlined"
                                    />
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </Box>
                  )}
                </Box>
              )}

              <Divider />

              {/* Bloque 2: IAs conectadas */}
              <Box ref={refLista}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{ mb: 1.25 }}
                >
                  <Typography variant="subtitle2" fontWeight={700} color="#0f172a">
                    IAs conectadas ({conexiones.length})
                  </Typography>
                  {urlMcp && !esCelular && (
                    <Tooltip title="Copiar URL del servidor MCP">
                      <Button
                        size="small"
                        variant="text"
                        endIcon={
                          copiadoKey === 'url-inline' ? (
                            <CheckRoundedIcon fontSize="small" />
                          ) : (
                            <ContentCopyRoundedIcon fontSize="small" />
                          )
                        }
                        onClick={() => handleCopiar('url-inline', urlMcp)}
                        sx={{ minHeight: 36, textTransform: 'none', color: '#475569', fontSize: '0.78rem' }}
                      >
                        {urlMcp}
                      </Button>
                    </Tooltip>
                  )}
                </Stack>

                {conexiones.length === 0 ? (
                  <Box
                    sx={{
                      p: 2.5,
                      borderRadius: 2,
                      bgcolor: '#f8fafc',
                      border: '1px dashed #cbd5e1',
                      textAlign: 'center',
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Todavía no hay ninguna IA conectada a este negocio.
                      {puedeConectar ? ' Tocá «Conectar mi IA» arriba para vincular Claude en 2 minutos.' : ''}
                    </Typography>
                  </Box>
                ) : esCelular ? (
                  <Stack spacing={1.25}>
                    {conexiones.map((c) => {
                      const puedeDesconectar = soyDueno || Number(c.user_id) === Number(user?.id);
                      return (
                        <Paper
                          key={c.id}
                          variant="outlined"
                          sx={{ p: 1.5, borderRadius: 2, borderColor: '#e2e8f0' }}
                        >
                          <Stack spacing={1}>
                            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                              <Typography variant="body2" fontWeight={700} sx={{ minWidth: 0 }} noWrap>
                                {c.nombre}
                              </Typography>
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <Chip
                                  label={c.auth_type === 'oauth' ? 'OAuth' : 'Clave'}
                                  size="small"
                                  sx={{
                                    height: 22,
                                    fontSize: '0.68rem',
                                    bgcolor: c.auth_type === 'oauth' ? '#ecfdf5' : '#f1f5f9',
                                    color: c.auth_type === 'oauth' ? '#047857' : '#475569',
                                    fontWeight: 600,
                                  }}
                                />
                                <Chip
                                  label={ETIQUETA_CLIENTE[c.cliente] || c.cliente}
                                  size="small"
                                  sx={{ height: 22, fontSize: '0.7rem', bgcolor: '#eef2ff', color: '#3730a3', fontWeight: 600 }}
                                />
                              </Stack>
                            </Stack>
                            <Typography variant="caption" color="text.secondary">
                              Usuario: <strong>{c.usuario_nombre}</strong> · Clave: <code>{c.token_prefix}</code>
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Conectada: {fmtFecha(c.created_at)} · Último uso: {fmtFecha(c.last_used_at)}
                            </Typography>
                            {puedeDesconectar && (
                              <Button
                                fullWidth
                                variant="outlined"
                                color="error"
                                size="small"
                                startIcon={<LinkOffRoundedIcon />}
                                disabled={revokingId === c.id}
                                onClick={() => handleDesconectar(c)}
                                sx={{ minHeight: 44, textTransform: 'none', fontWeight: 600, borderRadius: 2 }}
                              >
                                {revokingId === c.id ? 'Desconectando…' : 'Desconectar'}
                              </Button>
                            )}
                          </Stack>
                        </Paper>
                      );
                    })}
                  </Stack>
                ) : (
                  <Box sx={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 2 }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ bgcolor: '#f8fafc' }}>
                          <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Conexión</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Usuario</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Desde</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Último uso</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: '#475569' }}>
                            Acción
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {conexiones.map((c) => {
                          const puedeDesconectar = soyDueno || Number(c.user_id) === Number(user?.id);
                          return (
                            <TableRow key={c.id} hover>
                              <TableCell>
                                <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                                  <Typography variant="body2" fontWeight={600}>
                                    {c.nombre}
                                  </Typography>
                                  <Chip
                                    label={ETIQUETA_CLIENTE[c.cliente] || c.cliente}
                                    size="small"
                                    sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#eef2ff', color: '#3730a3', fontWeight: 600 }}
                                  />
                                  <Chip
                                    label={c.auth_type === 'oauth' ? 'OAuth' : 'Clave'}
                                    size="small"
                                    sx={{
                                      height: 20,
                                      fontSize: '0.66rem',
                                      bgcolor: c.auth_type === 'oauth' ? '#ecfdf5' : '#f1f5f9',
                                      color: c.auth_type === 'oauth' ? '#047857' : '#475569',
                                      fontWeight: 600,
                                    }}
                                  />
                                </Stack>
                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                  {c.token_prefix}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2">{c.usuario_nombre}</Typography>
                                <Typography variant="caption" color="text.secondary">
                                  {c.usuario_email}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="caption" color="text.secondary">
                                  {fmtFecha(c.created_at)}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="caption" color="text.secondary">
                                  {fmtFecha(c.last_used_at)}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">
                                {puedeDesconectar ? (
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    startIcon={<LinkOffRoundedIcon fontSize="small" />}
                                    disabled={revokingId === c.id}
                                    onClick={() => handleDesconectar(c)}
                                    sx={{ minHeight: 38, textTransform: 'none', fontWeight: 600, borderRadius: 1.5 }}
                                  >
                                    {revokingId === c.id ? 'Desconectando…' : 'Desconectar'}
                                  </Button>
                                ) : (
                                  <Typography variant="caption" color="text.secondary">
                                    —
                                  </Typography>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Box>
                )}
              </Box>
            </Stack>
          )}
        </Box>
      </Paper>

      {/* Modal: Conectar mi IA */}
      <Dialog
        open={modalOpen}
        onClose={() => !creando && setModalOpen(false)}
        fullWidth
        maxWidth="sm"
        fullScreen={esCelular}
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          {creada ? 'Listo: pegá estos datos en tu IA' : 'Conectar mi IA (solo lectura)'}
        </DialogTitle>

        {!creada ? (
          <Box component="form" onSubmit={handleCrearConexion}>
            <DialogContent dividers>
              <Stack spacing={2}>
                {urlMcp && (
                  <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#f0fdfa', border: '1px solid #99f6e4' }}>
                    <Typography variant="subtitle2" fontWeight={700} color="#0f766e" sx={{ mb: 0.5 }}>
                      Opción recomendada: conectar con tu cuenta de Lazarillo (OAuth 2.0)
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1, lineHeight: 1.5 }}>
                      En <strong>Claude › Configuración › Conectores › Agregar conector personalizado</strong> pegá solo
                      esta URL. Claude va a abrir Lazarillo para que inicies sesión, elijas tu negocio y autorices sin
                      copiar claves:
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <TextField
                        fullWidth
                        size="small"
                        value={urlMcp}
                        InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.8rem', bgcolor: '#ffffff' } }}
                      />
                      <Button
                        variant="outlined"
                        onClick={() => handleCopiar('modal-oauth-url', urlMcp)}
                        startIcon={copiadoKey === 'modal-oauth-url' ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
                        sx={{ minHeight: 44, whiteSpace: 'nowrap', textTransform: 'none' }}
                      >
                        {copiadoKey === 'modal-oauth-url' ? 'Copiada' : 'Copiar'}
                      </Button>
                    </Stack>
                  </Box>
                )}

                <Divider>
                  <Typography variant="caption" color="text.secondary">
                    O generar clave personal manual
                  </Typography>
                </Divider>

                <Typography variant="body2" color="text.secondary">
                  Si tu cliente MCP no usa OAuth, podés generar una clave personal para{' '}
                  <strong>{activeBusiness?.name || 'tu negocio'}</strong> (modo <strong>solo lectura</strong>).
                </Typography>

                <TextField
                  select
                  fullWidth
                  label="¿Qué IA vas a conectar?"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                >
                  {CLIENTES.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  fullWidth
                  label="Nombre para identificarla (opcional)"
                  placeholder="Ej.: Claude de la oficina"
                  value={nombreCon}
                  onChange={(e) => setNombreCon(e.target.value)}
                  inputProps={{ maxLength: 80 }}
                  helperText="Si lo dejás vacío, le ponemos un nombre automático con tu usuario."
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, gap: 1 }}>
              <Button
                onClick={() => setModalOpen(false)}
                disabled={creando}
                sx={{ minHeight: 44, textTransform: 'none' }}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={creando}
                sx={{ minHeight: 44, px: 2.5, textTransform: 'none', fontWeight: 700 }}
              >
                {creando ? 'Generando clave…' : 'Generar clave de conexión'}
              </Button>
            </DialogActions>
          </Box>
        ) : (
          <>
            <DialogContent dividers>
              <Stack spacing={2}>
                <Alert severity="warning" sx={{ borderRadius: 2 }}>
                  <strong>Guardá esta clave ahora:</strong> por seguridad se muestra una sola vez. Si la perdés, podés
                  desconectar esta sesión y crear otra.
                </Alert>

                <Box>
                  <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                    1. Dirección del conector MCP (URL)
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <TextField
                      fullWidth
                      size="small"
                      value={creada.url_mcp || urlMcp}
                      InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.82rem' } }}
                    />
                    <Button
                      variant="outlined"
                      onClick={() => handleCopiar('modal-url', creada.url_mcp || urlMcp)}
                      startIcon={copiadoKey === 'modal-url' ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
                      sx={{ minHeight: 44, whiteSpace: 'nowrap', textTransform: 'none' }}
                    >
                      {copiadoKey === 'modal-url' ? 'Copiada' : 'Copiar'}
                    </Button>
                  </Stack>
                </Box>

                <Box>
                  <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                    2. Clave personal (Bearer Token)
                  </Typography>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <TextField
                      fullWidth
                      size="small"
                      value={creada.token || ''}
                      InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.82rem' } }}
                    />
                    <Button
                      variant="contained"
                      onClick={() => handleCopiar('modal-token', creada.token || '')}
                      startIcon={copiadoKey === 'modal-token' ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
                      sx={{ minHeight: 44, whiteSpace: 'nowrap', textTransform: 'none' }}
                    >
                      {copiadoKey === 'modal-token' ? 'Copiada' : 'Copiar'}
                    </Button>
                  </Stack>
                </Box>

                <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.75 }}>
                    Cómo cargarlo en Claude
                  </Typography>
                  <Typography variant="body2" color="text.secondary" component="div" sx={{ lineHeight: 1.6 }}>
                    1. Abrí <strong>Claude</strong> y entrá a <strong>Configuración › Conectores</strong>.<br />
                    2. Tocá <strong>Agregar conector personalizado</strong>, poné nombre <strong>Lazarillo</strong> y
                    pegá la <strong>URL</strong> de arriba.<br />
                    3. En autenticación / encabezado poné <code>Authorization: Bearer TU_CLAVE</code> (o pegá la URL con{' '}
                    <code>?token=TU_CLAVE</code> si tu cliente no pide encabezado).<br />
                    4. Probá preguntándole: <em>«¿Cuánto vendimos este mes y cuál es la proyección de cierre?»</em>
                  </Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button
                variant="contained"
                onClick={() => setModalOpen(false)}
                sx={{ minHeight: 44, px: 3, textTransform: 'none', fontWeight: 700 }}
              >
                Listo, ya la guardé
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {recorrido.visible && pasoActual && (
        <SpotlightTour
          key={pasoActual.k}
          targetRef={pasoActual.ref}
          pose={recorrido.paso === 1 ? 'presenta' : 'senala'}
          placement="bottom"
          text={pasoActual.t}
          {...recorrido.props(recorrido.paso)}
        />
      )}

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4200}
        onClose={() => setSnack('')}
        message={snack}
      />
    </Box>
  );
}
