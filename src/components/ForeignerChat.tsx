import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { foreignerThreadKey, type ForeignerMessage } from "@/lib/foreigners";
import { supabase } from "@/lib/supabase";

export function ForeignerChat({ profileId, memberId, myId, admin = false }: { profileId: string; memberId: string; myId: string; admin?: boolean }) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const key = foreignerThreadKey(profileId, memberId);
  const messages = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("foreigner_messages")
        .select("id,profile_id,member_id,sender_id,from_admin,body,created_at")
        .eq("profile_id", profileId).eq("member_id", memberId)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
      if (error) throw new Error("Could not load this conversation.");
      return (data as ForeignerMessage[]).reverse();
    },
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase.channel(`foreigners-${profileId}-${memberId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "foreigner_messages", filter: `profile_id=eq.${profileId}` }, () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          void client.invalidateQueries({ queryKey: foreignerThreadKey(profileId, memberId) });
          void client.invalidateQueries({ queryKey: ["foreigner-threads", profileId] });
        }, 150);
      }).subscribe();
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [profileId, memberId, client]);
  const send = useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase.from("foreigner_messages").insert({ profile_id: profileId, member_id: memberId, sender_id: myId, from_admin: admin, body });
      if (error) throw new Error("Could not send your message. Check your access and try again.");
    },
    onSuccess: () => { setText(""); void client.invalidateQueries({ queryKey: key }); void client.invalidateQueries({ queryKey: ["foreigner-threads", profileId] }); },
    onError: (e) => toast.error(e.message),
  });
  function submit(event: FormEvent) { event.preventDefault(); if (text.trim()) send.mutate(text.trim()); }
  return <section aria-label="Team chat inbox" className="overflow-hidden rounded-2xl border border-border bg-card">
    <div className="border-b border-border bg-secondary px-4 py-3 text-sm text-secondary-foreground">
      <strong>Heartora254 team inbox</strong><p>Fictional profile. Messages are received and answered by the admin team, not the pictured person.</p>
    </div>
    <div role="log" aria-label="Conversation messages" className="flex h-96 flex-col gap-3 overflow-y-auto p-4">
      {messages.isPending ? <p>Loading messages…</p> : messages.isError ? <div role="alert"><p>{messages.error.message}</p><Button variant="outline" onClick={() => void messages.refetch()}>Retry messages</Button></div> : messages.data.length === 0 ? <p className="text-sm text-muted-foreground">No messages yet. Say hello to the team.</p> : messages.data.map(m => <div key={m.id} className={`w-fit max-w-[85%] rounded-2xl px-4 py-2 text-sm break-words ${m.sender_id === myId ? "ml-auto bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}><p className="mb-1 text-xs font-bold">{m.from_admin ? "Heartora254 team" : "Member"}</p><p>{m.body}</p></div>)}
    </div>
    <p className="px-4 pb-2 text-xs text-muted-foreground">Showing the latest 100 messages. <button type="button" className="underline" onClick={() => void messages.refetch()}>Refresh conversation</button></p>
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-border p-3">
      <Input aria-label="Message to team" placeholder="Write a message" value={text} onChange={e => setText(e.target.value)} maxLength={2000} disabled={send.isPending} />
      <Button type="submit" disabled={send.isPending || !text.trim()}>{send.isPending ? "Sending…" : "Send message"}</Button>
    </form>
  </section>;
}
