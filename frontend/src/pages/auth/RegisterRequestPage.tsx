// src/pages/auth/RegisterRequestPage.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import { registrationApi } from '../../api';

const TEAL   = '#00c2a8';
const INDIGO = '#5b6af5';

const inputStyle = (focused: boolean): React.CSSProperties => ({
  width: '100%',
  padding: '11px 13px',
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

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 600, color: '#3d5068', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
    {children}
  </div>
);

export const RegisterRequestPage: React.FC = () => {
  const navigate = useNavigate();

  const [selectedRole,  setSelectedRole]  = useState<'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR'>('MANAGER');
  const [firstName,     setFirstName]     = useState('');
  const [lastName,      setLastName]      = useState('');
  const [email,         setEmail]         = useState('');
  const [justification, setJustification] = useState('');
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState('');
  const [focus,         setFocus]         = useState<string | null>(null);

  const roles: { id: 'MANAGER' | 'AUDITEUR' | 'SUPERVISEUR'; label: string; icon: React.ReactNode }[] = [
    {
      id: 'MANAGER',
      label: 'Manager',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>
        </svg>
      ),
    },
    {
      id: 'AUDITEUR',
      label: 'Auditeur',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
        </svg>
      ),
    },
    {
      id: 'SUPERVISEUR',
      label: 'Superviseur',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
        </svg>
      ),
    },
  ];

  const handleSubmit = async () => {
    setError('');
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    setLoading(true);
    try {
      await registrationApi.submit({
        first_name: firstName.trim(), last_name: lastName.trim(),
        email: email.trim(), requested_role: selectedRole,
        justification: justification.trim() || undefined,
      });
      navigate('/auth/status', {
        state: { email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(), role: selectedRole, submittedAt: new Date().toISOString() },
      });
    } catch (err: any) {
      setError(err.response?.data?.message || "Erreur lors de l'envoi. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ fontFamily: "'DM Sans', sans-serif", display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* Titre */}
      <div style={{ marginBottom: 4 }}>
        <div style={{ fontSize: 21, fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.4px', marginBottom: 4 }}>
          Demande de compte
        </div>
        <div style={{ fontSize: 12, color: '#4b5775' }}>
          L'administrateur validera votre demande
        </div>
      </div>

      {/* Erreur */}
      {error && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '9px 13px', fontSize: 12, color: '#f87171' }}>
          {error}
        </div>
      )}

      {/* Nom + Prénom */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <Label>Nom</Label>
          <input type="text" placeholder="Ben Ali" value={lastName}
            onChange={e => setLastName(e.target.value)}
            onFocus={() => setFocus('nom')} onBlur={() => setFocus(null)}
            style={inputStyle(focus === 'nom')} />
        </div>
        <div>
          <Label>Prénom</Label>
          <input type="text" placeholder="Rami" value={firstName}
            onChange={e => setFirstName(e.target.value)}
            onFocus={() => setFocus('prenom')} onBlur={() => setFocus(null)}
            style={inputStyle(focus === 'prenom')} />
        </div>
      </div>

      {/* Email */}
      <div>
        <Label>Email professionnel</Label>
        <input type="email" placeholder="rami.benali@avs.tn" value={email}
          onChange={e => setEmail(e.target.value)}
          onFocus={() => setFocus('email')} onBlur={() => setFocus(null)}
          style={inputStyle(focus === 'email')} />
      </div>

      {/* Rôle */}
      <div>
        <Label>Rôle souhaité</Label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {roles.map(role => {
            const active = selectedRole === role.id;
            return (
              <button key={role.id} type="button" onClick={() => setSelectedRole(role.id)}
                style={{
                  padding: '14px 8px',
                  background: active ? 'rgba(0,194,168,0.08)' : '#0d1524',
                  border: `1px solid ${active ? 'rgba(0,194,168,0.45)' : 'rgba(255,255,255,0.07)'}`,
                  borderRadius: 12,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  transition: 'all 0.15s',
                  outline: 'none',
                }}>
                <span style={{ color: active ? TEAL : '#3d5068', display: 'flex' }}>
                  {role.icon}
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, color: active ? TEAL : '#4b5775', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {role.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Justification */}
      <div>
        <Label>Justification <span style={{ color: '#2d3a52', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optionnel)</span></Label>
        <textarea
          placeholder="Précisez votre mission ou département..."
          value={justification}
          onChange={e => setJustification(e.target.value)}
          onFocus={() => setFocus('justif')} onBlur={() => setFocus(null)}
          rows={3}
          style={{
            ...inputStyle(focus === 'justif'),
            resize: 'none',
            paddingTop: 11,
            lineHeight: 1.5,
          }}
        />
      </div>

      {/* Submit */}
      <button type="button" onClick={handleSubmit} disabled={loading}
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
        {loading ? 'Envoi en cours...' : 'Envoyer la demande'}
        {!loading && <Send size={14} />}
      </button>

      {/* Retour */}
      <button type="button" onClick={() => navigate('/auth/login')}
        style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, color: '#3d5068', transition: 'color 0.15s' }}
        onMouseEnter={e => (e.currentTarget.style.color = '#6b7f9a')}
        onMouseLeave={e => (e.currentTarget.style.color = '#3d5068')}>
        <ArrowLeft size={13} />
        Retour à la connexion
      </button>
    </div>
  );
};

