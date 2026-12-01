import { useAuthStore } from "@/config/store/auth";
import { Navigate, Outlet } from "react-router-dom";
import { LogoMark } from "@/components/LogoMark";
import { LoginShowcase } from "@/components/LoginShowcase";

const AuthLayout = () => {
  const { isAuthenticated, email } = useAuthStore((store) => store?.user);

  if (isAuthenticated && email) {
    return <Navigate to="/dashboard/home" />;
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <a href="#" className="flex items-center gap-2 font-medium">
            <LogoMark size={48} />
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full">
            <Outlet />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-[#1b1b1b] lg:block">
        <LoginShowcase />
      </div>
    </div>
  );
};

export default AuthLayout;
