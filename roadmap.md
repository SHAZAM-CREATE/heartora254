# Roadmap

- [x] Home page with Register and Login buttons
- [x] Supabase setup script written and tested (docs/supabase-setup.sql)
- [x] Register, login, browse, person profile with messaging, messages list, wallet, profile editing with invite link, admin dashboard (built; not yet tried signed in)
- [ ] User must run docs/supabase-setup.sql once in their Supabase SQL Editor (tables were missing at 11:04 UTC 13 Dec); then test sign-up, browse, wallet and admin signed in
- [ ] PayHero STK push: joining fee on the Paywall and WhatsApp unlock on the person page. API: POST https://backend.payhero.co.ke/api/v2/payments (Basic auth; amount, phone_number, channel_id, provider "m-pesa", external_reference, callback_url); confirm with GET /api/v2/transaction-status?reference= before calling complete_payment. Callback route under src/routes/api/public/.
- [ ] Video and audio calls on the person page (buttons are disabled for now)
- [ ] Password reset page (not requested yet; offer it)
