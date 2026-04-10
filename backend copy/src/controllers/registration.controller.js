// src/controllers/registration.controller.js
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');
const bcrypt         = require('bcryptjs');
const crypto         = require('crypto');
const { sendWelcomeEmail, sendRefusalEmail } = require('../services/email.service');

// POST /api/registration-requests  (public)
const submit = async (req, res) => {
  try {
    const { first_name, last_name, email, requested_role, justification } = req.body;

    if (!first_name || !last_name || !email || !requested_role)
      return res.status(400).json({ message: 'Tous les champs obligatoires doivent être remplis.' });

    const validRoles = ['MANAGER', 'AUDITEUR', 'SUPERVISEUR'];
    if (!validRoles.includes(requested_role))
      return res.status(400).json({ message: 'Rôle invalide.' });

    const [existingUser] = await sequelize.query(
      `SELECT id FROM users WHERE email = :email LIMIT 1`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );
    if (existingUser)
      return res.status(409).json({ message: 'Un compte avec cet email existe déjà.' });

    const [existingRequest] = await sequelize.query(
      `SELECT id, status FROM registration_requests WHERE email = :email ORDER BY created_at DESC LIMIT 1`,
      { replacements: { email: email.toLowerCase().trim() }, type: QueryTypes.SELECT }
    );

    if (existingRequest) {
      if (existingRequest.status === 'REFUSED') {
        await sequelize.query(
          `DELETE FROM registration_requests WHERE id = :id`,
          { replacements: { id: existingRequest.id }, type: QueryTypes.DELETE }
        );
      } else if (existingRequest.status === 'PENDING') {
        return res.status(409).json({ message: 'Une demande est déjà en attente pour cet email.' });
      } else if (existingRequest.status === 'ACCEPTED') {
        return res.status(409).json({ message: 'Une demande a déjà été acceptée pour cet email.' });
      }
    }

    await sequelize.query(
      `INSERT INTO registration_requests (first_name, last_name, email, requested_role, justification, status, created_at)
       VALUES (:first_name, :last_name, :email, :requested_role, :justification, 'PENDING', NOW())`,
      {
        replacements: {
          first_name:    first_name.trim(),
          last_name:     last_name.trim(),
          email:         email.toLowerCase().trim(),
          requested_role,
          justification: justification || null,
        },
        type: QueryTypes.INSERT,
      }
    );

    return res.status(201).json({ message: 'Demande envoyée avec succès.' });
  } catch (err) {
    console.error('[registrationController] submit error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// GET /api/registration-requests
const getAll = async (req, res) => {
  try {
    const { status } = req.query;
    const where  = status ? `WHERE status = :status` : `WHERE status = 'PENDING'`;
    const params = status ? { status } : {};

    const requests = await sequelize.query(
      `SELECT id, first_name, last_name, email, requested_role, justification, status, created_at
       FROM registration_requests ${where} ORDER BY created_at DESC`,
      { replacements: params, type: QueryTypes.SELECT }
    );
    return res.status(200).json(requests);
  } catch (err) {
    console.error('[registrationController] getAll error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// PATCH /api/registration-requests/:id/accept
const accept = async (req, res) => {
  try {
    const { id } = req.params;

    const [request] = await sequelize.query(
      `SELECT * FROM registration_requests WHERE id = :id AND status = 'PENDING' LIMIT 1`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!request)
      return res.status(404).json({ message: 'Demande introuvable ou déjà traitée.' });

    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const passwordHash      = await bcrypt.hash(temporaryPassword, 12);
    const fullName          = `${request.first_name} ${request.last_name}`;

    await sequelize.query(
      `INSERT INTO users (name, email, password_hash, role, is_active, must_change_password, created_at)
       VALUES (:name, :email, :password_hash, :role, true, true, NOW())`,
      {
        replacements: {
          name:          fullName,
          email:         request.email,
          password_hash: passwordHash,
          role:          request.requested_role,
        },
        type: QueryTypes.INSERT,
      }
    );

    await sequelize.query(
      `UPDATE registration_requests
       SET status = 'ACCEPTED', processed_at = NOW(), processed_by = :processedBy WHERE id = :id`,
      { replacements: { id, processedBy: req.user.id }, type: QueryTypes.UPDATE }
    );

    try {
      await sendWelcomeEmail({
        to:                request.email,
        firstName:         request.first_name,
        lastName:          request.last_name,
        role:              request.requested_role,
        temporaryPassword,
      });
      console.log(`📧 Email envoyé à ${request.email}`);
    } catch (emailErr) {
      console.error('⚠️ Email non envoyé :', emailErr.message);
    }

    return res.status(200).json({ message: `Compte créé pour ${fullName}.`, temporaryPassword });
  } catch (err) {
    console.error('[registrationController] accept error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// PATCH /api/registration-requests/:id/refuse
const refuse = async (req, res) => {
  try {
    const { id } = req.params;

    const [request] = await sequelize.query(
      `SELECT * FROM registration_requests WHERE id = :id AND status = 'PENDING' LIMIT 1`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!request)
      return res.status(404).json({ message: 'Demande introuvable ou déjà traitée.' });

    await sequelize.query(
      `UPDATE registration_requests
       SET status = 'REFUSED', processed_at = NOW(), processed_by = :processedBy WHERE id = :id`,
      { replacements: { id, processedBy: req.user.id }, type: QueryTypes.UPDATE }
    );

    try {
      await sendRefusalEmail({ to: request.email, firstName: request.first_name, lastName: request.last_name });
    } catch (emailErr) {
      console.error('⚠️ Email non envoyé :', emailErr.message);
    }

    return res.status(200).json({ message: 'Demande refusée.' });
  } catch (err) {
    console.error('[registrationController] refuse error:', err);
    return res.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

// POST /api/registration-requests/:id/resend-welcome
const resendWelcome = async (req, res) => {
  try {
    const { id } = req.params;

    const [request] = await sequelize.query(
      `SELECT * FROM registration_requests WHERE id = :id AND status = 'ACCEPTED' LIMIT 1`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!request) return res.status(404).json({ message: 'Demande introuvable.' });

    // Nouveau mot de passe temporaire
    const temporaryPassword = crypto.randomBytes(5).toString('hex') + 'A1!';
    const passwordHash      = await bcrypt.hash(temporaryPassword, 12);

    await sequelize.query(
      `UPDATE users SET password_hash = :passwordHash, must_change_password = true WHERE email = :email`,
      { replacements: { passwordHash, email: request.email }, type: QueryTypes.UPDATE }
    );

    await sendWelcomeEmail({
      to:                request.email,
      firstName:         request.first_name,
      lastName:          request.last_name,
      role:              request.requested_role,
      temporaryPassword,
    });

    return res.status(200).json({ message: 'Email renvoyé avec succès.', temporaryPassword });
  } catch (err) {
    console.error('[registrationController] resendWelcome error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

// POST /api/registration-requests/:id/resend-refusal
const resendRefusal = async (req, res) => {
  try {
    const { id } = req.params;

    const [request] = await sequelize.query(
      `SELECT * FROM registration_requests WHERE id = :id AND status = 'REFUSED' LIMIT 1`,
      { replacements: { id }, type: QueryTypes.SELECT }
    );
    if (!request) return res.status(404).json({ message: 'Demande introuvable.' });

    await sendRefusalEmail({ to: request.email, firstName: request.first_name, lastName: request.last_name });

    return res.status(200).json({ message: 'Email de refus renvoyé.' });
  } catch (err) {
    console.error('[registrationController] resendRefusal error:', err);
    return res.status(500).json({ message: 'Erreur interne.' });
  }
};

module.exports = { submit, getAll, accept, refuse, resendWelcome, resendRefusal };