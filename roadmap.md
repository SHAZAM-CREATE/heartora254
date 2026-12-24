# Roadmap

- [ ] Add five pages of disclosed fictional foreigners profiles and paid team-chat inboxes
- [ ] Add editable team-chat fee and Foreigners inboxes beside Members in admin
- [ ] Verify payment logic, profile pagination, access gates, and separate admin threads
- [ ] Apply foreigners SQL on the external database and verify real M-Pesa: requires owner setup and payment

- [x] Add eye toggles to all password fields
- [x] Allow unpaid signed-in members to browse cards; show premium popup for profiles and other sections (external browse function still needs applying)
- [x] Replace appended Load more profiles with next/previous pages
- [ ] Apply browse-preview SQL on the external database: requires the owner to run the new update script
- [x] Verify password toggles, premium popup, direct links, paid access and pagination with browser-only fixtures; all 32 tests pass

- [x] Refresh browse and individual profiles with the supplied mobile-first design, preserving backend logic
- [x] Verify profile grids, filters, photo viewer and existing action panels at mobile and desktop sizes with browser-only fixtures; all 30 tests passed

- [x] Correct missing payment-channel handling and add direct PayHero credentials for external deployments, with payment-initiation tests
- [ ] Verify a real M-Pesa payment on heartora254.site: needs the Vercel credentials, redeployment and the user's payment confirmation
- [x] Home page with Register and Login buttons
- [x] Supabase setup script written and tested (docs/supabase-setup.sql)
- [x] Register, login, browse, person profile with messaging, messages list, wallet, profile editing with invite link, admin dashboard
- [x] Setup script has been run on the user's Supabase (tables answer as of 11:37 UTC 13 Dec)
- [x] PayHero M-Pesa prompts for the joining fee and WhatsApp unlock, with confirmation checked against Pay Hero (built; no real payment made yet)
- [ ] A real M-Pesa payment has not been tried yet: needs the user to pay once
- [x] In-app video/audio call UI, signaling, member prices, per-call payments and wallet earnings; app and database rule tests pass
- [ ] Run docs/supabase-update-01.sql on the user's own Supabase, then test a real two-device call: needs the user to run the supplied script
- [x] Sign-up without email confirmation; password reset by email through Resend
- [ ] A real password reset email has not been tried end to end: needs the user to request one for their own account
- [x] Correct reset-email destinations and verify new and legacy password recovery with a temporary account (password changes and fresh sign-in passed; temporary account removed)
- [x] Registration photo upload, county search, invited-member list, and admin premium controls (tested with temporary accounts)
