import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/config/api/profile.api";
import { endSession } from "@/config/session";
import { useAuthStore } from "@/config/store/auth";
import { useProfileStore } from "@/config/store/profile";

/** Renders its children only for a signed-in user whose profile is available. */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.user.isAuthenticated);
  const profile = useProfileStore((s) => s.profile);
  const setProfile = useProfileStore((s) => s.setProfile);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    // notice quickly when this device has been signed out from elsewhere
    refetchInterval: 30 * 1000,
    refetchOnWindowFocus: "always",
  });

  useEffect(() => {
    if (data) setProfile(data);
  }, [data, setProfile]);

  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;

  // The server could not be reached and there is no saved profile to fall back on.
  if (isError && !profile) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-sm text-muted-foreground">Could not load your account. Check your connection and try again.</p>
        <div className="flex gap-2">
          <Button variant="theme" onClick={() => refetch()}>Retry</Button>
          <Button variant="outline" onClick={endSession}>Sign out</Button>
        </div>
      </div>
    );
  }

  // Also covers the render between the response arriving and the store being updated.
  if (isLoading || !profile) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
