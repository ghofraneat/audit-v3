import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Clock, ArrowLeft, Mail, CheckCircle2, User, Calendar } from 'lucide-react';

// ── Design tokens (même charte que LoginPage) ──────────────────
const TEAL   = '#00c2a8';
const INDIGO = '#5b6af5';
const AMBER  = '#f59e0b';

const S = {
  page: {
    minHeight: '100vh',
    background: '#080b12',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    fontFamily: "'DM Sans', sans-serif",
  } as React.CSSProperties,

  card: {
    width: '100%',
    maxWidth: 440,
    background: '#0e1420',
    border: '1px solid rgba(255,255,255,0.07)',
    borderRadius: 24,
    padding: '40px 36px',
    position: 'relative',
    overflow: 'hidden',
  } as React.CSSProperties,

  accentBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: 2,
    background: `linear-gradient(90deg, ${TEAL}, ${INDIGO})`,
    borderRadius: '24px 24px 0 0',
  } as React.CSSProperties,

  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBottom: 32,
  } as React.CSSProperties,

  logoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    background: `linear-gradient(135deg, ${TEAL}, ${INDIGO})`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
    fontWeight: 700,
    color: '#fff',
  } as React.CSSProperties,

  logoText: {
    fontSize: 18,
    fontWeight: 700,
    color: '#fff',
    letterSpacing: '-0.3px',
  } as React.CSSProperties,
};

const InfoRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
    <div style={{ width: 32, height: 32, borderRadius: 9, background: 'rgba(0,194,168,0.08)', border: '1px solid rgba(0,194,168,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: TEAL }}>
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 10, fontWeight: 600, color: '#3d4d6a', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 500, color: '#c8d3e8' }}>{value}</div>
    </div>
  </div>
);

export const DemandeStatusPage: React.FC = () => {
  const navigate  = useNavigate();
  const location  = useLocation();

  const state = location.state as {
    email?: string; firstName?: string; lastName?: string;
    role?: string; submittedAt?: string;
  } | null;

  const fullName    = state?.firstName && state?.lastName ? `${state.firstName} ${state.lastName}` : '—';
  const email       = state?.email || '—';
  const role        = state?.role  || '—';
  const submittedAt = state?.submittedAt
    ? new Date(state.submittedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div style={S.page}>
      {/* Ambient */}
      <div style={{ position: 'fixed', top: '20%', left: '50%', transform: 'translateX(-50%)', width: 600, height: 400, background: 'radial-gradient(ellipse, rgba(91,106,245,0.07) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <div style={S.card}>
        <div style={S.accentBar} />

        {/* Logo */}
        <div style={S.logo}>
          <div style={S.logoIcon}>A</div>
          <div style={S.logoText}>Audit<span style={{ color: TEAL }}>Pro</span>360</div>
        </div>

        {/* Status icon */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, marginBottom: 32 }}>
          <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Clock size={28} color={AMBER} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.4px', marginBottom: 5 }}>Demande envoyée</div>
            <div style={{ fontSize: 13, color: '#4b5775' }}>Votre dossier est en cours d'examen</div>
          </div>
        </div>

        {/* Status badge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '10px 20px', background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.18)', borderRadius: 12, marginBottom: 28 }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: AMBER, animation: 'pulse 2s infinite' }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: AMBER, textTransform: 'uppercase', letterSpacing: '0.1em' }}>En attente de validation</span>
        </div>

        {/* Info rows */}
        <div style={{ background: '#0a0f1a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, padding: '0 16px', marginBottom: 24 }}>
          <InfoRow icon={<User size={14} />}     label="Demandeur"       value={`${fullName} — ${email}`} />
          <InfoRow icon={<CheckCircle2 size={14} />} label="Rôle demandé" value={role} />
          <InfoRow icon={<Calendar size={14} />}  label="Date de demande" value={submittedAt} />
        </div>

        {/* Info message */}
        <div style={{ padding: '14px 16px', background: 'rgba(91,106,245,0.06)', border: '1px solid rgba(91,106,245,0.15)', borderRadius: 14, marginBottom: 28, fontSize: 13, color: '#7b8db5', lineHeight: 1.6 }}>
          Votre demande a bien été reçue. L'administrateur vous contactera par email une fois la décision prise.
        </div>

        {/* Actions */}
        <button
          onClick={() => navigate('/auth/login')}
          style={{ width: '100%', padding: '12px 0', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, fontSize: 14, fontWeight: 500, color: '#7b8db5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16, transition: 'all 0.15s', boxSizing: 'border-box' }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.07)'; (e.currentTarget as HTMLButtonElement).style.color = '#c8d3e8'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)'; (e.currentTarget as HTMLButtonElement).style.color = '#7b8db5'; }}
        >
          <ArrowLeft size={15} />Retour à la connexion
        </button>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: '#2d3a52' }}>
          <Mail size={12} />contact@avs-bbs.tn
        </div>
      </div>
    </div>
  );
};

