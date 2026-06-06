import { Platform } from 'react-native';
import { notificationApi } from '../api';

/* FCM wiring. We import @react-native-firebase/messaging lazily so the JS
 * bundle still loads on a dev machine where the native module isn't linked yet.
 * Call registerForPush() after login. */

export async function registerForPush(): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const messaging = require('@react-native-firebase/messaging').default;

    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    if (!enabled) return;

    const token = await messaging().getToken();
    if (token) {
      await notificationApi.registerToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
    }

    // Refresh the registration if FCM rotates the token.
    messaging().onTokenRefresh(async (newToken: string) => {
      await notificationApi.registerToken(newToken, Platform.OS === 'ios' ? 'ios' : 'android').catch(() => undefined);
    });
  } catch (err) {
    // Native module not installed/linked (e.g. running in a JS-only context).
    // eslint-disable-next-line no-console
    console.log('[push] messaging unavailable:', (err as Error).message);
  }
}

/* Subscribe to foreground messages. Returns an unsubscribe fn (or noop). */
export function onForegroundMessage(handler: (msg: { notification?: { title?: string; body?: string } }) => void): () => void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const messaging = require('@react-native-firebase/messaging').default;
    return messaging().onMessage(handler);
  } catch {
    return () => undefined;
  }
}
