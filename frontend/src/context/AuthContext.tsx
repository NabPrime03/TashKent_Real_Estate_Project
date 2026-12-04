import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import { User } from '@/types';
import { getAccessToken, setOnAuthFailure } from '@/services/api';
import {
  authService,
  LoginPayload,
  RegisterPayload,
} from '@/services/authService';
import { logger } from '@/utils/logger';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  updateProfile: (payload: {
    username?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    alternate_phone?: string;
    email?: string;
    date_of_birth?: string | null;
    apartment?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }) => Promise<User>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const token = await getAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const me = await authService.getMe();
      setUser((prev) =>
        prev && JSON.stringify(prev) === JSON.stringify(me) ? prev : me
      );
    } catch {
      // Ignore transient network/server errors during background sync;
      // api.ts triggers onAuthFailure if a 401 refresh genuinely fails.
    } finally {
      setLoading(false);
    }
  }, []);

  // Periodic & foreground user profile sync while logged in (every 60s, throttled 15s)
  const lastUserSyncRef = useRef(0);
  useEffect(() => {
    if (!user) return undefined;

    const syncUser = () => {
      const now = Date.now();
      if (now - lastUserSyncRef.current < 15_000) return;
      lastUserSyncRef.current = now;
      refreshUser();
    };

    const timer = setInterval(syncUser, 60_000);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncUser();
    });
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        syncUser();
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      clearInterval(timer);
      appSub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [user?.id, refreshUser]);

  useEffect(() => {
    setOnAuthFailure(() => setUser(null));
    return () => setOnAuthFailure(null);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getAccessToken();
        if (!token) {
          if (active) setUser(null);
          return;
        }
        const me = await authService.getMe();
        if (active) setUser(me);
      } catch {
        await authService.logout();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const signIn = async (payload: LoginPayload): Promise<User> => {
    logger.info('SignIn:Context', `Starting signIn for username=${payload.username}`);
    const me = await authService.login(payload);
    logger.info('SignIn:Context', `User state updated id=${me.id} role=${me.role}`);
    setUser(me);
    return me;
  };

  const register = async (payload: RegisterPayload): Promise<User> => {
    logger.info('Register:Context', `Starting register for username=${payload.username}`);
    const me = await authService.register(payload);
    logger.info('Register:Context', `User state updated id=${me.id} role=${me.role}`);
    setUser(me);
    return me;
  };

  const updateProfile = async (payload: {
    username?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    alternate_phone?: string;
    email?: string;
    date_of_birth?: string | null;
    apartment?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }): Promise<User> => {
    const updated = await authService.updateMe(payload);
    setUser(updated);
    return updated;
  };

  const signOut = async (): Promise<void> => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        register,
        updateProfile,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
