# Ivanne & Lyca — Wedding Website

A React + Tailwind wedding website: hero, our story, schedule (boarding-pass style), gallery, RSVP form, and FAQ.

## Run it locally

```bash
npm install
npm run dev
```

Then open the local URL it prints (usually http://localhost:5173).

## Build for deployment

```bash
npm run build
```

This creates a `dist/` folder with static files you can upload anywhere (Netlify, Vercel, GitHub Pages, any static host).

## Where to edit things

All content lives in `src/App.jsx`:

- **Names / date / venue** — top of the `Hero` component and the footer
- **Our Story** — the `STORY` array near the top of the file
- **Schedule** — the `SCHEDULE` array (times, locations, icons)
- **Gallery photos** — the `GALLERY_COLORS` array (currently placeholder color blocks — replace with your own image URLs or imported photos)
- **FAQ** — the `FAQS` array
- **Colors/fonts** — the `FONT_STYLES` block at the top, and the Tailwind color classes (e.g. `#7C8B6F` sage, `#B08D57` gold) used throughout

## Guest list & unique QR codes / links

The RSVP section is **hidden from the public site** — it doesn't appear in the nav, the hero button, or anywhere else unless a visitor arrives via a valid guest link (or you're previewing it as the admin, see below). This keeps randoms from stumbling onto an open RSVP form.

Scroll to the bottom of the site and click **"Guest list manager (couple only)"** (or go to `yoursite.com/?admin=1`) to open the guest manager. There you can:

- Add an invitation with a label (e.g. "The Reyes Family") and the names of everyone included
- Get a unique RSVP link + QR code for that invitation — the guest's names and max pax are encoded right into the link, so no shared database is needed for it to work
- Copy the link, click **Open** to view that guest's personalized RSVP page yourself, or right-click-save the QR code to print on invitation cards
- Click **"Preview a blank RSVP form"** from the guest manager to see the generic (non-personalized) layout without needing a guest link

**By default** the guest list and RSVP replies are only saved in your own browser. To make them live in a real Google Sheet (recommended — works from any device, and replies are collected automatically), see **`SETUP.md`** for the step-by-step guide, and `google-apps-script.gs` for the backend code you'll paste into Google Apps Script.

When a guest opens their unique link (or scans the QR code), the RSVP section greets them by their party label and shows a checklist of just their names to select who's attending — capped at their allotted pax.

**Important limitation:** without connecting a Google Sheet (see `SETUP.md`), the guest list you create in the admin page is stored only in your own browser (`localStorage`) and won't sync across devices, and RSVP replies aren't collected anywhere centrally. Connecting a Sheet fixes both — it's the recommended setup.

## Adding your own photos

Drop image files into `src/assets/`, then import and use them like:

```jsx
import photo1 from "./assets/photo1.jpg";
// ...
<img src={photo1} alt="..." />
```

Or just point `<img src="...">` at a URL.
