// src/componentes/configuracion/ListaAjustes.jsx
// Lista de ajustes de Configuración (Diego 15/12/2026, opción A): una fila por ajuste, con un
// ícono celeste a la izquierda, el nombre y una línea gris que explica, y el control a la
// derecha. Se guarda solo (al salir del campo, con Enter o al elegir): sin botones Guardar.
// Después de guardar, la fila muestra «Guardado · Deshacer» unos segundos.
import React from 'react';
import { Box, Stack, Typography, TextField, InputAdornment, Chip, CircularProgress } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

export const CELESTE = '#5BC2EA';
export const CELESTE_SUAVE = '#EAF7FC';
export const CELESTE_OSCURO = '#1E8DB8';
const NAVY = '#0f172a';

/** Título de grupo (barrita celeste + texto en mayúsculas) y la caja blanca con sus filas. */
export function GrupoAjustes({ titulo, accion, children, sx }) {
  return (
    <Box sx={{ mb: 3, ...sx }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1, ml: 0.5, minHeight: 24 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Box sx={{ width: 4, height: 16, borderRadius: 2, bgcolor: CELESTE }} />
          <Typography sx={{ fontFamily: 'Sora, sans-serif', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '.08em', color: CELESTE_OSCURO, textTransform: 'uppercase' }}>
            {titulo}
          </Typography>
        </Stack>
        {accion}
      </Stack>
      <Box sx={{ bgcolor: '#fff', border: '1px solid #e5e7eb', borderRadius: 2.5, overflow: 'hidden', boxShadow: '0 1px 2px rgba(15,23,42,.04)' }}>
        {children}
      </Box>
    </Box>
  );
}

/** Marca «Guardado · Deshacer» de una fila. */
function MarcaGuardado({ onDeshacer }) {
  return (
    <Chip size="small" icon={<CheckIcon sx={{ fontSize: 14 }} />}
      label={onDeshacer ? 'Guardado · Deshacer' : 'Guardado'}
      onClick={onDeshacer || undefined}
      sx={{ height: 22, fontSize: '0.7rem', bgcolor: '#ecfdf5', color: '#047857', cursor: onDeshacer ? 'pointer' : 'default', '& .MuiChip-icon': { color: '#047857' } }} />
  );
}

/**
 * Una fila. `estado`: undefined | 'guardando' | { onDeshacer } (recién guardado).
 * `abajo`: contenido a todo el ancho debajo de la fila (sugerencias, listas).
 */
export function FilaAjuste({ icono, titulo, ayuda, children, estado, abajo, ultimo }) {
  return (
    <Box sx={{ px: 2.5, py: 1.75, borderBottom: ultimo ? 'none' : '1px solid #f1f5f9' }}>
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '40px minmax(0,1fr)', md: '40px minmax(0,1fr) auto' },
        alignItems: 'center', columnGap: { xs: 1.5, md: 2.5 }, rowGap: 1.25,
      }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: CELESTE_SUAVE, color: CELESTE_OSCURO, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {icono && React.cloneElement(icono, { sx: { fontSize: 20 } })}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography sx={{ fontWeight: 600, fontSize: '0.92rem', color: NAVY }}>{titulo}</Typography>
            {estado === 'guardando' && <CircularProgress size={14} sx={{ color: CELESTE }} />}
            {estado && estado !== 'guardando' && <MarcaGuardado onDeshacer={estado.onDeshacer} />}
          </Stack>
          {ayuda && <Typography sx={{ fontSize: '0.8rem', color: '#64748b', mt: 0.25 }}>{ayuda}</Typography>}
        </Box>
        {children && (
          <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, display: 'flex', alignItems: 'center', gap: 1, justifyContent: { md: 'flex-end' }, flexWrap: 'wrap' }}>
            {children}
          </Box>
        )}
      </Box>
      {abajo && <Box sx={{ mt: 1.25, ml: { xs: 0, md: '60px' } }}>{abajo}</Box>}
    </Box>
  );
}

/**
 * Campo numérico con la unidad adentro. Se confirma al salir del campo o con Enter:
 * llama a onConfirmar(numero) solo si cambió. Esc vuelve al valor guardado.
 */
export function CampoAjuste({ valor, unidad, onConfirmar, ancho = 120, min = 0, max = 100, etiqueta, disabled }) {
  const [texto, setTexto] = React.useState(valor ?? '');
  React.useEffect(() => { setTexto(valor ?? ''); }, [valor]);
  const confirmar = () => {
    const limpio = String(texto).replace(',', '.').trim();
    if (limpio === '' || String(limpio) === String(valor ?? '')) { setTexto(valor ?? ''); return; }
    let n = Number(limpio);
    if (!Number.isFinite(n)) { setTexto(valor ?? ''); return; }
    n = Math.min(max, Math.max(min, n));
    if (String(n) === String(valor ?? '')) { setTexto(valor ?? ''); return; }
    setTexto(String(n));
    onConfirmar?.(n);
  };
  return (
    <TextField size="small" value={texto} disabled={disabled}
      onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ''))}
      onBlur={confirmar}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.target.blur();
        if (e.key === 'Escape') { setTexto(valor ?? ''); setTimeout(() => e.target.blur(), 0); }
      }}
      inputProps={{ inputMode: 'decimal', 'aria-label': etiqueta }}
      InputProps={unidad ? { endAdornment: <InputAdornment position="end"><Box component="span" sx={{ color: CELESTE_OSCURO, fontWeight: 700, fontSize: '0.85rem' }}>{unidad}</Box></InputAdornment> } : undefined}
      sx={{
        width: ancho,
        '& .MuiInputBase-root': { height: { xs: 44, md: 40 }, bgcolor: '#fff' },
        '& input': { textAlign: 'right', fontWeight: 700, color: NAVY, fontVariantNumeric: 'tabular-nums' },
        '& .MuiOutlinedInput-root:hover fieldset, & .MuiOutlinedInput-root.Mui-focused fieldset': { borderColor: CELESTE },
      }} />
  );
}

/** Botones de opción única (segmentos). opciones: [{ value, label }]. */
export function SegmentosAjuste({ opciones, valor, onElegir, disabled }) {
  return (
    <Box role="radiogroup" sx={{
      // En el celular: grilla pareja a todo el ancho (hasta 3 por renglón); en la compu, en línea.
      display: { xs: 'grid', md: 'inline-flex' }, width: { xs: '100%', md: 'auto' },
      gridTemplateColumns: `repeat(${Math.min(opciones.length, 3)}, minmax(0, 1fr))`, gap: { xs: 0.4, md: 0 },
      borderRadius: 2, p: 0.4, bgcolor: CELESTE_SUAVE, opacity: disabled ? 0.6 : 1,
    }}>
      {opciones.map((o) => {
        const sel = String(o.value) === String(valor);
        return (
          <Box key={String(o.value)} role="radio" aria-checked={sel} tabIndex={0}
            onClick={() => !disabled && !sel && onElegir?.(o.value)}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !disabled && !sel) { e.preventDefault(); onElegir?.(o.value); } }}
            sx={{
              minHeight: { xs: 40, md: 32 }, height: { md: 32 }, px: { xs: 1, md: 1.5 }, py: { xs: 0.5, md: 0 }, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', lineHeight: 1.2, borderRadius: 1.5,
              fontSize: '0.8rem', fontWeight: 600, cursor: disabled ? 'default' : 'pointer', userSelect: 'none', whiteSpace: { xs: 'normal', md: 'nowrap' },
              bgcolor: sel ? CELESTE : 'transparent', color: sel ? '#fff' : CELESTE_OSCURO,
              boxShadow: sel ? '0 1px 3px rgba(30,141,184,.35)' : 'none',
              '&:hover': sel ? {} : { bgcolor: 'rgba(91,194,234,.18)' },
            }}>
            {o.label}
          </Box>
        );
      })}
    </Box>
  );
}

export const sxSwitchCeleste = {
  '& .MuiSwitch-switchBase.Mui-checked': { color: CELESTE },
  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: CELESTE, opacity: 1 },
};

export const sxBotonCeleste = {
  height: { xs: 44, md: 40 }, borderRadius: 2, textTransform: 'none', fontWeight: 700, boxShadow: 'none',
  bgcolor: CELESTE, color: '#fff', '&:hover': { bgcolor: CELESTE_OSCURO, boxShadow: 'none' },
};

/**
 * Estado «Guardado · Deshacer» por fila. marcar(clave, deshacer) lo muestra 7 s;
 * guardando(clave) muestra el spinner. estadoDe(clave) va al prop `estado` de FilaAjuste.
 */
export function useEstadoAjustes() {
  const [estados, setEstados] = React.useState({});
  const timers = React.useRef({});
  React.useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  const limpiar = React.useCallback((clave) => {
    clearTimeout(timers.current[clave]);
    setEstados((s) => { const n = { ...s }; delete n[clave]; return n; });
  }, []);
  const guardando = React.useCallback((clave) => {
    clearTimeout(timers.current[clave]);
    setEstados((s) => ({ ...s, [clave]: 'guardando' }));
  }, []);
  const marcar = React.useCallback((clave, deshacer) => {
    clearTimeout(timers.current[clave]);
    setEstados((s) => ({ ...s, [clave]: { onDeshacer: deshacer ? () => { limpiar(clave); deshacer(); } : null } }));
    timers.current[clave] = setTimeout(() => limpiar(clave), 7000);
  }, [limpiar]);
  /** Corre guardar(); si devuelve algo distinto de false marca «Guardado» con su deshacer. */
  const correr = React.useCallback(async (clave, guardar, deshacer) => {
    guardando(clave);
    let ok = false;
    try { ok = (await guardar()) !== false; } catch { ok = false; }
    if (ok) marcar(clave, deshacer); else limpiar(clave);
  }, [guardando, marcar, limpiar]);
  return { estadoDe: (clave) => estados[clave], correr, limpiar };
}
