// src/componentes/configuracion/HistorialLinea.jsx
// Avance del historial hacia atrás de un POS conectado (usuaria 02/12/2026): al conectar se traen los
// últimos 3 meses y cada noche se sigue hacia atrás de a tramos, sin saturar la API del sistema.
import React from 'react';
import { Typography } from '@mui/material';

const mesAnio = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }) : '');

export default function HistorialLinea({ historial, ventasHasta }) {
  if (!ventasHasta) return null;
  const h = historial;
  let texto;
  if (!h) texto = 'Historial: esta noche empieza a traer lo anterior a los últimos 3 meses, de a poco para no saturar al sistema.';
  else if (h.completo) texto = <>Historial completo: desde <b style={{ color: '#15213E' }}>{mesAnio(h.desde)}</b>.</>;
  else texto = <>Historial: ya está desde <b style={{ color: '#15213E' }}>{mesAnio(h.desde)}</b> · sigue trayendo lo anterior todas las noches.</>;
  return (
    <Typography variant="body2" color="text.secondary">
      🗂 {texto}{h?.ultimo_error ? ` (la última vez falló: ${h.ultimo_error}; se reintenta esta noche)` : ''}
    </Typography>
  );
}
