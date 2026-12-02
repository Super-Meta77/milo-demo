# Milo · smart kitchen labels (interactive prototype)

A production-quality web prototype of the Milo prep-label app. It runs in any modern browser,
looks and behaves like the phone app, installs to the home screen (PWA), and prints real labels
to a Zebra Bluetooth printer from Chrome.

## Run

```bash
npm install
npm run dev        # http://localhost:5173, also on your LAN for phones
npm test           # domain + ZPL unit tests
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
| Labels | Real. Rendered at 203 dpi (8 dots/mm) in 1-bit black and white, exactly what the printer receives. 40×30, 40×40 and 50×40 mm. |
| Use-by dates | Real. Europe/London kitchen time, calendar days across clock changes, "end of day" option. A reprint never changes the use-by. Expired labels can't be reprinted. |
| Allergens | All 14 UK allergens, and each one must be explicitly answered for every product. |
| Printing | **Demo printer:** simulated, with paper-out, lid-open and Bluetooth-drop faults for demos. **Zebra (Chrome desktop/Android):** real ZPL over Bluetooth LE. iPhone Safari has no Web Bluetooth, so real printing there needs the native app. |
| Print queue | One tap is one job (copies via `^PQ`). Jobs wait for paper or lid and resume on their own. A job that partly reached the printer is marked "check printer" and is never resent automatically. |
| Voice (Stage 2 preview) | Uses the browser's speech recognition where available (Chrome, Edge, Safari). The matching is our own: fuzzy, EN + TR numbers, nicknames. Tap a phrase to demo without a microphone. Always confirms before printing. |
| Morning brief (Stage 4 preview) | Built only from the label log. Read-aloud uses the browser voice. |
| Data | Stays on the device (localStorage). Manager PIN for the demo: **1234**. |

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
