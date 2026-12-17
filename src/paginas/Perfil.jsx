/* eslint-disable no-unused-vars */
/* eslint-disable no-empty */
// src/paginas/Perfil.jsx
import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import useCelular from '@/componentes/base/useCelular';
import EncabezadoPagina from '@/componentes/base/EncabezadoPagina';
import { cargarFuentes } from '@/componentes/ui/temaDiego';
import { sxPagina, sxTarjeta, sxTarjetaCabecera, sxTarjetaTitulo, colorIcono, estiloTituloPagina } from '@/componentes/ui/estiloPantalla';
import { PASSWORD_REGLA, passwordValida, mensajePassword } from '@/utils/password';
import {
  Box, Stack, Typography, Avatar, Chip, Button, Paper,
  Divider, IconButton, Tooltip, Table, TableHead, Snackbar,
  TableRow, TableCell, TableBody, CircularProgress, Menu, MenuItem, Collapse,
} from '@mui/material';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import GroupsIcon from '@mui/icons-material/Groups';
import AddIcon from '@mui/icons-material/Add';
import BusinessIcon from '@mui/icons-material/Business';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { cantidadAjustes } from '@/componentes/configuracion/catalogoPermisos';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshIcon from '@mui/icons-material/Refresh';
import LinkIcon from '@mui/icons-material/Link';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import EditIcon from '@mui/icons-material/Edit';
import { Dialog, DialogTitle, DialogContent, DialogActions, TextField } from '@mui/material';
import { useAuth } from '@/context/AuthContext';
import { MeAPI } from '@/servicios/apiMe';
import { AuthAPI } from '@/servicios/apiAuth';
import { showAlert } from '@/servicios/appAlert';
import { showPrompt } from '@/servicios/appPrompt';
import { showConfirm } from '@/servicios/appConfirm';
import { useOrganization } from '@/context/OrganizationContext';
import { useBusiness } from '@/context/BusinessContext';
import { useAccess } from '@/context/AccessContext';
import BusinessCreateModal from '@/componentes/BusinessCreateModal';
import InvitarMiembroModal from '@/componentes/InvitarMiembroModal';
import EditarAccesoModal from '@/componentes/EditarAccesoModal';
import AccesoEquipoModal from '@/componentes/AccesoEquipoModal';
import RolesTab from '@/componentes/configuracion/RolesTab';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { syncAll, isMaxiConfigured } from '@/servicios/syncService';
import { ensureTodo } from '@/servicios/apiAgrupacionesTodo';
import {
  listMembers, resendInvitation, revokeAssignment,
} from '@/servicios/apiTeam';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
// El asistente de alta (~340 KB) se baja solo si hace falta (08/12/2026).
const AsistenteOnboarding = React.lazy(() => import('@/componentes/asistente/AsistenteOnboarding'));
import SuperUsuariosSection from '@/componentes/SuperUsuariosSection';
import ConectorIaSeccion from '@/componentes/equipo/ConectorIaSeccion';
import SpotlightTour from '@/componentes/SpotlightTour';
import { useRecorrido } from '@/hooks/useRecorrido';

const tc = 'var(--color-primary, #3b82f6)';

/* ─── Sección genérica ─── */
function Section({ icon, title, badge, children, action }) {
  return (
    <Paper variant="outlined" sx={sxTarjeta}>
      <Stack direction="row" alignItems="center" justifyContent="space-between"
        sx={{ px: 2.5, py: 1.75, ...sxTarjetaCabecera }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          {React.cloneElement(icon, { sx: { color: colorIcono, fontSize: 18 } })}
          <Typography sx={sxTarjetaTitulo}>{title}</Typography>
          {badge && (
            <Chip label={badge} size="small"
              sx={{ fontSize: '0.62rem', height: 18, bgcolor: '#f1f5f9', color: '#64748b' }} />
          )}
        </Stack>
        {action}
      </Stack>
      <Box sx={{ p: 2.5 }}>{children}</Box>
    </Paper>
  );
}

/* ─── Fila de dato ─── */
function DataRow({ label, value, mono }) {
  if (!value) return null;
  return (
    <Stack direction="row" spacing={2} alignItems="baseline"
      sx={{ py: 1, '& + &': { borderTop: '1px solid #f3f4f6' } }}>
      <Typography variant="caption" color="text.secondary"
        sx={{ minWidth: 120, fontWeight: 600, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={500}
        sx={{ fontSize: '0.85rem', ...(mono && { fontFamily: 'monospace', fontSize: '0.82rem' }) }}>
        {value}
      </Typography>
    </Stack>
  );
}

const ROL_LABEL = { owner: 'Dueño', admin: 'Administración', staff: 'Staff' };

/* ─── EQUIPO funcional ─── */
function TeamSection() {
  const { currentBusiness, currentRole, canDo, isOwner } = useAccess();
  const { items: allBusinesses } = useBusiness() || {};
  const { organization } = useOrganization() || {};
  const bizId = currentBusiness?.id || null;
  const bizName = currentBusiness?.name || null;
  const bizLogo = useMemo(() => {
    const biz = (allBusinesses || []).find((b) => String(b.id) === String(bizId));
    const branding = biz?.branding || biz?.props?.branding || {};
    const raw = String(branding?.logo_url || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://lazarilloapp-backend.onrender.com';
    return raw.startsWith('/') ? `${API_BASE}${raw}` : `${API_BASE}/${raw}`;
  }, [allBusinesses, bizId]);
  const propioEmail = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null')?.email || null; }
    catch { return null; }
  }, []);

  // Mapa scope_id → nombre de negocio (para la columna Negocios de la vista consolidada)
  const bizNameById = useMemo(() => {
    const m = new Map();
    (allBusinesses || []).forEach(b => m.set(Number(b.id), b.name || `#${b.id}`));
    return m;
  }, [allBusinesses]);
  // Mapa organización → nombre: un acceso «de toda la organización» se muestra con el nombre de
  // SU organización, no con el del local activo (Diego 15/12/2026: Laucha, Gerente de CONTENEDORES,
  // aparecía como Gerente de «La Cortada Ramos» porque era el local abierto).
  const orgNameById = useMemo(() => {
    const m = new Map();
    (allBusinesses || []).forEach(b => {
      if (b.organization_id != null && b.organization_name) m.set(Number(b.organization_id), b.organization_name);
    });
    return m;
  }, [allBusinesses]);

  const [members, setMembers] = useState([]);        // consolidado por persona
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showInvite, setShowInvite] = useState(false);
  const [showRoles, setShowRoles] = useState(false);
  const [showAccesoQR, setShowAccesoQR] = useState(false);
const [expandedEmail, setExpandedEmail] = useState(null); // fila expandida (detalle de negocios)
  const [editandoPersona, setEditandoPersona] = useState(null); // persona en el modal de editar acceso

  // Menú contextual por fila
  const [menuRow, setMenuRow] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);

  const [snack, setSnack] = useState(null);

  const puedeGestionar = canDo('manage_team') && !!bizId;
  const cel = useCelular(); // en el celular, una tarjeta por persona (la tabla tenía 640 px de mínimo)

  const fetchMembers = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // Sin scope: trae TODOS los assignments visibles para el caller (todo el equipo,
      // en todos sus negocios). Consolidamos por email → una fila por persona.
      const rows = await listMembers();
      const porEmail = new Map();
      for (const r of rows) {
        const email = r.email || `#${r.user_id}`;
        if (!porEmail.has(email)) {
          porEmail.set(email, {
            email,
            user_id: r.user_id,
            alias: r.alias || r.name || null,
            name: r.name || null,
            account_status: r.account_status,
            invitation_expires_at: r.invitation_expires_at || null,
            negocios: [],
          });
        }
        const persona = porEmail.get(email);
        // Preferir el alias no vacío que aparezca
        if (!persona.alias && (r.alias || r.name)) persona.alias = r.alias || r.name;
        const scopeIdNum = Number(r.scope_id);
        const scopeName = r.scope_type === 'organization'
          ? (orgNameById.get(scopeIdNum) || (Number(organization?.id) === scopeIdNum ? organization?.name : null) || `Org #${r.scope_id}`)
          : (bizNameById.get(scopeIdNum) || `#${r.scope_id}`);
        persona.negocios.push({
          assignmentId: r.id,
          scopeType: r.scope_type,
          scopeId: scopeIdNum,
          scopeName,
          role: r.role,
          account_status: r.account_status,
          sectorIds: Array.isArray(r.sector_ids) ? r.sector_ids.map(Number) : [],
          customRoleId: r.custom_role_id != null ? Number(r.custom_role_id) : null,
          customRoleNombre: r.custom_role_nombre || null,
          subrol: r.subrol || null,
          // Co-dueño y ajustes solo para esta persona (Diego 14/11/2026).
          esTitular: !!r.es_titular,
          ajustes: r.ajustes && typeof r.ajustes === 'object' ? r.ajustes : {},
        });
      }
      // Rol más alto por persona (para el chip principal)
      const rank = { owner: 3, admin: 2, staff: 1 };
      const lista = Array.from(porEmail.values()).map(p => {
        let rolMasAlto = null, best = 0;
        for (const n of p.negocios) {
          if (rank[n.role] > best) { best = rank[n.role]; rolMasAlto = n.role; }
        }
        // Nombre a mostrar: el rol a medida si todos sus accesos de admin lo tienen.
        const admins = p.negocios.filter((n) => n.role === 'admin');
        const medida = rolMasAlto === 'admin' && admins.length && admins.every((n) => n.customRoleNombre)
          ? [...new Set(admins.map((n) => n.customRoleNombre))].join(' / ') : null;
        // Subrol de Staff (Diego 11/11/2026): el nombre del subrol si todos sus accesos de staff lo tienen.
        const staffs = p.negocios.filter((n) => n.role === 'staff');
        const jefe = rolMasAlto === 'staff' && staffs.length && staffs.every((n) => n.customRoleNombre)
          ? [...new Set(staffs.map((n) => n.customRoleNombre))].join(' / ') : null;
        // "+N": ajustes propios sobre el rol (el máximo entre sus accesos con el rol más alto).
        const nAjustes = Math.max(0, ...p.negocios.filter((n) => n.role === rolMasAlto).map((n) => cantidadAjustes(n.ajustes)));
        return { ...p, rolMasAlto, nAjustes, esTitular: p.negocios.some((n) => n.esTitular),
          rolNombre: medida || jefe || ROL_LABEL[rolMasAlto] || rolMasAlto };
      });
      setMembers(lista);
    } catch (e) {
      setError(e?.message || 'Error al cargar equipo');
    } finally {
      setLoading(false);
    }
  }, [bizNameById, orgNameById, organization]);

  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  useEffect(() => {
    const onChange = () => fetchMembers();
    window.addEventListener('team:changed', onChange);
    return () => window.removeEventListener('team:changed', onChange);
  }, [fetchMembers]);

  const handleResend = async (assignmentId) => {
    try {
      const res = await resendInvitation(assignmentId);
      if (res?.delivered) {
        showAlert('Invitación reenviada.', 'success');
      } else if (res?.link) {
        // El mail no salió (SMTP no configurado, o rebotó) — mostrar el link en un
        // prompt para que se pueda seleccionar y copiar a mano (un alert no deja copiar).
        await showPrompt('El mail no se pudo enviar. Copiá y compartí este link a mano:', res.link);
      } else {
        showAlert('Invitación regenerada (el mail no se pudo enviar).', 'info');
      }
      fetchMembers();
    } catch (e) {
      showAlert(`Error: ${e?.message || 'no_se_pudo_reenviar'}`, 'error');
    }
    setMenuRow(null); setMenuAnchor(null);
  };

  // Enlace de invitación para compartir a mano (WhatsApp, etc.): el back regenera el
  // token y devuelve el link siempre; se copia al portapapeles y se muestra para copiar.
  const handleCopiarEnlace = async (assignmentId) => {
    setMenuRow(null); setMenuAnchor(null);
    try {
      const res = await resendInvitation(assignmentId);
      if (!res?.link) { showAlert('No se pudo generar el enlace.', 'error'); return; }
      try { await navigator.clipboard.writeText(res.link); } catch { /* sin permiso: queda el prompt */ }
      await showPrompt('Enlace de invitación (ya copiado). El anterior deja de funcionar:', res.link);
      fetchMembers();
    } catch (e) {
      showAlert(`Error: ${e?.message || 'no_se_pudo_generar'}`, 'error');
    }
  };

  // Elimina a la persona del equipo por completo: revoca TODOS sus accesos
  // (uno por negocio/org donde tenga assignment), no solo uno a la vez como
  // "Editar acceso" → "Quitar acceso". El backend igual protege al owner y
  // evita que un admin borre asignaciones que no otorgó él mismo — si alguna
  // falla, se avisa cuáles.
  const handleEliminarIntegrante = async (m) => {
    const nombre = m?.alias || m?.email || 'esta persona';
    const asignaciones = (m?.negocios || []).filter(n => n.assignmentId);
    if (!asignaciones.length) { setMenuRow(null); setMenuAnchor(null); return; }
    const ok = await showConfirm(`¿Eliminar a "${nombre}" del equipo? Perderá acceso a los ${asignaciones.length} negocio(s)/organización que tenía asignados.`, { danger: true });
    if (!ok) {
      setMenuRow(null); setMenuAnchor(null);
      return;
    }
    setMenuRow(null); setMenuAnchor(null);
    let fallas = 0;
    for (const n of asignaciones) {
      try {
        await revokeAssignment(n.assignmentId);
      } catch {
        fallas++;
      }
    }
    try { window.dispatchEvent(new CustomEvent('team:changed')); } catch { }
    fetchMembers();
    if (fallas === 0) {
      setSnack(`${nombre} fue eliminado del equipo.`);
    } else if (fallas < asignaciones.length) {
      setSnack(`Se quitó parte del acceso de ${nombre}, pero ${fallas} no se pudo revocar.`);
    } else {
      setSnack(`No se pudo eliminar a ${nombre} del equipo.`);
    }
  };

  // La vista de equipo es consolidada (todos los negocios), no depende del negocio activo.

  // Recorrido de Anthony la primera vez (10/11): invitar y QR.
  const invitarRef = useRef(null);
  const qrRef = useRef(null);
  const recEquipo = useRecorrido('perfil_equipo', 2, puedeGestionar && !loading && !showInvite && !showAccesoQR && !showRoles);

  return (
    <>
      {recEquipo.visible && recEquipo.paso === 1 && (
        <SpotlightTour targetRef={invitarRef} pose="presenta" placement="bottom" {...recEquipo.props(1)}
          text={<><b>Sumá a tu equipo</b>: invitás por mail y elegís si es administrador o staff, y a qué negocios entra.</>} />
      )}
      {recEquipo.visible && recEquipo.paso === 2 && (
        <SpotlightTour targetRef={qrRef} pose="senala" placement="bottom" {...recEquipo.props(2)}
          text={<>Un <b>QR</b> para que tu staff se dé de alta desde el celular, sin invitación por mail.</>} />
      )}
      <Section
        icon={<GroupsIcon />}
        title="Equipo"
        badge={members.length ? `${members.length} ${members.length === 1 ? 'persona' : 'personas'}` : undefined}
        action={
          puedeGestionar ? (
            <Stack direction="row" spacing={0.5} alignItems="center">
              {isOwner && (
                <Button size="small" startIcon={<ShieldOutlinedIcon sx={{ fontSize: '1rem !important' }} />}
                  onClick={() => setShowRoles(true)} sx={{ color: tc, textTransform: 'none', fontWeight: 600, height: 30 }}>
                  Roles
                </Button>
              )}
              <Tooltip title="QR de acceso del equipo (negocio activo)">
                <IconButton
                  ref={qrRef}
                  size="small"
                  onClick={() => setShowAccesoQR(true)}
                  sx={{ color: tc }}
                >
                  <QrCode2Icon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Invitar miembro">
                <IconButton
                  ref={invitarRef}
                  size="small"
                  onClick={() => setShowInvite(true)}
                  sx={{ color: tc }}
                >
                  <AddIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          ) : null
        }
      >
        {loading ? (
          <Stack alignItems="center" py={3}>
            <CircularProgress size={24} />
          </Stack>
        ) : error ? (
          <Typography variant="body2" color="error">{error}</Typography>
        ) : members.length === 0 ? (
          <Stack alignItems="center" spacing={1.5} py={2}>
            <Box sx={{
              width: 52, height: 52, borderRadius: '50%',
              bgcolor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <GroupsIcon sx={{ fontSize: 26, color: '#cbd5e1' }} />
            </Box>
            <Stack alignItems="center" spacing={0.5}>
              <Typography variant="body2" fontWeight={600} color="text.secondary">
                Todavía no invitaste a nadie
              </Typography>
              {puedeGestionar && (
                <Typography variant="caption" color="text.disabled" textAlign="center" sx={{ maxWidth: 340 }}>
                  Sumá administradores o staff para que te ayuden a gestionar el negocio.
                </Typography>
              )}
            </Stack>
            {puedeGestionar && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={() => setShowInvite(true)}
                sx={{ mt: 0.5, borderRadius: 1.6 }}
              >
                Invitar miembro
              </Button>
            )}
          </Stack>
        ) : cel ? (
          <Stack spacing={1}>
            {members.map((m) => {
              const estaInvitado = m.account_status === 'invited';
              const vencida = estaInvitado && !!m.invitation_expires_at && new Date(m.invitation_expires_at) < new Date();
              const expandido = expandedEmail === m.email;
              const varios = m.negocios.length > 1;
              return (
                <Box key={m.email} sx={{ border: '1px solid #e5e9f0', borderRadius: 2, p: 1.25, bgcolor: '#fff' }}>
                  <Stack direction="row" alignItems="center" spacing={1.25}>
                    <Avatar sx={{ width: 34, height: 34, fontSize: '0.85rem', bgcolor: tc, flexShrink: 0 }}>
                      {(m.alias || m.name || m.email || 'U')[0].toUpperCase()}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography fontWeight={700} noWrap sx={{ fontSize: '0.95rem' }}>{m.alias || m.name || String(m.email || '').split('@')[0] || '—'}</Typography>
                      <Typography noWrap title={m.email} sx={{ fontSize: '0.78rem', color: 'text.secondary' }}>{m.email}</Typography>
                    </Box>
                    {puedeGestionar && (
                      <IconButton aria-label={`Opciones de ${m.alias || m.email}`} onClick={(e) => { setMenuRow(m); setMenuAnchor(e.currentTarget); }} sx={{ width: 40, height: 40 }}>
                        <MoreVertIcon />
                      </IconButton>
                    )}
                  </Stack>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.75 }}>
                    <Chip size="small" label={m.nAjustes ? `${m.rolNombre} + ${m.nAjustes}` : m.rolNombre}
                      icon={m.esTitular ? <StarRoundedIcon sx={{ fontSize: '0.95rem !important', color: '#f5b301 !important' }} /> : <AdminPanelSettingsIcon sx={{ fontSize: '0.8rem !important' }} />}
                      sx={{ fontSize: '0.72rem', bgcolor: `${tc}15`, color: tc, fontWeight: 600 }} />
                    <Chip size="small" label={vencida ? 'Invitación vencida' : estaInvitado ? 'Pendiente' : 'Activo'}
                      color={vencida ? 'error' : estaInvitado ? 'warning' : 'success'} variant={estaInvitado ? 'outlined' : 'filled'} sx={{ fontSize: '0.72rem' }} />
                    {varios ? (
                      <Chip size="small" variant="outlined" label={`${m.negocios.length} negocios ${expandido ? '▴' : '▾'}`}
                        onClick={() => setExpandedEmail(expandido ? null : m.email)} sx={{ fontSize: '0.72rem', borderColor: tc, color: tc }} />
                    ) : (
                      <Typography sx={{ fontSize: '0.78rem', color: 'text.secondary' }} noWrap>{m.negocios[0]?.scopeName}</Typography>
                    )}
                  </Stack>
                  {varios && expandido && (
                    <Stack spacing={0.5} sx={{ mt: 1, pl: 0.5 }}>
                      {m.negocios.map((n) => (
                        <Stack key={n.assignmentId ?? `${n.scopeType}-${n.scopeId}`} direction="row" alignItems="center" spacing={1}>
                          <BusinessIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                          <Typography sx={{ fontSize: '0.8rem', flex: 1, minWidth: 0 }} noWrap>{n.scopeName}</Typography>
                          <Chip label={`${n.customRoleNombre || ROL_LABEL[n.role] || n.role}${cantidadAjustes(n.ajustes) ? ` + ${cantidadAjustes(n.ajustes)}` : ''}`} size="small"
                            sx={{ height: 20, fontSize: '0.66rem', bgcolor: `${tc}12`, color: tc }} />
                        </Stack>
                      ))}
                    </Stack>
                  )}
                </Box>
              );
            })}
          </Stack>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow>
                {['Alias', 'Email', 'Rol', 'Negocios', 'Estado', ''].map(h => (
                  <TableCell key={h} align={h === 'Alias' || h === '' ? 'left' : 'center'} sx={{ fontWeight: 700, fontSize: '0.72rem', whiteSpace: 'nowrap', ...(h === '' ? COL_ACCIONES : {}) }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map(m => {
                const estaInvitado = m.account_status === 'invited';
                const invitacionVencida = estaInvitado
                  && !!m.invitation_expires_at
                  && new Date(m.invitation_expires_at) < new Date();
                const unSoloNegocio = m.negocios.length === 1;
                const expandido = expandedEmail === m.email;
                return (
                  <React.Fragment key={m.email}>
                    <TableRow>
                      <TableCell sx={{ whiteSpace: 'nowrap', maxWidth: 220 }}>
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                          <Avatar sx={{ width: 26, height: 26, fontSize: '0.72rem', bgcolor: tc, flexShrink: 0 }}>
                            {(m.alias || m.name || m.email || 'U')[0].toUpperCase()}
                          </Avatar>
                          <Typography variant="body2" fontWeight={600} noWrap title={m.alias || m.name || ''} sx={{ minWidth: 0 }}>
                            {m.alias || m.name || '—'}
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell align="center" title={m.email} sx={{ fontSize: '0.8rem', color: 'text.secondary', whiteSpace: 'nowrap', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.email}
                      </TableCell>
                      <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Chip
                          label={m.nAjustes ? `${m.rolNombre} + ${m.nAjustes}` : m.rolNombre}
                          size="small"
                          title={m.esTitular ? 'Titular de la cuenta' : (m.nAjustes ? `${m.nAjustes} ajuste${m.nAjustes !== 1 ? 's' : ''} solo para esta persona` : undefined)}
                          icon={m.esTitular
                            ? <StarRoundedIcon sx={{ fontSize: '0.95rem !important', color: '#f5b301 !important' }} />
                            : <AdminPanelSettingsIcon sx={{ fontSize: '0.8rem !important' }} />}
                          sx={{ fontSize: '0.7rem', bgcolor: `${tc}15`, color: tc, fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell align="center">
                        {unSoloNegocio ? (
                          <Typography variant="body2" sx={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                            {m.negocios[0].scopeName}
                          </Typography>
                        ) : (
                          <Chip
                            label={`${m.negocios.length} negocios`}
                            size="small"
                            variant="outlined"
                            onClick={() => setExpandedEmail(expandido ? null : m.email)}
                            sx={{ fontSize: '0.7rem', cursor: 'pointer', borderColor: tc, color: tc }}
                          />
                        )}
                      </TableCell>
                      <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                        <Chip
                          label={invitacionVencida ? 'Vencida' : estaInvitado ? 'Pendiente' : 'Activo'}
                          size="small"
                          color={invitacionVencida ? 'error' : estaInvitado ? 'warning' : 'success'}
                          variant={estaInvitado ? 'outlined' : 'filled'}
                          sx={{ fontSize: '0.7rem', minWidth: 76, '& .MuiChip-label': { px: 1.25, overflow: 'visible' } }}
                          title={invitacionVencida
                            ? 'La invitación venció — hay que reenviarla'
                            : estaInvitado
                              ? `Invitación pendiente${m.invitation_expires_at ? ` · vence el ${new Date(m.invitation_expires_at).toLocaleDateString('es-AR')}` : ''}`
                              : undefined}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ ...COL_ACCIONES, backgroundColor: 'inherit' }}>
                        {puedeGestionar && (
                          <IconButton
                            size="small"
                            onClick={(e) => { setMenuRow(m); setMenuAnchor(e.currentTarget); }}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                    {/* Detalle expandible de negocios cuando hay más de uno */}
                    {!unSoloNegocio && (
                      <TableRow>
                        <TableCell colSpan={6} sx={{ py: 0, borderBottom: expandido ? undefined : 'none' }}>
                          <Collapse in={expandido} timeout="auto" unmountOnExit>
                            <Box sx={{ py: 1, pl: 5 }}>
                              <Stack spacing={0.75}>
                                {m.negocios.map(n => (
                                  <Stack key={n.assignmentId ?? `${n.scopeType}-${n.scopeId}`}
                                    direction="row" alignItems="center" spacing={1}>
                                    <BusinessIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                                    <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                                      {n.scopeName}
                                    </Typography>
                                    <Chip label={`${n.customRoleNombre || ROL_LABEL[n.role] || n.role}${cantidadAjustes(n.ajustes) ? ` + ${cantidadAjustes(n.ajustes)}` : ''}`} size="small"
                                      sx={{ height: 18, fontSize: '0.62rem', bgcolor: `${tc}12`, color: tc }} />
                                  </Stack>
                                ))}
                              </Stack>
                            </Box>
                          </Collapse>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>
          </Box>
        )}
      </Section>

{/* Menú contextual */}
      <Menu
        anchorEl={menuAnchor}
        open={!!menuAnchor}
        onClose={() => { setMenuAnchor(null); setMenuRow(null); }}
      >
        <MenuItem onClick={() => {
          setEditandoPersona(menuRow?.email);
          setMenuAnchor(null); setMenuRow(null);
        }}>
          <ManageAccountsOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
          Editar acceso
        </MenuItem>
        {menuRow?.account_status === 'invited' && menuRow?.negocios?.[0]?.assignmentId && (
          <MenuItem onClick={() => handleResend(menuRow.negocios[0].assignmentId)}>
            <RefreshIcon fontSize="small" sx={{ mr: 1 }} />
            Reenviar invitación
          </MenuItem>
        )}
        {menuRow?.account_status === 'invited' && menuRow?.negocios?.[0]?.assignmentId && (
          <MenuItem onClick={() => handleCopiarEnlace(menuRow.negocios[0].assignmentId)}>
            <LinkIcon fontSize="small" sx={{ mr: 1 }} />
            Copiar enlace
          </MenuItem>
        )}
        {(menuRow?.rolMasAlto !== 'owner' || (isOwner && !menuRow?.esTitular)) && menuRow?.email !== propioEmail && (
          <MenuItem onClick={() => handleEliminarIntegrante(menuRow)} sx={{ color: 'error.main' }}>
            <DeleteOutlineIcon fontSize="small" sx={{ mr: 1 }} />
            Eliminar integrante
          </MenuItem>
        )}
      </Menu>

      {/* Roles y permisos (solo el dueño) */}
      <Dialog open={showRoles} onClose={() => setShowRoles(false)} fullWidth maxWidth="lg">
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
          <ShieldOutlinedIcon sx={{ color: tc, fontSize: 20 }} /> Roles y permisos
        </DialogTitle>
        <DialogContent sx={{ pt: '4px !important' }}>
          <RolesTab themeColor={tc} onCambio={fetchMembers} equipo={members} />
        </DialogContent>
      </Dialog>

      {/* Modal editar acceso */}
      <EditarAccesoModal
        open={!!editandoPersona}
        // Se busca en la lista viva: después de guardar, el modal muestra lo nuevo.
        persona={members.find((x) => x.email === editandoPersona) || null}
        equipo={members}
        esYo={editandoPersona === propioEmail}
        onClose={() => setEditandoPersona(null)}
        onChanged={fetchMembers}
      />

      {/* Modal invitar */}
      <InvitarMiembroModal
        open={showInvite}
        onClose={() => setShowInvite(false)}
        scopeType="business"
        scopeId={bizId}
        scopeName={bizName}
        onCreated={(res) => {
          fetchMembers();
          if (res?.successMessage) setSnack(res.successMessage);
          if (!res?.delivered && res?.link) {
            // Mismo criterio que el reenvío: sin esto el mensaje "copiá el link desde
            // el listado" no tenía ningún listado real donde encontrarlo.
            showPrompt('El mail no se pudo enviar. Copiá y compartí este link a mano:', res.link);
          }
        }}
      />

      {showAccesoQR && (
        <AccesoEquipoModal
          open={showAccesoQR}
          onClose={() => setShowAccesoQR(false)}
          businessId={bizId}
          branchId="main"
          businessName={bizName}
          businessLogo={bizLogo}
          branchName={null}
        />
      )}

      <Snackbar
        open={!!snack}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        message={snack || ''}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
}

/* ─── Seguridad placeholder ─── */
function SecuritySection() {
  const celDlg = useCelular();
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSnack, setPwdSnack] = useState('');

  const closePwdDialog = () => {
    setPwdOpen(false);
    setCurrentPwd(''); setNewPwd(''); setConfirmPwd(''); setPwdError('');
  };

  const ejecutarCambioPassword = async () => {
    setPwdError('');
    if (!passwordValida(newPwd)) { setPwdError(`${PASSWORD_REGLA} ${mensajePassword(newPwd)}`); return; }
    if (newPwd !== confirmPwd) { setPwdError('Las contraseñas no coinciden'); return; }
    setPwdSaving(true);
    try {
      const res = await AuthAPI.changePassword({ currentPassword: currentPwd, newPassword: newPwd });
      if (!res?.ok) throw new Error(res?.error || 'error');
      setPwdSnack('Contraseña actualizada');
      closePwdDialog();
    } catch (e) {
      const code = e?.data?.error || e?.message;
      setPwdError(code === 'wrong_current_password' ? 'La contraseña actual no es correcta' : code === 'password_weak' ? PASSWORD_REGLA : 'No se pudo cambiar la contraseña');
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <Section icon={<LockOutlinedIcon />} title="Seguridad">
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ py: 1 }}>
          <Box>
            <Typography variant="body2" fontWeight={600} sx={{ fontSize: '0.82rem' }}>Contraseña</Typography>
            <Typography variant="caption" color="text.secondary">Cambiá tu contraseña de acceso</Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={() => setPwdOpen(true)}
            sx={{ fontSize: '0.75rem', borderRadius: 1.5, minWidth: 80 }}>
            Cambiar
          </Button>
        </Stack>
        {[
          { label: 'Autenticación de dos factores', desc: 'Protegé tu cuenta con un segundo factor' },
          { label: 'Sesiones activas', desc: 'Cerrá sesiones en otros dispositivos' },
        ].map(({ label, desc }) => (
          <Stack key={label} direction="row" alignItems="center" justifyContent="space-between"
            sx={{ py: 1, borderTop: '1px solid #f3f4f6' }}>
            <Box>
              <Typography variant="body2" fontWeight={600} sx={{ fontSize: '0.82rem' }}>{label}</Typography>
              <Typography variant="caption" color="text.secondary">{desc}</Typography>
            </Box>
            <Button size="small" variant="outlined" disabled
              sx={{ fontSize: '0.75rem', borderRadius: 1.5, minWidth: 80 }}>
              Próximo
            </Button>
          </Stack>
        ))}
      </Stack>

      <Dialog fullScreen={celDlg} open={pwdOpen} onClose={closePwdDialog} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Cambiar contraseña</DialogTitle>
        <DialogContent sx={{ pt: '12px !important' }}>
          <Stack spacing={2}>
            <TextField
              autoFocus fullWidth size="small" type="password"
              label="Contraseña actual"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
            />
            <TextField
              fullWidth size="small" type="password"
              label="Contraseña nueva"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              helperText="Mínimo 6 caracteres"
            />
            <TextField
              fullWidth size="small" type="password"
              label="Repetir contraseña nueva"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') ejecutarCambioPassword(); }}
            />
            {pwdError && <Typography variant="caption" color="error">{pwdError}</Typography>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closePwdDialog} disabled={pwdSaving}>Cancelar</Button>
          <Button onClick={ejecutarCambioPassword} variant="contained"
            disabled={pwdSaving || !currentPwd || !newPwd || !confirmPwd}>
            {pwdSaving ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!pwdSnack}
        autoHideDuration={3000}
        onClose={() => setPwdSnack('')}
        message={pwdSnack}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Section>
  );
}

/* ═══════════════════════════════════════
   PÁGINA PRINCIPAL
═══════════════════════════════════════ */
// Columna de acciones (⋮) de Equipo: angosta y pegada a la derecha aunque la tabla
// tenga que desplazarse, para que el ⋮ no quede fuera de la caja (Diego 10/11/2026).
const COL_ACCIONES = { width: 44, pl: 0.5, pr: 1, position: 'sticky', right: 0 };

function PerfilContenido() {
  const celDlg = useCelular(); // ventanas a pantalla completa en el celular
  React.useEffect(() => { cargarFuentes(); }, []);
  const { organization } = useOrganization() || {};
  const { items, refetchBusinesses } = useBusiness() || {};
  const { currentRole, highestRole, currentBusiness, isStaff } = useAccess() || {};
  const sinNegocios = !items || items.length === 0;
  const [showCreateBiz, setShowCreateBiz] = React.useState(false);

  const { user, setUser } = useAuth();

  const me = useMemo(() => {
    if (user) return user;
    try { return JSON.parse(localStorage.getItem('user') || 'null') || {}; }
    catch { return {}; }
  }, [user]);

  // Prioridad: display_name personal > name del owner > primer/último nombre > 'Usuario'
  const meName = me?.display_name
    || me?.name
    || [me?.firstName, me?.lastName].filter(Boolean).join(' ')
    || 'Usuario';

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [snack, setSnack] = useState({ open: false, msg: '', type: 'success' });

  const openRename = useCallback(() => {
    setRenameValue(me?.display_name || me?.name || '');
    setRenameOpen(true);
  }, [me]);

  const ejecutarRename = useCallback(async () => {
    const nuevo = renameValue.trim();
    if (!nuevo || nuevo.length < 2) {
      setSnack({ open: true, msg: 'Ingresá al menos 2 caracteres', type: 'error' });
      return;
    }
    setRenaming(true);
    try {
      const updated = await MeAPI.updateMe({ displayName: nuevo });
      // updated viene del backend con los campos nuevos
      const newUser = { ...me, ...updated, display_name: updated?.display_name ?? nuevo };
      setUser?.(newUser);
      try { localStorage.setItem('user', JSON.stringify(newUser)); } catch { }
      setSnack({ open: true, msg: 'Nombre actualizado', type: 'success' });
      setRenameOpen(false);
    } catch (e) {
      console.error('RENAME_PROFILE_ERROR', e);
      setSnack({ open: true, msg: 'No se pudo actualizar el nombre', type: 'error' });
    } finally {
      setRenaming(false);
    }
  }, [renameValue, me, setUser]);

  // ── Cambiar email (Diego 12/11/2026): pide la contraseña actual ──
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailNuevo, setEmailNuevo] = useState('');
  const [emailPass, setEmailPass] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailGuardando, setEmailGuardando] = useState(false);
  const openEmail = useCallback(() => {
    setEmailNuevo(''); setEmailPass(''); setEmailError(''); setEmailOpen(true);
  }, [me]);
  const ERR_EMAIL = {
    invalid_email: 'Ese email no es válido',
    wrong_password: 'La contraseña no es correcta',
    same_email: 'Es el mismo email que ya tenés',
    email_in_use: 'Ese email ya lo usa otra cuenta',
    password_required: 'Escribí tu contraseña actual',
  };
  // El error va debajo del campo que hay que corregir (clave o email)
  const errorEsDeClave = emailError === ERR_EMAIL.wrong_password || emailError === ERR_EMAIL.password_required;
  const ejecutarEmail = useCallback(async () => {
    setEmailGuardando(true); setEmailError('');
    try {
      const r = await MeAPI.changeEmail({ email: emailNuevo.trim(), password: emailPass });
      if (r?.token) { try { localStorage.setItem('token', r.token); } catch { } }
      const newUser = { ...me, email: r?.user?.email || emailNuevo.trim().toLowerCase() };
      setUser?.(newUser);
      try { localStorage.setItem('user', JSON.stringify(newUser)); } catch { }
      setSnack({ open: true, msg: 'Email actualizado: desde ahora entrás con ' + newUser.email, type: 'success' });
      setEmailOpen(false);
    } catch (e) {
      setEmailError(ERR_EMAIL[e?.message] || 'No se pudo cambiar el email');
    } finally {
      setEmailGuardando(false);
    }
  }, [emailNuevo, emailPass, me, setUser]);

  const userInitials = (meName.match(/[\p{L}\p{N}]+/gu) || []).map(n => n[0]).slice(0, 2).join('').toUpperCase();

  // Rol mostrado en el perfil: el MÁS ALTO entre todos los negocios (estable, no cambia
  // al switchear de negocio). El perfil es una vista global del usuario, no del negocio activo.
  const rolPerfil = highestRole || currentRole;
  // Misma palabra que en la tabla de Equipo (antes arriba decía «Propietario» y abajo «Dueño»).
  const roleLabel = ROL_LABEL[rolPerfil] || 'Usuario';

  return (
    <Box sx={sxPagina}>
    <Box className="zoom-reset" sx={{ maxWidth: 960, mx: 'auto', p: { xs: 1.5, md: 3 } }}>

      {/* ── Header (estilo de las pantallas nuevas, 04/12/2026) ── */}
      <EncabezadoPagina titulo="Mi perfil" bajada="Tu nombre, tu mail y tu contraseña." estiloTitulo={estiloTituloPagina} />

      <Stack spacing={2.5}>

        {/* ── Card usuario ── */}
        <Paper variant="outlined" sx={sxTarjeta}>

          <Box sx={{ p: 3 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems={{ sm: 'flex-start' }}>
              {/* Avatar */}
              <Box sx={{ position: 'relative', flexShrink: 0, alignSelf: 'flex-start' }}>
                <Avatar sx={{
                  width: 80, height: 80, fontSize: '1.75rem', fontWeight: 700, bgcolor: tc,
                }}>
                  {userInitials || <PersonIcon />}
                </Avatar>
                <Tooltip title="Cambiar foto (próximamente)">
                  <span>
                    <IconButton size="small" disabled sx={{
                      position: 'absolute', bottom: -2, right: -2,
                      bgcolor: '#fff', border: '1px solid #e2e8f0', width: 24, height: 24,
                    }}>
                      <EditOutlinedIcon sx={{ fontSize: 13 }} />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>

              {/* Datos */}
              {/* minWidth:0 en los dos Stack: sin esto, un nombre largo no se achica dentro
                  del flex row (avatar + datos) y el Paper (overflow:hidden, para las esquinas
                  redondeadas) termina cortándolo en vez de dejarlo hacer wrap. */}
              <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" sx={{ minWidth: 0 }}>
                  <Typography variant="h6" fontWeight={800} lineHeight={1.2} sx={{ minWidth: 0, overflowWrap: 'break-word' }}>
                    {meName}
                  </Typography>
                  <Tooltip title="Editar nombre">
                    <IconButton size="small" onClick={openRename} sx={{ p: { xs: 1, sm: 0.5 }, color: tc }}>
                      <EditIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                  {rolPerfil && (
                    <Chip label={roleLabel} size="small"
                      icon={<BadgeOutlinedIcon sx={{ fontSize: '0.75rem !important' }} />}
                      sx={{ fontSize: '0.68rem', height: 20, bgcolor: `${tc}12`, color: tc, border: `1px solid ${tc}25` }} />
                  )}
                </Stack>

                {me?.email && (
                  <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
                    <EmailIcon sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }} />
                    {/* un mail largo se parte en vez de cortarse (y dejar el lápiz afuera) en el celular */}
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem', minWidth: 0, overflowWrap: 'anywhere' }}>
                      {me.email}
                    </Typography>
                    <Tooltip title="Cambiar email">
                      <IconButton size="small" onClick={openEmail} sx={{ p: { xs: 1, sm: 0.25 }, color: tc, flexShrink: 0 }}>
                        <EditIcon sx={{ fontSize: 14 }} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                )}

                {organization?.name && (
                  <Stack direction="row" alignItems="center" spacing={0.75} mt={0.25}>
                    <BusinessIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem' }}>
                      {organization.name}{isStaff && currentBusiness?.name ? ` · ${currentBusiness.name}` : ''}
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Stack>
          </Box>
        </Paper>

        {/* ── Crear primer negocio (solo cuando no hay ninguno) ── */}
        {sinNegocios && (
          <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
            <Box sx={{ height: 4, bgcolor: 'warning.main' }} />
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                ¡Creá tu primer negocio!
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5, maxWidth: 380, mx: 'auto' }}>
                Todavía no tenés ningún negocio configurado. Creá uno para empezar a gestionar artículos, precios y ventas.
              </Typography>
              <Button
                variant="contained"
                size="large"
                startIcon={<AddIcon />}
                onClick={() => setShowCreateBiz(true)}
                sx={{
                  px: 4, py: 1.25, borderRadius: 2, fontWeight: 700,
                  bgcolor: 'var(--color-primary, #3b82f6)',
                  '&:hover': { filter: 'brightness(0.9)', bgcolor: 'var(--color-primary, #3b82f6)' },
                }}>
                Crear mi primer negocio
              </Button>
            </Box>
          </Paper>
        )}

        <BusinessCreateModal
          open={showCreateBiz}
          onClose={() => setShowCreateBiz(false)}
          onCreateComplete={async (biz) => {
            setShowCreateBiz(false);
            await refetchBusinesses?.();
            if (biz?.id) {
              const bizId = Number(biz.id);
              try { window.dispatchEvent(new CustomEvent('business:created', { detail: { id: bizId } })); } catch { }
              try {
                const maxiOk = await isMaxiConfigured(bizId);
                if (maxiOk) {
                  window.dispatchEvent(new CustomEvent('sync:start', { detail: { bizId } }));
                  const result = await syncAll(bizId, {
                    onProgress: (msg, type, step) => {
                      window.dispatchEvent(new CustomEvent('sync:progress', { detail: { msg, type, step } }));
                    },
                  });
                  window.dispatchEvent(new CustomEvent('sync:completed', { detail: { bizId, ok: !!result?.ok } }));
                  try { await ensureTodo(bizId); } catch { }
                }
              } catch { }
            }
          }}
        />

        {/* Equipo se mudó a su propia página «Mi equipo» (/equipo), desde el menú del avatar
            debajo de Mis pendientes (Diego 15/11/2026: «está raro mezclado con el perfil»). */}

        {/* ── Seguridad ── */}
        <SecuritySection />

        {/* ── Super usuarios (solo cuentas con es_superusuario) ── */}
        {me?.es_superusuario === true && (
          <>
            {/* Panel de super usuarios (13/11): pedidos de los clientes, ajustes a medida, chat y avisos. */}
            <Button variant="outlined" component={RouterLink} to="/super"
              sx={{ alignSelf: 'flex-start', textTransform: 'none', fontWeight: 700 }}>
              Abrir el panel de super usuarios (pedidos de clientes y ajustes)
            </Button>
            <SuperUsuariosSection />
          </>
        )}

      </Stack>
      {/* Diálogo editar nombre */}
      <Dialog fullScreen={celDlg} open={renameOpen} onClose={() => setRenameOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Editar tu nombre</DialogTitle>
        <DialogContent sx={{ pt: '12px !important' }}>
          <TextField
            autoFocus fullWidth size="small"
            label="¿Cómo te llamás?"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') ejecutarRename(); }}
            helperText="Así aparecerá tu nombre en Lazarillo"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameOpen(false)} disabled={renaming}>Cancelar</Button>
          <Button onClick={ejecutarRename} variant="contained" disabled={renaming || !renameValue.trim()}>
            {renaming ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo cambiar email */}
      <Dialog fullScreen={celDlg} open={emailOpen} onClose={() => !emailGuardando && setEmailOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem' }}>Cambiar tu email</DialogTitle>
        <DialogContent sx={{ pt: '12px !important' }}>
          <Stack spacing={2}>
            {/* El actual se ve pero no se toca; el nuevo arranca vacío (Diego 12/11/2026). */}
            <TextField fullWidth size="small" label="Email actual" value={me?.email || ''} disabled />
            <TextField
              autoFocus fullWidth size="small" type="email"
              label="Email nuevo"
              value={emailNuevo}
              onChange={(e) => { setEmailNuevo(e.target.value); setEmailError(''); }}
              error={!!emailError && !errorEsDeClave}
              helperText={(!errorEsDeClave && emailError) || 'Es tu usuario para entrar a Lazarillo'}
            />
            <TextField
              fullWidth size="small" type="password"
              label="Tu contraseña actual"
              value={emailPass}
              onChange={(e) => { setEmailPass(e.target.value); setEmailError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && emailPass && emailNuevo.trim()) ejecutarEmail(); }}
              error={!!emailError && errorEsDeClave}
              helperText={(errorEsDeClave && emailError) || 'Para confirmar que sos vos'}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 2 }}>
          <Button onClick={() => setEmailOpen(false)} disabled={emailGuardando}>Cancelar</Button>
          <Button onClick={ejecutarEmail} variant="contained"
            disabled={emailGuardando || !emailPass || !emailNuevo.trim() || emailNuevo.trim().toLowerCase() === String(me?.email || '').toLowerCase()}>
            {emailGuardando ? 'Guardando…' : 'Cambiar email'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack(s => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <div style={{ background: snack.type === 'error' ? '#dc2626' : '#16a34a', color: 'white', padding: '8px 16px', borderRadius: 8, fontSize: '0.85rem' }}>
          {snack.msg}
        </div>
      </Snackbar>
    </Box>
    </Box>
  );
}

/* ── Mi equipo (/equipo): la gestión del equipo, separada del perfil (Diego 15/11/2026) ── */
// Soporte Lazarillo (tablero #104, 17/11/2026): el dueño tiene que saber que el equipo de Lazarillo
// puede entrar a su cuenta. Lo prende o suelta un super usuario desde Panel super › Soporte de cuentas.
function LineaSoporteLazarillo() {
  const { organization } = useOrganization() || {};
  if (!organization?.soporte_activo) return null;
  return (
    <Stack direction="row" spacing={1.25} alignItems="flex-start"
      sx={{ mb: 2.5, p: 1.5, borderRadius: 2, bgcolor: '#5BC2EA14', border: '1px solid #5BC2EA55' }}>
      <AdminPanelSettingsIcon sx={{ color: '#1E87B5', fontSize: 22, mt: '1px' }} />
      <Box>
        <Typography variant="body2" fontWeight={700}>Soporte Lazarillo activo</Typography>
        <Typography variant="body2" color="text.secondary">
          El equipo de Lazarillo puede entrar a tu cuenta para ayudarte, sin sumarse a tu equipo.
          Si preferís que no, pedilo desde el chat de Anthony.
        </Typography>
      </Box>
    </Stack>
  );
}

export function MiEquipo() {
  React.useEffect(() => { cargarFuentes(); }, []);
  return (
    <Box sx={sxPagina}>
    <Box className="zoom-reset" sx={{ maxWidth: 960, mx: 'auto', p: { xs: 1.5, md: 3 } }}>
      <EncabezadoPagina titulo="Mi equipo" bajada="Quién entra a tus negocios y con qué rol." estiloTitulo={estiloTituloPagina} />
      <LineaSoporteLazarillo />
      <TeamSection />
      <ConectorIaSeccion />
    </Box>
    </Box>
  );
}

/* ═══════════════════════════════════════
   WRAPPER — decide asistente vs. perfil
═══════════════════════════════════════ */
export default function Perfil() {
  const { items, refetchBusinesses } = useBusiness() || {};
  const navigate = useNavigate();
  const sinNegocios = !items || items.length === 0;

  // Opción B: usuario sin negocios → asistente de onboarding a pantalla completa.
  // El asistente crea el negocio y persiste artículos/insumos; al terminar
  // refrescamos la lista y entramos a la app.
  if (sinNegocios) {
    return (
      <React.Suspense fallback={null}><AsistenteOnboarding
        onDone={async () => {
          try { await refetchBusinesses?.(); } catch { }
          // Avisa que hay negocio nuevo: permisos (rol dueño → Configuración completa y
          // Equipo), selector de negocio y guard se cargaron sin negocio y se refrescan.
          window.dispatchEvent(new CustomEvent('business:created'));
          navigate('/menu');
        }}
      /></React.Suspense>
    );
  }

  return <PerfilContenido />;
}