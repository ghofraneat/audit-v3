const User = require('../models/users');
const bcrypt = require('bcryptjs');
const sendEmail = require('../config/mailer');

exports.approveUser = async (req, res) => {
    try {
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });

        const tempPassword = Math.random().toString(36).slice(-10);
        const hashedPassword = await bcrypt.hash(tempPassword, 10);

        user.status = 'approved';
        user.password = hashedPassword;
        await user.save();

        await sendEmail(user.email, "Compte Approuvé", 
            `Votre compte est actif. Utilisez ce mot de passe temporaire : <b>${tempPassword}</b> pour vous connecter.`);

        res.json({ message: "Utilisateur approuvé et email envoyé." });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.rejectUser = async (req, res) => {
    const user = await User.findByPk(req.params.id);
    await sendEmail(user.email, "Compte Refusé", "Désolé, votre demande a été refusée.");
    await user.destroy();
    res.json({ message: "Utilisateur rejeté." });
};