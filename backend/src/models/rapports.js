'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class rapports extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  rapports.init({
    audit_id: DataTypes.INTEGER,
    taux_conformite: DataTypes.FLOAT,
    nb_non_conformites: DataTypes.INTEGER,
    nb_actions_ouvertes: DataTypes.INTEGER,
    score_risque: DataTypes.FLOAT,
    fichier_pdf: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'rapports',
  });
  return rapports;
};