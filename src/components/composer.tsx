import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useMyProfile } from "@/lib/queries";
import { toast } from "sonner";

export function Composer() {
  const qc = useQueryClient();
  const { data: me } = useMyProfile();
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const post = useMutation({
    mutationFn: async () => {
      if (!me) throw new Error("Sign in first");
      const text = content.trim();
      if (!text && !file) throw new Error("Write something");

      let image_url: string | null = null;
      if (file) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${me.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("media").upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        image_url = path;
      }
      const { error } = await supabase.from("posts").insert({
        user_id: me.id, content: text, image_url,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setContent("");
      setFile(null);
      setPreview(null);
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["user-posts"] });
      toast.success("Posted");
    },
    onError: (e: any) => toast.error(e.message ?? "Could not post"),
  });

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  if (!me) return null;

  return (
    <div className="glass-card rounded-2xl p-4 mb-4">
      <div className="flex gap-3">
        <Avatar className="size-10">
          <AvatarImage src={me.avatar_url ?? undefined} />
          <AvatarFallback>{me.username?.[0]?.toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <Textarea
            placeholder="What's happening?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={2000}
            rows={3}
            className="resize-none border-0 bg-transparent text-base focus-visible:ring-0 px-0"
          />
          {preview && (
            <div className="relative inline-block mt-2">
              <img src={preview} alt="" className="rounded-xl max-h-64 border border-border" />
              <button
                onClick={() => { setFile(null); setPreview(null); }}
                className="absolute top-2 right-2 size-7 rounded-full bg-background/80 grid place-items-center"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
            <input ref={inputRef} type="file" accept="image/*" hidden onChange={onPick} />
            <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>
              <ImagePlus className="size-4 mr-1.5" /> Photo
            </Button>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">{content.length}/2000</span>
              <Button size="sm" onClick={() => post.mutate()} disabled={post.isPending || (!content.trim() && !file)}>
                <Send className="size-4 mr-1.5" /> Post
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
