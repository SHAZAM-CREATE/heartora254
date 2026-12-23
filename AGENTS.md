<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Payments use the linked PayHero connector on Lovable, or server-only `PAYHERO_API_USERNAME` and `PAYHERO_API_PASSWORD` on external deployments; the public channel defaults to the existing channel when unset. Why: external deployments do not inherit Lovable settings or connector credentials.
- Colors, gradients, shadows and fonts are tokens in `src/styles.css` (`bg-gradient-primary`, `shadow-elegant`, `bg-wine`); components never hard-code colors. Why: one place to restyle.
- The brand mark lives in `src/components/Logo.tsx` and `public/favicon.svg`; change both together. Why: tab icon must match the logo.
- Money rules (fees, referral share, minimum withdrawal) are read from admin-editable settings on the server, never hard-coded in components. Why: the admin changes them at runtime.
- The database is the user's own Supabase project; its schema lives in `docs/supabase-setup.sql`, which the user runs by hand. Schema changes go in a new numbered `docs/supabase-update-NN.sql` for them to run. Why: Lovable cannot run migrations there.
- Wallet credits, payment completion and withdrawals happen only inside the database functions (`complete_payment`, `request_withdrawal`, `review_withdrawal`), never in app code. Why: keeps money changes atomic and tamper-proof.
- Member data is read and written from the browser with `src/lib/supabase.ts` under row-level security; server functions (`src/lib/*.functions.ts` with `requireUser` from `src/lib/auth-middleware.ts`) are only for work that needs the secret key (`HEARTORA_SUPABASE_SECRET_KEY`) or a payment provider. Why: the user's Supabase enforces access, and secrets stay on the server.
- Signed-in pages live under `src/routes/_authenticated/`; unpaid members may browse limited cards through `browse_profile_previews`, while the layout blocks other pages and opens the premium payment dialog (admin exempt). Existing full-profile table policies stay premium-only. Why: previewing cards must not expose paid member details or actions.
- Accounts are created by the `registerMember` server function (already confirmed), never by `supabase.auth.signUp` in the browser; password reset links are built by `sendPasswordReset` and emailed through the Resend connector, not by Supabase's own mailer. Why: sign-up needs no email confirmation and all email goes through Resend.
- Reset links use only known app origins, and the root forwards legacy recovery links to the public reset page. Why: editor/proxy addresses and old auth redirects must not strand members outside password recovery.
- Audio/video calls use browser WebRTC with signaling, paid-credit reservation and call status in the user's Supabase; media does not pass through the app server. Why: only participants may exchange connection details, and one credit is spent only when a call is answered.
