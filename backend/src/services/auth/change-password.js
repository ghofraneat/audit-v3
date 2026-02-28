import bcrypt from 'bcrypt';

// Route : PUT /auth/change-password
app.put('/auth/change-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  try {
    // 1️⃣ Récupérer l'utilisateur avec son hash en BDD
    const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });

    // 2️⃣ Comparer le mot de passe actuel avec le hash en BDD
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Mot de passe temporaire incorrect.' });
    }

    // 3️⃣ Hasher le nouveau mot de passe
    const saltRounds = 12;
    const newHash = await bcrypt.hash(newPassword, saltRounds);

    // 4️⃣ Mettre à jour en BDD
    await db.query(
      'UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2',
      [newHash, userId]
    );

    return res.status(200).json({ message: 'Mot de passe mis à jour avec succès.' });

  } catch (err) {
    return res.status(500).json({ message: 'Erreur serveur.' });
  }
});