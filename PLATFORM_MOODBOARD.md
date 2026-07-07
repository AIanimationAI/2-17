# 2.17 Platform Moodboard

## Verdict

Current site problem: it feels like a styled prototype, not a destination.

Target feeling:

> A cinematic night archive where the user comes to generate, find, listen to, and keep unsettling stories.

The platform should feel closer to a premium horror streaming/archive desk than a normal web app.

## Reference DNA

### A24

Use for: cinematic taste, weird cultural confidence, sparse labels, objects that feel collectible.

Notes:

- A24 mixes films, trailers, podcasts, shop, membership, and notes into one taste-driven ecosystem.
- The site leans on strong media tiles and minimal metadata rather than overexplaining.
- Good lesson for 2.17: make each story feel like a released object, not a database row.

Source: https://a24films.com/

### MUBI

Use for: curated platform logic.

Notes:

- MUBI positions itself around curated cinema and a strong editorial layer.
- Their copy is simple and declarative: “Curated by film lovers. By hand.”
- Good lesson for 2.17: every screen should feel curated, not generated at random.

Source: https://mubi.com/

### Criterion Channel

Use for: dramatic hero sections, film-library confidence, cinematic browsing.

Notes:

- Criterion uses spotlight-style screens, big cinematic statements, and strong archive/search pathways.
- Good lesson for 2.17: the home page needs a real feature story / listening ritual, not three equal boring cards.

Source: https://www.criterionchannel.com/

### Are.na

Use for: archival blocks, research collections, source gathering.

Notes:

- Are.na organizes material into blocks and channels.
- Good lesson for 2.17: “Find Online” should feel like collecting evidence into a story board.

Source: https://www.are.na/

## Final Visual Direction

Name:

**2.17 — Night Archive**

Core look:

- black / white / graphite only;
- fog photography;
- deep dark reader;
- cinematic story posters;
- archive cards;
- minimal controls;
- premium editorial typography;
- one strong feature at a time.

Do not use:

- beige;
- red neon;
- gothic ornament;
- dashboard cards everywhere;
- generic app gradients;
- cute icons;
- “AI SaaS” look.

## Page Concepts

### Home

Replace the current generic hero with:

- full-width cinematic feature background;
- one featured night story;
- one primary action: `Begin the Night`;
- smaller secondary actions: `Generate`, `Find Sources`, `Library`;
- bottom strip: `Tonight’s tone`, `Voice`, `Length`, `Source mode`.

Mood: like opening a streaming platform at 2:17.

### Generate

Should feel like a ritual desk, not a form.

Layout:

- left: compact prompt controls;
- center: “Night Engine” preview;
- right: narration / voice panel.

Important controls:

- plot;
- characters;
- setting;
- tone;
- ending;
- length;
- language;
- narration voice;
- “Generate story + voice”.

### Find Online

Should feel like an investigation board.

Layout:

- search at top;
- source cards as evidence;
- each source card has `source`, `angle`, `warnings`, `turn into story`;
- sources must keep links visible.

Mood: fog archive, quiet case database, no news ticker.

### Library

Should feel like a personal horror streaming shelf.

Layout:

- dark graphite;
- story rows with poster thumbnails;
- tags: generated / source-based / narrated / unread;
- audio availability marker.

### Reader

The reader is the main premium moment.

Layout:

- dark cinematic reading panel;
- big serif title;
- high contrast text;
- audio player visible but calm;
- page progress;
- no clutter.

Feeling: user is listening in bed with the room dark.

## Components Needed

- `FeatureStoryHero`
- `NightEnginePanel`
- `SourceEvidenceCard`
- `StoryPosterCard`
- `NarrationPanel`
- `ReaderStage`
- `ToneSelector`
- `VoiceSelector`
- `SourceLinkChip`

## Interaction Direction

- screens fade, not slide;
- cards lift subtly;
- reader pages turn or crossfade;
- generate button shows quiet progress states:
  - `Gathering the room`
  - `Writing the signal`
  - `Recording the voice`
  - `Ready for the dark`

## Backend Product Flow

Generate original story:

```text
frontend -> /api/night-story -> OpenAI -> ElevenLabs -> frontend
```

Find online story:

```text
frontend -> /api/internet-stories -> Google Search -> OpenAI rewrite -> ElevenLabs optional
```

Reader:

```text
story text + audio + source links + saved state
```

## Design Rule

Every screen must answer:

> Would this still feel interesting if I opened it alone at night?

If no, add cinematic focus, not more UI.

## Next Implementation Pass

1. Rebuild Home into cinematic feature platform.
2. Rebuild Generate into “Night Engine” three-column studio.
3. Rebuild Find Online into source evidence board.
4. Rebuild Library into dark streaming shelf.
5. Rebuild Reader into full premium listening page.
6. Remove leftover prototype wording.
7. Keep only black, white, graphite, fog.
