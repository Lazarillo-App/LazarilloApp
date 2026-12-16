import React from 'react';
import { Tooltip } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import useCelular from '@/componentes/base/useCelular';
import { codigoPosArticulo } from '@/utils/codigoArticulo';

// Link único de cada artículo e insumo (Diego 07/12/2026: «que cada artículo tenga un link único en
// Lazarillo, así si me lo pasás y lo clickeo me lleva»). Formato corto: <sitio>/a/<negocio>-<código>
// para artículos (los creados en Lazarillo llevan L: …/a/147-L1284) y <sitio>/i/<negocio>-<código>
// para insumos. Va el negocio porque los POS repiten códigos entre locales.
// Las rutas /a/:clave e /i/:clave (IrAlArticulo.jsx) cambian al negocio si hace falta y abren el ítem.

// eslint-disable-next-line react-refresh/only-export-components
export const codigoArticulo = (id, item = null) => codigoPosArticulo(id, item);

// eslint-disable-next-line react-refresh/only-export-components
export function linkArticulo(id, bizId, tipo = 'articulo') {
  let biz = bizId;
  if (!biz) { try { biz = localStorage.getItem('activeBusinessId'); } catch { biz = null; } }
  const n = Number(id);
  const clave = `${biz}-${n < 0 ? `L${-n}` : n}`;
  return `${window.location.origin}/${tipo === 'insumo' ? 'i' : 'a'}/${clave}`;
}

// «1565 · Brioche Ribswich · https://lazarillo.com.ar/a/147-1565»
// eslint-disable-next-line react-refresh/only-export-components
export const textoArticulo = (id, nombre, bizId, tipo = 'articulo', codigo = null) =>
  [codigo || codigoArticulo(id), String(nombre || '').trim(), linkArticulo(id, bizId, tipo)].filter(Boolean).join(' · ');

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { /* sin permiso: a mano */ }
  try {
    const t = document.createElement('textarea');
    t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    return true;
  } catch { return false; }
}

// Botón 📋: copia código + nombre + link. No dispara lo que haya debajo (fila del buscador, encabezado).
// En el celular el área para tocar es de 44 px (sin agrandar la fila: márgenes negativos).
export default function CopiarLinkArticulo({ id, nombre, bizId, tipo = 'articulo', codigo = null, size = 15, color = 'inherit', sx, dataTour }) {
  const [ok, setOk] = React.useState(false);
  const celular = useCelular();
  if (id == null || Number(id) === 0) return null;
  const parar = (e) => { e.preventDefault(); e.stopPropagation(); };
  const onClick = async (e) => {
    parar(e);
    if (await copiar(textoArticulo(id, nombre, bizId, tipo, codigo))) { setOk(true); setTimeout(() => setOk(false), 1400); }
  };
  const Icono = ok ? CheckIcon : ContentCopyIcon;
  const lado = celular ? 44 : size + 13;
  const quien = tipo === 'insumo' ? 'del insumo' : 'del artículo';
  return (
    <Tooltip arrow title={ok ? 'Copiado' : 'Copiar código, nombre y link'}>
      <button type="button" data-tour={dataTour} onMouseDown={parar} onClick={onClick} aria-label={`Copiar código, nombre y link ${quien}`}
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: lado, height: lado,
          margin: celular ? '-8px -6px' : 0, flexShrink: 0, border: 'none', borderRadius: 6, background: 'transparent',
          color: ok ? '#1a7f5a' : color, cursor: 'pointer', padding: 0, opacity: ok ? 1 : 0.75, ...sx }}>
        <Icono sx={{ fontSize: size }} />
      </button>
    </Tooltip>
  );
}
