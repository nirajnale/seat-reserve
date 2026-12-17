const BASE = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

export function getAccessToken() {
  return localStorage.getItem("access");
}

export function setTokens(data) {
  localStorage.setItem("access", data.access);
  if (data.refresh) localStorage.setItem("refresh", data.refresh);
}

export function clearTokens() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

export async function api(path, options = {}) {
  const token = getAccessToken();
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const response = await fetch(`${BASE}${path}`, { ...options, headers });
  const body = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body?.detail || Object.values(body || {}).flat().join(" ") || "Request failed";
    throw new Error(message);
  }
  return body;
}
