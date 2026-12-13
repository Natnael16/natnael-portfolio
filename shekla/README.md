<p align="center"><img src="brand/shekla-logo-light.png" alt="Shekla ሸክላ" width="420"></p>

# Shekla (ሸክላ)

**Ethiopian saints, Bible stories and folktales for children, told in a handmade 3D clay world, in Amharic and English, on phones and the family TV.**

Every story is written by people from a named source book and reviewed by the church. Characters are sculpted by an Ethiopian 3D artist. Our own engine plays each episode live from data, so it can pause and ask the child a question, and it renders the same episode to video for TikTok, YouTube and TV.

▶ First clay episode: [`apps/web/media/yared-and-the-caterpillar.mp4`](apps/web/media/yared-and-the-caterpillar.mp4)

## What's here

| Path | What it is |
|---|---|
| [`docs/`](docs) | Principles, business plan, production bible (lengths, detail, limits), story pipeline, characters, architecture, roadmap |
| [`docs/blender-character-guide.html`](docs/blender-character-guide.html) | How our 3D artist builds and exports each saint |
| [`brand/`](brand) | Logo, colours, type, voice |
| [`apps/player/`](apps/player) | The three.js episode player (TypeScript + Vite) |
| [`apps/web/`](apps/web) | Website preview |
| [`content/`](content) | Episodes, character bank, action vocabulary, scripts |
| [`schema/`](schema) | JSON Schema for episodes |
| [`tools/check.mjs`](tools/check.mjs) | Coverage and release check: lists every missing animation, character, source and sign-off |
| [`tools/render.mjs`](tools/render.mjs) | Renders an episode to MP4 |

## Quick start

```bash
cd apps/player
npm install
npm run dev                     # open http://localhost:5173  (add ?ep=<id> for another episode)

# check what an episode or script still needs before release
node tools/check.mjs content/episodes/yared-and-the-caterpillar/episode.json
node tools/check.mjs content/scripts/_example.script.json

# render to video (needs Playwright + ffmpeg)
npm run build && npx vite preview --port 4173 &
node ../../tools/render.mjs yared-and-the-caterpillar yared.mp4
```

## Read first

1. [Principles](docs/01-principles.md): people write every story; AI only organises.
2. [Business plan](docs/02-business-plan.md)
3. [Production bible](docs/03-production-bible.md): formats, lengths, levels of detail, device limits, the action vocabulary.
4. [From book to episode](docs/04-story-pipeline.md)
5. [Characters](docs/05-characters.md): why the saints are hand-sculpted, and how we work with our artist.
6. [Architecture](docs/06-architecture.md)
7. [Roadmap](docs/07-roadmap.md)

## Status

Phase 0 (foundation) is done. The first episode, *Yared and the Caterpillar*, plays with clay stand-ins and a prototype open-source voice. It is **not releasable** until the artist's model, a human narrator and church approval are in; `tools/check.mjs` says exactly what is missing.

© 2026 Shekla. All rights reserved.
