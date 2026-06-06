import { redis } from '../config/redis';
import { Order, OrderItem, Product, Category, Table, User } from '../models';

/* Human-friendly sequential order number, e.g. CS-1042. Backed by a Redis
 * counter; falls back to a timestamp-based number if Redis is unavailable. */
export async function nextOrderNumber(): Promise<string> {
  try {
    const seq = await redis.incr('seq:order');
    return `CS-${1000 + seq}`;
  } catch {
    return `CS-${Date.now().toString().slice(-7)}`;
  }
}

export const ORDER_INCLUDE = [
  {
    model: OrderItem,
    as: 'items',
    include: [{ model: Product, as: 'product', include: [{ model: Category, as: 'category' }] }],
  },
  { model: Table, as: 'table' },
  { model: User, as: 'customer', attributes: ['id', 'name', 'phone', 'email'] },
  { model: User, as: 'staff', attributes: ['id', 'name'] },
];

/* Allowed status transitions for staff-driven order lifecycle. */
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed'],
  completed: [],
  cancelled: [],
};

export function canTransition(from: string, to: string): boolean {
  return (STATUS_TRANSITIONS[from] || []).includes(to);
}
