// src/paginas/RrhhCronogramasModales.jsx
// RRHH › Cronogramas — modales (asignar, fila completa, turno, fecha especial,
// + Semana, Vaciar, calendario) y la imagen para WhatsApp.
import React, { useState, useEffect, useMemo } from 'react';
import { RrhhAPI } from '../servicios/apiRrhh';
import CampoFecha from '../componentes/CampoFecha';
import {
  T,
  FT,
  FB,
  JORNADA_HS,
  DIAS,
  DC,
  MESES_C,
  dd2,
  isoDe,
  sumarDias,
  idDeSemana,
  startDeId,
  nroSemana,
  domingoDeHoy,
  TIPOS_FECHA,
  tipoNorm,
  etiquetaTipo,
  mesDeSemana,
  enMes,
  semanasDelMes,
  colorCat,
  horarioDe,
  coloresHorarios,
  horasEntre,
  normSector,
  esHabitual,
  Chip,
  Boton,
  nombreDe,
  nombreFila,
} from './RrhhCronogramasComun';
import logoLazarillo from '@/assets/brand/logo-dark.png';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';

/* ───────── imagen para WhatsApp (Canvas, siempre en modo día) ─────────
 * Dos PNG por espacio y semana: 1) cronograma de los turnos tildados,
 * 2) francos de la semana (sin eventuales, cuyo chip ya está en la grilla).
 */
// Tabla clásica: una fila por empleado, una columna por día. Cada uno encuentra su renglón
// sin nombres cortados; el día vacío es franco. Logo real (wordmark) en el pie.
const IMG = { W: 760, S: 2, P: 20, bg: '#FFFFFF', celda: '#E4F4FB', libre: '#F4F6F9', ink: '#15213E', acc: '#1E87B5', gris: '#5a6a82', pie: '#8aa0b5', esp: '#B97700', linea: '#E3E8EF' };
const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
const recortar = (ctx, txt, ancho) => {
  if (ctx.measureText(txt).width <= ancho) return txt;
  let t = txt;
  while (t.length > 1 && ctx.measureText(t + '…').width > ancho) t = t.slice(0, -1);
  return t + '…';
};
// «milagros» → «Milagros» (en la imagen todos los nombres igual)
const titular = (t) => String(t || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
let logoProm = null;
const cargarLogo = () => {
  if (!logoProm) {
    logoProm = new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im); im.onerror = () => ok(null);
      im.src = logoLazarillo;
    });
  }
  return logoProm;
};
// Logo del negocio (Cloudinary). Con crossOrigin la imagen no «ensucia» el canvas; si no carga,
// la imagen sale igual sin logo.
const logosNeg = new Map();
const cargarLogoNegocio = (url) => {
  if (!url) return Promise.resolve(null);
  if (!logosNeg.has(url)) {
    logosNeg.set(url, new Promise((ok) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      const t = setTimeout(() => ok(null), 4000);
      im.onload = () => { clearTimeout(t); ok(im); }; im.onerror = () => { clearTimeout(t); ok(null); };
      im.src = url;
    }));
  }
  return logosNeg.get(url);
};
function lienzo(H) {
  const cv = document.createElement('canvas');
  cv.width = IMG.W * IMG.S; cv.height = Math.round(H * IMG.S);
  const ctx = cv.getContext('2d'); ctx.scale(IMG.S, IMG.S);
  ctx.fillStyle = IMG.bg; ctx.fillRect(0, 0, IMG.W, H);
  return { cv, ctx };
}
const CAB_H = 46;
// Encabezado: logo del negocio (si tiene) + título + negocio · sucursal · semana
function cabeceraImg(ctx, titulo, sub, logoNeg) {
  const { P } = IMG; let x = P;
  if (logoNeg) {
    const L = 38; const y0 = P - 2;
    ctx.save(); rrect(ctx, x, y0, L, L, 9); ctx.clip();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y0, L, L);
    const k = Math.min(L / logoNeg.width, L / logoNeg.height); const w = logoNeg.width * k; const h = logoNeg.height * k;
    ctx.drawImage(logoNeg, x + (L - w) / 2, y0 + (L - h) / 2, w, h);
    ctx.restore();
    ctx.strokeStyle = IMG.linea; ctx.lineWidth = 1; rrect(ctx, x + 0.5, y0 + 0.5, L - 1, L - 1, 9); ctx.stroke();
    x += L + 11;
  }
  ctx.textAlign = 'left'; ctx.fillStyle = IMG.ink; ctx.font = "700 18px Sora, sans-serif"; ctx.fillText(titulo, x, P + 15);
  ctx.fillStyle = IMG.gris; ctx.font = "500 11.5px Archivo, sans-serif"; ctx.fillText(recortar(ctx, sub, IMG.W - P - x), x, P + 32);
}
const PIE_H = 26;
function pieImg(ctx, H, logo) {
  const { W, P } = IMG; const y = H - P - 4;
  ctx.strokeStyle = IMG.linea; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P, y - 14); ctx.lineTo(W - P, y - 14); ctx.stroke();
  ctx.fillStyle = IMG.pie; ctx.font = "400 9px Archivo, sans-serif"; ctx.textAlign = 'left';
  ctx.fillText('Hecho con Lazarillo Gestión · lazarillo.com.ar', P, y);
  if (logo) {
    const h = 10; const w = h * (logo.width / logo.height);
    ctx.globalAlpha = 0.55; ctx.drawImage(logo, W - P - w, y - h + 1, w, h); ctx.globalAlpha = 1;
  }
}
// grupos: [{ turno:{nombre,entrada}, filas:[{ nombre, celdas:{dia:{puesto,hora,colorHora,vacaciones,novedad}} }] }] · dias: [{nro, dc, ev, cerrado}]
function dibujarCronograma({ titulo, sub, dias, grupos, logo, logoNeg }) {
  const gs = grupos.filter((g) => g.filas.length);
  if (!gs.length) return null;
  const { W, P } = IMG;
  const NOM = 178; const GAP = 3; const FILA_BASE = 30; const FILA_NOV = 41;
  const colW = (W - P * 2 - NOM - GAP * 7) / 7;
  const hayEv = dias.some((d) => d.ev);
  const DIAS_H = hayEv ? 32 : 22;
  const altoFila = (f) => {
    for (let j = 0; j < 7; j++) {
      const c = f.celdas[j];
      if (!dias[j].cerrado && c && !c.vacaciones && c.novedad && c.novedad.tipo !== 'falto') return FILA_NOV;
    }
    return FILA_BASE;
  };
  const H = P + CAB_H + gs.reduce((a, g) => a + 22 + DIAS_H + g.filas.reduce((s, f) => s + altoFila(f) + GAP, 0) + 12, 0) + PIE_H + P;
  const { cv, ctx } = lienzo(H);
  cabeceraImg(ctx, titulo, sub, logoNeg);
  let y = P + CAB_H;
  gs.forEach((g) => {
    ctx.textAlign = 'left'; ctx.fillStyle = IMG.acc; ctx.font = "700 12px Sora, sans-serif";
    const tt = g.turno.nombre.toUpperCase(); ctx.fillText(tt, P, y + 13);
    if (g.turno.entrada) {
      const w = ctx.measureText(tt).width;
      ctx.fillStyle = IMG.gris; ctx.font = "500 11px Archivo, sans-serif"; ctx.fillText(`  entra ${g.turno.entrada}`, P + w, y + 13);
    }
    y += 22;
    // encabezado de días
    for (let j = 0; j < 7; j++) {
      const x = P + NOM + GAP + j * (colW + GAP); const d = dias[j];
      ctx.textAlign = 'center'; ctx.fillStyle = d.ev ? IMG.esp : IMG.gris; ctx.font = "700 11px Sora, sans-serif";
      ctx.fillText(`${d.dc} ${d.nro}${d.ev ? ' ★' : ''}`, x + colW / 2, y + 13);
      if (d.ev) { ctx.font = "600 8.5px Archivo, sans-serif"; ctx.fillText(recortar(ctx, d.ev, colW - 4), x + colW / 2, y + 25); }
    }
    y += DIAS_H;
    g.filas.forEach((f, fi) => {
      const FILA = altoFila(f);
      if (fi % 2 === 1) { ctx.fillStyle = '#FAFBFD'; ctx.fillRect(P, y - 1, W - P * 2, FILA + 2); }
      ctx.textAlign = 'left'; ctx.fillStyle = IMG.ink; ctx.font = "600 12.5px Archivo, sans-serif";
      ctx.fillText(recortar(ctx, titular(f.nombre), NOM - 8), P + 2, y + FILA / 2 + 4.5);
      for (let j = 0; j < 7; j++) {
        const x = P + NOM + GAP + j * (colW + GAP); const c = f.celdas[j];
        // día cerrado (27/11/2026): no es franco, el local no abre
        if (dias[j].cerrado || g.cerradoDias?.has(j)) { ctx.fillStyle = '#EEF1F5'; rrect(ctx, x, y, colW, FILA, 6); ctx.fill(); ctx.textAlign = 'center'; ctx.fillStyle = '#A9B6C6'; ctx.font = "600 10px Archivo, sans-serif"; ctx.fillText('cerrado', x + colW / 2, y + FILA / 2 + 3.5); continue; }
        // vacaciones: se muestra «Vacaciones» en lugar del horario habitual para no confundir en la imagen
        if (c?.vacaciones) {
          ctx.fillStyle = '#E6F6F6'; rrect(ctx, x, y, colW, FILA, 6); ctx.fill();
          ctx.strokeStyle = `${VACACIONES.color}55`; ctx.lineWidth = 1; rrect(ctx, x + 0.5, y + 0.5, colW - 1, FILA - 1, 6); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillStyle = VACACIONES.color; ctx.font = "700 10.5px Archivo, sans-serif";
          ctx.fillText('Vacaciones', x + colW / 2, y + FILA / 2 + 3.5);
          continue;
        }
        // ausencia marcada («Faltó»): tampoco debe salir como horario normal
        if (c?.novedad?.tipo === 'falto') {
          ctx.fillStyle = '#FDECEC'; rrect(ctx, x, y, colW, FILA, 6); ctx.fill();
          ctx.strokeStyle = `${c.novedad.color}55`; ctx.lineWidth = 1; rrect(ctx, x + 0.5, y + 0.5, colW - 1, FILA - 1, 6); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillStyle = c.novedad.color; ctx.font = "700 10.5px Archivo, sans-serif";
          ctx.fillText(c.novedad.corto, x + colW / 2, y + FILA / 2 + 3.5);
          continue;
        }
        ctx.fillStyle = c ? IMG.celda : IMG.libre; rrect(ctx, x, y, colW, FILA, 6); ctx.fill();
        ctx.textAlign = 'center';
        if (!c) { ctx.fillStyle = '#A9B6C6'; ctx.font = "500 10px Archivo, sans-serif"; ctx.fillText('franco', x + colW / 2, y + FILA / 2 + 3.5); continue; }
        // Lo que siempre está es la hora (Diego 12/11/2026): arriba la hora a la que entra
        // —la propia en su color, si no la del turno— y abajo, chico, el puesto si lo tiene.
        const h = c.hora || g.turno.entrada || 'Trabaja';
        const colH = c.hora ? (c.colorHora || IMG.acc) : IMG.ink;
        if (c.novedad) {
          ctx.fillStyle = colH; ctx.font = "700 11px Archivo, sans-serif"; ctx.fillText(recortar(ctx, h, colW - 6), x + colW / 2, y + 12);
          if (c.puesto) {
            ctx.fillStyle = IMG.acc; ctx.font = "600 9px Archivo, sans-serif"; ctx.fillText(recortar(ctx, c.puesto, colW - 8), x + colW / 2, y + 23);
          }
          const badgeTxt = recortar(ctx, c.novedad.corto, colW - 14);
          ctx.font = "700 8.5px Archivo, sans-serif";
          const bw = Math.min(colW - 8, ctx.measureText(badgeTxt).width + 10);
          const bh = 12;
          const bx = x + (colW - bw) / 2;
          const by = c.puesto ? y + 26.5 : y + 19;
          ctx.fillStyle = c.novedad.color; rrect(ctx, bx, by, bw, bh, 4); ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.fillText(badgeTxt, x + colW / 2, by + 9);
        } else if (c.puesto) {
          const yBase = y + (FILA - FILA_BASE) / 2;
          ctx.fillStyle = colH; ctx.font = "700 11.5px Archivo, sans-serif"; ctx.fillText(recortar(ctx, h, colW - 6), x + colW / 2, yBase + 13);
          ctx.fillStyle = IMG.acc; ctx.font = "600 9.5px Archivo, sans-serif"; ctx.fillText(recortar(ctx, c.puesto, colW - 8), x + colW / 2, yBase + 25);
        } else {
          ctx.fillStyle = colH; ctx.font = "700 11.5px Archivo, sans-serif"; ctx.fillText(recortar(ctx, h, colW - 6), x + colW / 2, y + FILA / 2 + 4);
        }
      }
      y += FILA + GAP;
    });
    y += 12;
  });
  pieImg(ctx, H, logo);
  return cv;
}
// items: [{ n, txt }]
function dibujarFrancos({ titulo, sub, items, logo, logoNeg }) {
  if (!items.length) return null;
  const { W, P } = IMG;
  const filas = Math.ceil(items.length / 2); const RF = 22;
  const H = P + CAB_H + 22 + filas * RF + 10 + PIE_H + P;
  const { cv, ctx } = lienzo(H);
  cabeceraImg(ctx, titulo, sub, logoNeg);
  let y = P + CAB_H;
  ctx.fillStyle = IMG.acc; ctx.font = "700 12px Sora, sans-serif"; ctx.textAlign = 'left';
  ctx.fillText('FRANCOS DE LA SEMANA', P, y + 13);
  y += 22;
  const colF = (W - P * 2) / 2;
  items.forEach((f, i) => {
    const cx = P + (i % 2) * colF; const cy = y + Math.floor(i / 2) * RF + 14;
    ctx.textAlign = 'left'; ctx.font = "600 12.5px Archivo, sans-serif";
    const nom = recortar(ctx, titular(f.n), colF * 0.55); const wN = ctx.measureText(nom).width;
    ctx.fillStyle = IMG.ink; ctx.fillText(nom, cx, cy);
    ctx.font = "400 12.5px Archivo, sans-serif"; ctx.fillStyle = IMG.gris;
    ctx.fillText(recortar(ctx, '  ' + f.txt, colF - wN - 14), cx + wN, cy);
  });
  pieImg(ctx, H, logo);
  return cv;
}
const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/* ───────── modal: exportar imagen ───────── */
function ModalExportar({ cel = false, espacio, puestos = [], negocio, sucursal = '', logoNegocio = null, semanaId, rango, diasISO, fechasMap, filas, borrador = false, cerradoTurno = null, licencias = [], empleadosMap, totales, onCerrar, avisar }) {
  const [tildados, setTildados] = useState(() => Object.fromEntries((espacio.turnos || []).map((t) => [t.id, true])));
  const [urlCrono, setUrlCrono] = useState(null);
  const [urlFrancos, setUrlFrancos] = useState(null);
    const incluidos = (espacio.turnos || []).filter((t) => tildados[t.id]);

  useEffect(() => {
    let vivo = true;
    const dias = diasISO.map((iso, j) => {
      const f = fechasMap.get(iso);
      return { nro: new Date(iso + 'T12:00:00').getDate(), dc: DC[j], ev: f ? (f.nombre || etiquetaTipo(f.tipo)) : '',
        cerrado: !!f && !f.abrimos && tipoNorm(f.tipo) === 'cerrado' && !(Array.isArray(f.turnos) && f.turnos.length) };
    });
    const tieneVacaciones = (empId, iso) => Boolean(empId && iso && licencias.some((l) => l.empleadoId === empId && l.desde <= iso && l.hasta >= iso));
    // mismos colores que la grilla: se calculan sobre toda la semana, no solo los turnos tildados
    const colHoras = coloresHorarios(filas, espacio.turnos);
    // en la imagen va el nombre del puesto entero (Encargado, no E); si no está en la lista, el código
    const nomPuesto = new Map((puestos || []).map((p) => [p.codigo, p.nombre || p.codigo]));
    const grupos = incluidos.map((t) => ({
      turno: t,
      // turno cerrado ese día (19/12/2026): misma regla que la grilla
      cerradoDias: new Set(diasISO.map((iso, j) => (cerradoTurno && cerradoTurno(iso, t.id) ? j : -1)).filter((j) => j >= 0)),
      // una fila por empleado (regla: una fila = un empleado); las filas vacías no salen
      filas: filas.filter((f) => f.turnoId === t.id).map((f) => {
        const celdas = {}; let emp = null;
        Object.entries(f.celdas).forEach(([dia, c]) => {
          if (c?.empleadoId) {
            emp = emp || c.empleadoId;
            const h = horarioDe(c, t);
            const nov = c.novedad && NOVEDAD[c.novedad.tipo] ? { tipo: c.novedad.tipo, ...NOVEDAD[c.novedad.tipo] } : null;
            celdas[dia] = {
              puesto: c.puesto ? (nomPuesto.get(c.puesto) || c.puesto) : null,
              hora: h,
              colorHora: h ? colHoras.get(h) : null,
              vacaciones: tieneVacaciones(c.empleadoId, diasISO[Number(dia)]),
              novedad: nov,
            };
          }
        });
        const dueno = f.ownerEmpleadoId || emp;
        if (dueno) {
          for (let j = 0; j < 7; j++) {
            if (!celdas[j] && tieneVacaciones(dueno, diasISO[j])) {
              celdas[j] = { vacaciones: true };
            }
          }
        }
        return dueno ? { nombre: nombreFila(empleadosMap.get(dueno)), celdas } : null;
      }).filter(Boolean),
    }));
    const items = [...totales.entries()]
      .filter(([, t]) => t.semCnt > 0 && t.francos.length <= 3)
      .map(([id, t]) => ({ n: nombreFila(empleadosMap.get(id)), txt: t.francos.length ? t.francos.join(', ') : '—' }))
      .sort((a, b) => a.n.localeCompare(b.n));
    // negocio · sucursal (si hay más de una) · semana
    const sub = [negocio, sucursal, rango].filter(Boolean).join(' · ');
    Promise.all([cargarLogo(), cargarLogoNegocio(logoNegocio)]).then(([logo, logoNeg]) => {
      if (!vivo) return;
      try {
        const cv = dibujarCronograma({ titulo: 'Cronograma ' + espacio.nombre, sub, dias, grupos, logo, logoNeg });
        setUrlCrono(cv ? cv.toDataURL('image/png') : null);
      } catch (e) { setUrlCrono(null); avisar('No se pudo generar la imagen.', 'error'); }
      try {
        const cf = dibujarFrancos({ titulo: 'Francos ' + espacio.nombre, sub, items, logo, logoNeg });
        setUrlFrancos(cf ? cf.toDataURL('image/png') : null);
      } catch (e) { setUrlFrancos(null); }
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tildados, licencias]);

  const base = slug(espacio.nombre) + (negocio ? '_' + slug(negocio) : '') + (sucursal ? '_' + slug(sucursal) : '') + '_sem' + String(nroSemana(semanaId)).padStart(2, '0');
  const nombreCrono = 'cronograma_' + base +
    (incluidos.length === (espacio.turnos || []).length ? '' : '_' + incluidos.map((t) => slug(t.nombre)).join('_')) + '.png';
  // Un botón por imagen: cada click es un gesto del usuario (los navegadores bloquean descargas encadenadas).
  const bajar = (url, nombre, label) => {
    if (!url) { avisar('La imagen todavía no se generó.', 'error'); return; }
    const a = document.createElement('a');
    a.href = url; a.download = nombre; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    avisar(`${label} descargado ✓ · si no bajó: click derecho sobre la imagen → Guardar imagen como…`);
  };
  // Compartir la IMAGEN (no un link) por WhatsApp (Diego 13/11/2026). Celu y navegadores que lo
  // permiten: menú de compartir del sistema con los archivos → se elige WhatsApp. Compu sin eso:
  // se copia la imagen y se abre WhatsApp Web para pegarla (Ctrl+V).
  // Los archivos se arman antes del clic: el navegador exige que share() salga directo del toque.
  const archivos = useMemo(() => {
    const aFile = (url, nombre) => {
      if (!url) return null;
      try {
        const bin = atob(url.split(',')[1]); const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new File([u8], nombre, { type: 'image/png' });
      } catch (e) { return null; }
    };
    return [aFile(urlCrono, nombreCrono), aFile(urlFrancos, 'francos_' + base + '.png')].filter(Boolean);
  }, [urlCrono, urlFrancos]); // eslint-disable-line react-hooks/exhaustive-deps
  // En la compu va directo a WhatsApp Web (Diego 13/11/2026: el menú de compartir de la compu fallaba);
  // el menú del sistema se usa solo en el celu.
  const puedeCompartir = cel && typeof navigator !== 'undefined' && !!navigator.canShare && archivos.length > 0
    && (() => { try { return navigator.canShare({ files: archivos }); } catch (e) { return false; } })();
  const copiarImagen = async (archivo) => {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': archivo })]);
  };
  const compartir = async () => {
    if (!archivos.length) { avisar('La imagen todavía no se generó.', 'error'); return; }
    if (puedeCompartir) {
      try { await navigator.share({ files: archivos, title: `Cronograma ${espacio.nombre}` }); } catch (e) {
        if (e?.name !== 'AbortError') avisar('No se pudo compartir: bajá la imagen y adjuntala.', 'error');
      }
      return;
    }
    const pegar = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '') ? 'Cmd+V' : 'Ctrl+V';
    try {
      await copiarImagen(archivos[0]);
      // misma pestaña de WhatsApp Web si ya está abierta (si no está vinculado, pide el QR)
      window.open('https://web.whatsapp.com/', 'whatsapp_web');
      avisar(`Imagen del cronograma copiada: en WhatsApp Web abrí el chat y pegala con ${pegar}.`, 'ok',
        archivos[1] ? { label: 'Copiar francos', fn: () => copiarImagen(archivos[1]).then(() => avisar(`Francos copiados: pegalos con ${pegar}.`)).catch(() => avisar('No se pudo copiar.', 'error')) } : null);
    } catch (e) {
      avisar('Este navegador no deja compartir ni copiar la imagen: bajala y adjuntala en WhatsApp.', 'error');
    }
  };
  const botones = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button onClick={compartir} disabled={!archivos.length} title="Compartir por WhatsApp (manda la imagen, no un link)" aria-label="Compartir por WhatsApp"
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 10px', borderRadius: 10, border: '1px solid #1FAF55', background: '#25D366', color: '#fff', cursor: archivos.length ? 'pointer' : 'default', opacity: archivos.length ? 1 : 0.5 }}>
        <WhatsAppIcon style={{ fontSize: 19 }} />
      </button>
      <Boton activo deshabilitado={!urlCrono} onClick={() => bajar(urlCrono, nombreCrono, 'Cronograma')}>⬇ Cronograma</Boton>
      {urlFrancos && <Boton activo onClick={() => bajar(urlFrancos, 'francos_' + base + '.png', 'Francos')}>⬇ Francos</Boton>}
    </div>
  );
  const rotulo = { fontFamily: FB, fontSize: 10.5, fontWeight: 700, color: T.text3, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 };
  const imgSt = { width: '100%', display: 'block', borderRadius: 12, border: `1px solid ${T.border2}`, background: '#FFFFFF' };

  return (
    <div data-rrhh-modal onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: cel ? 560 : 520, maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}`, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>Así sale la imagen</div>
          {/* acciones arriba, a mano sin scrollear (Diego 13/11/2026: celu y compu) */}
          <div style={{ flex: 1 }} />
          {botones}
          <span onClick={onCerrar} style={{ cursor: 'pointer', color: T.text3, fontSize: 18, marginLeft: 12 }}>✕</span>
        </div>
        {borrador && (
          <div style={{ fontFamily: FB, fontSize: 12.5, color: '#8A5A00', background: '#FFF4D6', border: '1px dashed #E0A526', borderRadius: 10, padding: '7px 10px', marginBottom: 10 }}>
            <b>Ojo: es un borrador.</b> Lazarillo copió la semana anterior y nadie la revisó todavía. Revisala o confirmala antes de mandarla al equipo.
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
          <span style={{ ...rotulo, marginBottom: 0 }}>Turnos</span>
          {(espacio.turnos || []).map((t) => (
            <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontFamily: FB, fontSize: 12.5, color: T.text, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!tildados[t.id]} onChange={(e) => setTildados((v) => ({ ...v, [t.id]: e.target.checked }))} style={{ accentColor: T.accent }} />
              {t.nombre}
            </label>
          ))}
        </div>
        {urlCrono ? (
          <>
            <div style={rotulo}>Imagen 1 · Cronograma</div>
            <img src={urlCrono} alt="Imagen del cronograma para WhatsApp" style={imgSt} />
          </>
        ) : (
          <div style={{ padding: 30, textAlign: 'center', fontFamily: FB, fontSize: 12.5, color: T.text3, background: T.card, borderRadius: 12 }}>
            {incluidos.length ? 'Generando la imagen…' : 'Elegí al menos un turno para la imagen.'}
          </div>
        )}
        {urlFrancos && (
          <div style={{ marginTop: 10 }}>
            <div style={rotulo}>Imagen 2 · Francos</div>
            <img src={urlFrancos} alt="Imagen de los francos de la semana" style={imgSt} />
          </div>
        )}

      </div>
    </div>
  );
}

/* ───────── modal: fecha especial (clic en la cabecera del día) ───────── */
function ModalFecha({ iso, actual, sucursalNombre, turnos = [], onGuardar, onQuitar, onAbrimos, onCerrar }) {
  // Feriado heredado del calendario de Lazarillo: no se edita acá (lo mantiene Lazarillo por zona);
  // se puede marcar «ese día abrimos igual» o cargar un evento propio encima (20/11/2026).
  // «Este día cerramos» (16/12/2026) abre la carga propia ya en Cerrado, para elegir el día entero o
  // solo algunos turnos (19/12/2026).
  const [editarPropio, setEditarPropio] = useState(null);
  if (actual?.heredado && !editarPropio) return (
    <ModalFeriadoHeredado iso={iso} actual={actual} onAbrimos={onAbrimos}
      onCerramos={() => setEditarPropio({ tipo: 'cerrado', nombre: actual?.nombre || '' })} onPropio={() => setEditarPropio({})} onCerrar={onCerrar} />
  );
  return <ModalFechaPropia iso={iso} actual={actual?.heredado ? (editarPropio?.tipo ? editarPropio : null) : actual} nuevo={!!actual?.heredado}
    sucursalNombre={sucursalNombre} turnos={turnos} onGuardar={onGuardar} onQuitar={onQuitar} onCerrar={onCerrar} />;
}

function ModalFeriadoHeredado({ iso, actual, onAbrimos, onCerramos, onPropio, onCerrar }) {
  const [guardando, setGuardando] = useState(false);
  const d = new Date(iso + 'T12:00:00');
  const correr = async (fn) => { setGuardando(true); try { await fn(); } finally { setGuardando(false); } };
  const alcance = String(actual.zona || 'AR').split(',').some((z) => z !== 'AR') ? 'feriado de tu provincia' : 'feriado nacional';
  // Víspera calculada sola (día anterior a un feriado): no se «abre», se marca sola.
  const vispera = tipoNorm(actual.tipo) === 'prefer';
  return (
    <div data-rrhh-modal onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 560, maxWidth: '94vw', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}`, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>{DIAS[d.getDay()]} {dd2(d.getDate())}/{dd2(d.getMonth() + 1)}</div>
          <span onClick={onCerrar} style={{ cursor: 'pointer', color: T.text3, fontSize: 18 }}>✕</span>
        </div>
        <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: T.head, border: `1px solid ${T.border}` }}>
          <div style={{ fontFamily: FB, fontWeight: 700, fontSize: 14, color: actual.abrimos ? T.text3 : colorCat(vispera ? 'prefer' : 'feriado'), textDecoration: actual.abrimos ? 'line-through' : 'none' }}>🔒 {actual.nombre}</div>
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 3 }}>
            {vispera
              ? `Es la víspera de ${actual.deNombre || 'un feriado'}${actual.de ? ` (${actual.de.slice(8, 10)}/${actual.de.slice(5, 7)})` : ''}: Lazarillo la marca sola. Si ese feriado abren, deja de marcarse.`
              : actual.abrimos
              ? 'Este negocio marcó que ese día abre: no cuenta como feriado (proyección de ventas incluida).'
              : `Es ${alcance}: lo carga Lazarillo para todos los negocios, no hace falta tocarlo.`}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
          <Boton deshabilitado={guardando} onClick={onPropio} title="Cargar un evento propio ese día (Día de la Madre, show…)">+ Evento propio</Boton>
          <div style={{ display: 'flex', gap: 8 }}>
            <Boton onClick={onCerrar} title="Cerrar sin cambiar nada">Cerrar</Boton>
            {!actual.abrimos && (
              <Boton peligro deshabilitado={guardando} onClick={onCerramos}
                title="El local no abre ese día (o algún turno): queda bloqueado en el cronograma y la proyección de ventas lo descuenta">Este día cerramos</Boton>
            )}
            {!vispera && (
              <Boton activo deshabilitado={guardando} onClick={() => correr(() => onAbrimos(!actual.abrimos))}
                title={actual.abrimos ? 'Que vuelva a contar como feriado' : 'Abren igual: no cuenta como feriado (tampoco en la proyección de ventas)'}>
                {guardando ? 'Guardando…' : actual.abrimos ? 'Volver a feriado' : 'Este día abrimos'}
              </Boton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ModalFechaPropia({ iso, actual, nuevo = false, sucursalNombre, turnos = [], onGuardar, onQuitar, onCerrar }) {
  const [tipo, setTipo] = useState(tipoNorm(actual?.tipo) || 'feriado');
  const [nombre, setNombre] = useState(actual?.nombre || '');
  // Cerrado: el día entero (vacío) o solo los turnos tildados (19/12/2026)
  const [cierra, setCierra] = useState(() => (Array.isArray(actual?.turnos) ? actual.turnos.map(String) : []));
  const conTurnos = turnos.filter((t) => t?.id).map((t) => ({ ...t, id: String(t.id) }));
  const alternarTurno = (id) => setCierra((v) => {
    const n = v.includes(id) ? v.filter((x) => x !== id) : [...v, id];
    return n.length >= conTurnos.length ? [] : n; // todos los turnos = el día entero
  });
  const [suma, setSuma] = useState(!!actual?.sumaPromedio);
  const [fijo, setFijo] = useState(!!actual?.fijo);
  const [guardando, setGuardando] = useState(false);
  const d = new Date(iso + 'T12:00:00');
  const rotulo = { fontFamily: FB, fontSize: 12, color: T.text2, margin: '12px 0 6px', textTransform: 'uppercase', letterSpacing: 0.5 };
  const chk = { display: 'flex', alignItems: 'center', gap: 8, fontFamily: FB, fontSize: 13, color: T.text, cursor: 'pointer', marginTop: 8 };
  const correr = async (fn) => { setGuardando(true); try { await fn(); } finally { setGuardando(false); } };
  return (
    <div data-rrhh-modal onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 380, maxWidth: '94vw', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}`, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>{DIAS[d.getDay()]} {dd2(d.getDate())}/{dd2(d.getMonth() + 1)}</div>
          <span onClick={onCerrar} style={{ cursor: 'pointer', color: T.text3, fontSize: 18 }}>✕</span>
        </div>
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 2 }}>
          {tipo === 'feriado' || tipo === 'prefer'
            ? 'Los feriados valen para todas las sucursales.'
            : `Solo para ${sucursalNombre || 'esta sucursal'} (todos sus espacios).`}
        </div>
        <div style={rotulo}>Tipo</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TIPOS_FECHA.map((t) => <Boton key={t.v} activo={tipo === t.v} onClick={() => setTipo(t.v)}>{t.l}</Boton>)}
        </div>
        <div style={rotulo}>Nombre (opcional)</div>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Día de la Madre, Gin y Tarot"
          style={{ width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: 13, padding: '8px 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head }} />
        {tipo === 'cerrado' && conTurnos.length > 1 && (
          <>
            <div style={rotulo}>¿Qué cierra?</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Boton activo={!cierra.length} onClick={() => setCierra([])} title="No abre en todo el día">Todo el día</Boton>
              {conTurnos.map((t) => (
                <Boton key={t.id} activo={cierra.includes(t.id)} onClick={() => alternarTurno(t.id)}
                  title={`Cierra solo el turno ${t.nombre}${t.entrada ? ` (desde las ${t.entrada})` : ''}; el resto abre normal`}>Solo {t.nombre}</Boton>
              ))}
            </div>
            <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 6 }}>
              {cierra.length
                ? 'La proyección de ventas descuenta lo que suele vender ese turno ese día de la semana (según la hora de las ventas del POS).'
                : 'La proyección de ventas cuenta ese día en cero.'}
            </div>
          </>
        )}
        {tipo === 'cerrado' && conTurnos.length <= 1 && (
          <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 8 }}>La proyección de ventas cuenta ese día en cero.</div>
        )}
        <label style={chk}><input type="checkbox" checked={suma} onChange={(e) => setSuma(e.target.checked)} style={{ accentColor: T.accent }} />Suma al promedio de demanda</label>
        <label style={chk}><input type="checkbox" checked={fijo} onChange={(e) => setFijo(e.target.checked)} style={{ accentColor: T.accent }} />📌 Inamovible: se repite todos los años</label>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
          {actual && !nuevo ? <Boton peligro deshabilitado={guardando} onClick={() => correr(onQuitar)}>Quitar</Boton> : <span />}
          <div style={{ display: 'flex', gap: 8 }}>
            <Boton onClick={onCerrar}>Cancelar</Boton>
            <Boton activo deshabilitado={guardando} onClick={() => correr(() => onGuardar({
              fecha: iso, tipo, sumaPromedio: suma, fijo,
              nombre: nombre.trim() || (tipo === 'cerrado' && cierra.length ? `Cierra ${conTurnos.filter((t) => cierra.includes(t.id)).map((t) => t.nombre).join(' y ')}` : null),
              turnos: tipo === 'cerrado' && cierra.length ? cierra.map(Number) : null,
            }))}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Boton>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────── marco común de los modales chicos ───────── */
function Marco({ ancho = 400, onCerrar, children }) {
  return (
    <div data-rrhh-modal onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: ancho, maxWidth: '94vw', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}`, boxSizing: 'border-box' }}>
        {children}
      </div>
    </div>
  );
}
const TituloModal = ({ children, onCerrar, sub }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>{children}</div>
      <span onClick={onCerrar} style={{ cursor: 'pointer', color: T.text3, fontSize: 18 }}>✕</span>
    </div>
    {sub && <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginTop: 2 }}>{sub}</div>}
  </div>
);
// opción grande de un modal (título + explicación), toda clickeable
const Opcion = ({ titulo, texto, onClick, peligro }) => (
  <div onClick={onClick} style={{ border: `1px solid ${peligro ? T.bad + '55' : T.border2}`, borderRadius: 12, padding: '10px 12px', marginBottom: 8, cursor: 'pointer', background: T.head }}>
    <div style={{ fontFamily: FB, fontWeight: 700, fontSize: 13.5, color: peligro ? T.bad : T.text }}>{titulo}</div>
    <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, marginTop: 2 }}>{texto}</div>
  </div>
);

/* ───────── modal: + Semana (crear la siguiente copiando esta) ───────── */
function ModalNuevaSemana({ info, espacioNombre, onElegir, onCerrar }) {
  const nro = (id) => nroSemana(id);
  return (
    <Marco onCerrar={onCerrar} ancho={420}>
      <TituloModal onCerrar={onCerrar} sub={info ? `${espacioNombre} · se crea a partir de la semana ${nro(info.origen)}. Los feriados no se copian (van por fecha).` : ''}>
        {info ? `Crear la semana ${nro(info.destino)}` : 'Preparando…'}
      </TituloModal>
      {!info ? (
        <div style={{ fontFamily: FB, fontSize: 13, color: T.text3, padding: '10px 0' }}>Revisando la semana siguiente…</div>
      ) : (
        <>
          {info.celdasDestino > 0 && (
            <div style={{ fontFamily: FB, fontSize: 12.5, color: T.bad, background: T.bad + '12', border: `1px solid ${T.bad}44`, borderRadius: 10, padding: '7px 10px', marginBottom: 10 }}>
              La semana {nro(info.destino)} ya tiene {info.celdasDestino} turnos cargados: lo que elijas los reemplaza.
            </div>
          )}
          <Opcion titulo="Copiar completa" texto="Filas, empleados y todos los turnos asignados." onClick={() => onElegir('completa')} />
          <Opcion titulo="Solo la estructura" texto="Cada fila queda reservada a su empleado, sin turnos." onClick={() => onElegir('estructura')} />
          <Opcion titulo="Vacía" texto="3 filas libres por turno, como una semana nueva." onClick={() => onElegir('vacia')} />
        </>
      )}
    </Marco>
  );
}

/* ───────── modal: vaciar la semana ───────── */
function ModalVaciar({ semanaId, espacioNombre, onElegir, onCerrar }) {
  return (
    <Marco onCerrar={onCerrar} ancho={400}>
      <TituloModal onCerrar={onCerrar} sub="Los feriados y eventos del día no se tocan.">
        Vaciar semana {nroSemana(semanaId)} · {espacioNombre}
      </TituloModal>
      <Opcion titulo="Vaciar turnos" texto="Las filas quedan reservadas a cada empleado, sin turnos." onClick={() => onElegir('turnos')} peligro />
      <Opcion titulo="Vaciar todo" texto="Las filas quedan libres, sin empleados." onClick={() => onElegir('todo')} peligro />
    </Marco>
  );
}

/* ───────── modal: calendario de semanas ───────── */
function ModalCalendario({ semanaId, creadas, borradores = new Set(), fechasMap, onElegir, onFecha, zona = null, zonas = [], onZona, onCerrar }) {
  const [mes, setMes] = useState(() => mesDeSemana(startDeId(semanaId)));
  const [vista, setVista] = useState('semanas'); // 'semanas' | 'fechas' (Diego 15/11/2026: todas las fechas del año)
  const [anio, setAnio] = useState(() => mesDeSemana(startDeId(semanaId)).y);
  const [nueva, setNueva] = useState('');
  const hoyIso = isoDe(new Date());
  const filas = semanasDelMes(mes);
  const mover = (n) => setMes((m) => { const d = new Date(m.y, m.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  return (
    <Marco onCerrar={onCerrar} ancho={vista === 'fechas' ? 420 : 340}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        <Boton activo={vista === 'semanas'} onClick={() => setVista('semanas')}>📅 Semanas</Boton>
        {onFecha && <Boton activo={vista === 'fechas'} onClick={() => setVista('fechas')}>★ Fechas especiales</Boton>}
        <div style={{ flex: 1 }} />
        <span onClick={onCerrar} style={{ cursor: 'pointer', color: T.text3, fontSize: 18, alignSelf: 'center' }}>✕</span>
      </div>
      {vista === 'fechas' ? (() => {
        const lista = [...fechasMap.values()].filter((f) => Number(String(f.fecha).slice(0, 4)) === anio)
          .sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)));
        return (
          <>
            {onZona && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontFamily: FB, fontSize: 12.5, color: T.text2 }}>
                <span style={{ whiteSpace: 'nowrap' }}>Feriados de</span>
                <select value={zona || 'AR'} onChange={(e) => onZona(e.target.value === 'AR' ? null : e.target.value)}
                  style={{ flex: 1, height: 34, boxSizing: 'border-box', fontFamily: FB, fontSize: 13, padding: '0 8px', borderRadius: 10, border: `1px solid ${T.border2}`, color: T.text, background: T.head }}>
                  {zonas.map((z) => <option key={z.zona} value={z.zona}>{z.zona === 'AR' ? 'Solo nacionales' : `Nacionales + ${z.nombre}`}</option>)}
                </select>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Boton onClick={() => setAnio((y) => y - 1)} title="Año anterior">‹</Boton>
              <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 15, color: T.text }}>{anio}</div>
              <Boton onClick={() => setAnio((y) => y + 1)} title="Año siguiente">›</Boton>
            </div>
            <div style={{ maxHeight: 340, overflowY: 'auto', border: `1px solid ${T.border}`, borderRadius: 10 }}>
              {!lista.length && <div style={{ fontFamily: FB, fontSize: 12.5, color: T.text3, padding: 12 }}>Sin fechas especiales en {anio}.</div>}
              {lista.map((f) => {
                const d = new Date(f.fecha + 'T12:00:00');
                return (
                  <div key={f.fecha + (f.compartida === false ? 's' : 'c')} onClick={() => onFecha(f.fecha)} title="Editar o quitar"
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px', borderBottom: `1px solid ${T.border}`, cursor: 'pointer', fontFamily: FB, fontSize: 12.5, color: T.text }}>
                    <span style={{ width: 40, fontWeight: 700 }}>{dd2(d.getDate())}/{dd2(d.getMonth() + 1)}</span>
                    <span style={{ width: 70, color: T.text2 }}>{DIAS[d.getDay()]}</span>
                    <span style={{ width: 82, flexShrink: 0 }}><Chip color={f.abrimos ? T.text3 : colorCat(f.tipo)}>{etiquetaTipo(f.tipo)}</Chip></span>
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: f.abrimos ? 'line-through' : 'none', color: f.heredado ? T.text2 : T.text }}>{f.nombre || ''}</span>
                    {f.heredado ? <span title="Calendario de Lazarillo (no se edita acá)">🔒</span> : f.fijo && <span title="Inamovible: se repite todos los años">📌</span>}
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
              <input type="date" value={nueva} onChange={(e) => setNueva(e.target.value)}
                style={{ height: 34, boxSizing: 'border-box', fontFamily: FB, fontSize: 13, padding: '4px 8px', borderRadius: 10, border: `1px solid ${T.border2}`, color: T.text, background: T.head }} />
              <Boton activo deshabilitado={!nueva} onClick={() => onFecha(nueva)}>+ Nueva fecha</Boton>
            </div>
          </>
        );
      })() : (<>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Boton onClick={() => mover(-1)} title="Mes anterior">‹</Boton>
        <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 15, color: T.text }}>{MESES_C[mes.m]} {mes.y}</div>
        <Boton onClick={() => mover(1)} title="Mes siguiente">›</Boton>
      </div>
      <div style={{ display: 'flex', textAlign: 'center', fontFamily: FB, fontSize: 11, fontWeight: 700, color: T.text3, marginBottom: 4 }}>
        {DC.map((d) => <span key={d} style={{ flex: '1 1 0' }}>{d}</span>)}
      </div>
      {filas.map((id) => {
        const ini = startDeId(id);
        const activa = id === semanaId;
        const creada = creadas.has(id);
        const borr = borradores.has(id); // precargada por Lazarillo y sin revisar (17/12/2026)
        return (
          <div key={id} onClick={() => onElegir(id)} title={`Semana ${nroSemana(id)}${borr ? ' · borrador: la precargó Lazarillo y nadie la revisó' : creada ? ' · con cronograma' : ' · sin cronograma'}`}
            style={{ display: 'flex', textAlign: 'center', padding: '4px 0', marginBottom: 3, borderRadius: 8, cursor: 'pointer',
              background: activa ? T.accent + '33' : borr ? '#FFF4D6' : creada ? T.card : 'transparent', border: activa ? `1px solid ${T.accent}` : borr ? '1px dashed #E0A526' : '1px solid transparent' }}>
            {Array.from({ length: 7 }, (_, j) => {
              const iso = sumarDias(ini, j);
              const fuera = !enMes(iso, mes);
              const esp = fechasMap.get(iso);
              const hoy = iso === hoyIso;
              return (
                <div key={iso} style={{ flex: '1 1 0', fontFamily: FB, fontSize: 12.5, lineHeight: '22px', position: 'relative', color: fuera ? T.vacio : creada || activa ? T.text : T.text3 }}>
                  <span style={{ display: 'inline-block', width: 22, height: 22, borderRadius: 11, background: hoy ? T.accent : 'transparent', color: hoy ? T.ink : undefined, fontWeight: hoy ? 700 : 400 }}>
                    {Number(iso.slice(8, 10))}
                  </span>
                  {esp && <span style={{ position: 'absolute', left: '50%', bottom: -2, marginLeft: -2.5, width: 5, height: 5, borderRadius: 3, background: colorCat(esp.tipo) }} />}
                </div>
              );
            })}
          </div>
        );
      })}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
        <span style={{ fontFamily: FB, fontSize: 11, color: T.text3 }}>Sombreadas: con cronograma{borradores.size ? <> · <span style={{ color: '#8A5A00', background: '#FFF4D6', border: '1px dashed #E0A526', borderRadius: 5, padding: '0 4px' }}>borrador</span></> : null}</span>
        <Boton onClick={() => onElegir(idDeSemana(domingoDeHoy()))}>HOY</Boton>
      </div>
      </>)}
    </Marco>
  );
}

/* ───────── modal: editar turno (clic en el nombre del turno) ───────── */
/* Campo de hora 24 h que se escribe de corrido (Diego 12/11/2026: el input nativo dejaba
   los minutos en "--" y había que completarlos). "11" → 11:00 · "930" → 09:30 · "1130" → 11:30
   · "11:3" → 11:30. Mientras se escribe ya informa la hora válida; al salir queda prolija. */
function normHora(raw) {
  const t = String(raw || '').trim();
  if (!t) return '';
  const m = t.match(/^(\d{1,2})(?::?(\d{0,2}))?$/);
  if (!m) return null;
  let h; let mi;
  if (!t.includes(':') && t.length >= 3) { h = Number(t.slice(0, t.length - 2)); mi = t.slice(-2); }
  else { h = Number(m[1]); mi = m[2] || ''; }
  mi = mi.length === 0 ? '00' : mi.length === 1 ? mi + '0' : mi;
  if (h > 23 || Number(mi) > 59) return null;
  return String(h).padStart(2, '0') + ':' + mi;
}
function CampoHora({ value, onChange, style, title, placeholder = '--:--' }) {
  const [raw, setRaw] = useState(value || '');
  const [foco, setFoco] = useState(false);
  useEffect(() => { if (!foco) setRaw(value || ''); }, [value, foco]);
  const invalida = raw && normHora(raw) === null;
  return (
    <input
      type="text" inputMode="numeric" maxLength={5} value={raw} placeholder={placeholder} title={title}
      onFocus={(e) => { setFoco(true); e.target.select(); }}
      onChange={(e) => {
        const v = e.target.value.replace(/[^\d:]/g, '');
        setRaw(v);
        const n = normHora(v);
        if (n !== null) onChange(n);
      }}
      onBlur={() => { setFoco(false); const n = normHora(raw); setRaw(n === null ? (value || '') : n); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      style={{ ...style, ...(invalida ? { borderColor: T.bad } : {}) }}
    />
  );
}

function ModalTurno({ turno, nuevo = false, espacioNombre, onGuardar, onQuitar, onNuevo, onCerrar }) {
  const [nombre, setNombre] = useState(turno.nombre || '');
  const [entrada, setEntrada] = useState(turno.entrada || '');
  const [guardando, setGuardando] = useState(false);
  const input = { width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: 13, height: 40, padding: '8px 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head };
  const rotulo = { fontFamily: FB, fontSize: 12, color: T.text2, margin: '12px 0 6px', textTransform: 'uppercase', letterSpacing: 0.5 };
  const correr = async (fn) => { setGuardando(true); try { await fn(); } finally { setGuardando(false); } };
  const guardar = () => { if (nombre.trim()) correr(() => onGuardar({ nombre: nombre.trim(), entrada: entrada || null })); };
  return (
    <Marco onCerrar={onCerrar} ancho={380}>
      <TituloModal onCerrar={onCerrar} sub={`${espacioNombre} · vale para todas las semanas.`}>{nuevo ? 'Nuevo turno' : 'Editar turno'}</TituloModal>
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ ...rotulo, marginTop: 0 }}>Nombre</div>
          <input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} placeholder="Ej.: Día, Noche, Mediodía" style={input} />
        </div>
        <div style={{ width: 120 }}>
          <div style={{ ...rotulo, marginTop: 0, textAlign: 'center' }}>Entra</div>
          <CampoHora value={entrada} onChange={setEntrada} style={{ ...input, textAlign: 'center' }} />
        </div>
      </div>
      {!nuevo && onNuevo && (
        <div onClick={onNuevo} style={{ marginTop: 12, fontFamily: FB, fontSize: 13, fontWeight: 700, color: T.accentTxt || T.accent, cursor: 'pointer' }}>
          + Agregar otro turno en {espacioNombre}
        </div>
      )}
      {!nuevo && <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 6 }}>Un turno se puede quitar si no tiene días cargados en ningún cronograma.</div>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
        {!nuevo && onQuitar ? <Boton peligro deshabilitado={guardando} onClick={() => correr(onQuitar)}>Quitar turno</Boton> : <span />}
        <div style={{ display: 'flex', gap: 8 }}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton activo deshabilitado={guardando || !nombre.trim()} onClick={guardar}>{guardando ? 'Guardando…' : nuevo ? 'Agregar' : 'Guardar'}</Boton>
        </div>
      </div>
    </Marco>
  );
}

/* ───────── modal: espacio (pestañas Salón / Cocina…): agregar, renombrar, quitar ───────── */
function ModalEspacio({ espacio, onGuardar, onQuitar, onCerrar }) {
  const nuevo = !espacio;
  const [nombre, setNombre] = useState(espacio?.nombre || '');
  const [guardando, setGuardando] = useState(false);
  const input = { width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: 13, height: 40, padding: '8px 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head };
  const correr = async (fn) => { setGuardando(true); try { await fn(); } finally { setGuardando(false); } };
  const guardar = () => { if (nombre.trim()) correr(() => onGuardar(nombre.trim())); };
  return (
    <Marco onCerrar={onCerrar} ancho={380}>
      <TituloModal onCerrar={onCerrar} sub="Cada espacio tiene sus turnos y sus cronogramas.">{nuevo ? 'Nuevo espacio' : `Editar ${espacio.nombre}`}</TituloModal>
      <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: 0.5 }}>Nombre</div>
      <input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} placeholder="Ej.: Canchas, Barra, Delivery" style={input} />
      <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 6 }}>
        {nuevo ? 'Nace con los turnos Día (10:00) y Noche (19:00): los cambiás tocando cada turno.' : 'Un espacio se puede quitar si no tiene días cargados en ningún cronograma.'}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
        {!nuevo ? <Boton peligro deshabilitado={guardando} onClick={() => correr(onQuitar)}>Quitar espacio</Boton> : <span />}
        <div style={{ display: 'flex', gap: 8 }}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton activo deshabilitado={guardando || !nombre.trim()} onClick={guardar}>{guardando ? 'Guardando…' : nuevo ? 'Agregar' : 'Guardar'}</Boton>
        </div>
      </div>
    </Marco>
  );
}

/* ───────── modal: asignar empleado a una celda ───────── */
function ModalAsignar({ ctx, empleados, puestos, espacio, onCrear, onNoAplica, onBaja, onPuestos, onGuardar, onCerrar, vacacion = null, onVacaciones, onQuitarVacaciones }) {
  // Una fila = un empleado: si la fila ya tiene días de alguien, la celda es suya (no se elige otro).
  const bloqueado = !ctx.modoFila && !!ctx.duenoConDias;
  const empBloqueado = bloqueado ? empleados.find((e) => e.id === ctx.duenoConDias) : null;
  // Puestos gestionables desde acá (alta y baja)
  const [editPuestos, setEditPuestos] = useState(false);
  const [bajaDe, setBajaDe] = useState(null);     // empleado al que se le da de baja desde la lista
  const [fechaBaja, setFechaBaja] = useState('');
  const [q, setQ] = useState('');
  const [hoverId, setHoverId] = useState(null);
  const [creando, setCreando] = useState(false);
  const buscadorRef = React.useRef(null);
  const crear = async () => {
    if (!q.trim()) { buscadorRef.current?.focus(); return; }
    if (creando || !onCrear) return;
    setCreando(true);
    const emp = await onCrear(q.trim());
    setCreando(false);
    // queda elegido y filtrado por su nombre, así se ve seleccionado
    if (emp) { setEmpId(emp.id); setQ(nombreDe(emp)); }
  };
  // si ya hay alguien con ese nombre exacto no se ofrece crear (evita duplicados)
  const yaExiste = !!q.trim() && empleados.some((e) => nombreDe(e).toLowerCase() === q.trim().toLowerCase());
  const [empId, setEmpId] = useState(ctx.celda?.empleadoId || ctx.ownerEmpleadoId || null);
  // modo fila: si los días tienen puestos/horas distintos arranca en "como están" (no se pisan)
  const [tag, setTag] = useState(ctx.puestoMixto ? '__mixto' : (ctx.celda?.puesto || ctx.puestoFila || ''));
  const [horas, setHoras] = useState(ctx.horasMixtas ? '' : (ctx.celda?.horas != null ? ctx.celda.horas : JORNADA_HS));
  // hora de entrada propia: vacía = la del turno. En modo fila con horas distintas,
  // si no se toca cada día conserva la suya.
  const [entrada, setEntrada] = useState(ctx.entradaMixta ? '' : (ctx.celda ? (ctx.celda.entrada || '') : (ctx.entradaFila || '')));
  const [entradaTocada, setEntradaTocada] = useState(false);
  // salida opcional: si se carga, las horas se calculan solas (se pueden corregir)
  const [salida, setSalida] = useState(ctx.salidaMixta ? '' : (ctx.celda ? (ctx.celda.salida || '') : (ctx.salidaFila || '')));
  const [salidaTocada, setSalidaTocada] = useState(false);
  // Novedad de ESTE día (usuaria 26/11/2026): no cambia el horario general, queda para el historial del mes.
  const [nov, setNov] = useState(ctx.celda?.novedad?.tipo || '');
  const [notaNov, setNotaNov] = useState(ctx.celda?.novedad?.nota || '');
  const conNovedad = !ctx.modoFila;
  // Vacaciones (27/11/2026): rango de fechas, no tocan el horario.
  const [vacDesde, setVacDesde] = useState(ctx.iso || '');
  const [vacHasta, setVacHasta] = useState(ctx.iso || '');
  const [vacNota, setVacNota] = useState('');
  const [vacGuardando, setVacGuardando] = useState(false);
  const vacDias = vacDesde && vacHasta && vacHasta >= vacDesde
    ? Math.round((new Date(vacHasta + 'T12:00:00') - new Date(vacDesde + 'T12:00:00')) / 86400000) + 1 : 0;
  const fechaCorta = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
  const recalcularHoras = (ent, sal) => {
    const h = horasEntre(ent || ctx.turnoEntrada, sal);
    if (h) setHoras(h);
  };

  const lista = useMemo(() => {
    const txt = q.trim().toLowerCase();
    // "No aplica a cronogramas" no se ofrece (salvo que ya esté en esta celda/fila)
    const actual = ctx.celda?.empleadoId || ctx.ownerEmpleadoId || null;
    const activos = empleados.filter((e) => e.activo !== false && (!e.noAplica || e.id === actual));
    const filtra = (e) => !txt || nombreDe(e).toLowerCase().includes(txt) || String(e.codigoMaxi || '').includes(txt);
    // primero los habituales del espacio (aprendidos de los cronogramas)
    const propios = activos.filter((e) => esHabitual(e, espacio) && filtra(e));
    const resto = activos.filter((e) => !esHabitual(e, espacio) && filtra(e));
    return { propios, resto };
  }, [q, empleados, espacio]);

  const Fila = ({ e }) => (
    <div key={e.id} onClick={() => setEmpId(e.id)}
      onMouseEnter={() => setHoverId(e.id)} onMouseLeave={() => setHoverId((h) => (h === e.id ? null : h))} style={{
      padding: '7px 10px', cursor: 'pointer', fontFamily: FB, fontSize: 13, display: 'flex',
      justifyContent: 'space-between', alignItems: 'center',
      background: empId === e.id ? T.accent : 'transparent',
      color: empId === e.id ? T.ink : T.text, borderBottom: `1px solid ${T.border}`,
    }}>
      <span><span style={{ display: 'inline-block', minWidth: 34, fontSize: 11.5, color: empId === e.id ? T.ink : T.text3, fontVariantNumeric: 'tabular-nums' }}>{e.codigoMaxi || '—'}</span>{nombreDe(e)}</span>
      {hoverId === e.id && empId !== e.id && onNoAplica ? (
        <span style={{ display: 'inline-flex', gap: 6 }}>
          <span onClick={(ev) => { ev.stopPropagation(); onNoAplica(e); }} title="No aparece más para asignar (se deshace desde Nómina o en el aviso)"
            style={{ fontSize: 11, fontWeight: 700, color: T.text3, border: `1px dashed ${T.text3}88`, borderRadius: 6, padding: '0 6px', lineHeight: '16px', whiteSpace: 'nowrap' }}>⊘ No aplica</span>
          {onBaja && (
            <span onClick={(ev) => { ev.stopPropagation(); setBajaDe(e); setFechaBaja(''); }} title="Dar de baja (fecha opcional)"
              style={{ fontSize: 11, fontWeight: 700, color: T.bad, border: `1px solid ${T.bad}55`, borderRadius: 6, padding: '0 6px', lineHeight: '16px', whiteSpace: 'nowrap' }}>Baja</span>
          )}
        </span>
      ) : (
        <span style={{ fontSize: 11, color: empId === e.id ? T.ink : T.text3 }}>{(e.espacios || []).map((x) => x.nombre).join(' · ') || e.sector || ''}</span>
      )}
    </div>
  );

  return (
    <div data-rrhh-modal onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: '#15213E66', zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 520, maxWidth: '94vw', background: T.band, borderRadius: 16, boxShadow: T.sombra, padding: 18, border: `1px solid ${T.border}` }}>
        <div style={{ fontFamily: FT, fontWeight: 700, fontSize: 17, color: T.text }}>
          {ctx.modoFila ? `Toda la fila · ${ctx.turnoNombre}` : `${DIAS[ctx.dia]} ${ctx.nroDia} · ${ctx.turnoNombre}`}
        </div>
        <div style={{ fontFamily: FB, fontSize: 12, color: T.text3, margin: '2px 0 12px' }}>
          {ctx.modoFila
            ? (ctx.diasCargados
              ? `Lo que elijas se aplica a los ${ctx.diasCargados} ${ctx.diasCargados === 1 ? 'día cargado' : 'días cargados'} de la fila: empleado, puesto, hora de entrada u horas.`
              : 'La fila no tiene días cargados: queda reservada para el empleado que elijas.')
            : 'Una fila por empleado por turno — el mismo empleado puede estar en otro turno.'}
        </div>

        {bloqueado ? (
          <div style={{ border: `1px solid ${T.border}`, background: T.head, borderRadius: 10, padding: '8px 12px' }}>
            <div style={{ fontFamily: FB, fontSize: 13.5, fontWeight: 700, color: T.text }}>{nombreDe(empBloqueado)}</div>
            <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 1 }}>La fila es suya: para cambiar de empleado, tocá el nombre de la fila.</div>
          </div>
        ) : (<>
        <input
          ref={buscadorRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en la nómina…"
          style={{ width: '100%', boxSizing: 'border-box', fontFamily: FB, fontSize: 13, padding: '8px 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head }}
        />
        <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, marginTop: 8, overflow: 'hidden' }}>
        {/* acción primero, fija entre el buscador y la lista (patrón de SelectorBuscable) */}
        {onCrear && !yaExiste && (
          <div onClick={crear} title={q.trim() ? 'Alta en la nómina con este nombre' : 'Escribí el nombre en el buscador'}
            style={{ padding: '7px 10px', fontFamily: FB, fontSize: 13, fontWeight: 700, color: T.accentTxt, background: 'rgba(0,0,0,0.04)', borderBottom: `1px solid ${T.border2}`, cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {creando ? 'Creando…' : q.trim() ? `+ Crear "${q.trim()}" en la nómina` : '+ Crear empleado'}
          </div>
        )}
        <div style={{ maxHeight: 190, overflowY: 'auto' }}>
          {lista.propios.length > 0 && lista.resto.length > 0 && (
            <div style={{ padding: '4px 10px', fontFamily: FB, fontSize: 10.5, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', color: T.text3, background: T.head }}>Habituales de {espacio?.nombre}</div>
          )}
          {lista.propios.map((e) => <Fila key={e.id} e={e} />)}
          {lista.propios.length > 0 && lista.resto.length > 0 && (
            <div style={{ padding: '4px 10px', fontFamily: FB, fontSize: 10.5, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', color: T.text3, background: T.head }}>Otros</div>
          )}
          {lista.resto.map((e) => <Fila key={e.id} e={e} />)}
          {lista.propios.length === 0 && lista.resto.length === 0 && (
            <div style={{ padding: 12, fontFamily: FB, fontSize: 12.5, color: T.text3 }}>Sin resultados en la nómina.</div>
          )}
        </div>
        </div>
        {lista.propios.length === 0 && lista.resto.length > 0 && !q.trim() && (
          <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 6 }}>
            Cuando armes cronogramas, los habituales de {espacio?.nombre} van a aparecer primero.
          </div>
        )}
        {bajaDe && (
          <div style={{ marginTop: 8, border: `1px solid ${T.bad}55`, background: T.bad + '0D', borderRadius: 10, padding: '10px 12px' }}>
            <div style={{ fontFamily: FB, fontSize: 12.5, color: T.text, fontWeight: 700, marginBottom: 6 }}>Dar de baja a {nombreDe(bajaDe)}</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="date" value={fechaBaja} onChange={(e) => setFechaBaja(e.target.value)} autoFocus
                style={{ height: 40, boxSizing: 'border-box', flex: 1, fontFamily: FB, fontSize: 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.band }} />
              <Boton onClick={() => setBajaDe(null)}>Cancelar</Boton>
              <Boton peligro onClick={async () => { const ok = await onBaja(bajaDe, fechaBaja); if (ok) { if (empId === bajaDe.id) setEmpId(null); setBajaDe(null); } }}>Dar de baja</Boton>
            </div>
            <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 5 }}>Si dejás la fecha vacía, queda hoy.</div>
          </div>
        )}

        </>)}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '12px 0 6px' }}>
          <span style={{ fontFamily: FB, fontSize: 12, color: T.text2, textTransform: 'uppercase', letterSpacing: 0.5 }}>Puesto (opcional)</span>
          {onPuestos && (
            <span onClick={() => setEditPuestos((v) => !v)} style={{ fontFamily: FB, fontSize: 11.5, fontWeight: 700, color: T.accentTxt, cursor: 'pointer' }}>
              {editPuestos ? 'Listo' : '✎ Puestos'}
            </span>
          )}
        </div>
        {editPuestos ? <EditorPuestos puestos={puestos} onGuardar={onPuestos} sinRotulo /> : (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {ctx.puestoMixto && !editPuestos && <Chip color={T.text3} activoBg={tag === '__mixto'} onClick={() => setTag('__mixto')} title="Cada día conserva su puesto">Como están</Chip>}
          {!editPuestos && <Chip color={!tag ? T.accentTxt : T.text3} activoBg={!tag} onClick={() => setTag('')}>Sin puesto</Chip>}
          {puestos.map((p) => (
            <Chip key={p.codigo} color={T.text3} activoBg={tag === p.codigo} onClick={() => setTag(p.codigo)}>{p.nombre}</Chip>
          ))}
        </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', columnGap: 10, margin: '12px 0 0' }}>
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' }}>Entra</div>
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' }}>Sale <span style={{ textTransform: 'none', color: T.text3 }}>(opc.)</span></div>
          <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'center' }}>Horas</div>
          <CampoHora
            value={entrada} placeholder={ctx.turnoEntrada || '--:--'} title={ctx.turnoEntrada ? `Vacía = la del turno (${ctx.turnoEntrada})` : 'Vacía = la del turno'}
            onChange={(v) => { setEntrada(v); setEntradaTocada(true); if (salida && v) recalcularHoras(v, salida); }}
            style={{ height: 40, boxSizing: 'border-box', width: '100%', fontFamily: FB, fontSize: 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${entrada ? T.violet + '88' : T.border2}`, outline: 'none', color: entrada ? T.text : T.text3, background: T.head, textAlign: 'center' }}
          />
          <CampoHora
            value={salida} title="Opcional: si la cargás, la celda muestra entrada–salida"
            onChange={(v) => { setSalida(v); setSalidaTocada(true); if (v) recalcularHoras(entrada, v); }}
            style={{ height: 40, boxSizing: 'border-box', width: '100%', fontFamily: FB, fontSize: 13, padding: '0 8px', borderRadius: 10, border: `1px solid ${salida ? T.violet + '88' : T.border2}`, outline: 'none', color: salida ? T.text : T.text3, background: T.head, textAlign: 'center' }}
          />
          <input
            type="number" min="1" max="16" step="0.5" value={horas} placeholder={ctx.horasMixtas ? 'como están' : ''}
            onChange={(e) => setHoras(e.target.value === '' ? '' : Number(e.target.value))}
            style={{ height: 40, boxSizing: 'border-box', width: '100%', fontFamily: FB, fontSize: 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.head, textAlign: 'center' }}
          />
          <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 5, textAlign: 'center' }}>
            {entrada
              ? <span onClick={() => { setEntrada(''); setEntradaTocada(true); }} style={{ color: T.accentTxt, fontWeight: 700, cursor: 'pointer' }}>{ctx.turnoEntrada ? `Volver a ${ctx.turnoEntrada}` : 'Usar la del turno'}</span>
              : ctx.entradaMixta && !entradaTocada ? 'Como están' : `Con el turno${ctx.turnoEntrada ? ` · ${ctx.turnoEntrada}` : ''}`}
          </div>
          <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 5, textAlign: 'center' }}>
            {salida
              ? <span onClick={() => { setSalida(''); setSalidaTocada(true); }} style={{ color: T.accentTxt, fontWeight: 700, cursor: 'pointer' }}>Quitar salida</span>
              : ctx.salidaMixta && !salidaTocada ? 'Como están' : 'Sin informar'}
          </div>
          <div />
        </div>

        {conNovedad && (
          <div style={{ marginTop: 14, border: `1px solid ${nov ? (NOVEDAD[nov]?.color || T.violet) + '66' : T.border}`, borderRadius: 12, padding: '10px 12px', background: nov ? (NOVEDAD[nov]?.color || T.violet) + '0D' : T.head }}>
            <div style={{ fontFamily: FB, fontSize: 12, color: T.text2, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
              Novedad de este día <span style={{ textTransform: 'none', color: T.text3 }}>(no cambia el horario general · queda en el historial)</span>
            </div>
            {vacacion && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8, padding: '6px 10px', borderRadius: 10, background: VACACIONES.color + '14', border: `1px solid ${VACACIONES.color}55`, fontFamily: FB, fontSize: 12.5, color: T.text }}>
                <span>🏖 De vacaciones del <b>{fechaCorta(vacacion.desde)}</b> al <b>{fechaCorta(vacacion.hasta)}</b> ({vacacion.dias} días){vacacion.nota ? ` · ${vacacion.nota}` : ''}</span>
                {onQuitarVacaciones && <span onClick={() => onQuitarVacaciones(vacacion)} style={{ marginLeft: 'auto', color: T.bad, fontWeight: 700, cursor: 'pointer' }}>Quitar</span>}
              </div>
            )}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Chip color={T.text3} activoBg={!nov} onClick={() => setNov('')}>Ninguna</Chip>
              {Object.entries(NOVEDAD).map(([k, n]) => (
                <Chip key={k} color={n.color} activoBg={nov === k} onClick={() => setNov(k)}>{n.label}</Chip>
              ))}
              {onVacaciones && !vacacion && <Chip color={VACACIONES.color} activoBg={nov === '__vacaciones'} onClick={() => setNov('__vacaciones')}>🏖 Vacaciones</Chip>}
            </div>
            {nov === '__vacaciones' && (
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><div style={{ fontFamily: FB, fontSize: 11.5, color: T.text2, marginBottom: 3 }}>Desde</div><CampoFecha size="small" fullWidth value={vacDesde} onChange={setVacDesde} /></div>
                  <div><div style={{ fontFamily: FB, fontSize: 11.5, color: T.text2, marginBottom: 3 }}>Hasta (inclusive)</div><CampoFecha size="small" fullWidth value={vacHasta} onChange={setVacHasta} /></div>
                </div>
                <input value={vacNota} maxLength={300} onChange={(e) => setVacNota(e.target.value)} placeholder="Nota (opcional) · ej.: vacaciones 2026, 1ª parte"
                  style={{ marginTop: 8, width: '100%', boxSizing: 'border-box', height: 38, fontFamily: FB, fontSize: 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.band }} />
                <div style={{ fontFamily: FB, fontSize: 11.5, color: vacDesde && vacHasta && vacHasta < vacDesde ? T.bad : T.text3, marginTop: 5 }}>
                  {vacDesde && vacHasta && vacHasta < vacDesde ? '«Hasta» es anterior a «Desde».'
                    : vacDias ? `${vacDias} ${vacDias === 1 ? 'día corrido' : 'días corridos'}. El horario no cambia: la grilla marca esos días con 🏖.` : 'Elegí las fechas.'}
                </div>
              </div>
            )}
            {nov && nov !== '__vacaciones' && (
              <input value={notaNov} maxLength={300} onChange={(e) => setNotaNov(e.target.value)}
                placeholder={NOVEDAD[nov]?.ejemplo || 'Nota (opcional)'}
                style={{ marginTop: 8, width: '100%', boxSizing: 'border-box', height: 38, fontFamily: FB, fontSize: 13, padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.band }} />
            )}
            {nov && (nov === 'cambio_horario' || nov === 'horas_extra' || nov === 'llego_tarde') && (
              <div style={{ fontFamily: FB, fontSize: 11.5, color: T.text3, marginTop: 5 }}>
                Cambiá arriba la entrada, la salida o las horas de hoy: la semana que viene vuelve al horario de siempre.
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
          {ctx.modoFila ? (
            ctx.diasCargados ? <Boton peligro onClick={() => onGuardar(null)}>Vaciar la fila</Boton> : <span />
          ) : ctx.celda?.empleadoId ? (
            <Boton peligro onClick={() => onGuardar(null)}>Sacar de la celda</Boton>
          ) : <span />}
          <div style={{ display: 'flex', gap: 8 }}>
            <Boton onClick={onCerrar}>Cancelar</Boton>
            {(() => {
              const id = bloqueado ? ctx.duenoConDias : empId;
              const valor = (alcance) => ({
                empleadoId: id, alcance,
                puesto: tag === '__mixto' ? undefined : (tag || null),          // undefined = cada día conserva el suyo
                horas: horas === '' ? undefined : (horas > 0 ? horas : JORNADA_HS),
                // undefined = cada día conserva la suya (fila con horas distintas, sin tocar)
                entrada: ctx.entradaMixta && !entradaTocada ? undefined : (entrada && entrada !== ctx.turnoEntrada ? entrada : null),
                salida: ctx.salidaMixta && !salidaTocada ? undefined : (salida || null),
                novedad: ctx.modoFila ? undefined : (nov ? { tipo: nov, nota: notaNov.trim() } : null),
              });
              if (!ctx.modoFila && nov === '__vacaciones') {
                return <Boton activo deshabilitado={!id || !vacDias || vacGuardando} onClick={async () => {
                  if (!id || !vacDias) return;
                  setVacGuardando(true);
                  const ok = await onVacaciones(id, vacDesde, vacHasta, vacNota.trim());
                  setVacGuardando(false);
                  if (ok) onCerrar();
                }}>{vacGuardando ? 'Guardando…' : `Guardar vacaciones${vacDias ? ` (${vacDias} días)` : ''}`}</Boton>;
              }
              if (!ctx.modoFila && nov) return <Boton activo deshabilitado={!id} onClick={() => id && onGuardar(valor('dia'))}>Guardar este día</Boton>;
              if (ctx.modoFila) return <Boton activo deshabilitado={!id} onClick={() => id && onGuardar(valor('dia'))}>Aplicar a la fila</Boton>;
              // fila vacía: ¿solo este día o toda la semana? (después se sacan los francos)
              if (!ctx.celda && !ctx.duenoConDias) {
                return (<>
                  <Boton deshabilitado={!id} onClick={() => id && onGuardar(valor('dia'))}>Solo este día</Boton>
                  <Boton activo deshabilitado={!id} onClick={() => id && onGuardar(valor('semana'))} title="Carga los 7 días: después sacá los francos con click derecho">Toda la semana</Boton>
                </>);
              }
              // editando un día de una fila con más días: ¿solo este o todos?
              if (ctx.otrosDias > 0) {
                return (<>
                  <Boton deshabilitado={!id} onClick={() => id && onGuardar(valor('dia'))}>Solo este día</Boton>
                  <Boton activo deshabilitado={!id} onClick={() => id && onGuardar(valor('fila'))}>Aplicar a los {ctx.otrosDias + 1} días</Boton>
                </>);
              }
              return <Boton activo deshabilitado={!id} onClick={() => id && onGuardar(valor('dia'))}>Guardar</Boton>;
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────── puestos: agregar, editar y borrar desde el calendario (Diego 13/11/2026) ─────────
 * Un toque en el chip lo edita (código y nombre) o lo borra; «+ Puesto» agrega. Si cambia el
 * código, los turnos ya cargados con el código viejo pasan al nuevo (lo hace el servidor). */
function EditorPuestos({ puestos = [], onGuardar, sinRotulo = false }) {
  const [ed, setEd] = useState(null); // { orig: codigo|null, codigo, nombre }
  const [err, setErr] = useState('');
  const limpio = (lista) => lista.map(({ codigo, nombre }) => ({ codigo, nombre }));
  const guardar = async () => {
    // sin abreviaturas: un puesto nuevo usa el nombre como código; al editar, el código no cambia
    const nombre = ed.nombre.trim(); const codigo = ed.orig || nombre;
    if (!nombre) { setErr('Poné el nombre del puesto'); return; }
    if (puestos.some((p) => p.codigo !== ed.orig && (p.nombre.toLowerCase() === nombre.toLowerCase() || p.codigo.toLowerCase() === nombre.toLowerCase()))) { setErr(`Ya existe ${nombre}`); return; }
    const lista = ed.orig
      ? puestos.map((p) => (p.codigo === ed.orig ? { codigo, nombre } : p))
      : [...puestos, { codigo, nombre }];
    const renombres = ed.orig && ed.orig !== codigo ? [{ de: ed.orig, a: codigo }] : [];
    if (await onGuardar(limpio(lista), renombres)) { setEd(null); setErr(''); }
  };
  const borrar = async () => {
    if (await onGuardar(limpio(puestos.filter((p) => p.codigo !== ed.orig)), [])) { setEd(null); setErr(''); }
  };
  const campo = { height: 31, boxSizing: 'border-box', fontFamily: FB, fontSize: 13, borderRadius: 10, border: `1px solid ${T.border2}`, outline: 'none', color: T.text, background: T.band };
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {!sinRotulo && <span style={{ fontFamily: FB, fontSize: 12, color: T.text3, marginRight: 2 }}>Puestos:</span>}
        {puestos.map((p) => (
          <Chip key={p.codigo} color={T.accentTxt} activoBg={ed?.orig === p.codigo} title="Tocá para editar o borrar"
            onClick={() => { setEd({ orig: p.codigo, codigo: p.codigo, nombre: p.nombre }); setErr(''); }}>
            {p.nombre}
          </Chip>
        ))}
        <Chip color={T.text3} activoBg={ed && !ed.orig} onClick={() => { setEd({ orig: null, codigo: '', nombre: '' }); setErr(''); }}>+ Puesto</Chip>
      </div>
      {ed && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <input autoFocus value={ed.nombre} placeholder="Nombre del puesto (ej. Vereda)" onChange={(e) => setEd({ ...ed, nombre: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') guardar(); if (e.key === 'Escape') setEd(null); }}
              style={{ ...campo, width: 220, padding: '0 10px' }} />
            <Boton activo onClick={guardar}>{ed.orig ? 'Guardar' : '+ Agregar'}</Boton>
            {ed.orig && <Boton peligro onClick={borrar} title="Si está en uso en algún cronograma no se borra">Borrar</Boton>}
            <Boton onClick={() => { setEd(null); setErr(''); }}>Cancelar</Boton>
          </div>
          <div style={{ fontFamily: FB, fontSize: 11.5, color: err ? T.bad : T.text3, marginTop: 5 }}>
            {err || (ed.orig ? 'El cambio de nombre se ve en todas las semanas. Los que están en uso no se pueden borrar.' : 'Queda disponible para todos los cronogramas.')}
          </div>
        </div>
      )}
    </div>
  );
}

/* ───────── novedades del día: tipos y el historial del mes (usuaria 26/11/2026) ───────── */
const NOVEDAD = {
  falto: { label: 'Faltó', corto: 'Faltó', color: '#C0392B', ejemplo: 'Ej.: se sentía mal, avisó a las 9' },
  llego_tarde: { label: 'Llegó tarde', corto: 'Tarde', color: '#D35400', ejemplo: 'Ej.: llegó 10:40, colectivo' },
  horas_extra: { label: 'Horas extra', corto: 'Extra', color: '#1E8449', ejemplo: 'Ej.: se quedó 2 h más por el evento' },
  cambio_horario: { label: 'Cambio de horario', corto: 'Cambio', color: '#6C3FC5', ejemplo: 'Ej.: entró a la tarde por turno médico' },
  diligencia: { label: 'Diligencia', corto: 'Diligencia', color: '#1F6FB2', ejemplo: 'Ej.: fue al banco / trámite' },
  otro: { label: 'Otro', corto: 'Nota', color: '#5D6D7E', ejemplo: 'Nota' },
};

const VACACIONES = { label: 'Vacaciones', color: '#0E8C8C' };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000) + 1;

function ModalNovedades({ mesInicial, onCerrar, onCambio }) {
  const [mes, setMes] = useState(mesInicial); // 'YYYY-MM'
  const [items, setItems] = useState(null);
  const [vacs, setVacs] = useState([]);        // vacaciones que tocan el mes
  const [vacsAnio, setVacsAnio] = useState([]); // del año, para el total por persona
  const [recarga, setRecarga] = useState(0);
  const [error, setError] = useState('');
  const [y, m] = mes.split('-').map(Number);
  const desde = `${mes}-01`;
  const hasta = isoDe(new Date(y, m, 0));
  useEffect(() => {
    let vivo = true;
    setItems(null); setError('');
    Promise.all([RrhhAPI.novedades(desde, hasta), RrhhAPI.licencias(desde, hasta), RrhhAPI.licencias(`${y}-01-01`, `${y}-12-31`)])
      .then(([n, l, la]) => { if (vivo) { setItems(n.novedades || []); setVacs(l.licencias || []); setVacsAnio(la.licencias || []); } })
      .catch((e) => { if (vivo) setError(e?.data?.message || e.message || 'No se pudo leer el historial.'); });
    return () => { vivo = false; };
  }, [desde, hasta, y, recarga]);
  const mover = (d) => { const f = new Date(y, m - 1 + d, 1); setMes(`${f.getFullYear()}-${dd2(f.getMonth() + 1)}`); };
  // días de un período dentro de un rango (el mes o el año)
  const diasDentro = (v, a, b) => { const d0 = v.desde > a ? v.desde : a; const d1 = v.hasta < b ? v.hasta : b; return d1 >= d0 ? diasEntre(d0, d1) : 0; };
  const porEmpleado = useMemo(() => {
    const g = new Map();
    const de = (id, nombre) => { if (!g.has(id)) g.set(id, { nombre, items: [], vacs: [], diasAnio: 0 }); return g.get(id); };
    (items || []).forEach((n) => de(n.empleadoId, n.empleado).items.push(n));
    vacs.forEach((v) => de(v.empleadoId, v.empleado).vacs.push(v));
    vacsAnio.forEach((v) => { if (g.has(v.empleadoId)) g.get(v.empleadoId).diasAnio += diasDentro(v, `${y}-01-01`, `${y}-12-31`); });
    return [...g.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [items, vacs, vacsAnio, y]); // eslint-disable-line react-hooks/exhaustive-deps
  const quitarVac = async (v) => {
    if (!window.confirm(`¿Quitar las vacaciones de ${v.empleado} del ${v.desde.slice(8, 10)}/${v.desde.slice(5, 7)} al ${v.hasta.slice(8, 10)}/${v.hasta.slice(5, 7)}?`)) return;
    try { await RrhhAPI.borrarLicencia(v.id); setRecarga((x) => x + 1); onCambio?.(); } catch (e) { setError(e?.data?.message || e.message || 'No se pudo quitar.'); }
  };
  const fechaTxt = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${DIAS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; };
  const horarioTxt = (n) => {
    const hoy = `${n.entrada || 'turno'}${n.salida ? `–${n.salida}` : ''} · ${n.horas} h`;
    const b = n.novedad?.base;
    if (!b) return hoy;
    const antes = `${b.entrada || 'turno'}${b.salida ? `–${b.salida}` : ''} · ${b.horas ?? n.horas} h`;
    return antes === hoy ? hoy : `${antes} → ${hoy}`;
  };
  const exportar = async () => {
    const filas = (items || []).map((n) => ({
      Empleado: n.empleado, Fecha: n.fecha, Novedad: NOVEDAD[n.novedad?.tipo]?.label || '', Nota: n.novedad?.nota || '',
      Espacio: n.espacio || '', Turno: n.turno || '', Horario: horarioTxt(n),
    }));
    const filasVac = vacs.map((v) => ({ Empleado: v.empleado, Desde: v.desde, Hasta: v.hasta, 'Días': v.dias, 'Días en el mes': diasDentro(v, desde, hasta), Nota: v.nota || '' }));
    if (!filas.length && !filasVac.length) return;
    const ancho = (fs) => Object.keys(fs[0]).map((k) => ({ wch: Math.max(10, k.length + 2, ...fs.map((x) => String(x[k] ?? '').length + 1)) }));
    const XLSX = await import('xlsx'); // se baja recién al exportar (08/12/2026: la app pesaba 900 KB más)
    const libro = XLSX.utils.book_new();
    if (filas.length) { const hoja = XLSX.utils.json_to_sheet(filas); hoja['!cols'] = ancho(filas); XLSX.utils.book_append_sheet(libro, hoja, 'Novedades'); }
    if (filasVac.length) { const hv = XLSX.utils.json_to_sheet(filasVac); hv['!cols'] = ancho(filasVac); XLSX.utils.book_append_sheet(libro, hv, 'Vacaciones'); }
    XLSX.writeFile(libro, `novedades-${mes}.xlsx`);
  };
  return (
    <Marco ancho={620} onCerrar={onCerrar}>
      <TituloModal onCerrar={onCerrar} sub="Lo puntual de cada día (faltas, llegadas tarde, horas extra, cambios, diligencias) y las vacaciones, para revisar al liquidar. Solo lo ven dueño y admin.">
        Novedades y vacaciones del mes
      </TituloModal>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <Boton onClick={() => mover(-1)}>‹</Boton>
        <span style={{ fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text, minWidth: 130, textAlign: 'center' }}>{MESES_C[m - 1]} {y}</span>
        <Boton onClick={() => mover(1)}>›</Boton>
        <span style={{ flex: 1 }} />
        <Boton deshabilitado={!items?.length && !vacs.length} onClick={exportar} title="Bajar a Excel las novedades y vacaciones del mes">Exportar a Excel ({(items?.length || 0) + vacs.length})</Boton>
      </div>
      <div style={{ maxHeight: '60vh', overflowY: 'auto' }}>
        {error && <div style={{ fontFamily: FB, fontSize: 13, color: T.bad }}>{error}</div>}
        {!error && items === null && <div style={{ fontFamily: FB, fontSize: 13, color: T.text3 }}>Cargando…</div>}
        {!error && items && !items.length && !vacs.length && <div style={{ fontFamily: FB, fontSize: 13, color: T.text3, padding: '10px 0' }}>Sin novedades ni vacaciones este mes.</div>}
        {porEmpleado.map((g) => {
          const cuenta = {};
          g.items.forEach((n) => { const t = n.novedad?.tipo; cuenta[t] = (cuenta[t] || 0) + 1; });
          return (
            <div key={g.nombre} style={{ border: `1px solid ${T.border}`, borderRadius: 12, padding: '10px 12px', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                <span style={{ fontFamily: FB, fontWeight: 700, fontSize: 14, color: T.text, marginRight: 4 }}>{g.nombre}</span>
                {Object.entries(cuenta).map(([t, c]) => (
                  <span key={t} style={{ fontFamily: FB, fontSize: 11, fontWeight: 700, color: NOVEDAD[t]?.color || T.text3, border: `1px solid ${(NOVEDAD[t]?.color || T.text3)}55`, borderRadius: 6, padding: '0 6px' }}>{NOVEDAD[t]?.label || t} × {c}</span>
                ))}
                {g.vacs.length > 0 && (
                  <span style={{ fontFamily: FB, fontSize: 11, fontWeight: 700, color: VACACIONES.color, border: `1px solid ${VACACIONES.color}55`, borderRadius: 6, padding: '0 6px' }}>
                    🏖 {g.vacs.reduce((a, v) => a + diasDentro(v, desde, hasta), 0)} días este mes
                  </span>
                )}
                {g.diasAnio > 0 && <span style={{ fontFamily: FB, fontSize: 11, color: T.text3 }}>· {g.diasAnio} días de vacaciones en {y}</span>}
              </div>
              {g.vacs.map((v) => (
                <div key={`v${v.id}`} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '4px 0', fontFamily: FB, fontSize: 12.5, flexWrap: 'wrap' }}>
                  <span style={{ minWidth: 64, color: T.text2, fontVariantNumeric: 'tabular-nums' }}>{fechaTxt(v.desde)}</span>
                  <span style={{ minWidth: 96, fontWeight: 700, color: VACACIONES.color }}>🏖 Vacaciones</span>
                  <span style={{ flex: 1, minWidth: 160, color: T.text }}>
                    hasta {fechaTxt(v.hasta)} · {v.dias} días{diasDentro(v, desde, hasta) !== v.dias ? ` (${diasDentro(v, desde, hasta)} en este mes)` : ''}{v.nota ? ` · ${v.nota}` : ''}
                  </span>
                  <span onClick={() => quitarVac(v)} style={{ color: T.bad, fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>Quitar</span>
                </div>
              ))}
              {g.items.map((n, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '4px 0', borderTop: i ? `1px solid ${T.border}` : 'none', fontFamily: FB, fontSize: 12.5, flexWrap: 'wrap' }}>
                  <span style={{ minWidth: 64, color: T.text2, fontVariantNumeric: 'tabular-nums' }}>{fechaTxt(n.fecha)}</span>
                  <span style={{ minWidth: 96, fontWeight: 700, color: NOVEDAD[n.novedad?.tipo]?.color || T.text }}>{NOVEDAD[n.novedad?.tipo]?.label || ''}</span>
                  <span style={{ flex: 1, minWidth: 160, color: T.text }}>{n.novedad?.nota || <span style={{ color: T.text3 }}>sin nota</span>}</span>
                  <span style={{ color: T.text3, fontSize: 11.5 }}>{[n.espacio, n.turno].filter(Boolean).join(' · ')} · {horarioTxt(n)}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Marco>
  );
}

export {
  NOVEDAD,
  VACACIONES,
  ModalNovedades,
  EditorPuestos,
  ModalExportar,
  ModalFecha,
  ModalNuevaSemana,
  ModalVaciar,
  ModalCalendario,
  ModalTurno,
  ModalEspacio,
  ModalAsignar,
};
