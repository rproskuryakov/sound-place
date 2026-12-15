# Sound-Place: System Design

Status: **draft v0.1**. This document replaces the earlier product-level design doc (the idea, pages and timeline), which is still available in git history (commit `278cbf9`) and in the original zip. It describes how Sound-Place is built, using the four C4 levels (Context, Containers, Components, Code).

Items marked **(proposed)** are my suggestions. Items marked **(open)** need a decision from the team. The backend stack is not decided yet, so TypeScript is used in the code-level sketches only because the frontend already uses it.

Diagrams are Mermaid and render on GitHub.

## 1. Goals and constraints

From the original product brief:

- **The system never composes.** It only selects, layers and times pieces written by the composer. Every sound a listener hears comes from the composer's library.
- **The composer has the final say.** Piece labels (mood, density, register, tension) and the city-to-sound mappings are authored by the composer, not inferred.
- **Two voices.** Lisbon and Tbilisi are separate voices. When their times of day line up they share a key and answer each other.
- **Listeners teach the system.** "This feels like the city" taps feed learning and the Moments collection.
- **Calm and accessible UI.** Movement only on change, light and dark mode, keyboard usable.

Quality goals, in priority order:

1. Continuous playback that never goes silent, even when a data source fails.
2. Musical coherence: transitions between pieces and keys must not clash.
3. Everything the composer tunes (labels, mappings) is data, editable without a deploy.
4. Cheap to run for the first demo (one city, about 30 pieces, about ten minutes of music).

Non-goals for v1: generating new music, user accounts, a mobile app.

## 2. Level 1: System context

Who uses Sound-Place and which outside systems it depends on.

```mermaid
flowchart TB
    listener["Listener<br/>(person)<br/>Plays the stream and taps<br/>'This feels like the city'"]
    composer["Composer<br/>(person)<br/>Writes and labels pieces,<br/>tunes mappings, approves releases"]

    sp["Sound-Place<br/>(software system)<br/>Chooses and layers the composer's<br/>pieces from live city signals"]

    weather["Weather API<br/>(external)<br/>Wind, temperature, cloud, precipitation"]
    sun["Sun and daylight source<br/>(external)<br/>Sunrise, sunset, light level"]
    traffic["Traffic data source<br/>(external)<br/>Congestion for each city"]
    street["Street sound source<br/>(external, open)<br/>Loudness of the city right now"]

    listener -->|"Listens, sends feedback<br/>HTTPS"| sp
    composer -->|"Manages library and mappings<br/>HTTPS"| sp
    sp -->|"Polls"| weather
    sp -->|"Computes locally or polls"| sun
    sp -->|"Polls"| traffic
    sp -->|"Polls or analyses"| street
```

Notes:

- Sound-Place has two kinds of user: listeners (anonymous) and the composer (authenticated).
- Provider research (December 2026) is summarised in [section 10](#10-data-provider-research). Short version: light and weather are solved, traffic is likely fine for Lisbon but unconfirmed for Tbilisi, and street sound has no usable source.
- **(open)** Street sound: the design must work without it (see section 6). Proposed: derive the `sound` signal from traffic, time of day and weather unless the composer wants field recordings.

## 3. Level 2: Containers

The deployable and runnable pieces inside Sound-Place.

```mermaid
flowchart TB
    listener["Listener"]
    composer["Composer"]

    subgraph sp["Sound-Place"]
        web["Web frontend<br/>[Astro + TypeScript, static]<br/>Programme page, Library,<br/>Mapping, Moments, About"]
        player["Audio player<br/>[TypeScript, runs in the browser]<br/>Schedules and mixes samples<br/>according to the current score"]
        api["API<br/>[backend, stack open]<br/>Serves the current score,<br/>library, mappings, feedback"]
        engine["Selection engine<br/>[backend worker]<br/>Turns city signals into a score:<br/>which pieces, which layers, which key"]
        ingest["Signal ingestor<br/>[backend worker]<br/>Polls external sources,<br/>normalises to 0..1 signals"]
        db[("Database<br/>[Postgres, proposed]<br/>Pieces, labels, mappings,<br/>signals, feedback, moments")]
        store[("Sample storage<br/>[object storage + CDN]<br/>Audio files for each piece")]
    end

    ext["External data sources<br/>(weather, sun, traffic, street sound)"]

    listener --> web
    composer --> web
    web --> player
    web -->|"JSON over HTTPS"| api
    player -->|"Fetch audio"| store
    player -->|"Poll or subscribe for score"| api
    api --> db
    engine --> db
    ingest --> db
    ingest --> ext
    engine -->|"Publishes current score"| api
```

| Container | Responsibility | Technology |
|---|---|---|
| Web frontend | Pages and UI. Already started in `frontend/` as static Astro with fixture data. | Astro 7, TypeScript (built) |
| Audio player | Decodes samples, schedules them on a shared clock, crossfades, mixes layers. All audio is rendered in the browser. | Web Audio API, optionally Tone.js **(proposed)** |
| API | Read endpoints for the score and public data, write endpoints for feedback and for composer tools. Authenticates the composer. | **(open)**; TypeScript on Node is the least friction **(proposed)** |
| Signal ingestor | Polls each source on its own schedule, normalises and stores readings, falls back when a source fails. | Scheduled worker in the API's language |
| Selection engine | Applies the composer's mappings to current signals and the library to produce a score for each city. | Worker in the API's language |
| Database | Source of truth for all structured data. | Postgres **(proposed)** |
| Sample storage | Audio files, served through a CDN. | Cloudflare R2 behind a custom domain (see section 11) |

### Key decisions

1. **Audio is rendered in the browser, not on a server.** The server sends a small score (a list of piece ids, start offsets, gains, key), and each listener's browser fetches the samples and plays them. This keeps server cost low and avoids streaming infrastructure for the demo. Trade-off: listeners are not perfectly in sync with each other. For a calm ambient piece this is acceptable; a shared server clock (below) keeps them close.
2. **The score is the contract** between the engine and the player. It is plain JSON (section 5) and fully describes what should be playing, so the engine and the player can be developed and tested separately.
3. **The composer's choices are data.** Labels and mappings live in the database and are edited through the Library and Mapping pages. The engine reads them at runtime.
4. **Static frontend plus API.** The Astro site stays static. Dynamic data is fetched client-side, which keeps hosting simple.
5. **Shared clock.** The score includes a server timestamp and an epoch so every player computes the same position in the piece, even when joining late **(proposed)**.
6. **Public stream later.** A server-rendered stream (for example a headless player that publishes to an Icecast or HLS endpoint) is deferred to weeks 9 to 12 and would be a new container that reuses the same score.

## 4. Level 3: Components

### 4.1 Selection engine

The core of the system and where the "never composes" rule is enforced.

```mermaid
flowchart LR
    signals[("Signals<br/>(latest readings)")]
    lib[("Library<br/>(pieces + labels)")]
    maps[("Mappings<br/>(rules)")]
    fb[("Feedback<br/>(taps)")]

    subgraph engine["Selection engine"]
        profile["Mood profiler<br/>Signals to a target profile:<br/>mood, density, register, tension"]
        selector["Piece selector<br/>Ranks library pieces<br/>against the target"]
        layerer["Layer planner<br/>Chooses simultaneous layers,<br/>start times, gains"]
        conv["Conversation planner<br/>Finds shared key, assigns<br/>call and response between cities"]
        weights["Feedback weighting<br/>Adjusts ranking from taps"]
        scorer["Score builder<br/>Assembles and validates<br/>the score"]
    end

    out["Current score<br/>(to API)"]

    signals --> profile
    maps --> profile
    profile --> selector
    lib --> selector
    fb --> weights
    weights --> selector
    selector --> layerer
    layerer --> conv
    conv --> scorer
    scorer --> out
```

| Component | Responsibility |
|---|---|
| Mood profiler | Applies the composer's mapping rules to the latest signals and produces a target profile for each city (for example, busy traffic raises density, low light lowers register). Pure function of signals and mappings. |
| Piece selector | Scores each library piece by how close its labels are to the target profile, filters by what is currently playing, and avoids recent repeats. Only pieces from the library can be returned. |
| Layer planner | Picks how many layers to run (driven by density), which pieces fill them, start offsets and gains. Respects each piece's length so pieces end musically. |
| Conversation planner | Compares the two cities' times of day. When they overlap enough, it picks a shared key and assigns who calls and who answers, producing the caption such as "Lisbon is answering Tbilisi". Otherwise each city plays in its own key. |
| Feedback weighting | Converts "this feels like the city" taps into small, bounded adjustments to which pieces and profiles are preferred for a city. The composer can reset or override any weight. |
| Score builder | Assembles the final score, validates it (see invariants in section 6), and publishes it. |

### 4.2 API

```mermaid
flowchart LR
    subgraph api["API"]
        scoreep["Score endpoint<br/>GET current score"]
        publicep["Public endpoints<br/>city state, moments"]
        fbep["Feedback endpoint<br/>POST tap"]
        authoring["Authoring endpoints<br/>library, labels, mappings, uploads"]
        auth["Composer auth"]
        rate["Rate limiting"]
    end

    web["Web frontend"] --> scoreep
    web --> publicep
    web --> fbep
    web --> authoring
    authoring --> auth
    fbep --> rate
    api --> db[("Database")]
    authoring --> store[("Sample storage")]
```

### 4.3 Signal ingestor

```mermaid
flowchart LR
    sched["Scheduler"]
    subgraph adapters["Source adapters (one per source)"]
        w["Weather adapter"]
        s["Sun adapter<br/>(computed locally)"]
        t["Traffic adapter"]
        st["Street sound adapter"]
    end
    norm["Normaliser<br/>Maps raw values to 0..1"]
    fall["Fallback policy<br/>Last good value, then default"]
    db[("Signals store")]

    sched --> w & s & t & st
    w & s & t & st --> norm
    norm --> fall
    fall --> db
```

Each adapter implements one interface (see Level 4), so adding or replacing a data source does not touch the engine.

### 4.4 Web frontend and audio player

```mermaid
flowchart LR
    subgraph web["Web frontend (Astro)"]
        pages["Pages<br/>Programme, Library,<br/>Mapping, Moments, About"]
        cp["CityPanel / Weave<br/>(built, fixture data)"]
        client["API client<br/>Typed fetch wrappers"]
        state["Playback state<br/>Playing / paused, current score"]
    end
    subgraph player["Audio player"]
        loader["Sample loader<br/>Fetch, decode, cache"]
        sched["Scheduler<br/>Shared clock, lookahead"]
        mixer["Mixer<br/>Layers, gain, crossfade"]
    end

    pages --> cp
    pages --> client
    client --> state
    state --> sched
    loader --> sched
    sched --> mixer
    mixer --> out["Audio output"]
```

The frontend already implements `CityPanel`, `Weave` and the programme page against the fixture file `frontend/src/data/cities.ts`. The `City` and `Programme` types there are the seed of the API response types.

## 5. Data model

```mermaid
erDiagram
    CITY ||--o{ SIGNAL_READING : has
    CITY ||--o{ MAPPING_RULE : "has rules"
    CITY ||--o{ FEEDBACK : receives
    PIECE ||--o{ FEEDBACK : "playing when"
    PIECE ||--|| SAMPLE_ASSET : "audio"
    PIECE {
        uuid id
        string title
        int duration_ms
        string key
        int mood
        int density
        int register
        int tension
    }
    MAPPING_RULE {
        uuid id
        string signal
        string target_dimension
        string curve
        float weight
    }
    SIGNAL_READING {
        string signal
        float value
        timestamp observed_at
        string source
        bool is_fallback
    }
    FEEDBACK {
        uuid id
        timestamp at
        json score_snapshot
    }
    MOMENT {
        uuid id
        json score_snapshot
        int tap_count
        bool approved
    }
    FEEDBACK }o--|| MOMENT : "grouped into"
```

Score (the contract between engine and player), simplified:

```json
{
  "version": 1,
  "issuedAt": "2026-12-15T19:42:00Z",
  "epoch": "2026-12-15T00:00:00Z",
  "key": "D minor",
  "caption": "Lisbon is answering Tbilisi",
  "cities": {
    "lisbon": {
      "role": "answer",
      "layers": [
        { "pieceId": "p_014", "startMs": 0, "gain": 0.8 },
        { "pieceId": "p_022", "startMs": 4000, "gain": 0.5 }
      ]
    },
    "tbilisi": { "role": "call", "layers": [] }
  }
}
```

Feedback stores a snapshot of the score at tap time, so a Moment is exactly reproducible and the composer can review and approve it for release.

## 6. Cross-cutting concerns

**Score invariants** (enforced by the score builder and tested):

- Every `pieceId` exists in the library and has audio.
- No layer outside the library, no generated material.
- Layers that share a key are compatible with it.
- Layer count never exceeds a configured maximum.
- A score always has at least one layer, so playback is never silent.

**Resilience.**

- Source failure: use the last good reading, then a per-city default profile (for example time of day only). Mark the reading `is_fallback` and show nothing alarming in the UI.
- API failure: the player keeps playing the last score and loops within it, then retries quietly.
- Missing street sound data is expected and handled the same way.

**Security and privacy.**

- Composer endpoints require authentication. Listener endpoints are anonymous.
- Feedback is anonymous and rate limited per client. No personal data is stored. **(open)** If analytics are added, keep them cookieless.
- Secrets (data source keys) live in environment variables and are never committed. The root `.gitignore` already excludes `.env*`.

**Accessibility.** Playback controls are real buttons and keyboard usable. Visual change only on score change. Respect `prefers-reduced-motion`, as the frontend already does for the pulsing dot.

**Observability.** Structured logs, a health endpoint, and a simple dashboard of source freshness and the current score. Enough to know when a source is stale.

**Testing.**

- Mood profiler, selector and layer planner are pure functions: unit tested with fixed signals and a small test library.
- Score invariants as property tests.
- Player tested against recorded score files, with no live backend.
- Fixture mode in the frontend is kept, so the UI can be developed without a backend.

**Licensing.** City photos are CC BY or CC BY-SA and credited on the page. Audio is entirely the composer's own.

## 7. Level 4: Code

The central types and interfaces of the selection engine and signal ingestor. Names are proposals, written as TypeScript sketches.

```mermaid
classDiagram
    class SignalAdapter {
        <<interface>>
        +id: SignalId
        +cityId: CityId
        +read() Promise~RawReading~
    }
    class Normaliser {
        +normalise(raw: RawReading) Reading
    }
    class Reading {
        +signal: SignalId
        +value: number
        +observedAt: Date
        +isFallback: boolean
    }
    class MappingRule {
        +signal: SignalId
        +dimension: Dimension
        +curve: Curve
        +weight: number
    }
    class Profile {
        +mood: number
        +density: number
        +register: number
        +tension: number
    }
    class Piece {
        +id: string
        +durationMs: number
        +key: Key
        +labels: Profile
    }
    class MoodProfiler {
        +profile(readings: Reading[], rules: MappingRule[]) Profile
    }
    class PieceSelector {
        +rank(target: Profile, library: Piece[], recent: string[]) Piece[]
    }
    class LayerPlanner {
        +plan(ranked: Piece[], target: Profile) Layer[]
    }
    class ConversationPlanner {
        +plan(a: CityPlan, b: CityPlan, now: Date) Conversation
    }
    class Layer {
        +pieceId: string
        +startMs: number
        +gain: number
    }
    class Score {
        +version: number
        +issuedAt: Date
        +key: Key
        +caption: string
        +cities: Record~CityId, CityScore~
    }
    class ScoreBuilder {
        +build(plans: CityPlan[], conv: Conversation) Score
        +validate(score: Score, library: Piece[]) void
    }

    SignalAdapter --> Normaliser : raw reading
    Normaliser --> Reading
    Reading --> MoodProfiler
    MappingRule --> MoodProfiler
    MoodProfiler --> Profile
    Profile --> PieceSelector
    Piece --> PieceSelector
    PieceSelector --> LayerPlanner
    LayerPlanner --> Layer
    Layer --> ConversationPlanner
    ConversationPlanner --> ScoreBuilder
    ScoreBuilder --> Score
```

Interface sketches:

```ts
type CityId = 'lisbon' | 'tbilisi';
type SignalId = 'light' | 'traffic' | 'wind' | 'sound';

interface SignalAdapter {
  readonly id: SignalId;
  readonly cityId: CityId;
  read(): Promise<RawReading>; // may throw; the fallback policy handles it
}

interface Profile { mood: number; density: number; register: number; tension: number } // each 0..1

// Pure, deterministic, no I/O. Same inputs always give the same output.
function profile(readings: Reading[], rules: MappingRule[]): Profile;
function rank(target: Profile, library: Piece[], recent: string[]): Piece[];
function plan(ranked: Piece[], target: Profile, maxLayers: number): Layer[];

// Throws if any invariant from section 6 is broken. Never returns a partial score.
function validate(score: Score, library: Piece[]): void;
```

The pipeline from signals to score is a chain of pure functions. Only the adapters, the stores and the publish step touch the outside world, which keeps the musical logic easy to test and to tune with the composer.

## 8. Phasing (matches the timeline)

| Phase | Build |
|---|---|
| Weeks 1 to 3 | One city. Library table and a script to load about 30 labelled pieces. Ingestor with weather and sun. Selection engine without conversation. Browser player. Demo of about ten minutes. |
| Weeks 4 to 8 | Second city. Conversation planner. Library and Mapping pages with composer auth. Traffic and street sound adapters. |
| Weeks 9 to 12 | Feedback endpoint, weighting and Moments page. Public stream container. EP selection from approved Moments. |

## 9. Open questions

1. Backend language and host. TypeScript on Node would share types with the frontend.
2. Data providers: weather and light are chosen (section 10). Still open: confirm TomTom traffic coverage for Tbilisi, choose a street-sound approach, and decide whether the project is commercial (affects Open-Meteo licensing).
3. In-browser audio only, or also a server-rendered stream for the first public release? This depends on the answer to "live stream, installation or album" in the design doc.
4. Listener sync: is loose sync enough, or does the installation case need tight sync?
5. How much should listener feedback move the mappings, and who approves changes? Proposed: feedback only changes ranking weights, and the composer approves any change to the mapping rules.
6. Sampled string library to use, and how piece audio is recorded and exported (loudness, loop points). The delivery formats are proposed in section 11, subject to a Safari check.
7. Confirm R2's current pricing and free tier, and which formats Safari decodes without gaps (section 11).

## 10. Data provider research

Findings from a web search in December 2026. These come from search-result summaries and have **not been tested with real API calls**. Verify prices, limits and coverage on the official pages before committing.

| Signal | Candidate | Free allowance and terms | Status |
|---|---|---|---|
| Light | Computed locally (for example the `suncalc` library) from coordinates and time | No service, no limits | **Chosen (proposed)** |
| Weather | [Open-Meteo](https://open-meteo.com/en/terms) | No API key. Under 10,000 calls a day, 5,000 an hour and 600 a minute. CC BY 4.0 attribution required. **Free API is for non-commercial use only**; commercial use needs a [paid plan](https://open-meteo.com/en/pricing) (prices not verified). | **Chosen (proposed)** for the prototype |
| Traffic | [TomTom Flow Segment Data](https://docs.tomtom.com/pricing) | Listed as 200K free requests a month; a FAQ states a different daily figure, so confirm. Data updates every minute. Returns 429 above limits. | Candidate. Lisbon likely fine, **Tbilisi coverage unconfirmed** |
| Traffic | [HERE Traffic](https://developers.here.com/plans) | 5,000 free transactions a month, then about €2.20 per 1,000. Too small for continuous polling. | Fallback candidate only |
| Street sound | None found | A live audio stream or noise API for either city was not found. [Soundcities](https://www.soundcities.com/projects.php) holds recordings, not live feeds. The [Sound of the City API](https://www.programmableweb.com/api/sound-city) is deactivated. Radio Aporee and Locus Sonus were not reached by the search. | **No source** |

### Traffic coverage risk

A third-party table lists Georgia as [fixed speeds only](https://developers.arcgis.com/rest/routing/network-coverage/), which would mean no live flow in Tbilisi. TomTom's [Traffic API market coverage page](https://developer.tomtom.com/online-traffic/market-coverage) did not show Georgia in the excerpts found, and nothing confirmed Portugal either. Next step: read that page and make one Flow Segment Data call near central Tbilisi and one near central Lisbon.

Traffic is sampled at a few road points per city, so the engine needs a configured list of sample points for each city. This list belongs in the data (mappings and city config), not in code.

### Decisions this implies

1. **Light:** compute locally. No adapter network calls, no failure mode.
2. **Weather:** Open-Meteo for the prototype. Revisit the licence before any monetised release (public stream, EP).
3. **Traffic:** TomTom if it covers both cities. If Tbilisi has no live flow, use a time-of-day traffic profile for Tbilisi and mark those readings `is_fallback`, as section 6 already provides.
4. **Street sound:** do not depend on a feed. Proposed: derive `sound` from traffic, time of day and weather. Alternative: the composer supplies field recordings that map to this signal. If real audio is wanted, search specifically for Radio Aporee, Locus Sonus and municipal noise-monitoring data.
5. **Polling budget:** two cities polled every 5 minutes is about 580 weather calls a day. Traffic is about 290 calls a day per sample point, so 3 points in each city is roughly 1,700 calls a day (about 52K a month). Both fit inside the free limits above, but the HERE free tier would not cover traffic.

## 11. Sample storage and delivery

Status: **decided (proposed to the team): Cloudflare R2 behind a custom domain.** The site already runs on Cloudflare Workers, so this adds no second provider.

### Decision

Audio files for the library are stored in a Cloudflare R2 bucket and served to the browser player through a custom domain (for example `samples.<domain>`), so they are cached at Cloudflare's edge.

Reasons:

- R2 is S3-compatible, so the composer can upload with ordinary tools and the Library page can later upload through the API.
- R2 has no egress fees, as far as I know, which matters because every listener downloads every piece. **(open)** Confirm current pricing and the free tier before relying on this.
- It binds to a Worker, so the backend can read and write samples without extra credentials.
- It matches the earlier proposal of an S3-compatible bucket with a CDN, so the container diagram does not change.

### Configuration rules

1. **Custom domain, not `r2.dev`.** The public `r2.dev` address is meant for testing and is rate limited. Production traffic goes through the custom domain to get full CDN caching.
2. **CORS.** The player fetches files with `fetch` and decodes them with the Web Audio API. If samples are on a different origin from the site, the bucket needs a CORS rule allowing the site's origin.
3. **Immutable, hashed filenames.** Name files by content hash, for example `p_014.3f9a1c.opus`, and serve them with `Cache-Control: public, max-age=31536000, immutable`. Replacing a piece creates a new filename, so no listener hears a stale file. The library table maps each piece id to its current filename, and the score refers to pieces by id.
4. **Fixed loudness at export.** Export every piece at the same target loudness so layers sit at comparable volume.

### Formats **(proposed)**

- Pieces are short, so the player downloads and decodes each whole file instead of streaming. This also gives sample-accurate scheduling for layering.
- Loops and joins need gapless playback. MP3 and AAC add silence at the start and end, which breaks gapless loops. Opus in an Ogg container avoids this.
- Proposed delivery: Opus as the primary format, with an AAC fallback for browsers that cannot decode it. The player picks the first format the browser supports. **(open)** Verify Safari's Opus support and gapless behaviour before committing.

### Options considered

| Option | Verdict |
|---|---|
| Samples in the repo, served as Worker static assets | Fine for the first ten-minute demo (about 30 short files), but it bloats git history permanently and the composer would have to commit to change a piece. Move to R2 as soon as the library changes. |
| A bucket from another provider behind Cloudflare | Adds a second account and bill for no benefit. |
| A server-rendered continuous stream | A different container, planned for weeks 9 to 12 (see key decision 6). It does not replace piece storage. |

### Not done yet

- No bucket exists and `frontend/wrangler.jsonc` has no R2 binding. The site is assets-only today. A binding needs a Worker script, so it waits for the backend work.
