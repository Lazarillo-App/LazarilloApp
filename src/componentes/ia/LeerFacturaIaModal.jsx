// src/componentes/ia/LeerFacturaIaModal.jsx
// Etapa 3 IA por cliente (Google Gemini BYOK): sube una foto o PDF de una factura/ticket,
// extrae los datos estructurados con IA y precarga el formulario de Carga de Factura.
// - Con API Key propia: habilita «Precargar en la factura» (el usuario revisa y guarda).
// - Sin API Key propia: muestra vista previa gratis (hasta 2 pruebas) y ofrece conectar Google Gemini.
import { useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, Modal, Stack, TextField, Typography,
} from '@mui/material';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import SettingsIcon from '@mui/icons-material/Settings';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { IaAPI } from '@/servicios/apiIa';
import { useBusiness } from '@/context/BusinessContext';

const NAVY = '#15213E';
const CELESTE = '#5BC2EA';
const MAX_PDF_BYTES = 10 * 1024 * 1024;

function fmtArs(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return `$ ${Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function leerArchivoComoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

// Comprime imágenes muy pesadas manteniendo alta nitidez para texto chico de facturas (máx 1800px).
async function prepararArchivoFactura(file) {
  if (!file) throw new Error('Elegí una foto o un PDF.');
  const mime = String(file.type || '').toLowerCase();
  if (mime === 'application/pdf' || file.name?.toLowerCase().endsWith('.pdf')) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('El PDF supera el límite de 10 MB.');
    }
    const dataUrl = await leerArchivoComoDataUrl(file);
    return {
      dataUrl,
      nombre: file.name || 'factura.pdf',
      esPdf: true,
      previewUrl: null,
    };
  }

  if (!mime.startsWith('image/')) {
    throw new Error('Formato no soportado. Subí una foto (JPG, PNG, WebP) o un PDF.');
  }

  const rawDataUrl = await leerArchivoComoDataUrl(file);
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
    el.src = rawDataUrl;
  });

  const maxLado = 1800;
  let { width, height } = img;
  if (width > maxLado || height > maxLado) {
    const esc = maxLado / Math.max(width, height);
    width = Math.round(width * esc);
    height = Math.round(height * esc);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
  return {
    dataUrl,
    nombre: file.name || 'factura.jpg',
    esPdf: false,
    previewUrl: dataUrl,
  };
}

export default function LeerFacturaIaModal({
  businessId: businessIdProp = null,
  onAplicar,
  onClose,
}) {
  const { activeBusinessId } = useBusiness();
  const businessId = businessIdProp || activeBusinessId;

  const inputArchivoRef = useRef(null);
  const inputCamaraRef = useRef(null);

  const [estadoIa, setEstadoIa] = useState(null);
  const [archivo, setArchivo] = useState(null);
  const [nota, setNota] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!businessId) return;
    let vivo = true;
    IaAPI.estado(businessId)
      .then((r) => { if (vivo && r?.ok) setEstadoIa(r); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [businessId]);

  const funcFact = estadoIa?.funciones?.leer_factura;
  const esModoPreview = estadoIa ? !estadoIa.tiene_clave : false;
  const previewFacturaDisponible = Boolean(funcFact?.preview_disponible);

  const onSeleccionarArchivo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setResultado(null);
    try {
      const prep = await prepararArchivoFactura(file);
      setArchivo(prep);
    } catch (err) {
      setError({ code: 'archivo', message: err.message || 'No se pudo cargar el archivo.' });
    }
  };

  const analizar = async () => {
    if (!businessId || !archivo?.dataUrl) return;
    setLeyendo(true);
    setError(null);
    try {
      const r = await IaAPI.leerFactura(businessId, {
        fileDataUrl: archivo.dataUrl,
        nota: nota.trim(),
      });
      setResultado(r);
      setEstadoIa((prev) => {
        if (!prev?.funciones?.leer_factura) return prev;
        return {
          ...prev,
          funciones: {
            ...prev.funciones,
            leer_factura: {
              ...prev.funciones.leer_factura,
              restantes_hoy: r.es_preview ? prev.funciones.leer_factura.restantes_hoy : r.restantes_hoy,
              preview_restantes: r.es_preview ? r.preview_restantes : prev.funciones.leer_factura.preview_restantes,
            },
          },
        };
      });
    } catch (e) {
      setError({
        code: e?.data?.error || 'ia_error',
        message: e?.data?.message || e?.message || 'No se pudo leer la factura con IA.',
      });
    } finally {
      setLeyendo(false);
    }
  };

  const abrirConfigConexiones = () => {
    window.open('/configuracion?tab=conexiones', '_blank', 'noopener,noreferrer');
  };

  const chipCupo = () => {
    if (!estadoIa || !funcFact) return null;
    if (estadoIa.tiene_clave && estadoIa.activa) {
      return (
        <Chip
          size="small"
          label={`Quedan ${funcFact.restantes_hoy}/${funcFact.tope_dia} lecturas hoy`}
          sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#fff', fontWeight: 700, height: 24, fontSize: 11.5 }}
        />
      );
    }
    if (!estadoIa.tiene_clave && funcFact.preview_disponible) {
      return (
        <Chip
          size="small"
          label={`Vista previa gratis (${funcFact.preview_restantes}/2)`}
          sx={{ bgcolor: 'rgba(91,194,234,0.28)', color: '#fff', fontWeight: 700, height: 24, fontSize: 11.5 }}
        />
      );
    }
    return null;
  };

  const f = resultado?.factura || null;
  const requiereConfig = ['sin_clave_cliente', 'preview_agotado', 'ia_pausada', 'ia_clave_invalida'].includes(error?.code);

  return (
    <Modal open onClose={leyendo ? undefined : onClose} onClick={(e) => e.stopPropagation()} sx={{ zIndex: 1450 }}>
      <Box
        onClick={(e) => e.stopPropagation()}
        sx={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: { xs: 'calc(100vw - 20px)', sm: 680 },
          maxWidth: '96vw',
          maxHeight: '92vh',
          bgcolor: '#fff',
          borderRadius: 3,
          boxShadow: '0 24px 64px rgba(15,23,42,.35)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Encabezado */}
        <Box
          sx={{
            bgcolor: NAVY,
            color: '#fff',
            px: { xs: 2, sm: 2.5 },
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            flexWrap: 'wrap',
          }}
        >
          <AutoAwesomeIcon sx={{ color: CELESTE, fontSize: 22 }} />
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>
              Leer factura con IA
            </Typography>
            <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,0.78)' }}>
              Subí una foto o PDF y precargamos proveedor, comprobante y renglones
            </Typography>
          </Box>
          {chipCupo()}
          <IconButton
            aria-label="Cerrar"
            onClick={onClose}
            disabled={leyendo}
            sx={{ color: '#fff', minWidth: 44, minHeight: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </Box>

        {/* Cuerpo scrolleable */}
        <Box sx={{ p: { xs: 2, sm: 2.5 }, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {esModoPreview && previewFacturaDisponible && (
            <Alert severity="info" sx={{ py: 0.5, fontSize: 12.5 }}>
              <b>Modo vista previa:</b> podés probar cómo la IA lee tu factura gratis (hasta 2 pruebas). Para precargarla en el gasto, conectá tu cuenta de Google Gemini en <b>Configuración › Conexiones</b>.
            </Alert>
          )}
          {esModoPreview && !previewFacturaDisponible && (
            <Alert
              severity="info"
              sx={{ py: 0.75, fontSize: 12.5 }}
              action={(
                <Button size="small" onClick={abrirConfigConexiones} sx={{ textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  Ir a Conexiones
                </Button>
              )}
            >
              Para leer facturas con IA y precargar el gasto automáticamente, conectá tu cuenta de Google Gemini en <b>Configuración › Conexiones</b>.
            </Alert>
          )}

          {/* Selector de archivo / cámara */}
          <input
            ref={inputArchivoRef}
            type="file"
            accept="image/*,application/pdf"
            hidden
            onChange={onSeleccionarArchivo}
          />
          <input
            ref={inputCamaraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={onSeleccionarArchivo}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
            <Button
              variant="outlined"
              startIcon={<UploadFileIcon />}
              onClick={() => inputArchivoRef.current?.click()}
              disabled={leyendo}
              fullWidth
              sx={{ minHeight: 44, fontWeight: 700, borderRadius: 2, textTransform: 'none' }}
            >
              {archivo ? 'Cambiar foto o PDF' : 'Subir foto o PDF'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<PhotoCameraIcon />}
              onClick={() => inputCamaraRef.current?.click()}
              disabled={leyendo}
              fullWidth
              sx={{ minHeight: 44, fontWeight: 700, borderRadius: 2, textTransform: 'none' }}
            >
              Sacar foto ahora
            </Button>
          </Stack>

          {archivo && (
            <Box
              sx={{
                border: '1px solid #e2e8f0',
                borderRadius: 2,
                p: 1.5,
                bgcolor: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                flexWrap: 'wrap',
              }}
            >
              {archivo.previewUrl ? (
                <Box
                  component="img"
                  src={archivo.previewUrl}
                  alt="Vista previa de factura"
                  sx={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 1.5, border: '1px solid #cbd5e1', flexShrink: 0 }}
                />
              ) : (
                <Box
                  sx={{
                    width: 64, height: 64, borderRadius: 1.5, bgcolor: '#fee2e2', color: '#991b1b',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13, flexShrink: 0,
                  }}
                >
                  PDF
                </Box>
              )}
              <Box sx={{ flex: 1, minWidth: 160 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: NAVY, wordBreak: 'break-word' }}>
                  {archivo.nombre}
                </Typography>
                <Typography sx={{ fontSize: 12, color: '#64748b' }}>
                  {archivo.esPdf ? 'Documento PDF listo para analizar' : 'Imagen optimizada y lista para analizar'}
                </Typography>
              </Box>
            </Box>
          )}

          <TextField
            size="small"
            label="Indicación opcional para la IA"
            placeholder="Ej.: Es Factura A, ignorá el remito de arriba"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            disabled={leyendo}
            inputProps={{ maxLength: 180 }}
            fullWidth
          />

          <Button
            variant="contained"
            startIcon={leyendo ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeIcon />}
            onClick={analizar}
            disabled={!archivo || leyendo}
            sx={{
              minHeight: 46,
              bgcolor: NAVY,
              '&:hover': { bgcolor: '#22335c' },
              fontWeight: 700,
              borderRadius: 2,
              textTransform: 'none',
              fontSize: 14.5,
            }}
          >
            {leyendo ? 'Leyendo comprobante con Google Gemini…' : 'Leer datos de la factura'}
          </Button>

          {error && (
            <Alert
              severity="error"
              action={
                requiereConfig ? (
                  <Button
                    color="inherit"
                    size="small"
                    startIcon={<SettingsIcon />}
                    onClick={abrirConfigConexiones}
                    sx={{ minHeight: 36, fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap' }}
                  >
                    Configurar IA
                  </Button>
                ) : null
              }
            >
              {error.message}
            </Alert>
          )}

          {/* Resultado estructurado */}
          {f && (
            <Box sx={{ border: '1px solid #cbd5e1', borderRadius: 2.5, p: { xs: 1.5, sm: 2 }, bgcolor: '#fff' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1.25}>
                <Typography sx={{ fontWeight: 800, fontSize: 14.5, color: NAVY }}>
                  Datos detectados
                </Typography>
                <Chip
                  size="small"
                  color={resultado.puede_aplicar ? 'success' : 'info'}
                  label={resultado.puede_aplicar ? 'Listo para precargar' : 'Solo vista previa'}
                  sx={{ fontWeight: 700 }}
                />
              </Stack>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 1,
                  p: 1.25,
                  bgcolor: '#f8fafc',
                  borderRadius: 2,
                  fontSize: 13,
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Proveedor
                  </Typography>
                  <Typography sx={{ fontWeight: 700, color: NAVY }}>
                    {f.proveedor_match?.nombre || f.proveedor?.nombre || f.proveedor?.razon_social || 'Sin detectar'}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: '#475569' }}>
                    {f.proveedor?.cuit ? `CUIT ${f.proveedor.cuit}` : 'Sin CUIT'}
                    {f.proveedor_match ? ' · Coincide con tu maestro' : ' · Nuevo o a elegir'}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Comprobante
                  </Typography>
                  <Typography sx={{ fontWeight: 700, color: NAVY }}>
                    {[f.comprobante?.tipo, f.comprobante?.prefijo && f.comprobante?.numero ? `${f.comprobante.prefijo}-${f.comprobante.numero}` : ''].filter(Boolean).join(' ') || 'Sin detectar'}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: '#475569' }}>
                    Fecha: {f.comprobante?.fecha || '—'} · Total: <b>{fmtArs(f.total)}</b> {f.comprobante?.moneda === 'USD' ? '(USD)' : ''}
                  </Typography>
                </Box>
              </Box>

              {f.renglones?.length > 0 && (
                <Box sx={{ mt: 1.5 }}>
                  <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', mb: 0.75 }}>
                    Renglones ({f.renglones.length})
                  </Typography>
                  <Stack spacing={0.75}>
                    {f.renglones.map((r, ix) => (
                      <Box
                        key={ix}
                        sx={{
                          border: '1px solid #e2e8f0',
                          borderRadius: 1.5,
                          p: 1,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 1,
                          flexWrap: 'wrap',
                        }}
                      >
                        <Box sx={{ flex: 1, minWidth: 160 }}>
                          <Typography sx={{ fontSize: 13, fontWeight: 700, color: NAVY }}>
                            {r.descripcion}
                          </Typography>
                          <Typography sx={{ fontSize: 11.5, color: '#64748b' }}>
                            Cant.: {r.cantidad}{r.unidad ? ` ${r.unidad}` : ''} · Unit.: {fmtArs(r.precio_unitario)} · IVA {r.alicuota_iva}%
                          </Typography>
                          {r.insumo_sugerido && (
                            <Typography sx={{ fontSize: 11.5, color: '#0f766e', fontWeight: 600 }}>
                              Insumo sugerido: {r.insumo_sugerido.nombre}
                            </Typography>
                          )}
                        </Box>
                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: NAVY, whiteSpace: 'nowrap' }}>
                          {fmtArs(r.neto)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              )}

              {(f.percepciones?.length > 0 || f.impuestos_internos > 0) && (
                <Box sx={{ mt: 1.25, fontSize: 12.5, color: '#475569' }}>
                  {f.percepciones?.map((p, ix) => (
                    <div key={ix}>{p.tipo}: <b>{fmtArs(p.importe)}</b></div>
                  ))}
                  {f.impuestos_internos > 0 && (
                    <div>Impuestos internos: <b>{fmtArs(f.impuestos_internos)}</b></div>
                  )}
                </Box>
              )}

              {resultado.advertencias?.length > 0 && (
                <Alert icon={<WarningAmberIcon fontSize="inherit" />} severity="warning" sx={{ mt: 1.5, fontSize: 12.5 }}>
                  {resultado.advertencias.map((a, i) => <div key={i}>{a}</div>)}
                </Alert>
              )}

              {resultado.es_preview && (
                <Alert severity="info" sx={{ mt: 1.5, fontSize: 12.5 }}>
                  Esta es una vista previa gratuita. Conectá tu API Key de Google Gemini (sin abono fijo, pagás solo lo que usás) para precargar tus facturas en 1 toque.
                </Alert>
              )}
            </Box>
          )}
        </Box>

        {/* Pie */}
        <Box
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.5,
            borderTop: '1px solid #e2e8f0',
            bgcolor: '#f8fafc',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 1.25,
            flexWrap: 'wrap',
          }}
        >
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={leyendo}
            sx={{ minHeight: 44, fontWeight: 700, textTransform: 'none', borderRadius: 2 }}
          >
            Cerrar
          </Button>
          {resultado?.puede_aplicar && f && (
            <Button
              variant="contained"
              color="success"
              startIcon={<CheckCircleOutlineIcon />}
              onClick={() => {
                onAplicar?.(f);
                onClose?.();
              }}
              sx={{ minHeight: 44, fontWeight: 700, textTransform: 'none', borderRadius: 2 }}
            >
              Precargar en la factura
            </Button>
          )}
          {resultado?.es_preview && (
            <Button
              variant="contained"
              startIcon={<SettingsIcon />}
              onClick={abrirConfigConexiones}
              sx={{ minHeight: 44, bgcolor: NAVY, fontWeight: 700, textTransform: 'none', borderRadius: 2 }}
            >
              Conectar Google Gemini
            </Button>
          )}
        </Box>
      </Box>
    </Modal>
  );
}
