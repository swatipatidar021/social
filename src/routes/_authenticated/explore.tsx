import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { useMyProfile } from "@/lib/queries";
import { FollowButton } from "@/components/follow-button";

export const Route = createFileRoute("/_authenticated/explore")({
  head: () => ({ meta: [{ title: "Explore — Pulse" }] }),
  component: Explore,
});

function Explore() {
  const [q, setQ] = useState("");
  const { data: me } = useMyProfile();

  const { data: users } = useQuery({
    queryKey: ["explore-users", q],
    queryFn: async () => {
      const term = q.trim();
      let query = supabase.from("profiles").select("id,username,display_name,bio,avatar_url").limit(50);
      if (term) query = query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
      else query = query.order("created_at", { ascending: false });
      const { data, error } = await query;
      if (error) throw error;
      if (!me) return data ?? [];
      const ids = (data ?? []).map((u) => u.id);
      const { data: follows } = await supabase.from("follows")
        .select("following_id").eq("follower_id", me.id).in("following_id", ids);
      const set = new Set((follows ?? []).map((f) => f.following_id));
      return (data ?? []).map((u) => ({ ...u, i_follow: set.has(u.id) }));
    },
  });

  return (
    <div className="space-y-4 pb-24">
      <h1 className="text-2xl font-bold">Explore</h1>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input placeholder="Search people…" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-2">
        {users?.map((u: any) => (
          <div key={u.id} className="glass-card rounded-2xl p-4 flex items-center gap-3">
            <Link to="/profile/$username" params={{ username: u.username }}>
              <Avatar className="size-12">
                <AvatarImage src={u.avatar_url ?? undefined} />
                <AvatarFallback>{u.username?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
            </Link>
            <div className="flex-1 min-w-0">
              <Link to="/profile/$username" params={{ username: u.username }} className="font-semibold hover:underline">
                {u.display_name || u.username}
              </Link>
              <div className="text-sm text-muted-foreground">@{u.username}</div>
              {u.bio && <div className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{u.bio}</div>}
            </div>
            {me && me.id !== u.id && <FollowButton targetId={u.id} iFollow={!!u.i_follow} />}
          </div>
        ))}
      </div>
    </div>
  );
}
