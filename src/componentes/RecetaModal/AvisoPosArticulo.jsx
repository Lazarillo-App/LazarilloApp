import React, { useEffect, useState } from 'react';
import { Box, Button, Checkbox, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { httpBiz } from '@/servicios/apiBusinesses';

// Aviso al abrir un artículo creado en Lazarillo (Diego 07/12/2026), arriba de Ficha y Receta:
//  · sin código del POS → «todavía no está vinculado» y un botón que lleva a la Ficha a buscarlo;
//  · con código pero sin responder qué nombre queda al vincular → la pregunta, acá mismo.
// La respuesta se puede recordar para este sector (Recetas), en este navegador; recordada, se
// aplica sola y el aviso no aparece. Con × se oculta hasta volver a abrir el artículo.
const LS = 'lz.vincularPos.nombre.recetas';
const leer = () => { try { return localStorage.getItem(LS); } catch { return null; } };

export default function AvisoPosArticulo({ articuloId, onIrFicha }) {
  const [info, setInfo] = useState(null);
  const [cerrado, setCerrado] = useState(false);
  const [recordar, setRecordar] = useState(() => leer() != null);
  const [listo, setListo] = useState(null);

  const responder = async (pos, codigo, silencioso = false) => {
    try {
      const r = await httpBiz(`/articles/${articuloId}`, { method: 'PATCH', body: { codigoExterno: codigo, nombreDelPos: pos } });
      if (!silencioso) setListo(r?.vinculo?.vinculado
        ? `Quedó vinculado con el POS (${r.vinculo.posId}). Cerrá y volvé a abrir para ver sus ventas.`
        : pos ? 'Al vincularse va a quedar con el nombre del POS.' : 'Al vincularse va a quedar con el nombre de acá.');
      setInfo((i) => (i ? { ...i, nombre_del_pos: pos } : i));
    } catch { if (!silencioso) setListo('No se pudo guardar. Probá de nuevo desde la Ficha.'); }
  };

  useEffect(() => {
    setInfo(null); setCerrado(false); setListo(null);
    if (articuloId == null || Number(articuloId) >= 0) return undefined;
    let vivo = true;
    httpBiz(`/articles/${articuloId}`, { method: 'GET' })
      .then((r) => {
        if (!vivo) return;
        const a = r?.articulo || {};
        setInfo(a);
        // Respuesta recordada para este sector: se aplica sola, sin preguntar.
        const rec = leer();
        if (a.codigo_pos && a.nombre_del_pos == null && rec) responder(rec === 'pos', a.codigo_pos, true);
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, [articuloId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info || cerrado) return null;
  const sinCodigo = !info.codigo_pos;
  const sinRespuesta = !sinCodigo && info.nombre_del_pos == null;
  if (!sinCodigo && !sinRespuesta && !listo) return null;

  const elegir = (pos) => {
    try { if (recordar) localStorage.setItem(LS, pos ? 'pos' : 'lazarillo'); } catch { /* sin storage */ }
    responder(pos, info.codigo_pos);
  };

  return (
    <Box sx={{ mr: 2.5, ml: { xs: 2.5, md: '150px' }, mt: 1.5, border: '1px solid #BFDCEF', background: '#F3F9FD', borderRadius: 1.5,
      px: 1.4, py: 1, display: 'flex', gap: 1, alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {listo ? (
          <Typography sx={{ fontSize: '.8rem', color: '#2A7DB5', fontWeight: 600 }}>✓ {listo}</Typography>
        ) : sinCodigo ? (
          <Stack direction="row" spacing={1.2} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography sx={{ fontSize: '.8rem', flex: 1, minWidth: 220 }}>
              <b>Este artículo se creó en Lazarillo y todavía no tiene el código del POS:</b> sin él no se ven sus ventas.
            </Typography>
            <Button size="small" variant="contained" onClick={onIrFicha} sx={{ textTransform: 'none', minHeight: 32 }}>
              Buscar su código
            </Button>
          </Stack>
        ) : (
          <>
            <Typography sx={{ fontSize: '.8rem', fontWeight: 600, mb: .6 }}>
              Cuando llegue del POS (código {info.codigo_pos}), ¿se llama igual que en tu sistema de venta?
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Button size="small" variant="outlined" onClick={() => elegir(true)} sx={{ textTransform: 'none', minHeight: 32 }}>
                Sí, como en el POS
              </Button>
              <Button size="small" variant="outlined" onClick={() => elegir(false)} sx={{ textTransform: 'none', minHeight: 32 }}>
                No, dejar «{info.nombre}»
              </Button>
              <Stack direction="row" alignItems="center" sx={{ ml: 'auto' }}>
                <Checkbox size="small" checked={recordar} sx={{ p: .4 }}
                  onChange={(e) => { setRecordar(e.target.checked); if (!e.target.checked) { try { localStorage.removeItem(LS); } catch { /* sin storage */ } } }} />
                <Typography sx={{ fontSize: '.75rem', color: 'text.secondary' }}>Recordar en Recetas</Typography>
              </Stack>
            </Stack>
          </>
        )}
      </Box>
      <IconButton size="small" aria-label="Ocultar" onClick={() => setCerrado(true)} sx={{ p: .3, mt: -.3 }}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
