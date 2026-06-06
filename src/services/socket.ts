import { io, Socket } from 'socket.io-client';
import { config } from '../config';
import { storage } from './storage';

/* Singleton Socket.io client. Connect after login (token available), reconnect
 * automatically, and expose typed helpers for the screens to subscribe to. */

let socket: Socket | null = null;

export async function connectSocket(): Promise<Socket | null> {
  const token = await storage.getAccessToken();
  if (!token) return null;

  if (socket?.connected) return socket;

  socket = io(config.socketUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}

/* Convenience subscription that auto-cleans on unmount. Returns an unsubscribe. */
export function onSocketEvent<T>(event: string, handler: (payload: T) => void): () => void {
  socket?.on(event, handler as (...args: unknown[]) => void);
  return () => socket?.off(event, handler as (...args: unknown[]) => void);
}

export const SocketEvents = {
  ORDER_NEW: 'order:new',
  ORDER_STATUS_UPDATE: 'order:status_update',
  QUEUE_UPDATE: 'queue:update',
  TABLE_OCCUPIED: 'table:occupied',
  NOTIFICATION: 'notification:new',
} as const;
