import axios from "axios";
import Cookies from "js-cookie";
import { toast } from "sonner";
import { endSession } from "@/config/session";
import { useAuthStore } from "@/config/store/auth";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const httpClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, 
  headers: {
    "Content-Type": "application/json",
  },
});

httpClient.interceptors.request.use(function (config) {
  const authorizationToken = Cookies.get("accessToken");
  if (authorizationToken) {
    config.headers.Authorization = `Bearer ${authorizationToken}`;
  }
  return config;

},(error) => Promise.reject(error));

// Any 401 (missing, expired or invalid token, removed user) ends the session.
httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      // A 401 from login means wrong credentials, not an expired session.
      const isLogin = error.config?.url === "auth/login";
      // Ignore late answers to requests that were sent with an older token.
      const token = Cookies.get("accessToken");
      const isStale = !!token && error.config?.headers.Authorization !== `Bearer ${token}`;

      if (!isLogin && !isStale && useAuthStore.getState().user.isAuthenticated) {
        endSession();
        toast.error("Session expired", {
          id: "session-expired",
          description: "Please sign in again.",
        });
      }
    }
    return Promise.reject(error);
  },
);

export default httpClient;
