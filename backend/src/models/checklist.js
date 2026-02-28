'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class checklist extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  checklist.init({
    created_by: DataTypes.INTEGER,
    type_audit: DataTypes.STRING,
    name: DataTypes.STRING,
    description: DataTypes.TEXT,
    version: DataTypes.INTEGER,
    passing_threshold: DataTypes.FLOAT,
    is_active: DataTypes.BOOLEAN
  }, {
    sequelize,
    modelName: 'checklist',
  });
  return checklist;
};