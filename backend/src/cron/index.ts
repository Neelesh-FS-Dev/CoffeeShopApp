import cron from 'node-cron';
import { Op } from 'sequelize';
import { logger } from '../config/logger';
import { config } from '../config';
import { redis } from '../config/redis';
import { User, Order, Booking, LoyaltyTransaction } from '../models';
import { BookingStatus, LoyaltyTxnType, OrderStatus } from '../types';
import { expireOldCoupons } from '../services/coupon.service';
import { pointsToRupees } from '../services/loyalty.service';
import { assignQueuePosition, recomputeQueue } from '../services/queue.service';
import { sendEmail, weeklyLoyaltyTemplate, bookingReminderTemplate } from '../services/email.service';
import { notifyUser } from '../services/fcm.service';

/* All schedules use the server timezone. node-cron pattern:
 *   ┌ minute  ┌ hour  ┌ day-of-month  ┌ month  ┌ day-of-week */

export function startCronJobs(): void {
  // 1) Every midnight - reset daily stats + expire old coupons.
  cron.schedule('0 0 * * *', async () => {
    try {
      await redis.del('stats:daily').catch(() => undefined);
      await redis.set('seq:order:resetAt', new Date().toISOString()).catch(() => undefined);
      const expired = await expireOldCoupons();
      logger.info(`[cron midnight] reset daily stats, expired ${expired} coupons`);
    } catch (err) {
      logger.error('[cron midnight] failed', (err as Error).message);
    }
  });

  // 2) Every Monday 09:00 - weekly loyalty summary email to customers with points.
  cron.schedule('0 9 * * 1', async () => {
    try {
      const users = await User.findAll({
        where: { role: 'customer', loyaltyPoints: { [Op.gt]: 0 }, email: { [Op.ne]: null } },
      });
      for (const u of users) {
        if (!u.email) continue;
        await sendEmail(
          u.email,
          'Your weekly Coffee Shop rewards ☕',
          weeklyLoyaltyTemplate(u.name || 'there', u.loyaltyPoints, pointsToRupees(u.loyaltyPoints))
        );
      }
      logger.info(`[cron weekly] sent loyalty summaries to ${users.length} customers`);
    } catch (err) {
      logger.error('[cron weekly] failed', (err as Error).message);
    }
  });

  // 3) Every 15 minutes - send a reminder ~1 hour before each upcoming booking.
  cron.schedule('*/15 * * * *', async () => {
    try {
      const now = new Date();
      const windowStart = new Date(now.getTime() + 45 * 60 * 1000);
      const windowEnd = new Date(now.getTime() + 75 * 60 * 1000);
      const bookings = await Booking.findAll({
        where: {
          reminderSent: false,
          status: { [Op.in]: [BookingStatus.CONFIRMED, BookingStatus.PENDING] },
          slotStart: { [Op.between]: [windowStart, windowEnd] },
        },
        include: [{ association: 'customer' }, { association: 'table' }],
      });

      for (const b of bookings) {
        const customer = (b as unknown as { customer?: User }).customer;
        const table = (b as unknown as { table?: { label?: string } }).table;
        await notifyUser(b.customerId, {
          title: 'Booking reminder ⏰',
          body: `Your table is booked in about an hour at ${b.slotStart.toLocaleTimeString()}`,
          type: 'booking',
          data: { bookingId: b.id },
        }).catch(() => undefined);
        if (customer?.email) {
          await sendEmail(
            customer.email,
            'Your Coffee Shop booking is coming up',
            bookingReminderTemplate(customer.name || 'there', b.slotStart.toLocaleString(), table?.label || '')
          );
        }
        b.reminderSent = true;
        await b.save();
      }
      if (bookings.length) logger.info(`[cron 15min] sent ${bookings.length} booking reminders`);
    } catch (err) {
      logger.error('[cron 15min] booking reminders failed', (err as Error).message);
    }
  });

  // 4) Every 5 minutes - promote scheduled (order-ahead) orders into the live
  //    queue once their scheduled time has arrived.
  cron.schedule('*/5 * * * *', async () => {
    try {
      const due = await Order.findAll({
        where: {
          status: OrderStatus.PENDING,
          queuePosition: { [Op.is]: null },
          scheduledFor: { [Op.ne]: null, [Op.lte]: new Date() },
        },
      });
      for (const order of due) {
        order.scheduledFor = null; // it's now a live order
        await order.save();
        await assignQueuePosition(order);
      }
      if (due.length) {
        await recomputeQueue();
        logger.info(`[cron 5min] promoted ${due.length} scheduled orders to queue`);
      }
    } catch (err) {
      logger.error('[cron 5min] scheduled orders failed', (err as Error).message);
    }
  });

  // 5) Daily 01:00 - expire loyalty points for customers inactive > 6 months.
  cron.schedule('0 1 * * *', async () => {
    try {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - config.loyalty.inactivityMonths);

      const stale = await User.findAll({
        where: { role: 'customer', loyaltyPoints: { [Op.gt]: 0 }, lastActivityAt: { [Op.lt]: cutoff } },
      });

      for (const u of stale) {
        const expiring = u.loyaltyPoints;
        u.loyaltyPoints = 0;
        await u.save();
        await LoyaltyTransaction.create({
          userId: u.id,
          type: LoyaltyTxnType.EXPIRE,
          points: -expiring,
          balanceAfter: 0,
          description: `Expired ${expiring} points after ${config.loyalty.inactivityMonths} months of inactivity`,
        });
        await notifyUser(u.id, {
          title: 'Loyalty points expired',
          body: `${expiring} points lapsed due to inactivity. Visit us to start earning again!`,
          type: 'loyalty',
        }).catch(() => undefined);
      }
      if (stale.length) logger.info(`[cron daily] expired loyalty points for ${stale.length} inactive users`);
    } catch (err) {
      logger.error('[cron daily] loyalty expiry failed', (err as Error).message);
    }
  });

  logger.info('Cron jobs scheduled');
}
