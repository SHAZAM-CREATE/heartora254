import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Phone, Video, Wallet, Gift, Users } from "lucide-react";
import heroCouple from "@/assets/hero-couple.jpg";
import { AccountLinks } from "@/components/AccountLinks";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Heartora254 — Dating in Kenya & Meeting Kenyan Singles" },
      {
        name: "description",
        content:
           "Meet Kenyan singles on Heartora254. Search profiles by county, chat, connect through voice and video calls, and unlock WhatsApp contacts. For adults 18+.",
      },
      { property: "og:title", content: "Heartora254 — Dating in Kenya & Meeting Kenyan Singles" },
      {
        property: "og:description",
        content:
           "Meet singles across Kenya and beyond. Find profiles by county, start a conversation, and connect through voice calls, video calls or WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://heartora254.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://heartora254.lovable.app/" }],
  }),
  component: Index,
});

const features = [
  {
    icon: Users,
    title: "Browse real profiles",
    text: "See photos, names, ages and where people are from, by county or country.",
  },
  {
    icon: MessageCircle,
    title: "Message first",
    text: "Open any profile and start a conversation right away.",
  },
  {
    icon: Video,
    title: "Video and voice calls",
    text: "Hear a voice or see a smile before you decide to meet.",
  },
  {
    icon: Phone,
    title: "Unlock WhatsApp numbers",
    text: "Each member sets the price to unlock their own WhatsApp number.",
  },
  {
    icon: Wallet,
    title: "A wallet that pays you",
    text: "Earnings from unlocks and invites land in your wallet, ready to withdraw.",
  },
  {
    icon: Gift,
    title: "Invite and earn 50%",
    text: "Share your personal link and earn half of the joining fee of everyone you invite.",
  },
];

const steps = [
  { n: "1", title: "Create your account", text: "Register with your name and a photo." },
  { n: "2", title: "Click a profile ", text: "Tap a user's profile to message them." },
  { n: "3", title: "Start connecting", text: "Browse, chat, call and enjoy." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        <nav className="flex shrink-0 items-center gap-2" aria-label="Account">
          <AccountLinks />
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <p className="inline-flex rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-secondary-foreground">
              Dating, the Kenyan way
            </p>
            <h1 className="mt-6 text-5xl leading-[1.05] font-semibold text-balance text-foreground sm:text-6xl lg:text-7xl">
               Heartora254: meet <em className="text-primary">Kenyan singles</em>.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
               Discover dating in Kenya with heartora254, a dating website for adults 18 and over.
               Meet singles from Nairobi, Meru, Mombasa and counties across Kenya, or connect with
               people beyond its borders. Search by county, browse member photos and profiles,
               and start a conversation with someone who catches your interest.
            </p>
             <p className="mt-4 max-w-xl text-lg text-muted-foreground">
               Get to know each other through messages, voice calls and video calls, then unlock
               a member’s WhatsApp number when you’re ready to connect there. Members set their
               own WhatsApp and call unlock prices and receive earnings in their wallet. Create
               your account for free; a joining fee applies before browsing member profiles.
             </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-gradient-primary shadow-elegant h-13 px-8">
                <Link to="/register">Register free</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-13 px-8">
                <Link to="/login">Login</Link>
              </Button>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div
              className="bg-gradient-primary absolute -inset-3 -rotate-3 rounded-[2.5rem] opacity-25"
              aria-hidden="true"
            />
            <img
              src={heroCouple}
              alt="A couple laughing together on a Nairobi rooftop at sunset"
              width={1024}
              height={1280}
              fetchPriority="high"
              className="shadow-elegant relative aspect-4/5 w-full rounded-[2rem] object-cover"
            />
          </div>
        </section>

        <section className="bg-wine text-wine-foreground">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="max-w-2xl text-4xl font-semibold sm:text-5xl">
              Everything you need to find your person
            </h2>
            <ul className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <li key={f.title}>
                  <f.icon className="size-7 text-primary-glow" aria-hidden="true" />
                  <h3 className="mt-4 text-xl font-semibold">{f.title}</h3>
                  <p className="mt-2 text-wine-foreground/75">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-4xl font-semibold text-foreground sm:text-5xl">How it works</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((s) => (
              <li key={s.n} className="rounded-3xl border border-border bg-card p-8">
                <span className="font-display text-5xl font-semibold text-primary">{s.n}</span>
                <h3 className="mt-4 text-xl font-semibold text-foreground">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="bg-gradient-primary shadow-elegant mt-16 rounded-3xl px-8 py-12 text-center text-primary-foreground">
            <h2 className="text-3xl font-semibold sm:text-4xl">Your story could start today</h2>
            <Button asChild size="lg" variant="secondary" className="mt-7 h-13 px-8">
              <Link to="/register">Create your account</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8">
          <Logo />
          <p className="text-sm text-muted-foreground">© 2026 heartora254. For adults 18+.</p>
        </div>
      </footer>
    </div>
  );
}
