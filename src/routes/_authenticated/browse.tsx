import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countyFilterPattern } from "@/lib/county-search";
import { meQuery } from "@/lib/me";
import { supabase } from "@/lib/supabase";
import type { PublicProfile } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/browse")({
  head: () => ({
    meta: [{ title: "Browse — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: BrowsePage,
});

function BrowsePage() {
  const me = useQuery(meQuery);
  const myId = me.data?.userId;
  const [countyInput, setCountyInput] = useState("");
  const county = countyInput.trim();
  const people = useQuery({
    queryKey: ["profiles", myId, county],
    enabled: Boolean(myId),
    queryFn: async () => {
      let request = supabase
        .from("profiles")
        .select(
          "id,name,age,location,avatar_url,whatsapp_unlock_price,audio_call_unlock_price,video_call_unlock_price",
        )
        .neq("id", myId ?? "");
      if (county) request = request.ilike("location", countyFilterPattern(county));
      const { data, error } = await request.order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return data as PublicProfile[];
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <h1 className="text-4xl font-semibold text-foreground">Browse</h1>
      <p className="mt-2 text-muted-foreground">Tap a profile to say hello.</p>

      <section className="mt-6 rounded-3xl border border-border bg-card p-5">
        <Label htmlFor="county-search">Search by county or country</Label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Input
            id="county-search"
            type="search"
            value={countyInput}
            onChange={(event) => setCountyInput(event.target.value)}
            placeholder="Write a county, e.g. Nairobi"
            maxLength={60}
            className="flex-1"
          />
          {countyInput ? (
            <Button type="button" variant="outline" onClick={() => setCountyInput("")}>
              Clear search
            </Button>
          ) : null}
        </div>
      </section>

      {people.isPending ? (
        <p className="mt-10 text-muted-foreground">Loading profiles…</p>
      ) : people.isError ? (
        <p role="alert" className="mt-10 text-destructive">
          {people.error.message}
        </p>
      ) : people.data.length === 0 ? (
        <p className="mt-10 rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
          {county
            ? `No profiles found for “${county}”. Try another county or clear the search.`
            : "No other members yet. Invite friends with your link on the Profile page."}
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {people.data.map((p) => (
            <li key={p.id}>
              <Link
                to="/people/$id"
                params={{ id: p.id }}
                className="group block overflow-hidden rounded-3xl border border-border bg-card transition-shadow hover:shadow-elegant"
              >
                <Avatar url={p.avatar_url} name={p.name} className="w-full" />
                <div className="p-4">
                  <p className="truncate font-display text-lg font-semibold text-foreground">
                    {p.name || "Member"}
                    {p.age ? `, ${p.age}` : ""}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {p.location || "Location not set"}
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
