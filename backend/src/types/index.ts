export enum UserRole {
  CUSTOMER = 'customer',
  STAFF = 'staff',
  ADMIN = 'admin',
}

export enum OrderType {
  DINE_IN = 'dine_in',
  TAKEAWAY = 'takeaway',
  DELIVERY = 'delivery',
}

export enum OrderStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  PREPARING = 'preparing',
  READY = 'ready',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum PaymentMethod {
  RAZORPAY = 'razorpay',
  COD = 'cod',
  LOYALTY = 'loyalty',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum CouponType {
  FLAT = 'flat',
  PERCENT = 'percent',
  FREE_ITEM = 'free_item',
  LOYALTY_MULTIPLIER = 'loyalty_multiplier',
}

export enum LoyaltyTxnType {
  EARN = 'earn',
  REDEEM = 'redeem',
  EXPIRE = 'expire',
  BONUS = 'bonus',
  ADJUST = 'adjust',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  SEATED = 'seated',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export interface JwtPayload {
  sub: string; // user id
  role: UserRole;
  type: 'access' | 'refresh';
}

/* Snapshot of a customization choice stored on an order item line.
 * We store snapshots (not just ids) so historical orders are stable even
 * if the menu changes later. */
export interface CustomizationSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
}

export interface CartLineInput {
  productId: string;
  quantity: number;
  customizations?: { groupId: string; optionId: string }[];
  notes?: string;
}
