import { Server as SocketServer } from 'socket.io';
import { logger } from '../config/logger';

/* Holds the Socket.io server instance and exposes typed emit helpers so the
 * rest of the codebase never imports the raw io object directly. The instance
 * is injected once during server bootstrap (see sockets/index.ts). */

let io: SocketServer | null = null;

export const SocketRooms = {
  staff: 'role:staff',
  admin: 'role:admin',
  user: (userId: string) => `user:${userId}`,
  order: (orderId: string) => `order:${orderId}`,
};

export const SocketEvents = {
  ORDER_NEW: 'order:new',
  ORDER_STATUS_UPDATE: 'order:status_update',
  QUEUE_UPDATE: 'queue:update',
  TABLE_OCCUPIED: 'table:occupied',
  NOTIFICATION: 'notification:new',
} as const;

export function setSocketServer(server: SocketServer): void {
  io = server;
}

export function getIO(): SocketServer | null {
  return io;
}

function emit(room: string, event: string, payload: unknown): void {
  if (!io) {
    logger.debug(`[socket] not ready, dropping ${event} -> ${room}`);
    return;
  }
  io.to(room).emit(event, payload);
}

export const socketEmit = {
  /** order:new -> all staff & admin when a customer places an order */
  orderNew(order: unknown) {
    emit(SocketRooms.staff, SocketEvents.ORDER_NEW, order);
    emit(SocketRooms.admin, SocketEvents.ORDER_NEW, order);
  },

  /** order:status_update -> the owning customer + the order room + admins */
  orderStatusUpdate(customerId: string, orderId: string, payload: unknown) {
    emit(SocketRooms.user(customerId), SocketEvents.ORDER_STATUS_UPDATE, payload);
    emit(SocketRooms.order(orderId), SocketEvents.ORDER_STATUS_UPDATE, payload);
    emit(SocketRooms.admin, SocketEvents.ORDER_STATUS_UPDATE, payload);
    emit(SocketRooms.staff, SocketEvents.ORDER_STATUS_UPDATE, payload);
  },

  /** queue:update -> a specific waiting customer */
  queueUpdateToUser(customerId: string, payload: unknown) {
    emit(SocketRooms.user(customerId), SocketEvents.QUEUE_UPDATE, payload);
  },

  /** queue:update broadcast to all staff dashboards */
  queueUpdateToStaff(payload: unknown) {
    emit(SocketRooms.staff, SocketEvents.QUEUE_UPDATE, payload);
  },

  /** table:occupied -> admins when a table QR is scanned */
  tableOccupied(payload: unknown) {
    emit(SocketRooms.admin, SocketEvents.TABLE_OCCUPIED, payload);
    emit(SocketRooms.staff, SocketEvents.TABLE_OCCUPIED, payload);
  },

  /** notification:new -> a specific user (mirrors an FCM push) */
  notification(userId: string, payload: unknown) {
    emit(SocketRooms.user(userId), SocketEvents.NOTIFICATION, payload);
  },
};
