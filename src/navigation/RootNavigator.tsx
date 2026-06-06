import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { Loader } from '../components';
import { useAppDispatch, useAppSelector } from '../store';
import { hydrateAuth, forceLogout } from '../store/authSlice';
import { setUnauthorizedHandler } from '../api/client';
import { connectSocket, disconnectSocket } from '../services/socket';
import { AuthNavigator } from './AuthNavigator';
import { CustomerNavigator } from './CustomerNavigator';
import { StaffNavigator } from './StaffNavigator';
import { AdminNavigator } from './AdminNavigator';

/* Chooses the navigator tree based on auth state + role, restores the session
 * on launch, and keeps the realtime socket connected while authenticated. */
export const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user, status, hydrated } = useAppSelector((s) => s.auth);

  // Restore session once on mount.
  useEffect(() => {
    dispatch(hydrateAuth());
    // A failed token refresh in the axios layer boots the user out.
    setUnauthorizedHandler(() => {
      disconnectSocket();
      dispatch(forceLogout());
    });
  }, [dispatch]);

  // Connect/disconnect the socket as auth state changes.
  useEffect(() => {
    if (status === 'authenticated') {
      connectSocket().catch(() => undefined);
    } else {
      disconnectSocket();
    }
  }, [status]);

  if (!hydrated || status === 'loading') {
    return <Loader label="Loading…" />;
  }

  const renderTree = () => {
    if (status !== 'authenticated' || !user) return <AuthNavigator />;
    switch (user.role) {
      case 'admin':
        return <AdminNavigator />;
      case 'staff':
        return <StaffNavigator />;
      default:
        return <CustomerNavigator />;
    }
  };

  return <NavigationContainer>{renderTree()}</NavigationContainer>;
};
