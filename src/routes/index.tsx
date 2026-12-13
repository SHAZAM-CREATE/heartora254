import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, Phone, Video, Wallet, Gift, Users } from "lucide-react";
import heroCouple from "@/assets/hero-couple.jpg";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "heartora254 — Meet someone real" },
      {
        name: "description",
        content:
          "heartora254 is a dating site for meeting real people across Kenya and beyond: browse profiles, chat, call and connect on WhatsApp.",
      },
      { property: "og:title", content: "heartora254 — Meet someone real" },
      {
        property: "og:description",
        content:
          "Browse profiles, message, call and connect on WhatsApp. Earn when people unlock your number or join through your link.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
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
  { n: "2", title: "Pay the joining fee", text: "A quick M-Pesa prompt on your phone." },
  { n: "3", title: "Start connecting", text: "Browse, chat, call and unlock numbers." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Logo />
        <nav className="flex shrink-0 items-center gap-2" aria-label="Account">
          <Button asChild variant="ghost">
            <Link to="/login">Login</Link>
          </Button>
          <Button asChild>
            <Link to="/register">Register</Link>
          </Button>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <p className="inline-flex rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-secondary-foreground">
              Dating, the Kenyan way
            </p>
            <h1 className="mt-6 text-5xl leading-[1.05] font-semibold text-balance text-foreground sm:text-6xl lg:text-7xl">
              Meet someone <em className="text-primary">real</em>, right where you are.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              heartora254 brings together singles from every county and beyond. Browse profiles,
              chat, call, and move to WhatsApp when it feels right.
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
