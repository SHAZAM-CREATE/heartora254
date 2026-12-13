# Roadmap

- [x] Home page with Register and Login buttons
- [x] Supabase setup script written and tested (docs/supabase-setup.sql)
- [x] Register, login, browse, person profile with messaging, messages list, wallet, profile editing with invite link, admin dashboard (built; not yet tried signed in)
- [x] Setup script has been run on the user's Supabase (tables answer as of 11:37 UTC 13 Dec)
- [x] PayHero M-Pesa prompts for the joining fee and WhatsApp unlock, with confirmation checked against Pay Hero (built; no real payment made yet)
- [ ] Signed-in pages and a real M-Pesa payment have not been tried yet: needs the user to register and pay once
- [ ] Video and audio calls on the person page (buttons are disabled for now)
- [x] Sign-up without email confirmation; password reset by email through Resend
- [ ] Reset emails use Resend's test sender until the user gives an address on a domain verified in Resend (SENDER in src/lib/account.server.ts)
