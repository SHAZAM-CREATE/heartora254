import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import type { Message } from "@/lib/types";

export function Chat({ myId, peerId, peerName }: { myId: string; peerId: string; peerName: string }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const key = ["messages", myId, peerId];

  const messages = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,sender_id,recipient_id,body,created_at")
        .or(
          `and(sender_id.eq.${myId},recipient_id.eq.${peerId}),and(sender_id.eq.${peerId},recipient_id.eq.${myId})`,
        )
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw new Error(error.message);
      return data as Message[];
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(`chat-${myId}-${peerId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${myId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["messages", myId] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [myId, peerId, queryClient]);

  const count = messages.data?.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [count]);

  const send = useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase
        .from("messages")
        .insert({ sender_id: myId, recipient_id: peerId, body });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setText("");
      void queryClient.invalidateQueries({ queryKey: ["messages", myId] });
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (body) send.mutate(body);
  }

  return (
    <section aria-label={`Chat with ${peerName}`} className="rounded-3xl border border-border bg-card">
      <div className="h-80 space-y-2 overflow-y-auto p-4">
        {messages.isPending ? (
          <p className="text-sm text-muted-foreground">Loading messages…</p>
        ) : count === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet. Say hello to {peerName}.</p>
        ) : (
          messages.data?.map((m) => (
            <p
              key={m.id}
              className={
                m.sender_id === myId
                  ? "ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm break-words text-primary-foreground"
                  : "w-fit max-w-[80%] rounded-2xl rounded-bl-sm bg-secondary px-4 py-2 text-sm break-words text-secondary-foreground"
              }
            >
              {m.body}
            </p>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a message"
          aria-label="Message"
          maxLength={2000}
        />
        <Button type="submit" disabled={send.isPending || !text.trim()}>
          Send
        </Button>
      </form>
    </section>
  );
}
