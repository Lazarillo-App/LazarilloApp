// Logos de «Ya lo usan» armados a mano (gris, en landing-logos.js / logo-renato.js) y los negocios
// a los que corresponden. La landing los muestra siempre, salvo que su negocio quede pausado u
// oculto en Panel super › Logos de la home. Los demás negocios con logo los agrega el servidor.
export const IDS_LOGOS_FIJOS = {
  'Container Bar': [147, 208],
  'Container FC': [204],
  Comercio: [210, 206],
  MigaGO: [190],
  'Llévalo Listo': [214],
  Renato: [231],
};
export const ID_FIJO = new Set(Object.values(IDS_LOGOS_FIJOS).flat());
