import { queryClient } from "@/config/queryClient";
import { useAuthStore } from "@/config/store/auth";
import { useProfileStore } from "@/config/store/profile";

/**
 * Drops everything tied to the signed-in user. The signed-in layouts watch the
 * auth store, so they send the user to the login page as soon as this runs.
 */
export function endSession() {
  useAuthStore.getState().logout();
  useProfileStore.getState().clearProfile();
  queryClient.clear();
}
