# Vaquero Design Guidelines — members' site

Committee members sign in, read both Design Guidelines (Custom & Estate Homes, Villa Homes) and add
highlights, notes and revision notes. Everyone sees everyone's notes live. Only the guidelines are here:
no lots, submittals or other DRC data.

- Static site: `index.html`, `core.js` (Supabase data layer), `viewer.js` (the DRC site's viewer), `app.js` (pages).
- Back end: Supabase project **vaquero-drc** (`azkgswnlchqpyieajiin`, org ADS Timer App, us-east-2).
  - Tables `profiles`, `guidelines`, `annotations`, with row-level security; private bucket `guidelines`.
  - Edge Function `members` (source in `supabase/functions/members`): first-admin setup, invite and
    password links (one use, 14 days), removing members.
- The key in `core.js` is the publishable key: it's meant to be in the page; the database rules do the protecting.

## Put it online (GitHub Pages)
1. Create a repository, e.g. `vaquero-drc`, and upload every file in this folder (keep `lib/` and `.nojekyll`).
2. Settings → Pages → Build and deployment → Deploy from a branch → `main`, folder `/ (root)` → Save.
3. Open the address GitHub shows (e.g. `https://<you>.github.io/vaquero-drc/`).

Any static host works the same way (Netlify, Cloudflare Pages). It must be **https**: invite links are made on the site's own address.

## First time
1. Open the site → "Create the administrator account" → enter the one-time setup code, your name, email and a password.
   Your 31 notes from the DRC site are put in your name.
2. Members → Guideline PDFs → upload the Estate and Villa PDFs (the same files as on the DRC site: 112 and 109 pages).
3. Members → invite people. Each invite gives a link; "Write it in Gmail" opens a ready-made email to send.

## Recommended Supabase setting
Authentication → Sign In / Providers → turn off "Allow new users to sign up". The site never uses public sign-up
(accounts are made only by invite), so this just closes the door. Invites keep working.
