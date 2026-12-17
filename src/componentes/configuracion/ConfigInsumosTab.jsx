// src/componentes/configuracion/ConfigInsumosTab.jsx
import React from 'react';
import {
  Grid, Stack, Box, Button, Typography, Alert,
  TextField, InputAdornment, Chip, CircularProgress, Divider,
  Dialog, DialogTitle, DialogContent, DialogActions, Autocomplete,
} from '@mui/material';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import TuneIcon from '@mui/icons-material/Tune';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AddIcon from '@mui/icons-material/Add';
import SaveIcon from '@mui/icons-material/Save';
import PercentIcon from '@mui/icons-material/Percent';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LotesPanel from './LotesPanel';
import LotesPanelInsumos from './LotesPanelInsumos';
import CategoryIcon from '@mui/icons-material/Category';
import DeleteRecetasModal from './DeleteRecetasModal';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import ContentCutIcon from '@mui/icons-material/ContentCut';
import SellIcon from '@mui/icons-material/Sell';
import { GrupoAjustes, FilaAjuste, CampoAjuste, SegmentosAjuste, useEstadoAjustes, CELESTE_OSCURO } from './ListaAjustes';

/* ─── Componentes de layout (espejo exacto de ConfigArticulosTab) ─── */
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

function CardHeader({ icon, title, subtitle, accent, action }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Box sx={{
      px: 2.5, py: 1.75, borderBottom: '1px solid #f0f0f0',
      bgcolor: accent ? `${tc}05` : 'transparent',
      display: 'flex', alignItems: 'center', gap: 1.25,
    }}>
      {icon && React.cloneElement(icon, { sx: { color: tc, fontSize: 17 } })}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight={700} sx={{ fontSize: '0.85rem', lineHeight: 1.2 }}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>{subtitle}</Typography>}
      </Box>
      {action}
    </Box>
  );
}

function CardBody({ children }) {
  return <Box sx={{ p: 2.5 }}>{children}</Box>;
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
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 2, py: 1.75, '& + &': { borderTop: '1px solid #f3f4f6' },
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

function ColChips({ requeridas, opcionales }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: `${tc}06`, border: `1px dashed ${tc}30` }}>
      <Stack spacing={1.25}>
        <Box>
          <Typography fontWeight={600} sx={{ fontSize: '0.78rem', mb: 0.5 }}>Columnas requeridas</Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5}>
            {requeridas.map(c => (
              <Chip key={c} label={c} size="small" color="error" variant="outlined"
                sx={{ height: 20, fontSize: '0.7rem' }} />
            ))}
          </Stack>
        </Box>
        <Box>
          <Typography fontWeight={600} sx={{ fontSize: '0.78rem', mb: 0.5 }}>Columnas opcionales</Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5}>
            {opcionales.map(c => (
              <Chip key={c} label={c} size="small" variant="outlined"
                sx={{ height: 20, fontSize: '0.7rem', color: 'text.secondary' }} />
            ))}
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}

/* ── Modos de costeo ── */
const MODOS_COSTEO = [
  { value: 'ultima_compra', label: 'Última compra', desc: 'Precio de la compra más reciente (recomendado)', badge: true },
  { value: 'promedio_30', label: 'Promedio 30 días', desc: 'Promedio de compras de los últimos 30 días' },
  { value: 'precio_db', label: 'Precio DB', desc: 'Precio de referencia del sistema como fallback' },
];

// Costo con o sin impuestos (Diego 10/11/2026: por defecto con impuestos, en A y en Z).
const IMPUESTOS_COSTEO = [
  { value: true, label: 'Con impuestos', badge: true,
    desc: 'Neto + IVA + impuestos internos de cada renglón, sea factura A o Z.' },
  { value: false, label: 'Sin impuestos',
    desc: 'Solo el neto en facturas A. Las Z quedan como vienen (el IVA va incluido).' },
];

function ModosCosteo({ value, onChange, opciones = MODOS_COSTEO }) {
  const tc = 'var(--color-primary, #3b82f6)';
  return (
    <Stack spacing={0.75}>
      {opciones.map(m => (
        <Box key={m.value} onClick={() => onChange(m.value)} sx={{
          p: 1.25, borderRadius: 1.5, cursor: 'pointer',
          border: `1.5px solid ${value === m.value ? tc : '#e2e8f0'}`,
          bgcolor: value === m.value ? `${tc}08` : 'transparent',
          transition: 'all .15s',
          '&:hover': { borderColor: tc, bgcolor: `${tc}05` },
        }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Box sx={{
              width: 14, height: 14, borderRadius: '50%', flexShrink: 0,
              border: `2px solid ${value === m.value ? tc : '#cbd5e1'}`,
              bgcolor: value === m.value ? tc : 'transparent',
              transition: 'all .15s',
            }} />
            <Box>
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Typography fontWeight={value === m.value ? 700 : 500} sx={{ fontSize: '0.82rem' }}>
                  {m.label}
                </Typography>
                {m.badge && (
                  <Chip label="recomendado" size="small"
                    sx={{ height: 16, fontSize: '0.6rem', bgcolor: '#dcfce7', color: '#166534' }} />
                )}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>{m.desc}</Typography>
            </Box>
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

/* ── Insumo en alerta (colapsable) ── */
function InsumoAlerta({ ins, expanded, onToggle, onOpenReceta }) {
  return (
    <Box sx={{
      borderRadius: 2, border: '1px solid #fbbf24',
      bgcolor: expanded ? '#fffdf5' : '#fffbeb',
      overflow: 'hidden', transition: 'background .15s',
    }}>
      <Box onClick={onToggle} sx={{
        px: 1.75, py: 1.25,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        cursor: 'pointer', '&:hover': { bgcolor: '#fef9c3' },
      }}>
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <WarningAmberIcon sx={{ color: '#f59e0b', fontSize: 16, flexShrink: 0 }} />
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
              <Typography fontWeight={600} sx={{ fontSize: '0.82rem' }} noWrap>{ins.nombre}</Typography>
              {ins.unidadMed && (
                <Typography variant="caption" color="text.secondary">({ins.unidadMed})</Typography>
              )}
              <Chip label={`${ins.enRecetas} receta${ins.enRecetas !== 1 ? 's' : ''}`} size="small"
                sx={{ height: 18, fontSize: '0.65rem', bgcolor: '#fef3c7', color: '#92400e' }} />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
              {ins.fechaUltimaCompra ? `Última compra: ${ins.fechaUltimaCompra}` : 'Sin compras registradas'}
            </Typography>
          </Box>
        </Stack>
        <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary', flexShrink: 0, ml: 1 }}>
          {expanded ? '▲' : '▼'}
        </Typography>
      </Box>

      {expanded && ins.recetas?.length > 0 && (
        <Box sx={{ borderTop: '1px solid #fde68a', bgcolor: '#fffbeb', px: 1.75, py: 1 }}>
          <Typography variant="caption" fontWeight={700} color="text.secondary"
            sx={{ fontSize: '0.7rem', display: 'block', mb: 0.75 }}>
            Recetas que usan este insumo
          </Typography>
          <Stack spacing={0.5}>
            {ins.recetas.map(rec => (
              <Box key={rec.articleId} onClick={() => onOpenReceta(rec)} sx={{
                display: 'flex', alignItems: 'center', gap: 0.75,
                px: 1.25, py: 0.6, borderRadius: 1.25, cursor: 'pointer',
                bgcolor: '#fef3c7', border: '1px solid #fde68a',
                transition: 'all .1s',
                '&:hover': { bgcolor: '#fde68a', borderColor: '#f59e0b' },
              }}>
                <RestaurantMenuIcon sx={{ fontSize: 13, color: '#92400e', flexShrink: 0 }} />
                <Typography fontWeight={600} sx={{ fontSize: '0.78rem', color: '#92400e', flex: 1 }}>{rec.nombre}</Typography>
                <Typography sx={{ fontSize: '0.68rem', color: '#b45309' }}>abrir →</Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

/* ── Bloque de insumos en alerta, agrupados por rubro (colapsable) ──
   Con 100 insumos vencidos, mostrar cada uno como fila propia hace un scroll
   eterno aunque estén colapsados (la cabecera de cada fila ya ocupa lugar).
   Agrupando por rubro y colapsando el bloque entero se ve solo un resumen
   por rubro hasta que se abre el que interesa. */
function BloqueRubroAlertas({ rubro, insumos, expanded, onToggle, alertaExpanded, setAlertaExpanded, onOpenReceta }) {
  return (
    <Box sx={{ borderRadius: 2, border: '1px solid #e8eaf0', overflow: 'hidden' }}>
      <Box onClick={onToggle} sx={{
        px: 1.75, py: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        cursor: 'pointer', bgcolor: '#f7f8fa', '&:hover': { bgcolor: '#eef0f4' },
      }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <CategoryIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
          <Typography fontWeight={700} sx={{ fontSize: '0.8rem' }}>{rubro}</Typography>
          <Chip label={insumos.length} size="small"
            sx={{ height: 18, fontSize: '0.65rem', bgcolor: '#fef3c7', color: '#92400e' }} />
        </Stack>
        <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>{expanded ? '▲' : '▼'}</Typography>
      </Box>
      {expanded && (
        <Stack spacing={0.75} sx={{ p: 1, bgcolor: '#fbfbfc' }}>
          {insumos.map(ins => (
            <InsumoAlerta
              key={ins.insumoId}
              ins={ins}
              expanded={alertaExpanded === ins.insumoId}
              onToggle={() => setAlertaExpanded(p => p === ins.insumoId ? null : ins.insumoId)}
              onOpenReceta={onOpenReceta}
            />
          ))}
        </Stack>
      )}
    </Box>
  );
}

/* ══════════════════════════════════════════════════
   COMPONENTE PRINCIPAL
══════════════════════════════════════════════════ */
export default function ConfigInsumosTab({
  // Config sin uso (Diego 15/12/2026): sinUso=true dibuja gestión de insumos e importación de
  // compras (solo super usuarios); false, lo general + el umbral y los insumos con compras vencidas.
  sinUso = false,
  config = {},
  setConfig,
  saving = {},
  saveConfig,
  saveConfigCosteo,
  businessId,
  allBusinesses,
  alertasInsumos,
  alertasLoading,
  alertasTotal,
  alertaExpanded,
  setAlertaExpanded,
  setAlertasLoading,
  setAlertasInsumos,
  setAlertasTotal,
  alertasRubros = [],
  setAlertasRubros,
  alertasConteo = null,
  setAlertasConteo,
  saveRubrosExcluidos,
  onNuevoInsumo,
  onUploadInsumos,
  onUploadInsumosRubros,
  onOpenReceta,
  abrirEquivalencias,
  RecetasAPI,
  themeColor,
}) {
  const tc = themeColor || 'var(--color-primary, #3b82f6)';
  const [confirmDlg, setConfirmDlg] = React.useState(null);
  const estados = useEstadoAjustes();
  // Al cancelar el diálogo, el campo vuelve al valor guardado (se re-monta)
  const [vueltaCampo, setVueltaCampo] = React.useState(0);
  const guardarRubros = (lista) => {
    const anterior = [...(config.alertas_rubros_excluidos || [])];
    estados.correr('rubros', () => saveRubrosExcluidos?.(lista),
      () => estados.correr('rubros', () => saveRubrosExcluidos?.(anterior)));
  };
  const [savedCostoIdeal, setSavedCostoIdeal] = React.useState(config?.insumos_costo_ideal ?? '');
  React.useEffect(() => { setSavedCostoIdeal(config?.insumos_costo_ideal ?? ''); }, [config?.insumos_costo_ideal]);
  const [savedDesperdicio, setSavedDesperdicio] = React.useState(config?.desperdicio_global_pct ?? '');
  React.useEffect(() => { setSavedDesperdicio(config?.desperdicio_global_pct ?? ''); }, [config?.desperdicio_global_pct]);
  const [deleteRecetasOpen, setDeleteRecetasOpen] = React.useState(false);
  const [bloquesAlertasAbiertos, setBloquesAlertasAbiertos] = React.useState(() => new Set());
  const toggleBloqueAlertas = (rubro) => setBloquesAlertasAbiertos((prev) => {
    const next = new Set(prev);
    if (next.has(rubro)) next.delete(rubro); else next.add(rubro);
    return next;
  });
  const alertasPorRubro = React.useMemo(() => {
    const map = new Map();
    for (const ins of alertasInsumos) {
      const rubro = ins.rubro || 'Sin rubro';
      if (!map.has(rubro)) map.set(rubro, []);
      map.get(rubro).push(ins);
    }
    return [...map.entries()].map(([rubro, insumos]) => ({ rubro, insumos }));
  }, [alertasInsumos]);

  // Rubros excluidos de la alerta: opciones = rubros de insumos usados en recetas;
  // un excluido que ya no está en ninguna receta igual se muestra (por su código).
  const rubrosExcluidosValor = React.useMemo(() => {
    const porCodigo = new Map((alertasRubros || []).map(r => [String(r.codigo), r]));
    return (config.alertas_rubros_excluidos || []).map(c => porCodigo.get(String(c)) || { codigo: String(c), nombre: `Rubro ${c}`, insumos: 0 });
  }, [alertasRubros, config.alertas_rubros_excluidos]);

  // Sugerencia: rubros (todavía no excluidos) donde la mayoría de los insumos está en
  // alerta — suele ser algo que se compra cada mucho (vajilla, especias), no un faltante.
  const rubrosSugeridos = React.useMemo(() => {
    const excl = new Set((config.alertas_rubros_excluidos || []).map(String));
    return (alertasRubros || [])
      .filter(r => !excl.has(String(r.codigo)) && Number(r.enAlerta) >= 3 && Number(r.enAlerta) / Math.max(1, Number(r.insumos)) >= 0.5)
      .sort((a, b) => Number(b.enAlerta) - Number(a.enAlerta))
      .slice(0, 3);
  }, [alertasRubros, config.alertas_rubros_excluidos]);

  const handleConfirm = () => {
    if (!confirmDlg) return;
    if (confirmDlg.type === 'costo_ideal') {
      const n = confirmDlg.valor;
      estados.correr('costo', () => saveConfig('insumos_costo_ideal', n));
      setSavedCostoIdeal(String(n));
    } else if (confirmDlg.type === 'desperdicio_global') {
      saveConfig('desperdicio_global_pct');
      setSavedDesperdicio(config.desperdicio_global_pct);
    } else if (confirmDlg.type === 'costeo') {
      saveConfigCosteo();
    }
    setConfirmDlg(null);
  };

  const refreshAlertas = () => {
    setAlertasLoading(true);
    RecetasAPI.getAlertas(Number(businessId))
      .then(res => { setAlertasInsumos(res?.insumos || []); setAlertasTotal(res?.total || 0); setAlertasRubros?.(res?.rubrosEnRecetas || []); setAlertasConteo?.(res ? { enRecetas: res.insumosEnRecetas, sinCompra: res.insumosSinCompra } : null); })
      .catch(() => { })
      .finally(() => setAlertasLoading(false));
  };

  return (
    <Box>
      {/* ══ GENERAL — lista de ajustes (Diego 15/12/2026, opción A): se guarda solo ══ */}
      {!sinUso && (
        <Box sx={{ maxWidth: 980 }}>
          <GrupoAjustes titulo="Costos">
            <FilaAjuste icono={<PercentIcon />} titulo="Costo ideal de los elaborados"
              ayuda={Number(config.insumos_costo_ideal) > 0
                ? `Objetivo de costo de los insumos elaborados: con ${config.insumos_costo_ideal}%, precio = costo ÷ ${(Number(config.insumos_costo_ideal) / 100).toFixed(2).replace('.', ',')}. Se aplica a todos los elaborados.`
                : 'Objetivo de costo de los insumos elaborados. Se aplica a todos los elaborados.'}
              estado={estados.estadoDe('costo')}>
              <CampoAjuste key={`ci-${savedCostoIdeal}-${vueltaCampo}`} valor={savedCostoIdeal} unidad="%" etiqueta="Costo ideal de los elaborados"
                onConfirmar={(n) => setConfirmDlg({
                  type: 'costo_ideal', valor: n,
                  title: 'Cambiar el costo ideal de los elaborados',
                  body: `Se establecerá ${n}% como objetivo de costo para todos los insumos elaborados${savedCostoIdeal ? ` (hoy: ${savedCostoIdeal}%)` : ''}.`,
                  detail: 'Se actualiza el objetivo guardado en la receta de cada elaborado.',
                })} />
            </FilaAjuste>
            <FilaAjuste icono={<ContentCutIcon />} titulo="Desperdicio general"
              ayuda={Number(config.desperdicio_global_pct) > 0
                ? `Merma que se suma a los insumos sin merma propia: ${config.desperdicio_global_pct}% → ×${(1 + Number(config.desperdicio_global_pct) / 100).toFixed(2).replace('.', ',')} en el costo.`
                : 'Merma que se suma a los insumos sin merma propia. Se puede cambiar por insumo.'}
              estado={estados.estadoDe('desperdicio')}>
              <CampoAjuste valor={config.desperdicio_global_pct ?? ''} unidad="%" etiqueta="Desperdicio general"
                onConfirmar={(n) => {
                  const anterior = config.desperdicio_global_pct;
                  estados.correr('desperdicio', () => saveConfig('desperdicio_global_pct', n),
                    anterior !== '' && anterior != null ? () => estados.correr('desperdicio', () => saveConfig('desperdicio_global_pct', Number(anterior))) : null);
                }} />
            </FilaAjuste>
            <FilaAjuste icono={<SellIcon />} titulo="Precio para costear"
              ayuda="Qué precio de compra se usa para el costo de las recetas. Se puede cambiar por insumo desde su receta."
              estado={estados.estadoDe('modo')}>
              <SegmentosAjuste opciones={MODOS_COSTEO.map(m => ({ value: m.value, label: m.value === 'precio_db' ? 'Precio de referencia' : m.label }))}
                valor={config.precio_costeo_insumos} disabled={!!saving.precio_costeo}
                onElegir={(v) => {
                  const anterior = config.precio_costeo_insumos;
                  estados.correr('modo', () => saveConfigCosteo({ modo: v }),
                    () => estados.correr('modo', () => saveConfigCosteo({ modo: anterior })));
                }} />
            </FilaAjuste>
            <FilaAjuste icono={<ReceiptLongIcon />} titulo="Impuestos en el costo" ultimo
              ayuda={config.costo_con_impuestos !== false
                ? 'Con impuestos: neto + IVA + impuestos internos de cada renglón, sea factura A o Z.'
                : 'Sin impuestos: solo el neto en facturas A; las Z quedan como vienen (el IVA va incluido).'}
              estado={estados.estadoDe('impuestos')}>
              <SegmentosAjuste opciones={[{ value: 'si', label: 'Con impuestos' }, { value: 'no', label: 'Sin impuestos' }]}
                valor={config.costo_con_impuestos !== false ? 'si' : 'no'} disabled={!!saving.precio_costeo}
                onElegir={(v) => {
                  const con = v === 'si';
                  estados.correr('impuestos', () => saveConfigCosteo({ con_impuestos: con }),
                    () => estados.correr('impuestos', () => saveConfigCosteo({ con_impuestos: !con })));
                }} />
            </FilaAjuste>
          </GrupoAjustes>

          <GrupoAjustes titulo="Alertas de compras">
            <FilaAjuste icono={<WarningAmberIcon />} titulo="Marcar como vencido después de"
              ayuda="Un insumo de receta sin compras en este plazo se marca con ⚠ y aparece abajo."
              estado={estados.estadoDe('semanas')}>
              <CampoAjuste valor={config.compras_alerta_semanas} unidad="semanas" ancho={150} min={1} max={52}
                etiqueta="Semanas sin compra"
                onConfirmar={(n) => {
                  const anterior = config.compras_alerta_semanas;
                  estados.correr('semanas', () => saveConfig('compras_alerta_semanas', n),
                    anterior !== '' && anterior != null ? () => estados.correr('semanas', () => saveConfig('compras_alerta_semanas', Number(anterior))) : null);
                }} />
            </FilaAjuste>
            <FilaAjuste icono={<CategoryIcon />} titulo="Rubros sin alerta" ultimo
              ayuda="Los que se compran cada mucho (ej. especias, vajilla)."
              estado={estados.estadoDe('rubros')}
              abajo={rubrosSugeridos.length > 0 ? (
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography component="span" sx={{ fontSize: '0.75rem', color: '#92400e', fontWeight: 700 }}>
                    Sugeridos:
                  </Typography>
                  {rubrosSugeridos.map(r => (
                    <Chip key={r.codigo} size="small" clickable
                      title={`${r.enAlerta} de ${r.insumos} insumos de este rubro están en alerta. Tocá para sacarlo.`}
                      disabled={!!saving.alertas_rubros_excluidos}
                      onClick={() => guardarRubros([...(config.alertas_rubros_excluidos || []), String(r.codigo)])}
                      label={`+ ${r.nombre} · ${r.enAlerta}/${r.insumos}`}
                      sx={{ height: 26, bgcolor: '#fffbeb', border: '1px solid #fcd34d', color: '#92400e', fontSize: '0.72rem',
                        '&:hover': { bgcolor: '#fef3c7' } }} />
                  ))}
                </Stack>
              ) : null}>
              <Autocomplete
                multiple size="small" disableCloseOnSelect
                sx={{ width: { xs: '100%', md: 360 }, '& .MuiInputBase-root': { minHeight: { xs: 44, md: 40 }, bgcolor: '#fff' } }}
                options={alertasRubros || []}
                value={rubrosExcluidosValor}
                isOptionEqualToValue={(o, v) => String(o.codigo) === String(v.codigo)}
                getOptionLabel={(o) => o?.nombre || ''}
                onChange={(_, nuevos) => guardarRubros(nuevos.map(r => String(r.codigo)))}
                disabled={!!saving.alertas_rubros_excluidos}
                noOptionsText="No hay rubros en las recetas"
                renderOption={(props, o) => (
                  <li {...props} key={o.codigo}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: '100%', fontSize: '0.85rem' }}>
                      <span>{o.nombre}</span>
                      <Typography component="span" variant="caption"
                        sx={{ color: Number(o.enAlerta) > 0 ? '#b45309' : 'text.secondary' }}>
                        {Number(o.enAlerta) > 0
                          ? `${o.enAlerta} de ${o.insumos} en alerta`
                          : `${o.insumos} insumo${o.insumos === 1 ? '' : 's'}`}
                      </Typography>
                    </Stack>
                  </li>
                )}
                renderInput={(params) => (
                  <TextField {...params} inputProps={{ ...params.inputProps, 'aria-label': 'Rubros sin alerta' }}
                    placeholder={rubrosExcluidosValor.length ? '' : 'Agregar rubro…'} />
                )}
              />
            </FilaAjuste>
          </GrupoAjustes>

          <GrupoAjustes titulo="Insumos con compras vencidas" sx={{ mb: 0 }}
            accion={
              <Stack direction="row" spacing={1} alignItems="center">
                {alertasTotal > 0 && (
                  <Chip label={alertasTotal} size="small"
                    sx={{ bgcolor: '#fef3c7', color: '#92400e', fontWeight: 700, height: 22, fontSize: '0.7rem' }} />
                )}
                <Button size="small" variant="text" onClick={refreshAlertas} disabled={alertasLoading}
                  startIcon={alertasLoading ? <CircularProgress size={12} /> : <RefreshIcon sx={{ fontSize: 16 }} />}
                  sx={{ fontSize: '0.78rem', color: CELESTE_OSCURO, textTransform: 'none', fontWeight: 600, minWidth: 0, px: 1 }}>
                  {alertasLoading ? '' : 'Actualizar'}
                </Button>
              </Stack>
            }>
            <Box sx={{ p: 2 }}>
                {alertasLoading ? (
                  <Stack alignItems="center" py={3}>
                    <CircularProgress size={22} />
                    <Typography variant="caption" color="text.secondary" mt={1}>Verificando insumos…</Typography>
                  </Stack>
                ) : alertasInsumos.length === 0 && alertasConteo && (alertasConteo.enRecetas === 0 || alertasConteo.sinCompra === alertasConteo.enRecetas) ? (
                  // Sin datos (Diego 15/12/2026): un negocio nuevo no puede decir «todo al día».
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{
                    p: 2, borderRadius: 2, bgcolor: '#f8fafc', border: '1px solid #e2e8f0',
                  }}>
                    <InfoOutlinedIcon sx={{ color: '#64748b', fontSize: 20 }} />
                    <Typography variant="body2" sx={{ color: '#475569', fontWeight: 600, fontSize: '0.82rem' }}>
                      {alertasConteo.enRecetas === 0
                        ? 'Todavía no hay recetas con insumos. Cuando cargues recetas y compras, acá vas a ver los insumos que hace mucho no se compran.'
                        : `Todavía no hay compras cargadas de los ${alertasConteo.enRecetas} insumos de tus recetas. La alerta empieza con la primera compra.`}
                    </Typography>
                  </Stack>
                ) : alertasInsumos.length === 0 ? (
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{
                    p: 2, borderRadius: 2, bgcolor: '#f0fdf4', border: '1px solid #bbf7d0',
                  }}>
                    <CheckCircleIcon sx={{ color: '#16a34a', fontSize: 20 }} />
                    <Typography variant="body2" sx={{ color: '#15803d', fontWeight: 600, fontSize: '0.82rem' }}>
                      Todos los insumos tienen compras recientes ✓
                    </Typography>
                  </Stack>
                ) : (
                  <Stack spacing={0.75}>
                    {alertasPorRubro.map(({ rubro, insumos }) => (
                      <BloqueRubroAlertas
                        key={rubro}
                        rubro={rubro}
                        insumos={insumos}
                        expanded={bloquesAlertasAbiertos.has(rubro)}
                        onToggle={() => toggleBloqueAlertas(rubro)}
                        alertaExpanded={alertaExpanded}
                        setAlertaExpanded={setAlertaExpanded}
                        onOpenReceta={onOpenReceta}
                      />
                    ))}
                  </Stack>
                )}
            </Box>
          </GrupoAjustes>
        </Box>
      )}

      {/* ══ SUB-TAB 1 — GESTIÓN DE INSUMOS ══ */}
      {sinUso && (<>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5, mt: 1 }}>Gestión de insumos</Typography>
        <Grid container spacing={2.5}>
          {/* Acciones — espejo de artículos */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Card>
              <CardHeader icon={<ShoppingCartIcon />} title="Acciones"
                subtitle="Alta e importación de insumos" />
              <CardBody>
                <ActionRow icon={<AddIcon />} title="Nuevo insumo"
                  desc="Alta manual cuando el insumo todavía no llegó de tu punto de venta. Se genera un código provisorio que se reemplaza cuando llega.">
                  <PrimaryBtn icon={<AddIcon />} label="Nuevo insumo" onClick={onNuevoInsumo} tc={tc} />
                </ActionRow>
                <ActionRow icon={<CloudUploadIcon />} title="Importar desde archivo"
                  desc="Subí un CSV o Excel con insumos. El sistema detecta las columnas y te pide mapear las que no reconoce.">
                  <PrimaryBtn icon={<CloudUploadIcon />} label="Importar" onClick={onUploadInsumos} tc={tc} />
                </ActionRow>
                <ActionRow icon={<CategoryIcon />} title="Importar rubros de insumos"
                  desc="Subí una tabla con códigos y nombres de rubros para categorizar tus insumos.">
                  <PrimaryBtn icon={<CategoryIcon />} label="Importar rubros"
                    onClick={onUploadInsumosRubros} tc={tc} />
                </ActionRow>
                <ActionRow icon={<DeleteForeverIcon />} title="Borrar recetas masivas"
                  desc="Borrá todas las recetas de insumos elaborados o las de una agrupación específica. Acción irreversible.">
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

          {/* ¿Cómo funciona? — espejo de artículos */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Card>
              <CardHeader icon={<TuneIcon />} title="¿Cómo funciona el SKU?" />
              <CardBody>
                <HowItWorks tc={tc} steps={[
                  { n: '1', t: 'Alta manual', d: 'Se genera LAZ-{biz}-{timestamp} como código provisorio.' },
                  { n: '2', t: 'Llega del punto de venta', d: 'Busca coincidencias por nombre y rubro.' },
                  { n: '3', t: 'Reconciliación', d: 'Si hay match, reemplaza el SKU por el código oficial.' },
                  { n: '4', t: 'Si no llega', d: 'Queda activo con el código de Lazarillo.' },
                ]} />
              </CardBody>
            </Card>
          </Grid>

          {/* Lotes de insumos — ancho completo, espejo de artículos */}
          <Grid size={{ xs: 12 }}>
            <LotesPanelInsumos businessId={businessId} onUpload={onUploadInsumos} />
          </Grid>
        </Grid>
      </>)}

      {/* ══ COMPRAS (solo Config sin uso) ══ */}
      {sinUso && (<>
        <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5, mt: 3 }}>Compras</Typography>
      <Grid container spacing={2.5}>
          {sinUso && (<>
          {/* Importar compras — espejo de "Importar ventas" */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Card>
              <CardHeader icon={<CloudUploadIcon />} title="Importar compras"
                subtitle="Si tu punto de venta no está conectado o para datos históricos" />
              <CardBody>
                <Stack spacing={2.5}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                    Subí un informe de compras en CSV o Excel. El importador detecta las columnas y te guía para mapear las que no reconoce.
                  </Typography>
                  <ColChips
                    requeridas={['Fecha', 'Código', 'Cantidad', 'Importe']}
                    opcionales={['Nombre', 'Proveedor', 'Precio unit.', 'Medida']}
                  />
                  <PrimaryBtn icon={<CloudUploadIcon />} label="Importar compras"
                    onClick={() => abrirEquivalencias('compras')} tc={tc} />
                </Stack>
              </CardBody>
            </Card>
          </Grid>

          {/* ¿Cómo funciona? — espejo de ventas */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Card>
              <CardHeader icon={<TuneIcon />} title="¿Cómo funciona?" />
              <CardBody>
                <HowItWorks tc={tc} steps={[
                  { n: '1', t: 'Subís el archivo', d: 'CSV o Excel exportado desde tu sistema de compras.' },
                  { n: '2', t: 'Detección automática', d: 'El sistema identifica las columnas y muestra una vista previa.' },
                  { n: '3', t: 'Mapeo manual', d: 'Si falta una columna requerida, la asignás manualmente.' },
                  { n: '4', t: 'Importación', d: 'Los datos quedan disponibles para el análisis de costos.' },
                ]} />
              </CardBody>
            </Card>
          </Grid>

          </>)}
          {/* Lotes de compras — ancho completo, espejo de lotes de ventas */}
          {sinUso && (
          <Grid size={{ xs: 12 }}>
            <Card>
              <CardHeader icon={<ReceiptLongIcon />} title="Lotes de compras importados"
                subtitle="Historial de importaciones" />
              <CardBody>
                <LotesPanel businessId={businessId} lotesTipo="compras" allBusinesses={allBusinesses} />
              </CardBody>
            </Card>
          </Grid>
          )}
      </Grid>
      </>)}

      <DeleteRecetasModal
        open={deleteRecetasOpen}
        onClose={() => setDeleteRecetasOpen(false)}
        businessId={businessId}
        tipo="elaborado"
        themeColor={tc}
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
              <Alert severity="info" sx={{ py: 0.5, fontSize: '0.78rem' }}>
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
    </Box>
  );
}