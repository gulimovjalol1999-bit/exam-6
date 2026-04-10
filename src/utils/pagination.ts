import { PaginationQuery, PaginatedResult } from '../types';

export interface PaginationOptions {
  page: number;
  limit: number;
  offset: number;
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
}

export const parsePagination = (
  query: PaginationQuery,
  defaultSortBy = 'createdAt'
): PaginationOptions => {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '10', 10)));
  const offset = (page - 1) * limit;
  const sortBy = query.sortBy || defaultSortBy;
  const sortOrder = query.sortOrder === 'ASC' ? 'ASC' : 'DESC';

  return { page, limit, offset, sortBy, sortOrder };
};

export const buildPaginatedResult = <T>(
  rows: T[],
  count: number,
  options: PaginationOptions
): PaginatedResult<T> => {
  const totalPages = Math.ceil(count / options.limit);

  return {
    data: rows,
    pagination: {
      total: count,
      page: options.page,
      limit: options.limit,
      totalPages,
      hasNextPage: options.page < totalPages,
      hasPrevPage: options.page > 1,
    },
  };
};
