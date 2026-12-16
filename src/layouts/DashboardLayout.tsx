import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import ContentSkeleton from "@/components/ContentSkeleton";
import { useAuth } from "@/auth/useAuth";
import { getInitials } from "@/utils/user";
import {
  prefetchCatalogsRoute,
  prefetchProjectsRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch";

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.fullName || user?.email || "Designer";
  const initials = getInitials(displayName, "D");
  const roleLabel = user?.role === "vendor" ? "Vendor" : "Designer";

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard-soft-ui grid min-h-screen grid-cols-[18rem_minmax(0,1fr)] bg-background text-foreground">
      
      <div className="no-print sticky top-0 h-screen w-72 bg-card p-6 flex flex-col border-r border-border shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <NavLink to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-white font-bold">
              ✦
            </div>
            <h1 className="font-semibold text-lg text-foreground">CASA MOOD</h1>
          </NavLink>
        </div>

        <nav className="space-y-2 flex-1">
          
          <SidebarLink to="/dashboard/upload" label="New Project" onPrefetch={prefetchUploadRoute} />
          <SidebarLink to="/dashboard/projects" label="My Projects" onPrefetch={prefetchProjectsRoute} />
          <SidebarLink to="/dashboard/catalogs" label="My Catalogs" onPrefetch={prefetchCatalogsRoute} />

        </nav>

        
        <div className="mt-auto pt-6 border-t border-border space-y-3">
          <div className="bg-muted rounded-2xl p-4 flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center text-white font-semibold italic shrink-0">{initials}</div>
            <div className="min-w-0">
              <p className="font-semibold text-foreground text-sm truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground">{roleLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-muted-foreground transition hover:bg-muted hover:text-red-500 cursor-pointer"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </div>

      
      <main className="min-w-0 w-full flex-1 max-w-none px-6 py-8 lg:px-8 lg:py-10">
        <Suspense fallback={<ContentSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

interface SidebarLinkProps {
  to: string;
  label: string;
  onPrefetch?: () => void;
}

function SidebarLink({ to, label, onPrefetch }: SidebarLinkProps) {
  return (
    <NavLink
      to={to}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      className={({ isActive }) =>
        `block p-3 rounded-full transition-all ${
          isActive ? "bg-accent text-white shadow-md" : "text-muted-foreground hover:bg-muted"
        }`
      }
    >
      {label}
    </NavLink>
  );
}
