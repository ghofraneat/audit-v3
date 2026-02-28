'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('resultat_audits', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      audit_id: {
        type: Sequelize.INTEGER
      },
      critere_id: {
        type: Sequelize.INTEGER
      },
      reponse: {
        type: Sequelize.STRING
      },
      commentaire: {
        type: Sequelize.TEXT
      },
      points_obtenus: {
        type: Sequelize.FLOAT
      },
      photo_url: {
        type: Sequelize.STRING
      },
      saisi_par: {
        type: Sequelize.INTEGER
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('resultat_audits');
  }
};