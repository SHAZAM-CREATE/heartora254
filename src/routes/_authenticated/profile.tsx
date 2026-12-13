import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadProfilePhoto } from "@/lib/avatar";
import { formatKsh, meQuery, settingsQuery } from "@/lib/me";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [{ title: "My profile — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const me = useQuery(meQuery);
  const settings = useQuery(settingsQuery);
  const queryClient = useQueryClient();
  const myId = me.data?.userId ?? "";
  const [photo, setPhoto] = useState<File | null>(null);

  const contacts = useQuery({
    queryKey: ["contacts", myId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("private_contacts")
        .select("contact_number,whatsapp_number")
        .eq("user_id", myId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (
        (data as { contact_number: string; whatsapp_number: string } | null) ?? {
          contact_number: "",
          whatsapp_number: "",
        }
      );
    },
  });

  const referrals = useQuery({
    queryKey: ["referrals", myId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id,name,location,premium_paid")
        .eq("referred_by", myId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return data as { id: string; name: string; location: string; premium_paid: boolean }[];
    },
  });

  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? "").trim();
      const age = Number(get("age"));
      const price = Number(get("price"));
      const audioPrice = Number(get("audio_price"));
      const videoPrice = Number(get("video_price"));
      if (!Number.isInteger(age) || age < 18) throw new Error("Age must be 18 or older");
      if (![price, audioPrice, videoPrice].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Enter valid unlock amounts");
      }

      const update: Record<string, unknown> = {
        name: get("name"),
        age,
        location: get("location"),
        whatsapp_unlock_price: price,
        audio_call_unlock_price: audioPrice,
        video_call_unlock_price: videoPrice,
      };
      if (photo) update["avatar_url"] = await uploadProfilePhoto(photo, myId);
      const p = await supabase.from("profiles").update(update).eq("id", myId);
      if (p.error) throw new Error(p.error.message);
      const c = await supabase.from("private_contacts").upsert({
        user_id: myId,
        contact_number: get("contact"),
        whatsapp_number: get("whatsapp"),
      });
      if (c.error) throw new Error(c.error.message);
    },
    onSuccess: () => {
      setPhoto(null);
      toast.success("Profile saved");
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (!me.data || contacts.isPending) {
    return <p className="px-5 py-16 text-center text-muted-foreground">Loading your profile…</p>;
  }
  const p = me.data.profile;
  const link = `${window.location.origin}/register?ref=${p.referral_code}`;
  const share = settings.data
    ? formatKsh((settings.data.premium_fee * settings.data.referral_percent) / 100)
    : null;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save.mutate(new FormData(e.currentTarget));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it by hand.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-4xl font-semibold text-foreground">My profile</h1>

      <section className="mt-8 rounded-3xl bg-wine p-6 text-wine-foreground">
        <h2 className="text-xl font-semibold">Invite and earn</h2>
        <p className="mt-1 text-sm text-wine-foreground/80">
          {settings.data
            ? `You earn ${settings.data.referral_percent}% of the joining fee${share ? ` (${share})` : ""} for everyone who joins with your link.`
            : "You earn a share of the joining fee for everyone who joins with your link."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Input
            readOnly
            value={link}
            aria-label="Your invite link"
            className="min-w-0 flex-1 bg-card text-foreground"
          />
          <Button variant="secondary" onClick={copy}>
            Copy link
          </Button>
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-border bg-card p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-semibold text-foreground">My invited members</h2>
          {referrals.data ? (
            <span className="text-sm text-muted-foreground">{referrals.data.length} joined</span>
          ) : null}
        </div>
        {referrals.isPending ? (
          <p className="mt-4 text-muted-foreground">Loading invited members…</p>
        ) : referrals.isError ? (
          <p role="alert" className="mt-4 text-destructive">
            {referrals.error.message}
          </p>
        ) : referrals.data.length === 0 ? (
          <p className="mt-4 text-muted-foreground">
            No invited members yet. Copy your link above and share it with friends.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {referrals.data.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{member.name || "Member"}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {member.location || "Location not set"}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    member.premium_paid
                      ? "bg-primary/10 text-primary"
                      : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {member.premium_paid ? "Premium" : "Non-premium"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form
        onSubmit={onSubmit}
        className="mt-8 space-y-5 rounded-3xl border border-border bg-card p-6"
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
          <Avatar
            url={p.avatar_url}
            name={p.name}
            className="size-20 shrink-0 rounded-full text-2xl"
          />
          <div className="min-w-0 space-y-2">
            <Label htmlFor="photo">Profile picture</Label>
            <Input
              id="photo"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" defaultValue={p.name} maxLength={60} required />
        </div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
          <div className="space-y-2">
            <Label htmlFor="age">Age</Label>
            <Input
              id="age"
              name="age"
              type="number"
              min={18}
              max={120}
              defaultValue={p.age ?? ""}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">County or country</Label>
            <Input
              id="location"
              name="location"
              defaultValue={p.location}
              maxLength={60}
              required
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contact">Contact number</Label>
            <Input
              id="contact"
              name="contact"
              type="tel"
              maxLength={20}
              defaultValue={contacts.data?.contact_number ?? ""}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="whatsapp">WhatsApp number</Label>
            <Input
              id="whatsapp"
              name="whatsapp"
              type="tel"
              maxLength={20}
              defaultValue={contacts.data?.whatsapp_number ?? ""}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="price">WhatsApp unlock amount (KSh)</Label>
          <Input
            id="price"
            name="price"
            type="number"
            min={0}
            step="1"
            defaultValue={p.whatsapp_unlock_price}
            required
          />
          <p className="text-sm text-muted-foreground">
            What others pay to see your WhatsApp number. It goes to your wallet.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="audio_price">Voice call amount (KSh)</Label>
            <Input
              id="audio_price"
              name="audio_price"
              type="number"
              min={0}
              step="1"
              defaultValue={p.audio_call_unlock_price}
              required
            />
            <p className="text-sm text-muted-foreground">
              What others pay for one voice call to you.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="video_price">Video call amount (KSh)</Label>
            <Input
              id="video_price"
              name="video_price"
              type="number"
              min={0}
              step="1"
              defaultValue={p.video_call_unlock_price}
              required
            />
            <p className="text-sm text-muted-foreground">
              What others pay for one video call to you.
            </p>
          </div>
        </div>
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>
    </div>
  );
}
