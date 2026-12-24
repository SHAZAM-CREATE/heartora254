import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Globe2, ArrowRight } from "lucide-react";
import { z } from "zod";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { Button } from "@/components/ui/button";
import { foreignerFeeQuery, foreignerPage, foreignerProfilesQuery } from "@/lib/foreigners";
import { formatKsh } from "@/lib/me";

export const Route = createFileRoute("/_authenticated/foreigners")({
  validateSearch: z.object({ page: z.number().optional() }),
  head: () => ({ meta: [{ title: "Chat with foreigners (demo) — Heartora254" }, { name: "description", content: "Explore fictional international profiles and unlock clearly disclosed, admin-operated conversations with the Heartora254 team." }, { property: "og:title", content: "Chat with foreigners (demo) — Heartora254" }, { property: "og:description", content: "A paid, team-operated chat service with fictional profile identities. No earnings are promised." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ForeignersPage,
});
function ForeignersPage() {
  const page = foreignerPage(Route.useSearch().page);
  const people = useQuery(foreignerProfilesQuery(page));
  const fee = useQuery(foreignerFeeQuery);
  return <div className="profile-ui min-h-screen"><div className="mx-auto max-w-6xl px-3 py-8 sm:px-6">
    <p className="profile-eyebrow text-xs font-bold uppercase tracking-widest text-muted-foreground">A conversation beyond borders</p>
    <h1 className="mt-3 text-3xl font-semibold sm:text-5xl">Chat with foreigners <span className="text-xl text-muted-foreground">(demo)</span></h1>
    <div className="mt-5 rounded-2xl border border-border bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground"><Globe2 aria-hidden="true" className="mb-2 size-5" /><strong>A real team chat service, with fictional profiles.</strong><p>Names, ages, countries and AI-generated portraits are fictional. You chat with the Heartora254 admin team, not the pictured person. The fee unlocks one profile’s team inbox; you do not earn money from chatting.</p><p className="mt-2 font-semibold">{fee.data !== undefined ? `${formatKsh(fee.data)} access per profile · no hourly earnings` : "Access fee shown before payment"}</p></div>
    {people.isPending ? <div aria-label="Loading international profiles" className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-5">{Array.from({length:12},(_,i)=><div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />)}</div> : people.isError ? <div role="alert" className="mt-6 rounded-2xl border border-border bg-card p-6"><p>{people.error.message}</p><Button className="mt-4" onClick={() => { void people.refetch(); void fee.refetch(); }}>Try again</Button></div> : <>
      <p role="status" className="mt-6 text-sm text-muted-foreground">{people.data.count} fictional profiles · Page {page} of 5</p>
      <ul aria-label="International team chat profiles" className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-5">{people.data.profiles.map((p,i)=><li key={p.id} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-elegant">
        <Link to="/foreigner/$id" params={{id:p.id}} aria-label={`Open ${p.name} team chat`}><ProfilePhoto url={p.avatar_url} name={p.name} priority={i===0}/></Link>
        <div className="p-2 sm:p-4"><h2 className="truncate font-display text-sm font-semibold sm:text-xl">{p.name}, {p.age}</h2><p className="mt-1 truncate text-xs text-muted-foreground sm:text-sm">{p.country}</p><p className="mt-2 text-[11px] font-semibold text-primary sm:text-xs">Fictional · Team chat</p><p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{fee.data !== undefined ? `${formatKsh(fee.data)} access` : "Fee before payment"}</p><Button asChild className="mt-3 h-11 w-full rounded-full px-1 text-xs"><Link to="/foreigner/$id" params={{id:p.id}} aria-label={`Chat via ${p.name} profile`}>Chat <ArrowRight aria-hidden="true" className="hidden sm:block"/></Link></Button></div>
      </li>)}</ul>
      {people.data.profiles.length===0 ? <p className="py-8 text-center">No profiles on this page yet.</p> : null}
      <nav aria-label="International profile pages" className="mt-8 flex flex-wrap justify-center gap-2">
        {page>1 ? <Button asChild variant="outline" className="rounded-full"><Link to="/foreigners" search={{page:page-1}}>Previous page</Link></Button>:null}
        {[1,2,3,4,5].map(n=><Button asChild key={n} variant={n===page?"default":"outline"} className="h-11 min-w-11 rounded-full"><Link to="/foreigners" search={{page:n}} aria-label={`Page ${n}`} aria-current={n===page?"page":undefined}>{n}</Link></Button>)}
        {page<5 ? <Button asChild variant="outline" className="rounded-full"><Link to="/foreigners" search={{page:page+1}}>Next page</Link></Button>:null}
      </nav></>}
  </div></div>;
}
