/* Shared domain types mirroring the backend API responses. */

export type UserRole = 'customer' | 'staff' | 'admin';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type PaymentMethod = 'razorpay' | 'cod' | 'loyalty';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type CouponType = 'flat' | 'percent' | 'free_item' | 'loyalty_multiplier';
export type BookingStatus = 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';

export interface Address {
  id: string;
  label: string;
  line1: string;
  line2?: string;
  city: string;
  pincode: string;
  isDefault?: boolean;
}

export interface User {
  id: string;
  role: UserRole;
  name: string | null;
  phone: string | null;
  email: string | null;
  avatarUrl: string | null;
  birthday: string | null;
  loyaltyPoints: number;
  notificationsEnabled: boolean;
  addresses: Address[];
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomizationOption {
  id: string;
  groupId: string;
  name: string;
  priceDelta: number;
  isAvailable: boolean;
  isDefault: boolean;
  sortOrder: number;
}

export interface CustomizationGroup {
  id: string;
  productId: string;
  name: string;
  required: boolean;
  multiSelect: boolean;
  sortOrder: number;
  options: CustomizationOption[];
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  basePrice: number;
  preparationTime: number;
  isAvailable: boolean;
  isFeatured: boolean;
  tags: string[];
  ratingAvg: number;
  ratingCount: number;
  category?: Category;
  customizationGroups?: CustomizationGroup[];
  isFavourite?: boolean;
}

export interface CustomizationSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDelta: number;
}

export interface OrderItem {
  id: string;
  productId: string | null;
  productName: string;
  unitBasePrice: number;
  customizations: CustomizationSelection[];
  customizationTotal: number;
  quantity: number;
  lineTotal: number;
  notes: string | null;
  isFreebie: boolean;
  product?: Product;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  staffId: string | null;
  tableId: string | null;
  type: OrderType;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  loyaltyRedeemed: number;
  loyaltyPointsUsed: number;
  tax: number;
  deliveryFee: number;
  total: number;
  couponCode: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryAddress: Omit<Address, 'id' | 'label' | 'isDefault'> | null;
  notes: string | null;
  queuePosition: number | null;
  estimatedReadyAt: string | null;
  scheduledFor: string | null;
  prepMinutes: number;
  pointsEarned: number;
  createdAt: string;
  items?: OrderItem[];
  customer?: Pick<User, 'id' | 'name' | 'phone' | 'email'>;
  table?: Table;
}

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  description: string | null;
  value: number;
  maxDiscount: number | null;
  minOrderValue: number;
  loyaltyMultiplier: number;
  expiresAt: string | null;
  isActive: boolean;
  usedCount: number;
}

export interface LoyaltyTransaction {
  id: string;
  type: 'earn' | 'redeem' | 'expire' | 'bonus' | 'adjust';
  points: number;
  balanceAfter: number;
  description: string | null;
  createdAt: string;
}

export interface Table {
  id: string;
  label: string;
  capacity: number;
  qrCode: string;
  qrImageUrl: string | null;
  isOccupied: boolean;
  isActive: boolean;
}

export interface Booking {
  id: string;
  customerId: string;
  tableId: string | null;
  guestName: string | null;
  partySize: number;
  date: string;
  slotStart: string;
  slotEnd: string;
  status: BookingStatus;
  notes: string | null;
  table?: Table;
  customer?: Pick<User, 'id' | 'name' | 'phone'>;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user?: Pick<User, 'id' | 'name' | 'avatarUrl'>;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  data: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

/* Local cart line (lives in the mobile store, not the backend). */
export interface CartItem {
  key: string; // unique per product+customization combo
  product: Product;
  quantity: number;
  selections: CustomizationSelection[];
  notes?: string;
  unitPrice: number; // basePrice + customization deltas
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
