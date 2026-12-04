const { z, idParam, paginationFields } = require('../../utils/schemas');

const listQuery = z.object({ ...paginationFields });

module.exports = { listQuery, idParam };