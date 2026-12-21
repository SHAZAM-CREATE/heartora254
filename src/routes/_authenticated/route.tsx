import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { CallProvider } from "@/components/CallProvider";
import { Logo } from "@/components/Logo";
import { Paywall } from "@/components/Paywall";
import { Button } from "@/components/ui/button";
import { meQuery } from "@/lib/me";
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

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  }

  const locked = me.data ? !me.data.isAdmin && !me.data.profile.premium_paid : true;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
          <Logo />
          {!locked ? (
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
        ) : locked ? (
          <Paywall />
        ) : me.data ? (
          <CallProvider myId={me.data.userId}>
            <Outlet />
          </CallProvider>
        ) : null}
      </main>
    </div>
  );
}
