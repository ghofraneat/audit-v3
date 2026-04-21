// src/layouts/AuthLayout.tsx
// Pas de fichier CSS externe — tout est injecté via useEffect
import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';

// ── Injection CSS animations ───────────────────────────────────
const CSS = `
@keyframes authGridMove {
  from { transform: translateY(0); }
  to   { transform: translateY(60px); }
}
@keyframes authDash {
  to { stroke-dashoffset: -120; }
}
@keyframes authScanline {
  0%   { top: -3px; opacity: 0; }
  5%   { opacity: 0.5; }
  95%  { opacity: 0.5; }
  100% { top: 100%; opacity: 0; }
}
@keyframes authPulse {
  0%, 100% { opacity: 0.15; }
  50%       { opacity: 0.35; }
}
@keyframes authFadeUp {
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
}
.auth-grid-anim   { animation: authGridMove 8s linear infinite; }
.auth-dash-1      { animation: authDash 4s linear infinite; }
.auth-dash-2      { animation: authDash 6s linear infinite reverse; }
.auth-dash-3      { animation: authDash 5s linear infinite; }
.auth-dash-v1     { animation: authDash 7s linear infinite; }
.auth-dash-v2     { animation: authDash 5s linear infinite reverse; }
.auth-dash-v3     { animation: authDash 6s linear infinite; }
.auth-pulse-1     { animation: authPulse 3s ease-in-out infinite; }
.auth-pulse-2     { animation: authPulse 4.5s ease-in-out infinite 0.8s; }
.auth-pulse-3     { animation: authPulse 4s ease-in-out infinite 1.5s; }
.auth-pulse-4     { animation: authPulse 3.5s ease-in-out infinite 0.4s; }
.auth-scanline {
  position: absolute; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, transparent, #00c2a8 40%, #5b6af5 60%, transparent);
  animation: authScanline 5s linear infinite;
  pointer-events: none;
}
.auth-content-anim { animation: authFadeUp 0.45s ease both; }
`;

// ── Industrial SVG Background ─────────────────────────────────
const IndustrialBg: React.FC = () => (
  <div style={{ position: 'fixed', inset: 0, background: '#060a10', overflow: 'hidden', zIndex: 0 }}>

    <svg className="auth-bg__svg" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.22 }}
      viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="authGridFine" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#00c2a8" strokeWidth="0.4" />
        </pattern>
        <pattern id="authGridCoarse" width="180" height="180" patternUnits="userSpaceOnUse">
          <path d="M 180 0 L 0 0 0 180" fill="none" stroke="#5b6af5" strokeWidth="0.8" />
        </pattern>
      </defs>

      {/* Grilles */}
      <rect width="100%" height="100%" fill="url(#authGridFine)" className="auth-grid-anim" />
      <rect width="100%" height="100%" fill="url(#authGridCoarse)" opacity={0.5} />

      {/* Lignes horizontales */}
      <line x1="0" y1="150" x2="1440" y2="150" stroke="#00c2a8" strokeWidth="0.6" strokeDasharray="8 6" className="auth-dash-1" />
      <line x1="0" y1="450" x2="1440" y2="450" stroke="#5b6af5" strokeWidth="0.6" strokeDasharray="12 8" className="auth-dash-2" />
      <line x1="0" y1="750" x2="1440" y2="750" stroke="#00c2a8" strokeWidth="0.6" strokeDasharray="8 6"  className="auth-dash-3" />

      {/* Lignes verticales */}
      <line x1="240"  y1="0" x2="240"  y2="900" stroke="#00c2a8" strokeWidth="0.6" strokeDasharray="6 8"  className="auth-dash-v1" />
      <line x1="720"  y1="0" x2="720"  y2="900" stroke="#5b6af5" strokeWidth="0.8" strokeDasharray="10 6" className="auth-dash-v2" />
      <line x1="1200" y1="0" x2="1200" y2="900" stroke="#00c2a8" strokeWidth="0.6" strokeDasharray="6 8"  className="auth-dash-v3" />

      {/* Machine 1 — panneau de contrôle haut gauche */}
      <g className="auth-pulse-1" transform="translate(60,100)">
        <rect width="120" height="70" rx="4" fill="none" stroke="#00c2a8" strokeWidth="0.9" />
        <rect x="8"  y="10" width="14" height="46" rx="2" fill="#00c2a8" opacity="0.14" />
        <rect x="26" y="16" width="14" height="40" rx="2" fill="#00c2a8" opacity="0.10" />
        <rect x="44" y="8"  width="14" height="48" rx="2" fill="#00c2a8" opacity="0.12" />
        <rect x="62" y="20" width="14" height="36" rx="2" fill="#00c2a8" opacity="0.08" />
        <rect x="80" y="12" width="14" height="44" rx="2" fill="#00c2a8" opacity="0.10" />
        <rect x="98" y="18" width="14" height="38" rx="2" fill="#00c2a8" opacity="0.09" />
        <line x1="0" y1="8" x2="120" y2="8" stroke="#00c2a8" strokeWidth="0.5" opacity="0.4" />
      </g>

      {/* Machine 2 — convoyeur haut droite */}
      <g className="auth-pulse-2" transform="translate(1050,80)">
        <rect width="200" height="90" rx="4" fill="none" stroke="#5b6af5" strokeWidth="0.9" />
        {[0,1,2,3].map(i => (
          <rect key={i} x={10 + i * 46} y="12" width="40" height="66" rx="3" fill="#5b6af5" opacity="0.08" />
        ))}
        <line x1="0" y1="78" x2="200" y2="78" stroke="#5b6af5" strokeWidth="0.5" opacity="0.4" />
        {[30, 80, 130, 180].map(cx => (
          <circle key={cx} cx={cx} cy="88" r="6" fill="none" stroke="#5b6af5" strokeWidth="0.7" />
        ))}
      </g>

      {/* Machine 3 — bras robot bas gauche */}
      <g className="auth-pulse-3" transform="translate(40,650)">
        <rect width="130" height="80" rx="4" fill="none" stroke="#5b6af5" strokeWidth="0.9" />
        <line x1="0" y1="20" x2="130" y2="20" stroke="#5b6af5" strokeWidth="0.5" opacity="0.4" />
        <circle cx="24" cy="52" r="16" fill="none" stroke="#5b6af5" strokeWidth="0.8" />
        <circle cx="24" cy="52" r="7"  fill="#5b6af5" opacity="0.12" />
        <rect x="50" y="35" width="70" height="8" rx="2" fill="#5b6af5" opacity="0.12" />
        <rect x="50" y="48" width="55" height="8" rx="2" fill="#5b6af5" opacity="0.10" />
        <rect x="50" y="61" width="65" height="8" rx="2" fill="#5b6af5" opacity="0.09" />
      </g>

      {/* Machine 4 — capteurs bas droite */}
      <g className="auth-pulse-4" transform="translate(1180,680)">
        <rect width="150" height="80" rx="4" fill="none" stroke="#00c2a8" strokeWidth="0.9" />
        {[0,1,2,3,4].map(i => (
          <React.Fragment key={i}>
            <circle cx={18 + i * 28} cy="26" r="8" fill="none" stroke="#00c2a8" strokeWidth="0.8" />
            <circle cx={18 + i * 28} cy="26" r="3" fill="#00c2a8" opacity="0.15" />
          </React.Fragment>
        ))}
        <rect x="10" y="44" width="130" height="6" rx="2" fill="#00c2a8" opacity="0.10" />
        <rect x="10" y="55" width="90"  height="6" rx="2" fill="#00c2a8" opacity="0.08" />
        <rect x="10" y="66" width="110" height="6" rx="2" fill="#00c2a8" opacity="0.09" />
      </g>

      {/* Cercles décoratifs */}
      <circle cx="720" cy="450" r="280" fill="none" stroke="#00c2a8" strokeWidth="0.35" opacity="0.1" />
      <circle cx="720" cy="450" r="380" fill="none" stroke="#5b6af5" strokeWidth="0.35" opacity="0.07" />
    </svg>

    {/* Scanline */}
    <div className="auth-scanline" />

    {/* Vignette */}
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(6,10,16,0.05) 0%, rgba(6,10,16,0.88) 68%)', pointerEvents: 'none' }} />
  </div>
);

// ══════════════════════════════════════════════════════════════
//  AUTH LAYOUT
// ══════════════════════════════════════════════════════════════
export const AuthLayout: React.FC = () => {

  // Injecter les keyframes dans le <head> une seule fois
  useEffect(() => {
    const id = 'auth-bg-styles';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = CSS;
    document.head.appendChild(style);
    return () => { document.getElementById(id)?.remove(); };
  }, []);

  return (
    <div style={{ position: 'relative', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>

      <IndustrialBg />

      <div className="auth-content-anim" style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 420 }}>

        {/* Carte */}
        <div style={{
          background: 'rgba(14,20,32,0.93)',
          border: '1px solid rgba(0,194,168,0.18)',
          borderRadius: 22,
          overflow: 'hidden',
        }}>
          {/* Barre accent */}
          <div style={{ height: 2, background: 'linear-gradient(90deg,#00c2a8,#5b6af5)' }} />

          {/* Logo + badge */}
          <div style={{ padding: '26px 32px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 9, background: 'linear-gradient(135deg,#00c2a8,#5b6af5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, color: '#fff' }}>
                A
              </div>
              <span style={{ fontSize: 17, fontWeight: 700, color: '#fff', letterSpacing: '-0.3px', fontFamily: "'DM Sans',sans-serif" }}>
                Audit<span style={{ color: '#00c2a8' }}>Pro</span>360
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 9, fontWeight: 600, color: '#00c2a8', background: 'rgba(0,194,168,0.08)', border: '1px solid rgba(0,194,168,0.18)', borderRadius: 6, padding: '3px 8px', letterSpacing: '0.06em' }}>
              <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#00c2a8' }} />
              SYSTÈME EN LIGNE
            </div>
          </div>

          {/* Pages enfants */}
          <div style={{ padding: '22px 32px 30px', fontFamily: "'DM Sans',sans-serif" }}>
            <Outlet />
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 14 }}>
          {['SSL sécurisé', 'AVS-BBS · Sagem', 'v2.1.0'].map((item, i) => (
            <React.Fragment key={item}>
              {i > 0 && <span style={{ fontSize: 10, color: '#1a2236' }}>·</span>}
              <span style={{ fontSize: 10, color: '#2d3a52' }}>{item}</span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;

