# 4. From book to episode

```
 Curated book ─► Writer's script ─► Church review ─► Coverage check ─► Clip requests ─► Blocking ─► Narration ─► Final check ─► Release
 (source + page)  (shekla.script)    (sign-off)       (tools/check)     (3D artist)      (episode)    (human voice)  (tools/check)
```

## 4.1 The library of sources

- Each book we use gets an entry: title, edition, translator, copyright status, and who gave permission. Scans and notes stay private, in `content/sources/` or a private drive.
- **Priority sources (to confirm with the advisor):**
  - the Synaxarium (Sinksar);
  - the Gedlat (lives of the saints): Gedle Yared, Gedle Teklehaimanot, Gedle Giyorgis, Gedle Gebre Menfes Kidus;
  - children's Bible story collections approved by the church;
  - published Ethiopian folktale collections, with permission where needed.
- A story is only adapted from the edition the advisor names.

## 4.2 The writer's script (`shekla.script`)

The writer writes each sentence in both languages and marks four things for it:

- the **source and page**;
- **who does what** (actions from the vocabulary);
- **expressions**;
- **effects**.

[`content/scripts/_example.script.json`](../content/scripts/_example.script.json) shows the format, with placeholders instead of story text.

Writing guide:
- one idea per sentence, at most about 15 words;
- names spelled as in the glossary;
- no added miracles, speeches or details that are not in the source;
- the moral is said once, at the end, in the saint's or narrator's words, never as a lecture.

## 4.3 Where AI helps (organising, never authoring)

| Task | AI does | A person does |
|---|---|---|
| Breaking the script into shots | Proposes shot list and camera framing from the marked actions | Director accepts or changes |
| Coverage | `tools/check.mjs` lists missing clips, characters and sources | Producer schedules the artist |
| Fact check | Compares each sentence with the source passage and flags differences | Writer fixes; advisor confirms |
| Translation | Drafts the second language | Translator rewrites and approves |
| Glossary | Flags inconsistent spellings of names and places | Editor decides |
| Blocking draft | Suggests timings of clips against the narration | Director adjusts in Studio |

The text a child hears is never produced by AI.

## 4.4 Sign-offs recorded in the episode

```json
"approvals": { "script": "Name, date", "church": "Name, date" }
```

The release check refuses an episode with an empty approval, a line without a source, a pending copyright or a prototype voice.

## 4.5 Families' stories

Stories sent in by families ("a story my grandmother told") go through the same pipeline:

1. Our writer researches the story and finds a source or confirms it is oral tradition.
2. The writer writes the script.
3. The church advisor reviews it if it is religious.
4. The family is credited by name, if they agree.

We never publish a submission as it was sent.
