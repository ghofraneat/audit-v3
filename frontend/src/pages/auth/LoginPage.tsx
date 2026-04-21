// src/pages/auth/LoginPage.tsx
// Fonctionne à l'intérieur du nouveau AuthLayout (logo + bg gérés par le layout)
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Shield, Eye, EyeOff } from 'lucide-react';
import { useAuthStore, UserRole } from '../../store/authStore';
import { authApi } from '../../api';

const TEAL   = '#00c2a8';
const INDIGO = '#5b6af5';

const inputStyle = (focused: boolean): React.CSSProperties => ({
  width: '100%',
  paddingLeft: 40,
  paddingRight: 14,
  paddingTop: 11,
  paddingBottom: 11,
  background: '#0d1524',
  border: `1px solid ${focused ? 'rgba(0,194,168,0.45)' : 'rgba(255,255,255,0.07)'}`,
  borderRadius: 11,
  fontSize: 13,
  color: '#e2e8f0',
  outline: 'none',
  boxSizing: 'border-box' as const,
  fontFamily: 'inherit',
  transition: 'border-color 0.15s',
});

export const LoginPage: React.FC = () => {
  const navigate    = useNavigate();
  const { setAuth } = useAuthStore();

  const [role,     setRole]     = useState<UserRole>('MANAGER');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [focus,    setFocus]    = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await authApi.login(email, password);
      setAuth(data.user, data.accessToken);
      if (data.user.must_change_password) { navigate('/auth/change-password'); return; }
      const routes: Record<string, string> = {
        ADMIN: '/admin/dashboard', MANAGER: '/manager/dashboard',
        AUDITEUR: '/auditeur/planning', SUPERVISEUR: '/superviseur/dashboard',
      };
      navigate(routes[data.user.role] ?? '/');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Email ou mot de passe incorrect.');
    } finally {
      setLoading(false);
    }
  };

  const IconWrap: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: '#3d5068', pointerEvents: 'none', display: 'flex' }}>
      {children}
    </span>
  );

  return (
    <>
      {/* Titre */}
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: 21, fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.4px', marginBottom: 4 }}>
          Connexion
        </div>
        <div style={{ fontSize: 12, color: '#4b5775' }}>
          Accédez à votre espace sécurisé
        </div>
      </div>

      <form onSubmit={handleLogin}>

        {/* Erreur */}
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '9px 13px', fontSize: 12, color: '#f87171', marginBottom: 14 }}>
            {error}
          </div>
        )}

        {/* Rôle */}
        <div style={{ fontSize: 10, fontWeight: 600, color: '#3d5068', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Rôle</div>
        <div style={{ position: 'relative', marginBottom: 14 }}>
          <IconWrap><Shield size={13} /></IconWrap>
          <select value={role} onChange={e => setRole(e.target.value as UserRole)}
            onFocus={() => setFocus('role')} onBlur={() => setFocus(null)}
            style={{ ...inputStyle(focus === 'role'), appearance: 'none', cursor: 'pointer' }}>
            <option value="ADMIN">Administrateur</option>
            <option value="MANAGER">Manager</option>
            <option value="AUDITEUR">Auditeur</option>
            <option value="SUPERVISEUR">Superviseur</option>
          </select>
        </div>

        {/* Email */}
        <div style={{ fontSize: 10, fontWeight: 600, color: '#3d5068', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Email professionnel</div>
        <div style={{ position: 'relative', marginBottom: 14 }}>
          <IconWrap><Mail size={13} /></IconWrap>
          <input type="email" placeholder="votre@email.com" value={email}
            onChange={e => setEmail(e.target.value)} required
            onFocus={() => setFocus('email')} onBlur={() => setFocus(null)}
            style={inputStyle(focus === 'email')} />
        </div>

        {/* Mot de passe */}
        <div style={{ fontSize: 10, fontWeight: 600, color: '#3d5068', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Mot de passe</div>
        <div style={{ position: 'relative', marginBottom: 18 }}>
          <IconWrap><Lock size={13} /></IconWrap>
          <input type={showPass ? 'text' : 'password'} placeholder="••••••••" value={password}
            onChange={e => setPassword(e.target.value)} required
            onFocus={() => setFocus('pass')} onBlur={() => setFocus(null)}
            style={{ ...inputStyle(focus === 'pass'), paddingRight: 40 }} />
          <button type="button" onClick={() => setShowPass(v => !v)}
            style={{ position: 'absolute', right: 11, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#3d5068', cursor: 'pointer', display: 'flex', padding: 3 }}>
            {showPass ? <EyeOff size={13} /> : <Eye size={13} />}
          </button>
        </div>

        {/* Remember + Forgot */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#4b5775', cursor: 'pointer' }}>
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
              style={{ width: 13, height: 13, accentColor: TEAL }} />
            Se souvenir de moi
          </label>
          <button type="button" onClick={() => navigate('/auth/forgot-password')}
            style={{ fontSize: 12, fontWeight: 600, color: TEAL, background: 'none', border: 'none', cursor: 'pointer' }}>
            Oublié ?
          </button>
        </div>

        {/* Submit */}
        <button type="submit" disabled={loading}
          style={{
            width: '100%', padding: '12px 0',
            background: `linear-gradient(135deg, ${TEAL}, ${INDIGO})`,
            border: 'none', borderRadius: 11,
            fontSize: 13, fontWeight: 600, color: '#fff',
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
            opacity: loading ? 0.7 : 1, transition: 'opacity 0.15s',
            letterSpacing: '0.01em', boxSizing: 'border-box' as const,
          }}>
          {loading ? 'Connexion...' : 'Se connecter'}
          {!loading && <ArrowRight size={15} />}
        </button>
      </form>

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '20px 0' }}>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.06)' }} />
        <span style={{ fontSize: 10, color: '#1e2a3a', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600 }}>ou</span>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.06)' }} />
      </div>

      <div style={{ textAlign: 'center', fontSize: 12, color: '#3d4d6a' }}>
        Pas encore de compte ?{' '}
        <button onClick={() => navigate('/auth/register')}
          style={{ color: INDIGO, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', fontSize: 12 }}>
          Faire une demande →
        </button>
      </div>
    </>
  );
};

