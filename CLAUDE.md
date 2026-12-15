# CLAUDE.md

## Project

Sound-Place: a generative piece that selects and layers pre-written string pieces based on live signals from Lisbon and Tbilisi. See `README.md` for the overview. The full design is in `docs/system-design.md`. The static mockup (`sound-place/sound-place-mockup.html`) is only in the untracked `Sound-Place Mockup and Design Doc.zip`.

## State of the repo

- Design phase only. No implementation, build system, tests or dependencies exist.
- `main.py` is an unmodified PyCharm template. Replace or delete it once real code exists.
- `.idea/` is untracked IDE config. Don't commit it.
- The zip is untracked. When reading it, extract to a scratch directory, not the repo root.

## Core design rules

- **The system never composes.** It only selects, layers and times pieces from the composer's library. Don't add generative note or melody creation.
- **The composer owns the library and the final say** on anything released. Piece labels (mood, density, register, tension) are the composer's taste. Don't invent or auto-assign them.
- **City-to-sound mappings** (traffic, light, wind, sound, weather → piece selection) are decided with the composer on the mapping page. Keep them as editable data, not hard-coded logic.
- **Two voices stay distinct.** Lisbon is warm amber, Tbilisi is cool teal, and the colours never blend. When the cities' times of day line up they share a key and answer each other.
- Listener "this feels like the city" taps feed learning and the Moments page.

## Planned pages

Main (two city panels, weaving lines, play and "feels like the city" buttons), Library, Mapping, Moments, About.

## Mockup conventions

`sound-place-mockup.html` is a single static file with inline CSS, no scripts.
- Fonts: Georgia serif for headings, `system-ui` sans for the rest. One typeface family per role, no flashy effects.
- Palette (dark theme): background `#0e0c0b`/`#1a1613`, text `#f4ead8`/`#efe6d6`, muted `#a29684`, Lisbon amber `#e39a4a`/`#e9b55f`, Tbilisi teal `#6fb3d2`.
- The weaving-lines diagram is inline SVG with a `<title>` for accessibility.
- UI must be readable in light and dark mode and keyboard-usable. Animate only on change.

## Working style

- Plain, calm, concert-programme tone in copy. Avoid app-style jargon.
- The stack is undecided. Ask before choosing a language, framework or data sources (city data feeds, audio engine, sample library).
- Open decisions: live stream vs installation vs album, starting city, sampled vs recorded strings.
