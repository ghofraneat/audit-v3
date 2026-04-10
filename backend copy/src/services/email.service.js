// src/services/email.service.js
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   parseInt(process.env.SMTP_PORT) || 587,
  secure: false, // TLS
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

// ─────────────────────────────────────────
//  Envoyer email de bienvenue après acceptation
// ─────────────────────────────────────────
const sendWelcomeEmail = async ({ to, firstName, lastName, role, temporaryPassword }) => {
  const roleLabels = {
    MANAGER:     'Manager',
    AUDITEUR:    'Auditeur',
    SUPERVISEUR: 'Superviseur',
    ADMIN:       'Administrateur',
  };

  await transporter.sendMail({
    from:    `"${process.env.APP_NAME || 'Audit Platform'}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject: `✅ Votre compte ${process.env.APP_NAME || 'Audit Platform'} a été créé`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 32px; border-radius: 16px;">
        
        <div style="text-align: center; margin-bottom: 32px;">
          <h1 style="color: #4f46e5; font-size: 24px; margin: 0;">AuditPro360</h1>
        </div>

        <div style="background: white; border-radius: 12px; padding: 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <h2 style="color: #1e293b; margin-top: 0;">Bienvenue, ${firstName} ${lastName} 👋</h2>
          
          <p style="color: #64748b; line-height: 1.6;">
            Votre demande d'accès a été <strong style="color: #16a34a;">acceptée</strong>. 
            Votre compte est maintenant actif sur la plateforme.
          </p>

          <div style="background: #f1f5f9; border-radius: 8px; padding: 20px; margin: 24px 0;">
            <p style="margin: 0 0 8px 0; color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em;">Vos identifiants de connexion</p>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Rôle</td>
                <td style="padding: 8px 0; font-weight: bold; color: #4f46e5;">${roleLabels[role] || role}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Email</td>
                <td style="padding: 8px 0; font-weight: bold; color: #1e293b;">${to}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 14px;">Mot de passe temporaire</td>
                <td style="padding: 8px 0;">
                  <code style="background: #4f46e5; color: white; padding: 4px 12px; border-radius: 6px; font-size: 16px; font-weight: bold; letter-spacing: 0.05em;">
                    ${temporaryPassword}
                  </code>
                </td>
              </tr>
            </table>
          </div>

          <div style="background: #fef3c7; border: 1px solid #fde68a; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
            <p style="margin: 0; color: #92400e; font-size: 13px;">
              ⚠️ <strong>Important :</strong> Ce mot de passe est temporaire. 
              Vous devrez le changer dès votre première connexion.
            </p>
          </div>

          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/login" 
             style="display: block; text-align: center; background: #4f46e5; color: white; padding: 14px 32px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 15px;">
            Se connecter →
          </a>
        </div>

        <p style="text-align: center; color: #94a3b8; font-size: 12px; margin-top: 24px;">
          ${process.env.APP_NAME || 'Audit Platform'} — Ne pas répondre à cet email
        </p>
      </div>
    `,
  });
};

// ─────────────────────────────────────────
//  Envoyer email de refus
// ─────────────────────────────────────────
const sendRefusalEmail = async ({ to, firstName, lastName }) => {
  await transporter.sendMail({
    from:    `"${process.env.APP_NAME || 'Audit Platform'}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
    to,
    subject: `Votre demande d'accès — ${process.env.APP_NAME || 'Audit Platform'}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 32px; border-radius: 16px;">
        <div style="background: white; border-radius: 12px; padding: 32px;">
          <h2 style="color: #1e293b;">Bonjour ${firstName} ${lastName},</h2>
          <p style="color: #64748b; line-height: 1.6;">
            Après examen de votre dossier, nous ne sommes pas en mesure de donner suite 
            à votre demande d'accès à la plateforme.
          </p>
          <p style="color: #64748b; line-height: 1.6;">
            Pour plus d'informations, contactez l'administrateur : 
            <a href="mailto:${process.env.ADMIN_EMAIL}" style="color: #4f46e5;">${process.env.ADMIN_EMAIL}</a>
          </p>
        </div>
      </div>
    `,
  });
};

module.exports = { sendWelcomeEmail, sendRefusalEmail };