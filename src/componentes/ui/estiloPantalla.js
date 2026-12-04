// src/componentes/ui/estiloPantalla.js
// Estilo común de las pantallas principales (usuaria 04/12/2026: «unifiquemos los estilos de las pantallas, en
// el celular y en la compu, que se vean iguales; Configuración quedó con el estilo viejo»). La referencia son
// las pantallas nuevas de Diego (Producción, Mantenimiento, Conciliación): fondo T.bg, títulos Sora, texto
// Archivo, pestañas como botones redondeados y tarjetas blancas de borde suave. Para las pantallas armadas
// con MUI (Configuración, Perfil, Mi equipo) sin rehacerlas: estos sx las llevan a ese estilo.
import { T, FT, FB } from './temaDiego';

/** Contenedor de la página: fondo y letra del tema. */
export const sxPagina = { bgcolor: T.bg, fontFamily: FB, minHeight: 'calc(100vh - 64px)' };

/** Pestañas MUI como botones redondeados (la elegida en tinta), deslizables en el celular. */
export const sxPestanas = {
  minHeight: 0, mb: 0.5,
  '& .MuiTabs-indicator': { display: 'none' },
  '& .MuiTabs-flexContainer': { gap: 0.75, py: 0.5 },
  '& .MuiTab-root': {
    textTransform: 'none', fontFamily: FB, fontWeight: 600, fontSize: 13.5, color: T.text2,
    minHeight: 38, height: 38, px: 1.75, borderRadius: '10px', border: `1px solid ${T.border2}`, bgcolor: T.band,
    '& .MuiSvgIcon-root': { fontSize: 18 },
    '&:hover': { borderColor: T.accent },
  },
  '& .MuiTab-root.Mui-selected': { bgcolor: T.ink, color: '#fff', borderColor: T.ink },
  '& .MuiTabs-scrollButtons.Mui-disabled': { opacity: 0.25 },
};

/** Tarjeta (Paper outlined) y su cabecera. */
export const sxTarjeta = { borderRadius: '14px', overflow: 'hidden', borderColor: T.border, bgcolor: T.band, boxShadow: T.sombraSuave };
export const sxTarjetaCabecera = { bgcolor: T.head, borderBottom: `1px solid ${T.border}` };
export const sxTarjetaTitulo = { fontFamily: FT, fontWeight: 700, fontSize: 14, color: T.text };
export const colorIcono = T.accentTxt;
export const estiloTituloPagina = { fontFamily: FT, fontWeight: 800, color: T.ink };
