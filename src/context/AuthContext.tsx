// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredToken,
  defaultApiBase,
  getStoredToken,
  initApiBase,
  invoke,
  setApiBase as persistApiBase,
  setStoredToken,
} from '../api/client';
import { AuthResult, RegisterResult, Role, User } from '../api/types';
import { errorMessage } from '../utils/format';

interface RegisterPayload {
  role: Role;
  name: string;
  className: string;
  subject?: string;
  studentNo?: string;
}

interface AuthContextValue {
  ready: boolean;
  apiBase: string;
  openid: string;
  recoveryCode: string;
  user: User | null;
  bootError: string;
  refresh: () => Promise<User | null>;
  register: (payload: RegisterPayload) => Promise<RegisterResult>;
  loginWithCode: (code: string) => Promise<AuthResult>;
  demoLogin: (role: Role) => Promise<AuthResult>;
  logout: () => Promise<void>;
  changeServer: (url: string) => Promise<{ ok: boolean; msg?: string }>;
  retryConnection: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [apiBase, setApiBaseState] = useState(defaultApiBase());
  const [openid, setOpenid] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [bootError, setBootError] = useState('');

  const createGuest = useCallback(async () => {
    const guest = await invoke<AuthResult>('auth.guest', {}, null);
    if (!guest.ok || !guest.token) throw new Error(guest.msg || '无法初始化访客会话');
    await setStoredToken(guest.token);
    setOpenid(guest.openid);
    setRecoveryCode(guest.recoveryCode);
    setUser(null);
    setBootError('');
    return guest;
  }, []);

  const bootstrap = useCallback(async () => {
    setReady(false);
    const base = await initApiBase();
    setApiBaseState(base);
    try {
      const token = await getStoredToken();
      if (token) {
        const existing = await invoke<AuthResult>('login', {}, token);
        if (existing.ok && existing.openid) {
          setOpenid(existing.openid);
          setRecoveryCode(existing.recoveryCode || '');
          setUser(existing.user || null);
          setBootError('');
          setReady(true);
          return;
        }
        await clearStoredToken();
      }
      await createGuest();
    } catch (error) {
      setBootError(errorMessage(error, '无法连接 API 服务'));
    } finally {
      setReady(true);
    }
  }, [createGuest]);

  useEffect(() => {
    bootstrap().catch(() => setReady(true));
  }, [bootstrap]);

  const refresh = useCallback(async (): Promise<User | null> => {
    try {
      const result = await invoke<AuthResult>('login');
      if (result.ok && result.openid) {
        setOpenid(result.openid);
        if (result.recoveryCode) setRecoveryCode(result.recoveryCode);
        setUser(result.user || null);
      }
      return result.user || null;
    } catch (_) {
      return null;
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<RegisterResult> => {
    const token = await getStoredToken();
    if (!token) await createGuest();
    const result = await invoke<RegisterResult>('register', payload);
    if (result.ok) {
      setUser(result.user || null);
      if (result.recoveryCode) setRecoveryCode(result.recoveryCode);
      setBootError('');
    }
    return result;
  }, [createGuest]);

  const loginWithCode = useCallback(async (code: string): Promise<AuthResult> => {
    const result = await invoke<AuthResult>('loginWithCode', { recoveryCode: code }, null);
    if (result.ok && result.token) {
      await setStoredToken(result.token);
      setOpenid(result.openid);
      setRecoveryCode(result.recoveryCode || '');
      setUser(result.user || null);
      setBootError('');
    }
    return result;
  }, []);

  const demoLogin = useCallback(async (role: Role): Promise<AuthResult> => {
    const result = await invoke<AuthResult>('demo.login', { role }, null);
    if (result.ok && result.token) {
      await setStoredToken(result.token);
      setOpenid(result.openid);
      setRecoveryCode(result.recoveryCode || '');
      setUser(result.user || null);
      setBootError('');
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    try {
      await invoke('logout');
    } catch (_) {
      // Even if the network is unavailable, local logout must still succeed.
    }
    await clearStoredToken();
    setUser(null);
    setOpenid('');
    setRecoveryCode('');
    try {
      await createGuest();
    } catch (error) {
      setBootError(errorMessage(error, '无法连接 API 服务'));
    }
  }, [createGuest]);

  const changeServer = useCallback(async (url: string): Promise<{ ok: boolean; msg?: string }> => {
    try {
      const normalized = await persistApiBase(url);
      setApiBaseState(normalized);
      await clearStoredToken();
      await createGuest();
      return { ok: true };
    } catch (error) {
      const message = errorMessage(error, '连接服务器失败');
      setBootError(message);
      return { ok: false, msg: message };
    }
  }, [createGuest]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      apiBase,
      openid,
      recoveryCode,
      user,
      bootError,
      refresh,
      register,
      loginWithCode,
      demoLogin,
      logout,
      changeServer,
      retryConnection: bootstrap,
    }),
    [apiBase, bootError, bootstrap, changeServer, demoLogin, loginWithCode, logout, openid, ready, recoveryCode, refresh, register, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

