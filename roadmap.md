# Roadmap

- [x] Home page with Register and Login buttons
- [x] Supabase setup script written and tested (docs/supabase-setup.sql)
- [x] Register, login, browse, person profile with messaging, messages list, wallet, profile editing with invite link, admin dashboard
- [x] Setup script has been run on the user's Supabase (tables answer as of 11:37 UTC 13 Dec)
- [x] PayHero M-Pesa prompts for the joining fee and WhatsApp unlock, with confirmation checked against Pay Hero (built; no real payment made yet)
- [ ] A real M-Pesa payment has not been tried yet: needs the user to pay once
- [ ] In-app video and audio calls with incoming-call controls and one paid unlock per completed call; each member sets separate audio/video prices and earns from unlocks (database update required on the user's Supabase)
- [x] Sign-up without email confirmation; password reset by email through Resend
- [ ] A real password reset email has not been tried end to end: needs the user to request one for their own account
- [x] Correct reset-email destinations and verify new and legacy password recovery with a temporary account (password changes and fresh sign-in passed; temporary account removed)
- [x] Registration photo upload, county search, invited-member list, and admin premium controls (tested with temporary accounts)
