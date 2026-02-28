'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class actions extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  actions.init({
    audit_id: DataTypes.INTEGER,
    responsable_id: DataTypes.INTEGER,
    type: DataTypes.STRING,
    description: DataTypes.TEXT,
    statut: DataTypes.STRING,
    date_limite: DataTypes.DATEONLY,
    date_cloture: DataTypes.DATE
  }, {
    sequelize,
    modelName: 'actions',
  });
  return actions;
};