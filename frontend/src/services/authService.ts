import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '@/types';
import { apiRequest, clearAuthTokens, setAuthTokens } from './api';
import { logger } from '@/utils/logger';

const USER_ADDRESS_PREFIX = 'tashkent_user_address_';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email?: string;
  password: string;
  phone?: string;
  first_name?: string;
  last_name?: string;
  address?: string;
  role?: 'customer' | 'admin';
  admin_code?: string;
}

interface TokenResponse {
  access: string;
  refresh: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<User> {
    logger.info('SignIn:Service', `Step 1/3: Requesting JWT token for username=${payload.username}`);
    const tokens = await apiRequest<TokenResponse>('/auth/token/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(payload),
    });
    logger.info('SignIn:Service', 'Step 2/3: Saving auth tokens locally');
    await setAuthTokens(tokens.access, tokens.refresh);
    logger.info('SignIn:Service', 'Step 3/3: Fetching user profile (/users/me/)');
    return authService.getMe();
  },

  async register(payload: RegisterPayload): Promise<User> {
    logger.info('Register:Service', `Step 1/2: Creating account username=${payload.username} role=${payload.role ?? 'customer'}`);
    const { address, ...apiPayload } = payload;
    await apiRequest('/users/register/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(apiPayload),
    });
    logger.info('Register:Service', `Step 2/2: Auto-signing in username=${payload.username}`);
    const user = await authService.login({
      username: payload.username,
      password: payload.password,
    });
    if (address?.trim()) {
      await AsyncStorage.setItem(
        `${USER_ADDRESS_PREFIX}${user.id}`,
        address.trim()
      );
      return { ...user, address: address.trim() };
    }
    return user;
  },

  async getMe(): Promise<User> {
    const user = await apiRequest<User>('/users/me/');
    const savedAddress = await AsyncStorage.getItem(
      `${USER_ADDRESS_PREFIX}${user.id}`
    );
    return savedAddress ? { ...user, address: savedAddress } : user;
  },

  async updateMe(payload: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    address?: string;
  }): Promise<User> {
    const { address, ...apiPayload } = payload;
    const updated = await apiRequest<User>('/users/me/', {
      method: 'PATCH',
      body: JSON.stringify(apiPayload),
    });
    if (address !== undefined) {
      await AsyncStorage.setItem(
        `${USER_ADDRESS_PREFIX}${updated.id}`,
        address.trim()
      );
      return { ...updated, address: address.trim() };
    }
    const savedAddress = await AsyncStorage.getItem(
      `${USER_ADDRESS_PREFIX}${updated.id}`
    );
    return savedAddress ? { ...updated, address: savedAddress } : updated;
  },

  async saveLocalAddress(userId: number, address: string): Promise<void> {
    await AsyncStorage.setItem(`${USER_ADDRESS_PREFIX}${userId}`, address);
  },

  async logout(): Promise<void> {
    await clearAuthTokens();
  },
};

