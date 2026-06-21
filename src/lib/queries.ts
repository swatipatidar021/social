import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export async function getCurrentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export function useMyProfile() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const uid = await getCurrentUserId();
      if (!uid) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", uid)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type FeedPost = {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  profile: { username: string; display_name: string | null; avatar_url: string | null } | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

async function signedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await supabase.storage.from("media").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}

export async function hydratePosts(rawPosts: any[], myId: string | null): Promise<FeedPost[]> {
  if (rawPosts.length === 0) return [];
  const ids = rawPosts.map((p) => p.id);
  const userIds = Array.from(new Set(rawPosts.map((p) => p.user_id)));

  const [profilesRes, likesRes, commentsRes, myLikesRes] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,avatar_url").in("id", userIds),
    supabase.from("likes").select("post_id").in("post_id", ids),
    supabase.from("comments").select("post_id").in("post_id", ids),
    myId
      ? supabase.from("likes").select("post_id").eq("user_id", myId).in("post_id", ids)
      : Promise.resolve({ data: [] as { post_id: string }[] }),
  ]);

  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const likeCount = new Map<string, number>();
  (likesRes.data ?? []).forEach((l: any) => likeCount.set(l.post_id, (likeCount.get(l.post_id) ?? 0) + 1));
  const commentCount = new Map<string, number>();
  (commentsRes.data ?? []).forEach((c: any) => commentCount.set(c.post_id, (commentCount.get(c.post_id) ?? 0) + 1));
  const liked = new Set((myLikesRes.data ?? []).map((l: any) => l.post_id));

  const results = await Promise.all(
    rawPosts.map(async (p) => ({
      ...p,
      profile: profileById.get(p.user_id) ?? null,
      like_count: likeCount.get(p.id) ?? 0,
      comment_count: commentCount.get(p.id) ?? 0,
      liked_by_me: liked.has(p.id),
      image_url: await signedUrl(p.image_url),
    })),
  );
  return results as FeedPost[];
}

export function useFeed(scope: "all" | "following") {
  return useQuery({
    queryKey: ["feed", scope],
    queryFn: async () => {
      const uid = await getCurrentUserId();
      let query = supabase.from("posts").select("*").order("created_at", { ascending: false }).limit(50);

      if (scope === "following" && uid) {
        const { data: follows } = await supabase.from("follows").select("following_id").eq("follower_id", uid);
        const ids = (follows ?? []).map((f) => f.following_id).concat(uid);
        query = query.in("user_id", ids);
      }
      const { data, error } = await query;
      if (error) throw error;
      return hydratePosts(data ?? [], uid);
    },
  });
}

export function useUserPosts(userId: string | undefined) {
  return useQuery({
    queryKey: ["user-posts", userId],
    enabled: !!userId,
    queryFn: async () => {
      const uid = await getCurrentUserId();
      const { data, error } = await supabase
        .from("posts").select("*").eq("user_id", userId!).order("created_at", { ascending: false });
      if (error) throw error;
      return hydratePosts(data ?? [], uid);
    },
  });
}

export function useProfileByUsername(username: string) {
  return useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles").select("*").eq("username", username).maybeSingle();
      if (error) throw error;
      if (data?.avatar_url && !data.avatar_url.startsWith("http")) {
        data.avatar_url = await signedUrl(data.avatar_url);
      }
      return data;
    },
  });
}

export function useFollowStats(userId: string | undefined) {
  return useQuery({
    queryKey: ["follow-stats", userId],
    enabled: !!userId,
    queryFn: async () => {
      const uid = await getCurrentUserId();
      const [{ count: followers }, { count: following }, mine] = await Promise.all([
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId!),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId!),
        uid && uid !== userId
          ? supabase.from("follows").select("follower_id").eq("follower_id", uid).eq("following_id", userId!).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      return {
        followers: followers ?? 0,
        following: following ?? 0,
        i_follow: !!mine.data,
        is_me: uid === userId,
      };
    },
  });
}

export { signedUrl };
