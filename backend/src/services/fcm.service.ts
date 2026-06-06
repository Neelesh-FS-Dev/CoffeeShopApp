import admin from 'firebase-admin';
import { config } from '../config';
import { logger } from '../config/logger';
import { Notification, DeviceToken } from '../models';
import { socketEmit } from './socket.service';

let initialized = false;
function ensureInit(): boolean {
  if (initialized) return true;
  if (!config.firebase.serviceAccountJson) {
    logger.warn('[fcm] FIREBASE_SERVICE_ACCOUNT_JSON not set - push disabled');
    return false;
  }
  try {
    const serviceAccount = JSON.parse(config.firebase.serviceAccountJson);
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    initialized = true;
    return true;
  } catch (err) {
    logger.error('[fcm] init failed', (err as Error).message);
    return false;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  type?: string;
  data?: Record<string, string>;
}

async function sendToTokens(tokens: string[], payload: PushPayload): Promise<void> {
  if (!ensureInit() || tokens.length === 0) return;
  try {
    const res = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: { title: payload.title, body: payload.body },
      data: { type: payload.type || 'general', ...(payload.data || {}) },
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });

    // Prune tokens FCM reports as no-longer-valid.
    const stale: string[] = [];
    res.responses.forEach((r, i) => {
      if (!r.success) {
        const code = r.error?.code || '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-argument')) {
          stale.push(tokens[i]);
        }
      }
    });
    if (stale.length) await DeviceToken.destroy({ where: { token: stale } });
  } catch (err) {
    logger.error('[fcm] send failed', (err as Error).message);
  }
}

/* Sends a push to a single user: persists a Notification row, mirrors it over
 * Socket.io for in-app live updates, and fans out to all their device tokens. */
export async function notifyUser(userId: string, payload: PushPayload): Promise<void> {
  await Notification.create({
    userId,
    title: payload.title,
    body: payload.body,
    type: payload.type || 'general',
    data: payload.data || {},
  });

  socketEmit.notification(userId, payload);

  const tokens = await DeviceToken.findAll({ where: { userId }, attributes: ['token'] });
  await sendToTokens(tokens.map((t) => t.token), payload);
}

/* Broadcast to many users (admin feature). Persists one row per user so it
 * shows up in each inbox, and pushes to all their devices. */
export async function notifyManyUsers(userIds: string[], payload: PushPayload): Promise<void> {
  if (userIds.length === 0) return;
  await Notification.bulkCreate(
    userIds.map((userId) => ({
      userId,
      title: payload.title,
      body: payload.body,
      type: payload.type || 'broadcast',
      data: payload.data || {},
    }))
  );
  userIds.forEach((id) => socketEmit.notification(id, payload));

  const tokens = await DeviceToken.findAll({ where: { userId: userIds }, attributes: ['token'] });
  await sendToTokens(tokens.map((t) => t.token), payload);
}
