import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Expand, MapPin, Lock, MessageCircle, Phone, Video } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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
  const [photoOpen, setPhotoOpen] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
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
    return (
      <div className="profile-ui min-h-screen px-5 py-10" role="status">
        <span className="sr-only">Loading profile…</span>
        <div
          aria-hidden="true"
          className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[20rem_minmax(0,1fr)]"
        >
          <div className="aspect-[4/5] animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
          <div className="space-y-5">
            <div className="h-12 w-2/3 rounded bg-muted" />
            <div className="h-6 w-1/3 rounded bg-muted" />
            <div className="h-44 rounded-2xl bg-muted" />
          </div>
        </div>
      </div>
    );
  }
  if (person.isError || !person.data) {
    return (
      <div role="alert" className="profile-ui px-5 py-16 text-center">
        <h1 className="text-2xl font-semibold">We couldn’t load this profile</h1>
        <p className="mt-3 text-muted-foreground">Check your connection and try again.</p>
        <Button className="mt-5" onClick={() => void person.refetch()}>
          Try again
        </Button>
      </div>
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
    <div className="profile-ui min-h-screen pb-28 md:pb-12">
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8">
        <Link
          to="/browse"
          className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-full text-sm font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to browse
        </Link>
        <div className="grid gap-6 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-10">
          <div className="min-w-0">
            <button
              type="button"
              disabled={!p.avatar_url}
              onClick={() => setPhotoOpen(true)}
              aria-label={`View ${p.name || "Member"}'s photo full screen`}
              className="relative block w-full overflow-hidden !rounded-2xl border border-border text-left shadow-elegant"
            >
              <ProfilePhoto url={p.avatar_url} name={p.name} priority className="w-full" />
              {p.avatar_url ? (
                <span className="absolute bottom-3 right-3 flex items-center gap-2 rounded-full bg-card px-3 py-2 text-xs font-medium text-foreground">
                  <Expand aria-hidden="true" className="size-4" />
                  View photo
                </span>
              ) : null}
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              {p.avatar_url ? "Tap the photo for a closer look" : "No profile picture available"}
            </p>
          </div>
          <div className="min-w-0">
            <p className="profile-eyebrow mb-3 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
              A connection starts here
            </p>
            <h1 className="text-4xl font-semibold text-foreground">
              {p.name || "Member"}
              {p.age ? `, ${p.age}` : ""}
            </h1>
            <p className="mt-3 flex items-center gap-2 text-base text-muted-foreground">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              {p.location || "Location not set"}
            </p>

            {!isSelf ? (
              <>
                <section
                  aria-label="Connect with this member"
                  className="mt-7 rounded-2xl border border-border bg-card p-4 shadow-elegant sm:p-5"
                >
                  <h2 className="text-xl font-semibold">Say hello</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Start a conversation, or connect with a call.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      className="hidden rounded-full md:inline-flex"
                      onClick={() => setChatOpen((open) => !open)}
                      aria-expanded={chatOpen}
                      aria-controls="member-chat"
                    >
                      <MessageCircle aria-hidden="true" /> Message
                    </Button>
                    <Button
                      className="min-h-11 rounded-full"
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
                      className="min-h-11 rounded-full"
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
                    Each paid unlock covers one answered call. Declined or missed calls keep your
                    credit.
                  </p>
                </section>
                {callAccess.isError ? (
                  <p role="alert" className="mt-3 text-sm text-destructive">
                    {callAccess.error.message}
                  </p>
                ) : null}
                {payingFor ? (
                  <section
                    className="mt-5 max-w-md rounded-2xl border border-border bg-card p-5"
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

            <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-elegant sm:p-6">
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
                    {p.name || "This member"} asks {formatKsh(p.whatsapp_unlock_price)} to share
                    their WhatsApp number.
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
              <div
                id="member-chat"
                ref={chatRef}
                className="mt-6 scroll-mt-36 rounded-2xl border border-border bg-card p-4 shadow-elegant"
              >
                <Chat myId={me.data.userId} peerId={p.id} peerName={p.name || "this member"} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {!isSelf ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-elegant md:hidden">
          <Button
            className="h-12 w-full rounded-full"
            aria-expanded={chatOpen}
            aria-controls="member-chat"
            onClick={() => {
              setChatOpen((open) => !open);
              if (!chatOpen) requestAnimationFrame(() =>
                chatRef.current?.scrollIntoView({ block: "start", behavior: "instant" }),
              );
            }}
          >
            <MessageCircle aria-hidden="true" />
            Message {p.name.split(/\s+/)[0] || "member"}
          </Button>
        </div>
      ) : null}
      <Dialog open={photoOpen} onOpenChange={setPhotoOpen}>
        <DialogContent className="profile-ui profile-viewer flex flex-col bg-wine p-4 text-wine-foreground sm:p-6">
          <DialogTitle className="pr-12 font-display text-xl text-wine-foreground">
            {p.name || "Member"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Full-screen profile photo. Press Escape or Close to return to the profile.
          </DialogDescription>
          {p.avatar_url ? (
            <img
              src={p.avatar_url}
              alt={`${p.name || "Member"}'s profile picture`}
              className="min-h-0 flex-1 object-contain"
              width={800}
              height={1000}
              decoding="async"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
