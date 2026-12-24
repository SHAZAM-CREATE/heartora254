import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ForeignerChat } from "@/components/ForeignerChat";
import { MpesaPay } from "@/components/MpesaPay";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { foreignerFeeQuery, type ForeignerProfile } from "@/lib/foreigners";
import { formatKsh, meQuery, UUID_RE } from "@/lib/me";
import { supabase } from "@/lib/supabase";
export const Route = createFileRoute("/_authenticated/foreigner/$id")({
  head: () => ({ meta: [{ title: "Team chat inbox — Heartora254" }, { name: "description", content: "Unlock a fictional profile’s inbox to chat with the Heartora254 admin team. No earnings are offered." }, { property: "og:title", content: "Team chat inbox — Heartora254" }, { property: "og:description", content: "A clearly disclosed, paid conversation with the Heartora254 team." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }), component: ForeignerPage,
});
function ForeignerPage() {
  const {id} = Route.useParams(); const me=useQuery(meQuery); const fee=useQuery(foreignerFeeQuery); const client=useQueryClient();
  const [open,setOpen]=useState(true); const [consent,setConsent]=useState(false);
  const profile=useQuery({queryKey:["foreigner-profile",id],enabled:UUID_RE.test(id),queryFn:async()=>{const {data,error}=await supabase.from("foreigner_profiles").select("id,name,age,country,gender,avatar_url,position").eq("id",id).maybeSingle();if(error||!data)throw new Error("This team chat profile is unavailable.");return data as ForeignerProfile;}});
  const access=useQuery({queryKey:["foreigner-access",id,me.data?.userId],enabled:Boolean(me.data)&&UUID_RE.test(id),queryFn:async()=>{const {data,error}=await supabase.rpc("has_foreigner_access",{_member_id:me.data?.userId,_profile_id:id});if(error)throw new Error("Could not check team chat access. Please contact the site owner.");return data===true;}});
  if(!UUID_RE.test(id))return <p className="p-8">Profile not found.</p>;
  if(profile.isPending||access.isPending||fee.isPending)return <p className="p-8">Loading team chat…</p>;
  if(profile.isError||access.isError||fee.isError)return <div className="mx-auto max-w-xl p-8" role="alert"><p>{profile.error?.message??access.error?.message??fee.error?.message}</p><Button className="mt-4" onClick={()=>{void profile.refetch();void access.refetch();void fee.refetch();}}>Try again</Button></div>;
  if(!me.data)return null;
  const p=profile.data;
  return <div className="profile-ui min-h-screen"><div className="mx-auto max-w-4xl px-4 py-8">
    <Link to="/foreigners" className="text-sm font-semibold text-primary">← Back to foreigners</Link>
    <div className="mt-6 grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]"><div><ProfilePhoto url={p.avatar_url} name={p.name} priority className="mx-auto max-w-60 rounded-2xl"/><h1 className="mt-4 text-3xl font-semibold">{p.name}, {p.age}</h1><p className="mt-2 text-muted-foreground">{p.country}</p><p className="mt-3 text-sm font-bold text-primary">Fictional profile · Team-operated</p></div><div>
      {access.data ? <ForeignerChat key={`${id}-${me.data.userId}`} profileId={id} memberId={me.data.userId} myId={me.data.userId}/> : <section className="rounded-2xl border border-border bg-card p-6"><h2 className="text-2xl font-semibold">Unlock this team inbox</h2><p className="mt-3 text-sm text-muted-foreground">Pay {formatKsh(fee.data)} once for access to this profile’s admin-operated chat. You are not contacting the pictured person and will not earn money from chatting.</p><Button className="mt-5 rounded-full" onClick={()=>setOpen(true)}>Unlock team chat</Button></section>}
    </div></div>
    <Dialog open={!access.data&&open} onOpenChange={setOpen}><DialogContent className="profile-ui premium-dialog max-h-[90dvh] overflow-y-auto rounded-2xl"><DialogTitle>Unlock team chat · {formatKsh(fee.data)}</DialogTitle><DialogDescription>{p.name} is a fictional identity with an AI-generated portrait. Your messages go to the Heartora254 admin team. This is a real access fee, not an investment or an earning opportunity.</DialogDescription><label className="flex items-start gap-3 rounded-xl bg-secondary p-3 text-sm"><Checkbox checked={consent} onCheckedChange={v=>setConsent(v===true)} className="mt-1"/><span>I understand that I am paying to chat with the admin team, not the pictured person, and no earnings are promised.</span></label>{consent ? <MpesaPay kind="foreigner_chat" targetUserId={id} label={`Pay ${formatKsh(fee.data)} & open inbox`} onPaid={()=>{void client.invalidateQueries({queryKey:["foreigner-access",id]});setOpen(false);}}/>:<p className="text-sm text-muted-foreground">Confirm the disclosure above to continue to M-Pesa.</p>}</DialogContent></Dialog>
  </div></div>;
}
