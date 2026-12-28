import { API_URL } from "../config";
import type { Paginated } from "../types/api";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function extractError(data: unknown, status: number): string {
  if (typeof data === "string" && data.trim()) {
    return data;
  }
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") {
      return record.detail;
    }
    if (Array.isArray(record.detail)) {
      return record.detail.map(String).join("; ");
    }
    const messages: string[] = [];
    for (const [field, value] of Object.entries(record)) {
      if (Array.isArray(value)) {
        messages.push(`${field}: ${value.map(String).join(", ")}`);
      } else if (typeof value === "string") {
        messages.push(`${field}: ${value}`);
      } else if (value && typeof value === "object") {
        messages.push(`${field}: ${JSON.stringify(value)}`);
      }
    }
    if (messages.length) {
      return messages.join("; ");
    }
  }
  return `Ошибка запроса (${status})`;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Неизвестная ошибка";
}

const AUTH_STORAGE_KEY = "auth_token";

export type TokenApplyResult = "saved" | "remembered" | "cleared";

export function clearAuthTokens(): void {
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function getAuthToken(): string | null {
  const sessionToken = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
  if (sessionToken) {
    return sessionToken;
  }
  const localToken = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (localToken) {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, localToken);
    return localToken;
  }
  return null;
}

export function initAuthToken(): void {
  if (window.location.pathname === "/token") {
    return;
  }
  getAuthToken();
}

export function applyAuthTokenFromQuery(search: string = window.location.search): TokenApplyResult {
  const params = new URLSearchParams(search);
  const token = params.get("auth_token");
  if (!token) {
    clearAuthTokens();
    return "cleared";
  }
  window.sessionStorage.setItem(AUTH_STORAGE_KEY, token);
  if (params.has("remember")) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, token);
    return "remembered";
  }
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  return "saved";
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && init.body !== null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Token ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, extractError(data, response.status));
  }
  return data as T;
}

export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const headers = new Headers();
  headers.set("Accept", "application/json");
  const token = getAuthToken();
  if (token) {
    headers.set("Authorization", `Token ${token}`);
  }
  const response = await fetch(`${API_URL}${path}`, { method: "POST", body: formData, headers });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    throw new ApiError(response.status, extractError(data, response.status));
  }
  return data as T;
}

export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<Paginated<T>>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  while (true) {
    const response = await fetchPage(page);
    all.push(...response.results);
    if (response.results.length === 0 || !response.next || all.length >= response.count) {
      break;
    }
    page += 1;
  }
  return all;
}

export async function fetchPageWithRecovery<T>(
  fetchPage: (page: number) => Promise<Paginated<T>>,
  page: number,
  pageSize: number,
): Promise<{ page: number; data: Paginated<T> }> {
  try {
    return { page, data: await fetchPage(page) };
  } catch (error) {
    if (page <= 1 || !(error instanceof ApiError) || error.status !== 404) {
      throw error;
    }
    const first = await fetchPage(1);
    const lastPage = Math.max(1, Math.ceil(first.count / pageSize));
    if (lastPage <= 1) {
      return { page: 1, data: first };
    }
    try {
      return { page: lastPage, data: await fetchPage(lastPage) };
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 404) {
        return { page: 1, data: first };
      }
      throw retryError;
    }
  }
}
