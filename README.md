# Sound-Place

A piece of music that listens to two cities, Lisbon and Tbilisi, and plays your strings in response.

You write a collection of short string pieces: motifs, textures and gestures. The system reads what is happening in each city (light, weather, traffic, street sound) and chooses which of your pieces to play and how to layer them. It never composes its own material. Everything you hear is written by the composer.

The two cities also answer each other. When it is night in Tbilisi and dusk in Lisbon, the two voices share a key and call back and forth.

## Status

Design phase. The repo holds a design document, a static HTML mockup and an Astro frontend in `frontend/` that renders fixture data. There is no backend or audio yet.

| Path | What it is |
|---|---|
| [`docs/system-design.md`](docs/system-design.md) | System design: goals, C4 architecture, data model, phasing (source of truth) |
| `Sound-Place Mockup and Design Doc.zip` | Original archive with the design doc and `sound-place/sound-place-mockup.html`, a static single-page mockup with no scripts (untracked) |

To view the mockup, unzip the archive and open `sound-place-mockup.html` in a browser.

## Planned product

**Main page.** A calm page that feels like a concert programme.
- Two city panels side by side: name, local time, bars for light, traffic, wind and sound, and tags for the pieces currently playing (playing ones glow).
- Two flowing lines, one per city, weaving together, with a caption naming the shared key and who is answering whom.
- A play button and a "this feels like the city" button. Listener taps are used to learn what each city should sound like.

**Other pages.**
- **Library:** add short pieces and label them by mood, density, register and tension.
- **Mapping:** decide what each city signal does (for example, busy traffic means more movement, low light means a darker register).
- **Moments:** moments listeners marked as right. The best can become album tracks.
- **About:** the idea and credits.

**Look and feel.** Quiet, warm, simple. Lisbon is warm amber and Tbilisi is cool teal, and the colours never mix. Motion only when something changes. Works in light and dark mode and without a mouse.

## Timeline

| When | Goal |
|---|---|
| Weeks 1-3 | One city, about 30 pieces, a listenable demo of around ten minutes |
| Weeks 4-8 | Second city, the conversation between cities, full library |
| Weeks 9-12 | Learning from listener taps, public stream, short EP |

## Open questions

- Should the first release be a live stream, an installation or an album?
- Which city comes first?
- Sampled strings first, with a real ensemble recorded only for the final release.
- Repetition risk: aim for many short pieces of varied length.
