// Самопроверка установленной программы (без кабинета и без интернета для монтажа):
// звуки, движок сборки, распознавание речи и короткий ролик 1080×1920 из живого фона с текстом.
// Запуск: node scripts/selftest.mjs  (FARM_DATA — папка данных). Итог: selftest.json в папке данных.
import fs from 'node:fs'
import path from 'node:path'
import { ensureSfx, probe, ffmpeg } from '../lib/media.mjs'
import { ensureWhisper, transcribeWords } from '../lib/transcribe.mjs'
import { synthesize } from '../lib/tts.mjs'
import { renderProject, DATA, CACHE } from '../lib/pipeline.mjs'
import { ensureChrome } from '../lib/chrome.mjs'
import { storeProject } from '../lib/projects.mjs'
import { layoutFor, outputSize } from '../engine/compose.js'
import { allowed, applyAuto, autoMenu, autoStyle } from '../engine/style.js'

const report = { started: new Date().toISOString(), platform: process.platform, arch: process.arch, steps: {} }
const step = async (name, fn) => {
  const t0 = Date.now()
  try { const r = await fn(); report.steps[name] = { ok: true, sec: Math.round((Date.now() - t0) / 100) / 10, ...(r || {}) } } catch (e) {
    report.steps[name] = { ok: false, sec: Math.round((Date.now() - t0) / 100) / 10, error: String(e?.stack || e).slice(0, 2000) }
  }
  console.log(name, report.steps[name].ok ? 'ok' : 'FAIL', report.steps[name].sec + 's')
}

await step('sfx', () => ensureSfx(path.join(CACHE, 'sfx')))
await step('auto-style', () => {
  const same = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${name}: ${JSON.stringify(got)}`) }
  const ai = { preset: 'magazine', capAnim: 'bounce', hookAnim: 'kinetic', transition: 'whip', accent: '#zzz', progress: true, cta: ' «Save *this*» ', brand: true, author: 'x' }
  // Закрытое на тарифе и незнакомое не проходит
  same('demo', autoStyle(ai, 'demo'), { progress: true })
  same('premium', autoStyle(ai, 'premium'), { preset: 'magazine', capAnim: 'bounce', hookAnim: 'kinetic', transition: 'whip', progress: true, cta: 'Save this' })
  for (const bad of [null, 'text', [], {}, { preset: 'constructor', capAnim: 7, cta: {}.x }]) same('bad', autoStyle(bad, 'pro'), null)
  for (const tier of ['demo', 'premium', 'pro']) for (const g of ['capAnim', 'hookAnim', 'transition']) if (autoMenu(tier)[g].some((v) => !allowed(g, v, tier))) throw new Error(`locked ${g} in ${tier}`)
  // Выбранное человеком остаётся
  const out = applyAuto({ capAnim: 'pop', cta: 'Mine' }, autoStyle(ai, 'pro'), ['capAnim', 'cta'])
  same('keep', [out.capAnim, out.cta, out.hookAnim, out.preset], ['pop', 'Mine', 'kinetic', 'magazine'])
  same('none', applyAuto({ capAnim: 'pop' }, null), { capAnim: 'pop' })
})
await step('layout', () => {
  // Заголовок темы стоит над субтитрами, а не на них
  for (const format of ['9:16', '4:5', '1:1', '16:9']) for (const slides of [false, true]) {
    const box = layoutFor(format, slides)
    const bottom = outputSize(format, '1080p').height - box.heading.bottom
    if (bottom > box.captions.top) throw new Error(`heading over captions: ${format} slides=${slides} ${bottom} > ${box.captions.top}`)
  }
})
await step('render-engine', async () => ({ browser: path.basename(await ensureChrome(DATA)) }))
await step('speech', async () => {
  // Маленькая модель хватает, чтобы проверить, что распознавание запускается на этой системе
  await ensureWhisper(CACHE, 'tiny')
  const dir = path.join(DATA, 'work', 'selftest')
  fs.mkdirSync(dir, { recursive: true })
  const wav = path.join(dir, 'tone.wav')
  await ffmpeg(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-ar', '16000', '-ac', '1', wav])
  const words = await transcribeWords({ audioFile: wav, workDir: dir, cacheDir: CACHE, model: 'tiny', language: 'en', onProgress() {} })
  return { words: words.length }
})
await step('clip', async () => {
  const id = 'abcdef123456'
  const dir = path.join(DATA, '.projects', id)
  fs.mkdirSync(dir, { recursive: true })
  const word = (text, s, e, accent = false) => ({ text, start: s, end: e, accent })
  const project = {
    v: 1, id, title: 'Selftest', mode: 'script', lang: 'en', createdAt: Date.now(), updatedAt: Date.now(),
    output: { formats: ['9:16', '1:1'], quality: '1080p', fps: 30, alpha: null, gif: true }, limits: { watermark: false, music: false, fonts: false, ownStickers: false, maxSec: 60 }, maxSec: 60, landscape: false, captionColor: '#FFFFFF', emoji: '',
    plan: {
      hook: { words: ['SELF', 'TEST'], chunks: [['SELF'], ['TEST']], chunkDur: 0.4, end: 1.2 },
      captions: [{ start: 1.3, end: 3.8, style: 'block', pos: 'center', words: [word('The', 1.3, 1.8), word('farm', 1.8, 2.4, true), word('works', 2.4, 3.8)] }],
      headings: [], memes: [], zooms: [], sfx: [], palette: 'ocean', title: 'Selftest',
    },
    clips: [{ id: 'a', kind: 'bg', src: null, srcIn: 0, base: 0, dur: 2, bg: 0 }, { id: 'b', kind: 'bg', src: null, srcIn: 0, base: 2, dur: 2, bg: 1 }],
    voice: null, music: null, original: null, outputs: [], credits: [], stickers: { packs: [], adult: false },
    style: { preset: 'classic', accent: '#FF00FF', text: '#FFFFFF', capAnim: 'karaoke', hookAnim: 'title', transition: 'zoom', progress: true, author: '@selftest', cta: 'Save this clip', brand: false },
  }
  storeProject(DATA, project)
  const job = { id: 'selftest', dir, options: { lang: 'en', title: 'Selftest' }, say() {}, log() {}, tier: 'pro' }
  const out = await renderProject(job, project, { draft: false })
  const p = await probe(out)
  if (p.width !== 1080 || p.height !== 1920 || p.duration < 3.5) throw new Error(`unexpected clip ${p.width}x${p.height} ${p.duration}s`)
  // Финальный призыв виден: его плашка цвета акцента занимает заметную часть кадра
  const raw = path.join(DATA, 'work', 'selftest-cta.rgb')
  await ffmpeg(['-ss', '3.4', '-i', out, '-frames:v', '1', '-vf', 'crop=600:100:240:470', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw])
  const px = fs.readFileSync(raw)
  fs.rmSync(raw, { force: true })
  let hits = 0
  for (let i = 0; i < px.length; i += 3) if (px[i] > 170 && px[i + 1] < 90 && px[i + 2] > 170) hits++
  const share = hits / (px.length / 3)
  if (share < 0.3) throw new Error(`the final call is not visible (${Math.round(share * 100)}%)`)
  const kinds = job.results.map((r) => `${r.kind} ${r.format}`)
  if (kinds.length !== 3) throw new Error(`expected 2 clips and a GIF, got: ${kinds.join(', ')}`)
  fs.rmSync(dir, { recursive: true, force: true })
  return { file: path.basename(out), results: kinds, width: p.width, height: p.height, duration: Math.round(p.duration * 10) / 10 }
})
await step('voiceover', async () => {
  // Озвучка (Piper): синтез короткой фразы. Проверяет движок на этой системе —
  // на Windows это работает после установки Python хуком инсталлятора. Голос Лада — лёгкая модель.
  const dir = path.join(DATA, 'work', 'selftest-vo')
  fs.mkdirSync(dir, { recursive: true })
  const out = path.join(dir, 'voiceover.wav')
  await synthesize({ cacheDir: CACHE, dataDir: DATA, text: 'Ферма роликів tyne. Тест озвучки.', voice: 'uk_lada', outWav: out })
  const p = await probe(out)
  if (!p.duration || p.duration < 0.5) throw new Error(`voiceover too short: ${p.duration}s`)
  fs.rmSync(dir, { recursive: true, force: true })
  return { sec: Math.round(p.duration * 10) / 10 }
})

report.ok = Object.values(report.steps).every((s) => s.ok)
report.finished = new Date().toISOString()
fs.writeFileSync(path.join(DATA, 'selftest.json'), JSON.stringify(report, null, 2))
console.log(report.ok ? 'SELFTEST OK' : 'SELFTEST FAILED')
process.exit(report.ok ? 0 : 1)
