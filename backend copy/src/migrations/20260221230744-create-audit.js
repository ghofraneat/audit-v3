'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('audits', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      planification_id: {
        type: Sequelize.INTEGER
      },
      auditeur_id: {
        type: Sequelize.INTEGER
      },
      type_audit: {
        type: Sequelize.STRING
      },
      statut: {
        type: Sequelize.STRING
      },
      score: {
        type: Sequelize.FLOAT
      },
      total_checks: {
        type: Sequelize.INTEGER
      },
      checks_ok: {
        type: Sequelize.INTEGER
      },
      checks_nok: {
        type: Sequelize.INTEGER
      },
      observations: {
        type: Sequelize.TEXT
      },
      started_at: {
        type: Sequelize.DATE
      },
      completed_at: {
        type: Sequelize.DATE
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
    await queryInterface.dropTable('audits');
  }
};