import { API_URL } from "../config";
import { ApiError, getAuthToken } from "./client";

function parseFilename(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=utf-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ""));
    } catch {
      return fallback;
    }
  }
  const simpleMatch = header.match(/filename="?([^";]+)"?/i);
  return simpleMatch?.[1] || fallback;
}

export async function downloadFile(path: string, fallbackFilename: string): Promise<void> {
  const headers = new Headers();
  const token = getAuthToken();
  if (token) {
    headers.set("Authorization", `Token ${token}`);
  }
  const response = await fetch(`${API_URL}${path}`, { headers });
  if (!response.ok) {
    const text = await response.text();
    let detail = text;
    try {
      const parsed = JSON.parse(text) as { detail?: string } | Record<string, unknown>;
      if (typeof parsed.detail === "string") detail = parsed.detail;
    } catch {
      // ignore parse errors, keep text
    }
    throw new ApiError(response.status, detail || `Ошибка скачивания (${response.status})`);
  }
  const blob = await response.blob();
  const filename = parseFilename(response.headers.get("Content-Disposition"), fallbackFilename);
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}
