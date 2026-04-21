// src/components/shared/ChatbotWidget.tsx
import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Loader2, Bot, User, Minimize2 } from 'lucide-react';
import api from '../../api';

interface Message {
  role: 'user' | 'bot';
  text: string;
  time: string;
}

const fmtTime = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

const SUGGESTIONS = [
  'Score de conformité',
  'Non-conformités',
  'Actions en retard',
  'Prochains audits',
  'Zones à risque',
  'Recommandations',
];

export const ChatbotWidget: React.FC = () => {
  const [open,     setOpen]     = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'bot',
      text: '👋 Bonjour ! Je suis votre assistant AuditPro360.\nJe peux vous aider avec vos audits, non-conformités, actions et planifications.\n\nQue souhaitez-vous savoir ?',
      time: fmtTime(),
    },
  ]);
  const [input,   setInput]   = useState('');
  const [loading, setLoading] = useState(false);
  const [unread,  setUnread]  = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [open, messages]);

  const send = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: msg, time: fmtTime() }]);
    setLoading(true);

    try {
      const res = await api.post('/chatbot', { message: msg });
      const reply = res.data.reply || 'Je n\'ai pas de réponse pour cela.';
      setMessages(prev => [...prev, { role: 'bot', text: reply, time: fmtTime() }]);
      if (!open) setUnread(n => n + 1);
    } catch {
      setMessages(prev => [...prev, {
        role: 'bot',
        text: '❌ Erreur de connexion. Vérifiez que le backend est démarré.',
        time: fmtTime(),
      }]);
    }
    setLoading(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  // Format texte avec gras (**text**)
  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={i}>
          {parts.map((part, j) =>
            j % 2 === 1
              ? <strong key={j} style={{ color: '#f1f5f9', fontWeight: 800 }}>{part}</strong>
              : <span key={j}>{part}</span>
          )}
          {i < text.split('\n').length - 1 && <br />}
        </span>
      );
    });
  };

  return (
    <>
      {/* ── Bouton flottant ── */}
      <div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 9999 }}>
        {!open && (
          <button
            onClick={() => setOpen(true)}
            style={{
              width: 56, height: 56, borderRadius: '50%',
              background: 'linear-gradient(135deg, #22c55e, #06b6d4)',
              border: 'none', cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 24px rgba(34,197,94,0.5)',
              transition: 'transform .2s',
              position: 'relative',
            }}
            onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.1)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
          >
            <MessageCircle style={{ width: 26, height: 26, color: '#fff' }} />
            {unread > 0 && (
              <span style={{
                position: 'absolute', top: -4, right: -4,
                width: 20, height: 20, borderRadius: '50%',
                background: '#f43f5e', color: '#fff',
                fontSize: 10, fontWeight: 900,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid #0f172a',
              }}>{unread}</span>
            )}
          </button>
        )}

        {/* ── Fenêtre chat ── */}
        {open && (
          <div style={{
            width: 360, height: 520, borderRadius: 20,
            background: 'rgba(15,23,42,0.97)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
            backdropFilter: 'blur(16px)',
          }}>

            {/* Header */}
            <div style={{
              padding: '14px 16px',
              background: 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(6,182,212,0.1))',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 12,
                background: 'linear-gradient(135deg, #22c55e, #06b6d4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Bot style={{ width: 18, height: 18, color: '#fff' }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#f1f5f9' }}>Assistant AuditPro360</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }} />
                  <span style={{ fontSize: 10, color: '#64748b' }}>En ligne · Données temps réel</span>
                </div>
              </div>
              <button onClick={() => setOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', padding: 4 }}>
                <X style={{ width: 18, height: 18 }} />
              </button>
            </div>

            {/* Messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {messages.map((m, i) => (
                <div key={i} style={{
                  display: 'flex', gap: 8,
                  flexDirection: m.role === 'user' ? 'row-reverse' : 'row',
                  alignItems: 'flex-end',
                }}>
                  {/* Avatar */}
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                    background: m.role === 'bot'
                      ? 'linear-gradient(135deg, #22c55e, #06b6d4)'
                      : 'rgba(99,102,241,0.3)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {m.role === 'bot'
                      ? <Bot style={{ width: 14, height: 14, color: '#fff' }} />
                      : <User style={{ width: 14, height: 14, color: '#a78bfa' }} />
                    }
                  </div>

                  {/* Bulle */}
                  <div style={{ maxWidth: '78%' }}>
                    <div style={{
                      padding: '9px 13px',
                      borderRadius: m.role === 'bot' ? '16px 16px 16px 4px' : '16px 16px 4px 16px',
                      background: m.role === 'bot'
                        ? 'rgba(255,255,255,0.05)'
                        : 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(6,182,212,0.15))',
                      border: m.role === 'bot'
                        ? '1px solid rgba(255,255,255,0.06)'
                        : '1px solid rgba(34,197,94,0.2)',
                      fontSize: 12, color: '#cbd5e1', lineHeight: 1.6,
                    }}>
                      {formatText(m.text)}
                    </div>
                    <div style={{
                      fontSize: 9, color: '#334155', marginTop: 3,
                      textAlign: m.role === 'user' ? 'right' : 'left',
                    }}>{m.time}</div>
                  </div>
                </div>
              ))}

              {loading && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%',
                    background: 'linear-gradient(135deg, #22c55e, #06b6d4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <Bot style={{ width: 14, height: 14, color: '#fff' }} />
                  </div>
                  <div style={{
                    padding: '10px 14px', borderRadius: '16px 16px 16px 4px',
                    background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex', gap: 5, alignItems: 'center',
                  }}>
                    {[0, 1, 2].map(i => (
                      <span key={i} style={{
                        width: 6, height: 6, borderRadius: '50%', background: '#22c55e',
                        animation: `bounce 1s ease infinite ${i * 0.15}s`,
                      }} />
                    ))}
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Suggestions */}
            {messages.length <= 2 && (
              <div style={{ padding: '0 14px 8px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SUGGESTIONS.map(s => (
                  <button key={s} onClick={() => send(s)}
                    style={{
                      fontSize: 10, padding: '4px 10px', borderRadius: 8,
                      background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)',
                      color: '#22c55e', cursor: 'pointer', fontWeight: 600,
                      transition: 'all .15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(34,197,94,0.18)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'rgba(34,197,94,0.08)')}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <div style={{
              padding: '10px 14px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex', gap: 8, alignItems: 'flex-end',
            }}>
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Posez votre question..."
                rows={1}
                style={{
                  flex: 1, background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 12, padding: '9px 12px',
                  color: '#e2e8f0', fontSize: 12, outline: 'none',
                  resize: 'none', fontFamily: 'inherit', lineHeight: 1.5,
                  maxHeight: 80, overflowY: 'auto',
                }}
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || loading}
                style={{
                  width: 36, height: 36, borderRadius: 10, border: 'none',
                  background: input.trim() && !loading
                    ? 'linear-gradient(135deg, #22c55e, #06b6d4)'
                    : 'rgba(255,255,255,0.05)',
                  cursor: input.trim() && !loading ? 'pointer' : 'not-allowed',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, transition: 'all .2s',
                }}
              >
                {loading
                  ? <Loader2 style={{ width: 16, height: 16, color: '#64748b', animation: 'spin 1s linear infinite' }} />
                  : <Send style={{ width: 16, height: 16, color: input.trim() ? '#fff' : '#475569' }} />
                }
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Animation CSS */}
      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 1; }
          30% { transform: translateY(-6px); opacity: 0.6; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
};

