import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, CalendarDays, Wallet, Camera, FileBarChart, Wrench, BarChart3, Database, Images, Package } from "lucide-react";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { GlobalSearch } from "./GlobalSearch";
import { NotificationPanel } from "./NotificationPanel";
import { TitleBar, isTauri } from "./TitleBar";
import vexonLogo from "/vexon-logo.png";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Orders", href: "/orders", icon: Camera },
  { name: "Clients", href: "/clients", icon: Users },
  { name: "Calendar", href: "/calendar", icon: CalendarDays },
  { name: "Budget", href: "/budget", icon: Wallet },
  { name: "Reports", href: "/reports", icon: FileBarChart },
  { name: "Media Gallery", href: "/gallery", icon: Images },
  { name: "Equipment", href: "/equipment", icon: Wrench },
  { name: "Packages", href: "/packages", icon: Package },
  { name: "Insights", href: "/insights", icon: BarChart3 },
  { name: "Data & Backup", href: "/data", icon: Database },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: health } = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });
  const tauri = isTauri();

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      {/* Custom title bar — only shown inside Tauri desktop app */}
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 border-r border-sidebar-border bg-sidebar flex flex-col">
          {/* Logo area — hide in Tauri since brand is already in the title bar */}
          {!tauri && (
            <div className="h-16 flex items-center px-4 border-b border-sidebar-border shrink-0">
              <img src={vexonLogo} alt="Vexon Studios" className="h-9 w-auto object-contain" />
            </div>
          )}

          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navigation.map((item) => {
              const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  }`}
                >
                  <item.icon className={`w-5 h-5 ${isActive ? "text-primary" : ""}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-sidebar-border text-xs text-muted-foreground flex items-center justify-between">
            <span>API Status:</span>
            <span className={`flex items-center gap-1 ${health?.status === "ok" ? "text-emerald-500" : "text-red-500"}`}>
              <span className="w-2 h-2 rounded-full bg-current" />
              {health?.status || "Offline"}
            </span>
          </div>
        </div>

        {/* Main content */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          <div className="h-14 border-b border-border flex items-center px-8 gap-4 shrink-0">
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-2">
              <NotificationPanel />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-8">
            <div className="max-w-6xl mx-auto">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
