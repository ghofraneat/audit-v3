'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('criteres', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      checklist_id: {
        type: Sequelize.INTEGER
      },
      libelle: {
        type: Sequelize.STRING
      },
      categorie: {
        type: Sequelize.STRING
      },
      type: {
        type: Sequelize.STRING
      },
      criticite: {
        type: Sequelize.STRING
      },
      coefficient: {
        type: Sequelize.INTEGER
      },
      ordre: {
        type: Sequelize.INTEGER
      },
      instruction: {
        type: Sequelize.TEXT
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
    await queryInterface.dropTable('criteres');
  }
};