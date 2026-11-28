import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { User } from '@/types';
import { getAccessToken } from '@/services/api';
import {
  authService,
  LoginPayload,
  RegisterPayload,
} from '@/services/authService';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  updateProfile: (payload: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    address?: string;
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
      setUser(me);
    } catch {
      await authService.logout();
      setUser(null);
    } finally {
      setLoading(false);
    }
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
    const me = await authService.login(payload);
    setUser(me);
    return me;
  };

  const register = async (payload: RegisterPayload): Promise<User> => {
    const me = await authService.register(payload);
    setUser(me);
    return me;
  };

  const updateProfile = async (payload: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    address?: string;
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
