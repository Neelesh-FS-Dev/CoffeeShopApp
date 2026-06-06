import { Response } from 'express';

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const ok = <T>(res: Response, data: T, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });

export const created = <T>(res: Response, data: T, message = 'Created') =>
  res.status(201).json({ success: true, message, data });

export const fail = (res: Response, status: number, message: string, details?: unknown) =>
  res.status(status).json({ success: false, message, details });

export function paginate<T>(items: T[], page: number, limit: number, total: number): Paginated<T> {
  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function getPagination(query: Record<string, unknown>) {
  const page = Math.max(1, parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit ?? '20'), 10) || 20));
  return { page, limit, offset: (page - 1) * limit };
}
