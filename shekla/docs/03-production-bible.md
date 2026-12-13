# 3. Production bible: lengths, detail and limits

This chapter says what Shekla can show, how long, in how much detail, and what it costs in time. It is written so that nothing surprises us halfway through an episode.

## 3.1 Formats

| Format | Length | Shots | Where | Interactive |
|---|---|---|---|---|
| **Short** | 45–90 s | 25–45 (about 2 s each, like Clayrified's 41 cuts in 76 s) | TikTok, Reels, Shorts, Facebook; also in the app | No (rendered video) |
| **Episode** | 5–8 min | 80–150 (3–4 s each; calmer for small children) | App and TV, played live | Yes: 2–4 questions written by the writer |
| **Feast special** | 15–22 min | 200+ | App, TV, broadcast licence | Yes |

Seven minutes is a good target for an episode: long enough for a whole story, short enough for one sitting. Many successful preschool series run about that length.

### Is there a technical length limit?

- **Live playback (app and TV): no practical limit.** The player streams one narration file and draws the scene live. A 20-minute special is the same work for the device as a 1-minute short. Long episodes are split into chapters (one narration file and one set each) so downloads stay small and children can stop between chapters.
- **Rendered video (social, broadcast):** measured on this project's cloud machine with no graphics card, 29 s of video at 576×1024 took 66 s to render, about 2.3× real time.
  - A 7-minute episode is about 16 minutes on the same machine.
  - At 1080×1920, expect roughly 3–4× longer on a CPU.
  - A machine with a graphics card renders close to real time.
  - Length is never the bottleneck; making the content is.

## 3.2 How long things take to make (estimates, to refine after the first episodes)

| Work | Who | Time |
|---|---|---|
| New character: sculpt, rig, face, 14 core clips | 3D artist | 2–4 weeks |
| New set (e.g. Aksum church courtyard) | 3D artist | 1–2 weeks |
| New single clip (e.g. `prostrate`) | 3D artist | 0.5–2 days |
| New paired clip (e.g. `pull_beard`) | 3D artist | 2–4 days |
| Script from source (short) | Writer | 1–2 days |
| Church review | Advisor | 1–5 days turnaround |
| Narration recording and clean-up | Narrator + editor | Half a day per episode |
| Blocking one finished minute (paths, clips, faces, camera) | Director | 2–3 days now by hand; target 1 day with Shekla Studio |
| Render and publish a short | Automatic | Under 1 hour |

**Capacity:**
- **Months 1–3:** build the library and make 4 shorts.
- **Months 4–6:** 4 shorts and 1 episode a month.
- **Year 2:** 8 shorts and 2–4 episodes a month, as the clip library and sets get reused.

## 3.3 Levels of detail

Every shot is planned at one of three levels. The level decides what the characters in it must be able to do.

| Level | Shot | Characters must have |
|---|---|---|
| **1 Hero** | Close-up, emotional moment | Full face (all shape keys), eye direction, hand poses, gentle breathing; at most 2 characters in frame |
| **2 Story** | Medium or wide, the action | Body clips, simple expressions; up to 6 animated characters |
| **3 Background** | Villagers, crowds, animals far away | Idle loops only, simple models; up to about 30 using instancing |

## 3.4 Budgets for phones and TVs

The live player has to run smoothly on a mid-range Android phone and on cheap Android TV boxes.

| Budget | Limit |
|---|---|
| Triangles on screen | 150k–250k in total |
| Main character | 15k–40k triangles, 2048 px textures |
| Animated, rigged characters in one shot | 6 (level 2), plus background loops |
| Shadow-casting lights | 1 sun, plus unshadowed fill and rim lights |
| Download per chapter | Under 30 MB (models are reused between episodes and cached) |
| Frame rate | Animation on twos (12 poses per second) by design; camera and rendering at 30–60 fps |

Extras that cost speed are turned on only when rendering video, not for live TV: depth-of-field blur, ambient occlusion and higher shadow quality.

## 3.5 The action vocabulary: every movement is planned

**The rule:** a script can only ask for movements in [`content/actions.json`](../content/actions.json). Everything else is a *clip request* that the 3D artist makes before the episode is scheduled. `node tools/check.mjs <script>` lists them automatically.

- **Core humanoid clips** (every human character has them): idle, walk, sit down, sit idle, stand up, look up, wave, point, pray, kneel, bow, bless, talk, sing.
- **Extended clips** (made when the first script needs them): run, jump, fall down, get up, pick up, carry, give, cry, laugh, sleep, wake up, prostrate, hold cross, read book, ride horse, spear thrust.
- **Expressions:** blink, smile, big smile, sad, surprise, mouth open, brow up, brow down, peaceful closed eyes.
- **Creatures:** caterpillar, horse, lion, bird, gelada (Gobez).
- **Effects, all clay-styled:** holy light, clay fire, water ripples, rain, dust puff, sparkle.

### Example: "the child pulls the old monk's beard"

A moment like this needs three things, and the checker finds all three:

1. **A rig feature:** the monk's beard needs bones (`Beard > Beard1 > Beard2`) so it can stretch and spring back. This goes in the character guide for every bearded saint.
2. **A paired clip:** `pull_beard_A` (child) and `pull_beard_B` (monk). They are animated together in one Blender file at a fixed distance (0.55 m), so the hand meets the beard exactly. The player places the second character relative to the first.
3. **Expressions:** surprise then laughter on the monk; a cheeky smile on the child.

The same method covers every contact between two characters: hugging, handing something over, lifting a child, leading by the hand.

## 3.6 What we deliberately don't do, and what we do instead

| Hard or wrong for Shekla | What we do instead |
|---|---|
| Realistic cloth and hair simulation | Cloak and beard bones animated in Blender |
| Realistic fire, water, smoke | Clay-styled effects (wobbling clay flames, sculpted ripples) |
| Lip-sync | None. A narrator tells the story, as in Clayrified. A mouth may open on "oh!" or when singing |
| Big crowds | Up to about 30 simple looping figures; suggest more with sound and framing |
| Violence in martyrdom stories | Shown symbolically and off-screen (light, a closed door, a dropped object), never wounds or blood; the advisor and a child-development reviewer agree the approach for each story |
| Depicting Christ, Mary and angels | Only as the church advisor directs, following icon conventions (colours, symbols, gestures) |
| Free-talking AI buddy | Written questions at written moments; no open chat with children |

## 3.7 Consistency rules

- One **model sheet** per character: front, side and back views, colour codes, symbols, and the approval date and name.
- Models are **versioned** (`saint_yared_child_v03.glb`); episodes name the version they were made with, so old episodes never change by accident.
- **One voice actor per character** where characters speak; one narrator per language for the series.
- **Same light per set:** each set has one fixed light setup (morning, noon, evening, interior).

## 3.8 Camera and caption language

- **Shorts:**
  - shots of about 2 seconds;
  - the action starts at the beginning of each shot and then holds;
  - 2–3-word captions in bold yellow, with an Amharic line underneath;
  - vertical 9:16.
- **Episodes:**
  - shots of 3–4 seconds;
  - wide shots to set the place, then medium shots and close-ups for feelings;
  - captions optional;
  - 16:9 for TV, 9:16 on phones in portrait.
- The camera moves slowly and never shakes: children's eyes come first.
