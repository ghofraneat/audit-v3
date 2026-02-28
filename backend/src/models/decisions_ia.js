'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class decisions_ia extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  decisions_ia.init({
    audit_id: DataTypes.INTEGER,
    recommandation: DataTypes.TEXT,
    score_confiance: DataTypes.FLOAT,
    validee_par: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'decisions_ia',
  });
  return decisions_ia;
};