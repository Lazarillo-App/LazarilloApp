// src/componentes/super/SuperLogosHome.jsx
// Panel super › Logos de la home (Diego 07/12/2026): todo negocio que carga su logo entra acá como
// pendiente. Se aprueba u oculta; en producción «Ya lo usan» muestra solo los aprobados (testing,
// todos). El gris lo arma Cloudinary: si no queda bien (fondo con dibujo, foto), se oculta.
import React, { useEffect, useMemo, useState } from 'react';
import { SuperAPI } from '@/servicios/apiSoporte';
import { showAlert } from '@/servicios/appAlert';
import { T, FT, FB, cargarFuentes } from '@/componentes/ui/temaDiego';
import { ID_FIJO, IDS_LOGOS_FIJOS } from '@/componentes/landing-demos/logos-fijos';
import { LOGO_CB, LOGO_FC, LOGO_CO, LOGO_MG, LOGO_LL } from '@/componentes/landing-logos';
import { LOGO_RE } from '@/componentes/landing-demos/logo-renato';

// El logo fijo que de verdad se ve en la home, por negocio.
const SRC_FIJO = { 'Container Bar': LOGO_CB, 'Container FC': LOGO_FC, Comercio: LOGO_CO, MigaGO: LOGO_MG, 'Llévalo Listo': LOGO_LL, Renato: LOGO_RE };
const FIJO_DE = {};
Object.entries(IDS_LOGOS_FIJOS).forEach(([nm, ids]) => ids.forEach((id) => { FIJO_DE[id] = SRC_FIJO[nm]; }));

const ALTO = 44;
const NAVY = '#12121F'; // fondo de la banda «Ya lo usan» de la landing
const ESTADO = {
  pendiente: { txt: 'Pendiente', color: T.warn },
  aprobado: { txt: 'En la home', color: T.ok },
  oculto: { txt: 'Oculto', color: T.text3 },
};
const boton = (tipo) => ({
  height: ALTO, flex: 1, padding: '0 12px', borderRadius: 10, fontFamily: FB, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', whiteSpace: 'nowrap',
  border: `1px solid ${tipo === 'si' ? T.accent : T.border2}`, background: tipo === 'si' ? T.accent : T.band, color: tipo === 'si' ? T.ink : T.text2,
});
const chip = (activo) => ({
  height: 34, padding: '0 14px', borderRadius: 10, fontFamily: FB, fontWeight: 600, fontSize: 12.5, cursor: 'pointer', whiteSpace: 'nowrap',
  border: `1px solid ${activo ? T.accent : T.border2}`, background: activo ? T.accent : T.band, color: activo ? T.ink : T.text2,
});

export default function SuperLogosHome() {
  useEffect(() => { cargarFuentes(); }, []);
  const [logos, setLogos] = useState(null);
  const [filtro, setFiltro] = useState('pendiente');
  const [nombres, setNombres] = useState({});

  useEffect(() => {
    SuperAPI.landingLogos()
      .then((r) => {
        const l = r?.logos || [];
        setLogos(l);
        if (!l.some((x) => x.estado === 'pendiente' && !ID_FIJO.has(x.id))) setFiltro('todos');
      })
      .catch((e) => { setLogos([]); showAlert(e?.message || 'No se pudieron leer los logos', 'error'); });
  }, []);

  // Lo que se toca se ve al instante y se corrige si el servidor falla.
  const cambiar = async (l, body) => {
    const antes = logos;
    setLogos((ls) => ls.map((x) => (x.id === l.id ? { ...x, ...body } : x)));
    try {
      const r = await SuperAPI.cambiarLandingLogo(l.id, body);
      setLogos((ls) => ls.map((x) => (x.id === l.id ? r.logo : x)));
    } catch (e) {
      setLogos(antes);
      showAlert(e?.message || 'No se pudo guardar', 'error');
    }
  };
  const guardarNombre = (l) => {
    const n = (nombres[l.id] ?? l.nombre).trim();
    if (n && n !== l.nombre) cambiar(l, { nombre: n });
  };

  const cuenta = useMemo(() => {
    const c = { pendiente: 0, aprobado: 0, oculto: 0 };
    (logos || []).forEach((l) => { if (!ID_FIJO.has(l.id)) c[l.estado] += 1; });
    return c;
  }, [logos]);
  const enHome = (logos || []).filter((l) => !l.pausado && (ID_FIJO.has(l.id) ? l.estado !== 'oculto' : l.estado === 'aprobado')).length;
  if (!logos) return <div style={{ fontFamily: FB, color: T.text2 }}>Cargando…</div>;

  const lista = logos.filter((l) => {
    if (filtro === 'todos') return true;
    if (ID_FIJO.has(l.id)) return filtro === 'aprobado' && l.estado !== 'oculto';
    return l.estado === filtro;
  });

  return (
    <div style={{ fontFamily: FB, color: T.text, maxWidth: 1100 }}>
      <div style={{ fontSize: 13, color: T.text2, marginBottom: 12, maxWidth: 760 }}>
        Cada negocio que carga su logo aparece acá. Lo que apruebes sale en <b>«Ya lo usan»</b> de lazarillo.com.ar, en gris como se ve abajo.
        En testing se ven todos. Si el negocio se pausa, sale solo de la home.
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {[['pendiente', `Pendientes · ${cuenta.pendiente}`], ['aprobado', `En la home · ${enHome}`], ['oculto', `Ocultos · ${cuenta.oculto}`], ['todos', `Todos · ${logos.length}`]]
          .map(([k, t]) => <button key={k} style={chip(filtro === k)} onClick={() => setFiltro(k)}>{t}</button>)}
      </div>

      {!lista.length && (
        <div style={{ border: `1px dashed ${T.border2}`, borderRadius: 12, padding: 20, color: T.text2, fontSize: 13.5, background: T.head }}>
          {filtro === 'pendiente' ? 'No hay logos nuevos para revisar. Cuando un negocio cargue el suyo, aparece acá.' : 'Nada en esta lista.'}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
        {lista.map((l) => {
          const fijo = ID_FIJO.has(l.id);
          const est = fijo && l.estado !== 'oculto' ? ESTADO.aprobado : ESTADO[l.estado];
          return (
            <div key={l.id} style={{ border: `1px solid ${T.border}`, borderRadius: 12, background: T.band, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ background: NAVY, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', padding: 12 }}>
                <img src={FIJO_DE[l.id] || l.logo_gris} alt={l.nombre} style={{ maxHeight: 56, maxWidth: '85%', objectFit: 'contain', opacity: l.pausado ? 0.35 : 1 }} />
                <img src={l.logo} alt="" title="Logo original" style={{ position: 'absolute', right: 8, bottom: 8, width: 34, height: 34, objectFit: 'contain', borderRadius: 6, background: '#fff', border: '1px solid #ffffff33' }} />
              </div>
              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, color: T.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>#{l.id} · {l.negocio}</span>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: est.color, border: `1px solid ${est.color}55`, borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap' }}>
                    {l.pausado ? 'Pausado' : est.txt}
                  </span>
                </div>
                {fijo ? (
                  <div style={{ fontSize: 12.5, color: T.text2, lineHeight: 1.4 }}>
                    Ya está en la home con un logo armado a mano. Ocultalo si no tiene que salir más.
                  </div>
                ) : (
                  <input value={nombres[l.id] ?? l.nombre} onChange={(e) => setNombres({ ...nombres, [l.id]: e.target.value })}
                    onBlur={() => guardarNombre(l)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    title="Nombre que se ve debajo del logo"
                    style={{ height: ALTO, boxSizing: 'border-box', padding: '0 10px', borderRadius: 10, border: `1px solid ${T.border2}`, fontFamily: FB, fontSize: 14, color: T.text, background: T.head, width: '100%' }} />
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  {fijo ? (
                    l.estado === 'oculto'
                      ? <button style={boton('si')} onClick={() => cambiar(l, { estado: 'aprobado' })}>Volver a mostrar</button>
                      : <button style={boton()} onClick={() => cambiar(l, { estado: 'oculto' })}>Ocultar</button>
                  ) : (
                    <>
                      {l.estado !== 'aprobado' && <button style={boton('si')} onClick={() => cambiar(l, { estado: 'aprobado' })}>Aprobar</button>}
                      {l.estado !== 'oculto' && <button style={boton()} onClick={() => cambiar(l, { estado: 'oculto' })}>Ocultar</button>}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
