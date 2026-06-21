import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/lib/queries";

export function FollowButton({ targetId, iFollow }: { targetId: string; iFollow: boolean }) {
  const qc = useQueryClient();
  const { data: me } = useMyProfile();

  const m = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Sign in first");
      if (iFollow) {
        const { error } = await supabase.from("follows").delete()
          .eq("follower_id", me.id).eq("following_id", targetId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("follows").insert({ follower_id: me.id, following_id: targetId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["follow-stats"] });
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["explore-users"] });
    },
  });

  return (
    <Button
      variant={iFollow ? "outline" : "default"}
      size="sm"
      onClick={() => m.mutate()}
      disabled={m.isPending}
    >
      {iFollow ? "Following" : "Follow"}
    </Button>
  );
}
