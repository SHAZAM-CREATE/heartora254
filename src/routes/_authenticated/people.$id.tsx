import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Lock, MessageCircle, Phone, Video } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/Avatar";
import { useCalls } from "@/components/CallProvider";
import { Chat } from "@/components/Chat";
import { MpesaPay } from "@/components/MpesaPay";
import { Button } from "@/components/ui/button";
import { callPaymentKind, type CallKind } from "@/lib/call-types";
import { formatKsh, meQuery, UUID_RE } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { PublicProfile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/people/$id")({
  head: () => ({
    meta: [{ title: "Profile — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: PersonPage,
});

function PersonPage() {
  const { id } = Route.useParams();
  const valid = UUID_RE.test(id);
  const me = useQuery(meQuery);
  const calls = useCalls();
  const queryClient = useQueryClient();
  const [chatOpen, setChatOpen] = useState(false);
  const [payingFor, setPayingFor] = useState<CallKind | null>(null);
  const myId = me.data?.userId ?? "";

  const person = useQuery({
    queryKey: ["profile", id],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id,name,age,location,avatar_url,whatsapp_unlock_price,audio_call_unlock_price,video_call_unlock_price",
        )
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
  const callAccess = useQuery({
    queryKey: ["call-access", myId, id],
    enabled: valid && Boolean(myId) && myId !== id,
    queryFn: async () => {
      const [audio, video] = await Promise.all([
        supabase.rpc("has_call_access", { _buyer_id: myId, _owner_id: id, _kind: "audio" }),
        supabase.rpc("has_call_access", { _buyer_id: myId, _owner_id: id, _kind: "video" }),
      ]);
      if (audio.error) throw new Error(audio.error.message);
      if (video.error) throw new Error(video.error.message);
      return { audio: audio.data === true, video: video.data === true };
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
  const isSelf = p.id === me.data.userId;
  const prices: Record<CallKind, number> = {
    audio: Number(p.audio_call_unlock_price),
    video: Number(p.video_call_unlock_price),
  };

  function callOrUnlock(kind: CallKind) {
    if (callAccess.data?.[kind]) {
      setPayingFor(null);
      void calls.startCall(p!.id, p!.name || "Member", kind);
    } else {
      setPayingFor(kind);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 md:grid-cols-[20rem_minmax(0,1fr)]">
      <Avatar url={p.avatar_url} name={p.name} className="w-full rounded-3xl" />
      <div className="min-w-0">
        <h1 className="text-4xl font-semibold text-foreground">
          {p.name || "Member"}
          {p.age ? `, ${p.age}` : ""}
        </h1>
        <p className="mt-1 text-lg text-muted-foreground">{p.location || "Location not set"}</p>

        {!isSelf ? (
          <>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => setChatOpen((open) => !open)} aria-expanded={chatOpen}>
                <MessageCircle aria-hidden="true" /> Message
              </Button>
              <Button
                variant="outline"
                disabled={calls.busy || callAccess.isPending}
                onClick={() => callOrUnlock("video")}
              >
                {callAccess.data?.video ? (
                  <Video aria-hidden="true" />
                ) : (
                  <Lock aria-hidden="true" />
                )}
                {callAccess.data?.video
                  ? "Video call"
                  : `Unlock video · ${formatKsh(prices.video)}`}
              </Button>
              <Button
                variant="outline"
                disabled={calls.busy || callAccess.isPending}
                onClick={() => callOrUnlock("audio")}
              >
                {callAccess.data?.audio ? (
                  <Phone aria-hidden="true" />
                ) : (
                  <Lock aria-hidden="true" />
                )}
                {callAccess.data?.audio
                  ? "Voice call"
                  : `Unlock voice · ${formatKsh(prices.audio)}`}
              </Button>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Each paid unlock covers one answered call. Declined or missed calls keep your credit.
            </p>
            {callAccess.isError ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {callAccess.error.message}
              </p>
            ) : null}
            {payingFor ? (
              <section
                className="mt-5 max-w-md rounded-3xl border border-border bg-card p-5"
                aria-label={`Unlock ${payingFor} calls`}
              >
                <h2 className="text-xl font-semibold text-foreground">
                  One {payingFor === "video" ? "video" : "voice"} call ·{" "}
                  {formatKsh(prices[payingFor])}
                </h2>
                <p className="mt-1 mb-4 text-sm text-muted-foreground">
                  Pay {p.name || "this member"} once. The credit is used when they answer.
                </p>
                <MpesaPay
                  kind={callPaymentKind(payingFor)}
                  targetUserId={p.id}
                  label={`Pay ${formatKsh(prices[payingFor])} with M-Pesa`}
                  onPaid={() => {
                    toast.success("Your call credit is ready. You can call now.");
                    setPayingFor(null);
                    void queryClient.invalidateQueries({
                      queryKey: ["call-access", me.data.userId, p.id],
                    });
                  }}
                />
              </section>
            ) : null}
          </>
        ) : null}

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
          ) : isSelf ? (
            <p className="mt-2 text-sm text-secondary-foreground/80">
              Add your WhatsApp number on your profile page.
            </p>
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

        {chatOpen && !isSelf ? (
          <div className="mt-6">
            <Chat myId={me.data.userId} peerId={p.id} peerName={p.name || "this member"} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
