'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('planifications', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      manager_id: {
        type: Sequelize.INTEGER
      },
      auditeur_id: {
        type: Sequelize.INTEGER
      },
      checklist_id: {
        type: Sequelize.INTEGER
      },
      equipement_id: {
        type: Sequelize.INTEGER
      },
      type_audit: {
        type: Sequelize.STRING
      },
      date_planifiee: {
        type: Sequelize.DATEONLY
      },
      statut: {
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
    await queryInterface.dropTable('planifications');
  }
};