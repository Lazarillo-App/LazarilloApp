// src/componentes/CampoImporte.jsx
// Campo de IMPORTE de la app (Diego 19/11/2026: "no quiero contar ceros"). Regla única para
// todo importe que se tipea: se ve en formato moneda MIENTRAS se escribe —"$" adentro del
// campo, punto de miles, coma decimal, hasta 2 decimales, alineado a la derecha— y el cursor
// no salta al final al reformatear.
//  - value: número (o '' / null = vacío). onChange(numero | '') devuelve el número limpio:
//    quien lo usa guarda números, nunca el texto con puntos.
//  - Un "." recién tipeado (teclado numérico) o pegado se toma como coma decimal; los puntos
//    que ya estaban son de miles (misma regla que la carga de factura, Diego 06/11/2026).
//  - Acepta todas las props de TextField (label, size, sx, disabled, autoFocus…).
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TextField, InputAdornment } from '@mui/material';

import { textoImporte, numeroDeImporte, importeATexto, contar, posTras } from './importeTexto';
// Las funciones de formato viven en importeTexto.js (sin MUI, las usa la página pública); se reexportan
// acá para no cambiar ningún import de la app.
export { textoImporte, numeroDeImporte, importeATexto, tipearImporte } from './importeTexto';

export default function CampoImporte({ value, onChange, InputProps, inputProps, ...props }) {
  const ref = useRef(null);
  const cursor = useRef(null);
  const [texto, setTexto] = useState(() => importeATexto(value));
  // Si el valor cambia desde afuera (padrino, editar otro ítem), se muestra formateado;
  // mientras se tipea manda lo escrito (no se pisa "10.000," a mitad de la coma).
  useEffect(() => {
    if (numeroDeImporte(texto) !== (value === null ? '' : value === '' ? '' : Number(value))) setTexto(importeATexto(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && cursor.current !== null && document.activeElement === el) { const p = posTras(texto, cursor.current); el.setSelectionRange(p, p); }
    cursor.current = null;
  }, [texto]);
  return (
    <TextField
      {...props}
      inputRef={ref}
      value={texto}
      onChange={(e) => {
        const t = e.target;
        const nuevo = textoImporte(t.value, e.nativeEvent);
        const sel = t.selectionStart ?? t.value.length;
        // Un "." recién tipeado se vuelve coma: cuenta como carácter que importa.
        cursor.current = contar(t.value, sel) + (e.nativeEvent?.data === '.' && nuevo.includes(',') ? 1 : 0);
        setTexto(nuevo);
        onChange?.(numeroDeImporte(nuevo));
      }}
      InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment>, ...InputProps }}
      inputProps={{ inputMode: 'decimal', style: { textAlign: 'right' }, ...inputProps }}
    />
  );
}
