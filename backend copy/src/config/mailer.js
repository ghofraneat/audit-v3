// src/config/mailer.js
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,     // smtp.gmail.com
  port:   parseInt(process.env.SMTP_PORT || '587'),
  secure: false,                     // false pour TLS port 587
  auth: {
    user: process.env.SMTP_USER,     // issraboussaffa224@gmail.com
    pass: process.env.SMTP_PASSWORD, // sfid suzs nyim urwq  ← App Password Gmail
  },
});

transporter.verify((err) => {
  if (err) console.error('❌ Mailer Gmail non connecté:', err.message);
  else     console.log('✅ Mailer Gmail prêt');
});

const sendResetEmail = async (toEmail, toName, resetUrl) => {
  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f1f5f9; margin: 0; padding: 0; }
    .wrapper { max-width: 520px; margin: 40px auto; background: #fff; border-radius: 24px;
               box-shadow: 0 4px 32px rgba(0,0,0,0.08); overflow: hidden; }
    .header  { background: linear-gradient(135deg, #2563eb, #4f46e5); padding: 40px 32px; text-align: center; }
    .header h1 { color: #fff; margin: 0; font-size: 22px; font-weight: 800; }
    .header p  { color: rgba(255,255,255,0.75); margin: 8px 0 0; font-size: 13px; }
    .body    { padding: 40px 32px; }
    .body p  { color: #475569; font-size: 14px; line-height: 1.7; margin: 0 0 16px; }
    .name    { font-weight: 700; color: #0f172a; }
    .btn     { display: block; width: fit-content; margin: 28px auto; padding: 14px 36px;
               background: linear-gradient(135deg, #2563eb, #4f46e5); color: #fff !important;
               border-radius: 14px; font-weight: 700; font-size: 14px; text-decoration: none;
               box-shadow: 0 8px 24px rgba(37,99,235,0.3); }
    .warning { background: #fef9c3; border: 1px solid #fde047; border-radius: 10px;
               padding: 12px 16px; font-size: 12px; color: #854d0e; margin-top: 20px; }
    .footer  { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 32px;
               text-align: center; font-size: 11px; color: #94a3b8; }
    .url     { word-break: break-all; font-size: 11px; color: #94a3b8; margin-top: 12px; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>🔐 AuditPro360</h1>
      <p>Réinitialisation de mot de passe</p>
    </div>
    <div class="body">
      <p>Bonjour <span class="name">${toName || 'Utilisateur'}</span>,</p>
      <p>Nous avons reçu une demande de réinitialisation de mot de passe pour <strong>${toEmail}</strong>.</p>
      <p>Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe :</p>
      <a href="${resetUrl}" class="btn">Réinitialiser mon mot de passe</a>
      <div class="warning">
        ⚠️ Ce lien est valable <strong>1 heure</strong> uniquement.<br />
        Si vous n'avez pas fait cette demande, ignorez cet email.
      </div>
      <p class="url">Lien : <a href="${resetUrl}">${resetUrl}</a></p>
    </div>
    <div class="footer">
      © ${new Date().getFullYear()} AuditPro360 — Système d'audit interne
    </div>
  </div>
</body>
</html>`;

  await transporter.sendMail({
    from:    `"AuditPro360" <${process.env.SMTP_FROM}>`,
    to:      toEmail,
    subject: '🔐 Réinitialisation de votre mot de passe — AuditPro360',
    html,
  });
};

module.exports = { transporter, sendResetEmail };