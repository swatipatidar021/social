import { Link } from "@tanstack/react-router";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile, type FeedPost } from "@/lib/queries";
import { toast } from "sonner";

export function PostCard({ post }: { post: FeedPost }) {
  const qc = useQueryClient();
  const { data: me } = useMyProfile();

  const toggleLike = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("not signed in");
      if (post.liked_by_me) {
        const { error } = await supabase.from("likes").delete().eq("user_id", me.id).eq("post_id", post.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("likes").insert({ user_id: me.id, post_id: post.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["user-posts"] });
      qc.invalidateQueries({ queryKey: ["post", post.id] });
    },
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("posts").delete().eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Post deleted");
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["user-posts"] });
    },
  });

  const isMine = me?.id === post.user_id;

  return (
    <article className="glass-card rounded-2xl p-4 hover:border-accent transition-colors">
      <div className="flex gap-3">
        <Link to="/profile/$username" params={{ username: post.profile?.username ?? "" }}>
          <Avatar className="size-10">
            <AvatarImage src={post.profile?.avatar_url ?? undefined} />
            <AvatarFallback>{post.profile?.username?.[0]?.toUpperCase() ?? "?"}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 text-sm">
            <Link to="/profile/$username" params={{ username: post.profile?.username ?? "" }}
              className="font-semibold hover:underline">
              {post.profile?.display_name || post.profile?.username}
            </Link>
            <span className="text-muted-foreground">@{post.profile?.username}</span>
            <span className="text-muted-foreground">·</span>
            <Link to="/post/$id" params={{ id: post.id }} className="text-muted-foreground hover:underline">
              {formatDistanceToNowStrict(new Date(post.created_at))} ago
            </Link>
            {isMine && (
              <button onClick={() => del.mutate()} className="ml-auto text-muted-foreground hover:text-destructive">
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
          <Link to="/post/$id" params={{ id: post.id }}>
            <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{post.content}</p>
            {post.image_url && (
              <img src={post.image_url} alt="" className="mt-3 rounded-xl border border-border max-h-96 w-auto" />
            )}
          </Link>
          <div className="flex items-center gap-6 mt-3 text-sm text-muted-foreground">
            <button
              onClick={() => toggleLike.mutate()}
              className={`flex items-center gap-1.5 hover:text-primary transition-colors ${post.liked_by_me ? "text-primary" : ""}`}
            >
              <Heart className={`size-4 ${post.liked_by_me ? "fill-current" : ""}`} />
              {post.like_count}
            </button>
            <Link to="/post/$id" params={{ id: post.id }} className="flex items-center gap-1.5 hover:text-primary">
              <MessageCircle className="size-4" />
              {post.comment_count}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
