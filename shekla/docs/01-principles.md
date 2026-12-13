# 1. What Shekla is, and the rules we never break

**Shekla (ሸክላ, "clay")** tells Ethiopian saints' lives, Bible stories and folktales to children in a handmade 3D clay world, in Amharic and English. Phones, tablets and the family TV all play it.

Shekla is a work of art first and an app second. Every decision below protects that.

## The seven rules

1. **People write every story. AI never invents one.**
   Each episode starts from a chosen book (a Gedl, the Synaxarium, a Bible passage or a published folktale collection). A writer adapts it for children. AI may help *organise* (see rule 2), but every sentence a child hears was written or approved by a person, and it points back to a page in a source.

2. **AI is the studio assistant, not the author.** It may:
   - split an approved script into scenes and shots;
   - list the characters, props and movements each line needs;
   - check that our wording matches the source and flag anything that doesn't;
   - draft translations for a human translator to correct;
   - keep the glossary consistent, for example how each saint's name is spelled in both languages.

   It may not write story text, invent dialogue for saints, or make pictures or video that appear in an episode.

3. **The church reviews before anything is built.** A church advisor approves each saint's design (face, clothing, colours, symbols) and each religious script before animation starts. After approval, the design is locked.

4. **Handmade look, every frame.** Matte clay, thumbprints, warm light, animated on twos (12 poses a second), like real stop-motion. No glossy surfaces, no realistic humans, no AI video.

5. **Consistency is sacred.** A saint looks and sounds the same in every episode: one approved model, one colour sheet and one voice actor per character. Changes need a new approval and a new version number.

6. **Nothing is shown that we haven't built properly.** If a story needs a movement we don't have (say, a beard being pulled), the coverage check flags it and the animator makes it before the episode is scheduled. We never fake a moment with a cut-away because the animation is missing. See [the production bible](03-production-bible.md).

7. **Children's attention is protected.** There are no ads in the kids' app, no endless autoplay and no open chat. The story buddy's questions are written by our writers, at points the writer chooses. Questions can be turned off, and parents control everything.

## What "done" means for an episode

An episode ships only when the coverage check (`tools/check.mjs`) passes with no blocking problems. Every line must have a source with cleared rights, the script and church must have signed off, every movement must exist in the real models, and the narration must use a voice we have the rights to.
