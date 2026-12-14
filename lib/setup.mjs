// ============================================================================
// «Перевірка системи»: что нужно для монтажа, чего не хватает и докачка недостающего.
// Одна подготовка на программу: окно, студия и кабинет видят один и тот же прогресс.
// «Полагодити» перепроверяет каждую часть по-настоящему и перекачивает только сломанные.
// ============================================================================

import fs from 'node:fs'
import path from 'node:path'
import { NEED_BYTES, freeSpace, addEvent } from './desk.mjs'
import { ensureSfx, probe, run } from './media.mjs'
import { installedChrome, installChrome, systemChrome, chromeRuns, chromeBuild } from './chrome.mjs'
import { dropWhisper, ensureWhisper, whisperRuns, whisperState } from './transcribe.mjs'
import { ensurePiper, ttsWorks } from './tts.mjs'
import { createStage, renderFile } from './render.mjs'
import { mixSfx } from './sfx.mjs'
import { projectToProps, parseSfx } from '../engine/project.js'

const MB = 1024 ** 2
/** Порядок подготовки. need — без этой части ролик не собрать; bytes — сколько примерно качать */
const PARTS = [
  { id: 'node', need: true },
  { id: 'ffmpeg', need: true },
  { id: 'chrome', need: true, bytes: 105 * MB, unpacked: 215 * MB },
  { id: 'whisper', need: true, bytes: 1533763059, unpacked: 1533763059 },
  { id: 'voice', need: false, bytes: 90 * MB, unpacked: 320 * MB },
  { id: 'disk', need: true },
  { id: 'test', need: true },
]
const MIN_NODE = [22, 19]

const version = (root) => JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version

export function createSetup({ DATA, CACHE, ROOT }) {
  // state: ok | missing | queued | working | error
  const parts = Object.fromEntries(PARTS.map((p) => [p.id, { state: 'missing' }]))
  let running = null
  let checked = null
  const stampFile = path.join(CACHE, '.setup.json')
  const readStamp = () => { try { return JSON.parse(fs.readFileSync(stampFile, 'utf8')) } catch { return {} } }
  const writeStamp = (patch) => { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(stampFile, JSON.stringify({ ...readStamp(), ...patch })) }
  const testKey = () => `${version(ROOT)} ${chromeBuild()} ${process.version}`

  /** Быстрая проверка по файлам; deep — ещё и запуск каждой программы */
  const check = {
    async node() { const [a, b] = process.versions.node.split('.').map(Number); return { ok: a > MIN_NODE[0] || (a === MIN_NODE[0] && b >= MIN_NODE[1]), detail: process.versions.node } },
    async ffmpeg() {
      try {
        const { stdout } = await run(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-encoders'])
        await run(process.env.FFPROBE_PATH || 'ffprobe', ['-version'])
        return { ok: /libx264/.test(stdout.toString()) }
      } catch { return { ok: false } }
    },
    async chrome(deep) {
      const own = installedChrome(DATA)
      if (own && (!deep || await chromeRuns(own))) return { ok: true }
      // Свою сборку скачать не вышло — работаем через браузер с этого компьютера
      const sys = process.env.FARM_CHROME || (readStamp().systemChrome ? systemChrome() : null)
      return sys ? { ok: true, fallback: true, detail: path.basename(sys).replace(/\.exe$/i, '') } : { ok: false }
    },
    async whisper(deep) {
      if (deep && !await whisperRuns(CACHE)) dropWhisper(CACHE)
      const s = whisperState(CACHE, 'medium')
      return { ok: s.engine && s.model }
    },
    async voice(deep) { return { ok: await ttsWorks(CACHE, deep) } },
    async disk() { const { free } = freeSpace(DATA); return { ok: free == null || free >= NEED_BYTES, free } },
    async test() { return { ok: readStamp().test === testKey() } },
  }

  const install = {
    async chrome(on, deep) {
      try { await installChrome(DATA, { onProgress: on, force: deep }); writeStamp({ systemChrome: false }) } catch (e) {
        if (!systemChrome()) throw e
        writeStamp({ systemChrome: true })
      }
    },
    async whisper(on) { await ensureWhisper(CACHE, 'medium', on) },
    async voice() { await ensurePiper(CACHE, { repair: true }) },
    async test(on) {
      await testRender(DATA, CACHE, on)
      writeStamp({ test: testKey() })
    },
  }

  async function refresh(deep = false) {
    for (const p of PARTS) {
      const cur = parts[p.id]
      if (cur.state === 'working') continue
      const r = await check[p.id](deep).catch((e) => { console.error(`[setup] check ${p.id}:`, e); return { ok: false } })
      parts[p.id] = { state: r.ok ? 'ok' : cur.state === 'error' ? 'error' : 'missing', detail: r.detail, fallback: r.fallback, free: r.free, error: r.ok ? null : cur.error }
    }
    checked = Date.now()
  }

  const eta = (s) => {
    const spent = (Date.now() - s.startedAt) / 1000
    return s.got && s.total && spent > 2 ? Math.max(1, Math.round(spent * (s.total - s.got) / Math.max(1, s.got - (s.from || 0)))) : null
  }

  async function job(deep, only) {
    if (deep) parts.test = { state: 'missing' }, writeStamp({ test: null })
    await refresh(deep)
    const todo = PARTS.filter((p) => install[p.id] && parts[p.id].state !== 'ok' && (!only || only === p.id || p.id === 'test'))
    for (const p of todo) parts[p.id] = { ...parts[p.id], state: 'queued', error: null }
    await ensureSfx(path.join(CACHE, 'sfx')).catch(() => {})
    for (const p of todo) {
      const s = parts[p.id] = { state: 'working', startedAt: Date.now(), got: 0, total: p.bytes || null }
      try {
        await install[p.id]((got, total) => { if (s.from == null) s.from = got; s.got = got; s.total = total || s.total }, deep && p.id === 'chrome')
        const r = await check[p.id](true)
        parts[p.id] = { state: r.ok ? 'ok' : 'error', detail: r.detail, fallback: r.fallback }
      } catch (e) {
        console.error(`[setup] ${p.id}:`, e)
        parts[p.id] = { state: 'error', error: /ENOSPC|no space/i.test(String(e?.message)) ? 'disk' : /fetch failed|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|abort|HTTP \d/i.test(`${e?.message} ${e?.cause?.code || ''}`) ? 'network' : 'failed' }
      }
    }
    await refresh()
    const ok = PARTS.every((p) => !p.need || parts[p.id].state === 'ok')
    if (ok) { try { fs.writeFileSync(path.join(CACHE, '.prepared-medium'), 'ok') } catch { /* нет папки */ } }
    if (todo.length) addEvent(DATA, { kind: ok ? 'system' : 'error', key: ok ? 'evRepairOk' : 'evRepairFail' })
    return ok
  }

  return {
    parts: PARTS.map((p) => p.id),
    get running() { return !!running },
    /** Доделать подготовку. repair — перепроверить всё запуском и починить сломанное */
    start({ repair = false, only = null } = {}) {
      running ||= job(repair, only).catch((e) => { console.error('[setup]', e); return false }).finally(() => { running = null })
      return running
    },
    wait: () => running || Promise.resolve(true),
    async status({ fresh = false } = {}) {
      if (!running && (fresh || !checked || Date.now() - checked > 30_000)) await refresh()
      const { free } = freeSpace(DATA)
      const list = PARTS.map((p) => { const s = parts[p.id]; return { id: p.id, need: p.need, state: s.state, got: s.got || 0, total: s.total || null, eta: s.state === 'working' ? eta(s) : null, detail: s.detail || null, fallback: !!s.fallback, error: s.error || null, bytes: p.bytes || null } })
      const missing = PARTS.filter((p) => p.unpacked && parts[p.id].state !== 'ok').reduce((s, p) => s + p.unpacked, 0)
      return { running: !!running, ready: PARTS.every((p) => !p.need || parts[p.id].state === 'ok'), parts: list, free, needBytes: NEED_BYTES + missing }
    },
  }
}

/** Настоящий ролик на 3 секунды: фон, хук и субтитры проходят тот же путь, что и обычная сборка */
async function testRender(DATA, CACHE, onProgress) {
  const word = (text, start, end, accent) => ({ text, start, end, accent: !!accent })
  const project = {
    mode: 'script', landscape: false, captionColor: '#FFFFFF', emoji: '', limits: {}, voice: null, music: null,
    plan: {
      hook: { words: ['TYNE', 'FARM'], chunks: [['TYNE'], ['FARM']], chunkDur: 0.3, end: 1 }, title: 'test', palette: 'amber',
      captions: [{ start: 1.1, end: 3, style: 'block', pos: 'center', words: [word('Усе', 1.1, 1.5), word('працює', 1.5, 3, true)] }],
      headings: [], memes: [], zooms: [], sfx: [{ t: 0.05, kind: 'click' }, { t: 1.1, kind: 'pop' }],
    },
    clips: [{ id: 'a', kind: 'bg', src: null, srcIn: 0, base: 0, dur: 1.5, bg: 0 }, { id: 'b', kind: 'bg', src: null, srcIn: 0, base: 1.5, dur: 1.5, bg: 1 }],
  }
  await ensureSfx(path.join(CACHE, 'sfx'))
  const stage = createStage(path.join(DATA, 'work', 'setup-test'))
  const out = path.join(CACHE, 'setup-test.mp4')
  try {
    const props = projectToProps(project, { url: () => null, sfxUrl: (q) => { const { events, durationSec } = parseSfx(new URLSearchParams(q)); return stage.data('sfx.wav', mixSfx(path.join(CACHE, 'sfx'), events, durationSec)) } })
    fs.rmSync(out, { force: true })
    await renderFile(DATA, stage, props, out, { onProgress: (p) => onProgress?.(Math.round(p * 100), 100) })
    const p = await probe(out)
    if (p.width !== 1080 || p.height !== 1920 || p.duration < 2.8 || !p.hasAudio) throw new Error(`test clip is wrong: ${p.width}x${p.height} ${p.duration}s`)
  } finally { stage.remove() }
  return out
}
export { testRender }
