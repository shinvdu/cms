const { seedDatabase } = require('../seed-data');

exports.seed = async function seed(knex) {
  await seedDatabase(knex, { log: console.log });
};