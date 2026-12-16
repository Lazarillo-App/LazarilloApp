/* eslint-disable no-unused-vars */
// src/componentes/configuracion/ConfigArticulosTab.jsx
import React from 'react';
import {
  Grid, Stack, Box, Button, Typography, Alert,
  TextField, InputAdornment, Chip, CircularProgress, Divider,
  Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import TuneIcon from '@mui/icons-material/Tune';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AddIcon from '@mui/icons-material/Add';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import SaveIcon from '@mui/icons-material/Save';
import PercentIcon from '@mui/icons-material/Percent';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import LotesPanel from './LotesPanel';
import LotesPanelArticulos from './LotesPanelArticulos';
import DeleteRecetasModal from './DeleteRecetasModal';
import RecetasImportModal from '../RecetasImportModal';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import PriceChangeIcon from '@mui/icons-material/PriceChange';
import PriceListConfigModal from '../PriceListConfigModal';
import Switch from '@mui/material/Switch';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import { GrupoAjustes, FilaAjuste, CampoAjuste, SegmentosAjuste, sxSwitchCeleste, sxBotonCeleste, useEstadoAjustes } from './ListaAjustes';

// Línea gris del redondeo: si lo eligió Lazarillo según los precios, dice de dónde salió (15/12/2026)
function textoRedondeo(config) {
  const base = 'Múltiplo al que se redondean los precios cuando aplicás un % de aumento desde la tabla de artículos.';
  const auto = config?.redondeo_auto;
  const actual = config?.redondeo_precios == null ? null : Number(config.redondeo_precios);
  if (config?.redondeo_origen !== 'auto' || !auto) return base;
  const autoValor = auto.valor == null ? null : Number(auto.valor);
  if (autoValor !== actual) return base;
  if (autoValor == null) return `Tus precios no siguen un redondeo fijo, por eso quedó sin redondeo. ${base}`;
  return `Elegido según tus precios: el ${auto.pct}% de tus ${auto.n} precios son múltiplos de $ ${autoValor.toLocaleString('es-AR')}. Lo podés cambiar.`;
}

const OPCIONES_REDONDEO = [
  ...[2, 5, 10, 20, 50, 100, 500, 1000].map((v) => ({ value: v, label: `$ ${v.toLocaleString('es-AR')}` })),
  { value: '', label: 'Sin redondeo' },
];

function Card({ children, accent }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Box sx={{
      borderRadius: 2.5, overflow: 'hidden', height: '100%',
      border: `1px solid ${accent ? `${tc}30` : '#e8eaf0'}`,
      bgcolor: 'background.paper',
    }}>
      {children}
    </Box>
  );
}

function CardHeader({ icon, title, subtitle, accent }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Box sx={{
      px: 2.5, py: 1.75, borderBottom: '1px solid #f0f0f0',
      bgcolor: accent ? `${tc}05` : 'transparent',
      display: 'flex', alignItems: 'center', gap: 1.25,
    }}>
      {icon && React.cloneElement(icon, { sx: { color: tc, fontSize: 17 } })}
      <Box>
        <Typography fontWeight={700} sx={{ fontSize: '0.85rem', lineHeight: 1.2 }}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>{subtitle}</Typography>}
      </Box>
    </Box>
  );
}

function CardBody({ children }) {
  return <Box sx={{ p: 2.5 }}>{children}</Box>;
}

function ChipsRedondeo({ value, savedValue, onChange }) {
  const tc = 'var(--color-primary, #3b82f6)';
  const OPTS = [2, 5, 10, 20, 50, 100, 500, 1000];
  // Normalizar a número para comparación estricta (el valor de DB puede llegar como string)
  const valueNum = value != null ? Number(value) : null;
  const savedValueNum = savedValue != null ? Number(savedValue) : null;
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
      {OPTS.map(op => {
        const isSaved = savedValueNum === op;
        const isSelected = valueNum === op;
        return (
          <Box key={op} sx={{ position: 'relative' }}>
            <Chip label={`$${op}`} size="small"
              onClick={() => onChange(op === value ? null : op)}
              sx={{
                cursor: 'pointer', height: 26, fontSize: '0.78rem',
                fontWeight: isSelected ? 700 : 400,
                bgcolor: isSelected ? tc : 'transparent',
                color: isSelected ? '#fff' : 'text.secondary',
                border: `1.5px solid ${isSelected ? tc : isSaved ? `${tc}70` : '#dde1ea'}`,
                '&:hover': { bgcolor: isSelected ? tc : `${tc}12` },
              }} />
            {/* Punto indicador del valor guardado */}
            {isSaved && !isSelected && (
              <Box sx={{
                position: 'absolute', top: -3, right: -3,
                width: 8, height: 8, borderRadius: '50%',
                bgcolor: tc, border: '1.5px solid #fff',
              }} />
            )}
          </Box>
        );
      })}
      {/* Sin redondeo */}
      <Box sx={{ position: 'relative' }}>
        <Chip label="Sin redondeo" size="small"
          onClick={() => onChange(null)}
          sx={{
            cursor: 'pointer', height: 26, fontSize: '0.78rem',
            fontWeight: valueNum == null ? 700 : 400,
            bgcolor: valueNum == null ? '#64748b' : 'transparent',
            color: valueNum == null ? '#fff' : 'text.secondary',
            border: `1.5px solid ${valueNum == null ? '#64748b' : savedValueNum == null ? '#64748b70' : '#dde1ea'}`,
            '&:hover': { bgcolor: valueNum == null ? '#64748b' : '#f1f5f9' },
          }} />
        {savedValueNum == null && valueNum != null && (
          <Box sx={{
            position: 'absolute', top: -3, right: -3,
            width: 8, height: 8, borderRadius: '50%',
            bgcolor: '#64748b', border: '1.5px solid #fff',
          }} />
        )}
      </Box>
    </Box>
  );
}

function PrimaryBtn({ icon, label, onClick, tc }) {
  const color = tc || 'var(--color-primary, #3b82f6)';
  return (
    <Button variant="contained" size="small" startIcon={icon} onClick={onClick}
      sx={{
        bgcolor: color, color: '#fff', fontWeight: 600, fontSize: '0.82rem',
        px: 2, py: 0.9, borderRadius: 1.5, boxShadow: 'none',
        '&:hover': { bgcolor: color, filter: 'brightness(0.9)', boxShadow: 'none' },
      }}>
      {label}
    </Button>
  );
}

function ActionRow({ icon, title, desc, children }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Box sx={{
      // En el celular el texto arriba y la acción abajo, a lo ancho (antes el texto quedaba en una
      // columna de una palabra por renglón al lado del botón).
      display: 'flex', flexDirection: { xs: 'column', sm: 'row' },
      alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between',
      gap: { xs: 1.25, sm: 2 }, py: 1.75, '& + &': { borderTop: '1px solid #f3f4f6' },
    }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{
          width: 36, height: 36, borderRadius: 1.5, flexShrink: 0,
          bgcolor: `${tc}10`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {React.cloneElement(icon, { sx: { fontSize: 17, color: tc } })}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography fontWeight={600} sx={{ fontSize: '0.82rem' }}>{title}</Typography>
          {desc && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>{desc}</Typography>}
        </Box>
      </Stack>
      <Box sx={{ flexShrink: 0 }}>{children}</Box>
    </Box>
  );
}

function HowItWorks({ steps, tc }) {
  return (
    <Stack spacing={1.5}>
      {steps.map(({ n, t, d }) => (
        <Stack key={n} direction="row" spacing={1.5} alignItems="flex-start">
          <Box sx={{
            width: 22, height: 22, borderRadius: '50%', flexShrink: 0, mt: 0.1,
            bgcolor: `${tc}15`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Typography sx={{ fontSize: '0.62rem', fontWeight: 700, color: tc }}>{n}</Typography>
          </Box>
          <Box>
            <Typography fontWeight={600} sx={{ fontSize: '0.78rem' }}>{t}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>{d}</Typography>
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

export default function ConfigArticulosTab({
  // Config sin uso (Diego 15/12/2026): sinUso=true dibuja lo que se sacó de la vista de los
  // clientes (gestión de artículos y de ventas); false, solo lo general.
  sinUso = false,
  config = {},
  setConfig,
  saving = {},
  saveConfig,
  saveRedondeo,
  allBusinesses,
  businessId,
  onNuevoArticulo,
  onUploadArticulos,
  abrirEquivalencias,
  themeColor,
  mostrarModalRedondeo = true,
  onToggleMostrarModal,
}) {
  const tc = themeColor || 'var(--color-primary, #3b82f6)';
  const [confirmDlg, setConfirmDlg] = React.useState(null);
  const estados = useEstadoAjustes();
  // Al cancelar el diálogo, el campo vuelve al valor guardado (se re-monta)
  const [vueltaCampo, setVueltaCampo] = React.useState(0);
  // Valor guardado en DB — para el indicador visual del chip activo
  const [savedRedondeo, setSavedRedondeo] = React.useState(config?.redondeo_precios ?? null);
  const [savedCostoIdeal, setSavedCostoIdeal] = React.useState(config?.articulos_costo_ideal ?? '');
  const [deleteRecetasOpen, setDeleteRecetasOpen] = React.useState(false);
  const [recetasImportOpen, setRecetasImportOpen] = React.useState(false);
  const [pricelistsModalOpen, setPricelistsModalOpen] = React.useState(false);

  React.useEffect(() => {
    setSavedRedondeo(config?.redondeo_precios ?? null);
  }, [config?.redondeo_precios]);
  React.useEffect(() => { setSavedCostoIdeal(config?.articulos_costo_ideal ?? ''); }, [config?.articulos_costo_ideal]);

  const handleConfirm = () => {
    if (!confirmDlg) return;
    if (confirmDlg.type === 'costo_ideal') {
      const n = confirmDlg.valor;
      // El deshacer del costo ideal vive en la campanita (restaura el valor; los objetivos por
      // bloque que se limpiaron no vuelven), por eso la fila muestra solo «Guardado».
      estados.correr('costo', () => saveConfig('articulos_costo_ideal', n));
      setSavedCostoIdeal(String(n));
    } else if (confirmDlg.type === 'redondeo') {
      saveRedondeo();
      setSavedRedondeo(config.redondeo_precios);
    }
    setConfirmDlg(null);
  }; return (
    <Box>
      {/* ── General — lista de ajustes (Diego 15/12/2026, opción A): se guarda solo ── */}
      {!sinUso && (
        <Box sx={{ maxWidth: 980 }}>
          <GrupoAjustes titulo="Precios">
            <FilaAjuste icono={<PercentIcon />} titulo="Costo ideal de los artículos"
              ayuda={Number(config.articulos_costo_ideal) > 0
                ? `Objetivo de costo sobre el precio: con ${config.articulos_costo_ideal}%, precio sugerido = costo ÷ ${(Number(config.articulos_costo_ideal) / 100).toFixed(2).replace('.', ',')}. Reemplaza los objetivos por agrupación o rubro.`
                : 'Objetivo de costo sobre el precio. Reemplaza los objetivos por agrupación o rubro.'}
              estado={estados.estadoDe('costo')}>
              <CampoAjuste key={`ci-${savedCostoIdeal}-${vueltaCampo}`} valor={savedCostoIdeal} unidad="%" etiqueta="Costo ideal de los artículos"
                onConfirmar={(n) => setConfirmDlg({
                  type: 'costo_ideal', valor: n,
                  title: 'Cambiar el costo ideal',
                  body: `Se establecerá ${n}% como objetivo de costo para TODOS los artículos del negocio${savedCostoIdeal ? ` (hoy: ${savedCostoIdeal}%)` : ''}.`,
                  detail: 'Esto reemplaza cualquier objetivo configurado por agrupación o rubro. Para objetivos específicos por bloque, usá la tabla de artículos.',
                  severity: 'warning',
                })} />
            </FilaAjuste>
            <FilaAjuste icono={<PriceChangeIcon />} titulo="Listas de precios"
              ayuda="La lista base define el precio de partida; las otras aplican un descuento o recargo sobre ella.">
              <Button variant="contained" disableElevation onClick={() => setPricelistsModalOpen(true)} sx={sxBotonCeleste}>
                Configurar listas
              </Button>
            </FilaAjuste>
            <FilaAjuste icono={<TuneIcon />} titulo="Redondeo al aplicar aumentos"
              ayuda={textoRedondeo(config)}
              estado={estados.estadoDe('redondeo')}>
              <SegmentosAjuste opciones={OPCIONES_REDONDEO} valor={config.redondeo_precios == null ? '' : Number(config.redondeo_precios)}
                disabled={!!saving.redondeo}
                onElegir={(v) => {
                  const anterior = config.redondeo_precios ?? null;
                  const nuevo = v === '' ? null : v;
                  estados.correr('redondeo', () => saveRedondeo(nuevo),
                    () => estados.correr('redondeo', () => saveRedondeo(anterior)));
                }} />
            </FilaAjuste>
            <FilaAjuste icono={<FactCheckIcon />} titulo="Avisar antes de aplicar un aumento" ultimo
              ayuda="Si falta el redondeo o hay precios cargados a mano que se van a pisar, te pregunta antes."
              estado={estados.estadoDe('aviso')}>
              <Switch checked={mostrarModalRedondeo !== false} sx={sxSwitchCeleste}
                inputProps={{ 'aria-label': 'Avisar antes de aplicar un aumento' }}
                onChange={(e) => {
                  const val = e.target.checked;
                  estados.correr('aviso', () => onToggleMostrarModal?.(val),
                    () => estados.correr('aviso', () => onToggleMostrarModal?.(!val)));
                }} />
            </FilaAjuste>
          </GrupoAjustes>

          <GrupoAjustes titulo="Avisos">
            <FilaAjuste icono={<NotificationsActiveIcon />} titulo="Avisarme si no llegan ventas" ultimo
              ayuda="Si pasan estos días sin ventas registradas, aparece el aviso en Ventas y en ⚙."
              estado={estados.estadoDe('ventas')}>
              <CampoAjuste valor={config.ventas_alerta_dias} unidad="días" ancho={130} min={1} max={365}
                etiqueta="Días sin ventas"
                onConfirmar={(n) => {
                  const anterior = config.ventas_alerta_dias;
                  estados.correr('ventas', () => saveConfig('ventas_alerta_dias', n),
                    anterior !== '' && anterior != null ? () => estados.correr('ventas', () => saveConfig('ventas_alerta_dias', Number(anterior))) : null);
                }} />
            </FilaAjuste>
          </GrupoAjustes>
        </Box>
      )}

      {/* ── Gestión de artículos ── */}
      {sinUso && (<>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5, mt: 1 }}>Gestión de artículos</Typography>
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card>
              <CardHeader icon={<RestaurantMenuIcon />} title="Acciones" subtitle="Alta e importación de artículos" />
              <CardBody>
                <ActionRow icon={<AddIcon />} title="Nuevo artículo"
                  desc="Alta manual cuando el artículo todavía no llegó de tu punto de venta. Se genera un código provisorio que se reemplaza cuando llega.">
                  <PrimaryBtn icon={<AddIcon />} label="Nuevo artículo" onClick={onNuevoArticulo} tc={tc} />
                </ActionRow>
                <ActionRow icon={<DeleteForeverIcon />} title="Borrar recetas masivas"
                  desc="Borrá todas las recetas de artículos o las de una agrupación específica. Acción irreversible.">
                  <Button
                    variant="outlined" size="small" color="error"
                    startIcon={<DeleteForeverIcon />}
                    onClick={() => setDeleteRecetasOpen(true)}
                    sx={{ fontWeight: 600, fontSize: '0.82rem', px: 2, py: 0.9, borderRadius: 1.5 }}
                  >
                    Borrar recetas
                  </Button>
                </ActionRow>
              </CardBody>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Card>
              <CardHeader icon={<TuneIcon />} title="¿Cómo funciona el SKU?" />
              <CardBody>
                <HowItWorks tc={tc} steps={[
                  { n: '1', t: 'Alta manual', d: 'Se genera LAZ-{biz}-{timestamp} como código provisorio.' },
                  { n: '2', t: 'Llega del punto de venta', d: 'Busca coincidencias por nombre y precio.' },
                  { n: '3', t: 'Reconciliación', d: 'Si hay match, reemplaza el SKU por el código oficial.' },
                  { n: '4', t: 'Si no llega', d: 'Queda activo con el código de Lazarillo.' },
                ]} />
              </CardBody>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <Card>
              <CardHeader icon={<MenuBookIcon />} title="Importar recetas" subtitle="Desde un Excel o tu punto de venta, y el paso a paso con fotos" />
              <CardBody>
                <Stack spacing={2}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                    {/* Antes la tarjeta solo hablaba del ZIP y el import de recetas por Excel quedaba escondido
                        en una pestaña del mismo modal (usuaria 16/11/2026, alta de un negocio a mano). */}
                    Las recetas (artículo, insumo y cantidad) desde un Excel o desde tu punto de venta, y el paso a paso con
                    la foto de cada plato desde un .zip (pares .txt + imagen con el mismo nombre).
                  </Typography>
                  <PrimaryBtn icon={<MenuBookIcon />} label="Importar recetas" onClick={() => setRecetasImportOpen(true)} tc={tc} />
                </Stack>
              </CardBody>
            </Card>
          </Grid>

          <Grid size={{ xs: 12 }}>
            <LotesPanelArticulos businessId={businessId} />
          </Grid>
        </Grid>
      </>)}

      {/* ── Gestión de ventas ── */}
      {sinUso && (<>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5, mt: 3 }}>Gestión de ventas</Typography>
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card>
              <CardHeader icon={<CloudUploadIcon />} title="Importar ventas" subtitle="Si tu punto de venta no está conectado o para datos históricos" />
              <CardBody>
                <Stack spacing={2.5}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                    Subí un informe de ventas en CSV o Excel. El importador detecta las columnas y te guía para mapear las que no reconoce.
                  </Typography>

                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: `${tc}06`, border: `1px dashed ${tc}30` }}>
                    <Stack spacing={1.25}>
                      <Box>
                        <Typography fontWeight={600} sx={{ fontSize: '0.78rem', mb: 0.5 }}>Columnas requeridas</Typography>
                        <Stack direction="row" flexWrap="wrap" gap={0.5}>
                          {['Fecha', 'Código artículo', 'Unidades', 'Importe'].map(c => (
                            <Chip key={c} label={c} size="small" color="error" variant="outlined"
                              sx={{ height: 20, fontSize: '0.7rem' }} />
                          ))}
                        </Stack>
                      </Box>
                      <Box>
                        <Typography fontWeight={600} sx={{ fontSize: '0.78rem', mb: 0.5 }}>Columnas opcionales</Typography>
                        <Stack direction="row" flexWrap="wrap" gap={0.5}>
                          {['Nombre artículo', 'Costo', 'Neto'].map(c => (
                            <Chip key={c} label={c} size="small" variant="outlined"
                              sx={{ height: 20, fontSize: '0.7rem', color: 'text.secondary' }} />
                          ))}
                        </Stack>
                      </Box>
                    </Stack>
                  </Box>

                  <PrimaryBtn icon={<CloudUploadIcon />} label="Importar ventas" onClick={() => abrirEquivalencias('ventas')} tc={tc} />
                </Stack>
              </CardBody>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Card>
              <CardHeader icon={<TuneIcon />} title="¿Cómo funciona?" />
              <CardBody>
                <HowItWorks tc={tc} steps={[
                  { n: '1', t: 'Subís el archivo', d: 'CSV o Excel exportado desde tu sistema de ventas.' },
                  { n: '2', t: 'Detección automática', d: 'El sistema identifica las columnas y muestra una vista previa.' },
                  { n: '3', t: 'Mapeo manual', d: 'Si falta una columna requerida, la asignás manualmente.' },
                  { n: '4', t: 'Importación', d: 'Los datos quedan disponibles en la tabla de artículos.' },
                ]} />
              </CardBody>
            </Card>
          </Grid>

          <Grid size={{ xs: 12 }}>
            <Card>
              <CardHeader icon={<ReceiptLongIcon />} title="Lotes de ventas importados" subtitle="Historial de importaciones" />
              <CardBody>
                <LotesPanel businessId={businessId} lotesTipo="ventas" allBusinesses={allBusinesses} />
              </CardBody>
            </Card>
          </Grid>
        </Grid>
      </>)}

      {/* Modal de borrado masivo de recetas */}
      <DeleteRecetasModal
        open={deleteRecetasOpen}
        onClose={() => setDeleteRecetasOpen(false)}
        businessId={businessId}
        tipo="articulo"
        themeColor={tc}
      />

      {/* Modal de import masivo de recetas (sync Maxi / CSV / paso a paso ZIP) */}
      <RecetasImportModal
        open={recetasImportOpen}
        onClose={() => setRecetasImportOpen(false)}
        businessId={businessId}
      />

      {/* Dialog de confirmación */}
      <Dialog open={!!confirmDlg} onClose={() => { setConfirmDlg(null); setVueltaCampo(x => x + 1); }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '0.95rem', pb: 1 }}>
          {confirmDlg?.title}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Typography variant="body2">{confirmDlg?.body}</Typography>
            {confirmDlg?.detail && (
              <Alert severity={confirmDlg.severity || 'info'} sx={{ py: 0.5, fontSize: '0.78rem' }}>
                {confirmDlg.detail}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
          <Button size="small" color="inherit" onClick={() => { setConfirmDlg(null); setVueltaCampo(x => x + 1); }}>Cancelar</Button>
          <Button size="small" variant="contained" onClick={handleConfirm}
            sx={{ bgcolor: tc, boxShadow: 'none', '&:hover': { bgcolor: tc, filter: 'brightness(0.9)', boxShadow: 'none' } }}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
      {/* Modal de configuración de listas de precios */}
      <PriceListConfigModal
        open={pricelistsModalOpen}
        onClose={() => setPricelistsModalOpen(false)}
        bizId={businessId}
      />
    </Box>
  );
}