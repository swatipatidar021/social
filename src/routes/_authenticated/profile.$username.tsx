import { createFileRoute, useParams } from "@tanstack/react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PostCard } from "@/components/post-card";
import { FollowButton } from "@/components/follow-button";
import { useProfileByUsername, useFollowStats, useUserPosts } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile/$username")({
  head: ({ params }) => ({ meta: [{ title: `@${params.username} — Pulse` }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { username } = useParams({ from: "/_authenticated/profile/$username" });
  const { data: profile, isLoading } = useProfileByUsername(username);
  const { data: stats } = useFollowStats(profile?.id);
  const { data: posts } = useUserPosts(profile?.id);

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!profile) return <p>User not found.</p>;

  return (
    <div className="space-y-4 pb-24">
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <Avatar className="size-20">
            <AvatarImage src={profile.avatar_url ?? undefined} />
            <AvatarFallback className="text-2xl">{profile.username[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold">{profile.display_name || profile.username}</h1>
                <p className="text-muted-foreground">@{profile.username}</p>
              </div>
              {stats && !stats.is_me && (
                <FollowButton targetId={profile.id} iFollow={stats.i_follow} />
              )}
            </div>
            {profile.bio && <p className="mt-3 text-sm whitespace-pre-wrap">{profile.bio}</p>}
            <div className="flex gap-5 mt-3 text-sm">
              <span><strong>{stats?.following ?? 0}</strong> <span className="text-muted-foreground">Following</span></span>
              <span><strong>{stats?.followers ?? 0}</strong> <span className="text-muted-foreground">Followers</span></span>
            </div>
          </div>
        </div>
      </div>
      <h2 className="text-lg font-semibold pt-2">Posts</h2>
      <div className="space-y-3">
        {posts?.length === 0 && <p className="text-muted-foreground text-sm">No posts yet.</p>}
        {posts?.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
    </div>
  );
}
