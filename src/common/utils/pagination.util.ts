import { PaginatedResult } from '../types/paginated-result.type';

export function buildPaginatedResult<T>(
  items: T[],
  totalItems: number,
  page: number,
  pageSize: number,
): PaginatedResult<T> {
  return {
    items,
    meta: {
      page,
      pageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
    },
  };
}

export function toPaginatedResponse<T>(
  items: T[],
  totalItems: number,
  page: number,
  pageSize: number,
): { data: T[]; meta: PaginatedResult<T>['meta'] } {
  const result = buildPaginatedResult(items, totalItems, page, pageSize);
  return { data: result.items, meta: result.meta };
}
