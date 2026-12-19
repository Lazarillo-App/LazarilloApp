// src/paginas/McpAutorizar.jsx
//
// Pantalla de autorización OAuth 2.0 / 2.1 estándar de MCP (#244):
// Cuando el usuario conecta Lazarillo desde Claude (o ChatGPT/Gemini), el servidor MCP
// redirige acá con los parámetros PKCE OAuth. Si no hay sesión activa, permite iniciar sesión
// en el lugar; luego muestra los negocios del usuario, exige permiso «Conectar IA», explica
// qué áreas en modo solo lectura va a ver la IA y devuelve el authorization_code al cliente.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Radio,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import { useLocation } from 'react-router-dom';
import LOGO from '@/assets/brand/logo.png';
import { AuthAPI } from '@/servicios/apiAuth';
import { McpAPI } from '@/servicios/apiMcp';
import { cargarFuentes } from '@/componentes/ui/temaDiego';

const ETIQUETA_ROL = {
  owner: 'Dueño',
  admin: 'Admin',
  staff: 'Staff',
};

const ETIQUETAS_AREAS = [
  { key: 'ventas', label: 'Ventas y proyección' },
  { key: 'recetas_y_food_cost', label: 'Recetas y food cost' },
  { key: 'compras', label: 'Compras por proveedor' },
  { key: 'gastos_y_resultados', label: 'Gastos y resultados' },
  { key: 'rrhh_y_sueldos', label: 'RRHH y sueldos' },
];

function tieneTokenLocal() {
  try {
    return Boolean(localStorage.getItem('token') || localStorage.getItem('access_token'));
  } catch {
    return false;
  }
}

export default function McpAutorizar() {
  const location = useLocation();
  const params = useMemo(() => {
    const sp = new URLSearchParams(location.search || '');
    return {
      client_id: sp.get('client_id') || '',
      redirect_uri: sp.get('redirect_uri') || '',
      response_type: sp.get('response_type') || 'code',
      scope: sp.get('scope') || 'mcp:read offline_access',
      state: sp.get('state') || '',
      code_challenge: sp.get('code_challenge') || '',
      code_challenge_method: sp.get('code_challenge_method') || 'S256',
    };
  }, [location.search]);

  const [logueado, setLogueado] = useState(tieneTokenLocal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [contexto, setContexto] = useState(null);
  const [selectedBizId, setSelectedBizId] = useState(null);
  const [aprobando, setAprobando] = useState(false);

  useEffect(() => {
    cargarFuentes();
  }, []);

  const cargarContexto = useCallback(async () => {
    if (!logueado) return;
    setLoading(true);
    setError('');
    try {
      const res = await McpAPI.oauthContexto(location.search);
      setContexto(res);
      const habilitados = (res?.negocios || []).filter((n) => n.puede_conectar_ia);
      setSelectedBizId((prev) => {
        if (prev && habilitados.some((n) => n.id === prev)) return prev;
        return habilitados[0]?.id ?? null;
      });
    } catch (e) {
      if (e?.status === 401) {
        setLogueado(false);
        return;
      }
      setError(e?.data?.message || e?.message || 'La solicitud de autorización no es válida o venció.');
    } finally {
      setLoading(false);
    }
  }, [logueado, location.search]);

  useEffect(() => {
    cargarContexto();
  }, [cargarContexto]);

  const handleLogin = async (ev) => {
    ev.preventDefault();
    setLoginErr('');
    if (!email.trim() || !password) {
      setLoginErr('Completá tu email y contraseña de Lazarillo.');
      return;
    }
    setLoginBusy(true);
    try {
      await AuthAPI.login(email.trim(), password);
      setPassword('');
      setLogueado(true);
    } catch (e) {
      setLoginErr(e?.message || 'Email o contraseña incorrectos.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAutorizar = async () => {
    if (!selectedBizId || aprobando) return;
    setAprobando(true);
    setError('');
    try {
      const res = await McpAPI.oauthAprobar({
        ...params,
        business_id: selectedBizId,
      });
      if (!res?.redirect_url) {
        throw new Error('No pudimos completar la redirección de autorización.');
      }
      window.location.assign(res.redirect_url);
    } catch (e) {
      setError(e?.data?.message || e?.message || 'No pudimos autorizar la conexión.');
      setAprobando(false);
    }
  };

  const handleCancelar = () => {
    if (params.redirect_uri) {
      try {
        const u = new URL(params.redirect_uri);
        u.searchParams.set('error', 'access_denied');
        if (params.state) u.searchParams.set('state', params.state);
        window.location.assign(u.toString());
        return;
      } catch {
        // Fallback abajo
      }
    }
    window.location.assign('/equipo');
  };

  const negocios = Array.isArray(contexto?.negocios) ? contexto.negocios : [];
  const habilitados = negocios.filter((n) => n.puede_conectar_ia);
  const negocioElegido = habilitados.find((n) => n.id === selectedBizId) || null;
  const appNombre = contexto?.client?.nombre || 'Tu asistente de IA';

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#f1f5f9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: { xs: 1.5, sm: 3 },
      }}
    >
      <Paper
        elevation={0}
        variant="outlined"
        sx={{
          width: '100%',
          maxWidth: 520,
          borderRadius: 3,
          borderColor: '#cbd5e1',
          overflow: 'hidden',
          bgcolor: '#ffffff',
        }}
      >
        {/* Cabecera */}
        <Box sx={{ bgcolor: '#15213E', color: '#ffffff', px: { xs: 2.5, sm: 3 }, py: 2.5 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5}>
            <Stack direction="row" alignItems="center" spacing={1.25}>
              <Box component="img" src={LOGO} alt="Lazarillo" sx={{ height: 28, width: 'auto' }} />
              <Typography variant="subtitle1" fontWeight={800} sx={{ letterSpacing: '-0.01em' }}>
                Conector de IA
              </Typography>
            </Stack>
            <Chip
              icon={<LockOutlinedIcon sx={{ fontSize: '14px !important', color: '#a7f3d0 !important' }} />}
              label="Solo lectura"
              size="small"
              sx={{
                bgcolor: 'rgba(16, 185, 129, 0.16)',
                color: '#d1fae5',
                border: '1px solid rgba(167, 243, 208, 0.35)',
                fontWeight: 700,
              }}
            />
          </Stack>
        </Box>

        <Box sx={{ p: { xs: 2.25, sm: 3 } }}>
          {!params.client_id || !params.redirect_uri ? (
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
              Esta página se abre automáticamente cuando conectás <strong>Lazarillo</strong> desde Claude u otra IA
              compatible con MCP. Si querés administrar tus IAs, entrá a <strong>Mi equipo</strong>.
            </Alert>
          ) : !logueado ? (
            <Box component="form" onSubmit={handleLogin}>
              <Stack spacing={2}>
                <Typography variant="h6" fontWeight={800} color="#0f172a">
                  Iniciá sesión en Lazarillo
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Entrá con tu usuario de Lazarillo para elegir qué negocio querés conectar en modo{' '}
                  <strong>solo lectura</strong>.
                </Typography>

                {loginErr && (
                  <Alert severity="error" sx={{ borderRadius: 2 }}>
                    {loginErr}
                  </Alert>
                )}

                <TextField
                  fullWidth
                  type="email"
                  label="Email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loginBusy}
                />
                <TextField
                  fullWidth
                  type="password"
                  label="Contraseña"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loginBusy}
                />

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ pt: 0.5 }}>
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={handleCancelar}
                    disabled={loginBusy}
                    fullWidth
                    sx={{ minHeight: 44, textTransform: 'none', fontWeight: 600, borderRadius: 2 }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={loginBusy}
                    fullWidth
                    sx={{ minHeight: 44, textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                  >
                    {loginBusy ? 'Ingresando…' : 'Continuar'}
                  </Button>
                </Stack>
              </Stack>
            </Box>
          ) : loading ? (
            <Stack alignItems="center" spacing={1.5} sx={{ py: 5 }}>
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary">
                Verificando tus negocios y permisos…
              </Typography>
            </Stack>
          ) : error && !contexto ? (
            <Stack spacing={2}>
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {error}
              </Alert>
              <Button
                variant="outlined"
                onClick={handleCancelar}
                sx={{ minHeight: 44, textTransform: 'none', fontWeight: 600, borderRadius: 2 }}
              >
                Volver
              </Button>
            </Stack>
          ) : (
            <Stack spacing={2.25}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <SmartToyOutlinedIcon sx={{ color: '#0f766e', fontSize: 28 }} />
                <Box>
                  <Typography variant="h6" fontWeight={800} color="#0f172a" sx={{ lineHeight: 1.25 }}>
                    {appNombre} quiere conectarse a tu negocio
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Acceso estrictamente de solo lectura · Podés desconectarla cuando quieras desde Mi equipo.
                  </Typography>
                </Box>
              </Stack>

              {error && (
                <Alert severity="error" sx={{ borderRadius: 2 }}>
                  {error}
                </Alert>
              )}

              <Divider />

              {negocios.length === 0 ? (
                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  Tu cuenta no tiene negocios activos disponibles para conectar.
                </Alert>
              ) : (
                <Stack spacing={1.25}>
                  <Typography variant="subtitle2" fontWeight={700} color="#0f172a">
                    Elegí el negocio para conectar
                  </Typography>

                  {negocios.map((n) => {
                    const seleccionado = n.id === selectedBizId;
                    const ok = Boolean(n.puede_conectar_ia);
                    return (
                      <Paper
                        key={n.id}
                        variant="outlined"
                        onClick={() => ok && setSelectedBizId(n.id)}
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          cursor: ok ? 'pointer' : 'not-allowed',
                          opacity: ok ? 1 : 0.65,
                          borderColor: seleccionado ? '#0f766e' : '#e2e8f0',
                          bgcolor: seleccionado ? '#f0fdfa' : '#ffffff',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <Stack direction="row" alignItems="flex-start" spacing={1}>
                          {ok ? (
                            <Radio
                              checked={seleccionado}
                              onChange={() => setSelectedBizId(n.id)}
                              size="small"
                              sx={{ p: 0.5, mt: -0.25 }}
                            />
                          ) : (
                            <BlockRoundedIcon sx={{ fontSize: 20, color: '#94a3b8', mt: 0.25 }} />
                          )}
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                              <Typography variant="body2" fontWeight={700} color="#0f172a">
                                {n.nombre}
                              </Typography>
                              <Chip
                                label={ETIQUETA_ROL[n.rol] || n.rol}
                                size="small"
                                sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#f1f5f9', color: '#334155' }}
                              />
                            </Stack>
                            {!ok ? (
                              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35 }}>
                                Sin permiso «Conectar IA». Pedile al dueño que lo active en Mi equipo.
                              </Typography>
                            ) : (
                              n.areas_habilitadas && (
                                <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                                  {ETIQUETAS_AREAS.filter((a) => n.areas_habilitadas[a.key]).map((a) => (
                                    <Chip
                                      key={a.key}
                                      icon={<CheckCircleOutlineRoundedIcon sx={{ fontSize: '13px !important' }} />}
                                      label={a.label}
                                      size="small"
                                      sx={{
                                        height: 22,
                                        fontSize: '0.68rem',
                                        bgcolor: '#ecfdf5',
                                        color: '#065f46',
                                      }}
                                    />
                                  ))}
                                </Stack>
                              )
                            )}
                          </Box>
                        </Stack>
                      </Paper>
                    );
                  })}
                </Stack>
              )}

              {negocioElegido && (
                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  <strong>{appNombre}</strong> podrá consultar únicamente los datos de{' '}
                  <strong>{negocioElegido.nombre}</strong> que tu usuario ve en Lazarillo (nunca modifica ni borra datos
                  y nunca ve negocios de otros clientes).
                </Alert>
              )}

              {habilitados.length === 0 && negocios.length > 0 && (
                <Alert severity="warning" sx={{ borderRadius: 2 }}>
                  Todavía no tenés activo el permiso <strong>Conectar IA</strong> en ninguno de tus negocios. Pedile al
                  dueño que lo habilite en <strong>Mi equipo</strong>.
                </Alert>
              )}

              <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.25} sx={{ pt: 0.5 }}>
                <Button
                  variant="outlined"
                  onClick={handleCancelar}
                  disabled={aprobando}
                  fullWidth
                  sx={{ minHeight: 44, textTransform: 'none', fontWeight: 600, borderRadius: 2 }}
                >
                  Cancelar
                </Button>
                <Button
                  variant="contained"
                  onClick={handleAutorizar}
                  disabled={!negocioElegido || aprobando}
                  fullWidth
                  sx={{ minHeight: 44, textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                >
                  {aprobando ? 'Autorizando…' : 'Autorizar acceso (solo lectura)'}
                </Button>
              </Stack>
            </Stack>
          )}
        </Box>
      </Paper>
    </Box>
  );
}
