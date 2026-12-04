# Milo · smart kitchen labels (interactive prototype)

A production-quality web prototype of the Milo prep-label app. It runs in any modern browser,
looks and behaves like the phone app, installs to the home screen (PWA), and prints real labels
to a Zebra Bluetooth printer from Chrome.

## Run

```bash
npm install
npm run dev        # http://localhost:5173, also on your LAN for phones
npm test           # domain, label-fit, migration and ZPL unit tests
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

## What's real and what's simulated

| Area | In this prototype |
| --- | --- |
| Labels | Real. Rendered at 203 dpi (8 dots/mm) in 1-bit black and white, exactly what the printer receives. 40×30 (standard), 30×30, 30×25 and 50×50 mm. Always printed in English, whatever language the team uses. Big use-by weekday block. If the allergens would be cut off on the chosen size, printing is blocked and Milo offers the smallest size they fit on. |
| Use-by dates | Real. Europe/London kitchen time, calendar days, weeks and months across clock changes (31 Jan + 1 month = 28 Feb), "end of day" option. A reprint never changes the use-by. Expired labels can't be reprinted. |
| Dry store | Opened packs, tins and jars: shelf life once opened in weeks or months, labelled OPENED, Best before or Use by per product, kept chilled or ambient. An optional date from the pack counts when it is earlier. |
| Smart Mix | "Made from…" picks the labelled batches that went in. The mix takes the earliest use-by and every allergen of its ingredients. Expired batches can't be picked. |
| Kitchen and Bar | Two workspaces with their own products, labels and theme (Kitchen light sage, Bar dark copper). Staff log in with their name and a 4-digit PIN; kitchen staff see Kitchen, bar staff see Bar, managers see both and can switch. |
| Today | A risk thermometer (low, medium, high) and four colour tiles (expired, use today, tomorrow, labelled today) that filter the list. |
| Photos | Optional product and staff photos, resized on the phone to about 25 KB and kept on the device. Emoji or initials are used without one. |
| Allergens | All 14 UK allergens, and each one must be explicitly answered for every product. |
| Printing | **Demo printer:** simulated, with paper-out, lid-open and Bluetooth-drop faults for demos. **Zebra (Chrome desktop/Android):** real ZPL over Bluetooth LE. iPhone Safari has no Web Bluetooth, so real printing there needs the native app. |
| Print queue | One tap is one job (copies via `^PQ`). Jobs wait for paper or lid and resume on their own. A job that partly reached the printer is marked "check printer" and is never resent automatically. |
| Voice (Stage 2 preview) | Uses the browser's speech recognition where available (Chrome, Edge, Safari). Speak English or Turkish (the label still prints in English). The matching is our own: fuzzy, EN + TR numbers, nicknames, "opened"/"açıldı". Tap a phrase to demo without a microphone. Always confirms before printing. |
| Morning brief (Stage 4 preview) | Built only from the label log. Read-aloud uses the browser voice. |
| Data | Stays on the device (localStorage). Saves from the first version are upgraded in place (src/state/migrate.ts). |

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

Any manager's PIN unlocks Manage for kitchen or bar staff. On a laptop, the presenter panel logs in as anyone with one click.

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
src/domain/     pure logic: use-by, time zones, labels, allergens, voice parsing (+ tests)
src/printing/   label renderer (canvas → 1-bit bitmap), ZPL encoder (+ tests), printer drivers
src/state/      zustand stores: app data (persisted), UI, printer + print queue
src/data/       categories, starter menus, demo team and history
src/i18n/       English and Turkish strings
src/ui/         screens, components, phone frame and presenter panel
```

The domain and printing layers have no React in them, so they carry over to the native app.
