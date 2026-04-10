'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class resultat_audit extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  resultat_audit.init({
    audit_id: DataTypes.INTEGER,
    critere_id: DataTypes.INTEGER,
    reponse: DataTypes.STRING,
    commentaire: DataTypes.TEXT,
    points_obtenus: DataTypes.FLOAT,
    photo_url: DataTypes.STRING,
    saisi_par: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'resultat_audit',
  });
  return resultat_audit;
};