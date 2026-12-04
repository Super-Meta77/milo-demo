# Milo · smart kitchen labels (interactive prototype)

A production-quality web prototype of the Milo prep-label app. It runs in any modern browser,
looks and behaves like the phone app, installs to the home screen (PWA), and prints real labels
to a Zebra Bluetooth printer from Chrome.

## Run

```bash
npm install
npm run dev        # http://localhost:5173, also on your LAN for phones
npm test           # domain, label-fit, migration, ZPL and support unit tests
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

On a laptop (≥ 1060 px wide) the app shows inside a phone frame, with a presenter panel
(what to try, roadmap, QR code to open it on a phone). On a phone it runs full screen.

## Deploy (for sharing a link)

The build is static files. Any HTTPS static host works:

- **Netlify Drop:** run `npm run build`, then drag the `dist/` folder onto https://app.netlify.com/drop
- **Vercel / Cloudflare Pages:** build command `npm run build`, output folder `dist`

HTTPS is required for the install prompt, the offline cache, Web Bluetooth and the microphone.

A static host (Netlify Drop) has no server, so **Ask Milo** answers from the built-in help guide
there. For the AI answers, deploy to Vercel: it serves `api/assist.ts` as a function (see below).

## Help & support

Support in the app is **WhatsApp only**: the green WhatsApp button in the top bar of every screen.
It opens WhatsApp with the venue, workspace, person, printer status
and app version filled in. The support number is set at build time with `VITE_SUPPORT_WHATSAPP`
(digits with country code); without it, WhatsApp asks who to send the message to.

**Parked, not reachable from the app for now:** Ask Milo (AI answers from the help guide in
`src/support/helpBook.ts` and a venue snapshot, through `/api/assist`; the help guide answers when no
AI is reachable) and the in-app chat with the Milo team (replies simulated, `src/support/teamAgent.ts`).
The code and tests stay so they can come back.

To turn on the AI answers:

```bash
# Locally: sign in once, or put ANTHROPIC_API_KEY=... in .env.local (git-ignored)
ant auth login     # or set ANTHROPIC_API_KEY
npm run dev        # Vite serves /api/assist while developing
```

On Vercel, set `ANTHROPIC_API_KEY` in the project's environment variables. The route has not been
tried on Vercel yet: check it after the first deploy.

If you use Claude Code with its own `/login` and it warns that the login is expiring or has ended,
run `/login` again before carrying on. Otherwise Claude Code can switch to the `ant auth login`
sign-in without asking, which sends the conversation to that Console organization and bills it.

The assistant uses Claude Opus 5.5 (`claude-opus-5-5`, low effort) with Anthropic's server-side
fallback for declined requests. The instructions and help guide are cached between questions.
Change the model in `src/support/assistCore.ts`.

To set the support WhatsApp number, add `VITE_SUPPORT_WHATSAPP=447700900000` (digits, with
country code) to `.env.local`, or to the host's build environment. Without it, WhatsApp opens with
the message ready and asks who to send it to.

## What's real and what's simulated

| Area | In this prototype |
| --- | --- |
| Labels | Real. Rendered at 203 dpi (8 dots/mm) in 1-bit black and white, exactly what the printer receives. 40×30 (standard), 30×30, 30×25 and 50×50 mm, picked once by a manager in **Settings → Label settings** and saved; it isn't offered on the everyday screens (Settings → Printer only shows it). Always printed in English, whatever language the team uses. Big use-by weekday block. If the allergens would be cut off on the chosen size, printing is blocked and Milo names the smallest size they fit on: a manager can switch to it there, staff are asked to fetch a manager. |
| Layout | One bright, soft look for Kitchen and Bar (the Bar uses copper where the Kitchen uses green). **Top bar** on every screen: venue, Kitchen or Bar and who's logged in (tap it for a Kitchen / Bar menu: managers switch, staff see theirs); the printer (opens Settings → Printer, with a coloured dot: green ready, orange needs a look, red no labels), the green **WhatsApp** button and ⚙️ **Settings**. **Bottom bar:** Home · Voice · History. Home always goes back to the categories, from the top, closing whatever was open. |
| Home | Search, then the workspace's categories, two across. Managers also get an **Add category** tile at the end (staff don't see it). A category shows its products: the name first, a small picture and the shelf life. Tap one to print. |
| Print sheet | The label as it will print, the use-by, quantity and **Print**. Storage choices show only for products kept more than one way. Allergens, **Made from…**, when a pack was opened and the date on the pack sit behind **More options**. Print closes the sheet straight away and you stay in the category: a toast says "Printing…", then "Printed". If a label needs a hand (no roll, lid open, no printer, didn't print), the toast says so with a **Printer** button. |
| Use-by dates | Real. Europe/London kitchen time, calendar days, weeks and months across clock changes (31 Jan + 1 month = 28 Feb), "end of day" option. A reprint never changes the use-by. Expired labels can't be reprinted. |
| Storage | Each product is set up for **Chiller**, **Frozen** and/or **Dry Store**, each with its own shelf life (Dry Store counts from opening, kept ambient or chilled once opened). There is no Defrosted option: older saves are upgraded and lose it, labels already printed keep it. |
| Dry store | Rice, pasta, flour, spices, oils, tins and jars (kitchen), coffee, matcha and hot chocolate (bar), in the Dry Store category. Each has a shelf life once opened, in weeks or months, Best before or Use by, kept chilled or ambient. The label says OPENED with the opening date. Opened earlier? Set when on the print screen: the date counts from then, so it can only come forward, never later than now. An optional date from the pack counts when it is earlier. |
| Open packs | Everything labelled Opened, in the Dry Store category and on History: when each pack was opened, by whom, how long it has left and a bar for how much of its shelf life has gone, soonest first. Tap the labelled **Finished** button when a pack is used up or binned (with Undo). It leaves the list and the expiry alerts, and goes in the audit log. |
| Smart Mix | "Made from…" picks the labelled batches that went in. The mix takes the earliest use-by and every allergen of its ingredients. Expired batches can't be picked. |
| Kitchen and Bar | Two workspaces with their own products and labels. Kitchen or Bar is asked once, the first time a phone is used; Milo remembers it, and a manager switches it from the menu under the venue name in the top bar. **Log in:** staff tap their name; managers also enter their 4-digit PIN. A manager can ask staff for a PIN too (**Settings → Team → Staff use a PIN**). Kitchen staff see Kitchen, bar staff see Bar. |
| History | The screen that was Today, renamed. A risk thermometer (low, medium, high) and four colour tiles (expired, use today, tomorrow, labelled today) that filter the list. Each expired label has a ✓ **Checked** button: it leaves the alert list, the thermometer and the badge on History, with Undo, a "Checked today" record (who and when) and a change-log entry. Tap any label to see it or reprint it; a reprint never changes the date. The morning brief card sits at the bottom. |
| Settings | Behind ⚙️ in the top bar. **Everyone:** who's logged in, with **Switch user**. The printer page (connect, test, the queue) opens from the printer button in the top bar. **Managers** (staff tap **Manager settings** and enter a manager PIN): products, categories, team, label settings, venue and language, starter menus, change log, about. Each opens its own page with Back and a small **Add** button in a header that stays put while the list scrolls. Products have search and a chip per category. A team member's saved PIN is never shown: a manager can only set a new one (**Change**). |
| Categories | Managers add, rename, recolour and remove categories for each workspace (**Add category** on Home, Settings → Categories, the pencil on a category, or "New category" in the product editor). Staff don't see these. A category can't be deleted while products are in it, and each workspace keeps at least one. |
| Photos | Optional product and staff photos, resized on the phone to about 25 KB and kept on the device. Emoji or initials are used without one. |
| Allergens | All 14 UK allergens, and each one must be explicitly answered for every product. |
| Printing | **Demo printer:** simulated, with paper-out, lid-open and Bluetooth-drop faults for demos: in the presenter panel on a laptop, or at the bottom of Settings → Printer for a manager on a phone (staff never see them). Settings → Printer shows the last label printed and when. **Zebra (Chrome desktop/Android):** real ZPL over Bluetooth LE. iPhone Safari has no Web Bluetooth, so real printing there needs the native app. |
| Print queue | One tap is one job (copies via `^PQ`). Jobs wait for paper or lid and resume on their own. A job that partly reached the printer is marked "check printer" and is never resent automatically. |
| Voice (Stage 2 preview) | Uses the browser's speech recognition where available (Chrome, Edge, Safari). Speak English or Turkish (the label still prints in English). The matching is our own: fuzzy, EN + TR numbers, nicknames, "opened"/"açıldı". Tap a phrase to demo without a microphone. Always confirms before printing. The "preview" badge shows only beside the presenter panel, not on phones. |
| Morning brief (Stage 4 preview) | Opens from its card at the bottom of History. Built only from the label log. Read-aloud uses the browser voice. |
| Help & support | WhatsApp, with the details filled in. Ask Milo and the team chat are parked. See "Help & support" above. |
| Data | Stays on the device (localStorage). Saves from earlier versions are upgraded in place (src/state/migrate.ts). Ask Milo sends the question and a venue snapshot to the AI service. |

## Demo logins

| Who | Role | PIN |
| --- | --- | --- |
| Selim Arslan | Manager (Kitchen + Bar) | 1234 |
| Chef Serdar | Kitchen | 1111 |
| Ayşe Kaya | Kitchen | 2222 |
| Mehmet Demir | Kitchen | 3333 |
| Lucy Turner | Kitchen | 4444 |
| Tom Walsh | Bar | 5555 |
| Elif Şahin | Bar | 6666 |
| Deniz Yıldız | Bar | 7777 |

Staff log in with a tap on their name; the PINs above are for when a manager turns on **Staff use a PIN**. Any manager's PIN unlocks the manager settings for staff. On a laptop, the presenter panel logs in as anyone with one click.

## Still to verify on real hardware

- Zebra BLE service and characteristic UUIDs and chunk size on a ZD411d (`src/printing/drivers/zebraBle.ts`).
- `~HQES` status parsing for paper-out and lid-open on that firmware.
- Darkness, print speed and media sensing for the client's actual label stock (`^MTD ^MNY` assume direct-thermal gap labels).
- Timing from tap to printed label on the real printer (the app shows it for Zebra jobs).

## Before showing to a wider audience

- Swap in a high-resolution logo: the current icons were generated from a 96 px image (`public/brand`, `public/icons`).
- Have a native speaker review the Turkish strings (`src/i18n/strings.ts`) and starter menus (`src/data/packs.ts`).
- Shelf lives and allergens in the starter menus are sample data. Every kitchen's manager confirms its own.

## Code map

```
src/domain/     pure logic: use-by, time zones, labels, allergens, open packs, voice parsing (+ tests)
src/printing/   label renderer (canvas → 1-bit bitmap), ZPL encoder (+ tests), printer drivers
src/state/      zustand stores: app data (persisted), UI, printer + print queue
src/data/       categories, starter menus, demo team and history
src/i18n/       English and Turkish strings
src/support/    Help & support: help guide, Ask Milo client and server code, venue snapshot, WhatsApp, simulated team chat (+ tests)
api/            Vercel function for Ask Milo (/api/assist)
src/ui/         screens, components, phone frame and presenter panel
```

The domain and printing layers have no React in them, so they carry over to the native app.
