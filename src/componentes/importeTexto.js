// src/componentes/importeTexto.js
// Formato de importes mientras se tipea (Diego 19/11/2026: «no quiero contar ceros»), sin React ni MUI,
// para que lo use también la página pública sin cargar MUI. CampoImporte.jsx lo reexporta: es la misma
// regla de siempre.
export function textoImporte(v, ev) {
  let s = String(v ?? '');
  const puntoNuevo = !ev || !ev.inputType || ev.inputType === 'insertFromPaste' || ev.inputType === 'insertFromDrop' || ev.data === '.';
  if (!s.includes(',') && puntoNuevo) {
    const ult = s.lastIndexOf('.');
    if (ult >= 0) {
      const dec = s.slice(ult + 1).replace(/[^\d]/g, '');
      if (dec.length < 3) s = s.slice(0, ult).replace(/\./g, '') + ',' + dec;
    }
  }
  const limpio = s.replace(/[^\d,]/g, '');
  if (!limpio) return '';
  const partes = limpio.split(',');
  const ent = (partes[0] || '0').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return partes.length > 1 ? ent + ',' + partes.slice(1).join('').slice(0, 2) : ent;
}
export const numeroDeImporte = (t) => {
  const s = String(t ?? '').replace(/\./g, '').replace(',', '.');
  if (s === '' || s === '.') return '';
  const n = Number(s);
  return Number.isFinite(n) ? n : '';
};
export const importeATexto = (n) => (n === '' || n == null || !Number.isFinite(Number(n)) ? ''
  : Number(n).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));

export const significativo = (c) => /[\d,]/.test(c);
export const contar = (t, cur) => { let n = 0; for (let i = 0; i < Math.min(cur, t.length); i++) if (significativo(t[i])) n++; return n; };
export const posTras = (t, n) => { if (n <= 0) return 0; let c = 0; for (let i = 0; i < t.length; i++) if (significativo(t[i]) && ++c === n) return i + 1; return t.length; };

// Para campos propios (no TextField) que guardan el TEXTO: devuelve lo tipeado con miles y deja el cursor
// en el mismo dígito (Diego 23/11/2026: «todos los campos con importe con divisores de miles»).
// Uso: onChange={(e) => setTexto(tipearImporte(e))}. El texto se lee con numeroDeImporte.
export function tipearImporte(e) {
  const t = e.target;
  const sel = t.selectionStart ?? t.value.length;
  const nuevo = textoImporte(t.value, e.nativeEvent);
  const n = contar(t.value, sel) + (e.nativeEvent?.data === '.' && nuevo.includes(',') ? 1 : 0);
  requestAnimationFrame(() => { if (document.activeElement === t) { const p = posTras(t.value, n); t.setSelectionRange(p, p); } });
  return nuevo;
}
