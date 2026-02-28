'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class alertes extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  alertes.init({
    audit_id: DataTypes.INTEGER,
    type: DataTypes.STRING,
    niveau: DataTypes.STRING,
    message: DataTypes.TEXT,
    source: DataTypes.STRING,
    is_lu: DataTypes.BOOLEAN
  }, {
    sequelize,
    modelName: 'alertes',
  });
  return alertes;
};