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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ApiResult, AuthResult, UploadResult } from './types';

const API_BASE_KEY = 'bgg_api_base';
const TOKEN_KEY = 'bgg_auth_token';

export function defaultApiBase(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) return normalizeApiBase(envUrl);
  if (Platform.OS === 'android') return 'http://10.0.2.2:8787';
  return 'http://127.0.0.1:8787';
}

export function normalizeApiBase(input?: string | null): string {
  let value = String(input || '').trim();
  if (!value) return defaultApiBase();
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  return value.replace(/\/+$/, '');
}

let cachedBase: string | null = null;
let cachedToken: string | null | undefined;

export async function initApiBase(): Promise<string> {
  if (cachedBase) return cachedBase;
  const stored = await AsyncStorage.getItem(API_BASE_KEY).catch(() => null);
  cachedBase = stored ? normalizeApiBase(stored) : defaultApiBase();
  return cachedBase;
}

export async function setApiBase(value: string): Promise<string> {
  const normalized = normalizeApiBase(value);
  cachedBase = normalized;
  await AsyncStorage.setItem(API_BASE_KEY, normalized).catch(() => undefined);
  return normalized;
}

export async function getStoredToken(): Promise<string | null> {
  if (cachedToken !== undefined) return cachedToken;
  cachedToken = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  return cachedToken;
}

export async function setStoredToken(token: string): Promise<void> {
  cachedToken = token;
  await AsyncStorage.setItem(TOKEN_KEY, token).catch(() => undefined);
}

export async function clearStoredToken(): Promise<void> {
  cachedToken = null;
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => undefined);
}

export function resolveMediaUrl(base: string, url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  const baseUrl = normalizeApiBase(base || defaultApiBase());
  return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function requestJson<T>(path: string, options: RequestInit, timeoutMs = 18000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${await initApiBase()}${path}`, {
      ...options,
      signal: controller.signal,
    });
    const text = await response.text();
    let payload: unknown;
    try {
      payload = text ? JSON.parse(text) : {};
    } catch (_) {
      throw new Error('服务器返回了无法识别的数据');
    }
    return payload as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络或服务器地址');
    }
    if (error instanceof Error && error.message === '服务器返回了无法识别的数据') {
      throw error;
    }
    throw new Error('无法连接 API 服务，请确认后端已启动且服务器地址正确');
  } finally {
    clearTimeout(timer);
  }
}

export async function invoke<T extends ApiResult = ApiResult>(
  name: string,
  data: object = {},
  tokenOverride?: string | null
): Promise<T> {
  const token = tokenOverride === undefined ? await getStoredToken() : tokenOverride;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson<T>('/api/invoke', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name, data }),
  });
}

export async function ensureGuestSession(): Promise<AuthResult> {
  const result = await invoke<AuthResult>('auth.guest', {}, null);
  if (!result.ok || !result.token) throw new Error(result.msg || '无法初始化访客会话');
  await setStoredToken(result.token);
  return result;
}

export async function uploadImage(dataBase64: string, mimeType: string): Promise<UploadResult> {
  const token = await getStoredToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return requestJson<UploadResult>(
    '/api/upload',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ dataBase64, mimeType }),
    },
    40000
  );
}

export async function testServer(url?: string): Promise<{ ok: boolean; msg?: string }> {
  const base = normalizeApiBase(url || (await initApiBase()));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${base}/api/health`, { signal: controller.signal });
    const payload = (await response.json()) as { ok?: boolean };
    return payload.ok ? { ok: true } : { ok: false, msg: '服务响应异常' };
  } catch (_) {
    return { ok: false, msg: '无法连接该服务器，请检查地址与网络' };
  } finally {
    clearTimeout(timer);
  }
}

