// src/componentes/etiquetas/useEtiquetas.js — formato de etiquetas del negocio y su logo.
import { useCallback, useEffect, useState } from 'react';
import { useBusiness } from '@/context/BusinessContext';
import { CONFIG_INICIAL, EtiquetasAPI } from './formatos';

/** Logo del negocio activo (para las etiquetas con logo). */
export function useLogoNegocio() {
  const { active } = useBusiness() || {};
  return active?.props?.branding?.logo_url || active?.branding?.logo_url || null;
}

/** Formato del negocio: { cfg, puede, recargar }. */
export function useFormatoEtiquetas(businessId) {
  const [cfg, setCfg] = useState(CONFIG_INICIAL);
  const [puede, setPuede] = useState(false);
  const recargar = useCallback(() => {
    if (!businessId) return;
    EtiquetasAPI.config(businessId).then((r) => { setCfg(r?.config || CONFIG_INICIAL); setPuede(!!r?.puede_configurar); }).catch(() => {});
  }, [businessId]);
  useEffect(() => { recargar(); }, [recargar]);
  return { cfg, puede, recargar };
}
