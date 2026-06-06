import { Request, Response } from 'express';
import { z } from 'zod';
import { Op, fn, col, literal, WhereOptions } from 'sequelize';
import { catchAsync } from '../utils/catchAsync';
import { ok, created } from '../utils/response';
import { ApiError } from '../utils/ApiError';
import { sequelize, User, Order, OrderItem, Product, Shift } from '../models';
import { OrderStatus, PaymentStatus, UserRole } from '../types';
import { notifyManyUsers } from '../services/fcm.service';

/* ----------------------------------------------------------------------------
 * Analytics
 * Revenue is counted from orders that were actually paid OR completed, to avoid
 * counting abandoned/pending carts.
 * -------------------------------------------------------------------------- */

const revenueWhere = (extra: WhereOptions = {}): WhereOptions => ({
  [Op.and]: [
    {
      [Op.or]: [{ paymentStatus: PaymentStatus.PAID }, { status: OrderStatus.COMPLETED }],
    },
    { status: { [Op.ne]: OrderStatus.CANCELLED } },
    extra,
  ],
});

export const dashboardSummary = catchAsync(async (_req: Request, res: Response) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [todayRevenue, todayOrders, newCustomers, activeOrders, totalProducts] = await Promise.all([
    Order.sum('total', { where: revenueWhere({ createdAt: { [Op.gte]: startOfToday } }) }),
    Order.count({ where: { createdAt: { [Op.gte]: startOfToday } } }),
    User.count({ where: { role: UserRole.CUSTOMER, createdAt: { [Op.gte]: startOfToday } } }),
    Order.count({
      where: { status: { [Op.in]: [OrderStatus.PENDING, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY] } },
    }),
    Product.count(),
  ]);

  return ok(res, {
    todayRevenue: todayRevenue || 0,
    todayOrders,
    newCustomers,
    activeOrders,
    totalProducts,
  });
});

/* Revenue trend grouped by day/week/month over a window. */
export const revenueAnalytics = catchAsync(async (req: Request, res: Response) => {
  const period = (req.query.period as string) || 'daily'; // daily | weekly | monthly
  const truncUnit = period === 'monthly' ? 'month' : period === 'weekly' ? 'week' : 'day';
  const days = period === 'monthly' ? 365 : period === 'weekly' ? 90 : 30;

  const since = new Date();
  since.setDate(since.getDate() - days);

  const rows = await Order.findAll({
    attributes: [
      [fn('date_trunc', truncUnit, col('created_at')), 'bucket'],
      [fn('SUM', col('total')), 'revenue'],
      [fn('COUNT', col('id')), 'orders'],
    ],
    where: revenueWhere({ createdAt: { [Op.gte]: since } }),
    group: [fn('date_trunc', truncUnit, col('created_at'))],
    order: [literal('bucket ASC')],
    raw: true,
  });

  const data = (rows as unknown as { bucket: string; revenue: string; orders: string }[]).map((r) => ({
    date: r.bucket,
    revenue: parseFloat(r.revenue) || 0,
    orders: parseInt(r.orders, 10) || 0,
  }));

  const total = data.reduce((s, d) => s + d.revenue, 0);
  return ok(res, { period, total, points: data });
});

/* Best-selling products by quantity sold. */
export const topProducts = catchAsync(async (req: Request, res: Response) => {
  const limit = Math.min(50, parseInt((req.query.limit as string) || '10', 10));

  const rows = await OrderItem.findAll({
    attributes: [
      'productId',
      'productName',
      [fn('SUM', col('OrderItem.quantity')), 'qty'],
      [fn('SUM', col('OrderItem.line_total')), 'revenue'],
    ],
    include: [
      {
        model: Order,
        as: 'order',
        attributes: [],
        where: { status: { [Op.ne]: OrderStatus.CANCELLED } },
      },
    ],
    where: { isFreebie: false, productId: { [Op.ne]: null } },
    group: ['OrderItem.product_id', 'OrderItem.product_name'],
    order: [[literal('qty'), 'DESC']],
    limit,
    raw: true,
  });

  const data = (rows as unknown as { productId: string; productName: string; qty: string; revenue: string }[]).map(
    (r) => ({
      productId: r.productId,
      name: r.productName,
      quantitySold: parseInt(r.qty, 10) || 0,
      revenue: parseFloat(r.revenue) || 0,
    })
  );
  return ok(res, data);
});

/* Peak hours heatmap: order counts bucketed by day-of-week x hour-of-day. */
export const peakHours = catchAsync(async (_req: Request, res: Response) => {
  const rows = await Order.findAll({
    attributes: [
      [fn('EXTRACT', literal('DOW FROM created_at')), 'dow'],
      [fn('EXTRACT', literal('HOUR FROM created_at')), 'hour'],
      [fn('COUNT', col('id')), 'count'],
    ],
    group: [fn('EXTRACT', literal('DOW FROM created_at')), fn('EXTRACT', literal('HOUR FROM created_at'))],
    raw: true,
  });

  // Build a 7x24 matrix (0=Sunday).
  const matrix: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  (rows as unknown as { dow: string; hour: string; count: string }[]).forEach((r) => {
    const d = parseInt(r.dow, 10);
    const h = parseInt(r.hour, 10);
    if (d >= 0 && d < 7 && h >= 0 && h < 24) matrix[d][h] = parseInt(r.count, 10) || 0;
  });

  return ok(res, { matrix, days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] });
});

/* Customer insights: top spenders, repeat rate, totals. */
export const customerInsights = catchAsync(async (_req: Request, res: Response) => {
  const totalCustomers = await User.count({ where: { role: UserRole.CUSTOMER } });

  const topSpenders = await Order.findAll({
    attributes: ['customerId', [fn('SUM', col('total')), 'spent'], [fn('COUNT', col('Order.id')), 'orders']],
    where: revenueWhere(),
    include: [{ model: User, as: 'customer', attributes: ['name', 'phone'] }],
    group: ['customerId', 'customer.id'],
    order: [[literal('spent'), 'DESC']],
    limit: 10,
  });

  const repeatCustomers = (await sequelize.query(
    `SELECT COUNT(*)::int AS c FROM (
       SELECT customer_id FROM orders GROUP BY customer_id HAVING COUNT(*) > 1
     ) t`,
    { type: (await import('sequelize')).QueryTypes.SELECT }
  )) as { c: number }[];

  const repeatCount = repeatCustomers[0]?.c || 0;

  return ok(res, {
    totalCustomers,
    repeatCustomers: repeatCount,
    repeatRate: totalCustomers ? Math.round((repeatCount / totalCustomers) * 100) : 0,
    topSpenders: topSpenders.map((o) => ({
      customerId: o.customerId,
      name: (o as unknown as { customer?: { name?: string } }).customer?.name || 'Guest',
      phone: (o as unknown as { customer?: { phone?: string } }).customer?.phone,
      spent: parseFloat((o.get('spent') as string) || '0'),
      orders: parseInt((o.get('orders') as string) || '0', 10),
    })),
  });
});

/* ---------------------------- Staff management --------------------------- */

export const createStaffSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(80),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum([UserRole.STAFF, UserRole.ADMIN]).optional(),
  }),
});

export const listStaff = catchAsync(async (_req: Request, res: Response) => {
  const staff = await User.findAll({
    where: { role: { [Op.in]: [UserRole.STAFF, UserRole.ADMIN] } },
    order: [['createdAt', 'DESC']],
  });
  return ok(res, staff.map((s) => s.toSafeJSON()));
});

export const createStaff = catchAsync(async (req: Request, res: Response) => {
  const { name, email, password, role } = req.body;
  const exists = await User.findOne({ where: { email: email.toLowerCase().trim() } });
  if (exists) throw ApiError.conflict('A user with this email already exists');

  const user = User.build({ name, email: email.toLowerCase().trim(), role: role || UserRole.STAFF });
  await user.setPassword(password);
  await user.save();
  return created(res, user.toSafeJSON(), 'Staff account created');
});

export const updateStaff = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.params.id);
  if (!user || (user.role !== UserRole.STAFF && user.role !== UserRole.ADMIN)) {
    throw ApiError.notFound('Staff member not found');
  }
  const { name, isActive, password, role } = req.body as {
    name?: string;
    isActive?: boolean;
    password?: string;
    role?: UserRole;
  };
  if (name !== undefined) user.name = name;
  if (isActive !== undefined) user.isActive = isActive;
  if (role && (role === UserRole.STAFF || role === UserRole.ADMIN)) user.role = role;
  if (password) await user.setPassword(password);
  await user.save();
  return ok(res, user.toSafeJSON(), 'Staff updated');
});

export const deleteStaff = catchAsync(async (req: Request, res: Response) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw ApiError.notFound('Staff member not found');
  // Soft-disable rather than delete to preserve order history references.
  user.isActive = false;
  await user.save();
  return ok(res, null, 'Staff account disabled');
});

/* ------------------------------- Shifts ---------------------------------- */

export const shiftSchema = z.object({
  body: z.object({
    staffId: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    role: z.string().max(40).optional(),
    notes: z.string().max(200).optional(),
  }),
});

export const listShifts = catchAsync(async (req: Request, res: Response) => {
  const { from, to, staffId } = req.query as Record<string, string>;
  const where: Record<string, unknown> = {};
  if (staffId) where.staffId = staffId;
  if (from || to) {
    where.date = {} as Record<symbol, string>;
    if (from) (where.date as Record<symbol, string>)[Op.gte] = from;
    if (to) (where.date as Record<symbol, string>)[Op.lte] = to;
  }
  const shifts = await Shift.findAll({
    where,
    include: [{ model: User, as: 'staff', attributes: ['id', 'name'] }],
    order: [['startTime', 'ASC']],
  });
  return ok(res, shifts);
});

export const createShift = catchAsync(async (req: Request, res: Response) => {
  const shift = await Shift.create({
    ...req.body,
    startTime: new Date(req.body.startTime),
    endTime: new Date(req.body.endTime),
  });
  return created(res, shift, 'Shift scheduled');
});

export const deleteShift = catchAsync(async (req: Request, res: Response) => {
  const shift = await Shift.findByPk(req.params.id);
  if (!shift) throw ApiError.notFound('Shift not found');
  await shift.destroy();
  return ok(res, null, 'Shift removed');
});

/* --------------------------- Broadcast push ------------------------------ */

export const broadcastSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(120),
    body: z.string().min(1).max(500),
    data: z.record(z.string()).optional(),
  }),
});

/* Sends a push to every customer who has notifications enabled. */
export const broadcast = catchAsync(async (req: Request, res: Response) => {
  const { title, body, data } = req.body;
  const customers = await User.findAll({
    where: { role: UserRole.CUSTOMER, isActive: true, notificationsEnabled: true },
    attributes: ['id'],
  });
  const ids = customers.map((c) => c.id);
  await notifyManyUsers(ids, { title, body, type: 'broadcast', data });
  return ok(res, { recipients: ids.length }, 'Broadcast sent');
});

/* Daily summary for staff dashboard (today's orders + revenue + items). */
export const dailySummary = catchAsync(async (_req: Request, res: Response) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const [orders, revenue, completed, cancelled] = await Promise.all([
    Order.count({ where: { createdAt: { [Op.gte]: start } } }),
    Order.sum('total', { where: revenueWhere({ createdAt: { [Op.gte]: start } }) }),
    Order.count({ where: { createdAt: { [Op.gte]: start }, status: OrderStatus.COMPLETED } }),
    Order.count({ where: { createdAt: { [Op.gte]: start }, status: OrderStatus.CANCELLED } }),
  ]);

  return ok(res, { orders, revenue: revenue || 0, completed, cancelled });
});
