import * as THREE from 'three';
import { buildSet } from './engine/sets';
import { makeActor, type Actor } from './engine/actors';
import { Director } from './engine/director';
import { ease, sampleNum } from './engine/time';
import type { CharacterDef, Episode } from './engine/types';
import './style.css';

const qs = new URLSearchParams(location.search);
const capture = qs.has('capture');
const epId = qs.get('ep') ?? 'yared-and-the-caterpillar';
if (capture) document.body.classList.add('capture');

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), capEl = $('cap'), amEl = $('am'), card = $('card'), big = $<HTMLButtonElement>('big');
const ask = $('ask'), askQ = $('askQ'), askA = $('askA'), askC = $('askChoices');

async function boot() {
  const base = `episodes/${epId}/`;
  const [ep, chars] = await Promise.all([
    fetch(base + 'episode.json').then((r) => r.json() as Promise<Episode>),
    fetch('characters.json').then((r) => r.json() as Promise<{ characters: CharacterDef[] }>),
  ]);
  const dir = new Director(ep);

  /* renderer */
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: capture });
  renderer.setPixelRatio(capture ? 1 : Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 9 / 16, 0.05, 80);
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(stage);
  fit();

  /* set and cast */
  const set = buildSet(ep.set, scene);
  const byId = new Map(chars.characters.map((c) => [c.id, c]));
  const actors: Record<string, Actor> = {};
  for (const m of ep.cast) {
    const def = byId.get(m.character);
    if (!def) throw new Error(`Character "${m.character}" is not in characters.json`);
    actors[m.id] = await makeActor(def, set, '');
    scene.add(actors[m.id].root);
  }
  $('title').textContent = ep.title.en;
  $('titleAm').textContent = ep.title.am;
  $('cardT').textContent = ep.titleCard?.text.en ?? 'Shekla';
  $('cardA').textContent = ep.titleCard?.text.am ?? 'ሸክላ';
  $('cast').innerHTML = ep.cast.map((m) => `<li><b>${byId.get(m.character)!.name.en}</b> <span>${actors[m.id].real ? 'artist model' : 'clay stand-in'}</span></li>`).join('');

  /* timeline markers */
  const tl = $('tl');
  for (const l of dir.lines) { const s = document.createElement('i'); s.className = 'ln'; s.style.left = (l.t0 / dir.end) * 100 + '%'; s.style.width = ((l.t1 - l.t0) / dir.end) * 100 + '%'; s.title = l.en; tl.append(s); }
  for (const q of dir.interactions) { const s = document.createElement('i'); s.className = 'q'; s.style.left = (q.t / dir.end) * 100 + '%'; s.title = 'Question: ' + q.prompt.en; tl.append(s); }
  const head = document.createElement('i'); head.className = 'hd'; tl.append(head);

  /* settings */
  let twos = true, questions = !capture, lang: 'en' | 'am' | 'both' = 'both';
  const v = new THREE.Vector3();

  function frame(tr: number) {
    const t = twos ? Math.floor(tr * 12) / 12 : tr; // stop-motion: animate on twos
    for (const id of dir.actorIds()) actors[id]?.apply(dir.actorState(id, t));
    for (const [k, keys] of Object.entries(dir.setTracks)) {
      const [piece, prop] = k.split('.');
      const o = set.pieces[piece];
      const val = keys.length ? sampleNum(keys, t) : 1;
      if (o && prop === 'scale') o.scale.setScalar(Math.max(0.001, val));
    }
    set.update(t);
    const s = dir.shotAt(tr);
    const x = (t - s.from) / Math.max(0.001, s.to - s.from);
    const k = ease(x) * 0.85 + Math.max(0, Math.min(1, x)) * 0.15;
    cam.position.lerpVectors(s.p0, s.p1, k);
    v.lerpVectors(s.l0, s.l1, k);
    if (s.follow && actors[s.follow]) { const fy = actors[s.follow].focusY(); cam.position.y += fy - v.y; v.y = fy; }
    if (cam.fov !== (s.lens ?? 38)) { cam.fov = s.lens ?? 38; cam.updateProjectionMatrix(); }
    cam.lookAt(v);
    const line = dir.lineAt(tr);
    capEl.textContent = lang === 'am' ? '' : dir.captionAt(tr);
    amEl.textContent = lang === 'en' ? '' : line?.am ?? '';
    card.style.opacity = String(ease((tr - dir.titleAt) / 0.6));
    renderer.render(scene, cam);
    if (!capture) {
      head.style.left = (tr / dir.end) * 100 + '%';
      $('now').textContent = tr.toFixed(1) + ' s';
      $('line').textContent = line ? `${line.id} · ${line.en}` : '—';
      const src = line ? ep.sources.find((x) => x.id === line.source) : null;
      $('src').textContent = src ? `${src.title}, ${src.ref}` : '—';
      $('clips').textContent = Object.entries(dir.activeClips(t)).map(([a, c]) => `${a}: ${c}`).join('   ');
    }
  }
  (window as unknown as { renderAt: (t: number) => boolean }).renderAt = (t) => { frame(t); return true; };

  /* playback, locked to the narration audio */
  const aud = new Audio(base + ep.narration.src);
  aud.preload = 'auto';
  const playB = $<HTMLButtonElement>('play');
  let playing = false, clock0 = 0, useAudio = true, nextQ = 0;
  const now = () => (useAudio ? aud.currentTime : (performance.now() - clock0) / 1000);
  const resetQ = (t: number) => { nextQ = dir.interactions.findIndex((q) => q.t > t + 0.01); if (nextQ < 0) nextQ = dir.interactions.length; };

  function loop() {
    if (!playing) return;
    const t = now();
    if (questions && nextQ < dir.interactions.length && t >= dir.interactions[nextQ].t) { askQuestion(dir.interactions[nextQ++]); return; }
    frame(Math.min(t, dir.end));
    if (t >= dir.end) { stop(); big.hidden = false; return; }
    requestAnimationFrame(loop);
  }
  async function play() {
    big.hidden = true; playing = true; playB.textContent = 'Pause';
    try { await aud.play(); useAudio = true; } catch { useAudio = false; clock0 = performance.now() - aud.currentTime * 1000; }
    loop();
  }
  function stop() { playing = false; aud.pause(); playB.textContent = 'Play'; }

  /* the story buddy pauses the story, asks, then carries on */
  function askQuestion(q: (typeof dir.interactions)[number]) {
    stop();
    askQ.textContent = q.prompt.en;
    askA.textContent = q.prompt.am;
    askC.replaceChildren(...(q.choices ?? [{ en: 'Keep watching', am: 'እንቀጥል' }]).map((c) => {
      const b = document.createElement('button');
      b.innerHTML = `${c.en}<small>${c.am}</small>`;
      b.addEventListener('click', () => { askQ.textContent = "Let's see!"; askA.textContent = 'እስቲ እንይ!'; askC.replaceChildren(); setTimeout(() => { ask.hidden = true; play(); }, 900); });
      return b;
    }));
    ask.hidden = false;
    (askC.firstElementChild as HTMLButtonElement | null)?.focus();
  }
  $('skipQ').addEventListener('click', () => { ask.hidden = true; play(); });

  big.addEventListener('click', () => { if (aud.currentTime >= dir.end - 0.1) { aud.currentTime = 0; resetQ(0); } play(); });
  playB.addEventListener('click', () => (playing ? stop() : play()));
  $('restart').addEventListener('click', () => { aud.currentTime = 0; clock0 = performance.now(); resetQ(0); ask.hidden = true; play(); });
  tl.addEventListener('click', (e) => {
    const r = tl.getBoundingClientRect(), t = ((e.clientX - r.left) / r.width) * dir.end;
    aud.currentTime = Math.max(0, Math.min(dir.end, t)); clock0 = performance.now() - t * 1000; resetQ(t);
    if (!playing) frame(t);
  });
  const toggle = (id: string, get: () => boolean, setv: (b: boolean) => void) => {
    const b = $(id); b.setAttribute('aria-pressed', String(get()));
    b.addEventListener('click', () => { setv(!get()); b.setAttribute('aria-pressed', String(get())); if (!playing) frame(aud.currentTime || 3.2); });
  };
  toggle('twos', () => twos, (b) => (twos = b));
  toggle('qs', () => questions, (b) => (questions = b));
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-lang]')) {
    b.addEventListener('click', () => {
      lang = b.dataset.lang as typeof lang;
      document.querySelectorAll('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (!playing) frame(aud.currentTime || 3.2);
    });
  }
  $('prod').addEventListener('click', () => { const on = document.body.classList.toggle('prodview'); $('prod').setAttribute('aria-pressed', String(on)); });

  resetQ(0);
  frame(capture ? 0 : 3.2);
  Object.assign(window, { __ready: true, __episodeEnd: dir.end });
}

boot().catch((e) => {
  console.error(e);
  stage.insertAdjacentHTML('beforeend', `<p class="err">Could not load the episode: ${String(e.message ?? e)}</p>`);
});
