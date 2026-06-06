import { api, unwrap } from './client';
import {
  User,
  Product,
  Category,
  Order,
  Coupon,
  LoyaltyTransaction,
  Table,
  Booking,
  Review,
  NotificationItem,
  Paginated,
  CartItem,
  OrderType,
  PaymentMethod,
} from '../types/models';

/* Thin, typed wrappers around every backend endpoint, grouped by domain.
 * Each returns the already-unwrapped `data` payload. */

interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
  isNewUser?: boolean;
}

export const authApi = {
  sendOtp: (phone: string) => api.post('/auth/send-otp', { phone }).then((r) => unwrap<{ phone: string; devCode?: string }>(r.data)),
  verifyOtp: (phone: string, code: string, name?: string) =>
    api.post('/auth/verify-otp', { phone, code, name }).then((r) => unwrap<AuthResult>(r.data)),
  staffLogin: (email: string, password: string) =>
    api.post('/auth/staff-login', { email, password }).then((r) => unwrap<AuthResult>(r.data)),
  logout: (refreshToken?: string) => api.post('/auth/logout', { refreshToken }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => unwrap<User>(r.data)),
};

interface OrderLineInput {
  productId: string;
  quantity: number;
  customizations?: { groupId: string; optionId: string }[];
  notes?: string;
}

export function cartToOrderLines(items: CartItem[]): OrderLineInput[] {
  return items.map((i) => ({
    productId: i.product.id,
    quantity: i.quantity,
    customizations: i.selections.map((s) => ({ groupId: s.groupId, optionId: s.optionId })),
    notes: i.notes,
  }));
}

export const productApi = {
  list: (params?: { categoryId?: string; search?: string; featured?: boolean; page?: number; limit?: number }) =>
    api.get('/products', { params }).then((r) => unwrap<Paginated<Product>>(r.data)),
  get: (id: string) => api.get(`/products/${id}`).then((r) => unwrap<Product>(r.data)),
  categories: () => api.get('/categories').then((r) => unwrap<Category[]>(r.data)),
  // admin
  create: (body: Partial<Product> & { customizationGroups?: unknown[] }) =>
    api.post('/admin/products', body).then((r) => unwrap<Product>(r.data)),
  update: (id: string, body: Partial<Product> & { customizationGroups?: unknown[] }) =>
    api.put(`/admin/products/${id}`, body).then((r) => unwrap<Product>(r.data)),
  remove: (id: string) => api.delete(`/admin/products/${id}`).then((r) => r.data),
  setAvailability: (id: string, isAvailable: boolean) =>
    api.patch(`/admin/products/${id}/availability`, { isAvailable }).then((r) => r.data),
  uploadImage: (form: FormData) =>
    api.post('/admin/products/upload-image', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => unwrap<{ url: string }>(r.data)),
  createCategory: (body: Partial<Category>) => api.post('/admin/categories', body).then((r) => unwrap<Category>(r.data)),
  updateCategory: (id: string, body: Partial<Category>) => api.put(`/admin/categories/${id}`, body).then((r) => unwrap<Category>(r.data)),
  deleteCategory: (id: string) => api.delete(`/admin/categories/${id}`).then((r) => r.data),
};

export interface CreateOrderInput {
  items: OrderLineInput[];
  type: OrderType;
  tableId?: string;
  deliveryAddress?: { line1: string; line2?: string; city: string; pincode: string };
  couponCode?: string;
  redeemPoints?: number;
  paymentMethod: PaymentMethod;
  scheduledFor?: string;
  notes?: string;
}

export const orderApi = {
  create: (body: CreateOrderInput) => api.post('/orders', body).then((r) => unwrap<Order>(r.data)),
  myOrders: (page = 1) => api.get('/orders/my-orders', { params: { page } }).then((r) => unwrap<Paginated<Order>>(r.data)),
  get: (id: string) => api.get(`/orders/${id}`).then((r) => unwrap<Order>(r.data)),
  reorder: (id: string) => api.post(`/orders/${id}/reorder`).then((r) => unwrap<{ items: OrderLineInput[] }>(r.data)),
  // staff
  live: () => api.get('/staff/orders/live').then((r) => unwrap<{ board: Record<string, Order[]>; total: number }>(r.data)),
  updateStatus: (id: string, status: string) =>
    api.patch(`/staff/orders/${id}/status`, { status }).then((r) => unwrap<Order>(r.data)),
  attachTable: (orderId: string, qrCode: string) =>
    api.post(`/staff/orders/${orderId}/attach-table`, { qrCode }).then((r) => r.data),
  // admin
  adminList: (params?: { status?: string; type?: string; page?: number }) =>
    api.get('/admin/orders', { params }).then((r) => unwrap<Paginated<Order>>(r.data)),
};

export const paymentApi = {
  createOrder: (orderId: string) =>
    api.post('/payments/create-order', { orderId }).then((r) =>
      unwrap<{ orderId: string; razorpayOrderId: string; amount: number; currency: string; keyId: string }>(r.data)
    ),
  verify: (body: { orderId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) =>
    api.post('/payments/verify', body).then((r) => r.data),
  refund: (orderId: string) => api.post(`/payments/refund/${orderId}`).then((r) => r.data),
};

export const couponApi = {
  validate: (code: string, subtotal: number) =>
    api.post('/coupons/validate', { code, subtotal }).then((r) =>
      unwrap<{ code: string; type: string; discount: number; freeProduct: { name: string } | null; loyaltyMultiplier: number; description: string }>(r.data)
    ),
  list: () => api.get('/admin/coupons').then((r) => unwrap<Coupon[]>(r.data)),
  create: (body: Partial<Coupon>) => api.post('/admin/coupons', body).then((r) => unwrap<Coupon>(r.data)),
  remove: (id: string) => api.delete(`/admin/coupons/${id}`).then((r) => r.data),
};

export const loyaltyApi = {
  balance: () =>
    api.get('/loyalty/balance').then((r) =>
      unwrap<{ points: number; valueRupees: number; rules: Record<string, unknown> }>(r.data)
    ),
  history: (page = 1) => api.get('/loyalty/history', { params: { page } }).then((r) => unwrap<Paginated<LoyaltyTransaction>>(r.data)),
  redeem: (points: number) => api.post('/loyalty/redeem', { points }).then((r) => unwrap<{ valueRupees: number; balance: number }>(r.data)),
};

export const bookingApi = {
  availability: (date: string, partySize = 2) =>
    api.get('/bookings/availability', { params: { date, partySize } }).then((r) =>
      unwrap<{ date: string; slots: { slotStart: string; slotEnd: string; availableTables: number }[]; tables: Table[] }>(r.data)
    ),
  create: (body: { date: string; slotStart: string; partySize?: number; tableId?: string; guestName?: string; notes?: string }) =>
    api.post('/bookings', body).then((r) => unwrap<Booking>(r.data)),
  myBookings: () => api.get('/bookings/my-bookings').then((r) => unwrap<Paginated<Booking>>(r.data)),
  // admin
  adminList: (params?: { date?: string; status?: string }) =>
    api.get('/admin/bookings', { params }).then((r) => unwrap<Booking[]>(r.data)),
  update: (id: string, body: { status?: string; tableId?: string | null }) =>
    api.patch(`/admin/bookings/${id}`, body).then((r) => unwrap<Booking>(r.data)),
};

export const tableApi = {
  list: () => api.get('/admin/tables').then((r) => unwrap<Table[]>(r.data)),
  create: (body: { label: string; capacity?: number }) => api.post('/admin/tables', body).then((r) => unwrap<Table>(r.data)),
  regenerateQr: (id: string) => api.post(`/admin/tables/${id}/regenerate-qr`).then((r) => unwrap<Table>(r.data)),
  remove: (id: string) => api.delete(`/admin/tables/${id}`).then((r) => r.data),
  scan: (qrCode: string) => api.post('/tables/scan', { qrCode }).then((r) => unwrap<{ table: Table }>(r.data)),
};

export const reviewApi = {
  create: (body: { productId?: string; orderId?: string; rating: number; comment?: string }) =>
    api.post('/reviews', body).then((r) => unwrap<Review>(r.data)),
  forProduct: (productId: string) => api.get(`/reviews/product/${productId}`).then((r) => unwrap<Paginated<Review>>(r.data)),
};

export const userApi = {
  profile: () => api.get('/profile').then((r) => unwrap<User>(r.data)),
  updateProfile: (body: Partial<User>) => api.put('/profile', body).then((r) => unwrap<User>(r.data)),
  addAddress: (body: { label: string; line1: string; line2?: string; city: string; pincode: string; isDefault?: boolean }) =>
    api.post('/profile/addresses', body).then((r) => r.data),
  deleteAddress: (id: string) => api.delete(`/profile/addresses/${id}`).then((r) => r.data),
  favourites: () => api.get('/favourites').then((r) => unwrap<{ product: Product }[]>(r.data)),
  toggleFavourite: (productId: string) =>
    api.post(`/favourites/${productId}/toggle`).then((r) => unwrap<{ productId: string; isFavourite: boolean }>(r.data)),
};

export const notificationApi = {
  registerToken: (token: string, platform: 'ios' | 'android') =>
    api.post('/notifications/register-token', { token, platform }).then((r) => r.data),
  list: (page = 1) =>
    api.get('/notifications', { params: { page } }).then((r) => unwrap<Paginated<NotificationItem> & { unread: number }>(r.data)),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data),
};

export const adminApi = {
  dashboard: () =>
    api.get('/admin/dashboard').then((r) =>
      unwrap<{ todayRevenue: number; todayOrders: number; newCustomers: number; activeOrders: number; totalProducts: number }>(r.data)
    ),
  revenue: (period: 'daily' | 'weekly' | 'monthly' = 'daily') =>
    api.get('/admin/analytics/revenue', { params: { period } }).then((r) =>
      unwrap<{ period: string; total: number; points: { date: string; revenue: number; orders: number }[] }>(r.data)
    ),
  topProducts: () =>
    api.get('/admin/analytics/top-products').then((r) =>
      unwrap<{ productId: string; name: string; quantitySold: number; revenue: number }[]>(r.data)
    ),
  peakHours: () =>
    api.get('/admin/analytics/peak-hours').then((r) => unwrap<{ matrix: number[][]; days: string[] }>(r.data)),
  customers: () =>
    api.get('/admin/analytics/customers').then((r) =>
      unwrap<{ totalCustomers: number; repeatCustomers: number; repeatRate: number; topSpenders: { name: string; spent: number; orders: number }[] }>(r.data)
    ),
  dailySummary: () =>
    api.get('/staff/summary/daily').then((r) =>
      unwrap<{ orders: number; revenue: number; completed: number; cancelled: number }>(r.data)
    ),
  listStaff: () => api.get('/admin/staff').then((r) => unwrap<User[]>(r.data)),
  createStaff: (body: { name: string; email: string; password: string; role?: string }) =>
    api.post('/admin/staff', body).then((r) => unwrap<User>(r.data)),
  updateStaff: (id: string, body: Record<string, unknown>) => api.put(`/admin/staff/${id}`, body).then((r) => r.data),
  deleteStaff: (id: string) => api.delete(`/admin/staff/${id}`).then((r) => r.data),
  listShifts: (params?: { from?: string; to?: string; staffId?: string }) =>
    api.get('/admin/shifts', { params }).then((r) => r.data.data),
  createShift: (body: Record<string, unknown>) => api.post('/admin/shifts', body).then((r) => r.data),
  deleteShift: (id: string) => api.delete(`/admin/shifts/${id}`).then((r) => r.data),
  broadcast: (title: string, body: string) =>
    api.post('/admin/broadcast', { title, body }).then((r) => unwrap<{ recipients: number }>(r.data)),
};
