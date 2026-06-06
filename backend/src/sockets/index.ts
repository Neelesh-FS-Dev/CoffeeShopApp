import { Server as HttpServer } from 'http';
import { Server as SocketServer, Socket } from 'socket.io';
import { config } from '../config';
import { logger } from '../config/logger';
import { verifyAccessToken } from '../services/token.service';
import { setSocketServer, SocketRooms } from '../services/socket.service';
import { UserRole } from '../types';
import { getActiveQueue } from '../services/queue.service';

interface AuthedSocket extends Socket {
  userId?: string;
  role?: UserRole;
}

/* Initialises Socket.io, authenticates each connection via the JWT access
 * token (sent in handshake.auth.token), and joins role/user/order rooms so the
 * emit helpers in socket.service can target the right audience. */
export function initSocket(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: { origin: config.frontendUrl === '*' ? '*' : [config.frontendUrl], credentials: true },
  });

  // Auth handshake middleware.
  io.use((socket: AuthedSocket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string) || '';
      if (!token) return next(new Error('Missing auth token'));
      const payload = verifyAccessToken(token);
      socket.userId = payload.sub;
      socket.role = payload.role;
      next();
    } catch {
      next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket: AuthedSocket) => {
    const { userId, role } = socket;
    if (!userId || !role) {
      socket.disconnect(true);
      return;
    }

    socket.join(SocketRooms.user(userId));
    if (role === UserRole.STAFF) socket.join(SocketRooms.staff);
    if (role === UserRole.ADMIN) {
      socket.join(SocketRooms.admin);
      socket.join(SocketRooms.staff); // admins see the staff stream too
    }

    logger.debug(`[socket] connected user=${userId} role=${role}`);

    // Customer can subscribe to a specific order room for live tracking.
    socket.on('order:subscribe', (orderId: string) => {
      if (typeof orderId === 'string') socket.join(SocketRooms.order(orderId));
    });
    socket.on('order:unsubscribe', (orderId: string) => {
      if (typeof orderId === 'string') socket.leave(SocketRooms.order(orderId));
    });

    // On request, push the current queue snapshot to a staff dashboard.
    socket.on('queue:request', async () => {
      if (role === UserRole.STAFF || role === UserRole.ADMIN) {
        const queue = await getActiveQueue();
        socket.emit('queue:update', {
          length: queue.length,
          orders: queue.map((o, i) => ({
            orderId: o.id,
            orderNumber: o.orderNumber,
            position: i + 1,
            status: o.status,
          })),
        });
      }
    });

    socket.on('disconnect', () => logger.debug(`[socket] disconnected user=${userId}`));
  });

  setSocketServer(io);
  logger.info('Socket.io initialised');
  return io;
}
