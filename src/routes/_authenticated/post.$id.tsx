import { createFileRoute, useParams, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PostCard } from "@/components/post-card";
import { hydratePosts, useMyProfile, getCurrentUserId } from "@/lib/queries";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/post/$id")({
  head: () => ({ meta: [{ title: "Post — Pulse" }] }),
  component: PostPage,
});

function PostPage() {
  const { id } = useParams({ from: "/_authenticated/post/$id" });
  const qc = useQueryClient();
  const { data: me } = useMyProfile();
  const [text, setText] = useState("");

  const { data: post } = useQuery({
    queryKey: ["post", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("posts").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const uid = await getCurrentUserId();
      const [hydrated] = await hydratePosts([data], uid);
      return hydrated;
    },
  });

  const { data: comments } = useQuery({
    queryKey: ["comments", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comments").select("*").eq("post_id", id).order("created_at", { ascending: true });
      if (error) throw error;
      const ids = Array.from(new Set((data ?? []).map((c) => c.user_id)));
      const { data: profs } = ids.length
        ? await supabase.from("profiles").select("id,username,display_name,avatar_url").in("id", ids)
        : { data: [] as any[] };
      const map = new Map((profs ?? []).map((p: any) => [p.id, p]));
      return (data ?? []).map((c) => ({ ...c, profile: map.get(c.user_id) }));
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Sign in first");
      const t = text.trim();
      if (!t) throw new Error("Write something");
      const { error } = await supabase.from("comments").insert({ user_id: me.id, post_id: id, content: t });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["comments", id] });
      qc.invalidateQueries({ queryKey: ["post", id] });
      qc.invalidateQueries({ queryKey: ["feed"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const delComment = useMutation({
    mutationFn: async (cid: string) => {
      const { error } = await supabase.from("comments").delete().eq("id", cid);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comments", id] }),
  });

  if (!post) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-4 pb-24">
      <PostCard post={post} />

      <div className="glass-card rounded-2xl p-4">
        <h3 className="text-sm font-semibold mb-3">Add a comment</h3>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={2}
          placeholder="Share your thoughts…" />
        <div className="flex justify-end mt-2">
          <Button size="sm" onClick={() => add.mutate()} disabled={add.isPending || !text.trim()}>Comment</Button>
        </div>
      </div>

      <div className="space-y-2">
        {comments?.map((c: any) => (
          <div key={c.id} className="glass-card rounded-2xl p-3 flex gap-3">
            <Link to="/profile/$username" params={{ username: c.profile?.username ?? "" }}>
              <Avatar className="size-9">
                <AvatarImage src={c.profile?.avatar_url ?? undefined} />
                <AvatarFallback>{c.profile?.username?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
            </Link>
            <div className="flex-1 min-w-0">
              <div className="text-sm flex items-baseline gap-2">
                <Link to="/profile/$username" params={{ username: c.profile?.username ?? "" }}
                  className="font-semibold hover:underline">
                  {c.profile?.display_name || c.profile?.username}
                </Link>
                <span className="text-muted-foreground">@{c.profile?.username}</span>
                <span className="text-muted-foreground">· {formatDistanceToNowStrict(new Date(c.created_at))} ago</span>
                {me?.id === c.user_id && (
                  <button onClick={() => delComment.mutate(c.id)} className="ml-auto text-muted-foreground hover:text-destructive">
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[15px] whitespace-pre-wrap break-words mt-0.5">{c.content}</p>
            </div>
          </div>
        ))}
        {comments?.length === 0 && <p className="text-muted-foreground text-sm text-center py-4">No comments yet.</p>}
      </div>
    </div>
  );
}
