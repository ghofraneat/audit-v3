'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class critere extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  critere.init({
    checklist_id: DataTypes.INTEGER,
    libelle: DataTypes.STRING,
    categorie: DataTypes.STRING,
    type: DataTypes.STRING,
    criticite: DataTypes.STRING,
    coefficient: DataTypes.INTEGER,
    ordre: DataTypes.INTEGER,
    instruction: DataTypes.TEXT
  }, {
    sequelize,
    modelName: 'critere',
  });
  return critere;
};