// src/componentes/Buscador.jsx
/* eslint-disable no-unused-vars */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import CopiarLinkArticulo from './CopiarLinkArticulo';

export default function Buscador({
  value = '',
  opciones = [],
  placeholder = 'Buscar…',
  onPick,
  onChange,
  clearOnFocus = false,
  clearOnPick = true,
  autoFocusAfterPick = false,
  noResultsText = null,  // ej: "No se encontraron artículos"
  conCopiar = false,     // 📋 al lado del chip ARTÍCULO / INSUMO: copia código + nombre + link (Diego 07/12/2026)
}) {
  const [inputValue, setInputValue] = useState(value || '');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setInputValue(value || '');
  }, [value]);

  // ========= helpers =========
  const normalize = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const tokenize = (s) => normalize(s).split(' ').filter(Boolean);
  // Códigos: se comparan solo letras y números, así «L-1284», «l1284» y «1284» encuentran el mismo
  // (Diego 07/12/2026: «si lo busco con guion el producto no aparece»).
  const compacto = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

  function scoreMatch(nombre, query) {
    const q = normalize(query);
    if (!q) return { tier: 999, pos: 999, len: 999 };

    const qTokens = tokenize(q);
    const tokens = tokenize(nombre);
    // 1) palabra exacta (cualquier posición)
    let bestExactPos = 999;
    for (const qt of qTokens) {
      const pos = tokens.findIndex(t => t === qt);
      if (pos !== -1) bestExactPos = Math.min(bestExactPos, pos);
    }
    if (bestExactPos !== 999) return { tier: 0, pos: bestExactPos, len: tokens[bestExactPos]?.length ?? 999 };

    // 2) prefijo de palabra
    let bestPrefixPos = 999;
    for (const qt of qTokens) {
      const pos = tokens.findIndex(t => t.startsWith(qt));
      if (pos !== -1) bestPrefixPos = Math.min(bestPrefixPos, pos);
    }
    if (bestPrefixPos !== 999) return { tier: 1, pos: bestPrefixPos, len: tokens[bestPrefixPos]?.length ?? 999 };

    // 3) substring en el string completo
    const hay = normalize(nombre);
    const idx = hay.indexOf(q);
    if (idx !== -1) return { tier: 2, pos: idx, len: q.length };

    return { tier: 999, pos: 999, len: 999 };
  }

  function sortOptions(options, query) {
    return [...options].sort((a, b) => {
      const sa = scoreMatch(a.nombre, query);
      const sb = scoreMatch(b.nombre, query);

      if (sa.tier !== sb.tier) return sa.tier - sb.tier;
      if (sa.pos !== sb.pos) return sa.pos - sb.pos;
      if (sa.len !== sb.len) return sa.len - sb.len;

      return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' });
    });
  }

  const escapeRegExp = (s) =>
    String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const renderHighlighted = (text, query) => {
    const t = String(text || '');
    const q = String(query || '').trim();
    if (!q) return t;

    const tokens = q.split(/\s+/).filter(Boolean).map(escapeRegExp);
    if (!tokens.length) return t;

    const re = new RegExp(`(${tokens.join('|')})`, 'ig');
    const parts = t.split(re);

    return (
      <span>
        {parts.map((part, i) => {
          const isMatch = re.test(part);
          re.lastIndex = 0;
          return isMatch ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>;
        })}
      </span>
    );
  };

  // ========= indexar opciones (para buscar rápido y consistente) =========
  const opts = useMemo(() => {
    const raw = Array.isArray(opciones) ? opciones : [];
    const out = [];
    const seen = new Set();

    for (const o of raw) {
      const label = String(o?.nombre ?? o?.label ?? o ?? '').trim();
      if (!label) continue;

      const idKey = String(o?.id ?? o?.value ?? label);
      const key = `${idKey}::${label.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const norm = normalize(label);
      const words = norm ? norm.split(' ') : [];

      const codigoRaw = o?.codigo ?? o?.codigo_maxi ?? '';
      const codigoStr = String(codigoRaw).trim();

      out.push({
        ...((typeof o === 'object' && o) ? o : { value: o }),
        _label: label,
        _norm: norm,
        _words: words,
        _codigo: codigoStr, // ✅ código para búsqueda y display
      });
    }

    return out;
  }, [opciones]);

  // ========= scoring =========
  const scoreOption = useCallback((opt, qNorm, qTokens) => {
    const text = opt?._norm || '';
    if (!text) return -Infinity;

    // ✅ Match directo por código — prioridad máxima
    const codigoNorm = compacto(opt?._codigo);
    const qCod = compacto(qNorm);
    if (codigoNorm && qCod) {
      if (codigoNorm === qCod) return 1200;        // código exacto
      if (codigoNorm.startsWith(qCod)) return 950; // prefijo de código
      if (codigoNorm.includes(qCod)) return 700;   // código contiene query
    }

    // match ALL tokens (pero con regla para tokens de 1 char)
    for (const t of qTokens) {
      if (!t) continue;

      if (t.length === 1) {
        // para 1 letra: exigir inicio de palabra (evita "ch" o "cheddar" ganando por la h)
        const ok = opt._words?.some((w) => w.startsWith(t));
        if (!ok) return -Infinity;
      } else {
        if (!text.includes(t)) return -Infinity;
      }
    }

    let score = 0;

    // 1) match fuerte por frase completa
    if (text === qNorm) score += 1000;
    else if (text.startsWith(qNorm)) score += 700;
    else if (text.includes(qNorm)) score += 250;

    // 2) match por tokens / inicio de palabra
    for (const t of qTokens) {
      if (!t) continue;
      const startsWord = opt._words?.some((w) => w.startsWith(t));
      if (startsWord) score += 180;

      // bonus si aparece temprano
      const pos = text.indexOf(t);
      if (pos === 0) score += 120;
      else if (pos > 0 && pos < 5) score += 40;
    }

    // 3) tie-breakers: más corto suele ser más “exacto”
    score -= Math.min(40, text.length * 0.2);

    return score;
  }, []);

  // ========= filtro + ranking =========
  const filterOptions = useCallback((options, state) => {
    const qNorm = normalize(state.inputValue);
    if (!qNorm) return [];

    const qTokens = qNorm.split(' ').filter(Boolean);

    // score + sort
    const scored = [];
    for (const opt of options) {
      // ✅ Si matchea por código, incluir aunque no pase el filtro de tokens
      const codigoNorm = compacto(opt?._codigo);
      const qCod = compacto(qNorm);
      const matchesCodigo = codigoNorm && qCod && codigoNorm.includes(qCod);
      const s = scoreOption(opt, qNorm, qTokens);
      if (s === -Infinity && !matchesCodigo) continue;
      scored.push({ opt, s: s === -Infinity ? 100 : s }); // score mínimo si solo matchea código
    }

    scored.sort((a, b) => {
      if (b.s !== a.s) return b.s - a.s;
      // estable: label asc
      return String(a.opt._label).localeCompare(String(b.opt._label), 'es', { sensitivity: 'base', numeric: true });
    });

    const results = scored.slice(0, 120).map((x) => x.opt);

    // Si no hay resultados y hay texto, inyectar centinela para mostrar mensaje
    if (results.length === 0 && qNorm && noResultsText) {
      return [{ _isNoResults: true, _label: noResultsText, id: '__no_results__' }];
    }

    return results;
  }, [normalize, scoreOption, noResultsText]);

  // ========= handlers =========
  const handleFocus = useCallback(() => {
    if (clearOnFocus && inputValue) {
      setInputValue('');
      onChange?.('');
      setOpen(false);
      return;
    }
    setOpen(!!inputValue);
  }, [clearOnFocus, inputValue, onChange]);

  const handleInputChange = useCallback((_, newVal) => {
    const v = newVal ?? '';
    setInputValue(v);
    onChange?.(v);
    setOpen(!!v);
  }, [onChange]);

  const handleChange = useCallback((_, opt, reason) => {
    if (reason === 'selectOption' && opt) {
      // bloquear el centinela "sin resultados"
      if (opt?._isNoResults) return;

      onPick?.(opt);

      if (clearOnPick) {
        setInputValue('');
        onChange?.('');
        setOpen(false);
      } else {
        setOpen(true);
      }

      if (autoFocusAfterPick) {
        setOpen(true);
        setTimeout(() => {
          inputRef.current?.focus();
          setOpen(true);
        }, 0);
      }
    }
  }, [onPick, onChange, clearOnPick, autoFocusAfterPick]);

  return (
    <Autocomplete
      freeSolo
      autoHighlight
      open={open}
      onOpen={() => setOpen(!!inputValue)}
      onClose={(_, reason) => {
        if (reason === 'selectOption' && autoFocusAfterPick) return;
        setOpen(false);
      }}
      options={opts}
      filterOptions={filterOptions}
      getOptionLabel={(o) => String(o?._label ?? o?.nombre ?? o?.label ?? o ?? '')}
      isOptionEqualToValue={(a, b) =>
        String(a?.id ?? a?.value ?? a?._label ?? a) === String(b?.id ?? b?.value ?? b?._label ?? b)
      }
      inputValue={inputValue}
      onInputChange={handleInputChange}
      onChange={handleChange}
      clearOnEscape
      forcePopupIcon={false}
      noOptionsText={
        noResultsText && inputValue.trim()
          ? noResultsText
          : 'Sin resultados'
      }
      renderOption={(props, option) => {
        // React warning: no spread de key
        const { key, ...rest } = props;

        // Centinela "sin resultados" — mostrar deshabilitado, no seleccionable
        if (option?._isNoResults) {
          return (
            <li
              key="__no_results__"
              {...rest}
              onClick={(e) => e.preventDefault()}
              style={{ pointerEvents: 'none', color: 'var(--color-fg-muted, #9ca3af)', fontStyle: 'italic', fontSize: '0.875rem', padding: '8px 16px' }}
            >
              {option._label}
            </li>
          );
        }

        const label = String(option?._label ?? option?.nombre ?? option?.label ?? option ?? '');
        const codigo = String(option?._codigo ?? '');

        // ✅ key estable y única (prioriza id/value; si no, label + índice del option)
        const uniq =
          option?.id ?? option?.value ?? option?._id ?? option?._key ?? null;

        // fallback seguro si no hay id: combinar label normalizado + data-option-index
        const fallbackKey = `${option?._norm ?? label.toLowerCase()}::${rest['data-option-index'] ?? ''}`;

        const tipo = option?.tipo; // 'articulo' | 'insumo' | undefined

        return (
          <li key={String(uniq ?? fallbackKey)} {...rest} style={{ display: 'flex', alignItems: 'center', gap: 6, ...rest.style }}>
            {codigo && (
              <span style={{
                fontSize: '0.72rem', color: '#9ca3af', fontVariantNumeric: 'tabular-nums',
                minWidth: 36, flexShrink: 0, textAlign: 'right',
              }}>
                {renderHighlighted(codigo, inputValue)}
              </span>
            )}
            <span style={{ flex: 1 }}>
              {renderHighlighted(label, inputValue)}
            </span>
            {tipo && (
              <span style={{
                fontSize: '0.62rem', fontWeight: 700, padding: '2px 6px',
                borderRadius: 4, textTransform: 'uppercase', letterSpacing: '0.04em',
                flexShrink: 0,
                color: option?.esPromo ? '#6d28d9' : (tipo === 'articulo' ? '#1e40af' : '#92400e'),
                background: option?.esPromo ? 'rgba(124,58,237,0.12)' : (tipo === 'articulo' ? 'rgba(59,130,246,0.12)' : 'rgba(245,158,11,0.12)'),
              }}>
                {option?.esPromo ? 'Promoción' : (tipo === 'articulo' ? 'Artículo' : 'Insumo')}
              </span>
            )}
            {conCopiar && (tipo === 'articulo' || tipo === 'insumo') && (
              <CopiarLinkArticulo id={option?.id} nombre={label} tipo={tipo} codigo={codigo || null} size={14} color="#64748b" />
            )}
          </li>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          inputRef={inputRef}
          placeholder={placeholder}
          size="small"
          onFocus={handleFocus}
        />
      )}
    />
  );
}