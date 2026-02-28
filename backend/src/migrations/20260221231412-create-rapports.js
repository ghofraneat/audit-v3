'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rapports', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      audit_id: {
        type: Sequelize.INTEGER
      },
      taux_conformite: {
        type: Sequelize.FLOAT
      },
      nb_non_conformites: {
        type: Sequelize.INTEGER
      },
      nb_actions_ouvertes: {
        type: Sequelize.INTEGER
      },
      score_risque: {
        type: Sequelize.FLOAT
      },
      fichier_pdf: {
        type: Sequelize.STRING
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
    await queryInterface.dropTable('rapports');
  }
};