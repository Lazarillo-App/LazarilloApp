/* eslint-disable no-empty */
// src/componentes/BusinessCreateModal.jsx
//
// «Nuevo local» (Diego 15/12/2026: un solo modal con el Asistente de alta).
// Los datos del local (buscar en Google · Datos · Estilos · Redes) son el MISMO componente del alta
// (DatosNegocio, en asistente/AsistenteOnboarding.jsx): acá solo se suman Sucursal y Provincia.
// Después de crear el local, el último paso es «Tu sistema de cobro» con cualquier POS
// (ConexionesTab soloPos), ya no solo MaxiRest.
import React, { Suspense, useEffect, useRef, useState } from "react";
import { BusinessesAPI } from "@/servicios/apiBusinesses";
import { BranchesAPI } from "@/servicios/apiBranches";
import { useBizTheme } from "../tema/ThemeProviderNegocio";
import ConexionesTab from "@/componentes/configuracion/ConexionesTab";

// El alta es pesada (lee Excel/PDF): se baja recién cuando se abre el modal.
const DatosNegocio = React.lazy(() =>
  import("./asistente/AsistenteOnboarding").then((m) => ({ default: m.DatosNegocio }))
);

// Provincias para los feriados (mismas claves que services/feriadosService.js del back)
const ZONAS_FERIADOS = [
  ['AR-B', 'Provincia de Buenos Aires'], ['AR-C', 'Ciudad de Buenos Aires'], ['AR-X', 'Córdoba'], ['AR-S', 'Santa Fe'],
  ['AR-M', 'Mendoza'], ['AR-T', 'Tucumán'], ['AR-A', 'Salta'], ['AR-Q', 'Neuquén'], ['AR-U', 'Chubut'], ['AR-E', 'Entre Ríos'],
  ['AR-H', 'Chaco'], ['AR-N', 'Misiones'], ['AR-W', 'Corrientes'], ['AR-G', 'Santiago del Estero'], ['AR-J', 'San Juan'],
  ['AR-D', 'San Luis'], ['AR-F', 'La Rioja'], ['AR-K', 'Catamarca'], ['AR-Y', 'Jujuy'], ['AR-P', 'Formosa'],
  ['AR-L', 'La Pampa'], ['AR-R', 'Río Negro'], ['AR-Z', 'Santa Cruz'], ['AR-V', 'Tierra del Fuego'],
];

// Mismo aspecto que los campos del alta (WField).
const LBL = { fontWeight: 600, color: "#12111F", fontSize: 13.5, margin: "0 0 6px", display: "block" };
const INP = { width: "100%", border: "1px solid rgba(21,33,62,.12)", borderRadius: 10, padding: "10px 13px", fontSize: 14, color: "#15213E", background: "#F2F4F7", fontFamily: "inherit", boxSizing: "border-box" };
const AYUDA = { fontSize: 12, color: "#66707E", marginTop: 5, lineHeight: 1.45 };

// Cualquier imagen (data URL) → PNG de hasta 800 px, con el canvas del navegador.
const aPng = (src) => new Promise((ok, no) => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 800 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round((img.naturalWidth || 1) * k));
    c.height = Math.max(1, Math.round((img.naturalHeight || 1) * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => (b ? ok(b) : no(new Error("png"))), "image/png");
  };
  img.onerror = () => no(new Error("imagen_ilegible"));
  img.src = src;
});

const brandingToPalette = (br) => ({
  name: "Custom",
  primary: br.primary,
  secondary: br.secondary,
  bg: br.background,
  surface: "#ffffff",
  border: "#e5e7eb",
  fg: br.fg || br.primary || "#15213E",
  font: br.font,
  logo_url: br.logo_url || null,
});

export default function BusinessCreateModal({ open, onClose, onCreateComplete }) {
  const { setPaletteForBiz } = useBizTheme?.() || { setPaletteForBiz: () => { } };
  const [creado, setCreado] = useState(null);     // negocio ya creado → paso «Tu sistema de cobro»
  const [creando, setCreando] = useState(false);
  const [err, setErr] = useState("");
  // Sucursal obligatoria (Diego 10/11/2026). Arranca con la ciudad del local (como en el alta)
  // hasta que el usuario la escribe.
  const [sucursal, setSucursal] = useState(null);  // null = todavía sigue a la ciudad
  const [zonaFeriados, setZonaFeriados] = useState("");
  const [abierta, setAbierta] = useState(0);      // remonta el formulario en cada apertura
  const [avisoLogo, setAvisoLogo] = useState("");  // el logo no se pudo guardar: se avisa, no se pierde en silencio
  const avisado = useRef(false);

  useEffect(() => {
    if (open) { setAbierta((n) => n + 1); return; }
    setCreado(null); setCreando(false); setErr(""); setAvisoLogo(""); setSucursal(null); setZonaFeriados(""); avisado.current = false;
  }, [open]);

  const sucursalDe = (d) => (sucursal ?? d?.ciudad ?? "").trim();

  const terminar = () => {
    if (creado && !avisado.current) { avisado.current = true; onCreateComplete?.(creado); }
    onClose?.();
  };
  const cerrar = () => { if (creando) return; terminar(); };

  const crear = async (d) => {
    setErr(""); setCreando(true);
    try {
      const logoEsUrl = typeof d.logo === "string" && /^https?:\/\//i.test(d.logo);
      const branding = {
        primary: d.colores?.primary, secondary: d.colores?.secondary, background: d.colores?.background,
        font: d.fuente || undefined, ...(logoEsUrl ? { logo_url: d.logo } : {}),
      };
      const calle = (d.calle || "").trim(), numero = (d.numero || "").trim();
      const payload = {
        name: (d.nombre || "").trim(),
        branding,
        contact: { phone: d.telefono || "", web: d.web || "" },
        // street/number como el alta; line1 para las pantallas que muestran la dirección en una línea.
        address: { line1: [calle, numero].filter(Boolean).join(" "), street: calle, number: numero, city: d.ciudad || "" },
        social: { instagram: d.instagram || "", facebook: d.facebook || "", tiktok: d.tiktok || "", website: d.web || "" },
        perfil: {
          descripcion: d.descripcion || "",
          horarios: (d.horarios || []).filter((h) => h.dias?.length && h.abre && h.cierra),
          canales: d.canales || {},
          sirve: d.sirve || {},
          fotos: (d.fotos || []).filter((u) => /^https?:/.test(u)),
          portada: /^https?:/.test(d.portada || "") ? d.portada : "",
          google: d.google || null,
        },
        zonaFeriados: zonaFeriados || null,
      };
      const resp = await BusinessesAPI.create(payload);
      const biz = resp?.business ?? resp;
      if (!biz?.id) throw new Error("No se pudo crear el local.");
      // La sucursal principal con su nombre (no con el del negocio).
      await BranchesAPI.updateMain(biz.id, { name: sucursalDe(d) });
      if ((d.descripcion || "").trim()) {
        try { await BusinessesAPI.update(biz.id, { description: d.descripcion.trim() }); } catch { }
      }
      let logoFinal = logoEsUrl ? d.logo : null;
      if (d.logo && !logoEsUrl && d.logo.startsWith("data:")) {
        try {
          // Siempre PNG: un logo copiado de Google puede venir en AVIF/WEBP y el servidor lo rechaza.
          const blob = await aPng(d.logo);
          const up = await BusinessesAPI.uploadLogo(biz.id, new File([blob], "logo.png", { type: "image/png" }));
          logoFinal = up?.url || up?.logo_url || up?.secure_url || null;
          if (!logoFinal) throw new Error("sin_url");
        } catch (e) {
          console.warn("[nuevo local] no se pudo subir el logo:", e?.message);
          setAvisoLogo("No se pudo guardar el logo. Cargalo desde Configuración › Editar del local.");
        }
      }
      const full = { ...biz, props: { ...(biz.props || {}), branding: { ...branding, logo_url: logoFinal } } };

      // Queda como negocio activo, con su tema.
      localStorage.setItem("activeBusinessId", String(biz.id));
      try {
        const palette = brandingToPalette(full.props.branding);
        setPaletteForBiz(palette, { persist: true, biz: biz.id });
        localStorage.setItem("bizTheme:current", JSON.stringify(palette));
      } catch { }
      window.dispatchEvent(new CustomEvent("business:created", { detail: { id: biz.id } }));
      window.dispatchEvent(new CustomEvent("business:switched", { detail: { id: biz.id } }));
      setCreado(full);
    } catch (e) {
      setErr(String(e?.message || "") || "No se pudo crear el local. Probá de nuevo.");
      throw e;
    } finally { setCreando(false); }
  };

  if (!open) return null;
  const color = creado?.props?.branding?.primary || "#5BC2EA";

  return (
    <div className="nl-overlay" onClick={cerrar}>
      <div className="nl-modal" onClick={(e) => e.stopPropagation()}>
        <div className="nl-header">
          <h3>{creado ? `${creado.name} · Tu sistema de cobro` : "Nuevo local"}</h3>
          <button type="button" className="nl-x" onClick={cerrar} aria-label="Cerrar">×</button>
        </div>
        <div className="nl-body">
          {!creado ? (
            <Suspense fallback={<div className="nl-cargando">Cargando…</div>}>
              <DatosNegocio
                key={abierta}
                enModal
                creando={creando}
                errCrear={err}
                textoFinal="Crear local →"
                onCancelar={cerrar}
                onDone={crear}
                datosOk={(d) => sucursalDe(d).length > 0}
                extraDatos={(d) => (
                  <div className="nl-extra">
                    <div>
                      <label style={LBL} htmlFor="nl-sucursal">Sucursal *</label>
                      <input id="nl-sucursal" style={INP} value={sucursal ?? d.ciudad ?? ""} placeholder="Ej.: Ramos Mejía"
                        onChange={(e) => setSucursal(e.target.value)} />
                      <div style={AYUDA}>Generalmente es el nombre de la zona. Si no la cambiás, va la ciudad.</div>
                    </div>
                    <div>
                      <label style={LBL} htmlFor="nl-zona">Provincia</label>
                      <select id="nl-zona" style={INP} value={zonaFeriados} onChange={(e) => setZonaFeriados(e.target.value)}>
                        <option value="">Elegí la provincia…</option>
                        {ZONAS_FERIADOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                      </select>
                      <div style={AYUDA}>Con la provincia se cargan solos sus feriados (cronogramas y proyección de ventas). Sin provincia, solo los nacionales.</div>
                    </div>
                  </div>
                )}
              />
            </Suspense>
          ) : (
            <div>
              {avisoLogo && <p className="nl-aviso">{avisoLogo}</p>}
              <p className="nl-ok">✓ Local creado. Contanos con qué sistema cobra para traer sus ventas y artículos solos. Si no lo tenés a mano, lo conectás después desde <b>Configuración › Conexiones</b>.</p>
              <ConexionesTab businessId={creado.id} themeColor={color} soloPos />
            </div>
          )}
        </div>
        {creado && (
          <div className="nl-footer">
            <button type="button" className="nl-btn ghost" onClick={terminar}>Lo conecto después</button>
            <button type="button" className="nl-btn" style={{ background: color }} onClick={terminar}>Listo →</button>
          </div>
        )}
        <style>{`
          .nl-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);display:grid;place-items:center;z-index:10000}
          /* Mientras el modal está abierto, los desplegables de MUI (selector de POS) van por encima de él */
          .MuiPopover-root,.MuiMenu-root,.MuiAutocomplete-popper{z-index:10001 !important}
          .nl-modal{width:min(880px,96vw);max-height:92vh;background:#fff;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.25)}
          .nl-header{height:56px;flex:none;display:grid;place-items:center;border-bottom:1px solid #e5e7eb;position:relative;padding:0 56px}
          .nl-header h3{margin:0;font-size:1.05rem;font-weight:800;color:#15213E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
          .nl-x{position:absolute;right:10px;top:6px;width:44px;height:44px;border:0;background:none;font-size:26px;line-height:1;color:#64748b;cursor:pointer;border-radius:10px}
          .nl-x:hover{background:#f1f5f9}
          .nl-body{padding:16px;overflow-y:auto;flex:1}
          .nl-cargando{padding:60px 0;text-align:center;color:#64748b}
          .nl-extra{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
          .nl-aviso{margin:0 0 10px;font-size:13.5px;color:#b45309;line-height:1.5}
          .nl-ok{margin:0 0 14px;font-size:14px;color:#15803d;line-height:1.5}
          .nl-footer{flex:none;display:flex;gap:10px;justify-content:flex-end;padding:12px 16px 16px;border-top:1px solid #eef2f7}
          .nl-btn{height:44px;padding:0 18px;border:0;border-radius:10px;font-weight:700;font-size:14px;color:#fff;cursor:pointer;font-family:inherit}
          .nl-btn.ghost{background:#fff;color:#334155;border:1px solid #e2e8f0}
          @media (max-width:600px){
            .nl-overlay{place-items:stretch}
            .nl-modal{width:100vw;max-height:none;height:100%;border-radius:0}
            .nl-body{padding:10px}
            .nl-extra{grid-template-columns:1fr}
          }
        `}</style>
      </div>
    </div>
  );
}
