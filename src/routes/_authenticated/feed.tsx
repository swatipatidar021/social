import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Composer } from "@/components/composer";
import { PostCard } from "@/components/post-card";
import { useFeed } from "@/lib/queries";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/feed")({
  head: () => ({ meta: [{ title: "Feed — Pulse" }] }),
  component: Feed,
});

function Feed() {
  const [scope, setScope] = useState<"all" | "following">("all");
  const { data: posts, isLoading } = useFeed(scope);

  return (
    <div className="space-y-4 pb-24">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Home</h1>
      </header>
      <Tabs value={scope} onValueChange={(v) => setScope(v as any)}>
        <TabsList className="grid grid-cols-2 w-full">
          <TabsTrigger value="all">For you</TabsTrigger>
          <TabsTrigger value="following">Following</TabsTrigger>
        </TabsList>
      </Tabs>
      <Composer />
      {isLoading && <p className="text-muted-foreground text-sm">Loading…</p>}
      {posts?.length === 0 && (
        <div className="text-center text-muted-foreground py-10">
          {scope === "following" ? "Follow people to see their posts here." : "No posts yet. Be the first."}
        </div>
      )}
      <div className="space-y-3">
        {posts?.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
    </div>
  );
}
