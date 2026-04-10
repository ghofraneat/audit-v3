'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class audit extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  audit.init({
    planification_id: DataTypes.INTEGER,
    auditeur_id: DataTypes.INTEGER,
    type_audit: DataTypes.STRING,
    statut: DataTypes.STRING,
    score: DataTypes.FLOAT,
    total_checks: DataTypes.INTEGER,
    checks_ok: DataTypes.INTEGER,
    checks_nok: DataTypes.INTEGER,
    observations: DataTypes.TEXT,
    started_at: DataTypes.DATE,
    completed_at: DataTypes.DATE
  }, {
    sequelize,
    modelName: 'audit',
  });
  return audit;
};