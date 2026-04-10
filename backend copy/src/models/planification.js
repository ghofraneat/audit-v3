'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class planification extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  planification.init({
    manager_id: DataTypes.INTEGER,
    auditeur_id: DataTypes.INTEGER,
    checklist_id: DataTypes.INTEGER,
    equipement_id: DataTypes.INTEGER,
    type_audit: DataTypes.STRING,
    date_planifiee: DataTypes.DATEONLY,
    statut: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'planification',
  });
  return planification;
};