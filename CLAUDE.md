# CLAUDE.md

## Project

Sound-Place: a generative piece that selects and layers pre-written string pieces based on live signals from Lisbon and Tbilisi. See `README.md` for the overview. The full design is in `docs/system-design.md`. The static mockup (`sound-place/sound-place-mockup.html`) is only in the untracked `Sound-Place Mockup and Design Doc.zip`.

## State of the repo

- Design phase plus a static frontend in `frontend/` (fixtures only). There is no backend, audio engine or tests yet.
- `.idea/` is untracked IDE config. Don't commit it.
- The zip is untracked. When reading it, extract to a scratch directory, not the repo root.

## Core design rules

- **The system never composes.** It only selects, layers and times pieces from the composer's library. Don't add generative note or melody creation.
- **The composer owns the library and the final say** on anything released. Piece labels (mood, density, register, tension) are the composer's taste. Don't invent or auto-assign them.
- **City-to-sound mappings** (traffic, light, wind, sound, weather → piece selection) are decided with the composer on the mapping page. Keep them as editable data, not hard-coded logic.
- **Two voices stay distinct.** Lisbon is warm amber, Tbilisi is cool teal, and the colours never blend. When the cities' times of day line up they share a key and answer each other.
- Listener "this feels like the city" taps feed learning and the Moments page.

## Planned pages

Main (two city panels, waveform, play and "feels like the city" buttons), Library, Mapping, Moments, About.

## Mockup conventions

`sound-place-mockup.html` is a single static file with inline CSS, no scripts.
- Fonts: Georgia serif for headings, `system-ui` sans for the rest. One typeface family per role, no flashy effects.
- Palette (dark theme): background `#0e0c0b`/`#1a1613`, text `#f4ead8`/`#efe6d6`, muted `#a29684`, Lisbon amber `#e39a4a`/`#e9b55f`, Tbilisi teal `#6fb3d2`.
- The waveform (amber left half, teal right half) is inline SVG with a `<title>` for accessibility.
- The site is dark only by decision (no light theme). Keep it keyboard-usable, and animate only on change.

## Frontend (`frontend/`)

Astro 7 + TypeScript (strict), static output, no UI framework. The only client JS is a small inline script in `index.astro` that simulates playback. Run all commands from `frontend/`.

- `npm run dev` starts the dev server at http://localhost:4321. Astro 7 detaches it into its own process, so use `astro dev stop`, `astro dev status` and `astro dev logs` to manage it.
- `npm run build` runs `astro check` and then `astro build`. `npm run check` runs only the type check.
- Deploy target is Cloudflare Workers with static assets (`wrangler.jsonc`, serving `dist/`; no Worker script or Astro adapter while the site is fully static). `npm run cf:dryrun` validates the config, `npm run cf:dev` serves the build locally, and `npm run deploy` publishes. Deploying needs a Cloudflare login (`npx wrangler login`) and is done by the user. Add an adapter only if server-side rendering is needed.
- Layout: `src/pages/index.astro` (the single page), `src/components/` (`CityPanel`, `Waveform`, `Credits`, `Faq`), `src/layouts/Base.astro`, `src/styles/global.css` (palette and font CSS variables), `public/images/` (city photos).
- All content comes from fixtures in `src/data/cities.ts` (typed `City`, `Conversation`, `Programme` and `FaqItem`, plus `captionFor`). Change the fixtures, not the components, to change what the page shows. This file is where live city signals plug in later.
- Keep the mockup's look: use the CSS variables, keep Lisbon amber and Tbilisi teal separate, and keep the photo credits (CC BY / CC BY-SA) visible in the footer (`Credits.astro`).
- Tone: sentence-case italic serif for labels and buttons, no small uppercase dashboard-style labels, no gauges or bars. City mood is shown in words, photographs and glowing piece tags.
- Playback is simulated: Listen moves through idle, loading, playing and paused (`data-state` on the root element). Each city has its own "This feels like <city>" button, disabled until playing, which shows a brief "Noted". Replace the simulation with the real audio player later.
- `conversation` in the fixtures picks the caption: `answering`, `sharing` or `apart`. Estimated data is shown as a quiet `note` on a city, never as an error.
- The "Questions" section (`Faq.astro`, native `<details>`) answers in plain language and is fed by the `faq` fixture. Keep answers consistent with `docs/system-design.md` (the system never composes, the composer has the final say) and keep the "Is this the real thing?" answer honest about the prototype state, updating it as the sound and data become real. `programme.meta` is the one-line "Every note is written by a composer." under the tagline.
- On narrow screens the Listen bar is sticky at the bottom. Layouts have been checked at 390px width via an iframe, not on a real device.
- Not yet built: Library, Mapping, Moments and About pages.

## Working style

- Plain, calm, concert-programme tone in copy. Avoid app-style jargon.
- The frontend stack is Astro + TypeScript. The backend stack is undecided: ask before choosing a language, framework or data sources (city data feeds, audio engine, sample library).
- Open decisions: live stream vs installation vs album, starting city, sampled vs recorded strings.
