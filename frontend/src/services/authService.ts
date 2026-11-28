import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '@/types';
import { apiRequest, clearAuthTokens, setAuthTokens } from './api';

const USER_ADDRESS_PREFIX = 'tashkent_user_address_';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  phone?: string;
  first_name?: string;
  last_name?: string;
  address?: string;
}

interface TokenResponse {
  access: string;
  refresh: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<User> {
    const tokens = await apiRequest<TokenResponse>('/auth/token/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(payload),
    });
    await setAuthTokens(tokens.access, tokens.refresh);
    return authService.getMe();
  },

  async register(payload: RegisterPayload): Promise<User> {
    const { address, ...apiPayload } = payload;
    await apiRequest('/users/register/', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(apiPayload),
    });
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

