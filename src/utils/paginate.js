/**
 * Parse page/limit from query string with safe defaults.
 */
const parsePagination = (query) => {
  const page  = Math.max(1, parseInt(query.page)  || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 10));
  const skip  = (page - 1) * limit;
  return { page, limit, skip };
};

/**
 * Build the pagination meta object.
 */
const buildPaginationMeta = (total, page, limit, count) => {
  const totalPages      = Math.ceil(total / limit) || 1;
  return {
    count,
    total,
    page,
    limit,
    totalPages,
    hasNextPage:     page < totalPages,
    hasPreviousPage: page > 1,
  };
};

module.exports = { parsePagination, buildPaginationMeta };
