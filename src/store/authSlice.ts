import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { User } from '../types/models';
import { authApi } from '../api';
import { storage } from '../services/storage';

interface AuthState {
  user: User | null;
  status: 'loading' | 'authenticated' | 'unauthenticated';
  hydrated: boolean;
}

const initialState: AuthState = {
  user: null,
  status: 'loading',
  hydrated: false,
};

/* Restores the persisted session on app launch. */
export const hydrateAuth = createAsyncThunk('auth/hydrate', async () => {
  const token = await storage.getAccessToken();
  if (!token) return null;
  try {
    const user = await authApi.me();
    await storage.setUser(user);
    return user;
  } catch {
    const cached = await storage.getUser<User>();
    return cached;
  }
});

export const verifyOtp = createAsyncThunk(
  'auth/verifyOtp',
  async ({ phone, code, name }: { phone: string; code: string; name?: string }) => {
    const result = await authApi.verifyOtp(phone, code, name);
    await storage.setTokens(result.accessToken, result.refreshToken);
    await storage.setUser(result.user);
    return result.user;
  }
);

export const staffLogin = createAsyncThunk(
  'auth/staffLogin',
  async ({ email, password }: { email: string; password: string }) => {
    const result = await authApi.staffLogin(email, password);
    await storage.setTokens(result.accessToken, result.refreshToken);
    await storage.setUser(result.user);
    return result.user;
  }
);

export const logout = createAsyncThunk('auth/logout', async () => {
  const refreshToken = await storage.getRefreshToken();
  try {
    await authApi.logout(refreshToken ?? undefined);
  } catch {
    /* best-effort */
  }
  await storage.clearAuth();
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
    },
    forceLogout(state) {
      state.user = null;
      state.status = 'unauthenticated';
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateAuth.fulfilled, (state, action) => {
        state.user = action.payload ?? null;
        state.status = action.payload ? 'authenticated' : 'unauthenticated';
        state.hydrated = true;
      })
      .addCase(hydrateAuth.rejected, (state) => {
        state.status = 'unauthenticated';
        state.hydrated = true;
      })
      .addCase(verifyOtp.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
      })
      .addCase(staffLogin.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'authenticated';
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
      });
  },
});

export const { setUser, forceLogout } = authSlice.actions;
export default authSlice.reducer;
