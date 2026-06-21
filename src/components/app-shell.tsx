import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Home, Compass, User, Settings, LogOut, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useMyProfile } from "@/lib/queries";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { data: me } = useMyProfile();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const nav = [
    { to: "/feed", label: "Feed", icon: Home },
    { to: "/explore", label: "Explore", icon: Compass },
    me ? { to: `/profile/${me.username}`, label: "Profile", icon: User } : null,
    { to: "/settings", label: "Settings", icon: Settings },
  ].filter(Boolean) as { to: string; label: string; icon: any }[];

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 flex-col border-r border-border p-5 sticky top-0 h-screen">
        <Link to="/feed" className="flex items-center gap-2 mb-8">
          <div className="size-9 rounded-xl bg-primary/20 grid place-items-center">
            <Sparkles className="size-5 text-primary" />
          </div>
          <span className="text-xl font-bold brand-gradient-text">Pulse</span>
        </Link>
        <nav className="flex flex-col gap-1 flex-1">
          {nav.map((n) => {
            const active = path === n.to || (n.to !== "/feed" && path.startsWith(n.to));
            return (
              <Link
                key={n.to}
                to={n.to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <n.icon className="size-5" />
                {n.label}
              </Link>
            );
          })}
        </nav>
        {me && (
          <div className="mt-4 pt-4 border-t border-border flex items-center gap-3">
            <Avatar className="size-9">
              <AvatarImage src={me.avatar_url ?? undefined} />
              <AvatarFallback>{me.username?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{me.display_name || me.username}</div>
              <div className="text-xs text-muted-foreground truncate">@{me.username}</div>
            </div>
            <Button variant="ghost" size="icon" onClick={signOut} title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        )}
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0">
        <div className="max-w-2xl mx-auto px-4 py-6">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 border-t border-border bg-background/95 backdrop-blur z-40">
        <div className="flex justify-around py-2">
          {nav.map((n) => {
            const active = path === n.to || (n.to !== "/feed" && path.startsWith(n.to));
            return (
              <Link key={n.to} to={n.to}
                className={`flex flex-col items-center gap-1 p-2 ${active ? "text-primary" : "text-muted-foreground"}`}>
                <n.icon className="size-5" />
                <span className="text-[10px]">{n.label}</span>
              </Link>
            );
          })}
          <button onClick={signOut} className="flex flex-col items-center gap-1 p-2 text-muted-foreground">
            <LogOut className="size-5" />
            <span className="text-[10px]">Sign out</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
