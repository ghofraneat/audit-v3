// src/routes/equipements.routes.js
const express        = require('express');
const sequelize      = require('../config/database');
const { QueryTypes } = require('sequelize');
const { authenticateToken, requireRole } = require('./auth.routes');

const router = express.Router();

// ── GET /api/equipements ─────────────────────────────────────
router.get('/', authenticateToken, requireRole('ADMIN', 'MANAGER', 'AUDITEUR'), async (req, res) => {
  try {
    const equipements = await sequelize.query(`
      SELECT e.id, e.name, e.identifier,
             COALESCE(e.ssh_host, e.ip_address) AS ssh_host,
             e.ssh_user, e.ssh_port,
             z.name AS zone_name, z.id AS zone_id
      FROM equipements e
      LEFT JOIN zones z ON z.id = e.zone_id
      ORDER BY z.name, e.name
    `, { type: QueryTypes.SELECT });

    return res.status(200).json({ equipements });
  } catch (err) {
    console.error('[GET /equipements]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// ── GET /api/equipements/:id ─────────────────────────────────
router.get('/:id', authenticateToken, requireRole('ADMIN', 'MANAGER', 'AUDITEUR'), async (req, res) => {
  try {
    const [eq] = await sequelize.query(`
      SELECT e.*, z.name AS zone_name
      FROM equipements e
      LEFT JOIN zones z ON z.id = e.zone_id
      WHERE e.id = :id
    `, { replacements: { id: req.params.id }, type: QueryTypes.SELECT });

    if (!eq) return res.status(404).json({ message: 'Équipement introuvable.' });
    return res.status(200).json(eq);
  } catch (err) {
    console.error('[GET /equipements/:id]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

// ── PATCH /api/equipements/:id/ssh ───────────────────────────
// Appelé depuis SSHConnectModal.tsx après scan QR
// Met à jour l'IP SSH de l'équipement en base
router.patch('/:id/ssh', authenticateToken, requireRole('MANAGER', 'AUDITEUR'), async (req, res) => {
  try {
    const { ssh_host, ssh_user, ssh_port } = req.body;
    const { id } = req.params;

    if (!ssh_host) {
      return res.status(400).json({ message: 'ssh_host est requis.' });
    }

    await sequelize.query(
      `UPDATE equipements
       SET ssh_host    = :sshHost,
           ssh_user    = :sshUser,
           ssh_port    = :sshPort,
           "updatedAt" = NOW()
       WHERE id = :id`,
      {
        replacements: {
          sshHost: ssh_host,
          sshUser: ssh_user || 'auditeur',
          sshPort: parseInt(ssh_port) || 22,
          id:      parseInt(id),
        },
        type: QueryTypes.UPDATE,
      }
    );

    return res.status(200).json({
      message:  'Configuration SSH mise à jour.',
      ssh_host,
      ssh_user: ssh_user || 'auditeur',
    });
  } catch (err) {
    console.error('[PATCH /equipements/:id/ssh]', err);
    return res.status(500).json({ message: 'Erreur interne.', detail: err.message });
  }
});

module.exports = router;