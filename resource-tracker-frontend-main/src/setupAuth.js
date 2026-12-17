import axios from "axios";

const TOKEN_KEY = "auth_token";
// Only requests to our own API get the token (never to third-party URLs)
const API_PATH = /\/api\/(v1|public)\//;
// Calls where a 401 just means "wrong credentials / code", not "session expired"
const NO_REDIRECT = /\/api\/v1\/user\/(login|sendOtp|verifyOtp|forgotPassword)|\/api\/public\//;

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token) => sessionStorage.setItem(TOKEN_KEY, token);
export const clearSession = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  // keep only the notification centre's cleared/dismissed markers (ids and times, nothing personal)
  const keep = Object.keys(localStorage)
    .filter((k) => k.startsWith("notif_"))
    .map((k) => [k, localStorage.getItem(k)]);
  localStorage.clear();
  keep.forEach(([k, v]) => localStorage.setItem(k, v));
};

const isApiUrl = (url) => API_PATH.test(String(url || ""));

// Turns a backend error into a readable string (never an object)
export const apiError = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data) return data;
  return data?.details?.[0] || data?.errorMessage || data?.message || fallback;
};

function onUnauthorized(url, status) {
  if (status === 401 && getToken() && !NO_REDIRECT.test(String(url || ""))) {
    clearSession();
    window.location.assign("/");
  }
}

// ---- axios ----
axios.interceptors.request.use((config) => {
  const token = getToken();
  const url = (config.baseURL || "") + (config.url || "");
  if (token && isApiUrl(url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    onUnauthorized(error?.config?.url, error?.response?.status);
    return Promise.reject(error);
  }
);

// ---- fetch ----
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  const url = typeof input === "string" ? input : input?.url;
  const token = getToken();
  if (token && isApiUrl(url)) {
    const headers = new Headers(init.headers || (typeof input !== "string" ? input.headers : undefined));
    headers.set("Authorization", `Bearer ${token}`);
    init = { ...init, headers };
  }
  return nativeFetch(input, init).then((res) => {
    onUnauthorized(url, res.status);
    return res;
  });
};