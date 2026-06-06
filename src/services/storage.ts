import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  accessToken: '@cs/accessToken',
  refreshToken: '@cs/refreshToken',
  user: '@cs/user',
  onboarded: '@cs/onboarded',
};

export const storage = {
  async setTokens(accessToken: string, refreshToken: string) {
    await AsyncStorage.multiSet([
      [KEYS.accessToken, accessToken],
      [KEYS.refreshToken, refreshToken],
    ]);
  },
  async getAccessToken() {
    return AsyncStorage.getItem(KEYS.accessToken);
  },
  async getRefreshToken() {
    return AsyncStorage.getItem(KEYS.refreshToken);
  },
  async setUser(user: unknown) {
    await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
  },
  async getUser<T>(): Promise<T | null> {
    const raw = await AsyncStorage.getItem(KEYS.user);
    return raw ? (JSON.parse(raw) as T) : null;
  },
  async clearAuth() {
    await AsyncStorage.multiRemove([KEYS.accessToken, KEYS.refreshToken, KEYS.user]);
  },
  async setOnboarded() {
    await AsyncStorage.setItem(KEYS.onboarded, '1');
  },
  async isOnboarded() {
    return (await AsyncStorage.getItem(KEYS.onboarded)) === '1';
  },
};
