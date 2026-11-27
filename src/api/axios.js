import axios from "axios";
import * as SecureStore from "expo-secure-store";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://sachipatel-farm-advisory-back-1.onrender.com/api";

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

let onUnauthorizedCallback = null;

export const setUnauthorizedHandler = (fn) => {
  onUnauthorizedCallback = fn;
};

export const resolveMediaUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${BACKEND_ORIGIN}${clean}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

api.interceptors.request.use(
  async (config) => {
    const token = await SecureStore.getItemAsync("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await SecureStore.deleteItemAsync("token");
      if (typeof onUnauthorizedCallback === "function") {
        onUnauthorizedCallback();
      }
    }
    return Promise.reject(error);
  }
);

export const formatApiError = (err, fallback = "Request failed.") => {
  if (!err?.response) {
    return "Cannot connect to server. Please check your internet connection and try again.";
  }
  return (
    err.response?.data?.errors?.[0]?.message ||
    err.response?.data?.message ||
    err.response?.data?.error ||
    fallback
  );
};

export default api;
