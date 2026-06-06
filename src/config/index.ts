import { Platform } from 'react-native';

/* On Android emulators localhost maps to 10.0.2.2; iOS simulator can use
 * localhost directly. Override API_BASE_URL for a physical device / staging. */
const DEV_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const config = {
  apiBaseUrl: __DEV__ ? `http://${DEV_HOST}:4000/api` : 'https://api.coffeeshop.com/api',
  socketUrl: __DEV__ ? `http://${DEV_HOST}:4000` : 'https://api.coffeeshop.com',
};
