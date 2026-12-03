'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient, { CLIENT_TOKEN_KEY, CLIENT_USER_KEY } from '@/lib/axios';
import { ClientUser, OAuthProviderKey } from '@/types';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
  phone?: string;
  city?: string;
  address?: string;
}

interface CustomerAuthContextType {
  customer: ClientUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  login: (email: string, password: string) => Promise<ClientUser>;
  register: (payload: RegisterPayload) => Promise<ClientUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<ClientUser | null>;
  setSession: (user: ClientUser, token: string) => void;
  updateLocalCustomer: (user: ClientUser) => void;
  completeOAuthExchange: (exchangeCode: string) => Promise<ClientUser>;
  oauthDemoLogin: (provider: OAuthProviderKey, name: string, email: string) => Promise<ClientUser>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<ClientUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const clearSession = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CLIENT_TOKEN_KEY);
      localStorage.removeItem(CLIENT_USER_KEY);
    }
    setToken(null);
    setCustomer(null);
  }, []);

  const setSession = useCallback((user: ClientUser, authToken: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(CLIENT_TOKEN_KEY, authToken);
      localStorage.setItem(CLIENT_USER_KEY, JSON.stringify(user));
    }
    setToken(authToken);
    setCustomer(user);
  }, []);

  const updateLocalCustomer = useCallback((user: ClientUser) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(CLIENT_USER_KEY, JSON.stringify(user));
    }
    setCustomer(user);
  }, []);

  // Hydrate from localStorage and silently verify session with /shop/auth/me
  useEffect(() => {
    const storedToken = localStorage.getItem(CLIENT_TOKEN_KEY);
    const storedUser = localStorage.getItem(CLIENT_USER_KEY);

    if (storedToken) {
      setToken(storedToken);
      if (storedUser) {
        try {
          setCustomer(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem(CLIENT_USER_KEY);
        }
      }

      apiClient
        .get('/shop/auth/me')
        .then((res) => {
          if (res.data?.data) {
            updateLocalCustomer(res.data.data);
          }
        })
        .catch(() => {
          clearSession();
        })
        .finally(() => {
          setIsHydrated(true);
        });
    } else {
      setIsHydrated(true);
    }
  }, [clearSession, updateLocalCustomer]);

  const login = async (email: string, password: string): Promise<ClientUser> => {
    const res = await apiClient.post('/shop/auth/login', { email, password });
    const user: ClientUser = res.data.data.user;
    const authToken: string = res.data.data.token;
    setSession(user, authToken);
    return user;
  };

  const register = async (payload: RegisterPayload): Promise<ClientUser> => {
    const res = await apiClient.post('/shop/auth/register', payload);
    const user: ClientUser = res.data.data.user;
    const authToken: string = res.data.data.token;
    setSession(user, authToken);
    return user;
  };

  const logout = async (): Promise<void> => {
    try {
      if (token) {
        await apiClient.post('/shop/auth/logout');
      }
    } catch {
      // ignore network/already-revoked errors on logout
    } finally {
      clearSession();
    }
  };

  const refreshProfile = async (): Promise<ClientUser | null> => {
    if (!token) return null;
    try {
      const res = await apiClient.get('/shop/auth/me');
      if (res.data?.data) {
        updateLocalCustomer(res.data.data);
        return res.data.data;
      }
      return null;
    } catch {
      return null;
    }
  };

  const completeOAuthExchange = async (exchangeCode: string): Promise<ClientUser> => {
    const res = await apiClient.post('/shop/auth/oauth/exchange', {
      exchange_code: exchangeCode,
    });
    const user: ClientUser = res.data.data.user;
    const authToken: string = res.data.data.token;
    setSession(user, authToken);
    return user;
  };

  const oauthDemoLogin = async (
    provider: OAuthProviderKey,
    name: string,
    email: string
  ): Promise<ClientUser> => {
    const res = await apiClient.post(`/shop/auth/oauth/${provider}/demo`, { name, email });
    const user: ClientUser = res.data.data.user;
    const authToken: string = res.data.data.token;
    setSession(user, authToken);
    return user;
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        token,
        isAuthenticated: Boolean(token && customer),
        isHydrated,
        login,
        register,
        logout,
        refreshProfile,
        setSession,
        updateLocalCustomer,
        completeOAuthExchange,
        oauthDemoLogin,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error('useCustomerAuth must be used within a CustomerAuthProvider');
  }
  return ctx;
}
