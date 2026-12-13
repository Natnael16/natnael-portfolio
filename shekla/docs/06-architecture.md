# 6. How the framework works

## The idea: episodes are data

A Shekla episode is not a video file. It is a JSON document: the narration lines with timings, who stands where, which clip plays when, faces, camera shots and questions. The **player** turns that into a 3D clay film live, on the device. The same file is also **rendered** into vertical videos for social media and horizontal ones for TV.

```
content/
  characters.json         the character bank (who exists, what they can do)
  actions.json            the action vocabulary (every movement we can show)
  episodes/<id>/          episode.json + narration audio
  scripts/                writers' scripts before blocking
  characters/<id>/        artists' .glb models (versioned)
apps/player/              three.js player (TypeScript, Vite)
apps/web/                 marketing website
tools/check.mjs           coverage and release check
schema/                   JSON Schema for episodes
```

## Timing is tied to the voice

Every time in an episode can name a narration line instead of a second, for example `"L3+2.1"` (2.1 s after line 3 starts) or `"L6.end"`. If the narrator records the line again and it gets longer, everything moves with it. This is how the animation stays exactly in time with the story without lip-sync.

## The player

- `engine/director.ts` turns the episode into pure functions of time. The same time always gives the same frame. That makes pausing for questions, jumping around the timeline and frame-exact rendering possible.
- `engine/actors.ts` has one interface for every character:
  - **GltfHuman** loads the artist's .glb and plays its named clips with smooth cross-fades. It drives the face shape keys by name and turns the head bone towards where the character is looking.
  - **ClayHuman** is the code-built stand-in. It has the same clip and face names, so an episode written today plays unchanged when the real model arrives.
  - **Caterpillar** shows that custom creature rigs can be driven by simple controls (here, one climb height).
- `engine/sets.ts`: places with named pieces (so episodes can animate them) and anchors.
- `engine/clay.ts`: the clay material (matte surface, thumbprint bump map, hand-pressed lumps).
- **Stop-motion:** animation time is rounded to twelfths of a second, as in real claymation.
- **Questions:** the player pauses the narration at the writer's chosen moment, shows Gobez's question with two choices, and continues.
- **Capture mode** (`?capture`): `window.renderAt(t)` draws any moment; `tools`, using Playwright and ffmpeg, renders the video.

## Running it

```bash
cd apps/player
npm install
npm run dev              # http://localhost:5173
npm run build            # type-check and build to dist/
node ../../tools/check.mjs ../../content/episodes/yared-and-the-caterpillar/episode.json
```

## Planned pieces

| Piece | What it is |
|---|---|
| **Shekla Studio** | A web editor for directors: a timeline of narration lines, drag clips onto characters, set camera shots by moving a camera in the scene, live preview, and export to 9:16 or 16:9 video. It writes the same episode.json. |
| **TV app** | The same player in an Android TV / Google TV wrapper, plus a web version for smart TVs; remote-friendly question buttons |
| **Mobile apps** | Capacitor or React Native wrapper around the player, with offline downloads |
| **Accounts and payments** | Parent accounts only; Stripe abroad, Telebirr in Ethiopia |
| **Render service** | Headless renders on a machine with a graphics card for broadcast quality |
