import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Avatar } from "@/components/Avatar";
import { meQuery } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { Message, PublicProfile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({ meta: [{ title: "Messages — heartora254" }, { name: "robots", content: "noindex" }] }),
  component: MessagesPage,
});

function MessagesPage() {
  const me = useQuery(meQuery);
  const myId = me.data?.userId ?? "";
  const threads = useQuery({
    queryKey: ["messages", myId, "threads"],
    enabled: Boolean(myId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,sender_id,recipient_id,body,created_at")
        .or(`sender_id.eq.${myId},recipient_id.eq.${myId}`)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw new Error(error.message);
      const latest = new Map<string, Message>();
      for (const m of data as Message[]) {
        const peer = m.sender_id === myId ? m.recipient_id : m.sender_id;
        if (!latest.has(peer)) latest.set(peer, m);
      }
      const ids = [...latest.keys()];
      if (ids.length === 0) return [];
      const people = await supabase.from("profiles").select("id,name,avatar_url").in("id", ids);
      if (people.error) throw new Error(people.error.message);
      const byId = new Map(
        (people.data as Pick<PublicProfile, "id" | "name" | "avatar_url">[]).map((p) => [p.id, p]),
      );
      return ids.flatMap((id) => {
        const person = byId.get(id);
        const last = latest.get(id);
        return person && last ? [{ person, last }] : [];
      });
    },
  });

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="text-4xl font-semibold text-foreground">Messages</h1>
      {threads.isPending ? (
        <p className="mt-8 text-muted-foreground">Loading conversations…</p>
      ) : threads.isError ? (
        <p role="alert" className="mt-8 text-destructive">
          {threads.error.message}
        </p>
      ) : threads.data.length === 0 ? (
        <p className="mt-8 rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
          No conversations yet. Open a profile and send a message.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-border rounded-3xl border border-border bg-card">
          {threads.data.map(({ person, last }) => (
            <li key={person.id}>
              <Link
                to="/people/$id"
                params={{ id: person.id }}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-4 hover:bg-muted"
              >
                <Avatar url={person.avatar_url} name={person.name} className="size-12 shrink-0 rounded-full text-lg" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{person.name || "Member"}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {last.sender_id === myId ? "You: " : ""}
                    {last.body}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
