const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const basename = path.basename(__filename);
const sequelize = require('../config/SequelizeConfig');

const db = {};

// 1. Load all models
fs.readdirSync(__dirname)
  .filter(file => file !== basename && file.endsWith('.js') && !file.endsWith('.test.js') && !file.includes('..'))
  .forEach(file => {
    const modelPath = path.resolve(__dirname, file);
    if (!modelPath.startsWith(__dirname + path.sep)) return;
    // eslint-disable-next-line security/detect-non-literal-require -- loads model modules strictly from __dirname
    const modelDef = require(modelPath);
    if (typeof modelDef === 'function') {
      const model = modelDef(sequelize, Sequelize.DataTypes);
      if (model && model.name) {
        Reflect.set(db, model.name, model);
      }
    }
  });

// 2. Run all associations
Object.values(db).forEach(model => {
  if (model && typeof model.associate === 'function') {
    model.associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
