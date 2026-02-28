const { DataTypes } = require('sequelize');
const sequelize = require('../config/database'); // Votre connexion

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: { isEmail: true }
    },
    password: {
        type: DataTypes.STRING,
        allowNull: true // Important: NULL tant que l'admin n'a pas accepté
    },
    role: {
        type: DataTypes.ENUM('manager', 'auditeur', 'superviseur', 'admin'),
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('pending', 'approved', 'rejected'),
        defaultValue: 'pending'
    },
    mustChangePassword: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    timestamps: true, // Crée automatiquement createdAt et updatedAt
    underscored: true // Utilise created_at au lieu de createdAt dans la BDD
});