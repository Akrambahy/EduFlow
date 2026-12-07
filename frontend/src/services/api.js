/**
 * API transport and authentication client for EduFlow.
 *
 * Base URL is configured via VITE_API_BASE_URL and defaults to /api/v1.
 * Authentication demo behavior is controlled by VITE_USE_DEMO.
 *
 * Feature services select local mock implementations separately through
 * VITE_USE_MOCKS; that switch does not replace this authentication transport.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
export const USE_DEMO =
  String(import.meta.env.VITE_USE_DEMO || "false").toLowerCase() === "true";

class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.code = data?.code;
  }
}

let refreshPromise = null;

function getToken() {
  return localStorage.getItem("eduflow_token");
}

function setToken(token) {
  if (token) localStorage.setItem("eduflow_token", token);
  else localStorage.removeItem("eduflow_token");
}

function clearSession() {
  localStorage.removeItem("eduflow_token");
  localStorage.removeItem("eduflow_user");
}

async function parseResponse(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      const data = await parseResponse(response);
      if (!response.ok) {
        clearSession();
        throw new ApiError(
          data?.message || "Session expired",
          response.status,
          data,
        );
      }
      if (data?.token) setToken(data.token);
      if (data?.user) localStorage.setItem("eduflow_user", JSON.stringify(data.user));
      return data;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function request(endpoint, options = {}, retried = false) {
  const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL}${endpoint}`;
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = { ...(options.headers || {}) };
  if (!isFormData && options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const config = {
    ...options,
    headers,
    credentials: options.credentials || "include",
  };
  if (options.body !== undefined && !isFormData && typeof options.body !== "string") {
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, config);

  if (
    response.status === 401 &&
    !retried &&
    !endpoint.includes("/auth/login") &&
    !endpoint.includes("/auth/refresh")
  ) {
    try {
      await refreshAccessToken();
      return request(endpoint, options, true);
    } catch (err) {
      clearSession();
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
      throw err;
    }
  }

  const data = await parseResponse(response);
  if (!response.ok) {
    throw new ApiError(
      data?.message || `Request failed with status ${response.status}`,
      response.status,
      data,
    );
  }
  return data;
}

export const api = {
  get: (endpoint, options) => request(endpoint, { ...options, method: "GET" }),
  post: (endpoint, body, options) => request(endpoint, { ...options, method: "POST", body }),
  put: (endpoint, body, options) => request(endpoint, { ...options, method: "PUT", body }),
  patch: (endpoint, body, options) => request(endpoint, { ...options, method: "PATCH", body }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: "DELETE" }),
  request,
  setToken,
  getToken,
  clearSession,
  BASE_URL,
  USE_DEMO,
};

export { ApiError };
export default api;
