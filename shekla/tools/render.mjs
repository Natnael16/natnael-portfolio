#!/usr/bin/env node
/**
 * Render an episode to MP4 for social media or broadcast.
 *
 *   cd apps/player && npm run build && npx vite preview --port 4173 &
 *   node tools/render.mjs yared-and-the-caterpillar out.mp4
 *
 * Draws every stop-motion pose (12 per second) through the player's capture
 * mode, then ffmpeg doubles it to 24 fps and adds the narration.
 * Needs Playwright (with Chromium) and ffmpeg on the machine.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// require() also finds a globally installed Playwright (NODE_PATH)
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [id = 'yared-and-the-caterpillar', out = `${id}.mp4`, host = 'http://localhost:4173'] = process.argv.slice(2);
const epDir = join(root, 'content/episodes', id);
const ep = JSON.parse(readFileSync(join(epDir, 'episode.json'), 'utf8'));

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 576, height: 1024 } });
await page.goto(`${host}/?capture&ep=${id}`);
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const frames = mkdtempSync(join(tmpdir(), 'shekla-'));
// episode end: ask the page (it resolves "L6.end+2.9" style references)
const seconds = await page.evaluate(() => window.__episodeEnd ?? 30);
const n = Math.ceil(seconds * 12);
for (let i = 0; i <= n; i++) {
  await page.evaluate((t) => window.renderAt(t), i / 12);
  await page.screenshot({ path: join(frames, `f${String(i).padStart(5, '0')}.png`) });
  if (i % 60 === 0) process.stdout.write(`\r${i}/${n} frames`);
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', join(frames, 'f%05d.png'),
  '-i', join(epDir, ep.narration.src), '-r', '24', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
  '-c:a', 'aac', '-b:a', '128k', '-shortest', resolve(out)], { stdio: 'inherit' });
rmSync(frames, { recursive: true, force: true });
console.log(`\nwrote ${out}`);
