# Syed Sufyan — Portfolio

Personal portfolio site built with React 19, Vite and Motion. Content is editable through an owner studio backed by Supabase; enquiries are sent through Gmail from a serverless function.

## Run locally

Requires Node.js 22 or later.

```powershell
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server with all API routes |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the build (no contact API) |
| `npm test` | Server and database tests |
| `npm run lint` | oxlint |
| `npm run format` | Prettier on the portfolio, entry and tests |

With no environment configured the site runs from the checked-in content in `src/portfolio/content.js`, likes are stored in `.local/project-likes.sqlite`, and the contact form returns 503 with a direct-email fallback.

## Structure

```
src/main.jsx                 Entry point
src/portfolio/
  Portfolio.jsx              Hash router: #/syed or #/studio -> Studio, otherwise Experience
  Experience.jsx             Public site: navigation, page transitions, section wiring
  EditorialHome.jsx          Homepage layout, header, footer, pointer
  HomePage.jsx               Navigation bar
  contact-post.css           Letter, envelope and send sequence in Contact
  About.jsx                  About section: introduction, previews and records
  Achievements.jsx           Podium of ranked results and other recognitions (dates and scans keyed by id)
  LinkPreview.jsx            Hover previews for profile, résumé and project links (page captures in public/assets/links)
  activity.js                Shared GitHub, LeetCode and SkillRack loading
  DotPortrait.jsx            Interactive dot portrait in the About section
  WorkShowcase.jsx           Project deck and project story
  projectCovers.js           App screens for the hero and project cards
  ProjectDialog.jsx          Project details dialog
  ProjectOptions.jsx         Project menu and shared likes
  Certifications.jsx         Certificates on a swinging line, and viewer
  GitHubActivity.jsx         Shared 3D year of GitHub and LeetCode activity
  Contact.jsx                Contact letter with signature pad
  Studio.jsx                 Owner content studio (lazy loaded)
  content.js                 Default content, URL and content validation
  backend.js                 Supabase browser client
  reference/                 Adapted third-party interaction components
api/                         Vercel functions: contact, project-likes, github-activity, leetcode-activity, skillrack
server/                      Contact handler, signature PNG rendering, local likes store
supabase/                    SQL: schema.sql, contact.sql, project-likes.sql
tests/                       Node tests (*.test.mjs) and Playwright browser checks (*.py)
```

### Routes

- `#home`, `#work`, `#toolkit`, `#achievements`, and other section hashes: public site
- `#project/<id>`: project details
- `#/pages/<id>`: additional pages created in the studio
- `#/syed` or `#/studio`: owner studio. The hidden route is a convenience; access is enforced by Supabase.

## Hosting

Recommended: **Vercel + Supabase + Gmail App Password**. Build command `npm run build`, output `dist`.

Render (`render.yaml`) serves the static site only. Its free tier blocks SMTP, so the contact API and likes API are unavailable there.

Security headers, including the Content Security Policy, are defined in both `vercel.json` and `render.yaml`. Keep them in sync and review the CSP before adding a new media or API host.

## Environment

Copy `.env.example` to `.env.local` for local use. Restart Vite after changes.

Browser (public):

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Anon or publishable key only |

Server only (never prefix with `VITE_`):

| Variable | Value |
| --- | --- |
| `SITE_URL` | Exact production origin; `http://127.0.0.1:5173` locally |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key |
| `GMAIL_USER` | Sending Gmail address |
| `GMAIL_APP_PASSWORD` | Google App Password (requires 2-Step Verification) |
| `CONTACT_TO` | Destination address |
| `GITHUB_ACTIVITY_TOKEN` | Optional; uses GitHub GraphQL instead of the public calendar |

## Supabase setup

1. Create a dedicated project and disable public sign-ups.
2. Run `supabase/schema.sql`, `supabase/contact.sql` and `supabase/project-likes.sql` in the SQL editor.
3. Create the owner user in **Authentication → Users**, then run the enrollment statement at the end of `schema.sql` with that user's UUID.
4. Set the environment variables above in Vercel and redeploy.
5. Open `/#/syed`, sign in and publish once to seed the database.

Low-activity free projects may pause. While paused, the public site falls back to the checked-in content, and editing, uploads, likes and the contact rate limiter are unavailable. Studio edits are stored in Supabase, not in this repository; export content periodically.

## Features and safeguards

**Owner studio.** Edits profile, projects, skills, education, certificates, achievements and additional pages. Publishing is atomic and rejected if another session published first; the unsaved draft is kept for export. Images are resized to 2000 px and re-encoded as WebP; uploads are limited to 10 MB and SVG is rejected. Uploaded files are public. Sessions are not persisted across reloads. Revoke access by removing the UUID from `portfolio_owners`.

**Contact.** Messages always go to `CONTACT_TO`; the visitor's address is used as Reply-To only. Requests are checked for origin, size, length and header injection. An optional signature is attached as a PNG. Sending is limited to 3 attempts per IP per 15 minutes and 40 per UTC day (IPs are HMAC-hashed), and the endpoint fails closed if the limiter is unavailable. Success is shown only after SMTP accepts the message.

**Project likes.** One like per browser via an anonymous cookie; only that browser's vote can be removed.

**Activity.** GitHub and LeetCode calendars are served by the API with a six-hour cache. Each production build also writes a snapshot to `dist/`, and `public/` keeps a fallback for static hosts.

**Reduced motion.** `prefers-reduced-motion` stops autoplay, the opening sequence and extended animations.

## Testing

`npm test` runs the contact, likes, activity and security tests. The database tests execute the real SQL with PGlite against simulated Supabase `auth` and `storage` schemas. They do not verify the live Supabase, Gmail or Vercel configuration.

Browser checks use Python Playwright:

```powershell
python -m pip install playwright
python -m playwright install chromium
python tests/browser_providers.py
```

`tests/browser_providers.py` intercepts all Supabase and `/api/contact` requests; run it against `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort --mode test` with an ignored `.env.test.local` containing a fictitious Supabase URL and key. Never deploy test mode. Output goes to `.local/`.

## Credits

Components in `src/portfolio/reference/` are adapted from [Bencho](https://bencho.dev/) (MIT) and [React Bits](https://reactbits.dev/) (MIT + Commons Clause). Licenses are in `docs/licenses/`. Design history and content sources are recorded in `docs/DESIGN-AND-CONTENT.md`.
