import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useLocation,
} from "@tanstack/react-router";
import { useState, type MouseEvent } from "react";
import { CallProvider } from "@/components/CallProvider";
import { Logo } from "@/components/Logo";
import { Paywall } from "@/components/Paywall";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { meQuery } from "@/lib/me";
import { isFreeMemberPage, needsPremium } from "@/lib/premium-access";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated")({
  // The session lives in the browser, so this gate cannot run on the server.
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  component: AppLayout,
});

const linkClass =
  "rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground";
const activeProps = { className: "bg-secondary text-secondary-foreground" };

function AppLayout() {
  const me = useQuery(meQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [premiumOpen, setPremiumOpen] = useState(false);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  }

  const locked = me.data ? needsPremium(me.data.isAdmin, me.data.profile.premium_paid) : true;
  const blockedPage = locked && !isFreeMemberPage(location.pathname);

  function guardLink(event: MouseEvent<HTMLElement>) {
    if (!locked || !(event.target instanceof Element)) return;
    const anchor = event.target.closest("a[href]");
    if (!anchor) return;
    const destination = new URL(anchor.getAttribute("href") ?? "", window.location.origin);
    if (destination.origin !== window.location.origin || isFreeMemberPage(destination.pathname))
      return;
    event.preventDefault();
    event.stopPropagation();
    setPremiumOpen(true);
  }

  function changePremiumOpen(open: boolean) {
    setPremiumOpen(open);
    if (!open && blockedPage) void navigate({ to: "/browse", replace: true });
  }

  return (
    <div className="min-h-screen bg-background" onClickCapture={guardLink}>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
          <Logo />
          {me.data ? (
            <nav
              className="order-3 flex w-full gap-1 overflow-x-auto sm:order-2 sm:w-auto"
              aria-label="Main"
            >
              <Link to="/browse" className={linkClass} activeProps={activeProps}>
                Browse
              </Link>
              <Link to="/messages" className={linkClass} activeProps={activeProps}>
                Messages
              </Link>
              <Link to="/wallet" className={linkClass} activeProps={activeProps}>
                Wallet
              </Link>
              <Link to="/profile" className={linkClass} activeProps={activeProps}>
                Profile
              </Link>
              {me.data?.isAdmin ? (
                <Link to="/admin" className={linkClass} activeProps={activeProps}>
                  Admin
                </Link>
              ) : null}
            </nav>
          ) : null}
          <Button variant="outline" size="sm" className="order-2 sm:order-3" onClick={signOut}>
            Log out
          </Button>
        </div>
      </header>
      <main>
        {me.isPending ? (
          <p className="px-5 py-16 text-center text-muted-foreground">Loading your account…</p>
        ) : me.isError ? (
          <div className="mx-auto max-w-md px-5 py-16 text-center">
            <h1 className="text-2xl font-semibold text-foreground">
              We could not load your account
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{me.error.message}</p>
            <Button className="mt-6" onClick={() => void me.refetch()}>
              Try again
            </Button>
          </div>
        ) : blockedPage ? (
          <div className="mx-auto max-w-md px-5 py-16 text-center">
            <h1 className="text-2xl font-semibold">Premium membership required</h1>
            <p className="mt-3 text-muted-foreground">
              Browse for free. Pay the joining fee to open profiles, send messages and use other
              member features.
            </p>
            <Button className="mt-6" onClick={() => setPremiumOpen(true)}>
              Unlock premium
            </Button>
            <Button asChild variant="outline" className="mt-6 ml-3">
              <Link to="/browse">Back to browse</Link>
            </Button>
          </div>
        ) : me.data ? (
          locked ? (
            <Outlet />
          ) : (
            <CallProvider myId={me.data.userId}>
              <Outlet />
            </CallProvider>
          )
        ) : null}
      </main>
      <Dialog
        open={Boolean(me.data) && locked && (premiumOpen || blockedPage)}
        onOpenChange={changePremiumOpen}
      >
        <DialogContent className="premium-dialog max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl p-0">
          <DialogTitle className="sr-only">Unlock premium</DialogTitle>
          <DialogDescription className="sr-only">
            Pay the one-time joining fee with M-Pesa to open member profiles and use messages,
            wallet and other sections.
          </DialogDescription>
          <Paywall />
        </DialogContent>
      </Dialog>
    </div>
  );
}
