const { z } = require('../../utils/schemas');

const updateBody = z.record(
  z.string().max(50),
  z.union([z.string().max(2000), z.number(), z.boolean()]),
);

module.exports = { updateBody };