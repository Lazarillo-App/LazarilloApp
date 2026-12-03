/* eslint-disable no-unused-vars */
// src/componentes/VistaCartaMenu.jsx
/* eslint-disable no-empty */
//
// Vista "carta / menú" de los artículos reales del negocio.
// Etapa 1: toma el árbol de artículos ya organizado en la tabla y lo maqueta
// como carta de restaurante (modo por rubro o por agrupación), con estilos
// editables (tipografías, colores, tamaño de hoja) y exportación a PDF.
//
// NO toca la organización real (agrupaciones, rubros, precios): es la misma
// información vista de otra manera. Todo el estado de diseño es local y solo
// sirve para exportar (no se persiste en esta etapa).
//
import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import ArticuloAccionesMenu from "./ArticuloAccionesMenu";
import { showAlert } from "../servicios/appAlert";
import { showPrompt } from "../servicios/appPrompt";
import { BASE } from "../servicios/apiBase";
import SubrubroAccionesMenu from "./SubrubroAccionesMenu";
import { useNormalizarNombres } from "../hooks/useNormalizarNombres";
import { nombreAgrupacionVisible } from "../utils/agrupacionNombre";
import useCelular from "./base/useCelular";
import { achicarFoto } from "@/utils/achicarFoto";

// Feature flag: imagen decorativa por hoja (fondo/banner/esquina). Implementada y
// funcionando, pero oculta del botón de la toolbar a pedido de la usuaria (2026-09)
// hasta repensar la experiencia con calma. Ver el comentario junto al botón "📷 Imagen".
const IMAGEN_HOJA_HABILITADA = false;

/* ───────────────────────── Tipografías (Google Fonts) ───────────────────────── */
const MENU_FONTS = [
  { label: "Sora + Archivo", d: "'Sora',sans-serif", b: "'Archivo',sans-serif", imp: "Sora:wght@600;700&family=Archivo:wght@400;600" },
  { label: "Playfair + Lato", d: "'Playfair Display',serif", b: "'Lato',sans-serif", imp: "Playfair+Display:wght@600;700;900&family=Lato:wght@400;700" },
  { label: "Cormorant + Montserrat", d: "'Cormorant Garamond',serif", b: "'Montserrat',sans-serif", imp: "Cormorant+Garamond:wght@600;700&family=Montserrat:wght@400;600" },
  { label: "Bebas + Archivo", d: "'Bebas Neue',sans-serif", b: "'Archivo',sans-serif", imp: "Bebas+Neue&family=Archivo:wght@400;600" },
  { label: "Libre Baskerville", d: "'Libre Baskerville',serif", b: "'Source Sans 3',sans-serif", imp: "Libre+Baskerville:wght@400;700&family=Source+Sans+3:wght@400;600" },
  { label: "Oswald + Nunito", d: "'Oswald',sans-serif", b: "'Nunito Sans',sans-serif", imp: "Oswald:wght@500;600&family=Nunito+Sans:wght@400;600" },
  { label: "Abril + Poppins", d: "'Abril Fatface',serif", b: "'Poppins',sans-serif", imp: "Abril+Fatface&family=Poppins:wght@400;500" },
  { label: "DM Serif + DM Sans", d: "'DM Serif Display',serif", b: "'DM Sans',sans-serif", imp: "DM+Serif+Display&family=DM+Sans:wght@400;500" },
  { label: "Marcellus + Karla", d: "'Marcellus',serif", b: "'Karla',sans-serif", imp: "Marcellus&family=Karla:wght@400;600" },
  { label: "Fraunces + Work Sans", d: "'Fraunces',serif", b: "'Work Sans',sans-serif", imp: "Fraunces:wght@500;600;700&family=Work+Sans:wght@400;500" },
];
const MENU_INKS = ["#2a2320", "#1f2a37", "#3a1212", "#23402e", "#2d2150", "#402a12", "#0f2a3a", "#3a2330", "#143230", "#37231a"];
const MENU_LINES = ["dotted", "solid", "dashed", "double"];
const MENU_ORN = ["", "✦", "❖", "◆", "❉", "✻", "·", "—", "☙", "✿", "❀", "➳", "✺", "❧", "✠"];
const MENU_FRAMES = ["box", "line", "double", "none"];
const pickRnd = (a) => a[Math.floor(Math.random() * a.length)];

const loadScript = (src) => new Promise((res, rej) => {
  if ([...document.scripts].some((s) => s.src === src)) return res();
  const sc = document.createElement("script");
  sc.src = src; sc.onload = () => res(); sc.onerror = () => rej(new Error("no load " + src));
  document.head.appendChild(sc);
});
let _libsP = null;
const ensureLibs = () => {
  if (!_libsP) _libsP = (async () => {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
  })();
  return _libsP;
};

const DISENO_BASE = {
  dFont: "'Sora',sans-serif", bFont: "'Archivo',sans-serif", fontImp: MENU_FONTS[0].imp,
  bg: "#ffffff", ink: "#2a2320", title: "#2a2320", price: null, leader: "#cfc7ba",
  line: "dotted", align: "left", upper: false, orn: "", frame: "box",
  // Etapa 2A+: controles finos de estilo
  itemGap: 3,        // interlineado entre ítems (px)
  logoAlign: "center", // posición del logo: left | center | right
  logoSize: 72,      // alto máximo del logo (px, antes de la escala del render)
  logoGap: 14,       // espacio debajo del logo/nombre, antes del resto de la carta (px)
  sectionSize: 16,   // tamaño de los títulos de sección (rubro)
  iconSize: 16,      // tamaño del icono de sección
  itemSize: 14.5,    // tamaño del nombre del artículo
  descSize: 11.5,    // tamaño de la descripción
};
function nuevoDisenoCfg(accent) {
  const f = pickRnd(MENU_FONTS), ink = pickRnd(MENU_INKS);
  return {
    dFont: f.d, bFont: f.b, fontImp: f.imp, ink,
    title: pickRnd([accent, ink, ink, pickRnd(MENU_INKS)]),
    leader: "#cfc7ba", line: pickRnd(MENU_LINES),
    align: pickRnd(["left", "left", "center"]), upper: Math.random() < 0.5,
    orn: pickRnd(MENU_ORN), frame: pickRnd(MENU_FRAMES),
  };
}

/* ───────────────────────── Íconos por nombre ───────────────────────── */
const ICON_MAP = [
  [/(hamburg|burger)/i, "🍔"], [/(cerveza|beer|pinta|\bipa\b|lager|porter|stout|chopp|birra)/i, "🍺"],
  [/(caf[eé]|espresso|capuc|latte|cortado|flat white)/i, "☕"], [/(pizza|muzza|fugazz|napolitana)/i, "🍕"],
  [/(gaseosa|coca|sprite|fanta|refresco|\bsoda\b)/i, "🥤"], [/(vino|malbec|cabernet|tinto|rosado)/i, "🍷"],
  [/(trago|c[oó]ctel|cocktail|\bgin\b|fernet|aperol|negroni|mojito|daiquiri|margarita|caipi|spritz)/i, "🍸"],
  [/(whisky|whiskey|vodka|\bron\b|tequila|licor|aperitivo)/i, "🥃"], [/(postre|torta|tarta|helado|brownie|\bflan\b|cheesecake|dulce|cookie|alfajor|waffle)/i, "🍰"],
  [/(papas|fritas|fries|nachos|picada)/i, "🍟"], [/(ensalada|salad|veggie)/i, "🥗"], [/(pollo|chicken|alita|nugget)/i, "🍗"],
  [/(carne|bife|asado|lomo|milanesa|milanga|steak|parrilla|bondiola)/i, "🥩"], [/(pasta|fideo|[ñn]oqui|raviol|sorrentino|tallar)/i, "🍝"],
  [/(taco|burrito|quesadilla|mexican)/i, "🌮"], [/(sushi|roll|nigiri|sashimi)/i, "🍣"],
  [/(sandwich|s[áa]ndwich|sangu|tostado|lomito|choripan|pancho|hot.?dog)/i, "🥪"], [/(jugo|exprimido|limonada|smoothie|batido)/i, "🧃"],
  [/(agua|mineral)/i, "💧"], [/(desayuno|merienda|medialun|factura|croissant|tostada)/i, "🥐"], [/(huevo|revuelto|omelette|brunch)/i, "🍳"],
  [/(queso|cheese)/i, "🧀"], [/(fruta|frutilla|banana)/i, "🍓"], [/(promo|combo|oferta|2x1)/i, "🎉"],
  [/(festejo|cumple|evento|fiesta)/i, "🎈"], [/(infusi[oó]n|\bt[eé]\b|mate)/i, "🍵"], [/(cervezas|bebidas)/i, "🍺"], [/(comidas|platos)/i, "🍽️"],
];
const iconFor = (name) => { const s = String(name || ""); for (const [re, ic] of ICON_MAP) if (re.test(s)) return ic; return ""; };

/* ───────────────────────── Geometría de papel ───────────────────────── */
const PAPER_SIZES = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], Oficio: [216, 330], Carta: [216, 279] };
const PX_PER_MM = 96 / 25.4;

const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const clean = (s) => String(s ?? "").trim();
const isSin = (s) => { const v = clean(s).toLowerCase(); return v === "" || v === "sin categoría" || v === "sin categoria" || v === "sin subrubro" || v === "sin rubro" || v === "sin agrupación" || v === "sin agrupacion"; };

/* ───────────────────────────────────────────────────────────────────────────
   MODELO DE MAQUETA (Etapa 2A)

   La carta es una lista de HOJAS. Cada hoja tiene:
     { id, nombre, cols: 1..4, columnas: [ [seccionId, ...], ... ] }
   Las secciones viven aparte, indexadas por id:
     seccion = { id, titulo, itemIds: [artId, ...] }
   Y los artículos por id (para render).

   Estado inicial (según lo definido): cada rubro/agrupación arranca como su
   propia hoja de 1 columna, con su sección adentro.
─────────────────────────────────────────────────────────────────────────── */

// Aplana artículos a un diccionario por id.
function indexarArticulos(articulosPlano) {
  const byId = new Map();
  for (const a of articulosPlano) {
    if (!clean(a.nombre)) continue;
    byId.set(String(a.id), a);
  }
  return byId;
}

// Maqueta vacía: una hoja en blanco + TODAS las secciones (rubro/agrupación) en el
// pool, listas para arrastrar. Es el arranque por defecto cuando no hay carta guardada:
// el usuario elige vista y arma su carta trayendo secciones.
function maquetaVacia(articulosPlano, modo) {
  const activos = articulosPlano.filter((a) => clean(a.nombre));
  const secciones = new Map();
  const push = (titulo, id) => {
    const t = titulo || "Otros";
    if (!secciones.has(t)) secciones.set(t, []);
    secciones.get(t).push(String(id));
  };
  if (modo === "rubro") {
    for (const a of activos) push(isSin(a.rubro) ? "Otros" : clean(a.rubro), a.id);
  } else {
    for (const a of activos) push((!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion), a.id);
  }
  const seccionesObj = {};
  const poolSecciones = [];
  let n = 0;
  for (const [titulo, itemIds] of secciones) {
    const sid = "sec-" + (n++);
    const ordenados = itemIds.slice().sort((x, y) => {
      const ax = clean((articulosPlano.find(a => String(a.id) === x) || {}).nombre);
      const ay = clean((articulosPlano.find(a => String(a.id) === y) || {}).nombre);
      return ax.localeCompare(ay, "es");
    });
    seccionesObj[sid] = { id: sid, titulo, origen: titulo, tipo: modo === "rubro" ? "rubro" : "agrupacion", itemIds: ordenados };
    poolSecciones.push(sid);   // ← al pool, no a una hoja
  }
  // Una única hoja vacía para empezar a armar.
  const hojas = [{ id: "hoja-inicial", nombre: "NUEVA HOJA", cols: 1, columnas: [[]] }];
  return { hojas, secciones: seccionesObj, pool: { secciones: poolSecciones, items: [] }, removidos: [], gruposVinculados: {} };
}

/* ───────────────────────────────────────────────────────────────────────────
   RECONCILIACIÓN (Etapa 2B)

   Toma la maqueta guardada + los artículos reales actuales y devuelve una
   maqueta válida:
   - Respeta orden/columnas/fusiones/quitados de lo guardado.
   - Ignora artículos que ya no existen (borrados/discontinuados).
   - Agrega artículos NUEVOS (que no estaban al guardar) al final de su sección
     natural (por rubro/agrupación según el modo). Si su sección no existe en la
     maqueta guardada, crea una hoja nueva para ellos.
─────────────────────────────────────────────────────────────────────────── */
function reconciliar(guardada, articulosPlano, modo) {
  const activos = articulosPlano.filter((a) => clean(a.nombre));
  const idsReales = new Set(activos.map((a) => String(a.id)));
  // Artículos que el usuario sacó a mano de la carta (quitarItem/quitarBloque):
  // no deben resucitar como "nuevos" cada vez que se reconcilia (ej: al recargar la página).
  const removidos = new Set((guardada.removidos || []).map(String));
  // Cartas guardadas antes del arreglo: una vinculación quitada quedaba anotada
  // como "__grupo__<gid>" en removidos. Se pasa al formato nuevo (sus artículos
  // a Sacados, la vinculación marcada `quitado`). Si ya no queda la entrada de
  // la vinculación, solo se limpia el pseudo-id.
  const gruposGuardados = { ...(guardada.gruposVinculados || {}) };
  for (const r of Array.from(removidos)) {
    if (!r.startsWith("__grupo__")) continue;
    removidos.delete(r);
    const gid = r.slice("__grupo__".length);
    const g = gruposGuardados[gid];
    if (!g) continue;
    const excl = new Set((g.excluidos || []).map(String));
    for (const mid of g.memberIds || []) if (!excl.has(String(mid))) removidos.add(String(mid));
    gruposGuardados[gid] = { ...g, quitado: true };
  }

  // Clonar la maqueta guardada (profundo simple)
  const hojas = (guardada.hojas || []).map((h) => ({
    ...h,
    columnas: (h.columnas || []).map((c) => c.slice()),
  }));
  const secciones = {};
  for (const [sid, sec] of Object.entries(guardada.secciones || {})) {
    // filtrar ítems que ya no existen. `origen` = pertenencia real que originó la
    // sección; el título es solo la etiqueta visible y se puede renombrar aparte.
    // Cartas v2 no lo traen: se deriva del título.
    secciones[sid] = {
      ...sec,
      origen: sec.origen ?? sec.titulo,
      // `tipo` = de qué eje real viene la sección (agrupación o rubro) — se fija
      // UNA sola vez acá y nunca se vuelve a inferir por nombre (evita el caso
      // real de "Bebida"/"Cafetería" existiendo como agrupación Y como rubro a
      // la vez, que hacía clasificar mal la sección y perder sus artículos).
      // Cartas viejas (sin `tipo` guardado) vienen de una maqueta que YA era
      // 100% de un solo eje (el `modo` con que se llama acá), así que ese modo
      // es el tipo correcto.
      tipo: sec.tipo ?? (modo === "rubro" ? "rubro" : "agrupacion"),
      // Los separadores y las filas de "vinculación" son pseudo-ids: no son artículos
      // reales, así que no deben filtrarse contra idsReales (si no, desaparecen solos
      // apenas se recarga la página).
      itemIds: (sec.itemIds || []).filter((id) =>
        idsReales.has(String(id)) || String(id).startsWith("__sep__") || String(id).startsWith("__grupo__")
      ),
    };
  }

  // IDs de artículos que YA están ubicados en alguna sección de la maqueta
  const yaUbicados = new Set();
  const pseudoGruposPresentes = new Set();
  for (const sec of Object.values(secciones)) {
    for (const id of sec.itemIds) {
      yaUbicados.add(String(id));
      if (String(id).startsWith("__grupo__")) pseudoGruposPresentes.add(String(id));
    }
  }
  // Miembros de una vinculación ya están representados por su fila agrupada:
  // no son "nuevos" — pero SOLO si esa fila fusionada sigue existiendo en
  // alguna sección. Si la vinculación se borró/disolvió en el backend (o se
  // la "quitó de la carta" a mano) y nada limpió todavía esta entrada vieja,
  // sin este chequeo sus miembros quedaban escondidos para siempre: no están
  // en ninguna sección real pero tampoco caen en el fallback de "nuevo" de
  // abajo, así que el grupo entero desaparecía de la vista sin volver nunca.
  const gruposVinculadosVigentes = {};
  for (const [gid, g] of Object.entries(gruposGuardados)) {
    // Quitada a mano de la carta: se conserva la entrada (para que no se
    // vuelva a colocar sola) pero sus artículos no cuentan como ubicados.
    if (g.quitado) { gruposVinculadosVigentes[gid] = g; continue; }
    if (!pseudoGruposPresentes.has("__grupo__" + gid)) continue;
    gruposVinculadosVigentes[gid] = g;
    for (const id of g.memberIds || []) yaUbicados.add(String(id));
  }

  // Título de sección natural de un artículo (según modo), igual que maquetaInicial
  const tipoNatural = modo === "rubro" ? "rubro" : "agrupacion";
  const tituloNatural = (a) => {
    if (modo === "rubro") return isSin(a.rubro) ? "Otros" : clean(a.rubro);
    return (!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion);
  };

  // Mapa "tipo|título" -> secId existente (para colgar nuevos en su sección
  // natural) — la clave incluye el tipo porque un mismo nombre puede existir
  // como agrupación Y como rubro a la vez (secciones distintas).
  const secPorTitulo = new Map();
  for (const [sid, sec] of Object.entries(secciones)) {
    const key = `${sec.tipo ?? "agrupacion"}|${sec.origen ?? sec.titulo}`;
    if (!secPorTitulo.has(key)) secPorTitulo.set(key, sid);
  }

  // Artículos nuevos (no ubicados): agruparlos por su título natural
  const nuevosPorTitulo = new Map();
  for (const a of activos) {
    if (yaUbicados.has(String(a.id))) continue;
    if (removidos.has(String(a.id))) continue;
    const t = tituloNatural(a);
    if (!nuevosPorTitulo.has(t)) nuevosPorTitulo.set(t, []);
    nuevosPorTitulo.get(t).push(String(a.id));
  }

  let nSec = Object.keys(secciones).length;
  // Secciones nuevas (ids) que no tienen todavía una hoja asignada — van al
  // pool, NUNCA se arma una hoja sola para ellas. Mismo criterio que
  // maquetaVacia ("← al pool, no a una hoja"): quién arma las hojas es la
  // usuaria, no la reconciliación. Antes esto creaba una hoja nueva acá mismo,
  // así que cada vez que aparecía un artículo en un rubro/agrupación sin
  // sección guardada (típico: la primera promo nueva de un negocio, que cae
  // en la agrupación "Promociones") te aparecía una hoja "Promociones" sola,
  // sin haberla pedido.
  const poolSeccionesNuevas = [];
  for (const [titulo, ids] of nuevosPorTitulo) {
    const ordenados = ids.slice().sort((x, y) => {
      const ax = clean((activos.find((a) => String(a.id) === x) || {}).nombre);
      const ay = clean((activos.find((a) => String(a.id) === y) || {}).nombre);
      return ax.localeCompare(ay, "es");
    });
    const sidExistente = secPorTitulo.get(`${tipoNatural}|${titulo}`);
    if (sidExistente) {
      // agregar al final de la sección existente
      secciones[sidExistente].itemIds.push(...ordenados);
    } else {
      const sid = "sec-new-" + (nSec++);
      secciones[sid] = { id: sid, titulo, origen: titulo, tipo: tipoNatural, itemIds: ordenados };
      poolSeccionesNuevas.push(sid);
      secPorTitulo.set(`${tipoNatural}|${titulo}`, sid);
    }
  }

  // Limpiar referencias a secciones vacías que quedaron en columnas (opcional: dejarlas)
  return {
    hojas,
    secciones,
    pool: {
      secciones: [...(guardada.pool?.secciones || []), ...poolSeccionesNuevas],
      items: guardada.pool?.items || [],
    },
    removidos: Array.from(removidos),
    gruposVinculados: gruposVinculadosVigentes,
  };
}

// Sacar de la carta una lista de ids que puede incluir filas de vinculación
// ("__grupo__<gid>"). La fila agrupada no es un artículo: si se la anotaba tal
// cual en `removidos`, no aparecía en "Sacados" (que lista artículos) y no
// había forma de volver a ponerla. Ahora sus artículos (los que estaban dentro
// de la fila, no los ya excluidos que se ven sueltos) pasan a "Sacados" uno
// por uno, y la vinculación queda marcada `quitado` para que no se vuelva a
// colocar sola. Se pueden traer de vuelta de a uno, como artículos sueltos.
function anotarQuitados(m, ids) {
  const gruposVinculados = { ...(m.gruposVinculados || {}) };
  const sueltos = [];
  for (const id of ids) {
    const sid = String(id);
    if (sid.startsWith("__grupo__")) {
      const gid = sid.slice("__grupo__".length);
      const g = gruposVinculados[gid];
      if (!g) continue;
      const excl = new Set((g.excluidos || []).map(String));
      for (const mid of g.memberIds || []) if (!excl.has(String(mid))) sueltos.push(String(mid));
      gruposVinculados[gid] = { ...g, quitado: true };
    } else if (!sid.startsWith("__sep__")) {
      sueltos.push(sid);
    }
  }
  const removidos = Array.from(new Set([...(m.removidos || []).map(String), ...sueltos]));
  return { removidos, gruposVinculados };
}

// Quitar artículos de una vinculación SOLO en la carta: los excluidos vuelven a
// aparecer como filas sueltas justo debajo de la fila agrupada. La vinculación
// real (tabla/backend) no se toca.
function sincronizarExcluidos(m, gid, excluidos) {
  const g = (m.gruposVinculados || {})[gid];
  if (!g) return m;
  const pseudo = "__grupo__" + gid;
  const ex = excluidos.map(String);
  const miembros = (g.memberIds || []).map(String);
  const gruposVinculados = { ...m.gruposVinculados, [gid]: { ...g, excluidos: ex } };
  const secId = Object.keys(m.secciones).find((s) => (m.secciones[s].itemIds || []).some((id) => String(id) === pseudo));
  if (!secId) return { ...m, gruposVinculados };
  const sec = m.secciones[secId];
  const base = sec.itemIds.filter((id) => !miembros.includes(String(id)));
  const pos = base.findIndex((id) => String(id) === pseudo);
  base.splice(pos + 1, 0, ...miembros.filter((x) => ex.includes(x)));
  return { ...m, gruposVinculados, secciones: { ...m.secciones, [secId]: { ...sec, itemIds: base } } };
}

// Vinculación que existe en la tabla y todavía no se ve en la carta: se coloca en la
// sección donde están sus artículos, como una sola fila agrupada.
function colocarGrupoVinculado(m, gid, memberIds, nombre) {
  const miembros = memberIds.map(String);
  const gruposVinculados = { ...(m.gruposVinculados || {}), [gid]: { name: nombre, memberIds, excluidos: [] } };
  const secId = Object.keys(m.secciones).find((s) => (m.secciones[s].itemIds || []).some((id) => miembros.includes(String(id))));
  if (!secId) return { ...m, gruposVinculados };
  const sec = m.secciones[secId];
  const primero = sec.itemIds.findIndex((id) => miembros.includes(String(id)));
  const base = sec.itemIds.filter((id) => !miembros.includes(String(id)));
  base.splice(Math.min(primero, base.length), 0, "__grupo__" + gid);
  return { ...m, gruposVinculados, secciones: { ...m.secciones, [secId]: { ...sec, itemIds: base } } };
}

// Vinculación que YA NO existe en el backend (se borró o se disolvió al sacar
// un miembro y quedar solo 1) pero la carta todavía la tiene colocada: se le
// borra la entrada y sus miembros reaparecen sueltos en el mismo lugar donde
// estaba la fila fusionada. Si esa fila ya no está en ninguna sección (se la
// "quitó de la carta" a mano), solo se limpia la entrada — los miembros
// vuelven a aparecer agrupados por su rubro/agrupación natural en la próxima
// reconciliación completa (ver `reconciliar`).
function disolverGrupoVinculado(m, gid) {
  const g = (m.gruposVinculados || {})[gid];
  if (!g) return m;
  const gruposVinculados = { ...m.gruposVinculados };
  delete gruposVinculados[gid];
  const pseudo = "__grupo__" + gid;
  const secId = Object.keys(m.secciones).find((s) => (m.secciones[s].itemIds || []).some((id) => String(id) === pseudo));
  if (!secId) return { ...m, gruposVinculados };
  const sec = m.secciones[secId];
  const pos = sec.itemIds.findIndex((id) => String(id) === pseudo);
  const miembros = (g.memberIds || []).map(String);
  const itemIds = sec.itemIds.slice();
  itemIds.splice(pos, 1, ...miembros);
  return { ...m, gruposVinculados, secciones: { ...m.secciones, [secId]: { ...sec, itemIds } } };
}

// Ancho mínimo para que "double" se vea como 2 líneas — con menos de 3px el
// navegador lo dibuja como una línea simple (regla de CSS, no config nuestra).
function lineWidth(line, base) {
  return line === "double" ? Math.max(3, base) : base;
}

// Borde del marco de la hoja. Antes solo "box" hacía algo (un outline fijo);
// "line"/"double"/"none" quedaban todos iguales al borde base del mockup.
function frameCssValue(frame, color) {
  switch (frame) {
    case "none": return "none";
    case "line": return `1px solid ${color}`;
    case "double": return `4px double ${color}`;
    case "box":
    default: return `2px solid ${color}`;
  }
}

/* ───────────────────────── CSS de la carta (compartido preview/PDF) ───────────────────────── */
function cartaCss(diseno, negocio, scale) {
  const Dx = diseno;
  const accH = negocio?.accent || "#7a1f3d";
  const inkH = Dx.ink, titleH = Dx.title, ldH = Dx.leader;
  const priceH = Dx.price || accH;          // color de precios (default = acento)
  const bgH = Dx.bg || "#ffffff";           // color de fondo
  const gap = Dx.itemGap != null ? Dx.itemGap : 3;
  const upCss = Dx.upper ? "text-transform:uppercase;letter-spacing:.5px" : "";
  const s = scale || 1; const r = (n) => Math.round(n * s * 100) / 100;
  return `*{box-sizing:border-box}
.cart{font-family:${Dx.bFont};color:${inkH};background:${bgH}}
.logo{text-align:${Dx.logoAlign || "center"};margin-bottom:${r(Dx.logoGap ?? 14)}px}.logo img{display:inline-block;height:${r(Dx.logoSize || 72)}px;width:auto;max-width:90%;object-fit:contain}
.lab{text-align:center;font-size:${r(11)}px;letter-spacing:2px;color:${accH};font-weight:700}
.title{text-align:center;font-family:${Dx.dFont};font-size:${r(Dx.titleSize || 30)}px;font-weight:700;color:${titleH};margin:2px 0 ${r(Dx.logoGap ?? 14)}px}
.sep{width:46px;height:0;border-top:${lineWidth(Dx.line, 2)}px ${Dx.line} ${accH};margin:0 auto 6px}
.rub{margin-bottom:${r(14)}px;break-inside:avoid}
.rt{font-family:${Dx.dFont};font-weight:700;font-size:${r(Dx.sectionSize || 16)}px;line-height:1.25;color:${titleH};border-bottom:${lineWidth(Dx.line, 2)}px ${Dx.line} ${accH};padding-bottom:3px;margin-bottom:7px;${upCss}}
.it{display:flex;align-items:baseline;gap:8px;margin-bottom:${r(gap)}px;padding:3px 6px;margin-left:-6px;border-radius:5px;transition:background .1s}
.it:hover{background:rgba(0,0,0,.05)}
.gh{font-size:${r(12)}px;font-weight:700;color:${accH};margin:${r(10)}px 0 ${r(4)}px;padding-bottom:2px;border-bottom:1px dotted ${accH}55}
.nm{font-family:${Dx.dFont};font-weight:600;font-size:${r(Dx.itemSize || 14.5)}px;color:${inkH}}
.dots{flex:1;border-bottom:${lineWidth(Dx.line, 1)}px ${Dx.line} ${ldH};transform:translateY(-4px)}
.pr{font-weight:700;font-size:${r(Dx.itemSize || 14.5)}px;color:${priceH};font-variant-numeric:tabular-nums;white-space:nowrap;flex-shrink:0}
.ds{font-size:${r(Dx.descSize || 11.5)}px;color:${inkH}99;font-style:italic;margin:0 0 ${r(Math.max(gap, 4))}px}
.ft{margin-top:16px;padding-top:12px;border-top:1px solid ${accH}66;text-align:center;font-size:${r(12.5)}px;color:${inkH}aa}
.ft .fl{display:flex;align-items:center;justify-content:center;gap:7px;margin-bottom:4px}.ft b{color:${inkH}}
.sepline{border-top:${lineWidth(Dx.line, 2)}px ${Dx.line} ${inkH};margin:${r(gap + 4)}px 0}
.pgc{border:${frameCssValue(Dx.frame, accH)}}`;
}

// Dado el viewMode de una agrupación (mismo valor que la tabla: 'by-subrubro' | 'by-categoria'),
// devuelve el campo del artículo por el que se subdivide en bloques dentro de la carta.
// Recordar la inversión: en la carta, a.rubro = subrubro DB (UI "Rubro"), a.sub = categoria DB (UI "Subrubro").
function campoBloqueDeViewMode(viewMode) {
  if (viewMode === "by-subrubro") return "rubro";   // UI "Rubro"
  if (viewMode === "by-categoria") return "sub";    // UI "Subrubro"
  return null;                                       // sin subdivisión
}

// HTML de una sección (título + ítems)
function seccionHtml(sec, artById, diseno, iconos) {
  if (!sec) return "";
  const Dx = diseno;
  let jerarquiaAnterior = null;
  const items = (sec.itemIds || []).map((id) => {
    // Separador visual
    if (String(id).startsWith("__sep__")) return `<div class="sepline"></div>`;
    const a = artById.get(String(id));
    if (!a) return "";
    // Encabezado "rubro - subrubro" al cambiar de grupo, igual que la tabla y la vista de diseño
    const etiqueta = [clean(a.rubro), clean(a.sub)].filter(Boolean).join(" - ");
    let cab = "";
    if (etiqueta && etiqueta !== jerarquiaAnterior) {
      cab = `<div class="gh">${esc(etiqueta)}</div>`;
    }
    jerarquiaAnterior = etiqueta;
    const precio = a.precio != null && a.precio !== "" ? "$" + Number(a.precio).toLocaleString("es-AR") : "";
    return `${cab}<div class="it"><span class="nm">${esc(a.nombre)}</span><span class="dots"></span><span class="pr">${precio}</span></div>${a.descripcion ? `<div class="ds">${esc(a.descripcion)}</div>` : ""}`;
  }).join("");
  const icoRaw = iconos && iconos[sec.titulo] !== undefined ? iconos[sec.titulo] : iconFor(sec.titulo);
  // line-height:1 + vertical-align:middle: sin esto, el emoji del ícono tiene
  // una caja de línea más alta que el texto, y el título de la sección CON
  // ícono queda más abajo que uno SIN ícono al lado (misma fila, otra columna)
  // — se ve como si los 2 títulos de arriba no estuvieran alineados entre sí.
  const icoHtml = icoRaw ? `<span style="font-size:${Dx.iconSize || 16}px;line-height:1;vertical-align:middle;display:inline-block">${esc(icoRaw)}</span> ` : "";
  const titulo = sec.titulo
    ? `<div class="rt">${icoHtml}${Dx.orn ? esc(Dx.orn) + "  " : ""}${esc(sec.titulo)}</div>`
    : "";
  return `<div class="rub">${titulo}${items}</div>`;
}

// SVG de íconos para el footer (color configurable)
function svgIcon(net, c) {
  if (net === "instagram") return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${c}" stroke-width="2" style="flex-shrink:0"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="${c}" stroke="none"/></svg>`;
  if (net === "web") return `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="${c}" stroke-width="2" style="flex-shrink:0"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20"/></svg>`;
  if (net === "wifi") return `<svg viewBox="0 0 24 24" width="15" height="15" fill="${c}" style="flex-shrink:0"><path d="M12 18a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm0-4c-1.4 0-2.7.5-3.7 1.4l1.4 1.4c.6-.5 1.4-.8 2.3-.8s1.7.3 2.3.8l1.4-1.4A5.4 5.4 0 0 0 12 14zm0-4c-2.5 0-4.8 1-6.5 2.6l1.4 1.4A7.6 7.6 0 0 1 12 12c2 0 3.8.8 5.1 2l1.4-1.4A9.6 9.6 0 0 0 12 10zm0-4C8.1 6 4.6 7.6 2 10.1l1.4 1.4A11.6 11.6 0 0 1 12 8c3.3 0 6.3 1.3 8.6 3.5l1.4-1.4A13.6 13.6 0 0 0 12 6z"/></svg>`;
  if (net === "phone") return `<svg viewBox="0 0 24 24" width="15" height="15" fill="${c}" style="flex-shrink:0"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .8-.3 1l-2.2 2.2z"/></svg>`;
  return "";
}

// Header/footer de la hoja
function headerHtml(hoja, diseno, negocio, showLogo, showNombre = true) {
  const Dx = diseno;
  const logoHtml = (showLogo && negocio && negocio.logo) ? `<div class="logo"><img src="${esc(negocio.logo)}" crossorigin="anonymous" /></div>` : "";
  const nombre = clean(negocio?.nombre);
  const tituloHtml = (showNombre && nombre) ? `<div class="title">${esc(nombre)}</div>` : "";
  return `${logoHtml}<div class="lab">${esc(hoja.label)}</div>${tituloHtml}`;
}
// Imagen decorativa de la hoja (fondo/banner/esquina), para el HTML exportado a PDF/PNG.
// Misma lógica de zonas que la vista previa en pantalla.
function imagenHojaHtml(hoja) {
  const img = hoja?.imagen;
  if (!img?.url) return "";
  if (img.zona === "fondo") {
    const ajuste = img.ajuste || "cubrir";
    const bgSizeMap = { cubrir: "cover", estirar: "100% 100%", real: "auto", mosaico: "auto" };
    const repeat = ajuste === "mosaico" ? "repeat" : "no-repeat";
    // El <img oculto> es solo para que la espera de "imágenes cargadas" de exportarHoja
    // (que busca <img>, no background-image) también cubra este fondo antes de capturar.
    return `<div style="position:absolute;inset:0;z-index:0;opacity:.14;background-image:url('${esc(img.url)}');background-size:${bgSizeMap[ajuste]};background-repeat:${repeat};background-position:center"></div>`
      + `<img src="${esc(img.url)}" crossorigin="anonymous" style="display:none" />`;
  }
  const style = img.zona === "header"
    ? `position:absolute;top:0;left:0;right:0;height:${img.tamano || 16}%;object-fit:cover;z-index:0`
    : `position:absolute;top:10px;right:10px;width:${img.tamano || 72}px;height:${img.tamano || 72}px;object-fit:contain;z-index:2;border-radius:6px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);padding:4px`;
  return `<img src="${esc(img.url)}" crossorigin="anonymous" style="${style}" />`;
}
function footerHtml(negocio) {
  const c = negocio?.accent || "#7a1f3d";
  const filas = [];
  if (negocio?.instagram) filas.push(`<div class="fl">${svgIcon("instagram", c)}<span>${esc(negocio.instagram)}</span></div>`);
  if (negocio?.telefono) filas.push(`<div class="fl">${svgIcon("phone", c)}<span>${esc(negocio.telefono)}</span></div>`);
  if (negocio?.web) filas.push(`<div class="fl">${svgIcon("web", c)}<span>${esc(String(negocio.web).replace(/^https?:\/\//, "").replace(/\/$/, ""))}</span></div>`);
  // WiFi: nombre de red + clave (si existen)
  if (negocio?.wifiNombre || negocio?.wifiClave) {
    const partes = [];
    if (negocio.wifiNombre) partes.push(`red: <b>${esc(negocio.wifiNombre)}</b>`);
    if (negocio.wifiClave) partes.push(`clave: <b>${esc(negocio.wifiClave)}</b>`);
    filas.push(`<div class="fl">${svgIcon("wifi", c)}<span>WiFi ${partes.join(" · ")}</span></div>`);
  }
  return filas.length ? `<div class="ft">${filas.join("")}</div>` : "";

}

// Marco dibujado sobre un canvas 2D (usado en el PNG) — aparte del contenido
// capturado, para controlar el padding real entre el marco y el texto (antes
// el borde vivía pegado al borde del propio canvas capturado, sin aire).
function dibujarMarcoCanvas(ctx, frame, color, w, h) {
  if (!frame || frame === "none") return;
  ctx.save();
  ctx.strokeStyle = color;
  if (frame === "double") {
    const lw = 4;
    ctx.lineWidth = lw;
    ctx.strokeRect(lw / 2, lw / 2, w - lw, h - lw);
    const gap = 8;
    ctx.strokeRect(lw + gap, lw + gap, w - (lw + gap) * 2, h - (lw + gap) * 2);
  } else {
    const lw = frame === "box" ? 4 : 2;
    ctx.lineWidth = lw;
    ctx.strokeRect(lw / 2, lw / 2, w - lw, h - lw);
  }
  ctx.restore();
}

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
  return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : { r: 0, g: 0, b: 0 };
}

// Marco dibujado vectorial en el PDF (uno por página) — mismo criterio que
// dibujarMarcoCanvas, para que se repita igual en las 5/10/lo que sean hojas.
function dibujarMarcoPdf(pdf, frame, color, x, y, w, h) {
  if (!frame || frame === "none") return;
  const { r, g, b } = hexToRgb(color);
  pdf.setDrawColor(r, g, b);
  if (frame === "double") {
    pdf.setLineWidth(0.4);
    pdf.rect(x, y, w, h);
    pdf.rect(x + 1.5, y + 1.5, w - 3, h - 3);
  } else {
    pdf.setLineWidth(frame === "box" ? 0.5 : 0.25);
    pdf.rect(x, y, w, h);
  }
}

/* ───────────────────────── PDF de una hoja (con columnas reales, paginado) ───────────────────────── */

// Arma el HTML de UNA hoja fuera de pantalla y la captura a canvas (cuerpo + pie
// aparte, igual que antes). Extraído para poder reusarlo también al exportar TODAS
// las hojas juntas (un PDF combinado o un ZIP de PNGs).
async function capturarHojaCanvas(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, renderWpx, framePad, gapPx, bgH) {
  const nCols = Math.max(1, (hoja.columnas || [[]]).length);
  const colWpx = Math.floor((renderWpx - framePad * 2 - (nCols - 1) * gapPx) / nCols);
  const css = cartaCss({ ...diseno, frame: "none" }, negocio, 1);

  const colsHtml = (hoja.columnas || []).map((colSecIds) => {
    const inner = (colSecIds || []).map((sid) => seccionHtml(secciones[sid], artById, diseno, iconos)).join("");
    return `<div class="pcol" style="width:${colWpx}px">${inner}</div>`;
  }).join("");

  const footerText = footerHtml(negocio);

  const wrap = document.createElement("div");
  wrap.style.cssText = `position:fixed;left:-10000px;top:0;width:${renderWpx}px;background:${bgH}`;
  wrap.innerHTML = `<style>${css}.pgc{width:${renderWpx}px;background:${bgH};padding:0 ${framePad}px}.pcols{display:flex;gap:${gapPx}px;align-items:flex-start}</style>`
    // Cuerpo (header+columnas) y pie separados: el pie se captura aparte para
    // poder repetirlo igual en CADA hoja exportada — antes quedaba pegado al
    // final de todo el contenido apilado, así que en una carta de varias
    // páginas solo aparecía en la última.
    + `<div class="cart pgc" id="vcm-export-body" style="padding-top:${framePad}px;position:relative">${imagenHojaHtml(hoja)}<div>${headerHtml(hoja, diseno, negocio, showLogo, showNombre)}</div><div class="pcols">${colsHtml}</div></div>`
    + (footerText ? `<div class="cart pgc" id="vcm-export-footer" style="padding-bottom:${framePad}px">${footerText}</div>` : "");
  document.body.appendChild(wrap);

  try {
    // Esperar que las imagenes (logo/imagen de hoja) carguen antes de capturar
    const imgs = [...wrap.querySelectorAll("img")];
    await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; img.onerror = res; setTimeout(res, 3000); })));
    await new Promise((r) => setTimeout(r, 400));

    const bodyEl = wrap.querySelector("#vcm-export-body");
    const footerEl = wrap.querySelector("#vcm-export-footer");
    const cv = await window.html2canvas(bodyEl, { scale: 2, backgroundColor: bgH, useCORS: true, logging: false });
    const footerCv = footerEl
      ? await window.html2canvas(footerEl, { scale: 2, backgroundColor: bgH, useCORS: true, logging: false })
      : null;
    return { cv, footerCv };
  } finally {
    try { document.body.removeChild(wrap); } catch { }
  }
}

// Combina cuerpo + pie de UNA hoja ya capturada en un solo canvas (para PNG), con marco.
function combinarCanvasPng(cv, footerCv, diseno, negocio) {
  const bgH = diseno.bg || "#ffffff";
  const combined = document.createElement("canvas");
  combined.width = cv.width;
  combined.height = cv.height + (footerCv ? footerCv.height : 0);
  const cctx = combined.getContext("2d");
  cctx.fillStyle = bgH; cctx.fillRect(0, 0, combined.width, combined.height);
  cctx.drawImage(cv, 0, 0);
  if (footerCv) cctx.drawImage(footerCv, 0, cv.height);
  dibujarMarcoCanvas(cctx, diseno.frame, negocio?.accent || "#7a1f3d", combined.width, combined.height);
  return combined;
}

// Agrega las paginas de UNA hoja ya capturada a un jsPDF existente (mutacion in-place).
// `esPrimerHojaGlobal`: true solo para la primerisima pagina del documento entero -
// esa pagina ya existe al crear el jsPDF, asi que ahi NO hay que pedir pdf.addPage().
// `fitOnePage`: en vez de recortar el contenido en tantas paginas fisicas como haga
// falta, lo achica proporcionalmente (cuerpo + pie) para que entre siempre en UNA
// sola pagina — evita el caso de "un poquito mas de una hoja" (una segunda pagina
// casi vacia con el sobrante de la primera).
// "Ajustar a 1 hoja" sin deformar. Antes se comprimía solo la altura de la
// imagen para que entrara en la página y el ancho quedaba igual: letras, logo
// y precios salían estirados a lo ancho. Ahora la hoja se vuelve a armar MÁS
// ANCHA (columnas más anchas = menos renglones = menos alto) hasta que su
// proporción entre en la página, y después se achica TODO por igual. Resultado:
// ocupa el ancho completo, entra en una hoja y nada se deforma (la letra queda
// más chica, que es lo que significa ajustar).
async function capturarAjustadaAUnaHoja(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, m, bgH) {
  const objetivo = m.contentHmm / m.contentWmm; // alto/ancho que entra en la página
  const capturar = (k) => capturarHojaCanvas(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos,
    Math.round(m.renderWpx * k), Math.round(m.framePad * k), Math.round(m.gapPx * k), bgH);
  const proporcion = ({ cv, footerCv }) => (cv.height + (footerCv ? footerCv.height : 0)) / cv.width;
  let k = 1;
  let res = await capturar(k);
  let p = proporcion(res);
  for (let i = 0; i < 6 && p > objetivo * 1.001; i++) {
    // Ensanchar en proporción a lo que sobra (el exponente frena el salto:
    // encabezado y pie no se achican al ensanchar), y un 2% extra por las dudas.
    k *= Math.pow(p / objetivo, 0.75) * 1.02;
    res = await capturar(k);
    p = proporcion(res);
  }
  return res;
}

function agregarHojaAlPdf(pdf, cv, footerCv, wmm, hmm, margLat, margVert, contentWmm, contentHmm, diseno, negocio, esPrimerHojaGlobal, fitOnePage = false) {
  const bgH = diseno.bg || "#ffffff";
  const pxPerMm = cv.width / contentWmm;
  const footerHmm = footerCv ? footerCv.height / pxPerMm : 0;

  if (!esPrimerHojaGlobal) pdf.addPage([wmm, hmm], wmm > hmm ? "landscape" : "portrait");

  if (fitOnePage) {
    // Antes esto escalaba ancho Y alto por el mismo factor (para "entrar" en la
    // altura de la hoja), lo que dejaba un margen en blanco a los costados cuando
    // el contenido era más alto de lo que entraba: el ancho se achicaba aunque
    // nunca hubo desborde horizontal (el canvas ya se capturó al ancho exacto de
    // la hoja). Ahora el ancho siempre ocupa todo el contentWmm — solo se
    // comprime la altura lo necesario para entrar en una página.
    // Escala PAREJA en ancho y alto (nunca deformar). Si la hoja ya se armó
    // con capturarAjustadaAUnaHoja, entra a lo ancho completo; si aun así no
    // entrara, se achica más y queda centrada.
    const bodyHmmRaw = cv.height / pxPerMm;
    const scale = Math.min(1, contentHmm / (bodyHmmRaw + footerHmm));
    const imgWmm = contentWmm * scale;
    const imgHmm = bodyHmmRaw * scale;
    const x = margLat + (contentWmm - imgWmm) / 2;
    if (bgH.toLowerCase() !== "#ffffff") { pdf.setFillColor(bgH); pdf.rect(0, 0, wmm, hmm, "F"); }
    pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", x, margVert, imgWmm, imgHmm);
    if (footerCv) {
      const footHmm = footerHmm * scale;
      pdf.addImage(footerCv.toDataURL("image/jpeg", 0.92), "JPEG", x, margVert + contentHmm - footHmm, imgWmm, footHmm);
    }
    dibujarMarcoPdf(pdf, diseno.frame, negocio?.accent || "#7a1f3d", margLat, margVert, contentWmm, contentHmm);
    return;
  }

  const pageContentHmm = Math.max(20, contentHmm - footerHmm);
  const pageHpx = Math.floor(pageContentHmm * pxPerMm);
  const totalPages = Math.max(1, Math.ceil(cv.height / pageHpx));

  for (let p = 0; p < totalPages; p++) {
    const sliceTop = p * pageHpx;
    const sliceH = Math.min(pageHpx, cv.height - sliceTop);
    const tmp = document.createElement("canvas");
    tmp.width = cv.width; tmp.height = sliceH;
    const ctx = tmp.getContext("2d");
    ctx.fillStyle = bgH; ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(cv, 0, sliceTop, cv.width, sliceH, 0, 0, cv.width, sliceH);
    const imgHmm = sliceH / pxPerMm;
    if (p > 0) pdf.addPage([wmm, hmm], wmm > hmm ? "landscape" : "portrait");
    if (bgH.toLowerCase() !== "#ffffff") { pdf.setFillColor(bgH); pdf.rect(0, 0, wmm, hmm, "F"); }
    pdf.addImage(tmp.toDataURL("image/jpeg", 0.92), "JPEG", margLat, margVert, contentWmm, imgHmm);
    // Pie de pagina igual en TODAS las hojas/paginas.
    if (footerCv) {
      pdf.addImage(footerCv.toDataURL("image/jpeg", 0.92), "JPEG", margLat, margVert + contentHmm - footerHmm, contentWmm, footerHmm);
    }
    dibujarMarcoPdf(pdf, diseno.frame, negocio?.accent || "#7a1f3d", margLat, margVert, contentWmm, contentHmm);
  }
}

// Medidas fisicas (mm) derivadas de cfg.size/orient - compartidas por exportarHoja
// y exportarTodasLasHojas (todas las hojas de una carta combinada usan el mismo tamano).
function medidasExport(cfg) {
  const sizes = { A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], Oficio: [216, 330], Carta: [216, 279] };
  let [wmm, hmm] = sizes[cfg.size] || sizes.A4;
  if (cfg.orient === "h") { const t = wmm; wmm = hmm; hmm = t; }
  const margLat = 10, margVert = 10;
  const contentWmm = wmm - 2 * margLat;
  const contentHmm = hmm - 2 * margVert;
  const renderWpx = Math.round(contentWmm * PX_PER_MM);
  const gapPx = Math.round(7 * PX_PER_MM);
  const framePad = Math.round(6 * PX_PER_MM);
  return { wmm, hmm, margLat, margVert, contentWmm, contentHmm, renderWpx, gapPx, framePad };
}

async function exportarHoja(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, cfg, iconos) {
  const bgH = diseno.bg || "#ffffff";
  const { wmm, hmm, margLat, margVert, contentWmm, contentHmm, renderWpx, gapPx, framePad } = medidasExport(cfg);

  await ensureLibs();
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch { } }

  const { cv, footerCv } = (cfg.fmt !== "png" && cfg.fitOnePage)
    ? await capturarAjustadaAUnaHoja(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, medidasExport(cfg), bgH)
    : await capturarHojaCanvas(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, renderWpx, framePad, gapPx, bgH);

  const fname = `${clean(hoja.nombre) || "carta"} (${cfg.size}${cfg.orient === "h" ? "\u00b7H" : ""})`;
  const dl = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); };

  if (cfg.fmt === "png") {
    // PNG: una sola imagen, cuerpo + pie apilados (sin paginacion).
    const combined = combinarCanvasPng(cv, footerCv, diseno, negocio);
    await new Promise((res) => combined.toBlob((b) => { dl(b, fname + ".png"); res(); }, "image/png"));
    return;
  }

  const JSPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  if (!JSPDF) throw new Error("jsPDF no disponible");
  const pdf = new JSPDF({ orientation: wmm > hmm ? "landscape" : "portrait", unit: "mm", format: [wmm, hmm] });
  agregarHojaAlPdf(pdf, cv, footerCv, wmm, hmm, margLat, margVert, contentWmm, contentHmm, diseno, negocio, true, !!cfg.fitOnePage);
  dl(pdf.output("blob"), fname + ".pdf");
}

// Exporta TODAS las hojas de la carta juntas: un unico PDF multipagina, o un ZIP con
// un PNG por hoja. `onProgress(i, total)` opcional, para mostrar avance en la UI.
async function exportarTodasLasHojas(hojas, secciones, artById, diseno, negocio, showLogo, showNombre, cfg, iconos, nombreCarta, onProgress) {
  const bgH = diseno.bg || "#ffffff";
  const { wmm, hmm, margLat, margVert, contentWmm, contentHmm, renderWpx, gapPx, framePad } = medidasExport(cfg);
  const lista = (hojas || []).filter(Boolean);
  if (!lista.length) return;

  await ensureLibs();
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch { } }

  const dl = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000); };
  const nombreBase = clean(nombreCarta) || "carta";

  if (cfg.fmt === "png") {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
    const JSZip = window.JSZip;
    if (!JSZip) throw new Error("JSZip no disponible");
    const zip = new JSZip();
    const nombresUsados = new Set();
    for (let i = 0; i < lista.length; i++) {
      onProgress?.(i, lista.length);
      const hoja = lista[i];
      const { cv, footerCv } = await capturarHojaCanvas(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, renderWpx, framePad, gapPx, bgH);
      const combined = combinarCanvasPng(cv, footerCv, diseno, negocio);
      const blob = await new Promise((res) => combined.toBlob(res, "image/png"));
      let base = clean(hoja.nombre) || `hoja-${i + 1}`;
      let nombreArchivo = base, n = 2;
      while (nombresUsados.has(nombreArchivo)) { nombreArchivo = `${base} (${n++})`; }
      nombresUsados.add(nombreArchivo);
      zip.file(`${nombreArchivo}.png`, blob);
    }
    onProgress?.(lista.length, lista.length);
    const zipBlob = await zip.generateAsync({ type: "blob" });
    dl(zipBlob, `${nombreBase} (${cfg.size}${cfg.orient === "h" ? "\u00b7H" : ""}).zip`);
    return;
  }

  const JSPDF = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  if (!JSPDF) throw new Error("jsPDF no disponible");
  const pdf = new JSPDF({ orientation: wmm > hmm ? "landscape" : "portrait", unit: "mm", format: [wmm, hmm] });
  for (let i = 0; i < lista.length; i++) {
    onProgress?.(i, lista.length);
    const hoja = lista[i];
    const { cv, footerCv } = cfg.fitOnePage
      ? await capturarAjustadaAUnaHoja(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, medidasExport(cfg), bgH)
      : await capturarHojaCanvas(hoja, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, renderWpx, framePad, gapPx, bgH);
    agregarHojaAlPdf(pdf, cv, footerCv, wmm, hmm, margLat, margVert, contentWmm, contentHmm, diseno, negocio, i === 0, !!cfg.fitOnePage);
  }
  onProgress?.(lista.length, lista.length);
  dl(pdf.output("blob"), `${nombreBase} (${cfg.size}${cfg.orient === "h" ? "\u00b7H" : ""}).pdf`);
}


/* ── Celular: solo las hojas armadas, para verlas y compartirlas (Diego 01/12/2026) ── */
// El diseño se arma en la compu; en el celu cada hoja se ve como imagen y se comparte con el
// menú del teléfono (WhatsApp, Instagram…) o, si el teléfono no deja, se descarga.
function CartaHojasCelular({ hojas, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, cfg, nombreCarta }) {
  const [imgs, setImgs] = useState({});      // hojaId → { url, blob }
  const [ocupado, setOcupado] = useState(null);
  const armadas = useMemo(() => (hojas || []).filter((h) => (h.columnas || []).some((c) => (c || []).length > 0)), [hojas]);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        await ensureLibs();
        if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch { } }
        const { renderWpx, framePad, gapPx } = medidasExport(cfg);
        for (const h of armadas) {
          if (!vivo) return;
          const { cv, footerCv } = await capturarHojaCanvas(h, secciones, artById, diseno, negocio, showLogo, showNombre, iconos, renderWpx, framePad, gapPx, diseno.bg || "#ffffff");
          const combined = combinarCanvasPng(cv, footerCv, diseno, negocio);
          const blob = await new Promise((res) => combined.toBlob(res, "image/png"));
          if (!vivo || !blob) return;
          setImgs((m) => ({ ...m, [h.id]: { url: URL.createObjectURL(blob), blob } }));
        }
      } catch (e) {
        showAlert("No pude armar la vista de las hojas: " + (e?.message || e), "error");
      }
    })();
    return () => { vivo = false; };
  }, [armadas]); // eslint-disable-line react-hooks/exhaustive-deps

  const compartir = async (h) => {
    const im = imgs[h.id];
    if (!im) return;
    const nombre = `${clean(h.nombre) || clean(nombreCarta) || "carta"}.png`;
    const file = new File([im.blob], nombre, { type: "image/png" });
    try {
      setOcupado(h.id);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: h.nombre || nombreCarta || "Carta" });
      } else {
        const a = document.createElement("a"); a.href = im.url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
      }
    } catch (e) {
      if (e?.name !== "AbortError") showAlert("No se pudo compartir: " + (e?.message || e), "error");
    } finally { setOcupado(null); }
  };
  const todas = async () => {
    try { setOcupado("todas"); await exportarTodasLasHojas(armadas, secciones, artById, diseno, negocio, showLogo, showNombre, { ...cfg, fmt: "pdf" }, iconos, nombreCarta); }
    catch (e) { showAlert("No pude generar el PDF: " + (e?.message || e), "error"); }
    finally { setOcupado(null); }
  };

  if (!armadas.length) {
    return (
      <div style={{ background: "#fff", borderRadius: 14, padding: 20, textAlign: "center", color: "#5b6577", fontSize: 14, lineHeight: 1.4 }}>
        <b style={{ color: "#15213E" }}>Todavía no hay hojas armadas.</b><br />La carta se diseña desde la compu; acá vas a ver cada hoja lista para compartir.
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {armadas.length > 1 && (
        <button type="button" onClick={todas} disabled={!!ocupado}
          style={{ height: 44, borderRadius: 10, border: "1px solid #d8d3ca", background: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>
          {ocupado === "todas" ? "Generando…" : `⬇ Todas las hojas en un PDF (${armadas.length})`}
        </button>
      )}
      {armadas.map((h) => (
        <div key={h.id} style={{ background: "#fff", borderRadius: 14, overflow: "hidden", boxShadow: "0 1px 3px rgba(15,23,42,.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px" }}>
            <b style={{ flex: 1, minWidth: 0, fontSize: 15, color: "#15213E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.nombre || "Hoja"}</b>
            <button type="button" onClick={() => compartir(h)} disabled={!imgs[h.id] || !!ocupado}
              style={{ height: 44, padding: "0 16px", borderRadius: 10, border: "none", background: "#2a2320", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: imgs[h.id] ? 1 : 0.5 }}>
              {ocupado === h.id ? "…" : "Compartir"}
            </button>
          </div>
          {imgs[h.id]
            ? <img src={imgs[h.id].url} alt={h.nombre || "Hoja de la carta"} style={{ display: "block", width: "100%", height: "auto", borderTop: "1px solid #eee" }} />
            : <div style={{ padding: 28, textAlign: "center", color: "#8a93a3", fontSize: 13, borderTop: "1px solid #eee" }}>Armando la vista…</div>}
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── Componente principal ───────────────────────── */
export default function VistaCartaMenu({
  articulos = [],
  negocio = {},
  accent = "#7a1f3d",
  cartaGuardada = null,
  onGuardarCarta = null,
  viewModeByGroup = {},
  agrupIdByNombre = {},
  onChangeViewMode = null,
  onRenombrarArticulo = null,
  /* ── Acciones reales sobre el artículo (reusa ArticuloAccionesMenu) ── */
  agrupaciones = [],
  agrupacionSeleccionada = null,
  activeBizId = null,
  rootBizId = null,
  onMutateGroups = null,
  onGroupCreated = null,
  onDiscontinuadoChange = null,
  onAccionRefetch = null,
  onAccionReload = null,
  onAccionRecargarCategorias = null,
  todoGroupId = null,
}) {
  // Si hay carta guardada, arrancamos desde ahí.
  const g = cartaGuardada && typeof cartaGuardada === "object" ? cartaGuardada : null;
  const [modo, setModo] = useState(g?.modo === "rubro" ? "rubro" : "agrupacion");
  const [diseno, setDiseno] = useState(() => (
    g?.estilos ? { ...DISENO_BASE, ...g.estilos } : { ...DISENO_BASE, ink: negocio?.ink || DISENO_BASE.ink, title: negocio?.ink || DISENO_BASE.title }
  ));
  const [showLogo, setShowLogo] = useState(g?.showLogo != null ? g.showLogo : true);
  const [showNombre, setShowNombre] = useState(g?.showNombre != null ? g.showNombre : true);
  // Misma acción real de "Normalizar nombres" de Configuración (cambia el
  // nombre de verdad en artículos/insumos/rubros/subrubros) — acá solo se
  // expone el mismo botón, no se repite la función.
  const { formato: normalizarFormato, setFormato: setNormalizarFormato, normalizando, normalizar: normalizarNombresBase } = useNormalizarNombres(activeBizId);
  const normalizarNombresCarta = useCallback(async () => {
    try {
      const r = await normalizarNombresBase();
      if (!r) return;
      showAlert(`Listo — ${r.articulos} artículo(s) y ${r.insumos} insumo(s) actualizados`, "success");
    } catch (e) {
      showAlert("Error al normalizar: " + (e?.message || e), "error");
    }
  }, [normalizarNombresBase]);
  const [printCfg, setPrintCfg] = useState({ size: "A4", orient: "v", fmt: "pdf", fitOnePage: false });
  const celular = useCelular();
  const [printOpen, setPrintOpen] = useState(false);
  const [exportarAlcance, setExportarAlcance] = useState("hoja"); // "hoja" | "todas"
  const [exportProgress, setExportProgress] = useState(null); // { i, total } mientras exporta "todas"
  // Zoom de la hoja que se está editando (misma hoja, no una copia): para verla completa en pantalla
  const [zoomHoja, setZoomHoja] = useState(1);
  const hojaPaperRef = useRef(null);
  const ajustarZoomHoja = useCallback(() => {
    const el = hojaPaperRef.current;
    if (!el) return;
    const disponible = (el.parentElement?.clientWidth || 0) - 36;
    const natural = el.offsetWidth / zoomHoja;
    if (disponible > 0 && natural > 0) setZoomHoja(Math.max(0.3, Math.min(1, disponible / natural)));
  }, [zoomHoja]);
  const [estilosOpen, setEstilosOpen] = useState(false);
  const [dlBusy, setDlBusy] = useState(false);
  const [hojaActiva, setHojaActiva] = useState(0);
  const [fusionMode, setFusionMode] = useState(false);
  const [fusionSel, setFusionSel] = useState([]);
  const [vincularMode, setVincularMode] = useState(false);
  const [vincularSel, setVincularSel] = useState([]); // [{ secId, artId }]
  const [vinculando, setVinculando] = useState(false);
  // Imagen decorativa por hoja (fondo/banner/esquina) — se sube una vez y se arrastra
  // a la zona elegida; se puede volver a arrastrar después para cambiarla de zona.
  const [imagenPendiente, setImagenPendiente] = useState(null); // url recién subida, sin zona aún
  const [subiendoImagen, setSubiendoImagen] = useState(false);
  const [arrastrandoImagen, setArrastrandoImagen] = useState(false);
  const [imagenAjustesOpen, setImagenAjustesOpen] = useState(false);
  const imagenInputRef = useRef(null);
  const [sidebarTab, setSidebarTab] = useState("hojas"); // "hojas" | "pool"
  const [editSec, setEditSec] = useState(null); // secId cuyo título se edita
  // Última dirección usada para "ordenar por precio" por sección — solo para
  // mostrar la flecha correcta en el botón (asc/desc), no se persiste.
  const [ordenPrecioDir, setOrdenPrecioDir] = useState({});
  // Grupos de "Sacados" desplegados (por título) — para devolver de a uno.
  const [sacadosAbiertos, setSacadosAbiertos] = useState({});
  // Ídem para "ordenar por nombre" (A→Z / Z→A) por sección.
  const [ordenNombreDir, setOrdenNombreDir] = useState({});
  // Estado de guardado: "idle" | "saving" | "saved"
  const [saveState, setSaveState] = useState("idle");
  const saveTimer = useRef(null);
  const primeraRef = useRef(true); // evita autosave en el primer render
  // Descripciones escritas en la carta (por artId). No vienen de datos.
  const [editDesc, setEditDesc] = useState(null); // artId cuya descripción se está editando
  const [descripciones, setDescripciones] = useState(g?.descripciones && typeof g.descripciones === "object" ? g.descripciones : {});
  // Iconos elegidos manualmente por sección (override del automático). Se guardan en la carta.
  const [iconosPorTitulo, setIconosPorTitulo] = useState(g?.iconos && typeof g.iconos === "object" ? g.iconos : {});
  const [iconPickerFor, setIconPickerFor] = useState(null); // título de sección cuyo picker está abierto
  const [iconPickerPos, setIconPickerPos] = useState({ x: 0, y: 0 });
  // Contacto editable en la carta: arranca con lo guardado, o con lo del negocio.
  const [contacto, setContacto] = useState(() => (
    g?.contacto ? { ...g.contacto } : {
      instagram: negocio?.instagram || "",
      web: negocio?.web || "",
      telefono: negocio?.telefono || "",
      wifiNombre: negocio?.wifiNombre || "",
      wifiClave: negocio?.wifiClave || "",
    }
  ));

  const neg = useMemo(() => ({ ...negocio, ...contacto, accent }), [negocio, contacto, accent]);
  // Restablece colores/tamaños/espaciado a los de base, manteniendo la tipografía elegida
  // (usado tanto por el botón ↺ de la barra como por "Restablecer" del modal de Estilos).
  const resetDiseno = useCallback(() => {
    setDiseno((d) => ({ ...DISENO_BASE, dFont: d.dFont, bFont: d.bFont, fontImp: d.fontImp, ink: negocio?.ink || DISENO_BASE.ink, title: negocio?.ink || DISENO_BASE.title }));
  }, [negocio]);
  // Icono efectivo de una sección: override manual ('' = sin icono) o automático por nombre.
  const iconoDe = (titulo) => {
    const ov = iconosPorTitulo[titulo];
    return ov !== undefined ? ov : iconFor(titulo);
  };
  // Set curado de emojis para el picker (los que ya usa ICON_MAP + genéricos).
  const ICON_PICKER = [
    "🍔", "🍺", "☕", "🍕", "🥤", "🍷", "🍸", "🥃", "🍰", "🍟", "🥗", "🍗", "🥩", "🍝", "🌮",
    "🍣", "🥪", "🧃", "💧", "🥐", "🍳", "🧀", "🍓", "🍵", "🍴", "🍦", "🍩", "🥟", "🎉", "🎈",
    "🔥", "⭐", "✨", "❤️", "•", "◆", "★", "☆", "▪", "➤", "✓", "🌿", "🌸", "🥂", "🍽️", "📋",
  ];
  // Rubros disponibles para "mover a otro rubro" (mismo shape que usa la tabla):
  // { subrubro, agrupacionId, agrupacionNombre } — derivado de las agrupaciones reales.
  const rubrosDisponiblesCarta = useMemo(() => {
    const map = new Map(); // clave `${agrupId}|${subrubro}` — separa mismo rubro en distintas agrupaciones
    for (const g of (agrupaciones || [])) {
      const agrupacionId = Number(g?.id);
      const agrupacionNombre = g?.nombre ?? g?.name ?? '';
      for (const a of (g?.articulos || [])) {
        const r = (a?.subrubro || '').trim();
        if (!r || r === 'Sin subrubro') continue;
        const key = `${agrupacionId}|${r}`;
        if (!map.has(key)) map.set(key, { subrubro: r, agrupacionId, agrupacionNombre });
      }
    }
    return Array.from(map.values());
  }, [agrupaciones]);

  // ── Maquetas por modo: cada vista (rubro / agrupacion) guarda su propia
  //    composición: el switch "por agrupación / por rubro" es SOLO para cómo
  //    se organiza el panel de "disponibles" (qué mostrar para arrastrar a la
  //    hoja) — la hoja en sí es una sola, y puede mezclar secciones de los dos
  //    orígenes a la vez (ej. una agrupación completa + un par de rubros
  //    sueltos), sin que cambiar el switch la altere.
  //    Retrocompat: cartas viejas guardaban una maqueta POR modo (v2) o una
  //    sola bajo `g.modo` (v1). Al migrar, se toma la del modo que estaba
  //    activo al guardar como base; si la del otro modo tenía secciones con
  //    contenido que no están ya representadas, se suman al pool (disponibles
  //    para arrastrar), sin pisar ni mezclar hojas automáticamente.
  const [maqueta, setMaquetaState] = useState(() => {
    if (Number(g?.version) >= 3 && g?.maqueta) {
      // Formato v3 (ya unificado): una sola maqueta, sin fork por modo.
      return reconciliar(g.maqueta, articulos, modo);
    }
    if (g?.maquetas && typeof g.maquetas === "object") {
      const modoGuardado = g?.modo === "rubro" ? "rubro" : "agrupacion";
      const modoSecundario = modoGuardado === "rubro" ? "agrupacion" : "rubro";
      const primaria = g.maquetas[modoGuardado]
        ? reconciliar(g.maquetas[modoGuardado], articulos, modoGuardado)
        : maquetaVacia(articulos, modoGuardado);
      const secundariaGuardada = g.maquetas[modoSecundario];
      if (!secundariaGuardada) return primaria;

      const secundaria = reconciliar(secundariaGuardada, articulos, modoSecundario);
      const origenesYaEnPrimaria = new Set(
        Object.values(primaria.secciones).map((s) => s.origen ?? s.titulo)
      );
      const secciones = { ...primaria.secciones };
      const poolExtra = [];
      for (const [sid, sec] of Object.entries(secundaria.secciones)) {
        if (!sec.itemIds?.length) continue;
        const origen = sec.origen ?? sec.titulo;
        if (origenesYaEnPrimaria.has(origen)) continue; // ya representada, no duplicar
        secciones[sid] = sec;
        poolExtra.push(sid);
      }
      if (!poolExtra.length) return primaria;
      return {
        ...primaria,
        secciones,
        pool: { ...primaria.pool, secciones: [...(primaria.pool?.secciones || []), ...poolExtra] },
      };
    }
    if (g?.maqueta) {
      // Formato viejo (v1): una sola maqueta bajo el modo con que se guardó
      const modoGuardado = g?.modo === "rubro" ? "rubro" : "agrupacion";
      return reconciliar(g.maqueta, articulos, modoGuardado);
    }
    return maquetaVacia(articulos, modo);
  });

  // `setMaqueta` es estable (deps `[]`): ahora que hay una sola maqueta (no una
  // por modo), no necesita leer `modo` para saber dónde escribir. Declarado acá
  // arriba (no donde se usaba antes, más abajo) porque `renombrarEnCarta` lo
  // necesita y un `const` referenciado antes de su propia declaración en el
  // mismo componente explota en tiempo de ejecución (temporal dead zone).
  const setMaqueta = useCallback((updater) => {
    setMaquetaState((actual) => (typeof updater === "function" ? updater(actual) : updater));
  }, []);

  // Los títulos de sección (rubro/agrupación) se guardan dentro de la carta, así
  // que al normalizar nombres en la base quedaban con el formato viejo hasta
  // recargar. Se re-alinean con el nombre actual, sin tocar títulos que la
  // usuaria haya renombrado a mano (titulo distinto del origen).
  useEffect(() => {
    const keyOf = (s) => clean(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const canon = { rubro: new Map(), agrupacion: new Map() };
    for (const a of articulos) {
      if (clean(a.rubro)) canon.rubro.set(keyOf(a.rubro), clean(a.rubro));
      if (clean(a.agrupacion)) canon.agrupacion.set(keyOf(a.agrupacion), clean(a.agrupacion));
    }
    setMaquetaState((m) => {
      let changed = false;
      const secciones = {};
      for (const [sid, sec] of Object.entries(m.secciones || {})) {
        const origen = sec.origen ?? sec.titulo;
        const nuevo = canon[sec.tipo]?.get(keyOf(origen));
        if (nuevo && nuevo !== origen) {
          changed = true;
          secciones[sid] = { ...sec, origen: nuevo, titulo: sec.titulo === origen ? nuevo : sec.titulo };
        } else {
          secciones[sid] = sec;
        }
      }
      return changed ? { ...m, secciones } : m;
    });
  }, [articulos]);

  // Nombres recién editados en la carta: se muestran al instante, sin esperar a que
  // el árbol de artículos vuelva a cargarse. Se descartan cuando el dato real ya coincide.
  const [nombresEditados, setNombresEditados] = useState({});
  useEffect(() => {
    setNombresEditados((prev) => {
      const ids = Object.keys(prev);
      if (!ids.length) return prev;
      const real = new Map(articulos.map((a) => [String(a.id), a.nombre]));
      const next = {};
      for (const id of ids) if (real.get(id) !== prev[id]) next[id] = prev[id];
      return Object.keys(next).length === ids.length ? prev : next;
    });
  }, [articulos]);
  const artByIdBase = useMemo(() => {
    const m = indexarArticulos(articulos);
    for (const [id, nombre] of Object.entries(nombresEditados)) {
      const a = m.get(id);
      if (a) m.set(id, { ...a, nombre });
    }
    return m;
  }, [articulos, nombresEditados]);
  const renombrarEnCarta = useCallback(async (id, nombre) => {
    // La fila fusionada de una vinculación ("__grupo__<gid>") no es un artículo
    // real: su nombre vive en maqueta.gruposVinculados[gid].name, no en la DB
    // de artículos. Antes esto caía igual en onRenombrarArticulo, que exige un
    // id numérico real — con un pseudo-id devolvía `false` en silencio y el
    // nombre tipiado se revertía sin aviso (el campo "parecía" editable pero
    // nunca guardaba nada).
    const sid = String(id);
    if (sid.startsWith("__grupo__")) {
      const gid = sid.replace("__grupo__", "");
      setMaqueta((m) => {
        const g = (m.gruposVinculados || {})[gid];
        if (!g) return m;
        return { ...m, gruposVinculados: { ...m.gruposVinculados, [gid]: { ...g, name: nombre } } };
      });
      return;
    }
    setNombresEditados((prev) => ({ ...prev, [String(id)]: nombre }));
    const ok = await onRenombrarArticulo?.(id, nombre);
    if (ok === false) setNombresEditados((prev) => { const n = { ...prev }; delete n[String(id)]; return n; });
  }, [onRenombrarArticulo, setMaqueta]);
  // Índice inverso artículo→agrupación (para "grupoDelArt" en cada fila del menú).
  // Antes era un .find()+.some() recorriendo TODAS las agrupaciones por CADA
  // artículo visible, en cada render — con muchos artículos, eso es el costo
  // dominante de cualquier tipeo o arrastre en esta vista. Precalculado una sola
  // vez por cambio de `agrupaciones`, queda en un lookup O(1) por fila.
  const grupoPorArticuloId = useMemo(() => {
    const m = new Map();
    for (const grp of (agrupaciones || [])) {
      for (const x of (grp?.articulos || [])) {
        const id = Number(x?.id);
        if (Number.isFinite(id) && !m.has(id)) m.set(id, grp);
      }
    }
    return m;
  }, [agrupaciones]);
  // artById con las descripciones escritas en la carta aplicadas, más una fila "virtual"
  // por cada vinculación de productos (grupo de precio con nombre propio): nombre =
  // nombre de la vinculación, precio = el del primer miembro (ya viene sincronizado
  // entre todos por la propagación de precio existente), descripción = nombres de los
  // productos vinculados (o la que el usuario haya editado a mano). Sintetizarla acá
  // permite que el resto del código (exportar, ordenar por precio, quitar, mover,
  // editar descripción) la trate como un artículo más, sin casos especiales.
  const artById = useMemo(() => {
    const m = new Map();
    // Switch "Descripción de MaxiRest" (Estilos): apagado oculta solo la que
    // viene tal cual de MaxiRest. La escrita en la carta, la propia de
    // Lazarillo (modal del artículo) y la de las vinculaciones se ven siempre.
    const ocultarMaxi = diseno.descMaxi === false;
    for (const [id, a] of artByIdBase) {
      const desc = descripciones[id];
      if (desc != null && desc !== "") m.set(id, { ...a, descripcion: desc });
      else if (ocultarMaxi && a.descripcionMaxi) m.set(id, { ...a, descripcion: "" });
      else m.set(id, a);
    }
    const gruposVinculados = maqueta.gruposVinculados || {};
    for (const [gid, grupo] of Object.entries(gruposVinculados)) {
      const pseudoId = "__grupo__" + gid;
      const miembros = (grupo.memberIds || []).map((mid) => artByIdBase.get(String(mid))).filter(Boolean);
      if (!miembros.length) continue;
      const desc = descripciones[pseudoId];
      const excl = new Set((grupo.excluidos || []).map(String));
      const agrupados = miembros.filter((x) => !excl.has(String(x.id)));
      const textoAgrupados = agrupados.length
        ? agrupados.map((x) => x.nombre).join(", ")
        : "Sin artículos agrupados en la carta";
      m.set(pseudoId, {
        id: pseudoId,
        // `??` (no `||`): una vinculación recién creada arranca con nombre ""
        // a propósito (se edita a mano con el ✎, ver más abajo) y debe
        // mostrarse vacía, no con un texto de relleno — el fallback es solo
        // para datos viejos que de verdad no tengan el campo.
        nombre: grupo.name ?? "Vinculación sin nombre",
        precio: miembros[0].precio,
        descripcion: desc != null && desc !== "" ? desc : textoAgrupados,
        rubro: miembros[0].rubro,
        agrupacion: miembros[0].agrupacion,
        esGrupoVinculado: true,
        miembroIds: agrupados.map((x) => x.id),
      });
    }
    return m;
  }, [artByIdBase, descripciones, maqueta.gruposVinculados, diseno.descMaxi]);

  // ── Vinculaciones de la tabla ──────────────────────────────────────────────
  // Las vinculaciones creadas en la tabla viven en el backend. En la carta se muestran
  // agrupadas: las nuevas piden un título (una sola vez) y las ya conocidas siguen sus
  // miembros reales.
  const [linkGroups, setLinkGroups] = useState([]);
  // Distingue "todavía no se cargaron las vinculaciones" (linkGroups=[] inicial,
  // antes de que resuelva el fetch) de "se cargaron y de verdad no hay
  // ninguna" — sin esto, el efecto de abajo no podía limpiar vinculaciones
  // huérfanas sin arriesgarse a correr una vez con el [] inicial y borrar todo
  // antes de que llegara el dato real.
  const [linksLoaded, setLinksLoaded] = useState(false);
  const [gruposAbiertos, setGruposAbiertos] = useState({});
  const linksProcesadosRef = useRef(new Set());
  useEffect(() => {
    if (!activeBizId) return undefined;
    let vivo = true;
    const cargar = async () => {
      try {
        const { LinksAPI } = await import("@/hooks/useArticleSelection");
        const r = await LinksAPI.getAll(activeBizId);
        if (vivo) setLinkGroups(r?.groups || []);
      } catch { /* sin vinculaciones: la carta igual funciona */ }
      finally { if (vivo) setLinksLoaded(true); }
    };
    cargar();
    window.addEventListener("article:links-changed", cargar);
    return () => { vivo = false; window.removeEventListener("article:links-changed", cargar); };
  }, [activeBizId]);

  useEffect(() => {
    if (!linksLoaded) return undefined;
    const gv = maqueta.gruposVinculados || {};
    const actualizar = {};
    const pendientes = [];
    const vigentes = new Set(linkGroups.map((g) => String(g.id)));
    for (const g of linkGroups) {
      const gid = String(g.id);
      const memberIds = (g.members || []).map((x) => Number(x.article_id)).filter(Number.isFinite);
      if (!memberIds.length) continue;
      if (gv[gid]) {
        const prev = (gv[gid].memberIds || []).map(Number);
        if (prev.length !== memberIds.length || prev.some((x, i) => x !== memberIds[i])) actualizar[gid] = memberIds;
      } else if (!linksProcesadosRef.current.has(gid)) {
        pendientes.push({ gid, memberIds });
      }
    }
    // Vinculaciones que la carta todavía tiene colocadas pero que ya no están
    // en el backend (se borraron, o se disolvieron al sacarles un miembro y
    // quedar solo 1) — sin esto quedaban huérfanas para siempre (ver el fix
    // en `reconciliar`) y el grupo entero desaparecía de la vista.
    const huerfanos = Object.keys(gv).filter((gid) => !vigentes.has(gid));
    if (Object.keys(actualizar).length || huerfanos.length) {
      setMaqueta((m) => {
        let out = m;
        for (const [gid, memberIds] of Object.entries(actualizar)) {
          const prev = out.gruposVinculados?.[gid];
          if (!prev) continue;
          const excl = (prev.excluidos || []).map(Number).filter((x) => memberIds.includes(x));
          out = sincronizarExcluidos(
            { ...out, gruposVinculados: { ...out.gruposVinculados, [gid]: { ...prev, memberIds } } },
            gid, excl
          );
        }
        for (const gid of huerfanos) out = disolverGrupoVinculado(out, gid);
        return out;
      });
    }
    // Las vinculaciones recién creadas se colocan directo, sin nombre: antes
    // acá se interrumpía con un popup pidiendo "¿Cómo se llama?" apenas se
    // entraba a Vista Diseño, que además era poco específico (no mostraba qué
    // artículos son). Ahora el título sale vacío y se edita a mano con el ✎
    // del lienzo, cuando la usuaria quiera.
    for (const p of pendientes) {
      linksProcesadosRef.current.add(p.gid);
      setMaqueta((m) => colocarGrupoVinculado(m, p.gid, p.memberIds, ""));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkGroups, linksLoaded]);

  // ── Reconciliación en vivo (modelo espejo) ──────────────────────────────────
  // La maqueta se arma una sola vez (useState inicial). Si después cambia la
  // pertenencia real de un artículo —se creó una agrupación a partir de él, se lo
  // movió de rubro— hay que reubicarlo acá mismo. Sale siempre de la sección a la
  // que ya no pertenece; si su sección nueva está puesta en la carta entra ahí, y
  // si no, queda disponible en el catálogo.
  // Se compara contra `origen` (pertenencia que dio vida a la sección), no contra
  // el título, para no vaciar las secciones renombradas a mano. Como una hoja
  // puede mezclar secciones de agrupación y de rubro, cada artículo se compara
  // contra el eje que corresponde al `tipo` guardado de la sección donde está
  // HOY (nunca por nombre: "Bebida" puede existir como agrupación Y como rubro
  // a la vez, y son ejes distintos).
  const pertenenciaRef = useRef("");
  React.useEffect(() => {
    const naturalAgrupPorId = new Map();
    const naturalRubroPorId = new Map();
    for (const a of (articulos || [])) {
      if (!clean(a.nombre)) continue;
      const idStr = String(a.id);
      naturalAgrupPorId.set(idStr, (!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion));
      naturalRubroPorId.set(idStr, isSin(a.rubro) ? "Otros" : clean(a.rubro));
    }

    // Reaccionar solo cuando la pertenencia cambia de verdad, no en cada render.
    const firma = Array.from(naturalAgrupPorId, ([id, t]) => `${id}:A:${t}`).join("|")
      + "||" + Array.from(naturalRubroPorId, ([id, t]) => `${id}:R:${t}`).join("|");
    if (firma === pertenenciaRef.current) return;
    pertenenciaRef.current = firma;

    setMaquetaState((actual) => {
      if (!actual) return actual;

      // Secciones puestas en alguna hoja, indexadas por su origen real.
      const secIdPorOrigen = new Map();
      for (const h of actual.hojas || []) {
        for (const col of h.columnas || []) {
          for (const sid of col) {
            const sec = actual.secciones[sid];
            const o = sec?.origen ?? sec?.titulo;
            if (o && !secIdPorOrigen.has(o)) secIdPorOrigen.set(o, sid);
          }
        }
      }

      const quitar = new Map();   // secId -> Set(artId)
      const agregar = new Map();  // secId -> Set(artId)

      for (const [sid, sec] of Object.entries(actual.secciones)) {
        const origen = sec.origen ?? sec.titulo;
        const tipo = sec.tipo;
        if (!tipo) continue; // sección libre/sin equivalente real: no se reconcilia sola
        const naturalPorId = tipo === "rubro" ? naturalRubroPorId : naturalAgrupPorId;

        for (const id of sec.itemIds || []) {
          if (String(id).startsWith("__sep__") || String(id).startsWith("__grupo__")) continue;
          const key = String(id);
          const natural = naturalPorId.get(key);
          if (natural == null) continue;      // ya no existe: lo limpia reconciliar
          if (natural === origen) continue;   // sigue perteneciendo acá

          if (!quitar.has(sid)) quitar.set(sid, new Set());
          quitar.get(sid).add(key);

          const destino = secIdPorOrigen.get(natural);
          if (destino && destino !== sid) {
            if (!agregar.has(destino)) agregar.set(destino, new Set());
            agregar.get(destino).add(key);
          }
        }
      }

      if (!quitar.size && !agregar.size) return actual;

      const secciones = { ...actual.secciones };
      for (const [sid, ids] of quitar) {
        const sec = secciones[sid];
        if (!sec) continue;
        secciones[sid] = { ...sec, itemIds: (sec.itemIds || []).filter((x) => !ids.has(String(x))) };
      }
      for (const [sid, ids] of agregar) {
        const sec = secciones[sid];
        if (!sec) continue;
        const yaEstan = new Set((sec.itemIds || []).map(String));
        const nuevos = Array.from(ids).filter((x) => !yaEstan.has(x));
        if (nuevos.length) secciones[sid] = { ...sec, itemIds: [...(sec.itemIds || []), ...nuevos] };
      }

      return { ...actual, secciones };
    });
  }, [articulos]);

  const regenerar = useCallback(() => {
    setMaqueta(maquetaVacia(articulos, modo));
    setHojaActiva(0);
    setFusionMode(false); setFusionSel([]);
  }, [articulos, modo, setMaqueta]);

  // Arma el objeto que se persiste en props.carta del negocio.
  // v3: una sola maqueta (ya no una por modo) — el switch agrupación/rubro es
  // solo del panel de "disponibles", no de la hoja. `modo` queda guardado nada
  // más como preferencia de qué panel mostrar al reabrir.
  const construirCarta = useCallback(() => ({
    version: 3,
    modo,
    showLogo,
    showNombre,
    maqueta,
    descripciones,
    iconos: iconosPorTitulo,
    estilos: diseno,
    contacto,
  }), [modo, showLogo, showNombre, maqueta, descripciones, diseno, contacto]);

  // Guardado (usado por autosave y botón manual)
  const guardar = useCallback(async () => {
    if (!onGuardarCarta) return;
    try {
      setSaveState("saving");
      await onGuardarCarta(construirCarta());
      setSaveState("saved");
      setTimeout(() => setSaveState((s) => s === "saved" ? "idle" : s), 2500);
    } catch (e) {
      setSaveState("error");
      // No usamos alert() porque esto también dispara desde el autosave silencioso;
      // un alert repetido cada 1.5s sería insoportable. Se avisa en la barra de estado.
      console.error("No se pudo guardar la carta:", e);
      setTimeout(() => setSaveState((s) => s === "error" ? "idle" : s), 5000);
    }
  }, [onGuardarCarta, construirCarta]);

  // Autosave con debounce: cada cambio en la composición/estilos/etc dispara un
  // guardado ~1.5s después de que el usuario deja de tocar.
  React.useEffect(() => {
    if (!onGuardarCarta) return;
    if (primeraRef.current) { primeraRef.current = false; return; } // no guardar al montar
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { guardar(); }, 1500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maqueta, descripciones, iconosPorTitulo, diseno, contacto, modo, showLogo, showNombre]);

  const hojas = maqueta.hojas;
  const hoja = hojas[Math.min(hojaActiva, Math.max(0, hojas.length - 1))] || hojas[0];
  // Proporción alto/ancho de la hoja tal como está armada (independiente del zoom):
  // alcanza para saber cuántas páginas ocuparía al exportar, sin renderizar una imagen.
  const [proporcionHoja, setProporcionHoja] = useState(0);
  const [mostrarCortes, setMostrarCortes] = useState(true);
  useEffect(() => {
    const el = hojaPaperRef.current;
    if (!el || !el.offsetWidth) return;
    const medir = () => setProporcionHoja(el.offsetHeight / el.offsetWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hoja?.id, zoomHoja, printCfg.size, printCfg.orient]);
  const infoExport = useMemo(() => {
    const m = medidasExport(printCfg);
    const exportH = proporcionHoja * m.renderWpx;
    const pageH = m.contentHmm * PX_PER_MM;
    if (!exportH || !pageH) return { pages: 1, frac: 1 };
    const pages = printCfg.fitOnePage ? 1 : Math.max(1, Math.ceil(exportH / pageH - 0.01));
    return { pages, frac: pageH / exportH };
  }, [printCfg, proporcionHoja]);

  // Catálogo de secciones disponibles: todos los rubros/agrupaciones que existen
  // (según el modo), menos los que ya están en la carta. Reemplaza al viejo "Fuera".
  const catalogoDisponible = useMemo(() => {
    const activos = articulos.filter((a) => clean(a.nombre));
    const tituloDe = (a) => modo === "rubro"
      ? (isSin(a.rubro) ? "Otros" : clean(a.rubro))
      : ((!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion));
    const conteo = {};
    for (const a of activos) { const t = tituloDe(a); conteo[t] = (conteo[t] || 0) + 1; }
    const usados = new Set();
    for (const h of maqueta.hojas || []) {
      for (const col of h.columnas || []) {
        for (const sid of col) {
          const s = maqueta.secciones[sid];
          const key = s?.origen ?? s?.titulo;
          if (key) usados.add(key);
        }
      }
    }
    return Object.keys(conteo)
      .filter((t) => !usados.has(t))
      .sort((a, b) => a.localeCompare(b, "es"))
      .map((t) => ({ titulo: t, count: conteo[t] }));
  }, [articulos, modo, maqueta]);

  // Artículos sacados a mano (con la "✕" de un ítem, o al sacar un rubro/bloque
  // entero de una sección) — agrupados por su rubro/agrupación natural, para que
  // el sidebar los ofrezca de vuelta ("por si los necesito luego"). Sin esto,
  // `removidos` solo servía para que reconciliar() no los resucitara solo; no
  // había forma de traerlos de vuelta.
  const removidosPorTitulo = useMemo(() => {
    const removidosSet = new Set((maqueta.removidos || []).map(String));
    if (!removidosSet.size) return [];
    const tituloDe = (a) => modo === "rubro"
      ? (isSin(a.rubro) ? "Otros" : clean(a.rubro))
      : ((!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion));
    const porTitulo = new Map();
    for (const a of articulos) {
      if (!clean(a.nombre)) continue;
      if (!removidosSet.has(String(a.id))) continue;
      const t = tituloDe(a);
      if (!porTitulo.has(t)) porTitulo.set(t, []);
      porTitulo.get(t).push(a.id);
    }
    return Array.from(porTitulo, ([titulo, ids]) => ({ titulo, ids }))
      .sort((x, y) => x.titulo.localeCompare(y.titulo, "es"));
  }, [maqueta.removidos, articulos, modo]);

  /* ── Operaciones sobre la maqueta ── */

  const setCols = useCallback((n) => {
    setMaqueta((m) => {
      const hojas = m.hojas.map((h) => {
        if (h.id !== hoja.id) return h;
        const cols = Math.max(1, Math.min(4, n));
        // Redistribuir: juntar todas las secciones y repartirlas en las nuevas columnas
        const todas = h.columnas.flat();
        const columnas = Array.from({ length: cols }, () => []);
        todas.forEach((sid, i) => columnas[i % cols].push(sid));
        return { ...h, cols, columnas };
      });
      return { ...m, hojas };
    });
  }, [hoja, setMaqueta]);

  // Mover una sección a otra columna/posición
  const moverSeccion = useCallback((secId, destColIdx, destPos) => {
    setMaqueta((m) => {
      const hojas = m.hojas.map((h) => {
        if (h.id !== hoja.id) return h;
        const columnas = h.columnas.map((c) => c.filter((s) => s !== secId));
        const dest = columnas[destColIdx] || columnas[0];
        const pos = destPos == null ? dest.length : Math.max(0, Math.min(dest.length, destPos));
        dest.splice(pos, 0, secId);
        return { ...h, columnas };
      });
      return { ...m, hojas };
    });
  }, [hoja, setMaqueta]);

  // Mover un ítem dentro de su sección (reordenar)
  const moverItem = useCallback((secId, artId, destArtId) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const itemIds = sec.itemIds.filter((x) => x !== artId);
      // Posición destino = índice del item sobre el que se soltó, en la lista REAL (ya sin el arrastrado).
      // Resolver por identidad (artId) hace que el drop sea inmune al reordenamiento visual por bloques.
      let pos = itemIds.indexOf(destArtId);
      if (pos === -1) pos = itemIds.length; // soltó fuera de un item → al final
      itemIds.splice(pos, 0, artId);
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds } } };
    });
  }, [setMaqueta]);

  // Un bloque de rubro/sub soltado en OTRA columna o sobre otra sección (usuaria 26/11/2026: «arrastro un
  // rubro a otra columna y no lo mueve»): sale de su sección y queda como sección propia en ese lugar,
  // con sus artículos en el mismo orden. La sección de origen conserva el resto.
  const moverBloqueAColumna = useCallback((secId, campoBloque, rubro, destColIdx, destPos) => {
    if (!campoBloque || !rubro) return;
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const deEste = (id) => !String(id).startsWith("__sep__")
        && (((artById.get(String(id))?.[campoBloque]) || "Otros").toString() === rubro);
      const mover = (sec.itemIds || []).filter(deEste);
      if (!mover.length) return m;
      const queda = (sec.itemIds || []).filter((id) => !deEste(id));
      const nuevoId = "sec-" + Date.now();
      const secciones = {
        ...m.secciones,
        [secId]: { ...sec, itemIds: queda },
        [nuevoId]: { id: nuevoId, titulo: rubro, origen: rubro, tipo: "rubro", itemIds: mover },
      };
      const hojas = m.hojas.map((h) => {
        if (h.id !== hoja.id) return h;
        const columnas = h.columnas.map((c) => c.slice());
        const dest = columnas[destColIdx] || columnas[0];
        const pos = destPos == null ? dest.length : Math.max(0, Math.min(dest.length, destPos));
        dest.splice(pos, 0, nuevoId);
        return { ...h, columnas };
      });
      return { ...m, secciones, hojas };
    });
  }, [artById, hoja, setMaqueta]);

  // Mover un bloque de rubro/sub completo dentro de su sección (reordenar bloques).
  // Saca todos los items cuyo campoBloque === rubroDesde y los reinserta en la
  // posición donde arranca rubroHasta. artById/campoBloque vienen del render.
  const moverBloque = useCallback((secId, campoBloque, rubroDesde, rubroHasta, resolver) => {
    if (!campoBloque || rubroDesde === rubroHasta) return;
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const bloqueDe = (id) => {
        if (String(id).startsWith("__sep__")) return "";
        return resolver(id);
      };
      // ¿El bloque origen estaba antes o después del destino en la lista original?
      const idxDesde = sec.itemIds.findIndex((id) => bloqueDe(id) === rubroDesde);
      const idxHasta = sec.itemIds.findIndex((id) => bloqueDe(id) === rubroHasta);
      const bajando = idxDesde !== -1 && idxHasta !== -1 && idxDesde < idxHasta;

      // Items del bloque que se mueve (en su orden actual)
      const movidos = sec.itemIds.filter((id) => bloqueDe(id) === rubroDesde);
      if (!movidos.length) return m;
      const resto = sec.itemIds.filter((id) => bloqueDe(id) !== rubroDesde);

      let pos;
      if (bajando) {
        // Insertar DESPUÉS del último item del bloque destino
        let last = -1;
        resto.forEach((id, i) => { if (bloqueDe(id) === rubroHasta) last = i; });
        pos = last === -1 ? resto.length : last + 1;
      } else {
        // Insertar ANTES del primer item del bloque destino
        pos = resto.findIndex((id) => bloqueDe(id) === rubroHasta);
        if (pos === -1) pos = resto.length;
      }
      const itemIds = [...resto.slice(0, pos), ...movidos, ...resto.slice(pos)];
      // Mantener ordenRubros en sincronía: mover rubroDesde a la posición de rubroHasta.
      // Si no existía (carta vieja), lo derivamos del orden actual de bloques.
      const bloqueDeItem = (id) => (String(id).startsWith("__sep__") ? null : resolver(id));
      const derivarOrden = (ids) => {
        const out = [];
        for (const id of ids) {
          const b = bloqueDeItem(id);
          if (b != null && !out.includes(b)) out.push(b);
        }
        return out;
      };
      const baseOrden = Array.isArray(sec.ordenRubros) && sec.ordenRubros.length
        ? sec.ordenRubros.slice()
        : derivarOrden(sec.itemIds);
      let ordenRubros = baseOrden.filter((b) => b !== rubroDesde);
      const idxHastaEnOrden = ordenRubros.indexOf(rubroHasta);
      if (idxHastaEnOrden === -1) {
        ordenRubros.push(rubroDesde);
      } else if (bajando) {
        ordenRubros.splice(idxHastaEnOrden + 1, 0, rubroDesde);
      } else {
        ordenRubros.splice(idxHastaEnOrden, 0, rubroDesde);
      }
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds, ordenRubros } } };
    });
  }, [setMaqueta]);

  // Saca de la sección todos los items cuyo bloque === rubro (los separadores se quedan).
  const quitarBloque = useCallback((secId, campoBloque, rubro, resolver) => {
    if (!campoBloque) return;
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const aQuitar = sec.itemIds.filter((id) => !String(id).startsWith("__sep__") && resolver(id) === rubro);
      const itemIds = sec.itemIds.filter((id) => {
        if (String(id).startsWith("__sep__")) return true;
        return resolver(id) !== rubro;
      });
      // Sacar el rubro de ordenRubros para que no reaparezca vacío ni descoloque el resto.
      const ordenRubros = Array.isArray(sec.ordenRubros)
        ? sec.ordenRubros.filter((b) => b !== rubro)
        : sec.ordenRubros;
      // Recordar lo quitado para que reconciliar() no lo reinserte como "nuevo" al recargar.
      const { removidos, gruposVinculados } = anotarQuitados(m, aQuitar);
      return { ...m, removidos, gruposVinculados, secciones: { ...m.secciones, [secId]: { ...sec, itemIds, ...(ordenRubros ? { ordenRubros } : {}) } } };
    });
  }, [setMaqueta]);


  // Quitar un ítem de la carta (de su sección)
  // Quitar un ítem: solo lo saca de la carta (no afecta la gestión real). Queda recordado en
  // `removidos` para que reconciliar() no lo vuelva a insertar como "artículo nuevo".
  const quitarItem = useCallback((secId, artId) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const { removidos, gruposVinculados } = anotarQuitados(m, [artId]);
      // Si la sección se subdivide en bloques (rubro/sub en modo agrupación) y
      // todavía no tiene un orden de rubros persistido, lo congelamos ANTES de
      // sacar el ítem: si no, el bloque del ítem sacado puede perder su posición
      // de "primera aparición" y los bloques visibles se reordenan solos.
      let ordenRubros = sec.ordenRubros;
      if (!(Array.isArray(ordenRubros) && ordenRubros.length)) {
        const origenSec = sec.origen ?? sec.titulo;
        const agrupId = agrupIdByNombre[origenSec];
        const vm = (sec.tipo === "agrupacion" && agrupId != null)
          ? (viewModeByGroup[Number(agrupId)] || viewModeByGroup[String(agrupId)] || "by-subrubro")
          : null;
        const campoBloque = campoBloqueDeViewMode(vm);
        if (campoBloque) {
          const bloqueDe = (id) => ((artById.get(String(id))?.[campoBloque]) || "Otros").toString();
          const out = [];
          let ultimoBloque = null;
          for (const id of sec.itemIds) {
            let b;
            if (String(id).startsWith("__sep__")) b = ultimoBloque;
            else { b = bloqueDe(id); ultimoBloque = b; }
            if (b != null && !out.includes(b)) out.push(b);
          }
          if (out.length) ordenRubros = out;
        }
      }
      return {
        ...m,
        removidos,
        gruposVinculados,
        secciones: {
          ...m.secciones,
          [secId]: {
            ...sec,
            itemIds: sec.itemIds.filter((x) => x !== artId),
            ...(ordenRubros !== sec.ordenRubros ? { ordenRubros } : {}),
          },
        },
      };
    });
  }, [setMaqueta, agrupIdByNombre, viewModeByGroup, artById]);

  // Quitar una sección: solo la saca de la carta. Vuelve a estar disponible en el catálogo.
  const quitarSeccion = useCallback((secId) => {
    setMaqueta((m) => {
      const hojas = m.hojas.map((h) => {
        if (h.id !== hoja.id) return h;
        return { ...h, columnas: h.columnas.map((c) => c.filter((s) => s !== secId)) };
      });
      return { ...m, hojas };
    });
  }, [hoja, setMaqueta]);

  // Traer una sección del catálogo (rubro/agrupación) a la hoja activa.
  // La sección puede no existir aún en m.secciones: se crea con sus artículos.
  const traerSeccionDelCatalogo = useCallback((titulo, destColIdx) => {
    const tipoActual = modo === "rubro" ? "rubro" : "agrupacion";
    setMaqueta((m) => {
      // ¿Ya existe una sección con ese origen Y del mismo tipo? (por si estaba
      // fuera de columnas) — el tipo importa acá: "Bebida" puede existir como
      // agrupación Y como rubro a la vez, y son secciones distintas.
      let secId = Object.keys(m.secciones).find((k) => {
        const s = m.secciones[k];
        return (s?.origen ?? s?.titulo) === titulo && (s?.tipo ?? "agrupacion") === tipoActual;
      });
      let secciones = m.secciones;
      if (!secId) {
        // Crear la sección desde articulos según el modo actual (respetando lo removido a mano)
        const removidos = new Set((m.removidos || []).map(String));
        const activos = articulos.filter((a) => clean(a.nombre) && !removidos.has(String(a.id)));
        const itemIds = activos
          .filter((a) => {
            const t = modo === "rubro"
              ? (isSin(a.rubro) ? "Otros" : clean(a.rubro))
              : ((!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion));
            return t === titulo;
          })
          .slice()
          .sort((x, y) => clean(x.nombre).localeCompare(clean(y.nombre), "es"))
          .map((a) => String(a.id));
        secId = "sec-" + Date.now();
        secciones = { ...m.secciones, [secId]: { id: secId, titulo, origen: titulo, tipo: tipoActual, itemIds } };
      }
      const hojas = m.hojas.map((h) => {
        if (h.id !== hoja.id) return h;
        const columnas = h.columnas.map((c) => c.slice());
        const idx = Math.max(0, Math.min(columnas.length - 1, destColIdx ?? 0));
        if (!columnas.flat().includes(secId)) columnas[idx].push(secId);
        return { ...h, columnas };
      });
      return { ...m, secciones, hojas };
    });
  }, [hoja, articulos, modo, setMaqueta]);

  // Devuelve a la carta artículos sacados a mano (con la "✕") que pertenecían a
  // `titulo`. Si su sección sigue puesta en alguna hoja, se agregan ahí (donde
  // ya estaban). Si esa sección ya no está en ninguna hoja (se sacó el rubro
  // entero), se crea de nuevo y se cuelga en la hoja activa — mismo criterio
  // que traer del catálogo.
  const restaurarRemovidos = useCallback((titulo, ids) => {
    const tipoActual = modo === "rubro" ? "rubro" : "agrupacion";
    setMaqueta((m) => {
      const idsStr = new Set(ids.map(String));
      const removidos = (m.removidos || []).filter((x) => !idsStr.has(String(x)));

      let secId = Object.keys(m.secciones).find((k) => {
        const s = m.secciones[k];
        return (s?.origen ?? s?.titulo) === titulo && (s?.tipo ?? "agrupacion") === tipoActual;
      });
      let secciones = m.secciones;
      let hojas = m.hojas;
      if (secId) {
        const sec = secciones[secId];
        const yaEstan = new Set((sec.itemIds || []).map(String));
        const nuevos = Array.from(idsStr).filter((id) => !yaEstan.has(id));
        secciones = { ...secciones, [secId]: { ...sec, itemIds: [...sec.itemIds, ...nuevos] } };
      } else {
        const ordenados = ids.slice().sort((x, y) => {
          const ax = clean((articulos.find((a) => String(a.id) === String(x)) || {}).nombre);
          const ay = clean((articulos.find((a) => String(a.id) === String(y)) || {}).nombre);
          return ax.localeCompare(ay, "es");
        }).map(String);
        secId = "sec-" + Date.now();
        secciones = { ...secciones, [secId]: { id: secId, titulo, origen: titulo, tipo: tipoActual, itemIds: ordenados } };
        hojas = m.hojas.map((h) => {
          if (h.id !== hoja.id) return h;
          const columnas = h.columnas.map((c) => c.slice());
          columnas[0].push(secId);
          return { ...h, columnas };
        });
      }
      return { ...m, secciones, hojas, removidos };
    });
  }, [hoja, articulos, modo, setMaqueta]);

  // Fusionar hojas seleccionadas en la primera
  const fusionar = useCallback((ids) => {
    if (!ids || ids.length < 2) return;
    setMaqueta((m) => {
      const destino = m.hojas.find((h) => h.id === ids[0]);
      if (!destino) return m;
      const resto = new Set(ids.slice(1));
      // juntar todas las secciones de las hojas fusionadas en el destino, repartidas por sus columnas
      const seccionesDestino = destino.columnas.flat();
      for (const h of m.hojas) {
        if (resto.has(h.id)) seccionesDestino.push(...h.columnas.flat());
      }
      const cols = destino.cols;
      const columnas = Array.from({ length: cols }, () => []);
      seccionesDestino.forEach((sid, i) => columnas[i % cols].push(sid));
      const hojas = m.hojas
        .filter((h) => !resto.has(h.id))
        .map((h) => h.id === destino.id ? { ...h, columnas } : h);
      return { ...m, hojas };
    });
    setFusionMode(false); setFusionSel([]);
    setHojaActiva(0);
  }, [setMaqueta]);

  const renombrarHoja = useCallback((hojaId, nombre) => {
    setMaqueta((m) => ({ ...m, hojas: m.hojas.map((h) => h.id === hojaId ? { ...h, nombre } : h) }));
  }, [setMaqueta]);

  // Eliminar una hoja. No pide confirmación: no es destructivo, sus secciones no se
  // pierden (vuelven a "Disponibles" para traerlas a otra hoja). Nunca deja la carta
  // sin ninguna hoja. Ojo: nada de window.confirm/alert/prompt acá — en algunos
  // entornos embebidos (preview dentro del editor) un diálogo nativo bloqueante
  // cuelga toda la vista porque el hilo de JS queda esperando un modal que no se resuelve.
  const eliminarHoja = useCallback((hojaId) => {
    if (hojas.length <= 1) return;
    const idx = hojas.findIndex((h) => h.id === hojaId);
    if (idx === -1) return;
    setMaqueta((m) => ({ ...m, hojas: m.hojas.filter((h) => h.id !== hojaId) }));
    setHojaActiva((i) => {
      if (idx < i) return i - 1;
      if (idx === i) return Math.min(i, hojas.length - 2);
      return i;
    });
    setFusionSel((sel) => sel.filter((x) => x !== hojaId));
  }, [hojas, setMaqueta]);

  // Crear una hoja vacía (para armar desde cero arrastrando)
  const agregarHojaVacia = useCallback(() => {
    setMaqueta((m) => {
      const id = "hoja-vacia-" + Date.now();
      return { ...m, hojas: [...m.hojas, { id, nombre: "NUEVA HOJA", cols: 1, columnas: [[]] }] };
    });
    setHojaActiva((n) => n); // se ajusta abajo
    setTimeout(() => setHojaActiva(hojas.length), 0);
  }, [hojas.length, setMaqueta]);

  // Renombrar el título de una sección (SOLO en la carta por ahora; en la semana
  // se conecta a renameRubro real para que afecte la tabla).
  const renombrarSeccion = useCallback((secId, titulo) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, titulo } } };
    });
  }, [setMaqueta]);

  // Ordenar los ítems de una sección por precio (asc/desc). Los separadores no
  // tienen precio: quedan al final, sin romper el resto del orden.
  const ordenarPorPrecio = useCallback((secId, dir) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const precioDe = (id) => {
        const a = artById.get(String(id));
        return a && a.precio != null && a.precio !== "" ? Number(a.precio) : null;
      };
      const seps = sec.itemIds.filter((id) => String(id).startsWith("__sep__"));
      const items = sec.itemIds
        .filter((id) => !String(id).startsWith("__sep__"))
        .slice()
        .sort((x, y) => {
          const px = precioDe(x), py = precioDe(y);
          if (px == null && py == null) return 0;
          if (px == null) return 1;
          if (py == null) return -1;
          return dir === "desc" ? py - px : px - py;
        });
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds: [...items, ...seps] } } };
    });
  }, [setMaqueta, artById]);

  // Ordenar los ítems de una sección por nombre (A→Z / Z→A). Mismo criterio
  // que ordenarPorPrecio: los separadores quedan al final, sin romperse.
  const ordenarPorNombre = useCallback((secId, dir) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const nombreDe = (id) => clean(artById.get(String(id))?.nombre || "");
      const seps = sec.itemIds.filter((id) => String(id).startsWith("__sep__"));
      const items = sec.itemIds
        .filter((id) => !String(id).startsWith("__sep__"))
        .slice()
        .sort((x, y) => {
          const cmp = nombreDe(x).localeCompare(nombreDe(y), "es");
          return dir === "desc" ? -cmp : cmp;
        });
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds: [...items, ...seps] } } };
    });
  }, [setMaqueta, artById]);

  // Ordenar SOLO los artículos de un rubro (bloque) dentro de su sección, por
  // precio o por nombre. Los artículos del bloque se reacomodan en los mismos
  // lugares que ya ocupaban, así el resto de la sección (otros rubros,
  // separadores, el orden de los bloques) no se mueve. No sale al exportar:
  // es solo el orden en que se arma la carta.
  const ordenarBloque = useCallback((secId, perteneceAlBloque, criterio, dir) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const posiciones = [];
      sec.itemIds.forEach((id, i) => {
        if (!String(id).startsWith("__sep__") && perteneceAlBloque(id)) posiciones.push(i);
      });
      if (posiciones.length < 2) return m;
      const valor = (id) => {
        const a = artById.get(String(id));
        if (criterio === "precio") return a && a.precio != null && a.precio !== "" ? Number(a.precio) : null;
        return clean(a?.nombre || "");
      };
      const ordenados = posiciones.map((i) => sec.itemIds[i]).sort((x, y) => {
        const vx = valor(x), vy = valor(y);
        if (criterio === "precio") {
          if (vx == null && vy == null) return 0;
          if (vx == null) return 1;
          if (vy == null) return -1;
          return dir === "desc" ? vy - vx : vx - vy;
        }
        const cmp = vx.localeCompare(vy, "es");
        return dir === "desc" ? -cmp : cmp;
      });
      const itemIds = sec.itemIds.slice();
      posiciones.forEach((pos, j) => { itemIds[pos] = ordenados[j]; });
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds } } };
    });
  }, [setMaqueta, artById]);

  // Insertar un separador (línea divisoria) en una sección, tras cierto ítem.
  const insertarSeparador = useCallback((secId, trasArtId) => {
    setMaqueta((m) => {
      const sec = m.secciones[secId];
      if (!sec) return m;
      const sepId = "__sep__" + Date.now();
      const idx = trasArtId ? sec.itemIds.indexOf(trasArtId) + 1 : sec.itemIds.length;
      const itemIds = sec.itemIds.slice();
      itemIds.splice(idx, 0, sepId);
      return { ...m, secciones: { ...m.secciones, [secId]: { ...sec, itemIds } } };
    });
  }, [setMaqueta]);

  // Traer las secciones de una hoja (del sidebar) a una columna de la hoja activa.
  // La hoja origen se elimina (sus secciones migran). No hace nada si es la misma.
  const traerHojaAActiva = useCallback((origenId, destColIdx) => {
    setMaqueta((m) => {
      if (origenId === hoja.id) return m;
      const origen = m.hojas.find((h) => h.id === origenId);
      const destino = m.hojas.find((h) => h.id === hoja.id);
      if (!origen || !destino) return m;
      const secciones = origen.columnas.flat();
      const columnas = destino.columnas.map((c) => c.slice());
      const idx = Math.max(0, Math.min(columnas.length - 1, destColIdx ?? 0));
      columnas[idx].push(...secciones);
      const hojas = m.hojas
        .filter((h) => h.id !== origenId)
        .map((h) => h.id === destino.id ? { ...h, columnas } : h);
      return { ...m, hojas };
    });
  }, [hoja, setMaqueta]);

  const descargar = useCallback(async () => {
    if (!hoja) return;
    try {
      setDlBusy(true);
      if (exportarAlcance === "todas" && hojas.length > 1) {
        await exportarTodasLasHojas(hojas, maqueta.secciones, artById, diseno, neg, showLogo, showNombre, printCfg, iconosPorTitulo, neg?.nombre, (i, total) => setExportProgress({ i, total }));
      } else {
        await exportarHoja(hoja, maqueta.secciones, artById, diseno, neg, showLogo, showNombre, printCfg, iconosPorTitulo);
      }
    } catch (e) {
      showAlert("No pude generar la descarga. Detalle: " + (e?.message || e), "error");
    } finally { setDlBusy(false); setExportProgress(null); setPrintOpen(false); }
  }, [hoja, hojas, maqueta, artById, diseno, neg, showLogo, showNombre, printCfg, iconosPorTitulo, exportarAlcance]);



  /* ── Drag & drop ── */
  const dragRef = useRef(null); // { tipo:'seccion'|'item', secId, artId }
  const nombreHojaInputRef = useRef(null); // para enfocar el campo de nombre al doble-clic en una hoja

  const onDropCol = (destColIdx, destPos) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.tipo === "seccion") moverSeccion(d.secId, destColIdx, destPos);
    else if (d.tipo === "hoja") traerHojaAActiva(d.hojaId, destColIdx);
    else if (d.tipo === "catalogo-seccion") traerSeccionDelCatalogo(d.titulo, destColIdx);
    else if (d.tipo === "item") onDropItemAHojaDestino(d.secId, d.artId, destColIdx);
    else if (d.tipo === "bloque") moverBloqueAColumna(d.secId, d.campoBloque, d.rubro, destColIdx, destPos);
    dragRef.current = null;
  };

  // Sección → hoja que la contiene (para distinguir "misma hoja" de "otra hoja" al mover un ítem entre secciones).
  const hojaIdDeSeccion = useCallback((secId) => {
    for (const h of hojas) {
      for (const col of h.columnas || []) {
        if (col.includes(secId)) return h.id;
      }
    }
    return null;
  }, [hojas]);

  // Mueve (o duplica) un ítem de una sección a otra, solo en la maqueta local (layout/impresión).
  const moverItemEntreSecciones = useCallback((origSecId, destSecId, artId, destArtId, duplicar) => {
    setMaqueta((m) => {
      const origSec = m.secciones[origSecId];
      const destSec = m.secciones[destSecId];
      if (!origSec || !destSec) return m;
      const secciones = { ...m.secciones };
      if (!duplicar) {
        secciones[origSecId] = { ...origSec, itemIds: origSec.itemIds.filter((x) => x !== artId) };
      }
      const destItemIds = destSec.itemIds.filter((x) => x !== artId); // por si ya estaba, no duplicar la key
      let pos = destArtId != null ? destItemIds.indexOf(destArtId) : -1;
      if (pos === -1) pos = destItemIds.length;
      destItemIds.splice(pos, 0, artId);
      secciones[destSecId] = { ...destSec, itemIds: destItemIds };
      return { ...m, secciones };
    });
  }, [setMaqueta]);

  // Cambia el rubro/agrupación REAL del artículo para que coincida con destTitulo (impacto
  // real: se ve también en la tabla). Si ya era del mismo rubro/agrupación, el backend no
  // tiene nada que cambiar. Recibe el título directo (no el secId) porque a veces la sección
  // destino recién se acaba de crear y todavía no está reflejada en el estado leído acá.
  const moverArticuloRubroReal = useCallback(async (artId, destTitulo, destTipo) => {
    // Una fila de "vinculación" no es un artículo real (representa varios a la vez):
    // moverla entre rubros solo reacomoda el layout, no tiene un rubro real que cambiar.
    if (!destTitulo || !activeBizId || String(artId).startsWith("__grupo__")) return;
    try {
      // La sección destino decide CÓMO se persiste, no el modo global (una hoja
      // puede mezclar secciones de agrupación y de rubro a la vez). Si el destino
      // es una agrupación real, se mueve entre agrupaciones; si es un rubro real
      // o una sección nueva/libre (sin equivalente real todavía), el rubro es un
      // campo de texto simple y siempre se puede fijar directo.
      if (destTipo === "agrupacion") {
        const grupoOrigen = (agrupaciones || []).find((g) => (g?.articulos || []).some((x) => Number(x?.id) === Number(artId)));
        const destAgrupId = agrupIdByNombre[destTitulo];
        if (grupoOrigen && destAgrupId != null && Number(grupoOrigen.id) !== Number(destAgrupId)) {
          const { moveItemsBetweenGroups } = await import("@/servicios/apiAgrupaciones");
          await moveItemsBetweenGroups(activeBizId, Number(grupoOrigen.id), { toId: Number(destAgrupId), ids: [Number(artId)] });
        }
      } else {
        const { http } = await import("@/servicios/apiBusinesses");
        await http(`/businesses/${activeBizId}/articles/${artId}`, { method: "PATCH", body: { rubro: destTitulo } });
      }
      window.dispatchEvent(new CustomEvent('articulos:updated'));
      onAccionRecargarCategorias?.();
    } catch (e) {
      showAlert("No se pudo actualizar el rubro real del producto. " + (e?.message || ""), "error");
    }
  }, [activeBizId, agrupaciones, agrupIdByNombre, onAccionRecargarCategorias]);

  const [pendingMoveDrop, setPendingMoveDrop] = useState(null); // { origSecId, destSecId, artId, destArtId }

  const onDropItem = (secId, destArtId) => {
    const d = dragRef.current;
    if (!d || d.tipo !== "item") return;
    dragRef.current = null;
    if (d.secId === secId) { moverItem(secId, d.artId, destArtId); return; }
    // Cruza a otra sección (otro rubro/agrupación): dentro de la misma hoja se mueve
    // directo (con impacto real); a otra hoja se pregunta, porque a veces se quiere
    // repetir el mismo producto en más de una hoja en vez de sacarlo de la primera.
    const hojaOrigen = hojaIdDeSeccion(d.secId);
    const hojaDestino = hojaIdDeSeccion(secId);
    if (hojaOrigen != null && hojaOrigen === hojaDestino) {
      moverItemEntreSecciones(d.secId, secId, d.artId, destArtId, false);
      const destSec = maqueta.secciones[secId];
      moverArticuloRubroReal(d.artId, destSec?.origen ?? destSec?.titulo, destSec?.tipo);
    } else {
      setPendingMoveDrop({ origSecId: d.secId, destSecId: secId, artId: d.artId, destArtId });
    }
  };

  // Soltar un producto sobre una columna de la hoja activa que todavía no tiene ninguna
  // sección de su rubro/agrupación (por ej. una hoja recién creada y vacía) — hasta ahora
  // esto no hacía nada porque no había ninguna sección ahí para recibir el drop. Se crea
  // (o reusa, si ya existe en esta misma hoja) la sección correspondiente y se completa el
  // movimiento igual que un drop normal.
  const onDropItemAHojaDestino = useCallback((origSecId, artId, destColIdx) => {
    if (!hoja) return;
    const a = artById.get(String(artId));
    if (!a) return;
    const tipoActual = modo === "rubro" ? "rubro" : "agrupacion";
    const tituloNatural = modo === "rubro"
      ? (isSin(a.rubro) ? "Otros" : clean(a.rubro))
      : ((!clean(a.agrupacion) || isSin(a.agrupacion)) ? "Otros" : clean(a.agrupacion));

    let destSecId = null;
    for (const col of hoja.columnas || []) {
      for (const sid of col) {
        const s = maqueta.secciones[sid];
        if ((s?.origen ?? s?.titulo) === tituloNatural && (s?.tipo ?? "agrupacion") === tipoActual) { destSecId = sid; break; }
      }
      if (destSecId) break;
    }
    const esNueva = !destSecId;
    if (esNueva) destSecId = "sec-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);

    if (esNueva) {
      const nuevoSecId = destSecId;
      setMaqueta((m) => ({
        ...m,
        secciones: { ...m.secciones, [nuevoSecId]: { titulo: tituloNatural, origen: tituloNatural, tipo: tipoActual, itemIds: [] } },
        hojas: m.hojas.map((h) => h.id !== hoja.id ? h : {
          ...h,
          columnas: h.columnas.map((c, idx) => idx === destColIdx ? [...c, nuevoSecId] : c),
        }),
      }));
    }

    const hojaOrigen = hojaIdDeSeccion(origSecId);
    if (hojaOrigen != null && hojaOrigen === hoja.id) {
      moverItemEntreSecciones(origSecId, destSecId, artId, null, false);
      moverArticuloRubroReal(artId, tituloNatural, tipoActual);
    } else {
      setPendingMoveDrop({ origSecId, destSecId, artId, destArtId: null });
    }
  }, [hoja, artById, modo, maqueta, hojaIdDeSeccion, moverItemEntreSecciones, moverArticuloRubroReal, setMaqueta]);

  // Tildar/destildar un ítem en modo "vincular productos".
  const toggleVincularSel = useCallback((secId, artId) => {
    setVincularSel((sel) => {
      const ya = sel.some((s) => s.artId === artId);
      if (ya) return sel.filter((s) => s.artId !== artId);
      return [...sel, { secId, artId }];
    });
  }, []);

  // Crea la vinculación de precio (reusa article_link_groups del backend, agregándole
  // el nombre que hoy no se le pone desde ningún lado) y reemplaza, en la maqueta local,
  // los N ítems seleccionados por UNA sola fila que los representa a todos.
  const crearVinculacion = useCallback(async () => {
    if (vincularSel.length < 2) return;
    const secIds = new Set(vincularSel.map((s) => s.secId));
    if (secIds.size > 1) {
      showAlert("Por ahora solo se pueden vincular productos de la misma sección/rubro. Moveló primero a la misma sección.", "error");
      return;
    }
    if (!activeBizId) return;
    const secId = vincularSel[0].secId;
    const nombreSugerido = "";
    const nombre = await showPrompt("¿Cómo se llama esta vinculación? (ej: Gaseosas)", nombreSugerido);
    if (nombre == null) return; // canceló
    const nombreFinal = nombre.trim();
    if (!nombreFinal) { showAlert("Necesitás ponerle un nombre a la vinculación.", "error"); return; }

    setVinculando(true);
    try {
      const { LinksAPI } = await import("@/hooks/useArticleSelection");
      const articleIds = vincularSel.map((s) => Number(s.artId));
      const res = await LinksAPI.create(activeBizId, { articleIds, name: nombreFinal });
      const groupId = res?.group?.id;
      if (!groupId) throw new Error("El servidor no devolvió el grupo creado");

      // Descripción por defecto = nombres de los productos vinculados (editable después,
      // igual que la descripción de cualquier otro ítem de la carta).
      const nombresMiembros = articleIds
        .map((id) => artByIdBase.get(String(id))?.nombre)
        .filter(Boolean)
        .join(", ");
      if (nombresMiembros) {
        setDescripciones((d) => ({ ...d, ["__grupo__" + groupId]: nombresMiembros }));
      }

      setMaqueta((m) => {
        const sec = m.secciones[secId];
        if (!sec) return m;
        const pseudoId = "__grupo__" + groupId;
        const idsAQuitar = new Set(articleIds.map(String));
        const itemIds = sec.itemIds.filter((id) => !idsAQuitar.has(String(id)));
        // Insertar la fila fusionada en la posición del primer miembro (para no
        // desordenar el resto de la sección).
        let pos = sec.itemIds.findIndex((id) => idsAQuitar.has(String(id)));
        if (pos === -1) pos = itemIds.length;
        itemIds.splice(pos, 0, pseudoId);
        return {
          ...m,
          secciones: { ...m.secciones, [secId]: { ...sec, itemIds } },
          gruposVinculados: { ...(m.gruposVinculados || {}), [groupId]: { name: nombreFinal, memberIds: articleIds } },
        };
      });
      setVincularMode(false);
      setVincularSel([]);
    } catch (e) {
      let msg = e?.message || "No se pudo vincular";
      try { const parsed = JSON.parse(msg); msg = parsed?.error || msg; } catch { }
      showAlert("No se pudo vincular: " + msg, "error");
    } finally {
      setVinculando(false);
    }
  }, [vincularSel, activeBizId, setMaqueta, artByIdBase]);

  // Subir una imagen decorativa (mismo endpoint que usa Recetas, a Cloudinary — no hace
  // falta un endpoint nuevo). Queda "pendiente" hasta que se arrastra a una zona.
  const subirImagenCarta = useCallback(async (file) => {
    if (!file) return;
    setSubiendoImagen(true);
    try {
      const token = localStorage.getItem("token") || "";
      const fd = new FormData();
      // Se achica antes de subir (#171): una foto de celular de 4 MB baja a ~300 KB.
      const liviana = await achicarFoto(file);
      fd.append("file", liviana, liviana.name || "carta.jpg");
      const res = await fetch(`${BASE}/recetas/carta-${activeBizId || "general"}/fotos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "X-Business-Id": String(activeBizId || "") },
        body: fd,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data?.url) throw new Error("Sin URL en la respuesta");
      setImagenPendiente(data.url);
    } catch (e) {
      showAlert("No se pudo subir la imagen. " + (e?.message || ""), "error");
    } finally {
      setSubiendoImagen(false);
    }
  }, [activeBizId]);

  const colocarImagenEnHoja = useCallback((hojaId, url, zona) => {
    setMaqueta((m) => ({
      ...m,
      hojas: m.hojas.map((h) => h.id !== hojaId ? h : { ...h, imagen: { url, zona } }),
    }));
    setImagenPendiente(null);
    setArrastrandoImagen(false);
  }, [setMaqueta]);

  const quitarImagenDeHoja = useCallback((hojaId) => {
    setMaqueta((m) => ({
      ...m,
      hojas: m.hojas.map((h) => h.id !== hojaId ? h : { ...h, imagen: null }),
    }));
  }, [setMaqueta]);

  // Ajustes de la imagen ya colocada: modo de fondo (cubrir/estirar/real/mosaico) o
  // tamaño (esquina en px, banner en % de alto).
  const actualizarImagenHoja = useCallback((hojaId, patch) => {
    setMaqueta((m) => ({
      ...m,
      hojas: m.hojas.map((h) => h.id !== hojaId || !h.imagen ? h : { ...h, imagen: { ...h.imagen, ...patch } }),
    }));
  }, [setMaqueta]);

  const css = useMemo(() => cartaCss(diseno, neg, 1), [diseno, neg]);

  const pill = (on, onClick, txt, title) => (
    <button onClick={onClick} title={title || ""} style={{
      padding: "5px 12px", borderRadius: 20, border: `1px solid ${on ? accent : "#d8d3ca"}`,
      background: on ? accent : "#fff", color: on ? "#fff" : "#2a2320",
      fontSize: 12.5, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap",
    }}>{txt}</button>
  );

  if (celular && articulos.length) {
    return (
      <CartaHojasCelular hojas={hojas} secciones={maqueta.secciones} artById={artById} diseno={diseno} negocio={neg}
        showLogo={showLogo} showNombre={showNombre} iconos={iconosPorTitulo} cfg={printCfg} nombreCarta={neg?.nombre} />
    );
  }

  if (!articulos.length) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#888" }}>
        Todavía no hay artículos para armar la carta. Cargá o sincronizá productos primero.
      </div>
    );
  }

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: 14 }}
      // Si quedó una selección de texto activa en la página (por ej. de un
      // doble clic previo) y arrancás un drag, el navegador arma el "fantasma"
      // del drag a partir de esa selección en vez del ítem — se ve como si
      // arrastraras 2 (o más) cosas aunque la lógica solo mueva una. Limpiarla
      // apenas empieza cualquier drag evita el efecto visual.
      onDragStartCapture={() => { try { window.getSelection()?.removeAllRanges(); } catch { } }}
    >
      {diseno.fontImp ? <style>{`@import url('https://fonts.googleapis.com/css2?family=${diseno.fontImp}&display=swap');`}</style> : null}
      <style>{css}</style>
      <style>{`.vcm-hoja-x{opacity:0;transition:opacity .12s}.vcm-hoja-tab:hover .vcm-hoja-x{opacity:1}`}</style>

      {/* Barra de controles */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", padding: "6px 4px" }}>
        <div style={{ display: "inline-flex", background: "#f1f0ec", borderRadius: 10, padding: 3 }}>
          {[["agrupacion", "Por agrupación"], ["rubro", "Por rubro"]].map(([k, l]) => (
            <button key={k} onClick={() => setModo(k)}
              style={{ border: "none", borderRadius: 8, padding: "6px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", background: modo === k ? accent : "transparent", color: modo === k ? "#fff" : accent }}>{l}</button>
          ))}
        </div>

        {/* Imagen decorativa de la hoja: subir → queda pendiente → arrastrarla a una
            zona (fondo/banner/esquina) sobre la hoja activa.
            Oculto a pedido de la usuaria (2026-09) tras probarlo: la experiencia todavía
            no cierra del todo, lo quiere repensar con calma. Todo el trabajo (subida,
            drop en zonas, ajuste de fondo/tamaño, export a PDF/PNG) sigue andando por
            debajo — un hoja con imagen ya puesta se sigue viendo y exportando bien.
            Para reactivar: pasar IMAGEN_HOJA_HABILITADA a true más arriba en el archivo. */}
        {IMAGEN_HOJA_HABILITADA && (
          <>
            <input ref={imagenInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" style={{ display: "none" }}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) subirImagenCarta(f); }} />
            <button onClick={() => imagenInputRef.current?.click()} disabled={subiendoImagen}
              title="Subir una foto/logo para decorar esta hoja"
              style={{ padding: "5px 12px", borderRadius: 20, border: "1px solid #d8d3ca", background: "#fff", color: "#2a2320", fontSize: 12.5, fontWeight: 600, cursor: subiendoImagen ? "default" : "pointer" }}>
              {subiendoImagen ? "Subiendo…" : "📷 Imagen"}
            </button>
            {imagenPendiente && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <img src={imagenPendiente} alt="" draggable
                  onDragStart={() => { dragRef.current = { tipo: "imagen-hoja", url: imagenPendiente }; setArrastrandoImagen(true); }}
                  onDragEnd={() => setArrastrandoImagen(false)}
                  style={{ width: 30, height: 30, objectFit: "cover", borderRadius: 6, border: `2px solid ${accent}`, cursor: "grab" }} />
                <span style={{ fontSize: 11.5, color: "#999" }}>Arrastrala a una zona de la hoja ↓</span>
                <button onClick={() => setImagenPendiente(null)} title="Descartar"
                  style={{ border: "none", background: "none", color: "#999", cursor: "pointer", fontSize: 12 }}>✕</button>
              </div>
            )}
          </>
        )}

        <button onClick={() => setDiseno((d) => ({ ...d, ...nuevoDisenoCfg(accent) }))} title="Diseño nuevo (tipografías, colores) — conserva tamaños y espaciado ya ajustados"
          style={{ padding: "5px 14px", borderRadius: 20, border: "none", background: accent, color: "#fff", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>✨ Nuevo diseño</button>
        <button onClick={resetDiseno} title="Restablecer colores y tamaños (mantiene la tipografía elegida)"
          style={{ padding: "5px 10px", borderRadius: 20, border: "1px solid #d8d3ca", background: "#fff", color: "#777", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>↺</button>

        <select value={diseno.dFont}
          onChange={(e) => { const f = MENU_FONTS.find((x) => x.d === e.target.value) || MENU_FONTS[0]; setDiseno((d) => ({ ...d, dFont: f.d, bFont: f.b, fontImp: f.imp })); }}
          style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d8d3ca", fontSize: 12.5, cursor: "pointer", background: "#fff", color: "#2a2320" }}>
          {MENU_FONTS.map((f) => <option key={f.label} value={f.d}>{f.label}</option>)}
        </select>

        <button onClick={() => { setEstilosOpen(true); setPrintOpen(false); }} title="Colores, tamaños e interlineado"
          style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #d8d3ca", background: "#fff", color: "#2a2320", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
          🎨 Estilos
        </button>

        <div style={{ flex: 1 }} />

        {onGuardarCarta && (
          <>
            <span title={saveState === "error" ? "No se pudo guardar. Probá de nuevo con 'Guardar'." : ""}
              style={{ fontSize: 12, color: saveState === "saved" ? "#16a34a" : saveState === "error" ? "#ef4444" : "#999", minWidth: 76, textAlign: "right", whiteSpace: "nowrap" }}>
              {saveState === "saving" ? "Guardando…" : saveState === "saved" ? "Guardado ✓" : saveState === "error" ? "⚠ Error al guardar" : ""}
            </span>
            <button onClick={guardar} disabled={saveState === "saving"}
              title="Guardar la carta en el negocio"
              style={{ padding: "7px 14px", borderRadius: 8, border: `1px solid ${accent}`, background: "#fff", color: accent, fontSize: 13, fontWeight: 700, cursor: saveState === "saving" ? "default" : "pointer" }}>
              Guardar
            </button>
          </>
        )}

        <button onClick={() => { setPrintOpen(true); setEstilosOpen(false); }} disabled={dlBusy}
          style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: dlBusy ? "#bbb" : "#2a2320", color: "#fff", fontSize: 13, fontWeight: 700, cursor: dlBusy ? "default" : "pointer" }}>
          {dlBusy ? "Generando…" : "⬇ Exportar"}
        </button>
      </div>

      {/* Cuerpo: sidebar de hojas + lienzo */}
      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 16, alignItems: "start" }}>

        {/* Sidebar con pestañas: Hojas / Fuera de la carta (pool) */}
        <div
          onDragOver={(e) => { if (dragRef.current?.tipo === "seccion" || dragRef.current?.tipo === "item") { e.preventDefault(); } }}
          onDrop={(e) => {
            const d = dragRef.current;
            if (d?.tipo === "seccion") { e.preventDefault(); quitarSeccion(d.secId); dragRef.current = null; }
            else if (d?.tipo === "item") { e.preventDefault(); quitarItem(d.secId, d.artId); dragRef.current = null; }
          }}
          style={{ background: "#faf9f7", border: "1px solid #eae7e0", borderRadius: 12, padding: 12, position: "sticky", top: 8, display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 160px)", overflowY: "auto" }}>

          {estilosOpen ? (
            /* Estilos ACÁ, en el lugar del sidebar, en vez de un modal flotante
               que tapaba la carta — así se ve "en vivo" cada cambio, sin tener
               que cerrar nada para chequear cómo quedó. */
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <h3 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 800 }}>Estilos de la carta</h3>
                <button onClick={() => setEstilosOpen(false)} style={{ border: "none", background: "none", fontSize: 18, color: "#999", cursor: "pointer", lineHeight: 1 }}>✕</button>
              </div>

              {/* Encabezado: logo y/o nombre, alineación, tamaño y espacio */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Encabezado</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {negocio?.logo && (
                    <div style={{ display: "flex", gap: 6 }}>
                      {[["nombre", "Nombre", false, true], ["logo", "Logo", true, false], ["ambos", "Logo y nombre", true, true]].map(([k, l, lg, nm]) => {
                        const activo = showLogo === lg && showNombre === nm;
                        return (
                          <button key={k} onClick={() => { setShowLogo(lg); setShowNombre(nm); }}
                            style={{ flex: 1, padding: "6px 8px", borderRadius: 7, border: `1px solid ${activo ? accent : "#d8d3ca"}`, background: activo ? accent : "#fff", color: activo ? "#fff" : "#2a2320", fontSize: 11.5, fontWeight: 600, cursor: "pointer" }}>{l}</button>
                        );
                      })}
                    </div>
                  )}
                  {negocio?.logo && showLogo && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 12, color: "#666" }}>Posición:</span>
                      {[["left", "Izq"], ["center", "Centro"], ["right", "Der"]].map(([k, l]) => (
                        <button key={k} onClick={() => setDiseno((d) => ({ ...d, logoAlign: k }))}
                          style={{ padding: "4px 8px", borderRadius: 7, border: `1px solid ${diseno.logoAlign === k ? accent : "#d8d3ca"}`, background: diseno.logoAlign === k ? accent : "#fff", color: diseno.logoAlign === k ? "#fff" : "#2a2320", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>{l}</button>
                      ))}
                    </div>
                  )}
                  {negocio?.logo && showLogo && (
                    <div>
                      <span style={{ fontSize: 12, color: "#2a2320" }}>Tamaño del logo</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                        <input type="range" min={30} max={140} step={2} value={diseno.logoSize ?? 72}
                          onChange={(e) => setDiseno((d) => ({ ...d, logoSize: Number(e.target.value) }))}
                          style={{ flex: 1, accentColor: accent }} />
                        <span style={{ fontSize: 11, color: "#999", width: 28, flexShrink: 0 }}>{diseno.logoSize ?? 72}</span>
                      </div>
                    </div>
                  )}
                  <div>
                    <span style={{ fontSize: 12, color: "#2a2320" }}>Espacio del encabezado</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                      <input type="range" min={0} max={40} step={1} value={diseno.logoGap ?? 14}
                        onChange={(e) => setDiseno((d) => ({ ...d, logoGap: Number(e.target.value) }))}
                        style={{ flex: 1, accentColor: accent }} />
                      <span style={{ fontSize: 11, color: "#999", width: 28, flexShrink: 0 }}>{diseno.logoGap ?? 14}px</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Colores */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Colores</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    ["Títulos", "title", "#2a2320"],
                    ["Artículos", "ink", "#2a2320"],
                    ["Precios", "price", accent],
                    ["Líneas / puntos", "leader", "#cfc7ba"],
                    ["Fondo", "bg", "#ffffff"],
                  ].map(([label, key, def]) => {
                    const val = diseno[key] && String(diseno[key]).startsWith("#") ? diseno[key] : def;
                    return (
                      <div key={key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 12, color: "#2a2320" }}>{label}</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input type="color" value={val}
                            onChange={(e) => setDiseno((d) => ({ ...d, [key]: e.target.value }))}
                            style={{ width: 30, height: 24, border: "1px solid #d8d3ca", borderRadius: 6, cursor: "pointer", padding: 0, background: "#fff" }} />
                          <span style={{ fontSize: 10, color: "#999", fontFamily: "monospace", width: 48 }}>{val}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interlineado */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Espaciado</div>
                <div>
                  <span style={{ fontSize: 12, color: "#2a2320" }}>Interlineado entre artículos</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <input type="range" min={0} max={16} step={1} value={diseno.itemGap ?? 3}
                      onChange={(e) => setDiseno((d) => ({ ...d, itemGap: Number(e.target.value) }))}
                      style={{ flex: 1, accentColor: accent }} />
                    <span style={{ fontSize: 11, color: "#999", width: 28, flexShrink: 0 }}>{diseno.itemGap ?? 3}px</span>
                  </div>
                </div>
              </div>

              {/* Tamaños de letra */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Tamaños de letra</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    ["Títulos de sección", "sectionSize", 11, 28, 16],
                    ["Icono de sección", "iconSize", 12, 32, 16],
                    ["Nombre del artículo", "itemSize", 10, 22, 14.5],
                    ["Descripción", "descSize", 8, 16, 11.5],
                  ].map(([label, key, min, max, def]) => (
                    <div key={key}>
                      <span style={{ fontSize: 12, color: "#2a2320" }}>{label}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                        <input type="range" min={min} max={max} step={0.5} value={diseno[key] ?? def}
                          onChange={(e) => setDiseno((d) => ({ ...d, [key]: Number(e.target.value) }))}
                          style={{ flex: 1, accentColor: accent }} />
                        <span style={{ fontSize: 11, color: "#999", width: 28, flexShrink: 0 }}>{diseno[key] ?? def}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Detalles: línea, marco */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Detalles</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                  <select value={diseno.line} onChange={(e) => setDiseno((d) => ({ ...d, line: e.target.value }))}
                    style={{ padding: "4px 8px", borderRadius: 8, border: "1px solid #d8d3ca", fontSize: 11.5, cursor: "pointer", background: "#fff", width: "100%" }}>
                    {MENU_LINES.map((l) => <option key={l} value={l}>Línea: {l}</option>)}
                  </select>
                  <select value={diseno.frame} onChange={(e) => setDiseno((d) => ({ ...d, frame: e.target.value }))}
                    style={{ padding: "4px 8px", borderRadius: 8, border: "1px solid #d8d3ca", fontSize: 11.5, cursor: "pointer", background: "#fff", width: "100%" }}>
                    {MENU_FRAMES.map((f) => <option key={f} value={f}>Marco: {f === "none" ? "sin marco" : f}</option>)}
                  </select>
                </div>
              </div>

              {/* Descripciones: la de MaxiRest viene sola en cada artículo que
                  la tenga cargada; acá se puede apagar para la carta entera. */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Descripciones</div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600, color: "#2a2320", cursor: "pointer" }}>
                  <input type="checkbox" checked={diseno.descMaxi !== false}
                    onChange={(e) => setDiseno((d) => ({ ...d, descMaxi: e.target.checked }))}
                    style={{ accentColor: accent }} />
                  Mostrar la descripción de MaxiRest
                </label>
                <div style={{ fontSize: 11, color: "#888", marginTop: 4, lineHeight: 1.35 }}>
                  Las que escribís en la carta o en el artículo, y las de las vinculaciones, se ven siempre.
                </div>
              </div>

              {/* Normalizar nombres: misma acción de Configuración (cambia de
                  verdad artículos/insumos/rubros/subrubros), disponible acá
                  también para no tener que salir de Vista Diseño a hacerlo. */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Normalizar nombres</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ fontSize: 10.5, color: "#aaa", lineHeight: 1.4 }}>
                    Cambia de verdad el nombre de todos los artículos, insumos, rubros y subrubros del negocio (no solo cómo se ven acá).
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {[["mayuscula", "MAYÚSCULA"], ["titulo", "Tipo Título"]].map(([k, l]) => (
                      <button key={k} onClick={() => setNormalizarFormato(k)}
                        style={{ flex: 1, padding: "4px 8px", borderRadius: 7, border: `1px solid ${normalizarFormato === k ? accent : "#d8d3ca"}`, background: normalizarFormato === k ? accent : "#fff", color: normalizarFormato === k ? "#fff" : "#2a2320", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>{l}</button>
                    ))}
                  </div>
                  <button onClick={normalizarNombresCarta} disabled={normalizando}
                    style={{ border: "none", borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: normalizando ? "default" : "pointer", background: normalizando ? "#bbb" : accent, color: "#fff" }}>
                    {normalizando ? "Normalizando…" : "Normalizar ahora"}
                  </button>
                </div>
              </div>

              {/* Pie de página / contacto */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Pie de página</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    ["Instagram", "instagram", "@tunegocio"],
                    ["Página web", "web", "www.tunegocio.com"],
                    ["Teléfono", "telefono", "11 5555 5555"],
                    ["WiFi (red)", "wifiNombre", "Nombre de la red"],
                    ["WiFi (clave)", "wifiClave", "Contraseña"],
                  ].map(([label, key, ph]) => (
                    <div key={key}>
                      <span style={{ fontSize: 11, color: "#666" }}>{label}</span>
                      <input value={contacto[key] || ""} placeholder={ph}
                        onChange={(e) => setContacto((c) => ({ ...c, [key]: e.target.value }))}
                        style={{ width: "100%", fontSize: 12, border: "1px solid #d8d3ca", borderRadius: 6, padding: "5px 8px", color: "#2a2320", boxSizing: "border-box", marginTop: 2 }} />
                    </div>
                  ))}
                  <div style={{ fontSize: 10.5, color: "#aaa", lineHeight: 1.4 }}>Lo que cargues acá aparece en el pie de la carta. Se precarga con los datos del negocio si están.</div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid #eee", paddingTop: 12 }}>
                <button onClick={resetDiseno}
                  style={{ border: "1px solid #d8d3ca", background: "#fff", borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer", color: "#777" }}>
                  ↺ Restablecer
                </button>
                <button onClick={() => setEstilosOpen(false)}
                  style={{ border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 12.5, fontWeight: 800, cursor: "pointer", background: accent, color: "#fff" }}>
                  Listo
                </button>
              </div>
            </div>
          ) : printOpen ? (
            /* Exportar ACÁ, en el lugar del sidebar, en vez de un modal flotante —
               así, si hay que ajustar algo antes de exportar (sacar una sección,
               tildar "ajustar a 1 hoja"), se puede hacer directo sobre la carta sin
               tener que cerrar nada. */
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <h3 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 800 }}>Exportar carta</h3>
                <button onClick={() => setPrintOpen(false)} style={{ border: "none", background: "none", fontSize: 18, color: "#999", cursor: "pointer", lineHeight: 1 }}>✕</button>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Tamaño de hoja</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.keys(PAPER_SIZES).map((sz) => (
                    <button key={sz} onClick={() => setPrintCfg((c) => ({ ...c, size: sz }))}
                      style={{ padding: "5px 12px", borderRadius: 8, border: `1px solid ${printCfg.size === sz ? accent : "#d8d3ca"}`, background: printCfg.size === sz ? accent : "#fff", color: printCfg.size === sz ? "#fff" : "#2a2320", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>{sz}</button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Orientación</div>
                <div style={{ display: "flex", gap: 6 }}>
                  {[["v", "Vertical"], ["h", "Horizontal"]].map(([k, l]) => (
                    <button key={k} onClick={() => setPrintCfg((c) => ({ ...c, orient: k }))}
                      style={{ flex: 1, padding: "5px 14px", borderRadius: 8, border: `1px solid ${printCfg.orient === k ? accent : "#d8d3ca"}`, background: printCfg.orient === k ? accent : "#fff", color: printCfg.orient === k ? "#fff" : "#2a2320", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>{l}</button>
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Formato</div>
                <div style={{ display: "flex", gap: 6 }}>
                  {[["pdf", "PDF"], ["png", "PNG"]].map(([k, l]) => (
                    <button key={k} onClick={() => setPrintCfg((c) => ({ ...c, fmt: k }))}
                      style={{ flex: 1, padding: "5px 14px", borderRadius: 8, border: `1px solid ${printCfg.fmt === k ? accent : "#d8d3ca"}`, background: printCfg.fmt === k ? accent : "#fff", color: printCfg.fmt === k ? "#fff" : "#2a2320", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>{l}</button>
                  ))}
                </div>
              </div>
              {printCfg.fmt === "pdf" && (
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 600, color: "#2a2320", cursor: "pointer" }}>
                  <input type="checkbox" checked={!!printCfg.fitOnePage}
                    onChange={(e) => setPrintCfg((c) => ({ ...c, fitOnePage: e.target.checked }))} />
                  Ajustar a 1 hoja (achica todo para que no se pase de página)
                </label>
              )}
              {hojas.length > 1 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Alcance</div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => setExportarAlcance("hoja")}
                      style={{ flex: 1, padding: "5px 10px", borderRadius: 8, border: `1px solid ${exportarAlcance === "hoja" ? accent : "#d8d3ca"}`, background: exportarAlcance === "hoja" ? accent : "#fff", color: exportarAlcance === "hoja" ? "#fff" : "#2a2320", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                      Esta hoja
                    </button>
                    <button onClick={() => setExportarAlcance("todas")}
                      style={{ flex: 1, padding: "5px 10px", borderRadius: 8, border: `1px solid ${exportarAlcance === "todas" ? accent : "#d8d3ca"}`, background: exportarAlcance === "todas" ? accent : "#fff", color: exportarAlcance === "todas" ? "#fff" : "#2a2320", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                      Todas ({hojas.length})
                    </button>
                  </div>
                </div>
              )}
              <div style={{ fontSize: 11, color: "#888", lineHeight: 1.4 }}>
                {exportarAlcance === "todas" && hojas.length > 1
                  ? (printCfg.fmt === "png"
                    ? <>Se exportan las {hojas.length} hojas, una por archivo, en un ZIP.</>
                    : <>Se exportan las {hojas.length} hojas juntas, una atrás de otra, en un solo PDF.</>)
                  : <>Se exporta la hoja <b>{hoja?.nombre}</b> con sus {hoja?.cols} columna{hoja?.cols !== 1 ? "s" : ""}, tal como la ves.</>}
              </div>
              {exportProgress && (
                <div style={{ fontSize: 11.5, color: accent, fontWeight: 700 }}>
                  Generando {exportProgress.i + 1} de {exportProgress.total}…
                </div>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid #eee", paddingTop: 12 }}>
                <button onClick={() => setMostrarCortes((v) => !v)}
                  style={{ border: `1px solid ${accent}`, borderRadius: 8, padding: "8px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", background: "#fff", color: accent }}>
                  {mostrarCortes ? "Ocultar cortes de página" : "Ver cortes de página"}
                </button>
                <button onClick={descargar} disabled={dlBusy}
                  style={{ border: "none", borderRadius: 8, padding: "9px 14px", fontSize: 12.5, fontWeight: 800, cursor: dlBusy ? "default" : "pointer", background: dlBusy ? "#bbb" : accent, color: "#fff" }}>
                  {dlBusy ? "Generando…" : "Descargar"}
                </button>
              </div>
            </div>
          ) : (
          <>

            {/* Footer de fusión */}
            {fusionMode && (
              <div style={{ borderTop: "1px solid #eae7e0", marginTop: 10, paddingTop: 10, flexShrink: 0, fontSize: 11, color: "#999", lineHeight: 1.4 }}>
                Elegí 2+ hojas y confirmá arriba. Se combinan en la primera.
              </div>
            )}

            {/* Disponibles: secciones que existen pero no están en la carta */}
            <div style={{ borderTop: "1px solid #eae7e0", marginTop: 10, paddingTop: 10, flexShrink: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 }}>
                Disponibles ({catalogoDisponible.length})
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, overflowY: "auto", maxHeight: 240, paddingRight: 4 }}>
                {catalogoDisponible.length === 0 && (
                  <div style={{ fontSize: 11.5, color: "#bbb", padding: "8px 4px" }}>Todo está en la carta.</div>
                )}
                {catalogoDisponible.map(({ titulo, count }) => (
                  <div key={titulo} draggable
                    onDragStart={(e) => { dragRef.current = { tipo: "catalogo-seccion", titulo }; e.dataTransfer.effectAllowed = "move"; }}
                    title="Arrastrá a una columna de la carta"
                    style={{ display: "flex", alignItems: "center", gap: 6, cursor: "grab", padding: "7px 10px", borderRadius: 8, fontSize: 12.5, background: "#fff", border: "1px solid #eae7e0" }}>
                    <span style={{ fontSize: 11 }}>▦</span>
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{modo === "rubro" ? titulo : nombreAgrupacionVisible(titulo)}</span>
                    <span style={{ fontSize: 10.5, color: "#aaa" }}>{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sacados: artículos quitados a mano con la "✕" (de a uno, o un rubro
                entero) — por si hacen falta de vuelta más adelante. */}
            {removidosPorTitulo.length > 0 && (
              <div style={{ borderTop: "1px solid #eae7e0", marginTop: 10, paddingTop: 10, flexShrink: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#999", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 6 }}>
                  Sacados ({removidosPorTitulo.reduce((n, r) => n + r.ids.length, 0)})
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, overflowY: "auto", maxHeight: 320, paddingRight: 4 }}>
                  {/* Cada grupo se despliega (›) para devolver artículos de a uno;
                      el ↩ del grupo los devuelve todos juntos, como antes. */}
                  {removidosPorTitulo.map(({ titulo, ids }) => {
                    const abierto = !!sacadosAbiertos[titulo];
                    const nombres = ids
                      .map((id) => ({ id, nombre: clean(artByIdBase.get(String(id))?.nombre) || `#${id}` }))
                      .sort((x, y) => x.nombre.localeCompare(y.nombre, "es"));
                    return (
                      <div key={titulo} style={{ borderRadius: 8, background: "#fff", border: "1px dashed #d8d3ca" }}>
                        <div onClick={() => setSacadosAbiertos((o) => ({ ...o, [titulo]: !o[titulo] }))}
                          title={abierto ? "Ocultar artículos" : "Ver los artículos para devolverlos de a uno"}
                          style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 10px", fontSize: 12.5, cursor: "pointer" }}>
                          <span style={{ color: "#aaa", fontSize: 12, width: 10, display: "inline-block", transform: abierto ? "rotate(90deg)" : "none", transition: "transform .15s" }}>›</span>
                          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#777" }}>{modo === "rubro" ? titulo : nombreAgrupacionVisible(titulo)}</span>
                          <span style={{ fontSize: 10.5, color: "#aaa" }}>{ids.length}</span>
                          <button onClick={(e) => { e.stopPropagation(); restaurarRemovidos(titulo, ids); }}
                            title="Devolver todos a la carta"
                            style={{ border: "none", background: "none", color: accent, cursor: "pointer", fontSize: 13, lineHeight: 1, padding: 0, fontWeight: 700 }}>
                            ↩
                          </button>
                        </div>
                        {abierto && (
                          <div style={{ borderTop: "1px dashed #eae7e0", padding: "4px 0" }}>
                            {nombres.map(({ id, nombre }) => (
                              <div key={id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px 4px 26px", fontSize: 12 }}>
                                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#555" }} title={nombre}>{nombre}</span>
                                <button onClick={() => restaurarRemovidos(titulo, [id])}
                                  title="Devolver este artículo a la carta"
                                  style={{ border: "none", background: "none", color: accent, cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0, fontWeight: 700 }}>
                                  ↩
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
          )}
        </div>

        {/* Lienzo de la hoja activa */}
        {/* minWidth:0 es necesario: sin esto, la tira de hojas (que no achica sus tabs)
            fuerza el ancho mínimo de esta columna del grid, y termina agrandando toda
            la hoja/página en vez de sólo scrollear su propia tira horizontal. */}
        <div style={{ minWidth: 0 }}>
          {hoja && (
            <>
              {/* Controles de la hoja */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginBottom: 12 }}>
                {/* No controlado (defaultValue + key por hoja): antes cada tecla escrita
                    llamaba a renombrarHoja → reescribía la maqueta completa y disparaba
                    autosave + re-render de toda la hoja en cada letra — con hojas grandes
                    se sentía lento y llegaba a colgarse. Ahora solo se guarda al salir. */}
                <input key={hoja.id} ref={nombreHojaInputRef} defaultValue={hoja.nombre}
                  onChange={(e) => { e.target.dataset.dirty = "1"; }}
                  style={{ fontSize: 15, fontWeight: 700, border: "1px solid transparent", borderRadius: 6, padding: "4px 8px", color: "#2a2320", background: "transparent", minWidth: 160 }}
                  onFocus={(e) => e.target.style.border = "1px solid #d8d3ca"}
                  onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") { e.target.value = hoja.nombre; e.target.blur(); } }}
                  onBlur={(e) => {
                    e.target.style.border = "1px solid transparent";
                    const nuevo = e.target.value.trim();
                    if (e.target.dataset.dirty && nuevo && nuevo !== hoja.nombre) renombrarHoja(hoja.id, nuevo);
                    else e.target.value = hoja.nombre;
                    e.target.dataset.dirty = "";
                  }} />
                <div style={{ display: "flex", alignItems: "center", gap: 4 }} title="Zoom de la hoja">
                  <button onClick={() => setZoomHoja((z) => Math.max(0.3, Math.round((z - 0.1) * 10) / 10))}
                    style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid #d8d3ca", background: "#fff", cursor: "pointer", fontWeight: 700 }}>−</button>
                  <span style={{ fontSize: 12, color: "#666", minWidth: 40, textAlign: "center" }}>{Math.round(zoomHoja * 100)}%</span>
                  <button onClick={() => setZoomHoja((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10))}
                    style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid #d8d3ca", background: "#fff", cursor: "pointer", fontWeight: 700 }}>+</button>
                  <button onClick={ajustarZoomHoja}
                    style={{ height: 26, borderRadius: 6, border: "1px solid #d8d3ca", background: "#fff", cursor: "pointer", fontSize: 12, padding: "0 8px" }}>Ajustar</button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 12.5, color: "#666" }}>Columnas:</span>
                  {[1, 2, 3, 4].map((n) => (
                    <button key={n} onClick={() => setCols(n)}
                      style={{ width: 30, height: 28, borderRadius: 7, border: `1px solid ${hoja.cols === n ? accent : "#d8d3ca"}`, background: hoja.cols === n ? accent : "#fff", color: hoja.cols === n ? "#fff" : "#2a2320", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{n}</button>
                  ))}
                </div>

                {/* Fusionar hojas — arriba a la vista */}
                {!fusionMode ? (
                  <button onClick={() => { setFusionMode(true); setFusionSel([]); }} disabled={hojas.length < 2}
                    style={{ border: `1px solid ${hojas.length < 2 ? "#e5e5e5" : "#d8d3ca"}`, background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 600, cursor: hojas.length < 2 ? "default" : "pointer", color: hojas.length < 2 ? "#bbb" : "#2a2320" }}>
                    ⇊ Fusionar hojas
                  </button>
                ) : (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <button onClick={() => fusionar(fusionSel)} disabled={fusionSel.length < 2}
                      style={{ border: "none", background: fusionSel.length < 2 ? "#d8d3ca" : accent, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 700, cursor: fusionSel.length < 2 ? "default" : "pointer" }}>
                      Fusionar ({fusionSel.length})
                    </button>
                    <button onClick={() => { setFusionMode(false); setFusionSel([]); }}
                      style={{ border: "1px solid #d8d3ca", background: "#fff", color: "#999", borderRadius: 8, padding: "6px 10px", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
                    <span style={{ fontSize: 11.5, color: "#999" }}>Elegí 2+ hojas en la tira de abajo ↓</span>
                  </div>
                )}

                {/* Vincular productos: N ítems tildados de la misma sección pasan a ser
                    UNA sola fila con nombre propio (ej "Gaseosas") y los nombres
                    originales como descripción — reusa la vinculación de precio real. */}
                {!vincularMode ? (
                  <button onClick={() => { setVincularMode(true); setVincularSel([]); }}
                    style={{ border: "1px solid #d8d3ca", background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 600, cursor: "pointer", color: "#2a2320" }}>
                    🔗 Vincular productos
                  </button>
                ) : (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <button onClick={crearVinculacion} disabled={vincularSel.length < 2 || vinculando}
                      style={{ border: "none", background: (vincularSel.length < 2 || vinculando) ? "#d8d3ca" : accent, color: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 700, cursor: (vincularSel.length < 2 || vinculando) ? "default" : "pointer" }}>
                      {vinculando ? "Vinculando…" : `Vincular (${vincularSel.length})`}
                    </button>
                    <button onClick={() => { setVincularMode(false); setVincularSel([]); }} disabled={vinculando}
                      style={{ border: "1px solid #d8d3ca", background: "#fff", color: "#999", borderRadius: 8, padding: "6px 10px", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
                    <span style={{ fontSize: 11.5, color: "#999" }}>Tildá 2+ productos de la misma sección ↓</span>
                  </div>
                )}

                <button onClick={regenerar} title="Rehacer la carta desde cero (pierde la composición actual)"
                  style={{ border: "1px solid #d8d3ca", background: "#fff", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 600, cursor: "pointer", color: "#2a2320" }}>
                  ↻ Regenerar
                </button>

                <span style={{ fontSize: 11.5, color: "#aaa" }}>Arrastrá secciones entre columnas · ítems dentro de su sección</span>
              </div>

              {/* Tira horizontal de hojas */}
              <div style={{ display: "flex", gap: 6, alignItems: "center", overflowX: "auto", padding: "2px 0 8px", marginBottom: 4 }}>
                <button onClick={agregarHojaVacia}
                  title="Agregar una hoja vacía"
                  style={{ flexShrink: 0, border: `1px dashed ${accent}`, background: "#fff", color: accent, borderRadius: 8, padding: "7px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", position: "sticky", left: 0, zIndex: 2 }}>
                  ＋ Hoja vacía
                </button>
                {hojas.map((h, i) => {
                  const seleccionada = fusionSel.includes(h.id);
                  const activa = !fusionMode && i === hojaActiva;
                  const resaltada = fusionMode ? seleccionada : activa;
                  return (
                    <div key={h.id}
                      className="vcm-hoja-tab"
                      draggable={!fusionMode}
                      onDragStart={(e) => { dragRef.current = { tipo: "hoja", hojaId: h.id }; e.dataTransfer.effectAllowed = "move"; }}
                      onDragOver={(e) => {
                        // Arrastrando un producto sobre el tab de OTRA hoja: cambiar a esa hoja
                        // para que sus secciones se vean y se pueda soltar ahí (si no, no hay
                        // ninguna sección de esa hoja en pantalla para recibir el drop).
                        if (!fusionMode && dragRef.current?.tipo === "item") {
                          e.preventDefault();
                          if (i !== hojaActiva) setHojaActiva(i);
                        }
                      }}
                      onDrop={(e) => { if (dragRef.current?.tipo === "item") e.preventDefault(); }}
                      onClick={() => {
                        if (fusionMode) setFusionSel((sel) => sel.includes(h.id) ? sel.filter((x) => x !== h.id) : [...sel, h.id]);
                        else setHojaActiva(i);
                      }}
                      onDoubleClick={() => {
                        if (fusionMode) return;
                        setHojaActiva(i);
                        setTimeout(() => { nombreHojaInputRef.current?.focus(); nombreHojaInputRef.current?.select(); }, 0);
                      }}
                      title={fusionMode ? "Clic para elegir esta hoja para fusionar" : "Clic para ver · doble clic para renombrar (arriba) · arrastrá a la carta para sumar sus secciones"}
                      style={{
                        position: "relative", display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
                        cursor: fusionMode ? "pointer" : "grab",
                        padding: "7px 12px", paddingRight: (!fusionMode && hojas.length > 1) ? 24 : 12,
                        borderRadius: 8, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap",
                        background: resaltada ? accent : "#fff",
                        color: resaltada ? "#fff" : "#2a2320",
                        border: `1px solid ${resaltada ? accent : "#d8d3ca"}`,
                      }}>
                      {fusionMode && <span>{seleccionada ? "☑" : "☐"}</span>}
                      {(iconFor(h.nombre) ? iconFor(h.nombre) + " " : "") + h.nombre}
                      {!fusionMode && hojas.length > 1 && (
                        <span className="vcm-hoja-x"
                          onClick={(e) => { e.stopPropagation(); eliminarHoja(h.id); }}
                          title="Eliminar esta hoja"
                          style={{ position: "absolute", top: 3, right: 5, fontSize: 11, lineHeight: 1, color: activa ? "#fff" : "#bbb", cursor: "pointer" }}
                          onMouseEnter={(e) => e.currentTarget.style.color = activa ? "#fff" : "#ef4444"}
                          onMouseLeave={(e) => e.currentTarget.style.color = activa ? "#fff" : "#bbb"}>✕</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {infoExport.pages > 1 && (
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#c0392b", background: "#fdecea", border: "1px solid #f5b5ae", borderRadius: 8, padding: "7px 10px", marginBottom: 10 }}>
                  ⚠️ Esta hoja se exporta en {infoExport.pages} páginas. Ajustá el contenido, tildá "Ajustar a 1 hoja" o creá una nueva hoja.
                </div>
              )}
              {/* Contenedor "hoja": marco que envuelve las columnas para que se vea como una página */}
              <div style={{ background: "#f4f2ee", borderRadius: 12, padding: 18, overflowX: "auto" }}>
                <div ref={hojaPaperRef} style={{
                  position: "relative", zoom: zoomHoja,
                  background: diseno.bg || "#fff", border: frameCssValue(diseno.frame, neg.accent), borderRadius: 8,
                  padding: 20, boxShadow: "0 4px 24px rgba(0,0,0,.1)", minHeight: 300,
                }}>
                  {mostrarCortes && infoExport.pages > 1 && Array.from({ length: infoExport.pages - 1 }, (_, k) => (
                    <div key={k} style={{ position: "absolute", left: 0, right: 0, top: `${(k + 1) * infoExport.frac * 100}%`, borderTop: "2px dashed #c0392b", zIndex: 35, pointerEvents: "none" }}>
                      <span style={{ position: "absolute", right: 6, top: -10, fontSize: 10, fontWeight: 700, color: "#c0392b", background: "#fff", padding: "0 6px", borderRadius: 4 }}>corte de página</span>
                    </div>
                  ))}
                  {/* Imagen decorativa ya colocada en esta hoja */}
                  {hoja.imagen && (() => {
                    const img = hoja.imagen;
                    const ajuste = img.ajuste || "cubrir";
                    const tamanoEsquina = img.tamano || 72;
                    const tamanoHeader = img.tamano || 16;
                    const bgSizeMap = { cubrir: "cover", estirar: "100% 100%", real: "auto", mosaico: "auto" };
                    const iniciarDrag = () => { dragRef.current = { tipo: "imagen-hoja", url: img.url }; setArrastrandoImagen(true); };
                    return (
                      <>
                        {img.zona === "fondo" ? (
                          // Fondo: div con background-image (no <img>) para poder soportar
                          // mosaico/estirado, y pointerEvents:none para no bloquear los clics
                          // del contenido real de arriba — por eso se mueve con el handle 🖼️,
                          // no arrastrando la imagen en sí (que no recibiría el mousedown).
                          <div style={{
                            position: "absolute", inset: 0, zIndex: 0, opacity: 0.14, pointerEvents: "none",
                            backgroundImage: `url(${img.url})`, backgroundSize: bgSizeMap[ajuste],
                            backgroundRepeat: ajuste === "mosaico" ? "repeat" : "no-repeat", backgroundPosition: "center",
                          }} />
                        ) : (
                          <img src={img.url} alt="" draggable
                            onDragStart={iniciarDrag}
                            onDragEnd={() => setArrastrandoImagen(false)}
                            title="Arrastrala a otra zona para moverla"
                            style={img.zona === "header"
                              ? { position: "absolute", top: 0, left: 0, right: 0, height: `${tamanoHeader}%`, objectFit: "cover", zIndex: 20, borderRadius: "8px 8px 0 0", cursor: "grab" }
                              : { position: "absolute", top: 10, right: 10, width: tamanoEsquina, height: tamanoEsquina, objectFit: "contain", zIndex: 20, borderRadius: 6, background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,.15)", padding: 4, cursor: "grab" }} />
                        )}
                        {img.zona === "fondo" && (
                          <div draggable onDragStart={iniciarDrag} onDragEnd={() => setArrastrandoImagen(false)}
                            title="Arrastrar el fondo a otra zona"
                            style={{ position: "absolute", bottom: 8, left: 8, zIndex: 21, width: 26, height: 26, borderRadius: 6, background: "rgba(0,0,0,.55)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, cursor: "grab" }}>
                            🖼️
                          </div>
                        )}
                        <div style={{ position: "absolute", top: 4, left: 4, zIndex: 22, display: "flex", gap: 4 }}>
                          <button onClick={() => setImagenAjustesOpen((v) => !v)} title="Ajustar imagen"
                            style={{ border: "none", background: "rgba(0,0,0,.55)", color: "#fff", borderRadius: 12, width: 20, height: 20, fontSize: 11, lineHeight: 1, cursor: "pointer" }}>⚙</button>
                          <button onClick={() => { quitarImagenDeHoja(hoja.id); setImagenAjustesOpen(false); }} title="Quitar imagen"
                            style={{ border: "none", background: "rgba(0,0,0,.55)", color: "#fff", borderRadius: 12, width: 20, height: 20, fontSize: 12, lineHeight: 1, cursor: "pointer" }}>✕</button>
                        </div>
                        {imagenAjustesOpen && (
                          <div onClick={(e) => e.stopPropagation()}
                            style={{ position: "absolute", top: 30, left: 4, zIndex: 22, background: "#fff", border: "1px solid #d8d3ca", borderRadius: 8, boxShadow: "0 4px 14px rgba(0,0,0,.15)", padding: 10, minWidth: 175 }}>
                            {img.zona === "fondo" ? (
                              <>
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#666", marginBottom: 6 }}>Ajuste del fondo</div>
                                {[["cubrir", "Cubrir todo"], ["estirar", "Estirar"], ["real", "Tamaño real"], ["mosaico", "Mosaico"]].map(([val, label]) => (
                                  <label key={val} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, padding: "2px 0", cursor: "pointer" }}>
                                    <input type="radio" name="ajusteFondo" checked={ajuste === val}
                                      onChange={() => actualizarImagenHoja(hoja.id, { ajuste: val })} />
                                    {label}
                                  </label>
                                ))}
                              </>
                            ) : (
                              <>
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#666", marginBottom: 6 }}>
                                  Tamaño {img.zona === "header" ? "(alto, % de la hoja)" : "(px)"}
                                </div>
                                <input type="range"
                                  min={img.zona === "header" ? 8 : 40} max={img.zona === "header" ? 35 : 160}
                                  value={img.zona === "header" ? tamanoHeader : tamanoEsquina}
                                  onChange={(e) => actualizarImagenHoja(hoja.id, { tamano: Number(e.target.value) })}
                                  style={{ width: "100%" }} />
                              </>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}
                  {/* Zonas de drop, solo visibles mientras se arrastra una imagen */}
                  {arrastrandoImagen && (
                    <>
                      <div onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); if (dragRef.current?.tipo === "imagen-hoja") colocarImagenEnHoja(hoja.id, dragRef.current.url, "fondo"); dragRef.current = null; }}
                        style={{ position: "absolute", inset: 0, zIndex: 30, background: "rgba(124,58,237,.08)", border: "2px dashed #7c3aed", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#7c3aed", background: "#fff", padding: "3px 10px", borderRadius: 20 }}>Soltar como fondo</span>
                      </div>
                      <div onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragRef.current?.tipo === "imagen-hoja") colocarImagenEnHoja(hoja.id, dragRef.current.url, "header"); dragRef.current = null; }}
                        style={{ position: "absolute", top: 0, left: 0, right: 0, height: "16%", zIndex: 31, background: "rgba(124,58,237,.18)", border: "2px dashed #7c3aed", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#7c3aed", background: "#fff", padding: "3px 10px", borderRadius: 20 }}>Soltar como banner superior</span>
                      </div>
                      <div onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragRef.current?.tipo === "imagen-hoja") colocarImagenEnHoja(hoja.id, dragRef.current.url, "esquina"); dragRef.current = null; }}
                        style={{ position: "absolute", top: 8, right: 8, width: 90, height: 90, zIndex: 32, background: "rgba(124,58,237,.25)", border: "2px dashed #7c3aed", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: "#7c3aed", background: "#fff", padding: "2px 6px", borderRadius: 20 }}>Esquina</span>
                      </div>
                    </>
                  )}
                  {/* Header arriba de todas las columnas (igual que el PDF) */}
                  <div className="cart" dangerouslySetInnerHTML={{ __html: headerHtml(hoja, diseno, neg, showLogo, showNombre) }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                  <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                    {(hoja.columnas || []).map((colSecIds, colIdx) => (
                      <div key={colIdx}
                        onDragOver={(e) => { e.preventDefault(); }}
                        onDrop={(e) => { e.preventDefault(); onDropCol(colIdx, null); }}
                        style={{ flex: "1 1 0", minWidth: 200, padding: "0 8px", minHeight: 200, borderLeft: colIdx > 0 ? "1px dashed #e0dcd3" : "none" }}>
                        <div className="cart">
                          {(colSecIds || []).map((sid) => {
                            const sec = maqueta.secciones[sid];
                            if (!sec) return null;
                            // Artículos reales de esta sección (para el menú de acciones de rubro).
                            const idsDeSeccion = (sec.itemIds || [])
                              .filter((x) => !String(x).startsWith("__sep__"))
                              .map(Number)
                              .filter(Number.isFinite);
                            return (
                              <div key={sid}
                                onDragOver={(e) => { if (dragRef.current?.tipo === "seccion" || dragRef.current?.tipo === "item" || dragRef.current?.tipo === "bloque") { e.preventDefault(); e.stopPropagation(); } }}
                                onDrop={(e) => {
                                  const t = dragRef.current?.tipo;
                                  if (t === "seccion") { e.preventDefault(); e.stopPropagation(); const pos = (colSecIds || []).indexOf(sid); onDropCol(colIdx, pos); }
                                  else if (t === "bloque") {
                                    e.preventDefault(); e.stopPropagation();
                                    // en su propia sección no se parte nada (se reordena soltándolo sobre otro rubro)
                                    if (dragRef.current.secId === sid) { dragRef.current = null; return; }
                                    const pos = (colSecIds || []).indexOf(sid) + 1;
                                    onDropCol(colIdx, pos);
                                  }
                                  else if (t === "item") { e.preventDefault(); e.stopPropagation(); onDropItem(sid, null); }
                                }}
                                style={{ position: "relative", borderRadius: 6, padding: 4, marginBottom: 6, border: "1px dashed transparent" }}
                                onMouseEnter={(e) => e.currentTarget.style.border = "1px dashed #d8d3ca"}
                                onMouseLeave={(e) => e.currentTarget.style.border = "1px dashed transparent"}>
                                {/* título de sección */}
                                <div className="rt" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                                  {editSec === sid ? (
                                    <input autoFocus defaultValue={sec.titulo}
                                      onBlur={(e) => { renombrarSeccion(sid, e.target.value.trim() || sec.titulo); setEditSec(null); }}
                                      onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                                      onClick={(e) => e.stopPropagation()}
                                      style={{ flex: 1, font: "inherit", color: "inherit", border: "1px solid #d8d3ca", borderRadius: 4, padding: "2px 6px", background: "#fff" }} />
                                  ) : (
                                    <span onDoubleClick={(e) => { e.stopPropagation(); setEditSec(sid); }}
                                      draggable
                                      onDragStart={(e) => { e.stopPropagation(); dragRef.current = { tipo: "seccion", secId: sid }; e.dataTransfer.effectAllowed = "move"; }}
                                      title="Arrastrá para moverla a otra columna · doble clic para renombrar (solo en la carta)"
                                      style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "grab" }}>
                                      <span
                                        onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setIconPickerPos({ x: r.left, y: r.top }); setIconPickerFor(iconPickerFor === sec.titulo ? null : sec.titulo); }}
                                        title="Cambiar icono"
                                        style={{ cursor: "pointer", userSelect: "none", fontSize: diseno.iconSize || 16 }}>
                                        {iconoDe(sec.titulo) ? iconoDe(sec.titulo) + " " : "＋ "}
                                      </span>
                                      {diseno.orn ? diseno.orn + "  " : ""}{sec.titulo}
                                    </span>
                                  )}
                                  {iconPickerFor === sec.titulo && (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      style={{
                                        position: "fixed", bottom: `calc(100vh - ${iconPickerPos.y}px + 6px)`, left: iconPickerPos.x, zIndex: 9999999,
                                        background: "#fff", border: "1px solid #d8d3ca", borderRadius: 8,
                                        padding: 8, boxShadow: "0 6px 20px rgba(0,0,0,.15)",
                                        display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4, width: 220,
                                      }}>
                                      <button
                                        onClick={() => { setIconosPorTitulo((p) => ({ ...p, [sec.titulo]: "" })); setIconPickerFor(null); }}
                                        title="Sin icono"
                                        style={{ gridColumn: "span 6", border: "1px solid #eee", background: "#faf9f7", borderRadius: 5, padding: "3px 6px", fontSize: 11, cursor: "pointer", color: "#999" }}>
                                        Sin icono
                                      </button>
                                      {ICON_PICKER.map((emo) => (
                                        <button key={emo}
                                          onClick={() => { setIconosPorTitulo((p) => ({ ...p, [sec.titulo]: emo })); setIconPickerFor(null); }}
                                          style={{ border: "none", background: "transparent", fontSize: 18, cursor: "pointer", padding: 2, borderRadius: 5 }}
                                          onMouseEnter={(e) => e.currentTarget.style.background = "#f1f0ec"}
                                          onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                                          {emo}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                  <span style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                                    {sec.tipo === "agrupacion" && onChangeViewMode && agrupIdByNombre[sec.origen ?? sec.titulo] != null && (() => {
                                      const agrupId = agrupIdByNombre[sec.origen ?? sec.titulo];
                                      const vmActual = viewModeByGroup[Number(agrupId)] || viewModeByGroup[String(agrupId)] || "by-subrubro";
                                      const opt = (mode, label) => (
                                        <button
                                          onClick={(e) => { e.stopPropagation(); onChangeViewMode(agrupId, mode); }}
                                          title={`Subdividir esta agrupación por ${label.toLowerCase()}`}
                                          style={{
                                            border: "none", background: vmActual === mode ? `${accent}22` : "transparent",
                                            color: vmActual === mode ? accent : "#bbb", cursor: "pointer",
                                            fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 5, lineHeight: 1,
                                          }}>{label}</button>
                                      );
                                      return (
                                        <span style={{ display: "inline-flex", gap: 2, border: "1px solid #eae7e0", borderRadius: 6, padding: 1 }}
                                          onClick={(e) => e.stopPropagation()}>
                                          {opt("by-subrubro", "Rubro")}
                                          {opt("by-categoria", "Sub")}
                                        </span>
                                      );
                                    })()}
                                    {sec.tipo === "rubro" && activeBizId && (
                                      <span onClick={(e) => e.stopPropagation()}
                                        onMouseDown={(e) => e.stopPropagation()}
                                        style={{ display: "inline-flex", transform: "scale(0.78)", transformOrigin: "center" }}>
                                        <SubrubroAccionesMenu
                                          subrubro={sec.origen ?? sec.titulo}
                                          articuloIds={idsDeSeccion}
                                          agrupaciones={agrupaciones}
                                          agrupacionSeleccionada={null}
                                          todoGroupId={todoGroupId}
                                          isTodo={!!todoGroupId}
                                          treeMode="cat-first"
                                          businessId={activeBizId}
                                          rootBizId={rootBizId}
                                          onMutateGroups={onMutateGroups}
                                          onGroupCreated={onGroupCreated}
                                          onRefetch={onAccionRefetch}
                                          onAfterMutation={() => {
                                            window.dispatchEvent(new CustomEvent('articulos:updated'));
                                            onAccionRecargarCategorias?.();
                                          }}
                                          notify={() => { }}
                                          accionesOcultas={['quitarDeAgrupacion', 'moverA']}
                                        />
                                      </span>
                                    )}
                                    <button onClick={(e) => {
                                      e.stopPropagation();
                                      const dir = ordenPrecioDir[sid] === "asc" ? "desc" : "asc";
                                      setOrdenPrecioDir((p) => ({ ...p, [sid]: dir }));
                                      ordenarPorPrecio(sid, dir);
                                    }}
                                      title={`Ordenar por precio (próximo clic: ${ordenPrecioDir[sid] === "asc" ? "descendente" : "ascendente"}) — no se ve al exportar`}
                                      style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 11.5, lineHeight: 1, padding: 0, fontWeight: 700 }}
                                      onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                      onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>
                                      {ordenPrecioDir[sid] === "asc" ? "$↓" : "$↑"}
                                    </button>
                                    <button onClick={(e) => {
                                      e.stopPropagation();
                                      const dir = ordenNombreDir[sid] === "asc" ? "desc" : "asc";
                                      setOrdenNombreDir((p) => ({ ...p, [sid]: dir }));
                                      ordenarPorNombre(sid, dir);
                                    }}
                                      title={`Ordenar por nombre (próximo clic: ${ordenNombreDir[sid] === "asc" ? "Z→A" : "A→Z"}) — no se ve al exportar`}
                                      style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 11.5, lineHeight: 1, padding: 0, fontWeight: 700 }}
                                      onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                      onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>
                                      {ordenNombreDir[sid] === "asc" ? "A↓" : "A↑"}
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); insertarSeparador(sid, null); }}
                                      title="Agregar una línea separadora en esta sección"
                                      style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0, fontWeight: 400 }}
                                      onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                      onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>―</button>
                                    <button onClick={(e) => { e.stopPropagation(); quitarSeccion(sid); }}
                                      title="Quitar esta sección de la carta (va al panel 'Fuera')"
                                      style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: 0, fontWeight: 400 }}
                                      onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                                      onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>✕</button>
                                    <span
                                      draggable
                                      onDragStart={(e) => { e.stopPropagation(); dragRef.current = { tipo: "seccion", secId: sid }; e.dataTransfer.effectAllowed = "move"; }}
                                      title="Arrastrá para mover la sección entre columnas"
                                      style={{ fontSize: 16, color: "#999", fontWeight: 400, cursor: "grab", padding: "0 3px", lineHeight: 1 }}>⠿</span>
                                  </span>
                                </div>
                                {/* ítems (con posible subdivisión en bloques por rubro/sub,
                                  leyendo el mismo viewMode que la tabla para esta agrupación) */}
                                {(() => {
                                  // Resolver viewMode de esta sección (solo si es una agrupación real).
                                  const agrupId = agrupIdByNombre[sec.origen ?? sec.titulo];
                                  const vm = (sec.tipo === "agrupacion" && agrupId != null)
                                    ? (viewModeByGroup[Number(agrupId)] || viewModeByGroup[String(agrupId)] || "by-subrubro")
                                    : null;
                                  const campoBloque = campoBloqueDeViewMode(vm);
                                  // Orden de render: si hay subdivisión, agrupar por bloque (y dentro, alfabético).
                                  // No se toca sec.itemIds guardado: es solo orden visual.
                                  let orden = (sec.itemIds || []);
                                  if (campoBloque) {
                                    // Agrupar por bloque (rubro/sub) manteniendo el orden manual (sec.itemIds)
                                    // dentro de cada bloque: el drag reordena visiblemente, y los bloques
                                    // salen contiguos en el orden en que aparecen sus primeros ítems.
                                    const bloqueDe = (id) => {
                                      if (String(id).startsWith("__sep__")) return "";
                                      const a = artById.get(String(id));
                                      return ((a?.[campoBloque]) || "Otros").toString();
                                    };
                                    const ordenBloques = [];
                                    const buckets = new Map();
                                    let ultimoBloque = null; // los __sep__ heredan el bloque del item anterior
                                    for (const id of orden) {
                                      let b = bloqueDe(id);
                                      if (String(id).startsWith("__sep__")) {
                                        b = ultimoBloque != null ? ultimoBloque : b;
                                      } else {
                                        ultimoBloque = b;
                                      }
                                      if (!buckets.has(b)) { buckets.set(b, []); ordenBloques.push(b); }
                                      buckets.get(b).push(id);
                                    }
                                    // Orden de rubros PERSISTIDO: si la sección tiene ordenRubros guardado,
                                    // lo respetamos (así sacar un ítem no reorganiza los bloques). Los rubros
                                    // presentes pero no listados (nuevos) van al final en su orden de aparición.
                                    const guardado = Array.isArray(sec.ordenRubros) ? sec.ordenRubros : null;
                                    const bloquesOrdenados = guardado
                                      ? [
                                        ...guardado.filter((b) => buckets.has(b)),
                                        ...ordenBloques.filter((b) => !guardado.includes(b)),
                                      ]
                                      : ordenBloques;
                                    orden = bloquesOrdenados.flatMap((b) => buckets.get(b));
                                  }
                                  let bloqueAnterior = null; // para emitir encabezado al cambiar
                                  let jerarquiaAnterior = { etiqueta: null };
                                  return orden.map((artId, itemPos) => {
                                    // Separador
                                    if (String(artId).startsWith("__sep__")) {
                                      return (
                                        <div key={artId}
                                          draggable
                                          onDragStart={(e) => { e.stopPropagation(); dragRef.current = { tipo: "item", secId: sid, artId }; e.dataTransfer.effectAllowed = "move"; }}
                                          onDragOver={(e) => { if (dragRef.current?.tipo === "item" || dragRef.current?.tipo === "pool-item") { e.preventDefault(); e.stopPropagation(); } }}
                                          onDrop={(e) => { const t = dragRef.current?.tipo; if (t === "item" || t === "pool-item") { e.preventDefault(); e.stopPropagation(); onDropItem(sid, artId); } }}
                                          title="Arrastrá para mover la línea"
                                          style={{ position: "relative", padding: "4px 0", cursor: "grab" }}>
                                          <div style={{ borderTop: `2px ${diseno.line} ${diseno.ink}`, margin: "3px 0" }} />
                                          <button onClick={(e) => { e.stopPropagation(); quitarItem(sid, artId); }}
                                            title="Quitar separador"
                                            style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", border: "none", background: "#fff", color: "#ccc", cursor: "pointer", fontSize: 11, lineHeight: 1, padding: "0 2px" }}
                                            onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                                            onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>✕</button>
                                        </div>
                                      );
                                    }
                                    const a = artById.get(String(artId));
                                    if (!a) return null;
                                    const descActual = descripciones[String(artId)] || "";
                                    // Vinculación sin descripción escrita: abajo van los nombres de sus artículos
                                    // (artById ya los arma; antes solo se mostraba lo escrito a mano, 27/11/2026).
                                    const descMostrar = descActual || (a.esGrupoVinculado ? (a.descripcion || "") : "");
                                    const editando = editDesc === String(artId);
                                    // Nivel que el bloque no muestra: va inline junto al título del bloque ("RUBRO - subrubro").
                                    const rubItem = clean(a.rubro);
                                    const subItem = clean(a.sub);
                                    const subBloque = campoBloque === "rubro" ? subItem : campoBloque === "sub" ? rubItem : "";
                                    let encabezadoBloque = null;
                                    if (campoBloque && !String(artId).startsWith("__sep__")) {
                                      const bloqueActual = ((a?.[campoBloque]) || "Otros").toString();
                                      if (bloqueActual !== bloqueAnterior) {
                                        bloqueAnterior = bloqueActual;
                                        const rubroDeEste = bloqueActual;
                                        // Artículos reales que componen este bloque (los que van a recibir la acción).
                                        const idsDelBloque = (sec.itemIds || [])
                                          .filter((x) => !String(x).startsWith("__sep__"))
                                          .filter((x) => ((artById.get(String(x))?.[campoBloque]) || "Otros").toString() === rubroDeEste)
                                          .map(Number)
                                          .filter(Number.isFinite);
                                        // Si esta sección ES una agrupación real, la resolvemos para que
                                        // "Mover a…" y "Crear agrupación" sepan de dónde salen los artículos.
                                        const origenSec = sec.origen ?? sec.titulo;
                                        const agrupDeSeccion = sec.tipo === "agrupacion"
                                          ? ((agrupaciones || []).find((g) => String(g?.nombre ?? g?.name ?? "") === String(origenSec)) || null)
                                          : null;
                                        // Convención invertida de la carta: campoBloque "rubro" = subrubro DB,
                                        // campoBloque "sub" = categoria DB. Es lo que decide a qué endpoint pega
                                        // "Editar nombre" (subrubros vs rubros).
                                        const treeModeBloque = campoBloque === "sub" ? "sr-first" : "cat-first";
                                        encabezadoBloque = (
                                          <div
                                            draggable
                                            onDragStart={(e) => { e.stopPropagation(); dragRef.current = { tipo: "bloque", secId: sid, rubro: rubroDeEste, campoBloque }; e.dataTransfer.effectAllowed = "move"; }}
                                            onDragOver={(e) => { if (dragRef.current?.tipo === "bloque" && dragRef.current?.secId === sid) { e.preventDefault(); e.stopPropagation(); } }}
                                            onDrop={(e) => {
                                              if (dragRef.current?.tipo === "bloque" && dragRef.current?.secId === sid) {
                                                e.preventDefault(); e.stopPropagation();
                                                const desde = dragRef.current.rubro;
                                                moverBloque(sid, campoBloque, desde, rubroDeEste,
                                                  (id) => ((artById.get(String(id))?.[campoBloque]) || "Otros").toString());
                                                dragRef.current = null;
                                              }
                                            }}
                                            title="Arrastrá para reordenarlo en la agrupación, o soltalo en otra columna para que quede como sección propia"
                                            style={{
                                              display: "flex", alignItems: "center", justifyContent: "space-between",
                                              fontFamily: "inherit", fontWeight: 700, fontSize: "0.82em",
                                              color: neg.accent || accent, textTransform: "uppercase",
                                              letterSpacing: "0.04em", opacity: 0.85,
                                              margin: "8px 0 2px", paddingBottom: 2, cursor: "grab",
                                              borderBottom: `1px dotted ${(neg.accent || accent)}55`,
                                            }}>
                                            <span>{bloqueActual}{subBloque ? <span style={{ opacity: 0.75, fontWeight: 600 }}> - {subBloque}</span> : null}</span>
                                            <span style={{ display: "inline-flex", alignItems: "center", gap: 2, flexShrink: 0, cursor: "default" }}
                                              draggable={false}
                                              onMouseDown={(e) => e.stopPropagation()}
                                              onClick={(e) => e.stopPropagation()}
                                              onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                                              {/* Orden dentro de este rubro: mismo criterio y estilo que el
                                                  $↑ / A↑ de la sección, pero solo para sus artículos. */}
                                              {[["precio", "$", ordenPrecioDir, setOrdenPrecioDir], ["nombre", "A", ordenNombreDir, setOrdenNombreDir]].map(([crit, signo, dirs, setDirs]) => {
                                                const clave = `${sid}|${rubroDeEste}`;
                                                const asc = dirs[clave] === "asc";
                                                return (
                                                  <button key={crit}
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      const dir = asc ? "desc" : "asc";
                                                      setDirs((p) => ({ ...p, [clave]: dir }));
                                                      ordenarBloque(sid, (id) => ((artById.get(String(id))?.[campoBloque]) || "Otros").toString() === rubroDeEste, crit, dir);
                                                    }}
                                                    onMouseDown={(e) => e.stopPropagation()}
                                                    title={`Ordenar "${bloqueActual}" por ${crit} (próximo clic: ${crit === "precio" ? (asc ? "descendente" : "ascendente") : (asc ? "Z→A" : "A→Z")}) — no se ve al exportar`}
                                                    style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 11, lineHeight: 1, padding: "0 3px", fontWeight: 700, textTransform: "none" }}
                                                    onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                                    onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>
                                                    {signo}{asc ? "↓" : "↑"}
                                                  </button>
                                                );
                                              })}
                                              {activeBizId && (
                                                <SubrubroAccionesMenu
                                                  subrubro={rubroDeEste}
                                                  articuloIds={idsDelBloque}
                                                  agrupaciones={agrupaciones}
                                                  agrupacionSeleccionada={agrupDeSeccion}
                                                  todoGroupId={todoGroupId}
                                                  isTodo={!agrupDeSeccion && !!todoGroupId}
                                                  treeMode={treeModeBloque}
                                                  businessId={activeBizId}
                                                  rootBizId={rootBizId}
                                                  onMutateGroups={onMutateGroups}
                                                  onGroupCreated={onGroupCreated}
                                                  onRefetch={onAccionRefetch}
                                                  onAfterMutation={() => {
                                                    window.dispatchEvent(new CustomEvent('articulos:updated'));
                                                    onAccionRecargarCategorias?.();
                                                  }}
                                                  notify={() => { }}
                                                  accionesOcultas={sec.tipo === "agrupacion"
                                                    ? ['quitarDeAgrupacion']
                                                    : ['quitarDeAgrupacion', 'moverA', 'crearAgrupacion']}
                                                />
                                              )}
                                              <button
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  quitarBloque(sid, campoBloque, rubroDeEste,
                                                    (id) => ((artById.get(String(id))?.[campoBloque]) || "Otros").toString());
                                                }}
                                                title={`Quitar todo el rubro "${bloqueActual}" de la carta`}
                                                onMouseDown={(e) => e.stopPropagation()}
                                                style={{ marginLeft: 4, border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0, verticalAlign: "middle" }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                                                onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>✕</button>
                                            </span>
                                          </div>
                                        );
                                      }
                                    }
                                    // Subencabezado "rubro - subrubro" (como en la tabla). Si el bloque ya muestra
                                    // uno de los dos niveles, se omite ese para no repetirlo.
                                    const etiqueta = campoBloque ? "" : [rubItem, subItem].filter(Boolean).join(" - ");
                                    const cambioEtiqueta = etiqueta !== jerarquiaAnterior.etiqueta;
                                    jerarquiaAnterior = { etiqueta };
                                    const encabezadoJerarquia = (etiqueta && cambioEtiqueta && !String(artId).startsWith("__sep__")) ? (
                                      <div style={{ margin: "8px 0 4px", paddingBottom: 2, fontSize: "0.82em", fontWeight: 700, color: neg.accent || accent, borderBottom: `1px dotted ${(neg.accent || accent)}55` }}>
                                        {etiqueta}
                                      </div>
                                    ) : null;
                                    return (
                                      <React.Fragment key={artId}>
                                        {encabezadoBloque}
                                        {encabezadoJerarquia}
                                        <div>
                                          <div
                                            draggable={!vincularMode}
                                            onDragStart={(e) => { e.stopPropagation(); dragRef.current = { tipo: "item", secId: sid, artId }; e.dataTransfer.effectAllowed = "move"; }}
                                            onDragOver={(e) => { if (dragRef.current?.tipo === "item" || dragRef.current?.tipo === "pool-item") { e.preventDefault(); e.stopPropagation(); } }}
                                            onDrop={(e) => { const t = dragRef.current?.tipo; if (t === "item" || t === "pool-item") { e.preventDefault(); e.stopPropagation(); onDropItem(sid, artId); } }}
                                            onClick={() => { if (vincularMode && !String(artId).startsWith("__grupo__")) toggleVincularSel(sid, artId); }}
                                            className="it"
                                            style={{ cursor: vincularMode ? "pointer" : "grab", position: "relative", paddingRight: 108 }}
                                            title={vincularMode ? "Clic para tildar/destildar" : "Arrastrá para reordenar"}>
                                            {vincularMode && !String(artId).startsWith("__grupo__") && (
                                              <input type="checkbox" readOnly checked={vincularSel.some((s) => s.artId === artId)}
                                                style={{ marginRight: 8, cursor: "pointer" }} />
                                            )}
                                            {a.esGrupoVinculado && !a.nombre && !editando ? (
                                              // Vinculación recién creada: el título se escribe acá mismo (antes quedaba solo el 🔗).
                                              <span className="nm" style={{ display: "inline-flex", alignItems: "center", gap: 4, flex: "0 1 auto" }}
                                                onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                                                🔗
                                                <input
                                                  key={`titulo-${artId}`}
                                                  draggable={false}
                                                  onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                                                  placeholder="Título de la vinculación…"
                                                  onBlur={(e) => { const t = e.target.value.trim(); if (t) renombrarEnCarta(a.id, t); }}
                                                  onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                                                  style={{ font: "inherit", width: 190, maxWidth: "100%", color: "inherit", border: "1px dashed #d8d3ca", borderRadius: 5, padding: "1px 6px", background: "#fffdf8" }} />
                                              </span>
                                            ) : (
                                              <span className="nm">{a.esGrupoVinculado ? "🔗 " : ""}{a.nombre}</span>
                                            )}
                                            <span className="dots" />
                                            <span className="pr">{a.precio != null && a.precio !== "" ? "$" + Number(a.precio).toLocaleString("es-AR") : ""}</span>
                                            {/* Siempre visibles (como antes) — el corte del precio no era por
                                                mostrarse siempre sino porque el espacio reservado (90px) era más
                                                chico que lo que en verdad ocupan estos botones. Ya con 130px alcanza. */}
                                            <span style={{ position: "absolute", right: 2, top: "50%", transform: "translateY(-50%)", display: "flex", gap: 8, alignItems: "center", background: diseno.bg || "#fff", paddingLeft: 4, cursor: "default" }} onMouseDown={(e) => e.stopPropagation()}>
                                              {a.esGrupoVinculado && (
                                                <button onClick={(e) => { e.stopPropagation(); const gid = String(artId).replace("__grupo__", ""); setGruposAbiertos((o) => ({ ...o, [gid]: !o[gid] })); }}
                                                  title="Ver y editar los artículos de esta vinculación (solo en la carta)"
                                                  style={{ border: "none", background: "none", color: gruposAbiertos[String(artId).replace("__grupo__", "")] ? accent : "#ccc", cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0 }}>⛓</button>
                                              )}
                                              <button onClick={(e) => { e.stopPropagation(); insertarSeparador(sid, artId); }}
                                                title="Agregar línea divisoria debajo de este artículo"
                                                style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0 }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                                onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>―</button>
                                              <button onClick={(e) => { e.stopPropagation(); setEditDesc(editando ? null : String(artId)); }}
                                                title={descActual ? "Editar descripción" : "Agregar descripción"}
                                                style={{ border: "none", background: "none", color: descActual ? accent : "#ccc", cursor: "pointer", fontSize: 12, lineHeight: 1, padding: 0 }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = accent}
                                                onMouseLeave={(e) => e.currentTarget.style.color = descActual ? accent : "#ccc"}>✎</button>
                                              <button onClick={(e) => { e.stopPropagation(); quitarItem(sid, artId); }}
                                                title="Quitar de la carta (solo del menú, no afecta gestión)"
                                                style={{ border: "none", background: "none", color: "#ccc", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: 0 }}
                                                onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                                                onMouseLeave={(e) => e.currentTarget.style.color = "#ccc"}>✕</button>
                                              {/* Menú de acciones REALES (mover, discontinuar, vincular): reusa
                                                  ArticuloAccionesMenu. Resuelve la agrupación real del artículo
                                                  (en la carta no hay "agrupación seleccionada" global). */}
                                              {activeBizId && !String(artId).startsWith("__grupo__") && (() => {
                                                // Agrupación real de ESTE artículo (lookup precalculado, ver grupoPorArticuloId)
                                                const grupoDelArt = grupoPorArticuloId.get(Number(a.id)) || null;
                                                const estaEnTodo = !grupoDelArt;
                                                const agrupSel = grupoDelArt
                                                  ? { id: Number(grupoDelArt.id), nombre: grupoDelArt.nombre ?? grupoDelArt.name ?? '' }
                                                  : (todoGroupId ? { id: Number(todoGroupId), nombre: 'TODO' } : null);
                                                return (
                                                  <span onClick={(e) => e.stopPropagation()} style={{ display: "inline-flex" }}>
                                                    <ArticuloAccionesMenu
                                                      articulo={{
                                                        id: a.id,
                                                        nombre: a.nombre,
                                                        precio: a.precio,
                                                        // convención invertida: carta.rubro = subrubro real; carta.sub = categoria real
                                                        subrubro: a.rubro,
                                                        categoria: a.sub,
                                                      }}
                                                      agrupaciones={agrupaciones}
                                                      agrupacionSeleccionada={agrupSel}
                                                      rubrosDisponibles={rubrosDisponiblesCarta}
                                                      businessId={activeBizId}
                                                      rootBizId={rootBizId}
                                                      onMutateGroups={onMutateGroups}
                                                      onGroupCreated={onGroupCreated}
                                                      onDiscontinuadoChange={onDiscontinuadoChange}
                                                      onRefetch={onAccionRefetch}
                                                      todoGroupId={todoGroupId}
                                                      isTodo={estaEnTodo}
                                                      accionesOcultas={['crearPromo', 'quitarDeAgrupacion']}
                                                      onAfterMutation={() => {
                                                        window.dispatchEvent(new CustomEvent('articulos:updated'));
                                                        // Refresca agrupaciones (para discontinuar/mover-agrup) Y
                                                        // categorias (para mover-rubro): la carta deriva el rubro
                                                        // de categorias, que la tabla no puede refrescar aquí.
                                                        onAccionRecargarCategorias?.();
                                                      }}
                                                      notify={() => { }}
                                                    />
                                                  </span>
                                                );
                                              })()}
                                            </span>
                                          </div>
                                          {/* descripción: editable si está en modo edición, sino se muestra si existe */}
                                          {editando ? (
                                            <div
                                              style={{ display: "flex", flexDirection: "column", gap: 4, margin: "2px 0 6px" }}
                                              onBlur={(e) => {
                                                // Cierra el bloque SOLO si el foco se va afuera de los 2 inputs
                                                // (Tab/click entre nombre y descripción no debe cerrarlo — antes
                                                // solo el blur de descripción cerraba, así que si el foco se iba
                                                // directo desde nombre hacia afuera, el bloque quedaba abierto).
                                                if (!e.currentTarget.contains(e.relatedTarget)) setEditDesc(null);
                                              }}
                                            >
                                              <input
                                                key={`nombre-${artId}`}
                                                autoFocus
                                                defaultValue={a.nombre}
                                                onBlur={(e) => {
                                                  const nuevo = e.target.value.trim();
                                                  if (nuevo && nuevo !== a.nombre) renombrarEnCarta(a.id, nuevo);
                                                }}
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter") e.target.blur();
                                                  if (e.key === "Escape") { e.target.value = a.nombre; e.target.blur(); }
                                                }}
                                                placeholder={a.esGrupoVinculado ? "Título de la vinculación…" : "Nombre del artículo…"}
                                                title={a.esGrupoVinculado ? "Título de la vinculación (solo en la carta)" : "Renombra el artículo (afecta la tabla; protege el nombre de MaxiRest)"}
                                                style={{ width: "100%", fontSize: 13, fontWeight: 600, color: "#2a2320", border: "1px solid #d8d3ca", borderRadius: 5, padding: "3px 6px", boxSizing: "border-box" }}
                                              />
                                              <input
                                                key={`desc-${artId}`}
                                                // No controlado: antes cada tecla guardaba en `descripciones` (estado
                                                // pesado que dispara el autosave + re-render de toda la hoja) — con
                                                // menús/hojas grandes eso se sentía lento y a veces se colgaba.
                                                // Ahora se guarda solo al salir del campo.
                                                defaultValue={descActual}
                                                onBlur={(e) => setDescripciones((d) => ({ ...d, [String(artId)]: e.target.value }))}
                                                onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); }}
                                                placeholder={a.esGrupoVinculado ? (a.descripcion || "Descripción…") : "Descripción / ingredientes…"}
                                                style={{ width: "100%", fontSize: 12, fontStyle: "italic", color: "#555", border: "1px solid #d8d3ca", borderRadius: 5, padding: "3px 6px", boxSizing: "border-box" }}
                                              />
                                            </div>
                                          ) : (descMostrar ? (
                                            <div className="ds" style={{ cursor: "pointer" }} onClick={() => setEditDesc(String(artId))}
                                              title={a.esGrupoVinculado && !descActual ? "Artículos de la vinculación · clic para escribir otra descripción" : undefined}>{descMostrar}</div>
                                          ) : null)}
                                        </div>
                                        {a.esGrupoVinculado && gruposAbiertos[String(artId).replace("__grupo__", "")] && (() => {
                                          const gid = String(artId).replace("__grupo__", "");
                                          const g = (maqueta.gruposVinculados || {})[gid];
                                          if (!g) return null;
                                          const excl = (g.excluidos || []).map(String);
                                          return (
                                            <div style={{ margin: "2px 0 8px 14px", padding: "6px 8px", background: "#faf9f7", border: "1px dashed #d8d3ca", borderRadius: 6 }}>
                                              {(g.memberIds || []).map((mid) => {
                                                const art = artByIdBase.get(String(mid));
                                                const agrupado = !excl.includes(String(mid));
                                                return (
                                                  <label key={mid} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, padding: "2px 0", cursor: "pointer" }}>
                                                    <input type="checkbox" checked={agrupado}
                                                      onChange={() => {
                                                        const nuevos = agrupado ? [...excl, String(mid)] : excl.filter((x) => x !== String(mid));
                                                        setMaqueta((m) => sincronizarExcluidos(m, gid, nuevos));
                                                      }} />
                                                    {art?.nombre || mid}
                                                  </label>
                                                );
                                              })}
                                              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                                                <button onClick={() => setMaqueta((m) => sincronizarExcluidos(m, gid, (g.memberIds || []).map(String)))}
                                                  style={{ border: `1px solid ${accent}`, borderRadius: 6, padding: "3px 8px", fontSize: 11.5, fontWeight: 700, background: "#fff", color: accent, cursor: "pointer" }}>Desvincular en la carta</button>
                                                <button onClick={() => setMaqueta((m) => sincronizarExcluidos(m, gid, []))}
                                                  style={{ border: `1px solid ${accent}`, borderRadius: 6, padding: "3px 8px", fontSize: 11.5, fontWeight: 700, background: accent, color: "#fff", cursor: "pointer" }}>Volver a agrupar</button>
                                              </div>
                                              <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 4 }}>Esto solo cambia la carta. La vinculación de la tabla no se modifica.</div>
                                            </div>
                                          );
                                        })()}
                                      </React.Fragment>
                                    );
                                  });
                                })()}
                              </div>
                            );
                          })}
                          {(!colSecIds || colSecIds.length === 0) && (
                            <div style={{ color: "#ccc", fontSize: 12, textAlign: "center", padding: "20px 0" }}>
                              Soltá secciones acá
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Pie de página: hermano de la fila de columnas, no adentro de la
                      última — así queda centrado respecto de TODA la hoja (igual que
                      en el PDF exportado), no solo del ancho de la última columna. */}
                  <div className="cart" dangerouslySetInnerHTML={{ __html: footerHtml(neg) }} />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>


      {/* Popup: mover o duplicar un ítem arrastrado a otra hoja */}
      {pendingMoveDrop && (() => {
        const artNombre = artById.get(String(pendingMoveDrop.artId))?.nombre || "este producto";
        const destSec = maqueta.secciones[pendingMoveDrop.destSecId];
        const destNombre = destSec?.titulo || "la otra hoja";
        return (
          <div onClick={() => setPendingMoveDrop(null)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "grid", placeItems: "center", zIndex: 1000 }}>
            <div onClick={(e) => e.stopPropagation()}
              style={{ background: "#fff", borderRadius: 14, padding: 24, width: "min(380px, 92vw)", display: "flex", flexDirection: "column", gap: 14 }}>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>¿Mover o duplicar?</h3>
              <div style={{ fontSize: 13, color: "#555", lineHeight: 1.5 }}>
                Estás llevando <b>{artNombre}</b> a otra hoja, en <b>{destNombre}</b>. ¿Lo movés (sale de donde estaba) o lo duplicás (queda en las dos)?
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
                <button onClick={() => setPendingMoveDrop(null)}
                  style={{ border: "none", background: "none", color: "#999", fontSize: 13, fontWeight: 600, cursor: "pointer", padding: "8px 12px" }}>Cancelar</button>
                <button onClick={() => {
                  const { origSecId, destSecId, artId, destArtId } = pendingMoveDrop;
                  moverItemEntreSecciones(origSecId, destSecId, artId, destArtId, true);
                  setPendingMoveDrop(null);
                }}
                  style={{ border: `1px solid ${accent}`, borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", background: "#fff", color: accent }}>
                  Duplicar
                </button>
                <button onClick={() => {
                  const { origSecId, destSecId, artId, destArtId } = pendingMoveDrop;
                  moverItemEntreSecciones(origSecId, destSecId, artId, destArtId, false);
                  const destSec = maqueta.secciones[destSecId];
                  moverArticuloRubroReal(artId, destSec?.origen ?? destSec?.titulo, destSec?.tipo);
                  setPendingMoveDrop(null);
                }}
                  style={{ border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 800, cursor: "pointer", background: accent, color: "#fff" }}>
                  Mover
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}