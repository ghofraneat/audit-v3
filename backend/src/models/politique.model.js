const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Politique = sequelize.define('Politique', {
  id:              { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name:            { type: DataTypes.STRING },
  policy_type:     { type: DataTypes.STRING },
  command:         { type: DataTypes.STRING },
  threshold_value: { type: DataTypes.INTEGER },
  severity:        { type: DataTypes.STRING },
  description:     { type: DataTypes.TEXT },
  frequency:       { type: DataTypes.STRING, defaultValue: 'toutes 6h' },
  is_active:       { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'politiques', timestamps: true });

const PolitiqueResult = sequelize.define('PolitiqueResult', {
  id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  politique_id: { type: DataTypes.INTEGER },
  status:       { type: DataTypes.STRING },
  actual_value: { type: DataTypes.STRING },
  output:       { type: DataTypes.TEXT },
  checked_at:   { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { tableName: 'politique_results', timestamps: false });

Politique.hasMany(PolitiqueResult, { foreignKey: 'politique_id' });
PolitiqueResult.belongsTo(Politique, { foreignKey: 'politique_id' });

module.exports = { Politique, PolitiqueResult };