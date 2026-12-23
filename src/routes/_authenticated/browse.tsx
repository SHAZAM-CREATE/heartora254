import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Search, SlidersHorizontal, X, ArrowRight, Users } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countyFilterPattern } from "@/lib/county-search";
import { meQuery } from "@/lib/me";
import { needsPremium } from "@/lib/premium-access";
import { profilesWithinAge, profileScreen } from "@/lib/profile-display";
import { supabase } from "@/lib/supabase";
import type { ProfilePreview } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/browse")({
  validateSearch: z.object({
    county: z.string().optional(),
    minAge: z.number().optional(),
    maxAge: z.number().optional(),
    page: z.number().optional(),
  }),
  head: () => ({
    meta: [{ title: "Browse — heartora254" }, { name: "robots", content: "noindex" }],
  }),
  component: BrowsePage,
});

function BrowsePage() {
  const me = useQuery(meQuery);
  const myId = me.data?.userId;
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const countyInput = search.county ?? "";
  const county = countyInput.trim();
  const minAge =
    search.minAge === undefined ? undefined : Math.max(18, Math.min(120, search.minAge));
  const maxAge =
    search.maxAge === undefined ? undefined : Math.max(18, Math.min(120, search.maxAge));
  const requestedPage = Math.max(1, Math.min(17, Math.floor(search.page ?? 1)));
  const previewOnly = needsPremium(
    me.data?.isAdmin ?? false,
    me.data?.profile.premium_paid ?? false,
  );
  const people = useQuery({
    queryKey: ["profiles", myId, county, previewOnly],
    enabled: Boolean(myId),
    queryFn: async () => {
      if (previewOnly) {
        const { data, error } = await supabase.rpc("browse_profile_previews", {
          _county: county ? countyFilterPattern(county) : null,
        });
        if (error) throw new Error(error.message);
        return data as ProfilePreview[];
      }
      let request = supabase
        .from("profiles")
        .select(
          "id,name,age,location,avatar_url,whatsapp_unlock_price,audio_call_unlock_price,video_call_unlock_price",
        )
        .neq("id", myId ?? "");
      if (county) request = request.ilike("location", countyFilterPattern(county));
      const { data, error } = await request.order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return data as ProfilePreview[];
    },
  });
  const matches = profilesWithinAge(people.data ?? [], minAge, maxAge);
  const totalPages = Math.max(1, Math.ceil(matches.length / 12));
  const page = Math.min(requestedPage, totalPages);
  const shown = profileScreen(matches, page);
  const activeCount =
    Number(Boolean(county)) + Number(minAge !== undefined || maxAge !== undefined);
  function updateFilters(values: {
    county?: string | undefined;
    minAge?: number | undefined;
    maxAge?: number | undefined;
  }) {
    void navigate({
      search: (previous) => ({ ...previous, ...values, page: undefined }),
      replace: true,
    });
  }
  function clearFilters() {
    void navigate({ search: {}, replace: true });
  }
  function filterFields(prefix: string) {
    return (
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Label htmlFor={`${prefix}-county`}>Search by county or country</Label>
          <div className="relative mt-2">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-3.5 size-4 text-muted-foreground"
            />
            <Input
              id={`${prefix}-county`}
              type="search"
              value={countyInput}
              onChange={(e) => updateFilters({ county: e.target.value || undefined })}
              placeholder="County, town or country"
              maxLength={60}
              className="h-11 rounded-full bg-card pl-10"
            />
          </div>
        </div>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">Age range</legend>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <Input
              aria-label="Minimum age"
              type="number"
              min={18}
              max={120}
              value={minAge ?? ""}
              placeholder="18"
              className="h-11 rounded-full bg-card"
              onChange={(e) =>
                updateFilters({ minAge: e.target.value ? Number(e.target.value) : undefined })
              }
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              aria-label="Maximum age"
              type="number"
              min={18}
              max={120}
              value={maxAge ?? ""}
              placeholder="Any"
              className="h-11 rounded-full bg-card"
              onChange={(e) =>
                updateFilters({ maxAge: e.target.value ? Number(e.target.value) : undefined })
              }
            />
          </div>
        </fieldset>
      </div>
    );
  }

  return (
    <div className="profile-ui min-h-[calc(100dvh-7rem)]">
      <div className="mx-auto max-w-6xl px-3 pb-12 pt-7 sm:px-6 sm:pt-10">
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <p className="profile-eyebrow text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
              A little hello. A real connection.
            </p>
            <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Browse</h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Meet someone who makes you smile. Explore profiles from Kenya and beyond.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="hidden rounded-full border border-border bg-card p-4 text-primary sm:block"
          >
            <Users className="size-6" />
          </span>
        </div>
        <section
          aria-label="Profile filters"
          className="profile-filter-bar sticky z-30 rounded-2xl border border-border bg-card p-3 shadow-elegant md:p-5"
        >
          <div className="hidden md:block">{filterFields("desktop")}</div>
          <div className="flex items-center justify-between gap-3 md:hidden">
            <p className="text-sm text-muted-foreground">Find your kind of connection</p>
            <Button
              variant="outline"
              className="shrink-0 rounded-full"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal aria-hidden="true" /> Filters
              {activeCount ? ` (${activeCount})` : ""}
            </Button>
          </div>
          {activeCount ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {county ? (
                <Button
                  variant="secondary"
                  className="max-w-full rounded-full text-xs"
                  onClick={() => updateFilters({ county: undefined })}
                  aria-label={`Remove location filter ${county}`}
                >
                  <span className="truncate">{county}</span>
                  <X aria-hidden="true" />
                </Button>
              ) : null}
              {minAge !== undefined || maxAge !== undefined ? (
                <Button
                  variant="secondary"
                  className="rounded-full text-xs"
                  onClick={() => updateFilters({ minAge: undefined, maxAge: undefined })}
                  aria-label="Remove age filter"
                >
                  Age {minAge ?? 18}–{maxAge ?? "any"}
                  <X aria-hidden="true" />
                </Button>
              ) : null}
              <Button variant="ghost" className="rounded-full text-xs" onClick={clearFilters}>
                Clear search
              </Button>
            </div>
          ) : null}
        </section>
        <Drawer open={filtersOpen} onOpenChange={setFiltersOpen}>
          <DrawerContent className="profile-ui rounded-t-3xl px-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <DrawerHeader>
              <DrawerTitle className="font-display text-2xl">Find your connection</DrawerTitle>
              <DrawerDescription>
                Explore by location and age. Changes apply as you go.
              </DrawerDescription>
            </DrawerHeader>
            <div className="px-4">{filterFields("mobile")}</div>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button className="rounded-full">Show profiles</Button>
              </DrawerClose>
              <Button variant="ghost" onClick={clearFilters}>
                Clear search
              </Button>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
        <div className="mt-6 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {activeCount ? "Your matches" : "People to meet"}
          </h2>
          <p role="status" className="text-xs text-muted-foreground sm:text-sm">
            {people.isPending
              ? "Finding profiles…"
              : people.isError
                ? "Please try again"
                : `${matches.length} ${matches.length === 1 ? "profile" : "profiles"}${(people.data?.length ?? 0) === 200 ? " in this selection" : ""}`}
          </p>
        </div>
        {people.isPending ? (
          <>
            <p className="sr-only" role="status">
              Loading profiles…
            </p>
            <div aria-hidden="true" className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-5">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
                  <div className="aspect-[4/5] animate-pulse bg-muted motion-reduce:animate-none" />
                  <div className="space-y-3 p-3">
                    <div className="h-3 w-3/4 rounded bg-muted" />
                    <div className="h-3 w-1/2 rounded bg-muted" />
                    <div className="h-11 rounded-full bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : people.isError ? (
          <section
            role="alert"
            className="mt-5 rounded-2xl border border-border bg-card px-5 py-12 text-center"
          >
            <h3 className="text-2xl font-semibold">We couldn’t load the profiles</h3>
            <p className="mt-3 text-sm text-muted-foreground">
              Check your connection and give it another try.
            </p>
            <Button className="mt-5 rounded-full" onClick={() => void people.refetch()}>
              Try again
            </Button>
          </section>
        ) : matches.length === 0 ? (
          <section className="mt-5 rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center">
            <Search aria-hidden="true" className="mx-auto mb-4 size-7 text-primary" />
            <h3 className="text-2xl font-semibold">No matches yet.</h3>
            <p className="mt-3 text-sm text-muted-foreground">
              {activeCount
                ? "Try widening your filters."
                : "No other members yet. Invite friends with your link on the Profile page."}
            </p>
            {activeCount ? (
              <Button className="mt-5 rounded-full" onClick={clearFilters}>
                Clear search
              </Button>
            ) : (
              <Button asChild className="mt-5 rounded-full">
                <Link to="/profile">Invite friends</Link>
              </Button>
            )}
          </section>
        ) : (
          <>
            <ul
              aria-label="Member profiles"
              className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-5"
            >
              {shown.map((p) => (
                <li key={p.id} className="min-w-0">
                  <article className="group h-full overflow-hidden rounded-2xl border border-border bg-card shadow-elegant transition-shadow duration-200 hover:shadow-sm">
                    <Link
                      to="/people/$id"
                      params={{ id: p.id }}
                      aria-label={`View ${p.name || "Member"}'s profile`}
                      className="block focus-visible:relative focus-visible:z-10"
                    >
                      <ProfilePhoto url={p.avatar_url} name={p.name} className="w-full" />
                    </Link>
                    <div className="p-2 sm:p-4">
                      <Link
                        to="/people/$id"
                        params={{ id: p.id }}
                        className="block min-h-11 content-center"
                      >
                        <h3
                          title={`${p.name}${p.age ? `, ${p.age}` : ""}`}
                          className="truncate font-display text-sm font-semibold sm:text-xl"
                        >
                          {p.name.trim().split(/\s+/)[0] || "Member"}
                          {p.age ? `, ${p.age}` : ""}
                        </h3>
                      </Link>
                      <p
                        title={p.location}
                        className="flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground sm:text-sm"
                      >
                        <MapPin aria-hidden="true" className="hidden size-3 shrink-0 sm:block" />
                        <span className="truncate">{p.location || "Location not set"}</span>
                      </p>
                      <Button
                        asChild
                        className="mt-3 h-11 w-full rounded-full px-1 text-xs sm:text-sm"
                      >
                        <Link
                          to="/people/$id"
                          params={{ id: p.id }}
                          aria-label={`View ${p.name || "Member"}`}
                        >
                          <span>View profile</span>
                          <ArrowRight aria-hidden="true" className="hidden sm:block" />
                        </Link>
                      </Button>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
            <div className="mt-8 text-center">
              <p role="status" className="text-sm text-muted-foreground">
                Page {page} of {totalPages} · {shown.length} of {matches.length} profiles
                {(people.data?.length ?? 0) === 200
                  ? " in this selection. Use location filters to explore more."
                  : ""}
              </p>
              <nav aria-label="Profile pages" className="mt-4 flex justify-center gap-3">
                {page > 1 ? (
                  <Button asChild variant="outline" className="rounded-full px-6">
                    <Link to="/browse" search={{ ...search, page: page - 1 }}>
                      Previous page
                    </Link>
                  </Button>
                ) : null}
                {page < totalPages ? (
                  <Button asChild variant="outline" className="rounded-full px-6">
                    <Link to="/browse" search={{ ...search, page: page + 1 }}>
                      Next page
                    </Link>
                  </Button>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    You’re all caught up. A new connection starts with a hello.
                  </p>
                )}
              </nav>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
