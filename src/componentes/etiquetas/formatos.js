// src/componentes/etiquetas/formatos.js
// Formatos de etiqueta por negocio (usuaria 01/12/2026) y armado del documento para imprimir desde el navegador,
// con cualquier impresora (Brother, Zebra, térmica genérica o una común con hoja A4). Con impresora de etiquetas
// cada etiqueta es una página del tamaño exacto del rollo (la impresora corta entre una y otra); con hoja A4
// van varias por hoja para recortar o pegar.
import { http } from '@/servicios/apiBusinesses';
import { conSucursal } from '@/servicios/apiProduccion';

export const FORMATOS = [
  { id: 'a4', nombre: 'Hoja A4 · impresora común', detalle: 'Varias por hoja (63,5 × 38 mm) para recortar o en hojas autoadhesivas. Funciona con cualquier impresora.', ancho: 63.5, alto: 38.1, hoja: true },
  { id: 'brother62', nombre: 'Brother 62 mm continuo (DK-22205)', detalle: 'Rollo continuo: 1 etiqueta por corte, largo compacto editable.', ancho: 62, alto: 34, largo: true },
  { id: 'brother29x62', nombre: 'Brother 29 × 62 mm (DK-11209)', ancho: 62, alto: 29 },
  { id: 'brother29x90', nombre: 'Brother 29 × 90 mm (DK-11201)', ancho: 90, alto: 29 },
  { id: 'termica50x25', nombre: 'Térmica 50 × 25 mm', ancho: 50, alto: 25 },
  { id: 'termica60x40', nombre: 'Térmica 60 × 40 mm', ancho: 60, alto: 40 },
  { id: 'medida', nombre: 'A medida', detalle: 'Ancho y alto en milímetros (1 etiqueta por corte).', ancho: 60, alto: 34, medida: true },
];

export const CONFIG_INICIAL = { formato: 'a4', ancho_mm: null, alto_mm: null, con_logo: false, configurado: false };

export function medidas(cfg) {
  const f = FORMATOS.find((x) => x.id === cfg?.formato) || FORMATOS[0];
  // cualquier formato se puede ajustar (usuaria 04/12/2026); sin ajuste, la medida de fábrica
  const n = (v) => Number(String(v ?? '').replace(',', '.')) || 0;
  const ancho = n(cfg?.ancho_mm) || f.ancho;
  const alto = n(cfg?.alto_mm) || f.alto;
  return { ancho, alto, hoja: !!f.hoja, nombre: f.nombre };
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * Una etiqueta: { titulo, texto, lineas: [{ k, v, grande }], pie: [izq, der], nota }, o { titulo, centrado, grande }
 * (fecha suelta / texto personalizado).
 * Producción, insumo, personalizada y mantenimiento usan la misma estructura.
 */
export function htmlEtiqueta(e, logo) {
  // Centrada (fecha suelta o texto personalizado): solo el texto, lo más grande que entre.
  if (e.centrado) {
    return `<div class="et cen">${logo ? `<img class="logo" src="${esc(logo)}" alt="">` : ''}<div class="cent${e.grande ? ' g' : ''}">${esc(e.titulo)}</div></div>`;
  }
  return `<div class="et">
    <div class="cab">${logo ? `<img class="logo" src="${esc(logo)}" alt="">` : ''}<div class="nom">${esc(e.titulo)}</div></div>
    ${e.texto ? `<div class="txt">${esc(e.texto)}</div>` : ''}
    ${(e.lineas || []).filter((l) => l && (l.v || l.v === 0)).map((l) => `<div class="fila${l.grande ? ' g' : ''}"><span>${esc(l.k)}</span><b>${esc(l.v)}</b></div>`).join('')}
    ${e.pie && (e.pie[0] || e.pie[1]) ? `<div class="pie"><span>${esc(e.pie[0] || '')}</span><span>${esc(e.pie[1] || '')}</span></div>` : ''}
    ${e.nota ? `<div class="nota">${esc(e.nota)}</div>` : ''}
  </div>`;
}

/** Documento completo (para imprimir o para la vista previa). */
export function documento({ cfg, etiquetas, titulo = 'Etiquetas', logo = null, imprimir = true }) {
  const { ancho, alto, hoja } = medidas(cfg);
  // Todo escala con el tamaño real de la etiqueta, aprovechando el ancho sin dejar huecos grandes adentro.
  const k = Math.max(0.6, Math.min(1.6, Math.min(alto / 34, ancho / 56)));
  const pt = (n) => `${(n * k).toFixed(1)}pt`;
  const conLogo = cfg?.con_logo && logo;
  // 0,5 mm de resguardo al imprimir en rollo evita que el redondeo de Chrome dispare una página en blanco extra.
  const altoEt = imprimir && !hoja ? Math.max(10, alto - 0.5) : alto;
  // Las impresoras térmicas/Brother tienen ~2,5-3 mm no imprimibles en los bordes del rollo: sin este resguardo
  // al imprimir con Márgenes: Ninguno se cortan las primeras letras de la izquierda y arriba.
  const padV = (hoja ? Math.max(1.5, 2 * k) : Math.max(2.5, 3 * k)).toFixed(1);
  const padH = (hoja ? Math.max(2, 2.5 * k) : Math.max(3, 3.5 * k)).toFixed(1);
  const css = `
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact; ${imprimir ? '' : 'overflow: hidden;'} ${hoja ? '' : `width: ${ancho}mm;`} }
    ${hoja ? '@page { size: A4; margin: 8mm; } .hoja { display: flex; flex-wrap: wrap; gap: 2mm; }'
    : `@page { size: ${ancho}mm ${alto}mm; margin: 0; } .et { page-break-after: always; break-after: page; } .et:last-child { page-break-after: auto; break-after: auto; }`}
    .et { width: ${ancho}mm; height: ${altoEt.toFixed(1)}mm; max-height: ${altoEt.toFixed(1)}mm; padding: ${padV}mm ${padH}mm; overflow: hidden;
          display: flex; flex-direction: column; gap: ${(0.5 * k).toFixed(1)}mm; ${hoja ? 'border: 1px dashed #888; border-radius: 2mm;' : ''} page-break-inside: avoid; break-inside: avoid; }
    .cab { display: flex; align-items: center; gap: 1.5mm; flex-shrink: 0; } .logo { height: ${(6.5 * k).toFixed(1)}mm; max-width: ${(15 * k).toFixed(1)}mm; object-fit: contain; }
    .nom { font-weight: 800; font-size: ${pt(10.5)}; line-height: 1.14; max-height: 2.35em; overflow: hidden; }
    .txt { font-size: ${pt(8.5)}; line-height: 1.12; overflow: hidden; flex-shrink: 0; }
    .fila { display: flex; justify-content: space-between; align-items: baseline; gap: 2mm; font-size: ${pt(8.8)}; line-height: 1.14; flex-shrink: 0; } .fila.g b { font-size: ${pt(11.5)}; }
    .pie { margin-top: auto; padding-top: ${(0.6 * k).toFixed(1)}mm; border-top: 0.25mm solid #bbb; display: flex; justify-content: space-between; gap: 2mm; font-size: ${pt(7.2)}; line-height: 1.14; flex-shrink: 0; }
    .nota { font-size: ${pt(7)}; line-height: 1.14; flex-shrink: 0; }
    .et.cen { align-items: center; justify-content: center; text-align: center; }
    .cent { font-weight: 800; font-size: ${pt(13)}; line-height: 1.12; white-space: pre-line; overflow: hidden; overflow-wrap: anywhere; }
    .cent.g { font-size: ${pt(26)}; letter-spacing: 0.5pt; }`;
  const cuerpo = etiquetas.map((e) => htmlEtiqueta(e, conLogo ? logo : null)).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${css}</style></head>
    <body>${hoja ? `<div class="hoja">${cuerpo}</div>` : cuerpo}
    ${imprimir ? '<script>window.onload = function () { setTimeout(function () { window.print(); }, 150); };</script>' : ''}</body></html>`;
}

/** Abre la ventana de impresión con N copias de cada etiqueta. */
export function imprimir({ cfg, etiquetas, copias = 1, titulo, logo }) {
  const n = Math.max(1, Math.min(200, Number(copias) || 1));
  const todas = etiquetas.flatMap((e) => Array.from({ length: n }, () => e));
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(documento({ cfg, etiquetas: todas, titulo, logo }));
  w.document.close();
  return true;
}

const base = (bid) => `/businesses/${bid}/etiquetas`;
export const EtiquetasAPI = {
  config: (bid) => http(conSucursal(`${base(bid)}/config`), { cache: false }),
  guardar: (bid, body) => http(conSucursal(`${base(bid)}/config`), { method: 'PUT', body }),
  registrar: (bid, body) => http(conSucursal(`${base(bid)}/impresiones`), { method: 'POST', body }).catch(() => null),
  historial: (bid) => http(conSucursal(`${base(bid)}/impresiones`), { cache: false }),
  // Cola de impresión de cocina (celular → compu fija con Brother)
  cola: (bid) => http(conSucursal(`${base(bid)}/cola`), { cache: false }),
  encolar: (bid, body) => http(conSucursal(`${base(bid)}/cola`), { method: 'POST', body }),
  marcarColaImpresa: (bid, id) => http(conSucursal(`${base(bid)}/cola/${id}/imprimir`), { method: 'POST' }),
  descartarCola: (bid, id) => http(conSucursal(`${base(bid)}/cola/${id}`), { method: 'DELETE' }),
};
