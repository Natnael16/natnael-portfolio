#!/usr/bin/env node
/**
 * Shekla coverage check.
 *
 *   node tools/check.mjs content/scripts/_example.script.json
 *   node tools/check.mjs content/episodes/yared-and-the-caterpillar/episode.json
 *
 * Answers, before any animation work starts:
 *   - Does every sentence come from a named source with cleared rights?
 *   - Does every character exist in the character bank (and is it approved)?
 *   - Is every movement, paired action, expression and effect in the vocabulary,
 *     and does the character's model actually contain it?
 *   - Have the script writer and the church advisor signed off?
 * It prints a production report and lists clip requests for the 3D artist.
 * Exit code 1 means the episode is not releasable yet.
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const file = process.argv[2];
if (!file) { console.error('usage: node tools/check.mjs <script.json | episode.json>'); process.exit(2); }

const doc = read(resolve(file));
const vocab = read(join(root, 'content/actions.json'));
const bank = new Map(read(join(root, 'content/characters.json')).characters.map((c) => [c.id, c]));

const errors = [], warnings = [], requests = new Map(), needs = new Map();
const request = (key, why) => { if (!requests.has(key)) requests.set(key, new Set()); requests.get(key).add(why); };

/* vocabulary lookups */
const humanoid = { ...vocab.humanoid.core, ...vocab.humanoid.extended };
const paired = Object.fromEntries(Object.entries(vocab.paired).filter(([k]) => !k.startsWith('_')));
const face = vocab.face;
const effects = Object.fromEntries(Object.entries(vocab.effects).filter(([k]) => !k.startsWith('_')));
const creatureClips = (rig) => vocab.creatures[rig] ?? {};

/* sources */
const sources = new Map((doc.sources ?? []).map((s) => [s.id, s]));
for (const s of sources.values()) {
  if (s.rights === 'pending') errors.push(`Source "${s.title}": copyright permission is still pending.`);
  if (s.rights === 'oral-tradition') warnings.push(`Source "${s.title}" is oral tradition: the church advisor must confirm the wording and the reference.`);
  if (/\[|to be set/i.test(s.ref)) warnings.push(`Source "${s.title}" has no exact page reference yet.`);
}

/* cast */
const cast = new Map((doc.cast ?? []).map((m) => [m.id, m]));
for (const m of cast.values()) {
  const c = bank.get(m.character);
  if (!c) { errors.push(`Character "${m.character}" is not in the character bank.`); request(`NEW CHARACTER ${m.character}`, 'needs design, church approval, model and rig'); continue; }
  if (!c.approved) warnings.push(`${c.name.en}: design not yet approved by the church advisor.`);
  if (!c.model) warnings.push(`${c.name.en}: no artist model yet; the clay stand-in will be used.`);
}

/* one action use */
function use(who, kind, name, where) {
  const m = cast.get(who);
  const c = m && bank.get(m.character);
  const rig = c?.rig ?? (m ? 'unknown' : null);
  if (!m) { errors.push(`${where}: "${who}" is not in the cast.`); return; }
  if (!c) return; // already reported as a new character
  if (kind !== 'effect') { if (!needs.has(c.id)) needs.set(c.id, new Set()); needs.get(c.id).add(kind === 'face' ? `face:${name}` : name); }
  if (kind === 'face') {
    const f = face[name];
    if (!f) { errors.push(`${where}: expression "${name}" is not in the vocabulary.`); request(`NEW EXPRESSION ${name}`, where); return; }
    if (c?.model && !c.face.includes(name)) request(`${c.id}: shape key ${name}`, where);
    return;
  }
  if (kind === 'effect') {
    if (!effects[name]) { errors.push(`${where}: effect "${name}" is not in the vocabulary.`); request(`NEW EFFECT ${name}`, where); }
    else if (effects[name].status !== 'stand-in' && effects[name].status !== 'delivered') request(`effect ${name}`, where);
    return;
  }
  // body clips
  const table = rig === 'humanoid' ? humanoid : rig ? creatureClips(c?.rig ?? rig) : {};
  const entry = table[name];
  if (!entry) {
    errors.push(`${where}: "${name}" is not a known ${rig ?? ''} action.`);
    request(`NEW CLIP ${rig}/${name}`, where);
    return;
  }
  if (entry.needs) for (const n of entry.needs) request(`rig/prop: ${n}`, `${where} (${name})`);
  if (c?.model ? !c.clips.includes(name) : entry.status !== 'stand-in') request(`${c?.id ?? who}: clip ${name}`, where);
}

function usePaired(a, name, b, where) {
  const p = paired[name];
  if (!p) { errors.push(`${where}: paired action "${name}" is not in the vocabulary.`); request(`NEW PAIRED ACTION ${name}`, where); return; }
  const [r1, r2] = Object.values(p.roles);
  for (const [who, clip] of [[a, r1], [b, r2]]) {
    const c = bank.get(cast.get(who)?.character);
    if (!c) continue;
    if (!needs.has(c.id)) needs.set(c.id, new Set());
    needs.get(c.id).add(clip);
    if (!c.clips.includes(clip)) request(`${c.id}: paired clip ${clip} (${name})`, where);
  }
  for (const n of p.needs ?? []) request(`rig: ${n}`, `${where} (${name})`);
}

/* walk the document */
if (doc.format?.startsWith('shekla.script')) {
  doc.beats.forEach((b, i) => {
    const where = `Beat ${i + 1}`;
    if (!b.source || !sources.has(b.source)) errors.push(`${where}: no source for this sentence.`);
    if (/\[p\. ?\]/.test(b.page ?? '[p. ]')) warnings.push(`${where}: page number missing.`);
    for (const a of b.actions ?? []) {
      if (a.do && a.with) usePaired(a.who, a.do, a.with, where);
      else if (a.do && paired[a.do]) errors.push(`${where}: "${a.do}" needs two people; add "with".`);
      else if (a.do) use(a.who, 'clip', a.do, where);
      if (a.face) use(a.who, 'face', a.face, where);
      if (a.effect) use(a.who, 'effect', a.effect, where);
    }
  });
} else if (doc.format?.startsWith('shekla.episode')) {
  for (const l of doc.narration.lines) if (!sources.has(l.source)) errors.push(`${l.id}: no source for this line.`);
  for (const [who, b] of Object.entries(doc.blocking)) {
    for (const c of b.clips ?? []) use(who, 'clip', c.clip, `${who} @ ${c.at}`);
    for (const [at, w] of b.face ?? []) for (const n of Object.keys(w)) use(who, 'face', n, `${who} face @ ${at}`);
  }
  if (!doc.approvals?.script) warnings.push('Script not yet signed off by the story editor.');
  if (!doc.approvals?.church) errors.push('Not yet approved by the church advisor: cannot be released.');
  if (/non-commercial|prototype only/i.test(doc.narration.voice)) errors.push('Narration uses a prototype voice that cannot be used commercially.');
} else {
  console.error('Unknown file format; expected shekla.script or shekla.episode.'); process.exit(2);
}

/* report */
const title = doc.title?.en ?? doc.id;
console.log(`\nShekla coverage check: ${title}\n${'='.repeat(30 + title.length)}`);
const section = (name, rows) => { if (!rows.length) return; console.log(`\n${name} (${rows.length})`); for (const r of rows) console.log('  - ' + r); };
section('Blocking problems', [...new Set(errors)]);
section('Warnings', [...new Set(warnings)]);
section('Requests for the 3D artist', [...requests].map(([k, w]) => `${k}   [${[...w].join(', ')}]`));
section('What each model must contain', [...needs].map(([id, set]) => `${bank.get(id).name.en}: ${[...set].sort().join(', ')}`));
const ok = errors.length === 0;
console.log(`\n${ok ? 'Releasable once the warnings are cleared.' : 'Not releasable yet.'}\n`);
process.exit(ok ? 0 : 1);
