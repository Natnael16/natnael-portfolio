# 5. Characters: make them ourselves, or have them made?

## Recommendation: have the saints made by hand, by our deacon artist, and build simple background people ourselves

| Option | Quality and trust | Cost | Speed | Verdict |
|---|---|---|---|---|
| **Deacon sculpts each saint in Blender** | Highest. He knows the iconography, the church trusts him, and it is truly handmade | Medium | 2–4 weeks per character | **Yes, for all saints and main characters** |
| Freelance 3D artist (e.g. Fiverr, ArtStation) | Good, but needs close briefing on Ethiopian details | Medium–high | Similar | Backup and extra capacity, using the same guide |
| AI image-to-3D (Hunyuan3D, Meshy, Tripo) | Inconsistent topology, hard to rig, not handmade | Low | Hours | **Only for blocking placeholders, never shipped** |
| Our own code-built stand-ins (what the prototype uses) | Fine for testing | Free | Instant | Placeholders, and simple far-away villagers |

The saints are the brand. Having them sculpted by an Orthodox deacon is a strength for the church, for parents and for the press: "made by hand, by people who know these stories".

## Working with the deacon

The full technical guide is [`blender-character-guide.html`](blender-character-guide.html) (also published as an artifact).

### First assignment: a paid test

Child Saint Yared with `idle`, `walk`, `sit_down`, `look_up`, `blink` and `smile`. When it arrives, we drop it into the Yared episode: set `"model"` in `content/characters.json` and the player loads it instead of the stand-in. This proves the whole route, from his Blender file to a finished story, before anyone commits to months of work.

### Fair deal options (agree in writing)

1. **Fee per asset:** for example per character, set and clip, agreed in advance. Simple and clear.
2. **Smaller fee plus revenue share:** for example a lower fee plus a share of revenue from his characters, or a founding share in the company if he becomes a core partner.

### Whichever option, the agreement says

- Shekla (the company) owns the models and may use them in all formats (app, TV, print, toys).
- He is credited by name in every episode and on the website.
- Any change to a saint's approved design needs church sign-off.
- The original .blend files are delivered with every .glb, so the work can always continue.

## The character bank

[`content/characters.json`](../content/characters.json) is the single list of everyone who can appear. For each character it records:

- the rig type;
- the model file and version;
- which clips and expressions the model contains;
- the stand-in colours;
- the approval.

The coverage check reads it, so it always knows what each character can and cannot do yet.

**First cast, in order:**
1. Saint Yared (child, then adult)
2. Saint George and the white horse
3. Abune Teklehaimanot
4. Abune Gebre Menfes Kidus and the lions
5. Gobez the gelada (story buddy)
