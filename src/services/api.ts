import axios, { AxiosHeaders } from "axios";
import { backendUrl } from "./config";
import {
  clearAuthSession,
  getAuthToken,
  getAuthTokenType,
  isAuthenticated,
} from "./authStorage";

const api = axios.create({
  baseURL: backendUrl,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (isAuthenticated()) {
    const token = getAuthToken();
    if (token) {
      const headers = AxiosHeaders.from(config.headers);
      headers.set("Authorization", `${getAuthTokenType()} ${token}`);
      config.headers = headers;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Browser will surface CORS / unreachable backend as "Network Error" with no response.
    if (axios.isAxiosError(error) && !error.response) {
      const base = backendUrl ? backendUrl : "(same-origin)";
      error.message = `Network Error: backend unreachable (baseURL=${base})`;
    }
    if (error?.response?.status === 401) {
      clearAuthSession();
    }
    return Promise.reject(error);
  }
);

export default api;
