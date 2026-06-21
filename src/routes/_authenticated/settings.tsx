import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyProfile } from "@/lib/queries";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Pulse" }] }),
  component: Settings,
});

function Settings() {
  const qc = useQueryClient();
  const { data: me } = useMyProfile();
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [username, setUsername] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (me) {
      setDisplayName(me.display_name ?? "");
      setBio(me.bio ?? "");
      setUsername(me.username);
    }
  }, [me]);

  const save = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("not loaded");
      let avatar_url = me.avatar_url;
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop() || "jpg";
        const path = `${me.id}/avatar-${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("media").upload(path, avatarFile, { upsert: true });
        if (upErr) throw upErr;
        avatar_url = path;
      }
      const { error } = await supabase.from("profiles").update({
        display_name: displayName || null,
        bio: bio || null,
        username,
        avatar_url,
      }).eq("id", me.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profile saved");
      setAvatarFile(null);
      qc.invalidateQueries({ queryKey: ["me"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (e: any) => toast.error(e.message ?? "Could not save"),
  });

  if (!me) return null;

  return (
    <div className="space-y-4 pb-24">
      <h1 className="text-2xl font-bold">Settings</h1>
      <div className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <Avatar className="size-16">
            <AvatarImage src={avatarFile ? URL.createObjectURL(avatarFile) : (me.avatar_url ?? undefined)} />
            <AvatarFallback>{me.username[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Change avatar</Button>
        </div>
        <div>
          <Label htmlFor="un">Username</Label>
          <Input id="un" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} />
        </div>
        <div>
          <Label htmlFor="dn">Display name</Label>
          <Input id="dn" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="bio">Bio</Label>
          <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={300} />
        </div>
        <Button onClick={() => save.mutate()} disabled={save.isPending}>Save changes</Button>
      </div>
    </div>
  );
}
