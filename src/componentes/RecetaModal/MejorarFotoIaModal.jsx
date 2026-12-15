// src/componentes/RecetaModal/MejorarFotoIaModal.jsx
// Etapa 2 IA por cliente: mejora fotográfica de platos en el Modal de Receta con vista previa
// Antes / Después. Si el cliente todavía no conectó su API Key de Google Gemini, muestra la vista
// previa gratis (hasta 2 pruebas) y pide conectar su cuenta en Configuración › Conexiones para guardar.
import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, Modal, Stack, TextField, Typography,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import CheckIcon from '@mui/icons-material/Check';
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
import SettingsIcon from '@mui/icons-material/Settings';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { IaAPI } from '@/servicios/apiIa';
import { useAccess } from '@/context/AccessContext';
import { PRIMARY, ON_PRIMARY } from './helpers';

const ESTILOS_FALLBACK = [
  { id: 'carta', nombre: 'Carta / Menú profesional', descripcion: 'Luz cálida de restaurante y mesa prolija.' },
  { id: 'fondo_claro', nombre: 'Fondo limpio (delivery)', descripcion: 'Fondo claro uniforme estilo PedidosYa / Rappi.' },
  { id: 'gourmet', nombre: 'Editorial / Nocturno', descripcion: 'Luz lateral elegante sobre fondo oscuro.' },
];

export default function MejorarFotoIaModal({
  fotoSrc,
  businessId,
  articuloId = null,
  nombreProducto = '',
  puedeAgregarOtra = false,
  onAplicar,
  onClose,
}) {
  const { isStaff } = useAccess();
  const [estilos, setEstilos] = useState(ESTILOS_FALLBACK);
  const [estadoIa, setEstadoIa] = useState(null);
  const [estilo, setEstilo] = useState('carta');
  const [nota, setNota] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!businessId) return;
    let vivo = true;
    IaAPI.estado(businessId).then((r) => { if (vivo && r?.ok) setEstadoIa(r); }).catch(() => {});
    IaAPI.estilosFoto(businessId).then((r) => {
      if (vivo && Array.isArray(r?.estilos) && r.estilos.length) setEstilos(r.estilos);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [businessId]);

  const funcImg = estadoIa?.funciones?.mejorar_imagen;
  const esModoPreview = estadoIa ? !estadoIa.tiene_clave : false;
  const previewFotoDisponible = Boolean(funcImg?.preview_disponible);
  const requiereConectarParaFotos = Boolean(estadoIa && !estadoIa.tiene_clave && !previewFotoDisponible);

  const generar = async () => {
    if (!businessId || !fotoSrc) return;
    setProcesando(true);
    setError(null);
    try {
      const esDataUrl = /^data:image\//i.test(String(fotoSrc));
      const r = await IaAPI.mejorarFoto(businessId, {
        articulo_id: articuloId,
        nombre_producto: nombreProducto,
        estilo,
        nota: nota.trim(),
        ...(esDataUrl ? { imageDataUrl: fotoSrc } : { imageUrl: fotoSrc }),
      });
      setResultado(r);
      // Actualizar contador local
      setEstadoIa((prev) => {
        if (!prev?.funciones?.mejorar_imagen) return prev;
        return {
          ...prev,
          funciones: {
            ...prev.funciones,
            mejorar_imagen: {
              ...prev.funciones.mejorar_imagen,
              restantes_hoy: r.es_preview ? prev.funciones.mejorar_imagen.restantes_hoy : r.restantes_hoy,
              preview_restantes: r.es_preview ? r.preview_restantes : prev.funciones.mejorar_imagen.preview_restantes,
            },
          },
        };
      });
    } catch (e) {
      setError({
        code: e?.data?.error || 'ia_error',
        message: e?.data?.message || e?.message || 'No se pudo mejorar la foto en este momento.',
      });
    } finally {
      setProcesando(false);
    }
  };

  const aplicar = async (modo) => {
    if (!resultado?.imageDataUrl || !resultado?.puede_guardar) return;
    setGuardando(true);
    try {
      await onAplicar(resultado.imageDataUrl, modo);
      onClose();
    } catch {
      setError({ code: 'save_error', message: 'No se pudo guardar la foto mejorada.' });
    } finally {
      setGuardando(false);
    }
  };

  const abrirConfigConexiones = () => {
    window.open('/configuracion?tab=conexiones', '_blank', 'noopener,noreferrer');
  };

  const chipCupo = () => {
    if (!estadoIa || !funcImg) return null;
    if (estadoIa.tiene_clave && estadoIa.activa) {
      return (
        <Chip
          size="small"
          label={`Quedan ${funcImg.restantes_hoy}/${funcImg.tope_dia} mejoras hoy`}
          sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: ON_PRIMARY, fontWeight: 700, height: 22, fontSize: 11 }}
        />
      );
    }
    if (previewFotoDisponible) {
      return (
        <Chip
          size="small"
          label={`Vista previa gratis (${funcImg.preview_restantes}/${funcImg.preview_limite})`}
          sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: ON_PRIMARY, fontWeight: 700, height: 22, fontSize: 11 }}
        />
      );
    }
    return null;
  };

  const muestraCtaConfig = !isStaff && (
    requiereConectarParaFotos ||
    resultado?.es_preview ||
    ['sin_clave_cliente', 'preview_agotado', 'ia_pausada', 'ia_clave_invalida', 'ia_cuota_google_agotada'].includes(error?.code)
  );

  return (
    <Modal open onClose={procesando || guardando ? undefined : onClose}>
      <Box sx={{
        position: 'absolute', top: '50%', left: '50%',
        transform: 'translate(-50%, -50%)',
        width: { xs: '96vw', sm: 760 },
        maxHeight: '94vh',
        bgcolor: 'background.paper',
        borderRadius: 2,
        boxShadow: 24,
        outline: 'none',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header */}
        <Box sx={{
          px: 2.25, py: 1.4, bgcolor: PRIMARY, color: ON_PRIMARY,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1,
        }}>
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <AutoAwesomeIcon fontSize="small" />
            <Typography variant="subtitle2" fontWeight={700}>
              Mejorar foto con IA{nombreProducto ? ` · ${nombreProducto}` : ''}
            </Typography>
            {chipCupo()}
          </Stack>
          <IconButton size="small" onClick={onClose} disabled={procesando || guardando} sx={{ color: 'inherit' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Body */}
        <Stack spacing={2} sx={{ p: { xs: 1.75, sm: 2.25 }, overflowY: 'auto' }}>
          {/* Comparador Antes / Después */}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <Box sx={{ flex: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: '#0f172a' }}>
              <Box sx={{ px: 1.25, py: 0.6, bgcolor: 'rgba(255,255,255,0.08)', color: '#e2e8f0', fontSize: 11.5, fontWeight: 700 }}>
                ANTES (Original)
              </Box>
              <Box sx={{ height: { xs: 200, sm: 260 }, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 1 }}>
                <img src={fotoSrc} alt="Foto original" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
              </Box>
            </Box>

            <Box sx={{ flex: 1, border: '1px solid', borderColor: resultado ? PRIMARY : 'divider', borderRadius: 1.5, overflow: 'hidden', bgcolor: '#0f172a' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 1.25, py: 0.6, bgcolor: resultado ? `${PRIMARY}33` : 'rgba(255,255,255,0.08)', color: '#fff' }}>
                <Typography sx={{ fontSize: 11.5, fontWeight: 700 }}>DESPUÉS (IA · Google Gemini)</Typography>
                {resultado?.es_preview && (
                  <Chip size="small" label="Vista previa" sx={{ height: 18, fontSize: 10, bgcolor: '#f59e0b', color: '#fff', fontWeight: 700 }} />
                )}
              </Stack>
              <Box sx={{ height: { xs: 200, sm: 260 }, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 1, position: 'relative' }}>
                {procesando ? (
                  <Stack alignItems="center" spacing={1.25} sx={{ color: '#e2e8f0', textAlign: 'center', px: 2 }}>
                    <CircularProgress size={30} sx={{ color: '#fff' }} />
                    <Typography sx={{ fontSize: 12.5 }}>Mejorando luz, fondo y presentación…</Typography>
                    <Typography sx={{ fontSize: 11, color: '#94a3b8' }}>Mantiene tu plato real sin inventar ingredientes</Typography>
                  </Stack>
                ) : resultado?.imageDataUrl ? (
                  <img
                    src={resultado.imageDataUrl}
                    alt="Foto mejorada con IA"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <Stack alignItems="center" spacing={0.75} sx={{ color: '#94a3b8', textAlign: 'center', px: 2 }}>
                    <AutoAwesomeIcon sx={{ fontSize: 32, opacity: 0.6 }} />
                    <Typography sx={{ fontSize: 12.5 }}>
                      Elegí un estilo y tocá <strong>Generar vista previa</strong>
                    </Typography>
                  </Stack>
                )}
              </Box>
            </Box>
          </Stack>

          {/* Selector de estilo */}
          <Box>
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary', mb: 0.75 }}>
              ESTILO FOTOGRÁFICO
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {estilos.map((e) => {
                const sel = estilo === e.id;
                return (
                  <Button
                    key={e.id}
                    size="small"
                    variant={sel ? 'contained' : 'outlined'}
                    disabled={procesando || guardando}
                    onClick={() => setEstilo(e.id)}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 700,
                      borderRadius: 2,
                      ...(sel
                        ? { bgcolor: PRIMARY, color: ON_PRIMARY, '&:hover': { bgcolor: PRIMARY, filter: 'brightness(0.92)' } }
                        : { borderColor: 'divider', color: 'text.primary' }),
                    }}
                  >
                    {e.nombre}
                  </Button>
                );
              })}
            </Stack>
            <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mt: 0.5 }}>
              {estilos.find((x) => x.id === estilo)?.descripcion || ''}
            </Typography>
          </Box>

          <TextField
            size="small"
            fullWidth
            label="Indicación opcional (ej. sacar la mano del borde, luz más cálida)"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            disabled={procesando || guardando}
            inputProps={{ maxLength: 180 }}
          />

          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error.message}
            </Alert>
          )}

          {resultado?.es_preview && (
            <Alert severity="info">
              <strong>Esta es una vista previa gratis.</strong> Para aplicar y guardar fotos mejoradas en tus recetas,{' '}
              {isStaff
                ? 'un dueño o administrador tiene que conectar la cuenta de Google Gemini del negocio.'
                : 'conectá tu cuenta de Google Gemini en Configuración › Conexiones (1 sola cuenta con tu Gmail, sin abono fijo mensual: solo pagás lo que usás).'}
            </Alert>
          )}

          {!resultado && esModoPreview && !error && (
            requiereConectarParaFotos ? (
              <Alert severity="info" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
                <Typography sx={{ fontWeight: 700, fontSize: 13, mb: 0.4 }}>
                  Activá la mejora de fotos con tu cuenta de Google Gemini
                </Typography>
                <Typography sx={{ fontSize: 12.5, lineHeight: 1.45 }}>
                  Google exige facturación activa para editar imágenes. Es <strong>pago por uso directo en Google</strong> (~USD 0,035 por foto, sin abono fijo mensual ni recargo de Lazarillo) y vos fijás el tope diario en <strong>Configuración › Conexiones</strong>.
                </Typography>
                {isStaff && (
                  <Typography sx={{ fontSize: 12, mt: 0.5, color: 'text.secondary' }}>
                    Pedile al dueño o administrador que conecte Google Gemini en Configuración › Conexiones.
                  </Typography>
                )}
              </Alert>
            ) : (
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                Podés probar la vista previa gratis antes de conectar tu cuenta de Google Gemini ({funcImg?.preview_restantes ?? 0} pruebas disponibles).
              </Typography>
            )
          )}
        </Stack>

        {/* Footer */}
        <Stack
          direction={{ xs: 'column-reverse', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          spacing={1}
          sx={{ px: 2.25, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}
        >
          <Button size="small" color="inherit" onClick={onClose} disabled={procesando || guardando} sx={{ textTransform: 'none' }}>
            Cerrar
          </Button>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            {requiereConectarParaFotos && !isStaff && (
              <Button
                component="a"
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                size="small"
                variant="outlined"
                endIcon={<OpenInNewIcon sx={{ fontSize: 15 }} />}
                sx={{ textTransform: 'none', fontWeight: 700, minHeight: { xs: 44, sm: 36 }, borderColor: PRIMARY, color: PRIMARY }}
              >
                Abrir Google AI Studio
              </Button>
            )}

            {muestraCtaConfig && (
              <Button
                size="small"
                variant={requiereConectarParaFotos ? 'contained' : 'outlined'}
                startIcon={<SettingsIcon />}
                onClick={abrirConfigConexiones}
                sx={{
                  textTransform: 'none', fontWeight: 700, minHeight: { xs: 44, sm: 36 },
                  ...(requiereConectarParaFotos
                    ? { bgcolor: PRIMARY, color: ON_PRIMARY, '&:hover': { bgcolor: PRIMARY, filter: 'brightness(0.92)' } }
                    : { borderColor: PRIMARY, color: PRIMARY }),
                }}
              >
                Conectar Google Gemini
              </Button>
            )}

            {!requiereConectarParaFotos && (
              <Button
                size="small"
                variant={resultado?.puede_guardar ? 'outlined' : 'contained'}
                startIcon={procesando ? <CircularProgress size={14} color="inherit" /> : <AutoAwesomeIcon />}
                onClick={generar}
                disabled={procesando || guardando}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  minHeight: { xs: 44, sm: 36 },
                  ...(resultado?.puede_guardar
                    ? { borderColor: PRIMARY, color: PRIMARY }
                    : { bgcolor: PRIMARY, color: ON_PRIMARY, '&:hover': { bgcolor: PRIMARY, filter: 'brightness(0.92)' } }),
                }}
              >
                {procesando ? 'Mejorando…' : resultado ? 'Probar otra vez' : 'Generar vista previa'}
              </Button>
            )}

            {resultado?.puede_guardar && puedeAgregarOtra && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddPhotoAlternateIcon />}
                onClick={() => aplicar('agregar')}
                disabled={procesando || guardando}
                sx={{ textTransform: 'none', fontWeight: 700, borderColor: PRIMARY, color: PRIMARY }}
              >
                Sumar como foto nueva
              </Button>
            )}

            {resultado?.puede_guardar && (
              <Button
                size="small"
                variant="contained"
                startIcon={guardando ? <CircularProgress size={14} color="inherit" /> : <CheckIcon />}
                onClick={() => aplicar('reemplazar')}
                disabled={procesando || guardando}
                sx={{
                  textTransform: 'none', fontWeight: 700,
                  bgcolor: PRIMARY, color: ON_PRIMARY, '&:hover': { bgcolor: PRIMARY, filter: 'brightness(0.92)' },
                }}
              >
                {guardando ? 'Guardando…' : 'Aplicar y guardar'}
              </Button>
            )}
          </Stack>
        </Stack>
      </Box>
    </Modal>
  );
}
