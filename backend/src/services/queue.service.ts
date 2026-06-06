import { Op } from 'sequelize';
import { Order } from '../models';
import { OrderStatus } from '../types';
import { socketEmit } from './socket.service';

/* Queue logic
 * - Active queue = orders that are PENDING / ACCEPTED / PREPARING, ordered by
 *   creation time (scheduled orders join the queue near their scheduled time).
 * - A new order's position = (count of active orders ahead) + 1.
 * - ETA for an order = sum of prepMinutes of all orders ahead + its own prep.
 * - When an order completes/cancels, everyone behind it shifts up by one and
 *   receives a queue:update over their personal socket room. */

const ACTIVE_STATUSES = [OrderStatus.PENDING, OrderStatus.ACCEPTED, OrderStatus.PREPARING];

export async function getActiveQueue(): Promise<Order[]> {
  return Order.findAll({
    where: { status: { [Op.in]: ACTIVE_STATUSES }, scheduledFor: { [Op.is]: null } },
    order: [['createdAt', 'ASC']],
  });
}

/** Compute (and persist) queue position + ETA for a freshly created order. */
export async function assignQueuePosition(order: Order): Promise<{ position: number; etaMinutes: number }> {
  const ahead = await Order.findAll({
    where: {
      status: { [Op.in]: ACTIVE_STATUSES },
      createdAt: { [Op.lt]: order.createdAt },
      scheduledFor: { [Op.is]: null },
    },
    order: [['createdAt', 'ASC']],
  });

  const position = ahead.length + 1;
  const minutesAhead = ahead.reduce((sum, o) => sum + (o.prepMinutes || 0), 0);
  const etaMinutes = minutesAhead + (order.prepMinutes || 0);

  order.queuePosition = position;
  const eta = new Date();
  eta.setMinutes(eta.getMinutes() + etaMinutes);
  order.estimatedReadyAt = eta;
  await order.save();

  return { position, etaMinutes };
}

/* Recomputes positions for every active order and emits queue:update to each
 * affected customer. Called whenever the queue changes (new / complete / cancel). */
export async function recomputeQueue(): Promise<void> {
  const queue = await getActiveQueue();
  let cumulativeMinutes = 0;

  for (let i = 0; i < queue.length; i++) {
    const order = queue[i];
    const position = i + 1;
    const eta = new Date();
    eta.setMinutes(eta.getMinutes() + cumulativeMinutes + (order.prepMinutes || 0));
    cumulativeMinutes += order.prepMinutes || 0;

    const changed = order.queuePosition !== position;
    order.queuePosition = position;
    order.estimatedReadyAt = eta;
    await order.save();

    if (changed) {
      socketEmit.queueUpdateToUser(order.customerId, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        queuePosition: position,
        estimatedReadyAt: eta,
        message: `Your order is #${position} in queue`,
      });
    }
  }

  // Staff dashboard gets the full queue snapshot.
  socketEmit.queueUpdateToStaff({
    length: queue.length,
    orders: queue.map((o, i) => ({
      orderId: o.id,
      orderNumber: o.orderNumber,
      position: i + 1,
      status: o.status,
    })),
  });
}

/** Clears queue fields when an order leaves the active set. */
export async function removeFromQueue(order: Order): Promise<void> {
  order.queuePosition = null;
  await order.save();
  await recomputeQueue();
}
