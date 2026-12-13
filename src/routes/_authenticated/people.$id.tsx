import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Phone, Video } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/Avatar";
import { Chat } from "@/components/Chat";
import { MpesaPay } from "@/components/MpesaPay";
import { Button } from "@/components/ui/button";
import { formatKsh, meQuery, UUID_RE } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { PublicProfile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/people/$id")({
  head: () => ({ meta: [{ title: "Profile — heartora254" }, { name: "robots", content: "noindex" }] }),
  component: PersonPage,
});

function PersonPage() {
  const { id } = Route.useParams();
  const valid = UUID_RE.test(id);
  const me = useQuery(meQuery);
  const [chatOpen, setChatOpen] = useState(false);

  const person = useQuery({
    queryKey: ["profile", id],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id,name,age,location,avatar_url,whatsapp_unlock_price")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data as PublicProfile | null;
    },
  });
  const whatsapp = useQuery({
    queryKey: ["whatsapp", id],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_whatsapp_number", { _owner_id: id });
      if (error) throw new Error(error.message);
      return (data as string | null) || null;
    },
  });

  if (!valid || (person.isSuccess && !person.data)) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="text-2xl font-semibold text-foreground">Profile not found</h1>
        <Button asChild className="mt-6">
          <Link to="/browse">Back to browse</Link>
        </Button>
      </div>
    );
  }
  if (person.isPending || !me.data) {
    return <p className="px-5 py-16 text-center text-muted-foreground">Loading profile…</p>;
  }
  if (person.isError || !person.data) {
    return (
      <p role="alert" className="px-5 py-16 text-center text-destructive">
        {person.error?.message ?? "Could not load this profile"}
      </p>
    );
  }
  const p = person.data;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 md:grid-cols-[20rem_minmax(0,1fr)]">
      <Avatar url={p.avatar_url} name={p.name} className="w-full rounded-3xl" />
      <div className="min-w-0">
        <h1 className="text-4xl font-semibold text-foreground">
          {p.name || "Member"}
          {p.age ? `, ${p.age}` : ""}
        </h1>
        <p className="mt-1 text-lg text-muted-foreground">{p.location || "Location not set"}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setChatOpen((o) => !o)} aria-expanded={chatOpen}>
            <MessageCircle aria-hidden="true" /> Message
          </Button>
          <Button variant="outline" disabled>
            <Video aria-hidden="true" /> Video call
          </Button>
          <Button variant="outline" disabled>
            <Phone aria-hidden="true" /> Audio call
          </Button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Video and audio calls are coming soon.</p>

        <div className="mt-6 rounded-3xl bg-secondary p-6">
          <h2 className="text-xl font-semibold text-secondary-foreground">WhatsApp number</h2>
          {whatsapp.data ? (
            <a
              href={`https://wa.me/${whatsapp.data.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-lg font-semibold text-primary underline-offset-4 hover:underline"
            >
              {whatsapp.data}
            </a>
          ) : (
            <>
              <p className="mt-1 text-sm text-secondary-foreground/80">
                {p.name || "This member"} asks {formatKsh(p.whatsapp_unlock_price)} to share their
                WhatsApp number.
              </p>
              <div className="mt-4 max-w-sm">
                <MpesaPay
                  kind="whatsapp_unlock"
                  targetUserId={p.id}
                  label={`Unlock for ${formatKsh(p.whatsapp_unlock_price)}`}
                  onPaid={() => {
                    toast.success("WhatsApp number unlocked");
                    void whatsapp.refetch();
                  }}
                />
              </div>
            </>
          )}
        </div>

        {chatOpen ? (
          <div className="mt-6">
            <Chat myId={me.data.userId} peerId={p.id} peerName={p.name || "this member"} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
