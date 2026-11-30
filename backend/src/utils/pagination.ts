export type Pagination = {
  page: number;
  limit: number;
  skip: number;
};

export const getPagination = (
  query: Record<string, unknown>,
  defaults: { page?: number; limit?: number; maxLimit?: number } = {},
): Pagination => {
  const defaultPage = defaults.page ?? 1;
  const defaultLimit = defaults.limit ?? 100;
  const maxLimit = defaults.maxLimit ?? 100;

  const parsePositiveInt = (value: unknown, fallback: number) => {
    const parsed = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
  };

  const page = parsePositiveInt(query.page, defaultPage);
  const limit = Math.min(parsePositiveInt(query.limit, defaultLimit), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

export const paginationMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
