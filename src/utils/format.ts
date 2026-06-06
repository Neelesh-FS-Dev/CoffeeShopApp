import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { OrderStatus, OrderType } from '../types/models';

dayjs.extend(relativeTime);

export const formatCurrency = (amount: number): string => `₹${Number(amount || 0).toFixed(0)}`;

export const formatDate = (iso: string | Date): string => dayjs(iso).format('DD MMM YYYY');
export const formatDateTime = (iso: string | Date): string => dayjs(iso).format('DD MMM, h:mm A');
export const formatTime = (iso: string | Date): string => dayjs(iso).format('h:mm A');
export const fromNow = (iso: string | Date): string => dayjs(iso).fromNow();

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  dine_in: 'Dine-in',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
};

/* Steps a customer order moves through, for the tracking stepper. */
export const ORDER_STEPS: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready', 'completed'];

export const minutesUntil = (iso: string | null): number | null => {
  if (!iso) return null;
  const diff = dayjs(iso).diff(dayjs(), 'minute');
  return diff > 0 ? diff : 0;
};
